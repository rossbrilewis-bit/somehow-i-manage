import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('jungle', title='Temple of Ixmal', seed=79, bounds=[-56, -40, -3, 56, 42, 22], sky='farm_field_puresky', skylum=.60, sun=[214, 47], sunpower=3.4, suncolor=(1, .92, .74), sunsize=.8, fog=.0034, fogtint=[.92, 1.05, .92])
std(M); M.mat('ground', 'forest_ground_04', 4, (.85, .88, .74), var=.5); M.mat('mud', 'mud_forest', 4, (.85, .8, .7), wet=.3); M.mat('stone', 'medieval_blocks_06', 3.0, (1.0, 1.02, .9)); M.mat('ruin', 'rabdentse_ruins_wall', 3.0, (1.0, 1.02, .88)); M.mat('moss', 'mossy_stone_wall', 2.8, (.95, 1.0, .85)); M.mat('cob', 'mossy_cobblestone', 2.8, (.95, .98, .85)); M.mat('step', 'large_sandstone_blocks_01', 3.0, (.78, .80, .66)); M.mat('rock', 'mossy_rock', 4, (.9, .95, .8)); M.mat('cliff', 'mossy_rock', 18, (.7, .8, .6)); M.mat('wood', 'weathered_planks', 1.8, (.70, .60, .48)); M.mat('trim', 'medieval_blocks_06', 2.4, (1.1, 1.1, .96)); M.mat('reed', 'reed_roof_03', 2, (.75, .70, .5)); M.mat('bam', 'bamboo_wall', 1.8, (.9, .85, .65)); M.mat('water', '', 1, (.018, .055, .035), water=1); M.mat('fire', '', 1, (1, .5, .12), emit=(1, .45, .12, 22)); M.mat('far', 'leafy_grass', 9, (.38, .52, .28)); M.mat('gold', 'metal_plate', 1.6, (1.0, .66, .16), metal=.85, spec=1.4)
R = M.rng; sm = lambda t: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, t)))
flats = [(0, 18, 21, 19, 0.0), (0, -12, 12, 9, 0.0), (-37, 10, 11, 12, 1.0), (37, 12, 11, 11, 1.4), (-36, -24, 9, 8, .6), (36, -22, 10, 9, .8), (0, -34, 10, 4, .6)]
riv = lambda y: 22 + 5 * math.sin(y * .07 + .6)
def hill(x, y):
    h = .7 + .9 * math.sin(x * .08 + 2) * math.cos(y * .075) + .35 * math.sin(x * .21 - y * .17)
    for cx, cy, w, d, z in flats: k = 1 - sm((max(abs(x - cx) - w, abs(y - cy) - d) + 1) / 5); h = h * (1 - k) + z * k
    for s in (-1, 1): d = abs(x - s * riv(y * s)); h -= 2.6 * (1 - sm((d - 1.6) / 3.0)) if y < 41 else 0
    e = max(0, max(abs(x) - 56, abs(y) - 42)); return h + (e * .30 if y > -42 or abs(x) > 60 else -min(12, e * .35))
