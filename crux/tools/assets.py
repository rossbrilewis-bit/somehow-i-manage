# Turns the raw Poly Haven downloads into what the game ships: skies, lighting and surfaces.
#   python3 tools/assets.py <folder of downloads>
# Needs, in that folder: <sky>.hdr at 4k, and <surface>_{diffuse,nor_gl,rough,ao,displacement}_{1k,2k}.jpg
import json, math, os, sys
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
# name, file, where the sun should end up (degrees right of straight out from the wall), brightness of the picture, blur of the ground half
SKIES = [('canyon', 'kiara_4_mid-morning', 48, 1.0), ('sea', 'simons_town_rocks', -40, 1.0), ('alps', 'pizzo_pernice', 42, 1.0), ('dusk', 'qwantani_dusk_2', 55, 1.0)]
info = {}
os.makedirs(OUT + '/sky', exist_ok=True); os.makedirs(OUT + '/tex', exist_ok=True)
for name, f, az, gain in SKIES:
    a = hdr(f'{SRC}/{f}.hdr'); H, W = a.shape[:2]; lum = a @ [.2126, .7152, .0722]
    small = box(np.minimum(a, 1e5), 256, 128) @ [.2126, .7152, .0722]; cy, cx = np.unravel_index(small.argmax(), small.shape); py, px = int((cy + .5) * H / 128), int((cx + .5) * W / 256)
    # equirect in three.js: direction = (cos(phi)... ) with u = atan2(z, x) / 2pi + .5, so +z sits at u = .75
    want = .75 - az / 360; shift = int(round(want * W - px)) % W; a = np.roll(a, shift, 1); elev = 90 - (py + .5) / H * 180
    sky = lum[:H // 2]; mid = float(np.percentile(lum[int(H * .3):int(H * .5)], 60)); k = gain * .55 / mid
    pic = aces(a * k * .8); Image.fromarray((np.clip(pic, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f'{OUT}/sky/{name}.webp', quality=80, method=6)
    env = box(np.minimum(a * k, 9), 256, 128); sun = box(a * k, 256, 128) - env; save_hdr(f'{OUT}/sky/{name}.hdr', env)
    hz = pic[int(H * .47):int(H * .5)].mean((0,)); col = lambda v: [round(float(q), 4) for q in v]
    s = np.unravel_index(small.argmax(), small.shape); peak = box(a * k, 256, 128)[s[0]].max(0)
    info[name] = {'elev': round(elev, 1), 'az': az, 'sun': col(peak / max(peak.max(), 1e-6)), 'power': round(float(peak.max()), 1), 'horizon': col(hz.mean(0)), 'ground': col((a * k)[int(H * .6):].mean((0, 1))), 'up': col((a * k)[:int(H * .3)].mean((0, 1)))}
    print(name, info[name], os.path.getsize(f'{OUT}/sky/{name}.webp') // 1024, 'KB')
json.dump(info, open(OUT + '/sky/sky.json', 'w'))
# surfaces: colour, and one picture holding the slope (red, green) and roughness (blue)
SURF = [('red', 'cliff_side', '2k', 2048, 1024), ('coast', 'marble_cliff_06', '2k', 2048, 1024), ('grey', 'marble_cliff_05', '2k', 2048, 1024), ('dark', 'marble_cliff_03', '2k', 2048, 1024), ('sand', 'red_sand', '1k', 1024, 512), ('scree', 'aerial_grass_rock', '1k', 1024, 512), ('bark', 'bark_brown_02', '1k', 512, 512)]
for name, f, res, cs, ns in SURF:
    g = lambda k, m='RGB': Image.open(f'{SRC}/{f}_{k}_{res}.jpg').convert(m)
    c = np.asarray(g('diffuse')).astype(float) / 255; ao = np.asarray(g('ao', 'L').resize(g('diffuse').size)).astype(float)[..., None] / 255; c = c * (.45 + .55 * ao)
    Image.fromarray((c * 255).astype(np.uint8)).resize((cs, cs), Image.LANCZOS).save(f'{OUT}/tex/{name}_c.webp', quality=74, method=6)
    n = np.asarray(g('nor_gl').resize((ns, ns), Image.LANCZOS)).copy(); n[..., 2] = np.asarray(g('rough', 'L').resize((ns, ns), Image.LANCZOS)); Image.fromarray(n).save(f'{OUT}/tex/{name}_n.webp', quality=82, method=6)
    print(name, os.path.getsize(f'{OUT}/tex/{name}_c.webp') // 1024, os.path.getsize(f'{OUT}/tex/{name}_n.webp') // 1024, 'KB', (np.asarray(c).mean((0, 1)) * 255).astype(int))
# relief for the rock's own shape, one small picture each
for name, f in [('red', 'cliff_side'), ('coast', 'marble_cliff_06'), ('grey', 'marble_cliff_05'), ('dark', 'marble_cliff_03')]:
    d = np.asarray(Image.open(f'{SRC}/{f}_displacement_2k.jpg').convert('L').resize((128, 128), Image.BOX)).astype(float); lo, hi = np.percentile(d, [2, 98]); open(f'{OUT}/tex/{name}_h.bin', 'wb').write((np.clip((d - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8).tobytes())
