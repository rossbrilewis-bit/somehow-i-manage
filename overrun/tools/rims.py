"""Wheels drawn from scratch, for the cars whose own were flat or bent. usage: python rims.py CARS_DIR   (changes the .npz files in place; run after cars.py, before pack.mjs)"""
import sys, os, json, math, numpy as np
d = sys.argv[1]
KIND = {  # spokes, twist (radians from hub to rim), width at hub and rim, how far the middle sits in, thickness, colour, roughness, lip colour
    'vela': dict(n=10, twist=.62, w=(.034, .062), dish=.035, t=.02, col=(.42, .235, .10), r=.24, lip=(.5, .3, .15), split=0, hub=.062, cap=(.02, .02, .022)),
    'goblin': dict(n=10, twist=.0, w=(.026, .018), dish=.045, t=.026, col=(.045, .045, .05), r=.3, lip=(.35, .35, .36), split=.055, hub=.06, cap=(.5, .2, .02)),
    'falke': dict(n=16, twist=.0, w=(.016, .017), dish=.03, t=.024, col=(.55, .56, .58), r=.26, lip=(.75, .75, .77), split=.0, hub=.07, cap=(.03, .03, .035), cross=.17),
    'brannock': dict(n=5, twist=.0, w=(.058, .05), dish=.05, t=.035, col=(.06, .06, .065), r=.4, lip=(.82, .82, .84), split=0, hub=.066, cap=(.75, .75, .77)),
    'sorano': dict(n=9, twist=.0, w=(.03, .02), dish=.045, t=.028, col=(.33, .33, .35), r=.28, lip=(.62, .62, .64), split=.05, hub=.062, cap=(.02, .02, .022)),
    'zip': dict(n=7, twist=.0, w=(.05, .03), dish=.02, t=.016, col=(.42, .43, .45), r=.35, lip=(.42, .43, .45), split=0, hub=.05, cap=(.3, .3, .32)),
    'pepper': dict(n=5, twist=.0, w=(.028, .02), dish=.03, t=.02, col=(.05, .05, .055), r=.3, lip=(.5, .5, .52), split=.06, hub=.052, cap=(.02, .02, .022)),
    'linnet': dict(n=7, twist=.0, w=(.034, .026), dish=.03, t=.022, col=(.3, .31, .33), r=.25, lip=(.45, .46, .48), split=.0, hub=.054, cap=(.02, .02, .022), cross=.05),
    'skov': dict(n=8, twist=.0, w=(.036, .032), dish=.05, t=.026, col=(.72, .72, .70), r=.38, lip=(.72, .72, .70), split=0, hub=.058, cap=(.05, .05, .055)),
    'varg': dict(n=12, twist=.0, w=(.018, .015), dish=.045, t=.024, col=(.46, .30, .09), r=.32, lip=(.5, .34, .12), split=0, hub=.06, cap=(.02, .02, .022)),
    'moor': dict(n=5, twist=.0, w=(.07, .075), dish=.03, t=.028, col=(.16, .16, .165), r=.4, lip=(.3, .3, .31), split=0, hub=.062, cap=(.02, .02, .022)),
    'lancet': dict(n=6, twist=.0, w=(.052, .062), dish=.07, t=.03, col=(.5, .45, .36), r=.4, lip=(.7, .68, .64), split=0, hub=.05, cap=(.55, .52, .45)),
    'decima': dict(n=10, twist=.25, w=(.02, .018), dish=.05, t=.022, col=(.06, .06, .064), r=.3, lip=(.16, .16, .165), split=0, hub=.045, cap=(.55, .3, .04)),
    'aurel': dict(n=9, twist=.2, w=(.024, .03), dish=.03, t=.02, col=(.022, .022, .024), r=.3, lip=(.08, .08, .085), split=0, hub=.055, cap=(.5, .35, .05)),
}
# pressed steel: colour, roughness, metal, how far in, round holes, hub cap colour
PRESSED = dict(pip=((.03, .03, .032), .5, 0, .3, 0, (.3, .3, .3)), wasp=((.5, .5, .52), .3, 1, .32, 0, (.05, .05, .05)), needle=((.55, .36, .1), .3, 1, .32, 0, (.05, .05, .05)), carrier=((.35, .36, .37), .5, .3, .16, 12, (.04, .04, .045)), drover=((.55, .55, .56), .22, 1, .2, 8, (.6, .6, .62)), bertil=((.42, .4, .36), .55, 0, .12, 6, (.3, .3, .3)))
def shell(quads, col, mat, crease=38):  # quads or triangles of points to a mesh with soft normals across gentle bends
    T = [];
    for q in quads: q = [np.array(p, float) for p in q]; T += [(q[0], q[1], q[2])] + ([(q[0], q[2], q[3])] if len(q) == 4 else [])
    T = np.array(T); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(n, axis=1); T, n, l = T[l > 1e-10], n[l > 1e-10], l[l > 1e-10]; u = n / l[:, None]; at = {}
    for i, t in enumerate(T):
        for p in t: at.setdefault(tuple(p.round(5)), []).append(i)
    P, N, I, seen = [], [], [], {}
    for i, t in enumerate(T):
        for p in t:
            m = sum((n[j] for j in at[tuple(p.round(5))] if u[j] @ u[i] > math.cos(math.radians(crease))), np.zeros(3)); m /= np.linalg.norm(m) + 1e-12; k = (*p.round(5), *m.round(2))
            if k not in seen: seen[k] = len(P); P.append(p); N.append(m)
            I.append(seen[k])
    P = np.array(P); return dict(P=P, N=np.array(N), U=np.zeros((len(P), 2)), I=np.array(I), col=np.tile(col, (len(P), 1)), mat=np.tile([mat, 1, 0], (len(P), 1)))
