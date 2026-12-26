"""Draws the little plans of the ready-made kitchens for the catalogue."""
from PIL import Image, ImageDraw
import os
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = 4; N = 224 * S; BG, WALL, UNIT, LINE, SEAT = "#f1f0ec", "#2f3b36", "#c9b79c", "#8d7a5e", "#9aa89e"
M = {"one": ["t"], "galley": ["t", "b"], "ell": ["t", "r"], "u": ["l", "t", "r"], "isle": ["t", "r", "i"], "line": ["t", "i"]}
for k, l in M.items():
    im = Image.new("RGB", (N, N), BG); d = ImageDraw.Draw(im); a, b, w, t = 34 * S, 190 * S, 5 * S, 27 * S
    d.rounded_rectangle((a - w, a - w, b + w, b + w), 4 * S, fill=WALL); d.rectangle((a, a, b, b), fill="#fbfaf7")
    box = lambda *q: d.rectangle(q, fill=UNIT, outline=LINE, width=S)
    if "t" in l: box(a, a, b, a + t)
    if "b" in l: box(a, b - t, b, b)
    if "l" in l: box(a, a + t, a + t, b - 20 * S)
    if "r" in l: box(b - t, a + t, b, b - 20 * S)
    x = a + 34 * S; r = 5 * S
    for u in (x, x + 14 * S): # the hob
        for v in (a + 8 * S, a + 19 * S): d.ellipse((u - r + S, v - r + S, u + r - S, v + r - S), outline=LINE, width=S)
    if "r" in l: d.rounded_rectangle((b - t + 5 * S, a + 62 * S, b - 6 * S, a + 88 * S), 3 * S, outline=LINE, width=S)
    elif "b" in l: d.rounded_rectangle((a + 66 * S, b - t + 5 * S, a + 92 * S, b - 6 * S), 3 * S, outline=LINE, width=S)
    else: d.rounded_rectangle((a + 96 * S, a + 6 * S, a + 122 * S, a + t - 6 * S), 3 * S, outline=LINE, width=S)
    if "i" in l:
        x1 = b - (62 if "r" in l else 30) * S; x0 = a + (18 if "r" in l else 30) * S; y = a + 66 * S; box(x0, y, x1, y + 32 * S)
        for i in range(3): c = x0 + (x1 - x0) * (i + .5) / 3; d.ellipse((c - 7 * S, y + 37 * S, c + 7 * S, y + 51 * S), fill=SEAT)
    im.resize((224, 224), Image.LANCZOS).save(f"{H}/assets/thumbs/plan_{k}.jpg", quality=92)
