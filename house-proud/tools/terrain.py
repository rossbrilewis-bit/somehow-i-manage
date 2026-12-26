"""Builds a view from real New Zealand ground.  python tools/terrain.py queenstown
Rings round the house, fine near and coarse far: <loc>_<ring>.hpm (shape), _a (photograph), _n (slopes, and in _s sunlight reaching the ground at the four times of day).
The game's origin is the house, metres, x east, z south, y up from the floor of the house. trees.bin lists where real trees stand."""
import json, os, struct, sys, time
import numpy as np, meshoptimizer as mo, cv2
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, maximum_filter, minimum_filter
sys.path.insert(0, os.path.dirname(__file__)); import linz
LOCS = dict(queenstown=dict(at=(1256029, 5003766), face=128, plot=(30, 24), water=310.0, photo="otago/otago_2025-2026_0.15m/rgb/2193/", snow=1150, rings=[(900, 1.5, 4096, "L", 0, 0), (7200, 8, 4096, "L", 900, -900), (30000, 26, 8192, "L", 9000, -9000), (90000, 120, 2048, "10", 15000, -20000)],
    # where the sun really is: compass bearing and height, on 20 March
    sun=dict(morning=(80, 12), day=(48, 37), evening=(276, 9), night=(40, 38))))
OUT = os.path.join(os.path.dirname(__file__), "../assets/land"); C = os.environ.get("HP_CACHE", "/srv/cache") + "/land"
def cached(name, f):
    p = f"{C}/{name}.npy"; os.makedirs(C, exist_ok=True)
    if not os.path.exists(p): np.save(p, f())
    return np.load(p)
def fill(a, b): m = np.isnan(a); a = a.copy(); a[m] = b[m]; return a
def shadow(h, res, az, el):
    """march towards the sun over the height map: 1 lit, 0 in shade, soft at the edge"""
    a, e = np.radians(az), np.radians(el); H, W = h.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); lit = np.full(h.shape, 9., np.float32); d = res * 1.5; far = min(H * res, (np.nanmax(h) - np.nanmin(h)) / np.tan(e))
    while d < far:
        x, y = np.clip((xx + np.sin(a) * d / res).astype(int), 0, W - 1), np.clip((yy - np.cos(a) * d / res).astype(int), 0, H - 1); lit = np.minimum(lit, np.degrees(np.arctan2(h + d * np.tan(e) - h[y, x], d))); d = d * 1.06 + res * .5
    return np.clip(lit / .8 + .5, 0, 1)
def houses(m, up, g, c, X, Z, res, base, near):
    """every building as a turned box: x, y, z, width, depth, turn, height, colour of the roof"""
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4); out = []
    for k in range(1, n):
        x, y, w, h, ar = st[k]; M = lab[y:y + h, x:x + w] == k
        if ar * res * res < 45 or ar * res * res > 4000: continue
        py, px = np.where(M); (cx, cy), (a, b), t = cv2.minAreaRect(np.stack([px, py], 1).astype(np.float32)); a, b = (a + 1) * res, (b + 1) * res; t = np.radians(t)
        if a < b: a, b, t = b, a, t + np.pi / 2
        a, b = min(a, 34), min(b, 15); X0, Z0 = X[y, x] + cx * res, Z[y, x] + cy * res
        if np.hypot(X0, Z0) < near + 14: continue
        s = np.s_[y:y + h, x:x + w]; gr = float(np.percentile(g[s][M], 30)); hi = float(np.clip(np.percentile(up[s][M], 85), 3.2, 11)); col = (np.median(c[s][M], 0) / 255) ** 2.2; out.append([X0, gr - base, Z0, a, max(b, 5.), -t, hi, *col])
    return out
