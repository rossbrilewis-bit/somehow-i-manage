import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('alpine', title='Station Kessel', seed=29, bounds=[-60, -42, -3, 60, 42, 18], sky='snow_field_puresky', skylum=.95, sun=[214, 33], sunpower=3.3, suncolor=(1, .88, .74), sunsize=.8, fog=.0022, fogtint=[1.06, 1.12, 1.25], propsnow=.9, weather='snow')
std(M); sn = dict(snow=.92); M.mat('snow', 'snow_02', 5, (.95, .98, 1.05), snow=.25, var=.4); M.mat('path', 'snow_field_aerial', 7, (.95, .97, 1.0), snow=.0); M.mat('rock', 'rock_face_03', 6, (.62, .64, .7), **sn); M.mat('cliff', 'rock_face', 26, (.62, .66, .74), **sn); M.mat('logs', 'wood_plank_wall', 2.4, (.95, .78, .62)); M.mat('dark', 'dark_planks', 2.4, (.85, .75, .66)); M.mat('plk', 'weathered_planks', 2.0, (.95, .85, .75), **sn); M.mat('in', 'brown_planks_05', 2.2, (.75, .55, .38)); M.mat('roof', 'roof_slates_02', 2.6, (.6, .6, .66), snow=1.0); M.mat('conc', 'concrete_wall_006', 3.2, (1.15, 1.2, 1.28), snow=.7); M.mat('cin', 'concrete_wall_008', 3.2, (.8, .85, .85)); M.mat('floor', 'concrete_floor_worn_001', 3, (1, 1, 1)); M.mat('ice', '', 1, (.30, .42, .50), rough=.16, spec=1.6); M.mat('grate', 'metal_grate_rusty', 1.0, (.55, .57, .6), metal=.4, snow=.5); M.mat('red', 'container_grey', 5, (.62, .07, .05), snow=.5); M.mat('dish', 'container_grey', 5, (1.05, 1.05, 1.05)); M.mat('stone', 'stone_wall_04', 2.2, (.8, .8, .84), snow=.4); M.mat('trim', 'weathered_planks', 1.6, (.62, .5, .42), snow=.4); M.mat('yel', 'container_grey', 9, (.86, .50, .03), snow=.3)
R = M.rng; sm = lambda t: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, t)))
flats = [(-34, 14, 13, 12, 2.4), (-30, -22, 11, 10, 0.0), (26, 22, 17, 12, 1.2), (34, -20, 13, 11, 3.4), (0, 0, 13, 9, -1.4), (-54, -4, 5, 12, .8), (55, 6, 5, 12, 1.8), (2, 30, 8, 7, 3.8), (4, -33, 9, 7, 1.0)]
def hill(x, y):
    h = 1.2 + 1.1 * math.sin(x * .07 + 1) * math.cos(y * .09) + .5 * math.sin(x * .19 + y * .13); 
    for cx, cy, w, d, z in flats: k = 1 - sm((max(abs(x - cx) - w, abs(y - cy) - d) + 1) / 7); h = h * (1 - k) + z * k
    e = max(abs(x) - 60, abs(y) - 42); return h + (max(0, e) * .42 if y > -44 or abs(x) > 60 else 0) - (0 if y > -42 else min(1, (-42 - y) / 40) * 16)
M.terrain(-62, -42, 62, 44, 1.9, hill, 'snow', dens=.8)
def far(x, y): r = math.hypot(x, y * 1.15); return hill(x, y) + (max(0, r - 95) * .10 * (1 + .5 * math.sin(math.atan2(y, x) * 5)) * (1 if y > -30 else .12) + 5 * math.sin(x * .05) * math.sin(y * .043) * min(1, max(0, r - 70) / 40))
for a in ((-260, 44, 260, 260), (-260, -42, -62, 44), (62, -42, 260, 44), (-260, -260, 260, -42)): M.terrain(*a, 10, far, 'snow', dens=.07)
def peak(cx, cy, w, h, sd):
    f = lambda x, y: -30 + h * max(0, 1 - math.hypot(x - cx, (y - cy) * 1.2) / w) ** 1.25 * (1 + .28 * math.sin(math.atan2(y - cy, x - cx) * 7 + sd) + .16 * math.sin(math.atan2(y - cy, x - cx) * 17 + sd * 3)) + 9 * math.sin(x * .04 + sd) * math.sin(y * .05); M.terrain(cx - w, cy - w, cx + w, cy + w, w / 13, f, 'cliff', dens=.03, solid=False)