def lathe(prof, seg, col, r): a = np.arange(seg + 1) / seg * 2 * math.pi; at = lambda x, q, t: (x, q * math.cos(t), q * math.sin(t)); return shell([(at(*p, a[i]), at(*q, a[i]), at(*q, a[i + 1]), at(*p, a[i + 1])) for p, q in zip(prof, prof[1:]) for i in range(seg)], col, r)
def blade(K, rim, xf, th0, side, lean):  # one spoke from the hub to the rim
    M = 7; rows = []
    for k in range(M + 1):
        t = k / M; r = K['hub'] * .8 + (rim - .012 - K['hub'] * .8) * t; th = th0 + K['twist'] * t ** 1.25 + side * K.get('split', 0) / max(rim, .1) * t * 1.7 + lean * K.get('cross', 0) * t; w = (K['w'][0] + (K['w'][1] - K['w'][0]) * t) / 2; x = xf - K['dish'] * (1 - t) ** 1.6 - .006 * math.sin(t * math.pi); c, s = math.cos(th), math.sin(th); o = np.array([0, c * r, s * r]); e = np.array([0, -s, c]); X = np.array([1., 0, 0]); tip = .012 if K['twist'] else 0; b = min(w * .45, .006); tk = K['t'] * (1.15 - .35 * t)
        rows.append([o + X * (x - tk) - e * w * .8, o + X * (x - b) - e * w + X * -tip, o + X * (x - tip) - e * (w - b), o + X * x + e * (w - b), o + X * (x - b) + e * w, o + X * (x - tk) + e * w * .8])
    return [(rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]) for k in range(M) for i, j in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 0))]
