# Trims the photographed trees and makes snowy ones: python3 tools/treepics.py <folder of png>
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'a', 'tree'); os.makedirs(OUT, exist_ok=True)
M = dict(quiver=2.72 * 2.2, quiver1=1.47 * 1.6, jac=19.47 * .55, island=3.41 * 1.5, leafy=4.56 * 1.9, sap=8.83, sap1=7.8, searsia=2.34, fir=18.93, fir1=14.1); info = {}
def bleed(a):  # carry leaf colour into the empty part so edges do not go dark
    im = Image.fromarray(a, 'RGBA'); rgb = a[..., :3].astype(float) * (a[..., 3:] / 255.); w = a[..., 3].astype(float) / 255
    for r in (2, 6, 20): b = np.asarray(Image.fromarray((rgb).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float); bw = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255; fill = b / np.maximum(bw, .02)[..., None]; k = (w < .5) & (bw > .03); a[..., :3][k] = fill[k].clip(0, 255); w = np.where(k, 1, w); rgb = a[..., :3].astype(float) * w[..., None]
    return a
def save(n, im, m): im.save(f'{OUT}/{n}.webp', quality=78, method=6, alpha_quality=80); info[n] = [round(m * im.width / im.height, 2), round(m, 2)]; print(n, im.size, os.path.getsize(f'{OUT}/{n}.webp') // 1024)
for n, m in M.items():
    p = f'{SRC}/{n}.png'
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGBA'); im = im.crop(im.getbbox()); s = 720 / max(im.size); im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS); a = np.asarray(im).copy(); a[..., :3] = (np.clip(a[..., :3] / 255. * (1.5 if n in ('jac', 'fir', 'fir1', 'sap', 'sap1') else 1.15), 0, 1) * 255).astype(np.uint8); save(n, Image.fromarray(bleed(a.copy())), m)
    if n in ('sap', 'sap1', 'fir', 'fir1', 'searsia', 'jac', 'leafy'):
        al = a[..., 3].astype(float) / 255; bl = np.asarray(Image.fromarray(a[..., 3]).filter(ImageFilter.GaussianBlur(3))).astype(float) / 255; up = np.roll(bl, 9, 0); k = np.clip((bl - up) * 3.2 + .28, 0, 1) * (np.random.default_rng(3).random(al.shape) * .35 + .75); hy = np.linspace(1, .35, a.shape[0])[:, None]; k = np.clip(k * (.55 + .5 * hy), 0, .96)[..., None]; b = a.copy(); b[..., :3] = (a[..., :3] * (1 - k) * .8 + np.array([236, 242, 250]) * k).clip(0, 255).astype(np.uint8); save(n + '_s', Image.fromarray(bleed(b)), m)
json.dump(info, open(OUT + '/trees.json', 'w'))
