# sky.py id ... : HDRI -> upper-hemisphere webp (square-root coded) + scale; rows are linear in elevation, column 0 matches mapkit's sky orientation
import sys, os, json, numpy as np
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
from PIL import Image
C = os.environ.get('CB_CACHE', '/tmp/claude-0/s/315556621083/scratchpad'); O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a', 'sky'); os.makedirs(O, exist_ok=True)
import bpy
for i in sys.argv[1:]:
    im = bpy.data.images.load(f'{C}/ph/hdri/{i}.hdr'); w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]   # row 0 = nadir
    up = a[h // 2:]; el = (np.arange(h // 2) + .5) / (h // 2) * np.pi / 2; wt = np.cos(el)[:, None, None] * np.sin(el)[:, None, None]; avg = (np.minimum(up, 12) * wt).sum((0, 1)) / (wt.sum() * w); sc = float(min(12, np.percentile(up.max(2), 99.8) * 1.1)); e = (np.sqrt((up / sc).clip(0, 1)) * 255 + .5).astype('uint8')
    s = np.unravel_index(up.sum(2).argmax(), up.shape[:2]); print(i, w, h, 'scale', round(sc, 2), 'avg', avg.round(3), 'sun el', round(90 * s[0] / (h // 2), 1), 'u', round(s[1] / w, 4), 'peak', up.max())
    Image.fromarray(e).resize((4096, 1024), Image.BICUBIC).save(f'{O}/{i}.webp', 'WEBP', quality=90); json.dump(dict(u=float(s[1] / w), el=float(90 * s[0] / (h // 2)), scale=sc, avg=[float(x) for x in avg]), open(f'{O}/{i}.json', 'w'))
