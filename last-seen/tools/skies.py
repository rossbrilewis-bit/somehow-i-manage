"""Packs the upper half of each photographed sky into an ordinary picture. v = (c / (1 + c)) ^ (1 / 2.2), and c is the light, scaled so that its average is 0.4."""
import os, sys, json, math
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '0'
import cv2, numpy as np
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
for nm in names:
    n, f = nm.split('='); a = cv2.imread(f'{src}/{f}_8k.hdr' if os.path.exists(f'{src}/{f}_8k.hdr') else f'{src}/{f}.hdr', cv2.IMREAD_UNCHANGED)[..., ::-1].astype('f4'); h, w = a.shape[:2]; k = 1568 / 1536 / 2; u = a[:int(h * k)]
    s = cv2.resize(u, (512, 130), interpolation=cv2.INTER_AREA); l = s @ np.array([.2126, .7152, .0722], 'f4'); y, x = np.unravel_index(np.argmax(cv2.GaussianBlur(l, (0, 0), 2)), l.shape); el = 90 - (y + .5) / 256 * 180; az = (x + .5) / 512 * 360
    W = np.cos((np.arange(130) + .5) / 256 * math.pi - math.pi / 2)[:, None]; cl = np.minimum(l, np.percentile(l, 97)); m = (cl * W).sum() / (W.sum() * 512); u = cv2.resize(u, (6144, 1568), interpolation=cv2.INTER_AREA) * (.4 / m)
    hz = (cv2.resize(u, (64, 98), interpolation=cv2.INTER_AREA)[86:95].reshape(-1, 3)); v = (np.maximum(u, 0) / (1 + np.maximum(u, 0))) ** (1 / 2.2); r = np.random.default_rng(1); v = v * 255 + r.random(v.shape, 'f4') - .5; cv2.imwrite(f'{out}/{n}.png', np.clip(v, 0, 255).astype('u1')[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1])
    print(json.dumps(dict(n=n, el=round(float(el), 1), az=round(float(az), 1), rim=[round(float(q), 3) for q in np.median(hz, 0)], mean=[round(float(q), 3) for q in cv2.resize(u, (1, 1), interpolation=cv2.INTER_AREA)[0, 0]])), flush=True)