M.terrain(-58, -42, 58, 44, 1.75, hill, 'ground', dens=.8)
def farh(x, y): r = max(0, math.hypot(x, y) - 75); f = min(1, max(0, (278 - max(abs(x), abs(y))) / 70)); h = hill(x, y) + r * .06 * math.sin(x * .03 + 1) * math.cos(y * .027) + (min(r, 60) * .12 if y > -40 else 0); return h * f - 14 * (1 - f)
for a in ((-280, 44, 280, 300), (-280, -42, -58, 44), (58, -42, 280, 44), (-280, -280, 280, -42)): M.terrain(*a, 10, farh, 'far', dens=.06)
for s in (-1, 1): M.quad((s * 22 - 8, -40.6, -1.1), (s * 22 + 8, -40.6, -1.1), (s * 22 + 8, 43, -1.1), (s * 22 - 8, 43, -1.1), 'water', solid=False, dens=.4)
# ---- the great pyramid: five terraces, four stairways of which two climb all the way, a passage through the base and a crypt
px, py = 0, 20; T = [(17, 0), (14, 2.8), (11, 5.6), (8, 8.4), (5.4, 11.2)]; TOP = 13.4
for i, (r, z) in enumerate(T):
    z1 = T[i + 1][1] if i < 4 else TOP
    if i == 0: # base ring with passages on the west and east that meet in a chamber
        for a, b in (((px - r, py - r), (px + r, py - r)), ((px + r, py - r), (px + r, py + r)), ((px + r, py + r), (px - r, py + r)), ((px - r, py + r), (px - r, py - r))): M.wall(a, b, -.6, z1, .8, 'ruin', [(r - 1.3, r + 1.3, 0, 2.3)] if a[0] == b[0] else [], reveal='trim')
        M.slab(px - r + .5, py - r + .5, px + r - .5, py + r - .5, z1 - .4, z1 + .012, 'stone', [], top='cob'); [M.wall(a, b, 0, z1 - .4, .5, 'stone') for a, b in (((px - r + .8, py - 1.3), (px - 5, py - 1.3)), ((px + 5, py - 1.3), (px + r - .8, py - 1.3)), ((px - 5, py + 1.3), (px - r + .8, py + 1.3)), ((px + r - .8, py + 1.3), (px + 5, py + 1.3)), ((px - 5, py - 1.3), (px - 5, py - 6)), ((px - 5, py - 6), (px + 5, py - 6)), ((px + 5, py - 6), (px + 5, py - 1.3)), ((px + 5, py + 1.3), (px + 5, py + 7.4)), ((px + 5, py + 7.4), (px - 5, py + 7.4)), ((px - 5, py + 7.4), (px - 5, py + 1.3)))]
        M.quad((px - r, py - r, .03), (px + r, py - r, .03), (px + r, py + r, .03), (px - r, py + r, .03), 'cob'); [M.box(px + a - .4, py + b - .4, 0, px + a + .4, py + b + .4, z1 - .4, 'trim') for a in (-2.8, 2.8) for b in (-3, 3.6)]
    else:
        hole = i == 1; M.wall((px - r, py - r), (px + r, py - r), z, z1, .6, 'ruin'); M.wall((px + r, py - r), (px + r, py + r), z, z1, .6, 'ruin'); M.wall((px + r, py + r), (px - r, py + r), z, z1, .6, 'ruin'); M.wall((px - r, py + r), (px - r, py - r), z, z1, .6, 'ruin'); M.quad((px - r, py - r, z1 + .012), (px + r, py - r, z1 + .012), (px + r, py + r, z1 + .012), (px - r, py + r, z1 + .012), 'cob')
    M.box(px - r - .15, py - r - .15, z1 - .35, px + r + .15, py - r, z1 + .02, 'trim', solid=False); M.box(px - r - .15, py + r, z1 - .35, px + r + .15, py + r + .15, z1 + .02, 'trim', solid=False); M.box(px - r - .15, py - r, z1 - .35, px - r, py + r, z1 + .02, 'trim', solid=False); M.box(px + r, py - r, z1 - .35, px + r + .15, py + r, z1 + .02, 'trim', solid=False)
