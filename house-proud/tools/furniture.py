"""Fetches the furniture in catalog.py and turns it into the game's own files.
  assets/items/<key>.hpm       shape, several levels of detail, average colour per corner (for bounced light)
  assets/items/<key>_<n>_a.webp colour   _n.webp bumps   _r.webp shade, roughness, metal
  assets/items/<key>.jpg       small picture, made by thumbs.py
Usage: python tools/furniture.py [key ...]   Cache: $HP_CACHE or /srv/cache"""
import io, json, os, re, struct, sys, urllib.request, concurrent.futures as cf
import numpy as np, meshoptimizer as mo
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); import catalog, bedding
Image.MAX_IMAGE_PIXELS = None
CACHE = os.environ.get("HP_CACHE", "/srv/cache"); OUT = os.path.join(os.path.dirname(__file__), "../assets/items"); ABO = "https://amazon-berkeley-objects.s3.amazonaws.com/"

def get(url, name):
    f = os.path.join(CACHE, name); os.makedirs(os.path.dirname(f), exist_ok=True)
    if not os.path.exists(f):
        r = urllib.request.Request(url, headers={"User-Agent": "house-proud-tools"})
        for t in range(4):
            try: d = urllib.request.urlopen(r, timeout=90).read(); break
            except Exception as e:
                if t == 3: raise
        open(f + ".part", "wb").write(d); os.replace(f + ".part", f)
    return f

class Gl:
    """just enough glTF"""
    def __init__(s, js, blob, res): s.j, s.blob, s.res = js, blob, res
    def view(s, i):
        v = s.j["bufferViews"][i]; b = s.blob(v["buffer"]); o = v.get("byteOffset", 0); return b[o:o + v["byteLength"]], v.get("byteStride")
    def acc(s, i):
        a = s.j["accessors"][i]; t = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a["componentType"]]; k = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        b, st = s.view(a["bufferView"]); o = a.get("byteOffset", 0); w = np.dtype(t).itemsize * k
        if st and st != w: r = np.stack([np.frombuffer(b, t, k, o + q * st) for q in range(a["count"])])
        else: r = np.frombuffer(b, t, a["count"] * k, o).reshape(-1, k)
        if a.get("normalized"): r = r.astype(np.float32) / np.iinfo(t).max
        return r
    def img(s, tex):
        if tex is None: return None
        t = s.j["textures"][tex["index"]]; im = s.j["images"][t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))]
        return Image.open(io.BytesIO(bytes(s.view(im["bufferView"])[0])) if "bufferView" in im else s.res(im["uri"])).copy()

def load(e):
    if e["src"].startswith("B0"):
        idx = load.idx = getattr(load, "idx", None) or {x["id"]: x for x in json.load(open("/srv/abo/idx.json"))}
        d = open(get(ABO + "3dmodels/original/" + idx[e["src"]]["path"], "abo/" + e["src"] + ".glb"), "rb").read(); n = struct.unpack("<I", d[12:16])[0]; js = json.loads(d[20:20 + n]); bl = d[28 + n:]
        return Gl(js, lambda i: bl, None)
    m = json.load(open(get("https://api.polyhaven.com/files/" + e["src"], "ph/" + e["src"] + ".json"))); g = m["gltf"]["2k"]["gltf"]; base = "ph/" + e["src"] + "/"
    js = json.load(open(get(g["url"], base + "m.gltf"))); inc = {k: v["url"] for k, v in g["include"].items()}
    return Gl(js, lambda i: open(get(inc[js["buffers"][i]["uri"]], base + "m.bin"), "rb").read(), lambda u: get(inc[u], base + os.path.basename(u)))

