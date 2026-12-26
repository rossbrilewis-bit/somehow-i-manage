"""Draws two big-veined marbles no free scan has: calacatta (grey and gold) and viola (wine red). python tools/stones.py"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/surf"); N = 2048; rng = np.random.default_rng(11)
fx, fy = np.fft.fftfreq(N)[None] * N, np.fft.fftfreq(N)[:, None] * N
def cloud(lo, hi, slope=1.6, sx=1.0, sy=1.0):
    """soft noise that repeats at the edges, between lo and hi waves across the sheet"""
    r = np.hypot(fx * sx, fy * sy); a = np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** slope, 0); f = np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * a)); return f / f.std()
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N
def cracks(count, width, warp=.05, keep=.5, slant=.9, stretch=2.6, waves=(1, 16), seed=1, soft=1.4):
    """a net of cracks: the edges between cells round scattered points, stretched along a slant. Each edge has its own strength and many are left out"""
    g = np.random.default_rng(seed); p = g.random((count, 2)); T = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); ids = np.tile(np.arange(count), 9); c, k = np.cos(slant), np.sin(slant); M = np.array([[c / stretch, k / stretch], [-k, c]])
    x = X + warp * cloud(*waves, 1.7).astype(np.float32); y = Y + warp * cloud(*waves, 1.7).astype(np.float32); q = np.stack([x.ravel() % 1, y.ravel() % 1], -1) @ M.T; d, i = cKDTree(T @ M.T).query(q, k=2, workers=-1); A, B = (T @ M.T)[i[:, 0]], (T @ M.T)[i[:, 1]]; e = np.abs(((q - (A + B) / 2) * (B - A)).sum(1)) / np.linalg.norm(B - A, axis=1)
    u, v = ids[i].min(1), ids[i].max(1); h = np.modf(np.sin(u * 127.1 + v * 311.7 + seed) * 43758.5453)[0] % 1; power = np.where(h < keep, .35 + .65 * (h / keep), 0).reshape(N, N); power = gaussian_filter(power, 6, mode="wrap"); e = e.reshape(N, N)
    w = width * np.clip(.7 + .55 * cloud(2, 30, 1.2), .12, 2.6); return np.clip(np.exp(-(e / w) ** soft) * power * np.clip(.75 + .4 * cloud(1, 12, 1.2), 0, 1.2), 0, 1)
def mix(a, c, k): k = np.clip(k, 0, 1)[..., None]; return a * (1 - k) + np.array(c) * k
def save(key, im, w, rough):
    im = np.clip(im, 0, 1); Image.fromarray((im * 255 + .5).astype(np.uint8)).save(f"{OUT}/{key}_a.webp", quality=90, method=5); Image.new("RGB", (64, 64), (128, 128, 255)).save(f"{OUT}/{key}_n.webp", quality=95)
    r = np.clip(rough, 0, 1); q = np.stack([np.ones_like(r), r, np.zeros_like(r)], -1); Image.fromarray((q * 255).astype(np.uint8)).resize((1024, 1024)).save(f"{OUT}/{key}_r.webp", quality=84); J = OUT + "/sets.json"; o = json.load(open(J)); o[key] = dict(key=key, w=w, g=False, avg=[round(float(v), 4) for v in (im ** 2.2).mean((0, 1))], grain="y"); json.dump(o, open(J, "w"), indent=0); print(key, o[key])
cl = np.clip(cloud(1, 24, 1.5), 0, 2.5)
im = mix(np.ones((N, N, 3)) * [.925, .918, .90], [.80, .80, .79], .20 * cl); big = cracks(9, .011, .055, .75, seed=4); im = mix(im, [.70, .705, .71], cracks(9, .05, .055, .75, seed=4, soft=1.1) * .55); im = mix(im, [.47, .47, .48], big * .85); im = mix(im, [.66, .52, .33], cracks(9, .009, .062, .6, seed=4) * .5)
im = mix(im, [.58, .58, .59], cracks(60, .0028, .03, .45, seed=7) * .75); im = mix(im, [.62, .60, .57], cracks(420, .0010, .012, .35, seed=9) * .55); im += cloud(60, 500, .6)[..., None] * .005
save("calacatta", im, 2.4, .85 + .1 * big)
im = mix(np.ones((N, N, 3)) * [.90, .87, .82], [.80, .75, .68], .3 * cl); a = cracks(26, .013, .045, .8, .5, 2.0, seed=12); im = mix(im, [.66, .50, .49], cracks(26, .045, .045, .8, .5, 2.0, seed=12, soft=1.1) * .6); im = mix(im, [.30, .10, .14], a * .93); im = mix(im, [.36, .16, .19], cracks(120, .004, .025, .55, .5, 1.6, seed=14) * .85); im = mix(im, [.45, .28, .29], cracks(700, .0014, .010, .35, .5, 1.3, seed=16) * .6); im += cloud(60, 500, .6)[..., None] * .005
save("viola", im, 2.0, .85 + .1 * a)