run = 13.4; M.stairs(px, py - 17 - 1.6, 0, TOP, 4.2, run, 0, 'step'); [M.box(px + s * 2.5 - .4, py - 18.8, 0, px + s * 2.5 + .4, py - 17, 1.5, 'trim') for s in (-1, 1)]
for s in (-1, 1): M.quad((px + s * 2.1 - .4 * (s < 0), py - 18.6, 0), (px + s * 2.1 + .4 * (s > 0), py - 18.6, 0), (px + s * 2.1 + .4 * (s > 0), py - 5.2, TOP), (px + s * 2.1 - .4 * (s < 0), py - 5.2, TOP), 'trim'); [M.prop('lion_head', px + s * 2.5, py - 17.9, 1.5, 0, 1.6, tris=700, col=None)]
M.ladder(px + 9, py + 17.3, 0, 2.8, 180, 'wood'); M.ladder(px - 6, py + 14.3, 2.8, 5.6, 180, 'wood'); M.ladder(px + 4, py + 11.3, 5.6, 8.4, 180, 'wood'); M.ladder(px - 3, py + 8.3, 8.4, 11.2, 180, 'wood'); M.ladder(px + 2, py + 5.7, 11.2, TOP, 180, 'wood'); M.ladder(px - 14.3 - 0, py - 8, 2.8, 5.6, 270, 'wood'); M.ladder(px + 14.3, py + 7, 2.8, 5.6, 90, 'wood'); M.ladder(px + 17.3, py - 9, 0, 2.8, 90, 'wood')
[M.box(px + a - .55, py + b - .55, TOP, px + a + .55, py + b + .55, TOP + 3.0, 'stone') for a in (-3.6, 3.6) for b in (-3.4, 3.4)]; M.slab(px - 4.6, py - 4.4, px + 4.6, py + 4.4, TOP + 3.0, TOP + 3.5, 'trim'); M.slab(px - 3.6, py - 3.4, px + 3.6, py + 3.4, TOP + 3.5, TOP + 4.3, 'ruin'); M.box(px - 1, py + .6, TOP, px + 1, py + 1.8, TOP + 1.0, 'trim'); M.cyl(px, py + 1.2, TOP + 1.0, TOP + 1.5, .3, 'gold', r1=.18, n=10, solid=False); M.lamp(px, py + 1.2, TOP + 2.2, (1, .7, .3), 50)
def brazier(x, y, z): M.cyl(x, y, z, z + .8, .16, 'black', n=8); M.cyl(x, y, z + .8, z + 1.1, .22, 'black', r1=.45, n=10); M.cyl(x, y, z + 1.05, z + 1.6, .3, 'fire', r1=.05, n=8, solid=False, cap=False); M.lamp(x, y, z + 1.8, (1, .55, .2), 120, .2)
for p in ((px - 3.4, py - 1, 0), (px + 3.4, py + 1, 0), (px - 3.4, py + 6, 0), (-4, -5, 0), (4, -5, 0)): brazier(*p)
M.box(px - 1.4, py - 4.6, 0, px + 1.4, py - 3.4, 1.0, 'trim'); None
# ---- ceremonial court with standing stones and colonnades
M.quad((-11, -20, .04), (11, -20, .04), (11, 1, .04), (-11, 1, .04), 'cob', solid=False)
for y in (-18.4, -14, -9.6, -5.2): 
    for s in (-1, 1): h = (3.8, 3.8, 1.7, 3.8)[int((y + 18.4) / 4.4) % 4] if s > 0 else (3.8, 2.1, 3.8, 3.8)[int((y + 18.4) / 4.4) % 4]; M.box(s * 9.6 - .55, y - .55, 0, s * 9.6 + .55, y + .55, h, 'stone', top='moss'); M.box(s * 9.6 - .75, y - .75, 0, s * 9.6 + .75, y + .75, .35, 'trim', solid=False)
M.slab(9.0, -19, 10.2, -13.4, 3.8, 4.3, 'trim'); M.slab(-10.2, -10.2, -9.0, -4.6, 3.8, 4.3, 'trim'); M.box(-2.2, -13.4, 0, 2.2, -10.6, .55, 'step'); M.box(-1.1, -12.7, .55, 1.1, -11.3, 1.5, 'trim'); M.prop('gothic_statue', 0, -12, 1.5, 0, 1.5, tris=1600, tex=1024, col=None)
# ---- ruined halls west and east, each with an upper gallery
def hall(x0, y0, x1, y1, z, d1, d2):
    M.quad((x0, y0, z + .04), (x1, y0, z + .04), (x1, y1, z + .04), (x0, y1, z + .04), 'cob', solid=True); W = x1 - x0; L = y1 - y0
    for a, b, h, ho in (((x0, y0), (x1, y0), 6.2, [(W / 2 - 1.2, W / 2 + 1.2, z, z + 2.7), (2, 3, z + 4.5, z + 5.8)]), ((x1, y0), (x1, y1), 6.8, [(L / 2 - 1, L / 2 + 1, z, z + 2.7), (3, 4.2, z + 1, z + 2.4), (3, 4.2, z + 4.4, z + 5.8), (L - 4.2, L - 3, z + 4.4, z + 5.8)]), ((x1, y1), (x0, y1), 5.4, [(W / 2 - 1, W / 2 + 1, z, z + 2.7)]), ((x0, y1), (x0, y0), 6.8, [(L / 2 - 1, L / 2 + 1, z, z + 2.7), (3, 4.2, z + 4.4, z + 5.8), (L - 4.2, L - 3, z + 1, z + 2.4)])): M.wall(a, b, z - .8, z + h, .7, 'ruin', ho, inner='moss', reveal='trim', cap='moss')
    M.slab(x0 + .7, y0 + .7, x0 + 5.2, y1 - .7, z + 3.3, z + 3.6, 'stone', [(x0 + 1.2, y0 + 2, x0 + 2.8, y0 + 7.6)], top='cob'); M.slab(x0 + 5.2, y1 - 4.4, x1 - .7, y1 - .7, z + 3.3, z + 3.6, 'stone', top='cob'); M.stairs(x0 + 2, y0 + 2, z + .04, z + 3.6, 1.5, 5.6, 0, 'step'); [M.box(x - .4, y - .4, z, x + .4, y + .4, z + 3.3, 'trim') for x, y in ((x0 + 4.8, y0 + 4), (x0 + 4.8, y1 - 4), (x1 - 4, y1 - 4))]; brazier(x1 - 2, y0 + 2, z); M.ladder(x1 - 3, y1 - 4.75, z, z + 3.6, 0, 'wood')
