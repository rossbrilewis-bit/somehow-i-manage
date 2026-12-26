"""Draws the backs of books: 96 invented titles in one picture. White is where the ink goes; the colours are chosen in the game.
python tools/spines.py   writes assets/surf/spines.webp: 3 columns of 32 strips, each 680 x 64, the head of the book on the left"""
import os, random, subprocess
from PIL import Image, ImageDraw, ImageFont
W, H, C, R, S = 680, 64, 3, 32, 2; HERE = os.path.dirname(os.path.abspath(__file__)); random.seed(7)
def fc(n): return subprocess.run(["fc-match", "-f", "%{file}", n], capture_output=True, text=True).stdout
FONTS = [os.path.join(HERE, "../assets/ui/bodoni.ttf"), os.path.join(HERE, "../assets/ui/hanken.ttf")] + [fc(n) for n in ["Caladea:bold", "Caladea:italic", "Inter:bold", "Inter:light", "Liberation Serif", "Liberation Serif:italic", "Carlito:bold", "FreeSerif:bold"]]
A = "The Slow Harbour|Kelp and Salt|A House of Wind|Northern Light|The Quiet Orchard|Paper Boats|Winter Tides|The Long Paddock|Stone and Water|Letters from the Bay|Small Gardens|The Glass River|Every Second Sunday|Plain Cooking|Bread, Slowly|Houses by the Sea|The Colour Blue|Tussock|A Field of Clover|Islands|The Tin Roof|Low Cloud|Under the Range|Timber|Making Rooms|The Potter's Year|Linen|Old Roads South|The Lamplighter|Mountain Weather|Half a Loaf|The Beekeeper|Common Birds|The Night Ferry|Fern|Rain at Breakfast|Driftwood|Good Chairs|Seven Bridges|A Year of Soup|Marigold|The Last Verandah|Salt Marsh|Two Kettles|The Map Room|Clay|Morning Pages|The Blue Door|Harvest|Quiet Machines|Shoreline|The Willow Gate|Lanterns|Notes on Light|The Orchard Keeper's Son|Wool|Tide Tables|A Short Walk|The Copper Pan|Weatherboard|Lake Country|Open Water|The Stone Fruit Book|Evening Class".split("|")
N = "Hale|Marsh|T. Arden|Okoro|Lindqvist|Penrose|J. Tamati|Moreau|Finch|Sorrel|Whitlock|Ana Rell|Castell|Dunmore|Iver Holm|Beck|Quill|Ngaire Poll|Voss|Larkin".split("|")
im = Image.new("L", (W * C * S, H * R * S), 0); d = ImageDraw.Draw(im)
def text(x0, x1, y, s, f, size, v=255, mid=False):
    while size > 8:
        ft = ImageFont.truetype(f, size * S); w = d.textlength(s, font=ft)
        if w <= (x1 - x0) * S: break
        size -= 1
    x = (x0 + x1) * S / 2 - w / 2 if mid else x0 * S; d.text((x, y * S), s, font=ft, fill=v, anchor="lm"); return w / S
for i in range(C * R):
    X, Y = W * (i // R), H * (i % R); m = Y + H / 2; k = i % 6; f = random.choice(FONTS); g = random.choice(FONTS); t = A[i % len(A)] if i < len(A) else random.choice(A); n = random.choice(N)
    if random.random() < .45: t = t.upper()
    box = lambda a, b, y0=0, y1=H, v=255: d.rectangle([(X + a) * S, (Y + y0) * S, (X + b) * S, (Y + y1) * S], fill=v)
    if i >= 88: # no words at all, only bands or a mark: at a distance most shelves have a few
        for q in random.sample([40, 70, 120, 330, 560, 610, 640], 3 if i % 2 else 2): box(q, q + random.choice([2, 5]))
        continue
    if k in (0, 3): # bands at both ends
        for q in ((26, 29), (34, 35), (645, 646), (651, 654)): box(*q)
    if k == 1: box(500, 502); 
    if k == 4: # a label with the title in reverse
        box(300, 600, 7, 57); text(X + 312, X + 588, m, t, f, 34, 0, True); text(X + 60, X + 230, m, n, g, 24); continue
    big = random.choice([30, 36, 42]); a, b = (230, 620) if k != 1 else (90, 480)
    text(X + a, X + b, m, t, f, big, 255, k in (0, 3)); text(X + (60 if k != 1 else 520), X + (205 if k != 1 else 640), m, n, g, 23)
    if k in (2, 5): d.ellipse([(X + 18) * S, (m - 9) * S, (X + 36) * S, (m + 9) * S], fill=255)
im.resize((W * C, H * R), Image.LANCZOS).save(os.path.join(HERE, "../assets/surf/spines.webp"), lossless=True)