def pressed(key, rim, w):
    col, r, metal, inn, holes, cap = PRESSED[key]; h = w / 2; k = rim / .22; xf = h - w * inn; H = .055 * k; col = np.array(col); out = []
    a = lathe([(h - .003 * k, rim + .008 * k), (h, rim + .003 * k), (h - .004 * k, rim - .004 * k), (h - .02 * k, rim - .010 * k), (xf + .012 * k, rim - .026 * k), (xf - .006 * k, rim - .034 * k), (xf - .012 * k, rim * .74), (xf + .008 * k, rim * .56), (xf + .012 * k, H * 1.35), (xf + .002 * k, H * 1.1)], 40, col, r); a['mat'][:, 1] = metal; out.append(a)
    c = lathe([(xf + .002 * k, H * 1.12), (xf + .022 * k, H * 1.0), (xf + .034 * k, H * .8), (xf + .038 * k, H * .4), (xf + .038 * k, 0)], 24, cap, .3); c['mat'][:, 1] = metal; out.append(c)
    b = lathe([(-h + .012, rim + .004), (-h + .02, rim - .02 * k), (xf - .02 * k, rim - .036 * k)], 24, tuple(col * .5), .6); b['mat'][:, 1] = 0; out.append(b)
    for i in range(holes):
        t = (i + .5) / holes * 2 * math.pi; q = lathe([(xf + .004 * k, rim * .072), (xf + .006 * k, rim * .064), (xf + .0055 * k, 0)], 12, (.004, .004, .004), .9); q['mat'][:, 1] = 0; q['P'][:, 1] += math.cos(t) * rim * .72; q['P'][:, 2] += math.sin(t) * rim * .72; out.append(q)
    for i in range(3 if rim < .1 else 5): t = i / (3 if rim < .1 else 5) * 2 * math.pi; q = lathe([(xf + .010 * k, .011 * k), (xf + .022 * k, .010 * k), (xf + .024 * k, 0)], 6, (.2, .2, .2), .35); q['P'][:, 1] += math.cos(t) * H * 1.5; q['P'][:, 2] += math.sin(t) * H * 1.5; out.append(q)
    return out
for key, K in {**KIND, **{k: None for k in PRESSED}}.items():
    if not os.path.exists(f'{d}/{key}.npz') or len(sys.argv) > 2 and key not in sys.argv[2:]: continue
    f = f'{d}/{key}.npz'; z = dict(np.load(f)); info = json.load(open(f'{d}/{key}.json')); w, rim = info['w'][0], info['rim']; h = w / 2; tyre = z['wheel_mat'].reshape(-1, 3)[:, 2] > 4.5; xf = h - .022; B = []
    if K is None: B = pressed(key, rim, w)
    if K:
        prof = [(h - .006, rim + .010), (h - .003, rim + .004), (h - .006, rim - .004), (h - .02, rim - .009), (h - .045, rim - .014), (h - .075, rim - .03), (-h + .04, rim - .035), (-h + .015, rim - .012), (-h + .006, rim + .006)]; B.append(lathe(prof[:5], 48, K['lip'], .16)); B.append(lathe(prof[4:], 32, tuple(c * .5 for c in K['col']), .45))
        q = []
        for i in range(K['n']):
            th = i / K['n'] * 2 * math.pi
            for side, lean in ([(0, 0)] if not K.get('split') and not K.get('cross') else [(-1, 0), (1, 0)] if K.get('split') else [(0, -1), (0, 1)]): q += blade(K, rim, xf, th, side, lean)
        B.append(shell(q, K['col'], K['r'])); xh = xf - K['dish'] + .004; H = K['hub']; B.append(lathe([(xh - .05, H * 1.02), (xh, H), (xh + .006, H * .9), (xh + .005, H * .5)], 24, K['col'], K['r'])); B.append(lathe([(xh + .004, H * .52), (xh + .02, H * .48), (xh + .024, H * .38), (xh + .022, 0)], 20, K['cap'], .3))
        for i in range(5):  # nuts
            a = (i + .5) / 5 * 2 * math.pi; cy, cz = math.cos(a) * H * .73, math.sin(a) * H * .73; g = lathe([(xh, .0085), (xh + .014, .008), (xh + .016, 0)], 6, (.12, .12, .13), .35); g['P'][:, 1] += cy; g['P'][:, 2] += cz; B.append(g)
    ty = np.flatnonzero(tyre); re = np.full(len(tyre), -1); re[ty] = np.arange(len(ty)); I = z['wheel_I'].reshape(-1, 3); I = re[I[tyre[I].all(1)]].reshape(-1); out = {k: [] for k in ('P', 'N', 'U', 'I', 'col', 'mat', 'ao')}; off = 0
    for b in B: b['ao'] = np.clip(.3 + (b['P'][:, 0] - (h - .13)) / .12 * .7, .22, 1)
    B.append(dict(P=z['wheel_P'].reshape(-1, 3)[ty], N=z['wheel_N'].reshape(-1, 3)[ty], U=z['wheel_U'].reshape(-1, 2)[ty], I=I, col=z['wheel_col'].reshape(-1, 3)[ty], mat=z['wheel_mat'].reshape(-1, 3)[ty], ao=z['wheel_ao'][ty]))
    for b in B:
        for k in out: out[k].append(b[k] + off if k == 'I' else b[k])
        off += len(b['P'])
    for k in out: z['wheel_' + k] = np.concatenate(out[k]).astype('u4' if k == 'I' else 'f4')
    # the brake disc hides behind the spokes
    P = z['disc_P'].reshape(-1, 3); P[:, 0] += -.03 - P[:, 0].mean(); P[:, 1:] *= rim * .74 / np.abs(P[:, 1]).max(); z['disc_P'] = P.astype('f4'); info['tris']['wheel'] = len(z['wheel_I']) // 3; np.savez_compressed(f, **z); json.dump(info, open(f'{d}/{key}.json', 'w')); print(key, len(z['wheel_I']) // 3)
