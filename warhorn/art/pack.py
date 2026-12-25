"""Packs the finished pictures for the game: public/a/*.webp and src/gfx/atlas.json.
Every unit and every building style is one or more blocks 1024 wide. The game puts the blocks it needs side by side in big textures as it loads."""
import json, os, sys, glob, math, colorsys; from concurrent.futures import ThreadPoolExecutor; import numpy as np; from PIL import Image, ImageFilter
ART = os.environ['ART_OUT']; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = HERE + '/public/a'; GROUND = os.environ.get('ART_GROUND', ''); os.makedirs(OUT, exist_ok=True); BW, BH, PAD = 1024, 2048, 4
def rgba(f): return np.asarray(Image.open(f).convert('RGBA'))
def grade(a, gain=1., gamma=1., sat=1., tint=(1, 1, 1)):
    c = a[..., :3].astype(np.float32) / 255; c = np.power(np.clip(c * gain, 0, 1), 1 / gamma); g = (c @ np.float32([.3, .59, .11]))[..., None]; c = np.clip((g + (c - g) * sat) * np.float32(tint), 0, 1); r = a.copy(); r[..., :3] = (c * 255 + .5).astype(np.uint8); return r
def trim(a, m=1):
    y, x = np.where(a > 6)
    if not len(y): return 0, 0, 1, 1
    # even corners, because the colour mask is half the size
    x0, y0 = max(0, x.min() - m) & ~1, max(0, y.min() - m) & ~1; return x0, y0, min(a.shape[1], x.max() + 1 + m), min(a.shape[0], y.max() + 1 + m)
def shelves(items, W, H, pad=PAD):
    """items: (key, w, h). Gives [(block, x, y)] by key and the height used in each block"""
    at, x, y, sh, b, used = {}, 0, 0, 0, 0, []
    for k, w, h in sorted(items, key=lambda q: (-q[2], -q[1])):
        if x + w + pad > W: x = 0; y += sh; sh = 0
        if y + h + pad > H: used.append(y); b += 1; x = y = sh = 0
        at[k] = (b, x, y); x += (w + pad + 1) & ~1; sh = max(sh, (h + pad + 1) & ~1)
    used.append(y + sh); return at, used
def save(img, name, q, alpha=True): img.save(f'{OUT}/{name}.webp', quality=q, method=6, **({'alpha_quality': 92} if alpha else {})); return os.path.getsize(f'{OUT}/{name}.webp')
def bleed(a):
    """colour under the clear edges, so nothing dark creeps in"""
    im = Image.fromarray(a); b = im.convert('RGBa').filter(ImageFilter.GaussianBlur(2)).convert('RGBA'); c = np.asarray(b).copy(); m = a[..., 3:] < 8; r = a.copy(); r[..., :3] = np.where(m, c[..., :3], a[..., :3]); return r