def main(name):
    L = LOCS[name]; E0, N0 = L["at"]; os.makedirs(OUT, exist_ok=True); face = np.radians(L["face"]); base = float(np.percentile(cached(name + "_base100", lambda: linz.read(linz.DEM1, E0 - 50, N0 - 50, 100, 100)), 70)); print("floor at", base); info = dict(name=name, base=base, water=L["water"] - base, face=L["face"], plot=L["plot"], snow=L["snow"] - base, sun=L["sun"], rings=[]); hole = 0; prev = None; huts = []
    for i, (S, res, tex, src, dx, dn) in enumerate(L["rings"]):
        t = time.time(); e0, n0 = E0 + dx - S / 2, N0 + dn - S / 2; px = int(S / res); d8 = cached(f"{name}_{i}_d8", lambda: linz.read(linz.DEM8, e0, n0, S, px)); d8 = np.nan_to_num(d8, nan=L["water"])
        g = fill(cached(f"{name}_{i}_dem", lambda: linz.read(linz.DEM1, e0, n0, S, px)), d8) if i < 2 else d8; s = fill(cached(f"{name}_{i}_dsm", lambda: linz.read(linz.DSM1, e0, n0, S, px)), g) if i < 2 else g
        rgb = cached(f"{name}_{i}_rgb", lambda: np.nan_to_num(linz.photos(L["photo"], e0, n0, S, tex) if src == "L" else np.full((tex, tex, 3), np.nan), nan=-1).astype(np.int16)).astype(np.float32); print(i, "photo missing %.3f" % (rgb < 0).mean(), "%.0fs" % (time.time() - t))
        if (rgb < 0).any(): far = cached(f"{name}_{i}_rgb10", lambda: np.nan_to_num(linz.read(linz.RGB10, e0, n0, S, tex, 3), nan=60).astype(np.uint8)).astype(np.float32); m = rgb[..., 0] < 0; k = (rgb[~m].mean(0) / far[~m].mean(0)) if (~m).mean() > .05 else 1.25; rgb[m] = (far * k)[m]
        yy, xx = np.mgrid[0:px, 0:px].astype(np.float32); X = (xx + .5) * res + e0 - E0; Z = (yy + .5) * res - (n0 + S - N0); trees = []
        if i == 0: # trees stand up by themselves, so the ground under them is smooth; buildings are taken out and listed, and drawn as houses
            up = s - g; c = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((px, px), Image.BOX), np.float32); green = (c[..., 1] > c[..., 0] * 1.02) & (c.mean(-1) < 125); tr = (up > 2.2) & green; pk = (up == maximum_filter(np.where(tr, up, 0), 5)) & tr; ty, tx = np.where(pk); trees = [(X[a, b], g[a, b] - base, Z[a, b], up[a, b]) for a, b in zip(ty, tx)]
            bld = gaussian_filter(((up > 2.2) & ~green).astype(np.float32), .6) > .5; s = g.copy(); huts += houses(bld, up, g, c, X, Z, res, base, 26)
            u = X * np.sin(face) - Z * np.cos(face); v = X * np.cos(face) + Z * np.sin(face); w, dp = L["plot"]; q = np.maximum(np.maximum(np.abs(v) - w / 2, np.abs(u) - dp / 2), 0); k = np.clip(q / 16, 0, 1); k = k * k * (3 - 2 * k); s = np.where(np.hypot(X, Z) < 70, g, s); s = s * k + (base - .02) * (1 - k); trees = [t for t in trees if np.hypot(t[0], t[2]) > 26]
        elif i == 1:
            up = s - g; c = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((px, px), Image.BOX), np.float32); green = (c[..., 1] > c[..., 0] * 1.02) & (c.mean(-1) < 125); inside = (np.abs(X) < 450) & (np.abs(Z) < 450)
            s = g + gaussian_filter(np.where(green & (up > 3) & ~inside, up * .75, 0), 1.6); huts += houses((up > 2.6) & ~green & ~inside, up, g, c, X, Z, res, base, 0) # woods as a soft blanket
        lake = np.abs(s - L["water"]) < (.8 if i < 2 else 3.5); s = np.where(lake, L["water"] - 12, s); s = np.where(minimum_filter(lake, 3), s, s)
        P = np.stack([X, s - base, Z], -1).reshape(-1, 3); idx = np.arange(px * px).reshape(px, px); a, b, c_, d = idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(); I = np.concatenate([np.stack([a, c_, b], 1), np.stack([b, c_, d], 1)])
        m = np.maximum(np.abs(P[I][:, :, 0] - 0), np.abs(P[I][:, :, 2])).max(1)
        if hole: r = L["rings"][i - 1]; q = P[I]; ins = (np.abs(q[:, :, 0] - r[4]).max(1) < r[0] / 2 - res * 2) & (np.abs(q[:, :, 2] + r[5]).max(1) < r[0] / 2 - res * 2); I = I[~ins]
        hole = 1; I = I[~(P[I][:, :, 1] < L["water"] - base - 11).all(1)]
        # only what can be seen from round the house and its street
        dst = np.zeros(I.size, np.uint32); want = [260000, 300000, 420000, 90000][i]; n = mo.simplify(dst, I.reshape(-1).astype(np.uint32), P.astype(np.float32).copy(order="C"), target_index_count=want * 3, target_error=.02, options=mo.SIMPLIFY_LOCK_BORDER if hasattr(mo, "SIMPLIFY_LOCK_BORDER") else 0); I = dst[:n].reshape(-1, 3).astype(np.int64)
        gy, gx = np.gradient(gaussian_filter(s, .5), res); N = np.stack([-gx, np.ones_like(gx), -gy], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
        used = np.unique(I); mp = np.full(len(P), -1); mp[used] = np.arange(len(used)); I = mp[I]; P = P[used]; U = np.stack([(P[:, 0] - (e0 - E0)) / S, (P[:, 2] + (n0 + S - N0)) / S], 1); Nn = N.reshape(-1, 3)[used]
        blob = b""
        def put(x):
            nonlocal blob; blob += b"\0" * (-len(blob) % 8); at = len(blob); blob += x.tobytes(); return at
        pl, ph = P.min(0), P.max(0); q16 = lambda v, a, b: np.clip(np.round((v - a) / (b - a) * 65535), 0, 65535).astype(np.uint16); o = lambda v: [float(x) for x in v]; n = len(P)
        sf = dict(n=n, pl=o(pl), ph=o(ph), ul=[0., 0.], uh=[1., 1.], q=put(np.concatenate([q16(P, pl, ph), q16(U, 0, 1)[:, :1]], 1)), v=put(q16(U, 0, 1)[:, 1:]), nt=put(np.concatenate([np.round(Nn * 127), np.tile([127, 0, 0, 127], (n, 1))], 1).astype(np.int8)), col=put(np.full((n, 4), 60, np.uint8)), att=put(np.zeros((n, 4), np.uint8)), idx=put(I.astype(np.uint32)), tris=len(I), lods=[])
        j = json.dumps(dict(key=f"{name}_{i}", surf=[sf])).encode(); j += b" " * (-(len(j) + 8) % 16); open(f"{OUT}/{name}_{i}.hpm", "wb").write(b"HPM1" + struct.pack("<I", len(j)) + j + blob)
        # the photograph with its own sunlight evened out a little, so ours can fall on it
        lum = rgb.mean(-1, keepdims=True); img = np.clip(rgb * (1.0 if i else 1.0), 0, 255); 
        Image.fromarray(img.astype(np.uint8)).save(f"{OUT}/{name}_{i}_a.webp", quality=84, method=4)
        nz = min(2048 if i in (0, 3) else 4096, px); nn = N if nz == px else np.stack([zoom(N[..., k], nz / px, order=1) for k in range(3)], -1); Image.fromarray(np.clip((nn[..., [0, 2, 1]] * [1, 1, 1] * .5 + .5) * 255, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_{i}_n.webp", quality=90, method=4)
        sh = np.stack([shadow(s, res, *L["sun"][k]) for k in ("morning", "day", "evening", "night")], -1); sh = np.stack([gaussian_filter(sh[..., k], .6) for k in range(4)], -1); im = Image.fromarray((sh * 255).astype(np.uint8), "RGBA"); im = im.resize((min(1024, px),) * 2, Image.BOX); im.save(f"{OUT}/{name}_{i}_s.png")
        reach = lambda x, z: list(sh[min(px - 1, max(0, int((z + n0 + S - N0) / res))), min(px - 1, max(0, int((x - e0 + E0) / res)))])
        if i == 0: np.array([list(t) + reach(t[0], t[2]) for t in trees], np.float32).tofile(f"{OUT}/{name}_trees.bin"); info["trees"] = len(trees); done = 0
        if i < 2:
            for q in huts[done:]: q += reach(q[0], q[2])
            done = len(huts)
        info["rings"].append(dict(size=S, cx=dx, cz=-dn, tris=len(I), corners=n)); print(i, "tris", len(I), "corners", n, "trees", len(trees), "%.0fs" % (time.time() - t), flush=True)
    np.array(huts, np.float32).tofile(f"{OUT}/{name}_huts.bin"); info["huts"] = len(huts)
    json.dump(info, open(f"{OUT}/{name}.json", "w"), indent=1)
if __name__ == "__main__": main(sys.argv[1])