def quat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def parts(g, only=None):
    out = {}
    def go(i, M):
        n = g.j["nodes"][i]; L = np.eye(4)
        if "matrix" in n: L = np.array(n["matrix"], float).reshape(4, 4).T
        else:
            R = quat(n.get("rotation", [0, 0, 0, 1])) * np.array(n.get("scale", [1, 1, 1])); L[:3, :3] = R; L[:3, 3] = n.get("translation", [0, 0, 0])
        M = M @ L
        if "mesh" in n:
            for p in g.j["meshes"][n["mesh"]]["primitives"]:
                if p.get("mode", 4) != 4: continue
                a = p["attributes"]; P = g.acc(a["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3]; N = np.linalg.inv(M[:3, :3]).T; nr = (g.acc(a["NORMAL"]).astype(float) @ N.T) if "NORMAL" in a else np.zeros_like(P)
                uv = g.acc(a["TEXCOORD_0"]).astype(np.float32) if "TEXCOORD_0" in a else np.zeros((len(P), 2), np.float32); ix = g.acc(p["indices"]).reshape(-1, 3).astype(np.int64) if "indices" in p else np.arange(len(P)).reshape(-1, 3)
                if np.linalg.det(M[:3, :3]) < 0: ix = ix[:, ::-1]
                out.setdefault(p.get("material", 0), []).append((P, nr / np.maximum(1e-9, np.linalg.norm(nr, axis=1, keepdims=True)), uv, ix))
        for c in n.get("children", []): go(c, M)
    for r in g.j["scenes"][g.j.get("scene", 0)]["nodes"]:
        if not only or g.j["nodes"][r]["name"].endswith(only):
            if only: g.j["nodes"][r]["translation"] = [0, 0, 0]
            go(r, np.eye(4))
    res = []
    for m, L in out.items():
        o = 0; ix = []
        for q in L: ix.append(q[3] + o); o += len(q[0])
        res.append((m, *[np.concatenate([q[k] for q in L]) for k in range(3)], np.concatenate(ix)))
    return res

def split(P, N, U, I, L):
    """cuts long edges in half until none is longer than L, so light has corners to live on"""
    for _ in range(7):
        E = np.stack([I, np.roll(I, -1, 1)], -1).reshape(-1, 2); l = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); long = l > L
        if not long.any(): break
        k = np.sort(E, 1); key = k[:, 0] * (len(P) + 1) + k[:, 1]; u, inv = np.unique(key[long], return_inverse=True); mid = np.full(len(E), -1); mid[long] = inv + len(P)
        A, B = u // (len(P) + 1), u % (len(P) + 1); n = N[A] + N[B]; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); P = np.concatenate([P, (P[A] + P[B]) / 2]); N = np.concatenate([N, n]); U = np.concatenate([U, (U[A] + U[B]) / 2])
        m = mid.reshape(-1, 3); c = (m >= 0).sum(1); out = [I[c == 0]]
        q = c == 3; i, mm = I[q], m[q]; out += [np.stack(x, 1) for x in ((i[:, 0], mm[:, 0], mm[:, 2]), (mm[:, 0], i[:, 1], mm[:, 1]), (mm[:, 2], mm[:, 1], i[:, 2]), (mm[:, 0], mm[:, 1], mm[:, 2]))]
        for r in range(3):
            i, mm = np.roll(I, -r, 1), np.roll(m, -r, 1)
            q = (c == 1) & (mm[:, 0] >= 0); out += [np.stack((i[q, 0], mm[q, 0], i[q, 2]), 1), np.stack((mm[q, 0], i[q, 1], i[q, 2]), 1)]
            q = (c == 2) & (mm[:, 2] < 0); out += [np.stack((i[q, 0], mm[q, 0], i[q, 2]), 1), np.stack((mm[q, 0], mm[q, 1], i[q, 2]), 1), np.stack((mm[q, 0], i[q, 1], mm[q, 1]), 1)]
        I = np.concatenate(out)
    return P, N, U, I

def weld(P, N, U, I):
    k = np.concatenate([np.round(P * 5000), np.round(N * 60), np.round(U * 8192)], 1).astype(np.int64); _, f, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); I = inv.reshape(-1)[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; return P[f], N[f], U[f], I

def simplify(P, I, target, err):
    d = np.zeros(I.size, np.uint32); n = mo.simplify(d, I.reshape(-1).astype(np.uint32), P.astype(np.float32).copy(order="C"), target_index_count=int(target) * 3, target_error=err); return d[:n].reshape(-1, 3).astype(np.int64)

def tangents(P, N, U, I):
    a, b = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]; s, t = U[I[:, 1]] - U[I[:, 0]], U[I[:, 2]] - U[I[:, 0]]; r = s[:, 0] * t[:, 1] - t[:, 0] * s[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]
    T = (a * t[:, 1:] - b * s[:, 1:]) / r; B = (b * s[:, :1] - a * t[:, :1]) / r; w = np.linalg.norm(np.cross(a, b), axis=1, keepdims=True); T = T / np.maximum(1e-9, np.linalg.norm(T, axis=1, keepdims=True)) * w; B = B / np.maximum(1e-9, np.linalg.norm(B, axis=1, keepdims=True)) * w
    TT, BB = np.zeros_like(P), np.zeros_like(P)
    for k in range(3): np.add.at(TT, I[:, k], T); np.add.at(BB, I[:, k], B)
    TT -= N * (TT * N).sum(1, keepdims=True); l = np.linalg.norm(TT, axis=1, keepdims=True); alt = np.cross(N, [0, 1, 0]) + 1e-6; TT = np.where(l > 1e-9, TT / np.maximum(l, 1e-9), alt / np.linalg.norm(alt, axis=1, keepdims=True))
    return np.concatenate([TT, np.where((np.cross(N, TT) * BB).sum(1, keepdims=True) < 0, 1.0, -1.0)], 1) # v runs down the picture