for i, p in enumerate(((-330, 420, 300, 250), (40, 520, 330, 330), (380, 400, 300, 240), (-480, 60, 260, 200), (500, 80, 280, 220), (-300, -430, 260, 170), (320, -470, 280, 200))): peak(*p, i * 1.7)
# ---- frozen pond and footbridge across the middle
M.quad((-13, -8, -1.28), (13, -8, -1.28), (13, 8, -1.28), (-13, 8, -1.28), 'ice', dens=.6); M.box(-1.1, -12.5, 1.35, 1.1, 12.5, 1.5, 'plk'); [M.box(s - .1, y - .1, -1.4, s + .1, y + .1, 1.4, 'trim') for s in (-1, 1) for y in (-9, -3, 3, 9)]; M.rail([(-1.05, -12.5), (-1.05, 12.5)], 1.5, 'trim'); M.rail([(1.05, 12.5), (1.05, -12.5)], 1.5, 'trim')
def onland(x, y): return hill(x, y)
# ---- chalets
def chalet(x0, y0, x1, y1, z, doors, st, bal=None):
    M.box(x0 - .1, y0 - .1, z - 1.6, x1 + .1, y1 + .1, z + .02, 'stone', skip='b'); H = house(M, x0, y0, x1, y1, 2, 3.0, 'logs', 'in', 'trim', 'in', doors, 3, ww=1.1, wh=1.25, stair=st, frame='trim', roof='gable', top='roof', shutter='dark', glass=.6, z0=z, over=3.4)
    if bal: a, b, c, d = bal; M.box(a, b, z + 2.8, c, d, z + 3.0, 'plk')
    M.lamp((x0 + x1) / 2, (y0 + y1) / 2, z + 2.5, (1, .68, .36), 120); M.lamp((x0 + x1) / 2, (y0 + y1) / 2, z + 5.6, (1, .68, .36), 120)
