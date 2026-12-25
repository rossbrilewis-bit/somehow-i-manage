"""Skies and ground textures, from CC0 files on polyhaven.com. Usage: python3 -I tools/paint.py RAW_DIR   (downloads there, writes public/a)"""
import cv2, json, os, subprocess, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a'); os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
# land: sky, exposure, saturation, tint at the horizon, tint overhead, how much tint
SKY = {
    'fjord': ('kloofendal_48d_partly_cloudy_puresky', .62, 1.15, (1, 1, 1), (.92, .98, 1.06), .6),
    'gulch': ('lonely_road_afternoon_puresky', .62, 1.05, (1.12, .98, .80), (.95, 1, 1.05), .8),
    'port': ('belfast_sunset_puresky', .40, 1.5, (1.25, .78, .62), (.50, .52, .92), .9),
    'snow': ('table_mountain_1_puresky', .60, 1.0, (1, 1.01, 1.04), (.95, 1, 1.05), .7),
    'ember': ('industrial_sunset_puresky', .50, 1.35, (1.35, .74, .42), (.86, .66, .78), 1),
    'salt': ('wasteland_clouds_puresky', .58, 1.0, (1.08, 1.0, .88), (.92, 1, 1.05), .8)}
TEX = {'grass': 'rocky_terrain_02', 'moss': 'aerial_rocks_02', 'gravel': 'forest_ground_04', 'redsand': 'red_sand', 'redrock': 'cliff_side', 'sand': 'aerial_beach_01', 'crag': 'rock_face_03', 'snow': 'snow_02', 'ash': 'burned_ground_01', 'basalt': 'dark_rock_02', 'cracked': 'mud_cracked_dry_03', 'pale': 'marble_cliff_03', 'tar': 'aerial_asphalt_01', 'stone': 'sandstone_cracks'}
def get(u, p):
    if not os.path.exists(p): subprocess.run(['curl', '-sSf', '-m', '240', '-o', p, u], check=True)
def aces(x): return np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1)
def sky(k):
    n, ex, sat, lo, hi, amt = SKY[k]; p = f'{RAW}/{n}_4k.hdr'; get(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{n}_4k.hdr', p); im = cv2.imread(p, cv2.IMREAD_UNCHANGED)[:, :, ::-1].astype(np.float32); H, W = im.shape[:2]
    lum = cv2.GaussianBlur(im.mean(2), (0, 0), 6); y, x = np.unravel_index(np.argmax(lum[:H // 2 + 20]), lum.shape); th = (x + .5) / W * 2 * np.pi - np.pi; el = max(.06, np.pi / 2 - (y + .5) / H * np.pi)
    im = im[:int(H * .53)]; im = im / np.percentile(im, 70) * ex; h = im.shape[0]; up = np.clip(1 - np.arange(h) / (H * .5), 0, 1)[:, None, None] ** .7; tint = np.array(lo) * (1 - up) + np.array(hi) * up; im = im * (1 + (tint - 1) * amt)
    g = aces(im) ** (1 / 2.2); m = g.mean(2, keepdims=True); g = np.clip(m + (g - m) * sat, 0, 1)
    row = g[int(H * .485):int(H * .5)].mean(0); hz = cv2.GaussianBlur(np.vstack([row] * 3)[None].astype(np.float32), (0, 0), 3)[0] if 0 else row; u = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; near = np.cos(u - th); fog = row[near < .2].mean(0); glow = row[near > .92].mean(0); top = g[:int(H * .2)].mean((0, 1))
    # below the horizon the sky fades into its own haze, so the far land has something to meet
    s = int(H * .5); blur = cv2.GaussianBlur(g[s - 60:s], (0, 0), 25)[-1]
    for i in range(s - 30, h): t = min(1, (i - s + 30) / 40); g[i] = g[i] * (1 - t) + blur * t
    cv2.imwrite(f'{OUT}/sky_{k}.webp', (g[:, :, ::-1] * 255 + np.random.rand(*g.shape) - .5).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    return k, {'sun': [round(float(v), 4) for v in (np.cos(el) * np.cos(th), np.sin(el), np.cos(el) * np.sin(th))], 'fog': [round(float(v), 4) for v in fog], 'glow': [round(float(v), 4) for v in glow], 'top': [round(float(v), 4) for v in top], 'v': round(h / H, 5)}
def tex(k):
    n = TEX[k]; p = f'{RAW}/{n}.jpg'; get(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{n}/{n}_diff_1k.jpg', p); im = cv2.imread(p).astype(np.float32); low = cv2.GaussianBlur(np.tile(im, (3, 3, 1)), (0, 0), 150)[1024:2048, 1024:2048]; m = im.mean((0, 1)); im = im - (low - m) * .75  # flatten big blotches, which show as a grid from the air
    cv2.imwrite(f'{OUT}/t_{k}.webp', im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80]); return k, [round(float(v) / 255, 4) for v in m[::-1]]
with ThreadPoolExecutor(4) as ex: s = dict(ex.map(sky, SKY)); t = dict(ex.map(tex, TEX))
json.dump({'sky': s, 'tex': t}, open(os.path.join(OUT, '..', '..', 'src', 'gfx', 'paint.json'), 'w'), indent=1)
