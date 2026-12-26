"""Reads any square of New Zealand from LINZ open data (CC BY 4.0): ground height, surface height and aerial photographs."""
import json, os, re, time, urllib.parse, urllib.request, functools
os.environ.update(GDAL_HTTP_MAX_RETRY="6", GDAL_HTTP_RETRY_DELAY="1", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="YES", GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES", VSI_CACHE="TRUE", GDAL_CACHEMAX="1024", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tiff")
if os.environ.get("HTTPS_PROXY"): os.environ["GDAL_HTTP_PROXY"] = os.environ["HTTPS_PROXY"].replace("http://", "")
if os.path.exists("/root/.ccr/ca-bundle.crt"): os.environ["CURL_CA_BUNDLE"] = "/root/.ccr/ca-bundle.crt"
import numpy as np, rasterio, concurrent.futures as cf
from rasterio.windows import from_bounds
E, I = "/vsicurl/https://nz-elevation.s3.ap-southeast-2.amazonaws.com/", "/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/"
DEM1, DSM1, DEM8, RGB10 = E + "new-zealand/new-zealand/dem_1m/2193/", E + "new-zealand/new-zealand/dsm_1m/2193/", E + "new-zealand/new-zealand-contour/dem_8m/2193/", I + "new-zealand/new-zealand_2024-2025_10m/rgb/2193/"
L = "ABCDEFGHJKLMNPQRSTUVWXYZ"
def sheets(e0, n0, e1, n1):
    for c in range(int((e0 - 988000) // 24000), int((e1 - 988001) // 24000) + 1):
        for r in range(int((6234000 - n1) // 36000), int((6234000 - n0 - 1) // 36000) + 1):
            k = r + L.index("S"); yield "ABCD"[k // 24] + L[k % 24] + "%02d" % c
def read(ds, e0, n0, size, px, bands=1, files=None):
    """a square with its bottom left corner at e0, n0; row 0 is the north edge"""
    e1, n1 = e0 + size, n0 + size; out = np.full((px, px, bands), np.nan, np.float32); res = size / px
    def one(f):
        s = None
        for k in range(4):
            try: s = rasterio.open(f); break
            except Exception as x:
                if "404" in str(x) or "does not exist" in str(x): return None
                time.sleep(1 + k)
        if s is None: raise IOError(f)
        with s:
            b = s.bounds; a = (max(e0, b.left), max(n0, b.bottom), min(e1, b.right), min(n1, b.top))
            if a[0] >= a[2] or a[1] >= a[3]: return None
            x0, x1 = round((a[0] - e0) / res), round((a[2] - e0) / res); y0, y1 = round((n1 - a[3]) / res), round((n1 - a[1]) / res)
            if x1 <= x0 or y1 <= y0: return None
            d = s.read(list(range(1, bands + 1)), window=from_bounds(*a, s.transform), out_shape=(bands, y1 - y0, x1 - x0), resampling=rasterio.enums.Resampling.average).astype(np.float32)
            nd = s.nodata; d = np.moveaxis(d, 0, -1)
            if nd is not None: d[d == nd] = np.nan
            elif bands == 3: d[(d.max(-1) == 0) | (d.min(-1) >= 254)] = np.nan
            return y0, y1, x0, x1, d
    with cf.ThreadPoolExecutor(8) as ex:
        for r in ex.map(one, files if files else [ds + k + ".tiff" for k in sheets(e0, n0, e1, n1)]):
            if r: y0, y1, x0, x1, d = r; t = out[y0:y1, x0:x1]; m = ~np.isnan(d); t[m] = d[m]
    return out if bands > 1 else out[..., 0]
def photos(folder, e0, n0, size, px):
    """fine photographs come in small sheets: 1:5000 ones are 2400 x 3600 metres, numbered by row and column inside the big sheet"""
    fs = []; names = listing(folder)
    for f in names:
        m = re.search(r"/([A-Z]{2})(\d\d)_(\d+)_(\d\d)(\d\d)\.tiff$", f)
        if not m: continue
        sc = int(m[3]); w, h = 480 * sc / 1000, 720 * sc / 1000; k = "ABCD".index(m[1][0]) * 24 + L.index(m[1][1]) - L.index("S"); a = 988000 + int(m[2]) * 24000 + (int(m[5]) - 1) * w; b = 6234000 - k * 36000 - (int(m[4]) - 1) * h
        if a < e0 + size and a + w > e0 and b > n0 and b - h < n0 + size: fs.append(I + f)
    return read(None, e0, n0, size, px, 3, fs)
def again(u):
    for k in range(6):
        try: return urllib.request.urlopen(u, timeout=60).read().decode()
        except Exception:
            if k == 5: raise
            time.sleep(1 + k)
@functools.lru_cache(None)
def listing(folder):
    keep = os.environ.get("HP_CACHE", "/srv/cache") + "/list_" + folder.replace("/", "_") + ".json"
    if os.path.exists(keep): return json.load(open(keep))
    out, tok = [], ""
    while True:
        s = again(f"https://nz-imagery.s3.ap-southeast-2.amazonaws.com/?list-type=2&prefix={folder}&max-keys=1000" + (f"&continuation-token={urllib.parse.quote(tok)}" if tok else "")); out += re.findall(r"<Key>([^<]+tiff)</Key>", s); t = re.search(r"<NextContinuationToken>([^<]+)<", s)
        if not t: json.dump(out, open(keep, 'w')); return out
        tok = t[1]
