"""Makes the beds. A duvet, its turned-back top and a throw are let fall on each bed as cloth, worked out thread by thread, and what they settle to is
added to the bed as shapes of their own (part = duvet, sheet, throw), so that the game can colour them or leave them off.
Used by furniture.py. Try one:  python tools/bedding.py bed_linden"""
import os, sys, numpy as np
from scipy import ndimage as nd
CACHE = os.environ.get("HP_CACHE", "/srv/cache") + "/bedding"; VOX = .015; HALF = 1.38
# duvet, throw (None: no throw), how far the duvet hangs over the foot of the bed
LOOK = {"bed_channel": ("#f4f1ea", "#b98a4e", 0), "bed_linden": ("#f3efe6", "#8c8f86", .34), "bed_panel": ("#eae3d6", "#a65f45", .34), "bed_chevron": ("#f4f2ec", "#5f6b5a", .30), "bed_brass": ("#f2ede4", "#c9a59a", .34), "bed_spindle": ("#e9e7e1", "#4a4c4e", .34), "bed_oak": ("#f3f0e9", "#b7ab95", .30), "bed_button": ("#f5f2eb", "#9fb0b8", .36), "bed_wing": ("#f4f1eb", "#7c7468", .34), "bed_loft": ("#e6e2d8", "#8a4b36", 0), "bed_slat": ("#efe9dc", "#66705b", .34), "bed_arch": ("#f6f3ec", "#c2b59f", .30), "bed_navy": ("#f5f4f0", "#c4a26a", .32)}

def raster(H, P, I):
    """the highest point over every square"""
    e = np.linalg.norm(P[I] - np.roll(P[I], 1, 1), axis=2).max(1); r = np.random.default_rng(1)
    for lo, hi, n in ((0, .02, 4), (.02, .06, 24), (.06, .2, 220), (.2, 9, 3000)):
        T = P[I[(e >= lo) & (e < hi)]]
        for a in range(0, len(T), 2000):
            t = T[a:a + 2000]; w = r.dirichlet([1, 1, 1], (len(t), n)); q = np.einsum("tnk,tkc->tnc", w, t).reshape(-1, 3); x = ((q[:, 0] + HALF) / VOX).astype(int); z = ((q[:, 2] + HALF) / VOX).astype(int); ok = (x >= 0) & (z >= 0) & (x < H.shape[1]) & (z < H.shape[0]); np.maximum.at(H, (z[ok], x[ok]), q[ok, 1])
    return H

def field(H, top):
    """how far every point in the box is from the bed, minus inside"""
    ny = int((top + .3) / VOX); y = (np.arange(ny) + .5) * VOX; s = y[None, :, None] < np.maximum(H, 0)[:, None, :]
    return ((nd.distance_transform_edt(~s) - nd.distance_transform_edt(s)) * VOX).astype(np.float32)

def feel(F, P):
    c = np.stack([(P[:, 2] + HALF) / VOX - .5, P[:, 1] / VOX - .5, (P[:, 0] + HALF) / VOX - .5]); f = lambda q: nd.map_coordinates(F, q, order=1, mode="nearest"); d = f(c); g = []
    for k in (2, 1, 0): o = np.zeros((3, 1)); o[k] = 1.0; g.append(f(c + o) - f(c - o))
    g = np.stack(g, 1); return d, g / np.maximum(1e-6, np.linalg.norm(g, axis=1, keepdims=True))