chalet(-43, 8, -28, 20, 2.4, {('s', 0): [(6.6, 8.2)], ('e', 0): [(5, 6.4)], ('s', 1): [(3, 4.4), (11, 12.4)], ('w', 0): [(3, 4.4)]}, 'ne', (-43, 5.6, -28, 8)); M.rail([(-43, 8), (-43, 5.7), (-29.4, 5.7)], 5.4, 'trim'); M.rail([(-28, 5.7), (-28, 8)], 5.4, 'trim', solid=False); [M.box(x - .12, 5.7, .5, x + .12, 5.94, 5.2, 'trim') for x in (-42.8, -35.5, -28.2)]; M.ladder(-28.7, 5.3, 2.2, 5.4, 0, 'trim')
chalet(-38, -30, -23, -16, 0, {('n', 0): [(5, 6.4)], ('e', 0): [(8.6, 10.2)], ('e', 1): [(4, 5.4)], ('s', 0): [(9, 10.4)]}, 'sw', (-23, -27, -20.4, -18)); M.rail([(-23, -27), (-20.5, -27), (-20.5, -19.6)], 3.0, 'trim'); [M.box(-20.8, y - .12, -.4, -20.56, y + .12, 2.8, 'trim') for y in (-26.8, -22, -18.2)]; M.ladder(-20.1, -18.8, 0, 3.0, 90, 'trim')
# ---- cable car station (north-east): concrete hall with platform and winding tower
house(M, 13, 14, 40, 31, 2, 4.0, 'conc', 'cin', 'trim', 'floor', {('s', 0): [(4, 7), (18, 20)], ('w', 0): [(6, 8.4)], ('e', 1): [(4, 10)], ('n', 0): [(12, 14)], ('w', 1): [(3, 4.6)]}, 4, ww=1.8, wh=1.8, sill=1.2, frame='black', stair='sw', top='plk', glass=.6, z0=1.2); M.box(40, 18, 5.0, 47, 27, 5.2, 'grate'); M.rail([(40, 18), (47, 18), (47, 20.6)], 5.2, 'yel'); M.rail([(47, 24.4), (47, 27), (40, 27)], 5.2, 'yel'); [M.box(x - .25, y - .25, -1, x + .25, y + .25, 5, 'conc') for x in (46.4,) for y in (18.6, 26.4)]; [M.lamp(x, 22, z, (1, .84, .6), 260, .3) for x in (20, 33) for z in (4.6, 8.6)]
M.box(43, 21, 5.8, 47.4, 24, 8.4, 'red', top='red'); M.tube([(20, 22.5, 12.4), (300, 40, 96)], .05, 'black'); M.box(18, 20.5, 9.2, 22, 24.5, 13.2, 'conc', top='plk'); M.ladder(20, 20.2, 9.2, 13.2, 0, 'yel'); M.ladder(12.7, 28, 1.2, 9.2, 270 - 180, 'yel') if False else M.ladder(36, 31.3, 1.2, 9.2, 180, 'yel', cage=True); M.box(9.4, 17, 5.0, 13, 21.6, 5.2, 'plk'); M.rail([(13, 17), (9.4, 17), (9.4, 19.4)], 5.2, 'trim'); M.stairs(11, 27.6, 1.2, 5.2, 2.2, 6.0, 180, 'plk', 'trim', 'trim'); [M.box(9.4, y, -.5, 9.7, y + .3, 5, 'trim') for y in (17, 21.3)]
# ---- bunker and radar dome (south-east)
bx, by, bz = 34, -20, 3.4; house(M, bx - 11, by - 8, bx + 9, by + 8, 1, 3.4, 'conc', 'cin', 'conc', 'floor', {('n', 0): [(4, 6), (14, 15.6)], ('w', 0): [(6, 8)], ('s', 0): [(9, 10.6)]}, 4, ww=2.0, wh=.7, sill=1.5, frame='black', th=.7, stair='se', top='conc', glass=0, z0=bz); M.lamp(bx - 4, by, bz + 2.8, (1, .86, .62), 160); M.lamp(bx + 5, by, bz + 2.8, (1, .86, .62), 160)
for i in range(5): a0, a1 = i * 18, (i + 1) * 18; r0, r1, z0, z1 = 4.2 * math.cos(math.radians(a0)), 4.2 * math.cos(math.radians(a1)), 4.2 * math.sin(math.radians(a0)), 4.2 * math.sin(math.radians(a1)); M.cyl(bx - 4.6, by - 1, bz + 4.4 + z0, bz + 4.4 + z1, r0, 'dish', r1=max(.02, r1), n=22, cap=False)
M.cyl(bx - 4.6, by - 1, bz + 3.4, bz + 4.4, 4.2, 'conc', n=22, cap=False); sandbags(M, bx + 5, by + 6.6, bz + 3.4, 0, 5, 3); sandbags(M, bx - 9.4, by + 3, bz + 3.4, 90, 4, 3); M.ladder(bx + 9.3, by + 4, bz, bz + 3.4, 90, 'yel'); M.tube([(bx + 6, by - 5, bz + 3.4), (bx + 6, by - 5, bz + 15)], .07, 'red')
# ---- watchtowers
def tower(x, y, h, rot):
    z = hill(x, y); M.push(x, y, 0, rot)
    for sx in (-1.5, 1.5):
        for sy in (-1.5, 1.5): M.beam((sx * 1.35, sy * 1.35, z - .6), (sx, sy, z + h), .22, .22, 'trim', solid=True)
    for k in range(3):
        for s in (-1, 1): e = z + h * k / 3 + .3; M.beam((-1.9, s * 1.8, e), (1.8, s * 1.7, e + h / 3 - .2), .1, .12, 'trim'); M.beam((s * 1.8, -1.9, e), (s * 1.7, 1.8, e + h / 3 - .2), .1, .12, 'trim')
    M.slab(-2.2, -2.2, 2.2, 2.2, z + h, z + h + .15, 'plk'); T = z + h + .15; M.wall((2.2, -2.2), (2.2, 2.2), T, T + 1, .08, 'dark'); M.wall((2.2, 2.2), (-2.2, 2.2), T, T + 1, .08, 'dark'); M.wall((-2.2, 2.2), (-2.2, -2.2), T, T + 1, .08, 'dark'); M.wall((.6, -2.2), (2.2, -2.2), T, T + 1, .08, 'dark'); M.wall((-2.2, -2.2), (-.6, -2.2), T, T + 1, .08, 'dark'); [M.box(sx - .08, sy - .08, T, sx + .08, sy + .08, T + 2.4, 'trim') for sx in (-2.1, 2.1) for sy in (-2.1, 2.1)]; hip(M, -2.2, -2.2, 2.2, 2.2, T + 2.4, 1.3, 'roof', .5); a = math.radians(rot); zf = hill(x + 2.8 * math.sin(a), y - 2.8 * math.cos(a)); M.ladder(0, -2.5, zf, T, 0, 'trim'); M.pop()
