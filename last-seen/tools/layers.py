"""Bakes the city's surface pictures: python3 -I layers.py DOWNLOADS OUT. Writes NAME_c.png (colour) and NAME_n.png (normal x, normal y, roughness, glass)."""
import sys, os, json, glob
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
D, OUT = sys.argv[1], sys.argv[2]; N = 1024
def find(src, keys):
    for k in keys:
        f = sorted(glob.glob(f'{D}/*/{src}/*{k}*'))
        if f: return f[0]
def load(src, keys, mode, rep=1, rot=False):
    f = find(src, keys)
    if not f: return None
    im = Image.open(f)
    if im.mode in ('I;16', 'I', 'F'): im = Image.fromarray((np.asarray(im, 'f4') / 65535 * 255).astype('u1'))
    im = im.convert(mode); w, h = im.size
    if w == 2 * h: c = Image.new(mode, (w, w)); c.paste(im, (0, 0)); c.paste(im, (0, h)); im = c   # half height: twice up
    if h == 2 * w: c = Image.new(mode, (h, h)); c.paste(im, (0, 0)); c.paste(im, (w, 0)); im = c
    if rep > 1: k = N // rep; s = im.resize((k, k), Image.LANCZOS); im = Image.new(mode, (N, N)); [im.paste(s, (x * k, y * k)) for x in range(rep) for y in range(rep)]
    a = np.asarray(im.resize((N, N), Image.LANCZOS), 'f4') / 255
    return np.rot90(a).copy() if rot else a
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def tint(c, grey, target, keep=.0, contrast=1.):
    """grey: take the colour out so the game can paint it; target: average brightness"""
    l = lin(c); y = l @ np.array([.2126, .7152, .0722]); m = y.mean(); y3 = np.repeat((y[..., None] / m) ** contrast * target, 3, -1); return srgb(y3 if grey and not keep else y3 * (1 - keep) + l / m * target * keep if grey else l * target / m * ((y[..., None] / m + 1e-4) ** (contrast - 1)))
# name: source, options
L = dict(
 road=('asphalt_04', dict(t=.235, con=1.3, rot=1, grey=1, hue=(1.03, 1, .945))), tar=('Road012A', dict(t=.075)), crack=('asphalt_02', dict(t=.17)), walk=('brushed_concrete', dict(t=.40, joints=4, con=.9)), pave=('concrete_pavement_02', dict(t=.33)), cobble=('PavingStones070', dict(t=.22)),
 grass=('Grass004', dict(t=.135)), dry=('grass_path_2', dict(t=.24)), sand=('sand_01', dict(t=.46)), yard=('aerial_asphalt_01', dict(t=.17, grey=1, hue=(1.02, 1, .96))), stucco=('painted_plaster_wall', dict(t=.72, grey=1)), concrete=('dirty_concrete', dict(t=.42)), brick=('red_brick_03', dict(t=.17)), brick2=('red_brick_03', dict(t=.6, grey=1, con=.8)),
 corr=('corrugated_iron', dict(t=.62, grey=1)), siding=('WoodSiding009', dict(t=.72, grey=1, con=.8)), clay=('clay_roof_tiles', dict(t=.2)), shingle=('RoofingTiles013A', dict(t=.09, con=1.3)), flat=('Asphalt031', dict(t=.3)), rust=('rusty_metal_02', dict(t=.3)), planks=('worn_planks', dict(t=.2)), board=('Concrete048', dict(t=.45)), metal=('Scratches002', dict(plain=.75, r=.38)),
 fglass=('Facade001', dict(f=1)), fgreen=('Facade005', dict(f=1)), fwhite=('Facade006', dict(f=1)), fbrick=('Facade018A', dict(f=1)), fstone=('Facade019A', dict(f=1)), fbrown=('Facade020A', dict(f=1)), ftan=('Facade021A', dict(f=1, g=1.5)), fred=('Facade022A', dict(f=1, g=1.5)), fdark=('Facade023A', dict(f=1, g=1.6)), fgrey=('Facade024A', dict(f=1, g=2.4)), fmix=('Facade025A', dict(f=1, g=1.8)),
 bark=('bark_brown_02', dict(t=.13)), pbark=('palm_tree_bark', dict(t=.3)), tread=('MetalWalkway004', dict(t=.3)))
def one(n):
    src, o = L[n]; c = load(src, ['Color', 'Diffuse', 'diff'], 'RGB', rot=o.get('rot')); nm = load(src, ['NormalGL', 'nor_gl'], 'RGB'); r = load(src, ['Roughness', 'Rough', 'rough'], 'L'); g = load(src, ['Metalness'], 'L') if o.get('f') else None
    if 'plain' in o: rng = np.random.default_rng(3); q = np.asarray(Image.fromarray((rng.random((32, 32)) * 255).astype('u1')).resize((N, N), Image.BICUBIC), 'f4') / 255; s = c.mean(-1) if c is not None else 0; c = srgb(np.repeat((o['plain'] * (.94 + .1 * q) - .05 * s)[..., None], 3, -1)); r = np.clip(o['r'] + .14 * (q - .5) + .2 * s, 0, 1); nm = np.full((N, N, 3), .5, 'f4')
    elif 't' in o: c = tint(c, o.get('grey'), o['t'], 0, o.get('con', 1))
    if o.get('hue'): c = srgb(lin(c) * np.array(o['hue']))
    if o.get('g'): c = srgb(np.clip(lin(c) * o['g'], 0, 1))
    if nm is None: nm = np.full((N, N, 3), .5, 'f4')
    if r is None: r = np.full((N, N), .8, 'f4')
    if o.get('joints'):
        k = N // o['joints']; x = np.arange(N) % k; d = np.minimum(x, k - x); J = np.minimum(d[None, :], d[:, None]); m = np.clip(1 - (J - 1.5) / 2.5, 0, 1)[..., None]; rng = np.random.default_rng(5); T = np.repeat(np.repeat(.9 + .2 * rng.random((o['joints'],) * 2), k, 0), k, 1)[..., None]; c = c * (T ** .45) * (1 - .55 * m); e = np.sign((x + k // 2) % k - k // 2) * np.clip(1 - np.abs(d - 3) / 3, 0, 1); nm[..., 0] += .22 * e[None, :]; nm[..., 1] -= .22 * e[:, None]
    a = (np.full((N, N), 0, 'f4') if g is None else np.clip((g - .35) * 2.2, 0, 1)); q = np.dstack([nm[..., 0], nm[..., 1], r, a]); Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype('u1')).save(f'{OUT}/{n}_c.png', compress_level=1); Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype('u1'), 'RGBA').save(f'{OUT}/{n}_n.png', compress_level=1); return n
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p: print(len(list(p.map(one, L))), 'done')
    print(json.dumps(list(L)))