def fall(F, P0, shape, step, r, loose=1.035, secs=1.5, stiff=.25, grip=.55, seed=3, hold=None):
    """lets a sheet of cloth fall. P0: where it starts, row by row; r: half its thickness"""
    nz, nx = shape; id_ = np.arange(nz * nx).reshape(nz, nx); rnd = np.random.default_rng(seed); n = nd.gaussian_filter(rnd.normal(size=shape), 5); n /= np.abs(n).max(); n2 = nd.gaussian_filter(rnd.normal(size=shape), 2.2); n2 /= np.abs(n2).max(); P = P0.copy(); P[:, 1] += (n * .03 + n2 * .012 + .03).reshape(-1); V = np.zeros_like(P); C = []
    def link(a, b, l, w):
        a, b = a.reshape(-1), b.reshape(-1); C.append((a, b, l * loose * (1 + .02 * n.reshape(-1)[a]), w))
    for q in (0, 1):
        link(id_[:, q:-1:2], id_[:, q + 1::2], step, 1.); link(id_[q:-1:2], id_[q + 1::2], step, 1.)
        for s in (0, 1): link(id_[q:-1:2, s:-1:2], id_[q + 1::2, s + 1::2], step * 2 ** .5, .5); link(id_[q:-1:2, s + 1::2], id_[q + 1::2, s:-1:2][:, :id_[q:-1:2, s + 1::2].shape[1]], step * 2 ** .5, .5)
    for q in range(4): link(id_[:, q:-2:4], id_[:, q + 2::4][:, :id_[:, q:-2:4].shape[1]], step * 2, stiff); link(id_[q:-2:4], id_[q + 2::4][:id_[q:-2:4].shape[0]], step * 2, stiff)
    sub = 1 / 480; steps = int(secs / sub)
    for t in range(steps):
        V[:, 1] -= 9.8 * sub; V *= .9985 if t < steps * .6 else .985; Q = P + V * sub
        if hold is not None: Q[hold] = P0[hold]
        for a, b, l, w in C:
            d = Q[b] - Q[a]; m = np.linalg.norm(d, axis=1, keepdims=True); k = d * ((m - l[:, None]) / np.maximum(m, 1e-6) * .5 * w); Q[a] += k; Q[b] -= k
        d, g = feel(F, Q); near = d < r + .001; push = np.minimum(np.maximum(r - d, 0), .01)[:, None] * g; Q += push
        mv = Q - P; tan = mv - g * (mv * g).sum(1, keepdims=True); Q -= tan * (near * grip)[:, None]; fl = Q[:, 1] < r; Q[fl, 1] = r
        V = (Q - P) / sub; P = Q
    return P

def shell(P, shape, half, step, taper=3, seed=1):
    """a sheet with a rounded hem: its top, and the underside for as far in as anybody can see"""
    nz, nx = shape; G = P.reshape(nz, nx, 3); G = np.stack([nd.gaussian_filter(G[..., k], .7, mode="nearest") for k in range(3)], -1)
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0); N = np.cross(dv, du); N /= np.linalg.norm(N, axis=2, keepdims=True)
    iz, ix = np.mgrid[0:nz, 0:nx]; e = np.minimum(np.minimum(iz, nz - 1 - iz), np.minimum(ix, nx - 1 - ix)); q = np.clip(e / taper, 0, 1); w = np.sqrt(np.maximum(0, 1 - (1 - q) ** 2)) * half
    top = G + N * w[..., None]; bot = G - N * w[..., None]; uv = np.stack([ix * step, iz * step], -1); PP = []; NN = []; UU = []; II = []; at = 0
    for S, sg in ((top, 1), (bot, -1)):
        a, b = np.gradient(S, axis=1), np.gradient(S, axis=0); M = np.cross(b, a) * sg; M /= np.maximum(1e-9, np.linalg.norm(M, axis=2, keepdims=True))
        rim = e == 0; out = np.zeros_like(M); ax = a / np.maximum(1e-9, np.linalg.norm(a, axis=2, keepdims=True)); bx = b / np.maximum(1e-9, np.linalg.norm(b, axis=2, keepdims=True)); out[:, 0] -= ax[:, 0]; out[:, -1] += ax[:, -1]; out[0] -= bx[0]; out[-1] += bx[-1]; M[rim] = out[rim] / np.maximum(1e-9, np.linalg.norm(out[rim], axis=1, keepdims=True))
        q = np.arange(nz * nx).reshape(nz, nx); f = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4)
        if sg < 0: f = f[(np.minimum.reduce([e[:-1, :-1], e[1:, :-1], e[1:, 1:], e[:-1, 1:]]) < taper + 3).reshape(-1)]
        i = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); i = i if sg > 0 else i[:, ::-1]
        g = np.cross(S.reshape(-1, 3)[i[:, 1]] - S.reshape(-1, 3)[i[:, 0]], S.reshape(-1, 3)[i[:, 2]] - S.reshape(-1, 3)[i[:, 0]]); i = i[:, ::-1] if (g * M.reshape(-1, 3)[i[:, 0]]).sum() < 0 else i
        u = np.unique(i); mp = np.full(nz * nx, -1); mp[u] = np.arange(len(u)); PP.append(S.reshape(-1, 3)[u]); NN.append(M.reshape(-1, 3)[u]); UU.append(uv.reshape(-1, 2)[u]); II.append(mp[i] + at); at += len(u)
    return np.concatenate(PP), np.concatenate(NN), np.concatenate(UU).astype(np.float32), np.concatenate(II)

