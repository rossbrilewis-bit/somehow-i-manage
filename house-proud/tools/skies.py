"""Skies: real photographed ones (Poly Haven, CC0), turned so the sun stands where it does in the game, and the sun itself taken out, because the game shines its own.
Writes assets/sky/<name>.hdr: the upper half only, 4096 x 1024, plus <name>.json with the light it gives."""
import json, os, sys
import numpy as np
os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"; import cv2
sys.path.insert(0, os.path.dirname(__file__)); from furniture import get
SKY = dict(morning="kloppenheim_06_puresky", day="kloofendal_48d_partly_cloudy_puresky", evening="evening_road_01_puresky", night="kloppenheim_02_puresky", dusk="qwantani_dusk_2_puresky", overcast="kloofendal_overcast_puresky")
OUT = os.path.join(os.path.dirname(__file__), "../assets/sky")
def main(k):
    a = SKY[k]; m = json.load(open(get("https://api.polyhaven.com/files/" + a, f"hdri/{a}.json"))); im = cv2.imread(get(m["hdri"]["4k"]["hdr"]["url"], f"hdri/{a}_4k.hdr"), cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32); H, W = im.shape[:2]
    up = im[:H // 2]; l = cv2.GaussianBlur(up.mean(-1), (0, 0), 6); y, x = np.unravel_index(l.argmax(), l.shape); el = 90 - (y + .5) / H * 180
    lat = np.cos(np.radians(90 - (np.arange(H // 2) + .5) / H * 180))[:, None]; w = lat / lat.sum() / W; med = float(np.median(up.mean(-1)))
    # sunlight above a level goes into the lamp we call the sun
    yy, xx = np.mgrid[0:H // 2, 0:W]; dx = (xx - x + W / 2) % W - W / 2; ang = np.degrees(np.arccos(np.clip(np.sin(np.radians(el)) * np.sin(np.radians(90 - (yy + .5) / H * 180)) + np.cos(np.radians(el)) * lat * np.cos(dx / W * 2 * np.pi), -1, 1)))
    cap = np.percentile(up.mean(-1)[(ang > 4) & (ang < 9)], 90) * 1.6; cut = np.minimum(1, cap / np.maximum(1e-6, up.max(-1))); near = np.clip((14 - ang) / 6, 0, 1); q = 1 - near * (1 - cut); left = up * q[..., None]; sun = (up - left); E = (sun * w[..., None] * (2 * np.pi * 1.0) * 1).sum((0, 1))
    left = np.roll(left, W // 2 - x, 1) # the sun now stands in the middle of the picture
    amb = (left * w[..., None]).sum((0, 1)); os.makedirs(OUT, exist_ok=True); cv2.imwrite(f"{OUT}/{k}.hdr", (left / amb.mean())[..., ::-1].astype(np.float32))
    j = dict(src=a, sun_el=round(float(el), 2), sky=[round(float(v / amb.mean()), 4) for v in amb], sun=[round(float(v / amb.mean()), 4) for v in E], horizon=[round(float(v / amb.mean()), 4) for v in left[-90:-20].mean((0, 1))]); json.dump(j, open(f"{OUT}/{k}.json", "w")); print(k, j)
if __name__ == "__main__":
    for k in sys.argv[1:] or SKY: main(k)
