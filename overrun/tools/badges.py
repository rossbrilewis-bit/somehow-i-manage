"""Plain discs of our own over the emblems real makers' cars came with. Used by cars.py."""
import numpy as np, math
AT = {('pepper', 1): .665, ('pepper', -1): .875, ('linnet', 1): .67, ('linnet', -1): .915}  # how high up each sits
def find(key, parts, side):
    y = AT[key, side]; best = -9e9; nn = None
    for p in parts:
        if p['cls'] == 'glass': continue
        T = p['P'][p['I']]; a, b, c = T[:, 0, :2], T[:, 1, :2], T[:, 2, :2]; d = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1]); d = np.where(abs(d) < 1e-12, 1e-12, d); u = ((b[:, 1] - c[:, 1]) * (0 - c[:, 0]) + (c[:, 0] - b[:, 0]) * (y - c[:, 1])) / d; v = ((c[:, 1] - a[:, 1]) * (0 - c[:, 0]) + (a[:, 0] - c[:, 0]) * (y - c[:, 1])) / d; ok = (u >= 0) & (v >= 0) & (u + v <= 1); z = u * T[:, 0, 2] + v * T[:, 1, 2] + (1 - u - v) * T[:, 2, 2]
        if ok.any():
            i = np.flatnonzero(ok)[np.argmax(z[ok] * side)]
            if z[i] * side > best: best = z[i] * side; n = np.cross(T[i, 1] - T[i, 0], T[i, 2] - T[i, 0]); nn = n / np.linalg.norm(n) * np.sign(n[2] * side)
    nn = np.array([0, nn[1], nn[2]]); return y, best * side, nn / np.linalg.norm(nn)
def disc(c, n, r, seg=28):
    c = np.array(c); u = np.array([1., 0, 0]); v = np.cross(n, u); P, N, I = [], [], []; prof = [(1, -.012, (1, 0)), (1, .008, (.7, .7)), (.9, .013, (.1, 1)), (.82, .010, (-.5, .85)), (.72, .008, (0, 1)), (0, .010, (0, 1))]
    for q, h, (a, b) in prof:
        for k in range(seg): t = 2 * math.pi * k / seg; e = u * math.cos(t) + v * math.sin(t); P.append(c + e * r * q + n * h); m = e * a + n * b; N.append(m / np.linalg.norm(m))
    for i in range(len(prof) - 1):
        for k in range(seg): j = (k + 1) % seg; a, b = i * seg, (i + 1) * seg; I += [(a + k, a + j, b + j), (a + k, b + j, b + k)]
    I = np.array(I); P = np.array(P); N = np.array(N); t = P[I]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); w = (f * N[I].sum(1)).sum(1) < 0; I[w] = I[w][:, ::-1]; return P, N, None, I