def islands(n, P, I):
    """which connected piece each corner belongs to, joining corners in the same place"""
    _, w = np.unique(np.round(P * 2000).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1); from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    J = w[I]; e = np.concatenate([J[:, [0, 1]], J[:, [1, 2]]]); m = w.max() + 1; _, c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(m, m)), directed=False); return c[w]

def outside(S, vox=.007):
    """which triangles can be seen from outside at all: the insides of drawers and mattresses are left out"""
    A = np.concatenate([s[0] for s in S]); lo = A.min(0) - 4 * vox; n = np.ceil((A.max(0) - lo) / vox).astype(int) + 5; W = np.zeros(n, bool); rnd = np.random.default_rng(1); pts = []
    for P, I in S:
        T = P[I]; e = np.linalg.norm(T - np.roll(T, 1, 1), axis=2); c = np.clip(np.ceil(e.max(1) / vox * 1.3).astype(int), 1, 400); at = []; q = []
        for m in np.unique(c): # rows of points across each triangle
            j = np.flatnonzero(c == m); a, b = np.meshgrid(np.arange(m + 1), np.arange(m + 1)); k = a + b <= m; w = np.stack([a[k], b[k], m - a[k] - b[k]], 1) / m
            for z in range(0, len(j), max(1, 2000000 // len(w))): J = j[z:z + max(1, 2000000 // len(w))]; v = np.einsum("nk,tkc->tnc", w, T[J]); g = ((v - lo) / vox).astype(np.int32); W[g[..., 0], g[..., 1], g[..., 2]] = True; s_ = np.arange(0, len(w), max(1, len(w) // 40)); at.append(np.repeat(J, len(s_))); q.append(g[:, s_].reshape(-1, 3))
        pts.append((np.concatenate(at), np.concatenate(q), len(I)))
    from scipy import ndimage as nd; lab, _ = nd.label(~W); air = lab == lab[0, 0, 0]; air = nd.binary_dilation(air, np.ones((3, 3, 3), bool), 1); out = []
    for at, g, m in pts: ok = np.zeros(m, bool); np.logical_or.at(ok, at, air[g[:, 0], g[:, 1], g[:, 2]]); out.append(ok)
    return out

def make(e):
    o = e["o"]; g = load(e); S = [(g, *s) for s in parts(g, o.get("node"))]
    if "pot" in o: # stand the plant in a planter, with earth in it
        pid, w = o["pot"].split(","); pg = load(dict(src=pid)); Q = parts(pg); q = np.concatenate([s[1] for s in Q]); a, b = q.min(0), q.max(0); f = float(w) / (b[0] - a[0]); mid = (a + b) / 2; foot = np.concatenate([s[2] for s in S]); foot = foot[foot[:, 1] < foot[:, 1].min() + .03]; cx, cz = foot[:, 0].mean(), foot[:, 2].mean(); h = (b[1] - a[1]) * f
        S = [(s[0], s[1], s[2] + [-cx, h * .86 - foot[:, 1].min() - .01, -cz], *s[3:]) for s in S] + [(pg, s[0], (s[1] - [mid[0], a[1], mid[2]]) * f, *s[2:]) for s in Q]
        t = np.linspace(0, 2 * np.pi, 25)[:-1]; r = float(w) * .44; P = np.concatenate([[[0, h * .87, 0]], np.stack([np.cos(t) * r, np.full(24, h * .86), np.sin(t) * r], 1)]); S.append((None, 0, P, np.tile([0., 1, 0], (25, 1)), (P[:, [0, 2]] * 4).astype(np.float32), np.array([[0, (i + 1) % 24 + 1, i + 1] for i in range(24)])))
    S = [(s[0], s[1], *s[2:]) for s in S]
    if "keep" in o: # only the part between two places across its width
        q = np.concatenate([s[2] for s in S]); a_, b_ = q[:, 0].min(), np.ptp(q[:, 0]); x0_, x1_ = map(float, o["keep"].split("-")); S = [(*s[:5], s[5][((s[2][s[5]][:, :, 0].mean(1) - a_) / b_ >= x0_) & ((s[2][s[5]][:, :, 0].mean(1) - a_) / b_ <= x1_)], *s[6:]) for s in S]
        S = [(*s[:2], *[v[np.unique(s[5])] for v in s[2:5]], np.searchsorted(np.unique(s[5]), s[5]), *s[6:]) for s in S if len(s[5])]
    if "cord" in o: # a shorter cord. cord=bottom-top-metres: the bare part of the cord, as shares of the height, and how much to take out of it
        q = np.concatenate([s[2] for s in S]); a_, b_ = q[:, 1].min(), np.ptp(q[:, 1]); x0_, x1_, cut_ = map(float, o["cord"].split("-")); k_ = .01 if b_ > 20 else 1.
        for s in S: t_ = np.clip(((s[2][:, 1] - a_) / b_ - x0_) / (x1_ - x0_), 0, 1); s[2][:, 1] -= t_ * cut_ / k_
    os.makedirs(OUT, exist_ok=True); allp = np.concatenate([s[2] for s in S])
    ang = np.radians(float(o.get("turn", 0))); R = np.array([[np.cos(ang), 0, np.sin(ang)], [0, 1, 0], [-np.sin(ang), 0, np.cos(ang)]]); allp = allp @ R.T; lo, hi = allp.min(0), allp.max(0); k = 1.0
    if hi.max() - lo.min() > 20: k = .01
    if "h" in o: k = float(o["h"]) / (hi[1] - lo[1])
    if "w" in o: k = float(o["w"]) / (hi[0] - lo[0])
    c = (lo + hi) / 2; off = {"ceil": [c[0], hi[1], c[2]], "wall": [c[0], c[1], lo[2]]}.get(e["place"], [c[0], lo[1], c[2]]); big = e["place"] in ("floor", "rug") and (hi - lo).max() * k > .9
    tot = sum(len(s[5]) for s in S); foliage = e["kind"] == "plant"; cap = 26000 if foliage else 22000 if big else int(o.get("cap", 9000)); surf = []; blob = b""; raw = {}
    def put(a):
        nonlocal blob; blob += b'\0' * (-len(blob) % 8); at = len(blob); blob += a.tobytes(); return at
    size = (hi - lo) * k; H = size[1]
    soft = {}
    if e["kind"] not in ("plant", "rug", "art", "mirror") and "lum" not in o and ((hi - lo).max() * k > .45 or tot > 20000):
        seen = outside([((s[2] @ R.T - off) * k, s[5]) for s in S]); S = [(*s[:5], s[5][q]) for s, q in zip(S, seen) if q.any()]; gone = 1 - sum(q.sum() for q in seen) / max(1, sum(len(q) for q in seen))
        S = [(*s[:2], *[v[np.unique(s[5])] for v in s[2:5]], np.searchsorted(np.unique(s[5]), s[5])) for s in S]; tot = sum(len(s[5]) for s in S)
    else: gone = 0
    if e["key"] in bedding.LOOK: # the bedding is worked out in the bed's own measure, metres from the middle of its foot print
        q = [((s[2] @ R.T - off) * k, s[5]) for s in S]; at = np.cumsum([0] + [len(x[0]) for x in q]); lk = bedding.LOOK[e["key"]]
        for part, P, N, U, I in bedding.make(e["key"], np.concatenate([x[0] for x in q]), np.concatenate([x[1] + at[j] for j, x in enumerate(q)])): soft[len(S)] = (part, lk[0] if part == "duvet" else "#fbfaf6" if part in ("sheet", "pillow") else lk[1]); S.append((None, 0, P, N, U, I))
    for n, (g, m, P, N, U, I) in enumerate(S):
        if n in soft: c_ = [int(soft[n][1][j:j + 2], 16) / 255 for j in (1, 3, 5)]
        else: P = (P @ R.T - off) * k; N = N @ R.T
        mat = dict(pbrMetallicRoughness=dict(baseColorFactor=[*[v ** 2.2 for v in c_], 1], roughnessFactor=.95, metallicFactor=0)) if n in soft else g.j["materials"][m] if g and g.j.get("materials") else {} if g else dict(pbrMetallicRoughness=dict(baseColorFactor=[.035, .022, .014, 1], roughnessFactor=1, metallicFactor=0)); pb = mat.get("pbrMetallicRoughness", {}); cut = mat.get("alphaMode") in ("MASK", "BLEND")
        if n in soft: want = 1e9
        else: P, N, U, I = weld(P, N, U, I); want = max(200, cap * len(I) / tot)
        if len(I) > want: I = simplify(P, I, want, .02 if foliage else float(o.get("err", .004)))
        used = np.unique(I); mp = np.full(len(P), -1); mp[used] = np.arange(len(used)); P, N, U, I = P[used], N[used], U[used], mp[I]
        area = .5 * np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1).sum(); L = .3 if foliage else max(.045 if not big else .07, np.sqrt(area / (9000 if e["kind"] == "sofa" else 4500)))
        if n not in soft:
            for w_ in (1, 1.3, 1.7, 2.2): # no piece needs more corners than this for its light
                t_ = split(P, N, U, I, L * w_)
                if len(t_[0]) < (34000 if big else 16000): break
            P, N, U, I = t_
        # pictures
        G = g.img if g else lambda t: None; ab = G(pb.get("baseColorTexture")); nm = G(mat.get("normalTexture")); rm = G(pb.get("metallicRoughnessTexture")); ao = G(mat.get("occlusionTexture")); sz = 2048 if e["place"] == "rug" or (big and e["kind"] in ("sofa",)) else 1024; f = pb.get("baseColorFactor", [1, 1, 1, 1])
        al = None
        if ab is None: ab = Image.new("RGB", (8, 8), tuple(int(255 * min(1, max(0, x)) ** (1 / 2.2)) for x in f[:3]))
        else:
            if ab.mode in ("RGBA", "LA") and cut: al = ab.convert("RGBA").getchannel("A")
            ab = ab.convert("RGBA" if al else "RGB"); ab.thumbnail((sz, sz), Image.LANCZOS)
        A = np.asarray(ab.convert("RGB"), np.float32) / 255; lin = A ** 2.2; name = f"{OUT}/{e['key']}_{n}"
        if al: ab.save(name + "_a.webp", quality=88, method=6)
        else: ab.convert("RGB").save(name + "_a.webp", quality=88, method=4)
        def fit(im, s): im = im.copy(); im.thumbnail((s, s), Image.LANCZOS); return im
        if nm is not None: fit(nm.convert("RGB"), 1024).save(name + "_n.webp", quality=90, method=4)
        if rm is not None:
            rr = fit(rm.convert("RGB"), 1024); r_, g_, b_ = rr.split(); aa = fit(ao.convert("RGB"), 1024).split()[0].resize(rr.size) if ao is not None else Image.new("L", rr.size, 255); Image.merge("RGB", (aa, g_, b_)).save(name + "_r.webp", quality=84, method=4)
        # colour near each corner, for bounced light
        sm = np.asarray(Image.fromarray((np.clip(lin, 0, 1) * 255).astype(np.uint8)).resize((64, 64), Image.BOX), np.float32) / 255; ux = np.clip((np.mod(U, 1) * 64).astype(int), 0, 63); col = sm[ux[:, 1], ux[:, 0]] * np.array(f[:3])
        T = tangents(P, N, U, I); mask = np.zeros(len(P)); glow = np.zeros(len(P)); trans = np.zeros(len(P)); isl = islands(len(P), P, I); tri = isl[I[:, 0]]; ta = .5 * np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1); ids = np.unique(isl)
        ia = {i: ta[tri == i].sum() for i in ids}; ic = {i: col[isl == i].mean(0) for i in ids}
        if n in soft: mask[:] = 1
        elif o.get("r"):
            top = max(ids, key=lambda i: ia[i]); main = ic[top]; tone = lambda c: c / (c.sum() + 1e-4)
            for i in ids:
                if np.abs(tone(ic[i]) - tone(main)).max() < .07 and .4 < (ic[i].mean() + .01) / (main.mean() + .01) < 2.5 and (ia[i] > .003 or len(ids) < 4): mask[isl == i] = 1
        bulb = None
        if "lamp" in o:
            a, b = map(float, o["lamp"].split("-")); y0 = P[:, 1].min() if n == 0 else 0; base = -H if e["place"] == "ceil" else (-H / 2 if e["place"] == "wall" else 0); lo_, hi_ = base + a * H - .004, base + b * H + .004
            if "globe" in o:
                for i in ids:
                    q = isl == i; yy = P[q, 1]
                    if yy.min() >= lo_ and yy.max() <= hi_ and ic[i].mean() > .18 and np.ptp(P[q], axis=0).max() > .09: glow[q] = 1; trans[q] = .92
            if not glow.any(): q = (P[:, 1] > lo_) & (P[:, 1] < hi_) & (col.mean(1) > .16); glow[q] = 1; trans[q] = .92 if "globe" in o else .5
        if foliage and al is not None: trans[:] = .45; 
        elif foliage and col[:, 1].mean() > col[:, 0].mean() * 1.05: trans[:] = 0
        lods = []; full = I; cnt = len(I)
        for q, er in ((.35, .015), (.1, .05)) if "err" not in o else ((.6, .0016),):
            if cnt * q > 150:
                s = simplify(P, full, cnt * q, er)
                if len(s) < cnt * .8: lods.append((float(er * size.max() * .5), s))
        pl, ph_ = P.min(0), P.max(0); ul, uh = U.min(0), U.max(0); q16 = lambda v, a, b: np.clip(np.round((v - a) / np.maximum(b - a, 1e-9) * 65535), 0, 65535).astype(np.uint16); s8 = lambda v: np.clip(np.round(v * 127), -127, 127).astype(np.int8)
        raw[n] = (P, glow, isl)
        surf.append(dict(**(dict(part=soft[n][0]) if n in soft else {}), n=len(P), pl=[float(v) for v in pl], ph=[float(v) for v in ph_], ul=[float(v) for v in ul], uh=[float(v) for v in uh], q=put(np.concatenate([q16(P, pl, ph_), q16(U, ul, uh)[:, :1]], 1)), v=put(q16(U, ul, uh)[:, 1:]), nt=put(np.concatenate([s8(N), s8(T)], 1)), col=put(np.concatenate([np.clip(np.where(glow[:, None] > 0, 1, col) * 255, 0, 255), trans[:, None] * 255], 1).astype(np.uint8)), att=put((np.stack([mask, glow, np.clip(P[:, 1] / max(H, .01), 0, 1), trans], 1) * 255).astype(np.uint8)),
            idx=put(full.astype(np.uint32)), tris=len(full), lods=[dict(e=round(x, 4), idx=put(y.astype(np.uint32)), tris=len(y)) for x, y in lods], cut=bool(al), nmap=nm is not None, rmap=rm is not None, two=bool(mat.get("doubleSided")) or foliage, rough=pb.get("roughnessFactor", 1), metal=pb.get("metallicFactor", 1 if rm is not None else 0), main=[round(float(x), 4) for x in (np.average(col[mask > 0], axis=0) if mask.any() else np.full(3, .5))],
            glow=[[round(float(v), 3) for v in P[glow > 0].min(0)], [round(float(v), 3) for v in P[glow > 0].max(0)]] if glow.any() else None))
    lo2, hi2 = (lo - off) * k, (hi - off) * k; bulbs = []
    if "lum" in o:
        rec = []
        for n, s in enumerate(surf):
            if not s["glow"]: continue
            P, G, isl = raw[n]; G = G > 0
            if "globe" in o:
                for i in np.unique(isl[G]):
                    q = P[isl == i]; a, b = q.min(0), q.max(0)
                    if (b - a).max() > .07 and not any(np.linalg.norm((a + b) / 2 - np.array(r[0])) < .15 for r in rec): rec.append(([float(v) for v in (a + b) / 2], float((b - a).max() / 2)))
            else: a, b = P[G].min(0), P[G].max(0); rec.append(([float(v) for v in (a + b) / 2], .035))
        if not rec: # a bulb up inside an open shade
            y = lo2[1] + (min(.16, (hi2 - lo2)[1] * .2) if e["place"] == "ceil" else (hi2 - lo2)[1] * .5); rec = [([0.0, float(y), float(hi2[2] - .09 if e["place"] == "wall" else 0)], .035)]
        bulbs = [dict(p=[round(v, 3) for v in p], r=round(r, 3)) for p, r in rec]
    head = dict(key=e["key"], lo=[round(float(v), 4) for v in lo2], hi=[round(float(v), 4) for v in hi2], surf=surf, bulbs=bulbs); j = json.dumps(head, separators=(",", ":")).encode(); j += b" " * (-(len(j) + 8) % 16)
    open(f"{OUT}/{e['key']}.hpm", "wb").write(b"HPM1" + struct.pack("<I", len(j)) + j + blob)
    return f"{e['key']:16} {'x'.join('%.2f' % v for v in size)} inside {gone:.0%} surf {len(S)} corners {sum(s['n'] for s in surf)} tris {sum(s['tris'] for s in surf)}/{tot} parts {list(soft.values())} mask {[round(float(np.frombuffer(blob, np.uint8, s['n'] * 4, s['att'])[0::4].mean() / 255), 2) for s in surf]} bulbs {bulbs}"
def safe(e):
    try: return make(e)
    except Exception as x: import traceback; return f"FAILED {e['key']} {x!r} {traceback.format_exc().splitlines()[-3]}"
if __name__ == "__main__":
    want = sys.argv[1:]; L = [e for e in catalog.items() if not want or e["key"] in want]
    with cf.ProcessPoolExecutor(4) as ex:
        for r in ex.map(safe, L): print(r, flush=True)