hall(-45, 1, -30, 19, 1.0, 0, 0); hall(30, 4, 45, 21, 1.4, 0, 0)
# ---- rope bridges over the streams and a tree platform camp
def rope(x0, y0, z0, x1, y1, z1, w=1.5):
    n = 10; L = math.hypot(x1 - x0, y1 - y0); M.push(x0, y0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))); z = lambda t: z0 + (z1 - z0) * t - .9 * math.sin(math.pi * t) * min(1, L / 12)
    for i in range(n): a, b = i / n, (i + 1) / n; M.quad((a * L, -w / 2, z(a)), (b * L, -w / 2, z(b)), (b * L, w / 2, z(b)), (a * L, w / 2, z(a)), 'wood'); M.quad((a * L, w / 2, z(a) - .08), (b * L, w / 2, z(b) - .08), (b * L, -w / 2, z(b) - .08), (a * L, -w / 2, z(a) - .08), 'wood', solid=False); [M.beam((a * L, s * w / 2, z(a) + 1), (b * L, s * w / 2, z(b) + 1), .05, .05, 'black') or M.beam((a * L, s * w / 2, z(a)), (a * L, s * w / 2, z(a) + 1), .04, .04, 'black') or M.col.append(np.array([[M.P((a * L, s * w / 2, z(a))), M.P((b * L, s * w / 2, z(b)))], [M.P((a * L, s * w / 2, z(a) + 1)), M.P((b * L, s * w / 2, z(b) + 1))]])) for s in (-1, 1)]
    M.pop()
rope(-30, 13, 4.6, -17, 13, 2.8) if False else rope(-29.6, 16.6, 4.6, -16.6, 16.6, 2.8); rope(16.6, 17.4, 2.8, 30.4, 17.4, 5.0)
def bar(x, y, z, w, d, h): M.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, 'moss', top='rock')
for s, y in ((-1, -14), (1, -10)): x = s * riv(y * s); M.box(x - 5.4, y - 1.6, .35, x + 5.4, y + 1.6, .75, 'stone', top='cob'); [M.box(x - 5.4, y + k * 1.6 - .2, .75, x + 5.4, y + k * 1.6 + .2, 1.45, 'moss') for k in (-1, 1)]; [M.box(x + q * 2.2 - .5, y - 1.5, -2.6, x + q * 2.2 + .5, y + 1.5, .35, 'stone') for q in (-1, 1)]
def camp(x, y, z, h):
    [M.cyl(x + a * 2.7, y + b * 2.7, z - 1, z + h + 3, .16, 'wood', n=7) for a in (-1, 1) for b in (-1, 1)]; M.slab(x - 3.2, y - 3.2, x + 3.2, y + 3.2, z + h - .15, z + h, 'wood'); T0 = z + h; M.rail([(x - 3.2, y - 3.2), (x + 3.2, y - 3.2), (x + 3.2, y + 3.2), (x - 3.2, y + 3.2), (x - 3.2, y + .8)], T0, 'wood'); M.rail([(x - 3.2, y - .8), (x - 3.2, y - 3.2)], T0, 'wood'); M.wall((x - 3.0, y + 3.0), (x + 3.0, y + 3.0), T0, T0 + 1.1, .08, 'bam') if False else None; hip(M, x - 3.2, y - 3.2, x + 3.2, y + 3.2, T0 + 3, 1.8, 'reed', .5); M.ladder(x - 3.5, y, z, T0, 270, 'wood')
