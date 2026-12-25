"""Puts finished pictures together to look at. usage: sheet.py out.png dir [names...]"""
import sys, json, glob, os; from PIL import Image; import numpy as np
def one(d, k, team=(.75,.06,.05)):
    i = json.load(open(f'{d}/{k}.json')); a = np.asarray(Image.open(f'{d}/{k}.png').convert('RGBA')).astype(float) / 255; m = np.asarray(Image.open(f'{d}/{k}.m.png').convert('RGBA')).astype(float) / 255 if os.path.exists(f'{d}/{k}.m.png') else np.zeros_like(a) if os.path.exists(f'{d}/{k}.m.png') else a * 0; m = (m[..., 0] * m[..., 3])[..., None]; c = a[..., :3]; g = c.mean(2, keepdims=True); c = c * (1 - m) + np.clip(g * np.array(team) * 1.45, 0, 1) * m
    if 'sw' in i: s = Image.open(f'{d}/{k}.s.png').convert('RGBA').resize((i['sw'] * 2, i['sh'] * 2), Image.BILINEAR); sa = np.asarray(s)[..., 3] / 255.; ox, oy = i['sx'] * 2, i['sy'] * 2; W, H = s.size
    else: sa = np.zeros((i['h'], i['w'])); ox, oy = i['cx'], i['cy']; H, W = sa.shape
    bg = np.ones((H, W, 3)) * (.47, .43, .28); bg *= 1 - sa[..., None] * .75; x, y = ox - i['cx'], oy - i['cy']; al = a[..., 3:]; h, w = al.shape[:2]; r = bg[y:y + h, x:x + w]; r[:] = r * (1 - al) + c * al; return Image.fromarray((bg.clip(0, 1) * 255).astype(np.uint8))
if __name__ == '__main__':
    out, d, *ks = sys.argv[1:]; ks = ks or sorted(os.path.basename(f)[:-5] for f in glob.glob(d + '/*.json')); P = [one(d, k) for k in ks]; W = 1900; x = y = rh = 0; S = Image.new('RGB', (W, 6000), (120, 110, 72))
    for p in P:
        if x + p.width > W: x = 0; y += rh; rh = 0
        S.paste(p, (x, y)); x += p.width; rh = max(rh, p.height)
    S.crop((0, 0, W, y + rh)).save(out)
