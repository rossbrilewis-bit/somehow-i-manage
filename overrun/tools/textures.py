"""Every picture the game uses, packed for the graphics chip (KTX2). usage: python textures.py OUT_DIR   ($PH scans, $ACG ambientCG, $VEG plants, $CARSOUT car atlases, $KTX the ktx program)"""
import os, sys, subprocess, tempfile, numpy as np, json
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
out = sys.argv[1]; os.makedirs(out, exist_ok=True); PH, ACG, VEG, CO, KTX = (os.environ[k] for k in ('PH', 'ACG', 'VEG', 'CARSOUT', 'KTX')); tmp = tempfile.mkdtemp(); jobs = []; only = sys.argv[2:]
def A(f, n=None, mode='RGB'): im = Image.open(f).convert(mode); im = im.resize((n, n) if isinstance(n, int) else n, Image.LANCZOS) if n else im; return np.asarray(im).astype('f4') / 255
def mips(a, cover=None, srgb=True):  # with see-through pictures, keep the leaves as thick when they get small
    r = [a]; 
    if cover: want = (a[..., 3] > cover).mean()
    while max(r[-1].shape[:2]) > 1:
        b = r[-1]; h, w = b.shape[:2]; b = b[:h // 2 * 2 if h > 1 else 1, :w // 2 * 2 if w > 1 else 1]; g = b.copy()
        if srgb: g[..., :3] = g[..., :3] ** 2.2
        if h > 1: g = (g[::2] + g[1::2]) / 2
        if w > 1: g = (g[:, ::2] + g[:, 1::2]) / 2
        if srgb: g[..., :3] = g[..., :3] ** (1 / 2.2)
        r.append(g)
    if cover:
        for g in r[1:]:
            if g.shape[0] * g.shape[1] < 64: g[..., 3] = np.minimum(1, g[..., 3] * 1.6); continue
            lo, hi = .5, 6.
            for _ in range(12):
                m = (lo + hi) / 2
                if (g[..., 3] * m > cover).mean() < want: lo = m
                else: hi = m
            g[..., 3] = np.clip(g[..., 3] * hi, 0, 1)
    return r
def ktx(name, a, srgb=True, good=False, cover=None, q=190):
    if only and not any(name.startswith(o) for o in only): return
    def go():
        fs = []; al = a.shape[2] == 4
        for i, m in enumerate(mips(a, cover, srgb)): f = f'{tmp}/{name}_{i}.png'; Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype('u1'), 'RGBA' if al else 'RGB').save(f); fs.append(f)
        fmt = ('R8G8B8A8' if al else 'R8G8B8') + ('_SRGB' if srgb else '_UNORM'); enc = ['--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', '1.5', '--zstd', '18'] if good else ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', str(q)] + ([] if srgb else ['--normalize'][:0])
        r = subprocess.run([KTX + '/usr/bin/ktx', 'create', '--format', fmt, '--levels', str(len(fs)), '--assign-tf', 'srgb' if srgb else 'linear', *enc, *fs, f'{out}/{name}.ktx2'], capture_output=True, text=True, env={**os.environ, 'LD_LIBRARY_PATH': KTX + '/usr/lib'})
        if r.returncode: print(name, r.stderr[:300])
        [os.remove(f) for f in fs]
    jobs.append(go)
def ground(name, src, n=1024, tint=(1, 1, 1), gain=1, sat=1, flat=None):
    d = f'{PH}/tex/{src}'; c = A(d + '/Diffuse.jpg', n); g = c.mean(2, keepdims=True); c = np.clip((g + (c - g) * sat) * np.array(tint) * gain, 0, 1); h = A(d + '/Displacement.jpg', n, 'L') if os.path.exists(d + '/Displacement.jpg') else g[..., 0]; lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / max(hi - lo, .02), 0, 1)
    ktx('g_' + name, np.dstack([c, h]), q=200); m = A(d + '/nor_gl.jpg', n); r = A(d + '/Rough.jpg', n, 'L'); ao = A(d + '/AO.jpg', n, 'L') if os.path.exists(d + '/AO.jpg') else np.ones_like(r); ktx('g_' + name + '_n', np.dstack([m[..., 0], m[..., 1], r, ao]), srgb=False, good=True)