camp(-38, -24, .6, 4.6); camp(38, -22, .8, 5.2)
for x, y in ((-31, -29), (31, -28)): z = .7; M.box(x - 2.4, y - 1.8, z - .3, x + 2.4, y + 1.8, z + 2.3, 'bam'); hip(M, x - 2.4, y - 1.8, x + 2.4, y + 1.8, z + 2.3, 1.7, 'reed', .6)
for x, y, w, d, h in ((-14, -30, 5, .9, 1.5), (13, -29, .9, 5, 1.7), (-16, -4, .9, 6, 2.2), (15.6, -3, .9, 6, 2.0), (-50, -8, 4, .9, 1.6), (50, -6, .9, 5, 1.6), (-26, 32, 5, .9, 2.0), (27, 33, 5, .9, 2.0), (0, -25, 7, .9, 1.1), (-48, 30, .9, 5, 1.8), (49, 30, .9, 5, 1.8)): bar(x, y, hill(x, y) - .7, w, d, h + .7)
for x, y, s in ((-26, -7, 1.9), (27, 0, 2.0), (-10, -36, 2.0), (12, -37, 1.8), (-52, 20, 2.3), (53, 14, 2.3), (-50, -34, 2.4), (50, -36, 2.4), (-23, 37, 2.2), (22, 38, 2.0), (44, -10, 1.6), (-44, -13, 1.7)): M.prop('namaqualand_boulder_03', x, y, hill(x, y) - .3 * s, R.uniform(0, 360), s, tris=650, tex=1024, col='mesh', tint=(.52, .68, .5))
for x, y, r in ((-13, -24, 0), (14, -20, 40), (-34, -30, 0), (33, -16, 90), (-32, 23, 10), (34, 25, 0)): z = hill(x, y); M.prop('wooden_military_crate', x, y, z, r, 1.25, tris=700); M.prop('wooden_barrels_01', x + 1.8, y + .4, hill(x + 1.8, y), r, 1.05, tris=600)
# ---- planting
keep = lambda x, y, m: any(abs(x - cx) < w + m and abs(y - cy) < d + m for cx, cy, w, d, z in flats) or any(abs(x - s * riv(y * s)) < 3.4 for s in (-1, 1)); n = 0
def trunk(x, y, z, r): q = [M.P(p) for p in ((x - r, y - r, z), (x + r, y - r, z), (x + r, y + r, z), (x - r, y + r, z))]; [M.col.append(np.array([[q[k], q[(k + 1) % 4]], [q[k] + V(0, 0, 4), q[(k + 1) % 4] + V(0, 0, 4)]])) for k in range(4)]
for i in range(300):
    x, y = R.uniform(-54, 54), R.uniform(-39, 41)
    if keep(x, y, 1.5): continue
    n += 1; k = ('giant', 'palm', 'jung', 'jung', 'palm')[n % 5]; z = hill(x, y); M.prop(f"g_{k}:{R.uniform(17, 23) if k == 'giant' else R.uniform(7, 12):.0f}:{n % 4}", x, y, z, R.uniform(0, 360), col=None); trunk(x, y, z, .55 if k == 'giant' else .2)
    if n > 34: break
for i in range(150):
    x, y = R.uniform(-55, 55), R.uniform(-40, 41)
    if keep(x, y, .2): continue
    k = ('fern', 'broad', 'jbush', 'fern')[i % 4]; M.prop(f"g_{k}:{R.uniform(.7, 1.5):.1f}:{i % 4}", x, y, hill(x, y) - .05, R.uniform(0, 360), col=None)
