"""draws the neon sign atlas used on the night map"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, sys
W = 1024; img = Image.new('RGB', (W, W), (4, 4, 6)); F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
S = [('HOTEL ORION', (255, 60, 90)), ('NOODLE BAR', (255, 170, 40)), ('24H', (60, 255, 160)), ('CINEMA', (90, 170, 255)), ('KARAOKE', (255, 70, 220)), ('PHARMACY', (50, 255, 90)), ('LUCKY 8', (255, 210, 60)), ('MERIDIAN', (120, 220, 255))]
for i, (t, c) in enumerate(S):
    y = i * 128; L = Image.new('RGB', (W, 128)); d = ImageDraw.Draw(L); z = 92
    while d.textlength(t, ImageFont.truetype(F, z)) > W - 90: z -= 2
    f = ImageFont.truetype(F, z); w = d.textlength(t, f); d.text(((W - w) / 2, 60 - z * .6), t, c, f); d.rounded_rectangle((8, 8, W - 9, 119), 20, outline=c, width=5); G = L.filter(ImageFilter.GaussianBlur(9)); import PIL.ImageChops as C; L = C.add(L, G); img.paste(L, (0, y))
o = sys.argv[1]; os.makedirs(o, exist_ok=True); img.save(o + '/c.png'); print('signs ok')