def pillow(w, d, h, seed):
    """a filled pillow lying down: pinched at the corners, fuller in the middle, a few creases running in from the seams"""
    n, m = 46, 34; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m)); rnd = np.random.default_rng(seed); f = (np.clip(1 - np.abs(u) ** 2.6, 0, 1) * np.clip(1 - np.abs(v) ** 2.4, 0, 1)) ** .52
    c = nd.gaussian_filter(rnd.normal(size=u.shape), (1.6, 3.2)); c /= np.abs(c).max(); c2 = nd.gaussian_filter(rnd.normal(size=u.shape), 7); c2 /= np.abs(c2).max(); edge = 1 - f; out = []; at = 0
    X = u * w / 2 * (1 - .055 * (1 - np.abs(u) ** 3) * 0 - .05 * (1 - v ** 2)); Z = v * d / 2 * (1 - .06 * (1 - u ** 2))
    for sg, k in ((1, .62), (-1, .38)):
        Y = h * k * sg * (f * (1 + .13 * c2) + .07 * c * np.sin(np.clip(f, 0, 1) * np.pi)); S = np.stack([X, Y + h * .38, Z], -1); a, b = np.gradient(S, axis=1), np.gradient(S, axis=0); M = np.cross(b, a) * sg; M /= np.maximum(1e-9, np.linalg.norm(M, axis=2, keepdims=True)); q = np.arange(n * m).reshape(m, n); F = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4); i = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); i = i if sg > 0 else i[:, ::-1]; out.append((S.reshape(-1, 3), M.reshape(-1, 3), np.stack([X, Z], -1).reshape(-1, 2), i + at)); at += n * m
    return [np.concatenate([o[k] for o in out]) for k in range(4)]