if len(sys.argv) > 2: sys.exit()  # only the wheels of the ones named
for key in ('cumbre',):
    f = f'{d}/{key}.npz'; z = dict(np.load(f)); P = z['disc_P'].reshape(-1, 3); P[:, 0] += -.035 - P[:, 0].mean(); z['disc_P'] = P; np.savez_compressed(f, **z)
# the muscle car's grille and the coupe's were bright metal
for key, z0, y0, y1 in (('brannock', 2.18, .55, .95), ('falke', 1.75, .35, .85)):
    f = f'{d}/{key}.npz'; z = dict(np.load(f)); P, c, m = z['trim_P'].reshape(-1, 3), z['trim_col'].reshape(-1, 3), z['trim_mat'].reshape(-1, 3); on = (P[:, 2] > z0) & (P[:, 1] > y0) & (P[:, 1] < y1) & (np.abs(P[:, 0]) < .62) & (m[:, 2] < .5)
    if key == 'brannock': on &= P[:, 1] > .62
    c[on] = np.minimum(c[on], .03); m[on, 0] = np.maximum(m[on, 0], .5); m[on, 1] = 0; z['trim_col'], z['trim_mat'] = c, m; np.savez_compressed(f, **z); print(key, 'grille', on.sum())
def box(x0, x1, y0, y1, z0, z1, col, r, metal=0):
    p = lambda i: (x1 if i & 1 else x0, y1 if i & 2 else y0, z1 if i & 4 else z0); b = shell([(p(4), p(5), p(7), p(6)), (p(1), p(0), p(2), p(3)), (p(5), p(1), p(3), p(7)), (p(0), p(4), p(6), p(2)), (p(6), p(7), p(3), p(2)), (p(0), p(1), p(5), p(4))], col, r); b['mat'][:, 1] = metal; b['ao'] = np.full(len(b['P']), .55); return b
f = f'{d}/brannock.npz'; z = dict(np.load(f)); new = [box(-.62, .62, .58, .9, 2.02, 2.1, (.008, .008, .008), .7)] + [box(-.56, .56, .635 + i * .032, .645 + i * .032, 2.1, 2.17, (.09, .09, .095), .35, 1) for i in range(7)] + [box(-.012, .012, .62, .85, 2.12, 2.18, (.12, .12, .125), .35, 1)]; off = len(z['trim_P']) if z['trim_P'].ndim > 1 else len(z['trim_P']) // 3
for b in new:
    for k in ('P', 'N', 'U', 'I', 'col', 'mat', 'ao'): v = b[k].reshape(-1) + off if k == 'I' else b[k]; a = z['trim_' + k]; v = v.reshape(-1, 3) if k == 'I' and a.ndim > 1 else v; z['trim_' + k] = np.concatenate([a, v.astype(a.dtype)])
    off += len(b['P'])
