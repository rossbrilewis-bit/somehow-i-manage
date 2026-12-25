# Turns raw Poly Haven downloads into what the game ships: skies, lighting and surfaces.
#   python3 tools/assets.py <folder of downloads> sky|tex
# The folder holds h/<sky>.hdr at 4k and t/<surface>_{diffuse,nor_gl,rough,ao}.jpg at 2k.
import json, os, sys, multiprocessing as mp
import numpy as np
from PIL import Image
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'public', 'a')
def hdr(p):
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); t = b[i:j].split(); H, W = int(t[1]), int(t[3]); a = np.frombuffer(b, np.uint8, offset=j + 1); o = np.zeros((H, W, 4), np.uint8); k = 0
    for y in range(H):
        k += 4
        for c in range(4):
            x = 0
            while x < W:
                n = int(a[k]); k += 1
                if n > 128: o[y, x:x + n - 128, c] = a[k]; k += 1; x += n - 128
                else: o[y, x:x + n, c] = a[k:k + n]; k += n; x += n
    return o[..., :3] * np.ldexp(1.0, o[..., 3].astype(int) - 136)[..., None]
def save_hdr(p, a):
    m = a.max(-1); e = np.where(m > 1e-32, np.ceil(np.log2(np.maximum(m, 1e-32)) + 1e-9), -128).astype(int); q = np.zeros(a.shape[:2] + (4,), np.uint8); q[..., :3] = np.clip(a * np.ldexp(1.0, 8 - e)[..., None], 0, 255); q[..., 3] = np.where(m > 1e-32, e + 128, 0)
    open(p, 'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % a.shape[:2] + q.tobytes())
def box(a, w, h): H, W = a.shape[:2]; return a[:H // h * h, :W // w * w].reshape(h, H // h, w, W // w, 3).mean((1, 3))
aces = lambda a: np.clip((a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14), 0, 1)
# name, file, degrees right of straight ahead for the sun, brightness, colour of the light coming up off the ground
SKIES = [('canyon', 'kloofendal_48d_partly_cloudy_puresky', 62, 1.0, (.42, .22, .14)), ('suburb', 'qwantani_puresky', -58, 1.0, (.2, .2, .18)), ('park', 'kloppenheim_06_puresky', 50, 1.0, (.3, .3, .28)), ('city', 'belfast_sunset_puresky', -48, 1.0, (.2, .18, .17)),
         ('night', 'qwantani_night_puresky', 40, .1, (.02, .02, .03)), ('snow', 'kloofendal_43d_clear_puresky', 58, 1.0, (.62, .66, .72)), ('alps', 'table_mountain_2_puresky', -55, 1.0, (.62, .66, .72)), ('dusk', 'qwantani_dusk_2_puresky', 45, .55, (.12, .13, .2))]
def sky(job):
    name, f, az, gain, gnd = job; a = hdr(f'{SRC}/h/{f}.hdr'); H, W = a.shape[:2]; lum = a @ [.2126, .7152, .0722]
    small = box(np.minimum(a, 1e5), 256, 128) @ [.2126, .7152, .0722]; cy, cx = np.unravel_index(small[:64].argmax(), small[:64].shape); px = int((cx + .5) * W / 256)
    # equirect in three.js: u = atan2(z, x) / 2pi + .5, and the course starts out towards -z, which is u = .25
    want = .25 + az / 360; a = np.roll(a, int(round(want * W - px)) % W, 1); elev = 90 - (cy + .5) / 128 * 180
    mid = float(np.percentile(lum[int(H * .3):int(H * .5)], 60)); k = gain * .55 / mid; a = a * k
    pic = aces(a * .8); hz = pic[int(H * .47):int(H * .495)].mean((0, 1)); row = np.clip((np.arange(H) / H - .5) / .06, 0, 1)[:, None, None]; pic = pic * (1 - row) + pic[int(H * .47):int(H * .495)].mean(0)[None] * row
    im = Image.fromarray((np.clip(pic, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).crop((0, 0, W, int(H * .5625))); im.save(f'{OUT}/sky/{name}.webp', quality=82, method=6)
    env = box(np.minimum(a, 9), 256, 128); sun = box(a, 256, 128); peak = sun[:64].reshape(-1, 3); peak = peak[peak.sum(1).argmax()]
    g = np.clip((np.arange(128) - 63) / 4, 0, 1)[:, None, None]; env = env * (1 - g) + np.array(gnd)[None, None] * gain * 1.6 * g; save_hdr(f'{OUT}/sky/{name}.hdr', env)
    r = lambda v: [round(float(q), 4) for q in v]; return name, {'elev': round(float(elev), 1), 'az': az, 'sun': r(peak / max(peak.max(), 1e-6)), 'power': round(float(peak.max()), 1), 'horizon': r(hz)}, os.path.getsize(f'{OUT}/sky/{name}.webp') // 1024
# name, file, colour size, slope size, colour quality
SURF = [('redsand', 'red_sand', 1024, 512, 74), ('redrock', 'cliff_side', 2048, 1024, 70), ('rock', 'marble_cliff_05', 1024, 512, 72), ('snow', 'snow_02', 1024, 1024, 74), ('snowfar', 'snow_field_aerial', 1024, 512, 74), ('tarmac', 'asphalt_02', 1024, 512, 72), ('tarmac2', 'asphalt_04', 1024, 512, 72), ('pave', 'concrete_pavement', 1024, 512, 72), ('smooth', 'brushed_concrete', 1024, 512, 74), ('worn', 'concrete_floor_worn_001', 1024, 512, 74),
        ('brick', 'red_brick_03', 1024, 512, 72), ('brick2', 'factory_brick', 1024, 512, 72), ('ply', 'plywood', 1024, 512, 76), ('grass', 'leafy_grass', 1024, 512, 70), ('dirt', 'park_dirt', 1024, 512, 72), ('panels', 'concrete_panels', 1024, 512, 72), ('sheet', 'box_profile_metal_sheet', 512, 512, 76), ('planks', 'wood_plank_wall', 1024, 512, 74), ('scree', 'rocky_trail', 1024, 512, 70), ('plaster', 'painted_concrete', 512, 512, 74), ('tiles', 'large_grey_tiles', 1024, 512, 74), ('trail', 'cracked_red_ground', 1024, 512, 72), ('oak', 'oak_wood_planks', 1024, 512, 74), ('roof', 'grey_roof_tiles', 1024, 512, 72)]
def tex(job):
    name, f, cs, ns, q = job; g = lambda k, m='RGB': Image.open(f'{SRC}/t/{f}_{k}.jpg').convert(m)
    c = np.asarray(g('diffuse')).astype(float) / 255; ao = np.asarray(g('ao', 'L').resize(g('diffuse').size)).astype(float)[..., None] / 255 if os.path.exists(f'{SRC}/t/{f}_ao.jpg') else 1; c = c * (.45 + .55 * ao)
    Image.fromarray((c * 255).astype(np.uint8)).resize((cs, cs), Image.LANCZOS).save(f'{OUT}/tex/{name}_c.webp', quality=q, method=6)
    n = np.asarray(g('nor_gl').resize((ns, ns), Image.LANCZOS)).copy(); n[..., 2] = np.asarray(g('rough', 'L').resize((ns, ns), Image.LANCZOS)); Image.fromarray(n).save(f'{OUT}/tex/{name}_n.webp', quality=82, method=6)
    return name, os.path.getsize(f'{OUT}/tex/{name}_c.webp') // 1024, os.path.getsize(f'{OUT}/tex/{name}_n.webp') // 1024, (c.mean((0, 1)) * 255).astype(int).tolist()
if __name__ == '__main__':
    os.makedirs(OUT + '/sky', exist_ok=True); os.makedirs(OUT + '/tex', exist_ok=True)
    with mp.Pool(4) as p:
        if 'tex' in sys.argv: [print(*r) for r in p.imap_unordered(tex, SURF)]
        if 'sky' in sys.argv: info = {}; [(info.__setitem__(r[0], r[1]), print(*r)) for r in p.imap_unordered(sky, SKIES)]; json.dump(info, open(OUT + '/sky/sky.json', 'w'))