def make(key, P, I):
    """[(part, corners, normals, uv, triangles)] for a bed with its head at the back"""
    os.makedirs(CACHE, exist_ok=True); f = f"{CACHE}/{key}.npz"
    if os.path.exists(f) and os.path.getmtime(f) > os.path.getmtime(__file__): d = np.load(f); return [(p, *[d[f"{p}{k}"] for k in range(4)]) for p in d["parts"]]
    foot = LOOK[key][2]; n = int(HALF * 2 / VOX); H = raster(np.zeros((n, n), np.float32), P, I); H = nd.grey_closing(H, 3); c = (np.arange(n) + .5) * VOX - HALF
    mid = H[int(n * .62):int(n * .72), int(n * .42):int(n * .58)]; mh = float(np.median(mid)); flat = np.abs(H - mh) < .035; row = flat[:, n // 2 - 8:n // 2 + 8].mean(1) > .6; col = flat[int(n * .55):int(n * .75)].mean(0) > .6
    x0, x1 = c[col].min(), c[col].max(); z1 = c[row].max(); q = [n // 2 - int(.36 / VOX), n // 2 + int(.36 / VOX)]; pil = (H[:, q].min(1) > mh + .035) & (H[:, q].max(1) < mh + .34) & (c < 0) & (c > c[row].min() - .3); own = []; hang = min(.40, mh - .14)
    if pil.sum() < 8: # it came without pillows: two for each head, one lying on the other
        zh = c[row].min(); w = (x1 - x0) / 2 - .05
        for sd in (-1, 1):
            for lay in (0, 1): a = pillow(w, .47, .17, 11 + lay * 2 + sd); t = np.radians((3 if lay else 9)); y, z = a[0][:, 1].copy(), a[0][:, 2].copy(); a[0][:, 1] = y * np.cos(t) - z * np.sin(t); a[0][:, 2] = z * np.cos(t) + y * np.sin(t); y, z = a[1][:, 1].copy(), a[1][:, 2].copy(); a[1][:, 1] = y * np.cos(t) - z * np.sin(t); a[1][:, 2] = z * np.cos(t) + y * np.sin(t); a[0] += [sd * (w / 2 + .02), mh + (.125 if lay else .03), zh + (.265 if lay else .30)]; own.append(a)
        o = np.cumsum([0] + [len(a[0]) for a in own]); own = [np.concatenate([a[0] for a in own]), np.concatenate([a[1] for a in own]), np.concatenate([a[2] for a in own]).astype(np.float32), np.concatenate([a[3] + o[j] for j, a in enumerate(own)])]; H = raster(H, own[0], own[3]); zp = zh + .545
    else: zp = c[pil].max()
    z0 = zp + .015; z2 = z1 + foot if foot else z1 - .035; out = []; F = field(H, H.max()); r = .019; step = .025
    if len(own): out.append(("pillow", *own))
    def cloth(xa, xb, za, zb, y, r, **k):
        nx, nz = int(round((xb - xa) / step)) + 1, int(round((zb - za) / step)) + 1; X, Z = np.meshgrid(np.linspace(xa, xb, nx), np.linspace(za, zb, nz)); return fall(F, np.stack([X, np.full_like(X, y), Z], -1).reshape(-1, 3), (nz, nx), step, r, **k), (nz, nx)
    D, s = cloth(x0 - hang, x1 + hang, z0, z2, mh + r + .004, r, loose=1.04); t = shell(D, s, .017, step); out.append(("duvet", *t)); H = raster(H, t[0], t[3]); F = field(H, H.max())
    D2, s2 = cloth(x0 - hang, x1 + hang, z0 - .012, z0 + .34, mh + .075, r, loose=1.03, seed=8, stiff=.35); t = shell(D2, s2, .016, step); out.append(("sheet", *t)); H = raster(H, t[0], t[3]); F = field(H, H.max())
    zt = z1 - (.72 if foot else .80); D3, s3 = cloth(x0 - .36, x1 + .36, zt, zt + .56, mh + .07, .008, loose=1.03, seed=5, stiff=.12, grip=.7); t = shell(D3, s3, .0055, step, taper=1); out.append(("throw", *t))
    print(key, "mattress %.2f x %.2f to %.2f, top %.2f, pillows to %.2f" % (x1 - x0, c[row].min(), z1, mh, zp), flush=True); np.savez(f, parts=[o[0] for o in out], **{f"{o[0]}{k}": o[k + 1] for o in out for k in range(4)}); return out

if __name__ == "__main__":
    sys.path.insert(0, "/srv/k"); from hpm import load;
    for k in sys.argv[1:]:
        h, o = load(k); o = [x for x in o if not x[1].get("part")]; P = np.concatenate([x[0] for x in o]); I = []; a = 0
        for x in o: I.append(x[2].astype(int) + a); a += len(x[0])
        for t in make(k, P, np.concatenate(I)): print(t[0], len(t[1]), t[1].min(0).round(2), t[1].max(0).round(2))