tower(-13, 21, 6.5, 180); tower(14, -20, 6.5, 180); tower(-50, -16, 6, 270); tower(52, 24, 6, 90)
# ---- generator shed, stone walls, rocks and trenches
block(M, -4, 27, 8, 34, 1, 3.0, 'dark', 'trim', 'roof', 'gable', 2.2, z0=3.8, sides='se', shutter=None); block(M, 0, -37, 10, -31, 1, 2.8, 'logs', 'trim', 'roof', 'gable', 2.0, z0=1.0, sides='nw'); M.ladder(-4.3, 30, 3.8, 6.8, 270 - 180, 'trim') if False else None
def swall(pts):
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.dist(a, b) / 3))
        for i in range(n): p = [a[k] + (b[k] - a[k]) * i / n for k in (0, 1)]; q = [a[k] + (b[k] - a[k]) * (i + 1) / n for k in (0, 1)]; z = min(hill(*p), hill(*q)); M.wall(p, q, z - .5, max(hill(*p), hill(*q)) + 1.05, .45, 'stone', cap='snow')
swall([(-24, 3), (-18, -4), (-18, -11)]); swall([(17, 8), (18, 0), (25, -5)]); swall([(-8, -19), (4, -22)]); swall([(-50, 26), (-40, 29)]); swall([(44, -4), (50, -2)]); swall([(-9, 13), (-3, 16)])
for x, y, s, r in ((-15, 10, 1.9, 0), (15, 10.5, 2.2, 70), (-46, 0, 2.0, 30), (47, 12, 2.0, 100), (-12, -30, 2.3, 160), (18, -34, 2.0, 200), (22, 4, 1.5, 20), (-24, -8, 1.6, 50), (-56, 20, 2.4, 10), (54, -30, 2.4, 60), (9, 21.5, 1.4, 90), (-20, 33, 2.2, 140)): M.prop('namaqualand_boulder_03' if s > 1.7 else 'boulder_01', x, y, hill(x, y) - .35 * s, r, s, tris=700, tex=1024, col='mesh', tint=(.55, .68, .95))
for x, y, r in ((-20, 6, 20), (20, 11, 0), (24, -9, 0), (-40, -13.5, 5), (-3, -26, 40), (48, -12, 90), (-54, 8, 90), (10, 11.6, 30)): z = hill(x, y); M.prop('wooden_military_crate', x, y, z, r, 1.3, tris=700); M.prop('old_military_crate', x + .2, y + 1.1, hill(x + .2, y + 1.1), r + 12, 1.15, tris=600)
for x, y in ((12, 13), (-26, -13), (43, -8), (-46, 24), (8, -28)):
    for i in range(3): X, Y = x + i * .66, y + R.uniform(-.2, .2); M.prop('barrel_03', X, Y, hill(X, Y), R.uniform(0, 360), 1, tris=420)
