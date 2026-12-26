"""Writes assets/catalog.json from catalog.py, finishes.py and what the converters found, and the import settings for every picture."""
import glob, json, os, struct, sys
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); sys.path.insert(0, H + "/tools"); import catalog, finishes
its = []
for e in catalog.items():
    f = f"{H}/assets/items/{e['key']}.hpm"
    if not os.path.exists(f): print("missing", e["key"]); continue
    d = open(f, "rb"); d.read(4); h = json.loads(d.read(struct.unpack("<I", d.read(4))[0])); its.append(dict(key=e["key"], name=e["name"], kind=e["kind"], place=e["place"], styles=e["styles"], price=e["price"], lo=h["lo"], hi=h["hi"], recolour=bool(e["o"].get("r")), fabric=e["o"].get("f", ""), lum=float(e["o"].get("lum", 0)), special="sp" in e["o"], down="down" in e["o"] or e["key"] in ("pend_dome", "pend_copper"), bulb="bulb" in e["o"], globe="globe" in e["o"]))
from PIL import Image; import numpy as np
SETS = json.load(open(H + "/assets/surf/sets.json"))
for f in finishes.rows(): # the wallpapers: how much of each ink covers them
    if f["pattern"] == 10: a = np.asarray(Image.open(f"{H}/assets/surf/{f['set']}_a.webp").convert("RGB"), np.float32).mean((0, 1)) / 255; SETS[f["set"]] = dict(key=f["set"], w=float(f["o"]["tile"]), g=False, avg=[round(float(x), 4) for x in a], grain="y")
paint = [dict(name=p.rsplit(" ", 1)[0], c=p.rsplit(" ", 1)[1]) for p in finishes.PAINT.split("|")]
json.dump(dict(items=its, finishes=finishes.rows(), paint=paint, sets=SETS), open(H + "/assets/catalog.json", "w"), separators=(",", ":")); print(len(its), "items", len(finishes.rows()), "finishes")
def imp(f, mode, hq=False, normal=False, mip=True, hdr=0, limit=0):
    t = f'[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[deps]\n\nsource_file="res://{os.path.relpath(f, H)}"\n\n[params]\n\ncompress/mode={mode}\ncompress/high_quality={str(hq).lower()}\ncompress/lossy_quality=0.85\ncompress/hdr_compression={hdr}\ncompress/normal_map={1 if normal else 0}\nmipmaps/generate={str(mip).lower()}\nprocess/size_limit={limit}\ndetect_3d/compress_to=0\n'
    p = f + ".import"
    if not os.path.exists(p) or f"compress/mode={mode}\n" not in open(p).read() or f"compress/high_quality={str(hq).lower()}" not in open(p).read(): open(p, "w").write(t)
for f in glob.glob(H + "/assets/**/*", recursive=True):
    b = os.path.basename(f)
    if f.endswith((".webp", ".png")): open(f + ".import", "w").write('[remap]\n\nimporter="keep"\n') # shipped as they are; the phone makes its own copies (Cat.make)
    elif f.endswith(".hdr"): imp(f, 3, mip="env" in b)
    elif f.endswith(".jpg") : imp(f, 1, mip=False)