for i, (x, y, z, r) in enumerate(((-8, 2.98, 2.7, 0), (9, 2.98, 2.7, 0), (-12, 5.98, 5.5, 0), (7, 8.98, 8.3, 0), (-5, 11.98, 11.1, 0), (-17.05, 30, 2.7, 270), (17.05, 12, 2.7, 90), (14.05, 26, 5.5, 90), (-40, .95, 6.5, 0), (40, 3.95, 7.6, 0), (45.05, 9, 7.8, 90), (-45.05, 12, 7.6, 270))): M.prop(f'g_vine:{R.uniform(2.2, 3.2):.1f}:{i % 5}', x, y, z, r, col=None)
for i, (x, y, r) in enumerate(((-13, 2.95, 0), (13, 2.95, 0), (17.05, 30, 90), (-17.05, 8, 270), (-30, .95, 0))): M.prop(f'g_ivy:2.6:{i}', x, y, 0 if abs(x) < 20 else 1, r, col=None)
for i in range(260):
    a = R.uniform(0, 6.283); r = R.uniform(64, 170); x, y = r * math.cos(a), r * math.sin(a)
    if abs(x) < 60 and -46 < y < 46 or (abs(x) < 34 and y < 0): continue
    k = ('jung', 'giant', 'palm', 'jung')[i % 4]; M.prop(f"g_{k}:{R.uniform(18, 26) if k == 'giant' else R.uniform(9, 15):.0f}:{i % 4}", x, y, farh(x, y) - .3, 0, col=None)
e = [(-56, -40.5), (56, -40.5), (56, 42.5), (-56, 42.5)]; [M.col.append(np.array([[M.P((*e[i], -6)), M.P((*e[(i + 1) % 4], -6))], [M.P((*e[i], 16)), M.P((*e[(i + 1) % 4], 16))]])) for i in range(4)]
M.terrain(-1000, 250, 1000, 800, 50, lambda x, y: -40 + min(1, max(0, (y - 270) / 170)) * (100 + 45 * math.sin(x * .007 + 1) + 20 * math.sin(x * .019) + 9 * math.sin(x * .045) + (y - 440) * .1), 'cliff', dens=.02, solid=False)
# career: an overgrown lookout tower to the south
# the career sniper's seat: an older stepped tower lost in the trees, which the arena sees across the valley
for k, (w, z0, z1) in enumerate(((19, -20, 7), (15.5, 7, 14.5), (12, 14.5, 22), (9, 22, 28.4))): M.box(-w, -152 - 2 * w - (k * .0), z0, w, -152 - k * .5 + (6 - 2 * k if k < 3 else 0), z1, 'ruin' if k % 2 else 'moss', top='cob', dens=.2); M.box(-w - .3, -152.3 - 2 * w, z1 - .7, w + .3, -151.7 - k * .5 + (6 - 2 * k if k < 3 else 0), z1 + .05, 'stone', top='cob', dens=.2)
M.box(-7, -166, 28, 7, -152, 31, 'ruin', top='cob', dens=.3); [M.prop(f'g_vine:{4 + i % 3}:{i}', (i - 4) * 3.6, -151.7 + (6 - 2 * (i % 3)), (6.4, 13.9, 21.4)[i % 3], 180, col=None) for i in range(9)]; [M.prop(f'g_jung:{8 + i % 4}:{i % 4}', math.cos(i * .7) * (24 + i % 3 * 5), -172 + math.sin(i * .7) * (24 + i % 3 * 5), farh(math.cos(i * .7) * 24, -172 + math.sin(i * .7) * 24), i * 50, col=None) for i in range(9)]; M.wall((7, -152.6), (-7, -152.6), 31, 31.8, .6, 'moss'); M.mark('perch', (0, -154, 31)); [M.prop(f'g_vine:3:{i}', x, -151.9, 30.6, 180, col=None) for i, x in enumerate((-5, 5))]
for i in range(8): M.spawn('a', -52 + (i % 2) * 2.4, -30 + (i // 2) * 2.4, hill(-52 + (i % 2) * 2.4, -30 + (i // 2) * 2.4) + .1, -90); M.spawn('b', 52 - (i % 2) * 2.4, 36 - (i // 2) * 2.4, hill(52 - (i % 2) * 2.4, 36 - (i // 2) * 2.4) + .1, 90)
if __name__ == '__main__': bake(M, quick='-q' in sys.argv)
