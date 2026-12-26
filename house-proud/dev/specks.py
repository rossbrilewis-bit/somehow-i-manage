# Counts lone pixels brighter or darker than everything round them. python specks.py picture...   Marks them in red in picture_s.png
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
for f in sys.argv[1:]:
    a = np.asarray(Image.open(f).convert("RGB"), float); l = a @ [.2126, .7152, .0722]; ring = np.ones((3, 3), bool); ring[1, 1] = False
    hi = l - nd.maximum_filter(l, footprint=ring); lo = nd.minimum_filter(l, footprint=ring) - l; b = hi > 10; d = lo > 10; o = a.copy(); o[nd.binary_dilation(b, iterations=2)] = [255, 0, 0]; o[nd.binary_dilation(d, iterations=2)] = [0, 90, 255]
    Image.fromarray(o.astype("uint8")).save(f[:-4] + "_s.png"); print(f.split("/")[-1], "bright", int(b.sum()), "dark", int(d.sum()))