np.savez_compressed(f, **z)
# The steering wheels that came with the cars are stuck fast: the game draws one that turns (src/gfx/helm.ts), so take these out.
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
for key, near in dict(brannock=[(.36, .97, .19)], falke=[(.39, .88, .24)], cumbre=[(-.01, .64, .69), (-.01, .6, .7)], sorano=[(.48, .8, .39)]).items():
    f = f'{d}/{key}.npz'; z = dict(np.load(f)); P = z['trim_P'].reshape(-1, 3); I = z['trim_I'].reshape(-1, 3); inv = np.unique(np.round(P / .0015).astype(int), axis=0, return_inverse=True)[1].ravel(); J = inv[I]; n = inv.max() + 1; L = connected_components(coo_matrix((np.ones(len(J) * 2), (np.r_[J[:, 0], J[:, 1]], np.r_[J[:, 1], J[:, 2]])), shape=(n, n)), False)[1][inv]; out = []
    for q in np.unique(L): Q = P[L == q]; m = (Q.min(0) + Q.max(0)) / 2; s = Q.max(0) - Q.min(0); out += [q] if any(np.abs(m - np.array(w)).max() < .012 for w in near) and .22 < s[0] < .4 else []
    if key == 'falke': c = z['trim_col'].reshape(-1, 3); Q = np.abs(P - np.array([.39, .93, .52])); q = np.bincount(L[(Q < [.25, .15, .18]).all(1)]).argmax(); c[L == q] *= [.03, .2, .2]; z['trim_col'] = c.reshape(z['trim_col'].shape)  # the hood over the dials was bright red
    keep = ~np.isin(L[I[:, 0]], out); z['trim_I'] = I[keep].reshape(z['trim_I'].shape if z['trim_I'].ndim == 1 and keep.all() else (-1, 3) if z['trim_I'].ndim > 1 else -1); print(key, 'steering wheel out:', (~keep).sum(), 'triangles'); np.savez_compressed(f, **z)
# Vela's tail: twin oval exhausts, a plinth for the plate, fins below and a bright lip along the join.
def put(f, new):
    z = dict(np.load(f)); off = z['trim_P'].reshape(-1, 3).shape[0]
    for b in new:
        for k in ('P', 'N', 'U', 'I', 'col', 'mat', 'ao'): v = b[k].reshape(-1) + off if k == 'I' else b[k]; a = z['trim_' + k]; v = v.reshape(-1, 3) if k == 'I' and a.ndim > 1 else v; z['trim_' + k] = np.concatenate([a, v.astype(a.dtype)])
        off += len(b['P'])
    np.savez_compressed(f, **z)
def oval(cx, cy, w, h, n=28):  # a slot with round ends
    r = h / 2; pts = []
    for i in range(n): a = 2 * math.pi * (i + .5) / n; x, y = math.cos(a), math.sin(a); pts.append((cx + x * r + (w / 2 - r) * (1 if x > 0 else -1), cy + y * r))
    return pts
def tube(cx, cy, w, h, col, r, metal, steps):  # steps: (how much smaller, z), one after the other
    q = []
    for (s0, z0), (s1, z1) in zip(steps, steps[1:]):
        A, B = oval(cx, cy, w - 2 * s0, h - 2 * s0), oval(cx, cy, w - 2 * s1, h - 2 * s1); q += [((*A[i], z0), (*A[(i + 1) % len(A)], z0), (*B[(i + 1) % len(B)], z1), (*B[i], z1)) for i in range(len(A))]
    b = shell(q, col, r, 50); b['mat'][:, 1] = metal; b['ao'] = np.full(len(b['P']), .8); return b
