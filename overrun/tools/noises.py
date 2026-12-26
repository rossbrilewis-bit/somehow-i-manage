"""Recorded and made noises: python noises.py folder-of-sounds outdir. The tyre squeal is by 'tires_squal_loop' on OpenGameArt (CC-BY 3.0); the bangs are by qubodup (CC0)."""
import sys, subprocess, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); src, out = sys.argv[1:3]; sys.argv = ['', out]; from engines import save, SR
from scipy.signal import butter, sosfilt
def rd(f): return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def norm(x, k=.9): return x / abs(x).max() * k
def seam(x, n=6000): f = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(f) + x[-n:] * np.sqrt(1 - f); return y
rng = np.random.default_rng(3); M = 1024
q = seam(rd(src + '/tires_squal_loop.wav')); q = q / np.std(q) * .16; save('squeal', np.concatenate([q[-M:], q, q[:M]]), 4)
c = rd(src + '/qubodup-crash.ogg'); save('crash', norm(c), 4)
i = rd(src + '/imp/qubodupImpact/qubodupImpactMetal.ogg'); save('thud', norm(i), 4)
# grit: loose stones hitting the underside; and metal dragged along a rail
N = SR * 2; t = np.zeros(N + 6000)
for k in range(900):
    a = rng.integers(0, N); L = rng.integers(120, 700); f = rng.uniform(300, 2600); e = np.exp(-np.arange(L) / (L / 5)); t[a:a + L] += e * np.sin(2 * np.pi * f * np.arange(L) / SR) * rng.random() ** 3
b = sosfilt(butter(2, [180, 3200], 'band', fs=SR, output='sos'), rng.standard_normal(N + 6000)); g = seam(t / np.std(t) + b / np.std(b) * .7); g = g / np.std(g) * .16; save('grit', np.concatenate([g[-M:], g, g[:M]]), 3)
n = rng.standard_normal(N + 6000); s = sum(sosfilt(butter(1, [f * .97, f * 1.03], 'band', fs=SR, output='sos'), n) * a for f, a in ((640, 1), (1130, .9), (1890, .8), (2740, .6), (4100, .4))); w = .6 + .4 * np.sin(np.cumsum(rng.standard_normal(N + 6000)) * .03); s = seam(s / np.std(s) * w + sosfilt(butter(2, 900, 'high', fs=SR, output='sos'), n) * .3); s = s / np.std(s) * .16; save('scrape', np.concatenate([s[-M:], s, s[:M]]), 3)