ground('tar', 'tarred_gravel'); ground('road', 'asphalt_04', gain=.62); ground('track', 'asphalt_track', gain=1.9)
ground('leaves', 'forest_leaves_04', gain=.85); ground('moss', 'forest_leaves_02', gain=.72, tint=(.9, 1, .8)); ground('dirt', 'forest_ground_04', gain=.8); ground('grass', 'leafy_grass', gain=.8, tint=(.78, 1, .62)); ground('gravel', 'rocky_trail', gain=.95); ground('rock', 'rock_face_03', gain=.8, sat=.7)
ground('cliff', 'cliff_side', gain=.95); ground('sand', 'dry_ground_rocks'); ground('scrub', 'grass_path_2', tint=(1.05, .92, .75)); ground('pave', 'concrete_pavement_02', gain=.8); ground('wall', 'concrete_wall_008', 512, gain=.9, sat=.4); ground('alp', 'rocky_terrain_02', gain=1, tint=(1, 1, .9)); ground('stone', 'aerial_rocks_02', gain=.85, sat=.75); ground('bricks', 'rock_wall_10', 512, sat=.6); ground('snow', 'snow_02', 512, gain=1.15)
for k in ('cedar', 'fir', 'sapling', 'maple', 'oak', 'park', 'bush', 'dry', 'quiver'):
    if not os.path.exists(f'{VEG}/{k}_far.png'): continue
    ktx(k + '_far', A(f'{VEG}/{k}_far.png', mode='RGBA'), cover=.42, q=220); ktx(k + '_far_n', A(f'{VEG}/{k}_far_n.png', 512), srgb=False, q=140); ktx(k + '_leaf', A(f'{VEG}/{k}_leaf.png', (1024, 1024), 'RGBA'), cover=.42, q=220); ktx(k + '_bark', A(f'{VEG}/{k}_bark.png', 512), q=160)
for k in ('grass', 'dead', 'fern', 'shrub', 'heath', 'weeds'):
    if os.path.exists(f'{VEG}/p_{k}.png'): ktx('p_' + k, A(f'{VEG}/p_{k}.png', mode='RGBA'), cover=.42, q=220)
for k in ('falke', 'sorano', 'goblin', 'cumbre', 'pepper', 'linnet', 'skov', 'varg', 'moor', 'drover', 'bertil'): ktx('car_' + k, A(f'{CO}/{k}_atlas.png')[::-1], q=230)  # upside down: the models count from the bottom of the picture, the graphics chip from the first row it is given
for k, f in (('moss', 'rock_moss_set_01'), ('boulder', 'boulder_01'), ('log', 'dead_tree_trunk_02'), ('stump', 'tree_stump_01'), ('red', 'namaqualand_boulder_02'), ('redB', 'namaqualand_boulder_05'), ('cliff', 'namaqualand_cliff_02'), ('barrier', 'concrete_road_barrier'), ('lamp', 'street_lamp_01')):  # scanned things by the road
    d = f'{PH}/mod/{f}/textures/{f}'; n = 1024 if k == 'cliff' else 512; m = A(d + '_nor_gl_1k.jpg', n); a = A(d + '_arm_1k.jpg', n) if os.path.exists(d + '_arm_1k.jpg') else np.dstack([np.ones((n, n)), A(d + '_rough_1k.jpg', n, 'L'), np.zeros((n, n))]); ktx('r_' + k, A(d + '_diff_1k.jpg', n)); ktx(f'r_{k}_n', np.dstack([m[..., 0], m[..., 1], a[..., 1], a[..., 0]]), srgb=False, good=True)
# town fronts: the fourth channel says how brightly each window can light up
for i, (f, lit) in enumerate([('Facade018A', 0), ('Facade019A', 0), ('Facade020A', 0), ('Facade006', 0), ('Facade017', 1), ('Facade009', 1), ('Facade012', 1), ('Facade015', 1)]):
    b = f'{ACG}/{f}/{f}_1K-JPG_'; c = A(b + 'Color.jpg', 1024)
    if lit: e = A(b + 'Emission.jpg', 1024).max(2)
    else: l = c.mean(2); e = np.asarray(Image.fromarray(((c[..., 2] >= c[..., 0] * .98) * 255).astype('u1')).filter(ImageFilter.MedianFilter(7))).astype('f4') / 255 * np.clip(.35 + l, 0, 1)
    ktx(f'town{i}', np.dstack([c, e]), q=170)
# tyre: tread, and a wall with the maker's name on it. Drawn here.
n = 1024; h = np.full((n, n), .75, 'f4'); y, x = np.mgrid[0:n, 0:n] / n; tr = (y > .2) & (y < .8); v = (y - .2) / .6; groove = np.zeros((n, n), bool)
for g in (.2, .4, .6, .8): groove |= tr & (np.abs(v - g) < .018)
sl = (x * 4 + np.abs(v - .5) * 1.4) % 1; groove |= tr & (sl < .10) & ((v < .37) | (v > .63)); sl = (x * 8 + v * 1.1) % 1; groove |= tr & (sl < .06) & (v > .43) & (v < .57); h[groove] = .1; im = Image.fromarray((h * 255).astype('u1')); d = ImageDraw.Draw(im); ft = ImageFont.load_default(size=58)
for k in range(3):
    for yy in (.045, .895): d.text(((k + .5) / 3 * n, (yy + .03) * n), 'OVERRUN', font=ft, fill=255, anchor='mm')
for yy in (.012, .135, .155, .85, .87, .985): d.line([(0, yy * n), (n, yy * n)], fill=230, width=4)
im = im.filter(ImageFilter.GaussianBlur(1.2)); h = np.asarray(im).astype('f4') / 255; gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * 2.2; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 2.2; l = np.sqrt(gx ** 2 + gy ** 2 + 1); ktx('tyre', np.dstack([gx / l * .5 + .5, -gy / l * .5 + .5, h]), srgb=False, q=180)
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda j: j(), jobs))