# Noses of their own. The coupe came with a real maker's twin grille and the grand tourer with a picture pasted across its mouth: each gets one of ours.
def slab(rows, col, r, metal, thick=.03):  # rows of (y, half width, z in the middle, how far the ends curve back), top to bottom
    q = []; N = 12; at = lambda R, k: (R[1] * (k / N * 2 - 1), R[0], R[2] - R[3] * (k / N * 2 - 1) ** 2); back = lambda p: (p[0], p[1], p[2] - thick)
    for A, B in zip(rows, rows[1:]): q += [(at(A, k + 1), at(A, k), at(B, k), at(B, k + 1)) for k in range(N)]
    for R, up in ((rows[0], 1), (rows[-1], 0)): q += [(back(at(R, k)), at(R, k), at(R, k + 1), back(at(R, k + 1))) if up else (at(R, k), back(at(R, k)), back(at(R, k + 1)), at(R, k + 1)) for k in range(N)]
    for A, B in zip(rows, rows[1:]): q += [(back(at(A, 0)), back(at(B, 0)), at(B, 0), at(A, 0)), (at(A, N), at(B, N), back(at(B, N)), back(at(A, N)))]
    b = shell(q, col, r, 30); b['mat'][:, 1] = metal; b['ao'] = np.full(len(b['P']), .8); return b
def tones(f, at, col=None, r=None):  # recolour a part of the trim, and take its picture off
    z = dict(np.load(f)); P, c, m = z['trim_P'].reshape(-1, 3), z['trim_col'].reshape(-1, 3), z['trim_mat'].reshape(-1, 3); on = at(P); c[on] = col; m[on] = [r, 0, 0]; U = z['trim_U'].reshape(-1, 2); U[on] = 0; z['trim_col'], z['trim_mat'], z['trim_U'] = c, m, U; np.savez_compressed(f, **z)
black, grey = (.008, .008, .009), (.13, .13, .135); H = lambda y: .42 - abs(y - .64) * .5; Z = lambda y: 2.205 - max(0, y - .56) * .52 - max(0, y - .66) * .45
put(f'{d}/falke.npz', [slab([(y, H(y), Z(y), .085) for y in (.757, .728, .69, .65, .61, .57, .525)], black, .45, 0, .05)] + [slab([(y + .007, H(y) - .02, Z(y) + .012, .083), (y - .007, H(y) - .02, Z(y) + .014, .083)], grey, .3, 1, .012) for y in (.733, .70, .667, .634, .601, .568, .54)])
tones(f'{d}/sorano.npz', lambda P: (P[:, 2] > 1.5) & (np.abs(P[:, 0]) < .66) & (P[:, 1] < .74), .012, .5)
put(f'{d}/sorano.npz', [slab([(y + .006, w, 2.315, .045), (y - .006, w, 2.321, .045)], grey, .3, 1, .014) for y, w in ((.50, .335), (.462, .345), (.424, .36), (.386, .365), (.348, .385), (.31, .41), (.272, .44), (.234, .47))])
chrome = (.62, .61, .6); new = []
for s in (1, -1):
    x = s * .56; new += [tube(x, .318, .25, .092, chrome, .16, 1, [(0, -1.93), (0, -2.052), (.004, -2.058), (.011, -2.056), (.014, -2.045), (.016, -1.99)]), tube(x, .318, .218, .06, (.012, .011, .01), .85, 0, [(0, -1.992), (.004, -1.9), (.0295, -1.88)]), box(x - .004, x + .004, .29, .346, -2.03, -1.95, (.2, .2, .2), .35, 1)]
new += [box(-.25, .25, .272, .41, -2.034, -1.95, (.01, .01, .011), .5)]
new += [box(x - .006, x + .006, .125, .25, -2.0, -1.5, (.012, .012, .013), .55) for x in (-.36, -.18, 0, .18, .36)] + [box(-.62, .62, .243, .252, -2.004, -1.7, (.012, .012, .013), .5)]
put(f'{d}/vela.npz', new)
f = f'{d}/brannock.npz'; z = dict(np.load(f)); P = z['trim_P'].reshape(-1, 3); c = z['trim_col'].reshape(-1, 3); c[((np.abs(np.abs(P[:, 0]) - .142) < .002) | (np.abs(np.abs(P[:, 0]) - .246) < .002)) & (P[:, 1] > .53) & (P[:, 1] < .93) & (P[:, 2] < -2.3) & (c.mean(1) > .4)] = .012; z['trim_col'] = c.reshape(z['trim_col'].shape); np.savez_compressed(f, **z)  # a blank white number plate