for i in range(8): M.prop('dead_tree_trunk_02' if i % 2 else 'tree_stump_01', *(lambda x, y: (x, y, hill(x, y) - .1))(R.uniform(-55, 55), R.uniform(-38, 38)), R.uniform(0, 360), 1.0, tris=600, col='box') if False else None
M.prop('covered_car', -48, -30, hill(-48, -30), 30, 1.2, tris=1500, tex=1024); M.prop('covered_car', 48, 33, hill(48, 33), 200, 1.2, tris=1500, tex=1024); M.prop('portable_generator', 9.4, 32, 3.8, 0, 1.5, tris=900)
# ---- forest
bad = [(a - w - 2.6, b - d - 2.6, a + w + 2.6, b + d + 2.6) for a, b, w, d, z in flats]; T = 0
for i in range(420):
    x, y = R.uniform(-58, 58), R.uniform(-40, 40)
    if any(a < x < c and b < y < d for a, b, c, d in bad) or math.hypot(x, y) < 17 or any(math.hypot(x - a, y - b) < 5 for a, b in ((-13, 21), (14, -20), (-50, -16), (52, 24))): continue
    T += 1; M.prop(f'g_fir:{R.uniform(7, 13):.0f}:{i % 5}', x, y, hill(x, y), 0, 1, col=None, tint=(.95, 1.0, 1.0)); z = hill(x, y); M.push(x, y); q = [M.P(p) for p in ((-.2, -.2, z), (.2, -.2, z), (.2, .2, z), (-.2, .2, z))]; u = np.array([0, 0, 3.0]); [M.col.append(np.array([[q[k], q[(k + 1) % 4]], [q[k] + u, q[(k + 1) % 4] + u]])) for k in range(4)]; M.pop()
    if T > 46: break
for i in range(330):
    x, y = R.uniform(-170, 170), R.uniform(-150, 170)
    if abs(x) < 64 and -46 < y < 46 or (abs(x) < 70 and y < -30): continue
    M.prop(f'g_fir:{R.uniform(9, 16):.0f}:{i % 5}', x, y, far(x, y) - .2, 0, 1, col=None, tint=(.95, 1.0, 1.0))
# playable edge: drifts too steep to climb, and a rock lip to the south
for x in range(-60, 60, 8): M.prop('namaqualand_boulder_03', x + R.uniform(-1, 1), -43, hill(x, -43) - .9, R.uniform(0, 360), R.uniform(2.2, 2.9), tris=420, tex=1024, col='mesh', tint=(.55, .68, .95))
e = [(-60, -42.5), (60, -42.5), (60, 42.5), (-60, 42.5)]; [M.col.append(np.array([[M.P((*e[i], -6)), M.P((*e[(i + 1) % 4], -6))], [M.P((*e[i], 16)), M.P((*e[(i + 1) % 4], 16))]])) for i in range(4)]
# career: a ledge on the ridge across the valley
M.box(-14, -172, -40, 14, -153, 38, 'rock', top='snow', dens=.15); M.terrain(-60, -172, 60, -146, 5, lambda x, y: 38 - max(0, abs(x) - 10) * 1.1 - max(0, (y + 156)) * 3.2 if abs(x) > 10 or y > -155 else 38, 'rock', dens=.2); [M.prop('namaqualand_boulder_03', x, -153.8, 37.2, x * 40, 1.6, tris=600, tex=1024, col='mesh', tint=(.55, .68, .95)) for x in (-7, -3.6, 3.8, 7.5)]; M.mark('perch', (0, -154.6, 38)); [M.prop(f'g_fir:9:{i}', x, -162 + i, 37.6, 0, col=None) for i, x in enumerate((-9, 8, 11))]
for i in range(8): M.spawn('a', -55 + (i % 2) * 2.4, -8 + (i // 2) * 2.6, 1.2, -90); M.spawn('b', 56 - (i % 2) * 2.4, 12 - (i // 2) * 2.6, 2.2, 90)
if __name__ == '__main__': bake(M, quick='-q' in sys.argv)