def unit(n, z=1.):
    i = json.load(open(f'{ART}/units/{n}.json')); a = rgba(f'{ART}/units/{n}.png')
    if z < 1: i = dict(i, cw=round(i['cw'] * z), ch=round(i['ch'] * z), cx=i['cx'] * z, cy=i['cy'] * z); a = np.asarray(Image.fromarray(a).resize((i['cw'] * i['cols'], i['ch'] * i['rows']), Image.LANCZOS))
    m = np.asarray(Image.open(f'{ART}/units/{n}.m.png').convert('RGBA').resize((a.shape[1], a.shape[0]), Image.BILINEAR)); a = grade(a, 1.06, 1.08, 1.04); F, items = {}, []; cw, ch = i['cw'], i['ch']
    for r in range(i['rows']):
        for c in range(i['cols']):
            f = a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]; t = trim(f[..., 3]); F[(r, c)] = (f, m[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], t); items.append(((r, c), t[2] - t[0], t[3] - t[1]))
    at, used = shelves(items, BW, BH); 
    if len(used) > 1: return unit(n, z - .06)
    H = (used[0] + 15) & ~15; S = np.zeros((H, BW, 4), np.uint8); M = np.zeros((H, BW), np.uint8); out = []
    for r in range(i['rows']):
        for c in range(i['cols']):
            f, mk, (x0, y0, x1, y1) = F[(r, c)]; _, x, y = at[(r, c)]; w, h = x1 - x0, y1 - y0; S[y:y + h, x:x + w] = f[y0:y1, x0:x1]; M[y:y + h, x:x + w] = (mk[y0:y1, x0:x1, 0].astype(np.int32) * mk[y0:y1, x0:x1, 3] // 255); out += [x, y, w, h, i['cx'] - x0, i['cy'] - y0]
    s = save(Image.fromarray(bleed(S)), 'u_' + n, 84) + save(Image.fromarray(M).resize((BW // 2, H // 2), Image.BOX), 'u_' + n + '_m', 80, False); fr = F[(1, i['acts']['idle'][0])]; return n, {'h': H, 'n': i['cols'], 'f': [round(q, 1) for q in out], 'a': i['acts'], **({'z': round(1 / z, 4)} if z < 1 else {})}, s, (fr[0], fr[1])
def fix(group, k, a):
    if group == 'b_north': return grade(a, 1.18, 1.22, 1.1)
    if group == 'b_east': return grade(a, 1.05, 1.1, 1.05)
    if group == 'world':
        if k.startswith('stone'): return grade(a, 1.25, 1.12, .12, (.96, 1., 1.06))
        if k.startswith('gold'): return grade(a, 1.18, 1.15, 1.25, (1.06, 1., .72))
        if k.startswith('snowcrag') or k.startswith('snowrock'): return grade(a, .88, .95, 1., (.95, .98, 1.03))
        if k.startswith(('oak', 'fir')): return grade(a, 1.05, 1.1, .92)
    return grade(a, 1.03, 1.05, 1.02)
def group(g):
    d = f'{ART}/{g}'; P, items, sh, sit = {}, [], {}, []
    for f in sorted(glob.glob(d + '/*.json')):
        k = os.path.basename(f)[:-5]; i = json.load(open(f)); a = fix(g, k, rgba(f'{d}/{k}.png')); mf = f'{d}/{k}.m.png'; m = rgba(mf) if os.path.exists(mf) else None; t = trim(a[..., 3]); P[k] = (i, a, m, t); items.append((k, t[2] - t[0], t[3] - t[1]))
        if 'sw' in i and os.path.exists(f'{d}/{k}.s.png'): s = rgba(f'{d}/{k}.s.png')[..., 3]; ts = trim(s, 0); sh[k] = (s, ts); sit.append((k, ts[2] - ts[0], ts[3] - ts[1]))
    at, used = shelves(items, BW, BH); st, su = shelves(sit, 512, 1024, 2); Hs = [(u + 15) & ~15 for u in used]; Ss = [(u + 15) & ~15 for u in su]; A = [np.zeros((h, BW, 4), np.uint8) for h in Hs]; M = [np.zeros((h, BW), np.uint8) for h in Hs]; Z = [np.zeros((h, 512), np.uint8) for h in Ss]; out = {}; size = 0
    for k, (i, a, m, (x0, y0, x1, y1)) in P.items():
        b, x, y = at[k]; w, h = x1 - x0, y1 - y0; A[b][y:y + h, x:x + w] = a[y0:y1, x0:x1]
        if m is not None: M[b][y:y + h, x:x + w] = m[y0:y1, x0:x1, 0].astype(np.int32) * m[y0:y1, x0:x1, 3] // 255
        out[k] = [b, x, y, w, h, i['cx'] - x0, i['cy'] - y0]
        if k in sh: s, (X0, Y0, X1, Y1) = sh[k]; b, x, y = st[k]; w, h = X1 - X0, Y1 - Y0; Z[b][y:y + h, x:x + w] = s[Y0:Y1, X0:X1]; out[k] += [b, x, y, w, h, i['sx'] - X0, i['sy'] - Y0]
    for b in range(len(Hs)): size += save(Image.fromarray(bleed(A[b])), f'{g}_{b}', 86) + save(Image.fromarray(M[b]).resize((512, Hs[b] // 2), Image.BOX), f'{g}_{b}_m', 82, False)
    for b in range(len(Ss)): size += save(Image.fromarray(Z[b]), f'{g}_{b}_s', 80, False)
    return g, {'h': Hs, 's': Ss, 'k': out}, size, {k: (v[1], v[2]) for k, v in P.items()}
IC = 96
def icon(a, m, people):
    """the picture on a button: people from the waist up, buildings whole"""
    x0, y0, x1, y1 = trim(a[..., 3], 0); w, h = x1 - x0, y1 - y0
    if people: s = min(max(w, h), max(44, int(h * .78))); cx = (x0 + x1) // 2; box = (cx - s // 2, y0 - 2, cx - s // 2 + s, y0 - 2 + s)
    else: s = max(w, h) + 2; box = ((x0 + x1 - s) // 2, (y0 + y1 - s) // 2, (x0 + x1 + s) // 2, (y0 + y1 + s) // 2)
    A = Image.fromarray(a).crop(box).resize((IC, IC), Image.LANCZOS); K = Image.fromarray((m[..., 0].astype(np.int32) * m[..., 3] // 255).astype(np.uint8) if m is not None else np.zeros(a.shape[:2], np.uint8)).crop(box).resize((IC, IC), Image.LANCZOS); return A, K
def ground():
    """nine seamless patches, each brought to the colour it should have"""
    L = [('grass', 'forrest_ground_01', (92, 104, 44), .85, .55), ('dirt', 'brown_mud_dry', (126, 100, 64), .8, .8), ('sand', 'sand_01', (201, 172, 118), .9, .8), ('pebbles', 'floor_pebbles_01', (150, 138, 112), .8, .7), ('snow', 'snow_02', (214, 222, 234), .45, .5), ('dry', 'park_dirt', (148, 130, 66), .8, .7), ('paving', 'paving', (138, 126, 106), 1.0, .4), ('forest', 'forest_leaves_03', (74, 66, 36), .75, .7), ('meadow', 'grass_ground', (108, 116, 52), 1.1, .8)]; N = 512; S = Image.new('RGB', (N, N * len(L)))
    for j, (n, f, c, con, sat) in enumerate(L):
        a = np.asarray(Image.open(f'{GROUND}/{f}.jpg').convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32); t = np.tile(a, (3, 3, 1)); low = np.stack([np.asarray(Image.fromarray(t[..., q].astype(np.uint8)).filter(ImageFilter.GaussianBlur(70))).astype(np.float32)[N:2 * N, N:2 * N] for q in range(3)], -1); d = a - low; g = d.mean(-1, keepdims=True); d = g + (d - g) * sat; lo = low - low.mean((0, 1)); lo = lo.mean(-1, keepdims=True)
        if n == 'snow': d = np.maximum(d, -26)
        r = np.clip(np.float32(c) + d * con + lo * .3, 0, 255); S.paste(Image.fromarray(r.astype(np.uint8)), (0, j * N))
    return save(S, 'ground', 84, False)
if __name__ == '__main__':
    names = [os.path.basename(f)[:-5] for f in glob.glob(ART + '/units/*.json')]; groups = ['world'] + ['b_' + s for s in ('west', 'med', 'steppe', 'mid', 'east', 'north')]; J = {'units': {}, 'groups': {}, 'icons': {}}; total = ground(); icons = []
    with ThreadPoolExecutor(3) as ex:
        for n, j, s, (a, m) in ex.map(unit, sorted(names)): J['units'][n] = j; total += s; icons.append((n, a, m, True)); print(n, j['h'], s // 1024, 'KB')
        for g, j, s, pics in ex.map(group, groups):
            J['groups'][g] = j; total += s; print(g, j['h'], s // 1024, 'KB')
            for k, (a, m) in pics.items():
                if g != 'world' and not k.startswith('wall') and k not in ('house1', 'house2', 'gatex1', 'gatey1', 'gatey0'): icons.append((g[2:] + '/' + k, a, m, False))
                elif g == 'world' and k in ('oak0', 'gold0', 'stone0', 'berry0', 'farm2', 'relic', 'pal3', 'pgatex0', 'village_food', 'village_wood', 'village_gold', 'village_stone'): icons.append((k, a, m, False))
    C = 16; R = math.ceil(len(icons) / C); A, M = Image.new('RGBA', (C * IC, R * IC)), Image.new('L', (C * IC, R * IC))
    for q, (k, a, m, p) in enumerate(icons): x, y = q % C, q // C; i, j = icon(np.asarray(a), m, p and k not in ('ram', 'mangonel', 'trebuchet', 'bombard', 'lantern', 'glider', 'sheep', 'deer', 'warelephant', 'merchant')); A.paste(i, (x * IC, y * IC)); M.paste(j, (x * IC, y * IC)); J['icons'][k] = q
    J['ic'] = [C, R, IC]; total += save(A, 'icons', 86) + save(M, 'icons_m', 82, False); json.dump(J, open(HERE + '/src/gfx/atlas.json', 'w'), separators=(',', ':'), default=int); print('all', total // 1024, 'KB', len(icons), 'icons')
