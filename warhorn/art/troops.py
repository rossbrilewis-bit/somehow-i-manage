"""One frame of each action in two directions, to look at. usage: troops.py out.png dir [names]"""
import sys, json, glob, os; from PIL import Image, ImageDraw; import numpy as np
out, d, *ks = sys.argv[1:]; ks = ks or sorted(os.path.basename(f)[:-5] for f in glob.glob(d + '/*.json')); rows = []
for k in ks:
    i = json.load(open(f'{d}/{k}.json')); a = np.asarray(Image.open(f'{d}/{k}.png').convert('RGBA')).astype(float) / 255; m = Image.open(f'{d}/{k}.m.png').convert('RGBA').resize((a.shape[1], a.shape[0])); m = np.asarray(m).astype(float) / 255; cells = []
    for act, (s, n) in i['acts'].items():
        for dr in ((1, 3) if act in ('walk', 'attack') else (1,)):
            f = s + (n * 2) // 5; x, y = f * i['cw'], dr * i['ch']; c = a[y:y + i['ch'], x:x + i['cw']]; t = m[y:y + i['ch'], x:x + i['cw'], :1] * (m[y:y + i['ch'], x:x + i['cw'], 3:] > .1); g = c[..., :3] @ [.3, .6, .1]; col = c[..., :3] * (1 - t) + g[..., None] * np.array([.18, .38, .85]) * 1.6 * t; cells.append(col * c[..., 3:] + np.array([.47, .43, .28]) * (1 - c[..., 3:]))
    r = Image.fromarray((np.clip(np.concatenate(cells, 1), 0, 1) * 255).astype('uint8')); ImageDraw.Draw(r).text((2, 2), k); rows.append(r)
W = 1900; x = y = rh = 0; S = Image.new('RGB', (W, 6000), (120, 110, 72))
for p in rows:
    if x + p.width > W: x = 0; y += rh; rh = 0
    S.paste(p, (x, y)); x += p.width; rh = max(rh, p.height)
S.crop((0, 0, W, y + rh)).save(out)
