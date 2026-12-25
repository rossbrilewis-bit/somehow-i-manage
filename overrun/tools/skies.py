"""Poly Haven skies: a wide picture of the upper half to look at, and a tiny one with full brightness to light things with. usage: python skies.py OUT_DIR ($PH/hdri/*.npy: the 4k .hdr files as arrays, top row first)"""
import os, sys, json, numpy as np
from PIL import Image
out = sys.argv[1]; H = os.environ['PH'] + '/hdri/'; rng = np.random.default_rng(1); env = []; info = {}
S = {'noon': 'kloofendal_48d_partly_cloudy_puresky', 'gold': 'qwantani_sunset_puresky', 'dusk': 'belfast_sunset_puresky', 'mist': 'kloofendal_misty_morning_puresky', 'grey': 'kloofendal_overcast_puresky', 'rain': 'overcast_soil_puresky', 'night': 'qwantani_moonrise_puresky'}
for k, f in S.items():
    a = np.load(f'{H}{f}_4k.npy'); b = a.reshape(512, 4, 1024, 4, 3).mean((1, 3)); L = b @ [.2126, .7152, .0722]; med = float(np.median(L[:256])); y, x = np.unravel_index(L[:300].argmax(), L[:300].shape); top = 6.; a = a / med
    s = (y + .5) / 512 * np.pi, (x + .5) / 1024 * 2 * np.pi
    p = np.roll(a[:1100], 2048 - int(x * 4), 1)  # the sun in the middle of the picture
    p = p[::1]; v = np.clip(p / top, 0, 1) ** (1 / 2.2) * 255 + rng.uniform(-.5, .5, p.shape); Image.fromarray(np.clip(v + .5, 0, 255).astype('u1')).save(f'{out}/sky_{k}.webp', quality=88, method=6)
    c = np.minimum(b / med, 14.); c = np.roll(c, 512 - int(x), 1); e = c.reshape(32, 16, 64, 16, 3).mean((1, 3)); env.append(e.astype('f2')); hz = c[236:252].mean(0); info[k] = dict(el=round(float(90 - np.degrees(s[0])), 2), sunny=float(L.max() / med > 200), fog=[round(float(q), 3) for q in hz.mean(0)], fogSun=[round(float(q), 3) for q in hz[440:584].mean(0)], zenith=[round(float(q), 3) for q in c[:60].mean((0, 1))])
np.stack(env).tofile(f'{out}/skies.bin'); json.dump(info, open(f'{out}/skies.json', 'w')); print(json.dumps(info))
