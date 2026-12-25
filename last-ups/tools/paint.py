"""paint.py DOWNLOADS : ground pictures. The lawn is painted from nothing; the infield is Poly Haven's "baseball_playground" (CC0). Writes public/a/tex."""
import numpy as np, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a', 'tex'); os.makedirs(OUT, exist_ok=True); r = np.random.default_rng(4); N = 1024
def soft(a, s):  # blur that wraps round
    f = np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2; return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi ** 2 * s * s * f)).real
# blades: short strokes, each lit along its length, later ones on top
a = np.full((N, N), .3); hgt = np.zeros((N, N)); n = 52000; L = r.uniform(9, 24, n); x, y = r.uniform(0, N, n), r.uniform(0, N, n); th = r.normal(np.pi / 2, .75, n); g = r.uniform(.45, 1, n) * np.linspace(.55, 1, n)
for t in np.linspace(0, 1, 26):
    bend = th + (t - .5) * .5 * np.sign(np.sin(x)); px = x + np.cos(bend) * L * t; py = y - np.sin(bend) * L * t
    for d in (0, 1): i, j = (py.astype(int)) % N, (px.astype(int) + d) % N; v = g * (.5 + .6 * t); a[i, j] = np.where(v > hgt[i, j] * .92, v, a[i, j]); hgt[i, j] = np.maximum(hgt[i, j], v)
a = soft(a, .6); a = a / a.mean(); patch = soft(r.normal(size=(N, N)), 60); patch /= patch.std(); a *= 1 + .05 * patch; h = soft(a, 1.); dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
Image.fromarray(np.uint8(np.clip(a * .5, 0, 1) * 255)).convert('RGB').resize((768, 768), Image.LANCZOS).save(OUT + '/lawn_c.webp', quality=82)
Image.fromarray(np.uint8(np.clip(np.stack([.5 - dx * .5, .5 + dy * .5, np.full_like(dx, .95)], -1), 0, 1) * 255)).resize((768, 768), Image.LANCZOS).save(OUT + '/lawn_n.webp', quality=80)
d = Image.open(sys.argv[1] + '/baseball_playground_c.jpg').convert('RGB'); m = np.asarray(d, float); m = m / m.mean((0, 1)) * 128; Image.fromarray(np.uint8(np.clip(m, 0, 255))).save(OUT + '/clay_c.webp', quality=84); Image.open(sys.argv[1] + '/baseball_playground_n.jpg').convert('RGB').save(OUT + '/clay_n.webp', quality=82)
