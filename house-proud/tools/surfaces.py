"""Floors, walls and fabrics: fetches the scans and writes assets/surf/<set>_a (colour) _n (bumps) _r (shade, roughness, metal).
A set marked g is turned to neutral grey, so the game can give it any colour. Width is the real width of the picture in metres."""
import io, json, os, sys, urllib.request, zipfile, concurrent.futures as cf
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); from furniture import get
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(__file__), "../assets/surf")
SETS = """
oak oak_veneer_01 1.83 | whiteoak white_oak_veneer 1.0 | walnut american_walnut_veneer 1.0 | ash ash_veneer 1.0 | smoked smoked_walnut_veneer 1.0 | greyoak washed_grey_oak_veneer 1.0 | blackoak black_oak_veneer 1.0 | maple white_maple_veneer 1.0
paint Wallpaper001A 1.2 g | plaster clay_plaster 2.0 g | brick painted_brick 1.8 g | redbrick red_brick 1.6 | concrete brushed_concrete_2 2.0 | grass hessian_230 0.5 g
marble Marble001 1.8 | noir Marble006 1.8 | verde Marble009 1.8 | cream Marble014 1.8 | travertine Travertine009 1.2 | silver Travertine004 1.2 | terrazzo Terrazzo013 1.0 | terranoir Terrazzo003 1.0 | terracolor Terrazzo009 1.0 | porcelain grey_cartago_01 0.9 | soap Marble016 1.5 | quartz Marble021 1.8 | granite Granite002A 0.8| zellige Marble021 1.0 g
pile Carpet012 0.6 g | loop Carpet014 0.6 g | sisal Carpet016 1.7 | shag curly_teddy_natural 0.35 g | boucle wool_boucle 0.31 g | linen rough_linen 0.27 g | velvet velour_velvet 0.28 g | leather fabric_leather_02 0.5 g
teakdeck teak_veneer 1.0 | paver concrete_pavers 2.0 | weatherboard white_planks_clean 2.0 g | gravel Gravel023 1.5 | lawn Grass004 1.4 | shingle roof_slates_02 2.0 | schist rock_wall_10 2.5
"""
def sets():
    for l in SETS.strip().split("\n"):
        for q in l.split("|"):
            p = q.split(); yield dict(key=p[0], src=p[1], w=float(p[2]), g="g" in p[3:])
def fetch(s):
    if s["src"][0].isupper():
        z = zipfile.ZipFile(get(f"https://ambientcg.com/get?file={s['src']}_2K-JPG.zip", f"acg2/{s['src']}.zip")); n = {k: x for x in z.namelist() for k in ("Color", "NormalGL", "Roughness", "AmbientOcclusion", "Metalness") if k + "." in x}; o = lambda k: Image.open(io.BytesIO(z.read(n[k]))) if k in n else None
        c = o("Color").convert("RGB"); r = (o("Roughness") or Image.new("L", c.size, 150)).convert("L"); a = (o("AmbientOcclusion") or Image.new("L", c.size, 255)).convert("L").resize(r.size); return c, (o("NormalGL") or Image.new("RGB", (8, 8), (128, 128, 255))).convert("RGB"), Image.merge("RGB", (a, r, Image.new("L", r.size, 0)))
    m = json.load(open(get("https://api.polyhaven.com/files/" + s["src"], "pht/" + s["src"] + ".json"))); f = lambda *k: next((Image.open(get(m[x]["2k"]["jpg"]["url"], f"pht/{s['src']}_{x}.jpg")) for x in k if x in m), None)
    c = f("Diffuse", "diff", "col_01", "coll1").convert("RGB"); n = f("nor_gl").convert("RGB"); arm = f("arm"); 
    if arm is None: r = f("Rough", "rough").convert("L"); a = f("AO", "ao"); arm = Image.merge("RGB", (a.convert("L") if a else Image.new("L", r.size, 255), r, Image.new("L", r.size, 0)))
    return c, n, arm.convert("RGB")
def make(s):
    try: c, n, r = fetch(s)
    except Exception as x: return f"FAILED {s['key']} {s['src']} {x!r}"
    A = (np.asarray(c, np.float32) / 255) ** 2.2
    if s["g"]: l = A @ np.array([.2126, .7152, .0722]); A = np.repeat((l / l.mean() * .5)[..., None], 3, 2); A = np.clip(A, 0, 1); c = Image.fromarray((A ** (1 / 2.2) * 255 + .5).astype(np.uint8))
    os.makedirs(OUT, exist_ok=True); b = f"{OUT}/{s['key']}"; small = s["w"] < .6; f = lambda i, z: i.resize((z, z), Image.LANCZOS) if i.size != (z, z) else i
    f(c, 1024 if small else 2048).save(b + "_a.webp", quality=88, method=4); f(n, 1024 if small else 2048).save(b + "_n.webp", quality=90, method=4); f(r, 1024).save(b + "_r.webp", quality=84, method=4)
    sm = np.asarray(f(c.convert("RGB"), 64), np.float32) / 255
    # which way the grain runs: the way the picture changes least
    gx, gy = np.abs(np.diff(sm, axis=1)).mean(), np.abs(np.diff(sm, axis=0)).mean()
    return dict(key=s["key"], w=s["w"], g=s["g"], avg=[round(float(v), 4) for v in A.mean((0, 1))], grain="x" if gx < gy else "y")
if __name__ == "__main__":
    want = sys.argv[1:]; J = OUT + "/sets.json"; old = json.load(open(J)) if os.path.exists(J) else {}
    with cf.ThreadPoolExecutor(5) as ex:
        for r in ex.map(make, [s for s in sets() if not want or s["key"] in want]):
            if isinstance(r, str): print(r)
            else: old[r["key"]] = r
    json.dump(old, open(J, "w"), indent=0); print(len(old), {k: v["grain"] for k, v in old.items() if v["key"] in "oak whiteoak walnut ash smoked greyoak blackoak maple".split()})
