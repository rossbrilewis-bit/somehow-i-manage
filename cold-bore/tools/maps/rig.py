import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('rig', title='Halcyon Deep', seed=67, bounds=[-54, -38, -7, 54, 38, 24], sky='evening_road_01_puresky', skylum=.42, sun=[242, 11], sunpower=2.9, suncolor=(1, .60, .32), sunsize=1.6, fog=.0019, fogtint=[1.05, .95, .95], kill=-15)
std(M); containers(M); M.mat('deck', 'metal_plate_02', 2.4, (.80, .84, .80), metal=.2, wet=.3); M.mat('mesh', 'rusty_metal_grid', 1.4, (.6, .62, .62), metal=.3); M.mat('grate', 'metal_grate_rusty', 1.0, (.6, .62, .64), metal=.4); M.mat('yel', 'container_grey', 7, (.88, .47, .03), metal=.1, bump=.3); M.mat('leg', 'container_grey', 9, (.85, .30, .04), bump=.3); M.mat('white', 'box_profile_metal_sheet', 2.4, (1.15, 1.15, 1.12)); M.mat('green', 'green_metal_rust', 2.6, (.9, .95, .9), metal=.2); M.mat('blue', 'blue_metal_plate', 2.6, (.9, .95, 1.1), metal=.2); M.mat('rustp', 'rusty_painted_metal', 2.4, (.95, .85, .8), metal=.2); M.mat('in', 'worn_plaster_wall', 3, (1, 1, .96)); M.mat('floor', 'concrete_floor_worn_001', 3, (.85, .9, .92)); M.mat('trim', 'metal_plate', 1.6, (.5, .52, .55), metal=.4); M.mat('hpad', 'asphalt_02', 4, (.42, .60, .46)); M.mat('line', '', 1, (.85, .82, .70), rough=.8); M.mat('water', '', 1, (.012, .035, .045), water=1); M.mat('flame', '', 1, (1, .45, .10), emit=(1, .42, .1, 30)); M.mat('redl', '', 1, (1, .05, .03), emit=(1, .05, .03, 10)); M.mat('silver', 'metal_plate', 2.4, (1.1, 1.1, 1.12), metal=.5, spec=1.3)
R = M.rng; SEA = -20.0
def plate(x0, y0, x1, y1, z, holes=(), top='deck'): M.slab(x0, y0, x1, y1, z - .35, z, 'trim', holes, top=top)
def ring(pts, z, m='yel'): [M.rail([a, b], z, m) for a, b in zip(pts, pts[1:])]
def stair(x, y, z0, z1, w, run, rot): M.stairs(x, y, z0, z1, w, run, rot, 'grate', 'yel', 'yel')
# ---- hull: legs, bracing and lower deck
for x in (-42, -14, 14, 42):
    for y in (-26, 26): M.cyl(x, y, SEA - 3, -.4, 2.1, 'leg', n=18, dens=.35); M.cyl(x, y, SEA - .5, SEA + 1.6, 2.35, 'rust', n=18, dens=.3, solid=False)
for y in (-26, 26): [M.tube([(a, y, z0), (a + 28, y, z1)], .55, 'leg', n=10, dens=.2) for a in (-42, -14, 14) for z0, z1 in ((-19, -7.5), (-7.5, -19))]
for x in (-42, 42): M.tube([(x, -26, -19), (x, 26, -8)], .55, 'leg', n=10, dens=.2); M.tube([(x, -26, -8), (x, 26, -19)], .55, 'leg', n=10, dens=.2)
# ---- main deck z=0 with a moon pool under the derrick and two stairwells to the cellar deck
plate(-50, -32, 50, 32, 0, [(-5, -5, 5, 5), (-31, -30, -29, -22.4), (29, 22.4, 31, 30)])
for x in np.arange(-48, 50, 8): M.box(x - .2, -32, -1.15, x + .2, 32, -.35, 'trim', dens=.2)
ring([(-50, -32), (-24, -32)], 0); ring([(-20, -32), (50, -32), (50, 32), (24, 32)], 0); ring([(20, 32), (-50, 32), (-50, -32)], 0); ring([(-5, -5), (5, -5), (5, 5), (-5, 5), (-5, -5)], 0)
plate(-38, -32, 38, 32, -5.2, [(-5, -5, 5, 5)], 'mesh'); ring([(-20, -32), (38, -32), (38, 32), (24, 32)], -5.2); ring([(20, 32), (-38, 32), (-38, -32), (-24, -32)], -5.2); ring([(-5, -5), (5, -5), (5, 5), (-5, 5), (-5, -5)], -5.2)
stair(-30, -30, -5.2, 0, 1.9, 7.4, 0); stair(30, 30, -5.2, 0, 1.9, 7.4, 180); ring([(-31, -22.4), (-31, -30), (-29, -30), (-29, -22.4)], 0); ring([(31, 22.4), (31, 30), (29, 30), (29, 22.4)], 0)
M.ladder(-22, -32.35, -5.2, 0, 0, 'yel'); M.box(-24, -33.4, -5.35, -20, -31, -5.2, 'grate'); M.ladder(22, 32.35, -5.2, 0, 180, 'yel'); M.box(20, 31, -5.35, 24, 33.4, -5.2, 'grate')
for x, y, w, d, h, m in ((-20, 12, 9, 5, 2.6, 'green'), (18, -14, 8, 5, 2.6, 'blue'), (-18, -14, 5, 7, 2.2, 'rustp'), (20, 13, 5, 7, 2.2, 'silver'), (0, -20, 10, 3, 1.6, 'green'), (0, 20, 10, 3, 1.6, 'rustp')): M.box(x - w / 2, y - d / 2, -5.2, x + w / 2, y + d / 2, -5.2 + h, m)
for y in (-9, 9): [M.tube([(-36, y + k * .8, -1.7), (36, y + k * .8, -1.7)], .26, ('silver', 'green', 'rust')[k], n=8) for k in range(3)]
for x in (-32, -11, 11, 32): [M.lamp(x, y, -1.6, (1, .76, .42), 300, .25) for y in (-18, 18)]
# ---- derrick on its substructure (centre), climbable to the monkey board
for a, b in ((-8, -8), (8, -8), (8, 8), (-8, 8)): M.box(a - .5, b - .5, 0, a + .5, b + .5, 4.6, 'yel')
plate(-9, -9, 9, 9, 5, [(-1, -1, 1, 1)], 'deck'); stair(-6, -16.4, 0, 5, 2.0, 7.4, 0); stair(6, 16.4, 0, 5, 2.0, 7.4, 180); ring([(-5, -9), (9, -9), (9, 9), (7, 9)], 5); ring([(5, 9), (-9, 9), (-9, -9), (-7, -9)], 5)
def leg(sx, sy, t): k = 6.2 * (1 - t) + 1.5 * t; return (sx * k, sy * k, 5 + 33 * t)
for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): M.beam(leg(sx, sy, 0), leg(sx, sy, 1), .42, .42, 'yel', solid=True)
C = ((-1, -1), (1, -1), (1, 1), (-1, 1))
for i in range(7):
    t0, t1 = i / 7, (i + 1) / 7
    for k in range(4): a, b = C[k], C[(k + 1) % 4]; M.beam(leg(*a, t1), leg(*b, t1), .22, .22, 'yel'); i and (M.beam(leg(*a, t0), leg(*b, t1), .15, .15, 'yel'), M.beam(leg(*b, t0), leg(*a, t1), .15, .15, 'yel'))
M.box(-1.6, -1.6, 38, 1.6, 1.6, 38.6, 'yel'); M.box(-.2, -.2, 38.6, .2, .2, 40, 'redl', solid=False); M.tube([(0, 0, 38), (0, 0, 20)], .06, 'black'); M.box(-.8, -.6, 17.4, .8, .6, 20, 'yel'); M.tube([(0, 0, 17.4), (0, 0, -18)], .16, 'silver'); M.cyl(0, 0, 5, 5.5, 1.1, 'rust', n=16)
M.slab(-6.6, 4.6, 6.6, 7.6, 14.8, 15, 'trim', top='grate'); ring([(-6.6, 4.6), (6.6, 4.6)], 15); ring([(6.6, 4.6), (6.6, 7.6), (-6.6, 7.6), (-6.6, 6.9)], 15); M.ladder(-6.95, 6.0, 5, 15, 270, 'yel', cage=True); M.box(-8.9, -4, 5, -6.4, 0, 8, 'white', top='trim'); M.box(6.6, -5.5, 5, 8.6, 1, 6.4, 'green'); [M.lamp(x, 0, 13, (1, .84, .58), 500, .3) for x in (-4, 4)]
# ---- accommodation block (west): two enterable floors, roof, then helipad above
H = house(M, -48, -14, -30, 14, 2, 3.4, 'white', 'in', 'trim', 'floor', {('e', 0): [(5, 6.6), (21, 22.6)], ('s', 0): [(8, 9.6)], ('n', 0): [(8, 9.6)], ('e', 1): [(13, 14.4)], ('s', 1): [(3, 4.4)]}, 4, ww=1.2, wh=1.0, sill=1.25, frame='black', stair='nw', top='deck', glass=.4, z0=.02); [M.lamp(x, y, z, (1, .84, .62), 110, .2) for x in (-39,) for y in (-8, 0, 8) for z in (2.9, 6.3)]
M.box(-30, -2.6, 3.27, -26.6, 2.6, 3.42, 'grate'); ring([(-30, -2.6), (-26.6, -2.6)], 3.42); ring([(-26.6, -2.6), (-26.6, .4)], 3.42); ring([(-26.6, 2.6), (-30, 2.6)], 3.42); M.ladder(-26.3, 1.5, 0, 3.42, 90, 'yel'); M.wall((-40, -13.6), (-40, -3), 0, 3.1, .15, 'in', [(4, 5.4, 0, 2.2)]); M.wall((-30.4, 4), (-40, 4), 3.42, 6.5, .15, 'in', [(3, 4.4, 3.42, 5.7)])
hx, hy, hz = -39, -3, 11.4; [M.beam((hx + a * 5, hy + b * 5, H), (hx + a * 7, hy + b * 7, hz - .3), .35, .35, 'leg', solid=True) for a in (-1, 1) for b in (-1, 1)]; M.cyl(hx, hy, hz - .4, hz, 10, 'trim', n=8, capmat='hpad', dens=.8); A = np.radians(np.linspace(0, 360, 37)); [M.patch([[M.P((hx + r * math.cos(t), hy + r * math.sin(t), hz + .02)) for t in A] for r in (q, q - .35)], 'line', nrm=[[(0, 0, 1)] * 37] * 2, solid=False) for q in (8.2, 4.4)]; [M.box(hx + a, hy + b, hz + .01, hx + c, hy + d, hz + .03, 'line', solid=False) for a, b, c, d in ((-1.8, -2.4, -1.1, 2.4), (1.1, -2.4, 1.8, 2.4), (-1.1, -.35, 1.1, .35))]
M.ladder(-37, -12.25, H, hz, 0, 'yel'); M.stairs(-34, 12.6, H, hz, 1.6, 7.8, 180, 'grate', 'yel', 'yel'); [M.box(hx + 9.2 * math.cos(t) - .1, hy + 9.2 * math.sin(t) - .1, hz, hx + 9.2 * math.cos(t) + .1, hy + 9.2 * math.sin(t) + .1, hz + .16, 'glow', solid=False) for t in np.radians(range(22, 382, 45))]
# ---- process module (east): tanks, pipe racks, two gantry levels
plate(22, -12, 46, 14, 4.2, [(25, 5, 27, 12.4)], 'mesh'); [M.box(x - .25, y - .25, 0, x + .25, y + .25, 3.85, 'yel') for x in (22.4, 34, 45.6) for y in (-11.6, 1, 13.6)]; stair(26, 5, 0, 4.2, 1.8, 6.4, 0); ring([(22, -12), (30, -12)], 4.2); ring([(32, -12), (46, -12), (46, 14), (22, 14), (22, 1.2)], 4.2); ring([(22, -1.2), (22, -12)], 4.2); ring([(27, 12.4), (27, 5), (25, 5), (25, 12.4)], 4.2); M.ladder(31, -12.35, 0, 4.2, 0, 'yel')
plate(30, -10, 44, 2, 8.4, [], 'mesh'); [M.box(x - .2, y - .2, 4.2, x + .2, y + .2, 8.05, 'yel') for x in (30.4, 43.6) for y in (-9.6, 1.6)]; ring([(30, -10), (44, -10), (44, 2), (38, 2)], 8.4); ring([(36.2, 2), (30, 2), (30, -10)], 8.4); M.ladder(37, 2.35, 4.2, 8.4, 180, 'yel')
for x, y, r, z0, h, m in ((34, 8, 1.9, 4.2, 6.5, 'silver'), (40, 8, 1.9, 4.2, 5.2, 'silver'), (40, -5, 1.5, 8.4, 6, 'green')): M.cyl(x, y, z0, z0 + h, r, m, n=18); M.cyl(x, y, z0 + h, z0 + h + .7, r, m, r1=.3, n=18); M.cyl(x, y, z0 + h * .5, z0 + h * .5 + .15, r + .08, 'yel', n=18, solid=False)
[M.tube([(x, -11, 6.0 + k * .7), (x, 1.5, 6.0 + k * .7), (x, 1.5, 1), (22.6, 1.5, 1)], .22, ('green', 'silver', 'rust')[k]) for k, x in enumerate((24, 24.8, 25.6))]; [M.lamp(x, y, z, (1, .8, .5), 220, .2) for x, y, z in ((28, 0, 3.4), (40, 6, 3.4), (37, -4, 7.6))]; M.box(30, -8, 0, 36, -4, 2.4, 'green'); M.box(38, 3, 0, 44, 7, 2.6, 'blue'); M.box(32, 4, 0, 36, 10, 1.4, 'rustp')
# bridges tie the three towers together above deck height
def walk(x0, y0, x1, y1, z): M.box(x0, y0, z - .15, x1, y1, z, 'grate'); ring([(x0, y0), (x1, y0)], z); ring([(x1, y1), (x0, y1)], z); [M.box(x - .15, (y0 + y1) / 2 - .15, 0, x + .15, (y0 + y1) / 2 + .15, z - .15, 'yel') for x in (x0 + 1, x1 - 1)]
M.quad((9, -1.0, 5), (22, -1.0, 4.2), (22, 1.0, 4.2), (9, 1.0, 5), 'grate'); M.quad((9, 1.0, 4.85), (22, 1.0, 4.05), (22, -1.0, 4.05), (9, -1.0, 4.85), 'grate', solid=False); [M.beam((9, s, 5 + h), (22, s, 4.2 + h), .05, .05, 'yel') for s in (-1, 1) for h in (.5, 1.05)]; [M.col.append(np.array([[M.P((9, s, 5)), M.P((22, s, 4.2))], [M.P((9, s, 6)), M.P((22, s, 5.2))]])) for s in (-1, 1)]
M.quad((-26.6, .4, 3.42), (-9, .4, 5), (-9, 2.4, 5), (-26.6, 2.4, 3.42), 'grate'); M.quad((-26.6, 2.4, 3.27), (-9, 2.4, 4.85), (-9, .4, 4.85), (-26.6, .4, 3.27), 'grate', solid=False); [M.beam((-26.6, y, 3.42 + h), (-9, y, 5 + h), .05, .05, 'yel') for y in (.4, 2.4) for h in (.5, 1.05)]; [M.col.append(np.array([[M.P((-26.6, y, 3.42)), M.P((-9, y, 5))], [M.P((-26.6, y, 4.42)), M.P((-9, y, 6))]])) for y in (.4, 2.4)]
# ---- pipe deck and cargo
for i, (x, y, r, c, op) in enumerate(((-20, 24, 0, 'ct_red', 0), (-12, 25, 4, 'ct_blue', 1), (-20, -20, 90, 'ct_grey', 0), (16, 25, 90, 'ct_yel', 0), (38, -24, 0, 'ct_red', 0), (38, -21.4, 0, 'ct_green', 0), (30.5, -24, 2, 'ct_blue', 1), (-42, 22, 90, 'ct_green', 1), (-42, -22, 0, 'ct_yel', 0), (45, 18.6, 90, 'ct_grey', 0), (-14, 17, 90, 'ct_grey', 0))): container(M, x, y, 0, r, c, open=bool(op))
container(M, -20, 24, 2.6, 0, 'ct_grey'); container(M, 38, -24, 2.6, 0, 'ct_yel'); M.ladder(-16.7, 24, 0, 5.2, 90, 'yel'); M.ladder(34.7, -21.4, 0, 2.6, 270, 'yel')
for k in range(3): [M.tube([(4 + k * .5 + j * .5, -29, .3 + k * .42), (4 + k * .5 + j * .5, -19, .3 + k * .42)], .24, 'rust', n=8, solid=True) for j in range(7 - k)]
for x0, y0, x1, y1, h, m in ((-8, 24, -3, 27, 1.5, 'green'), (12, -26, 17, -22, 2.2, 'blue'), (-14, -28, -9, -25, 1.3, 'rustp'), (12, 14, 16, 18, 1.8, 'green'), (-24, -8, -20, -5, 1.4, 'rustp'), (-24, 8, -20, 12, 2.0, 'blue'), (46, -4, 49, 2, 1.4, 'green')): M.box(x0, y0, 0, x1, y1, h, m)
for x, y, n in ((-34, 18, 4), (20, -28, 4), (27, 18, 3), (-26, -27, 3), (4, 27, 4), (36, 19, 3)):
    for i in range(n): M.prop('barrel_03', x + (i % 2) * .7, y + i * .55, 0, R.uniform(0, 360), 1, tris=420)
for x, y, r in ((-4, 12.6, 0), (11, -10, 40), (18, 8, 90), (-17, -11, 10), (24, 27, 0)): M.prop('wooden_military_crate', x, y, 0, r, 1.3, tris=700); M.prop('old_military_crate', x + .4, y + 1.1, 0, r + 15, 1.15, tris=600)
for x, y, r in ((-28, -31.9, 0), (10, -31.9, 0), (10, 31.9, 180), (-28, 31.9, 180)): M.prop('lifebuoy', x, y, .55, r, 1.0, tris=400, col=None)
sandbags(M, -36, -13.2, H, 0, 5, 3); sandbags(M, 33, -9, 8.4, 0, 4, 2); sandbags(M, -3, -8.2, 5, 0, 4, 2); sandbags(M, 8, 5, 5, 90, 3, 2)
# ---- deck cranes and the flare boom
def dcrane(x, y, ang, L):
    M.cyl(x, y, 0, 9, 1.0, 'yel', n=14); M.push(x, y, 9, ang); M.box(-1.8, -1.5, 0, 1.8, 1.5, 2.6, 'yel'); M.quad((1.82, -1.2, 1), (1.82, 1.2, 1), (1.82, 1.2, 2.3), (1.82, -1.2, 2.3), 'glass', solid=False); e = (L, 0, L * .42)
    for s in (-.7, .7): [M.beam((1.6, s, z), (e[0], s * .4, e[2] + z * .4), .16, .16, 'yel') for z in (.4, 1.6)]
    for i in range(10): t0, t1 = i / 10, (i + 1) / 10; f = lambda t, s, z: (1.6 + (L - 1.6) * t, s * (.7 - .42 * t), z * (1 - .6 * t) + .16 + L * .42 * t); [M.beam(f(t0, s, .3), f(t1, s, 1.5), .08, .08, 'yel') for s in (-1, 1)]
    M.tube([e, (L, 0, -5)], .04, 'black'); M.tube([(-1.5, 0, 6), e], .05, 'black'); M.beam((-1.5, 0, 2.6), (-1.5, 0, 6), .3, .3, 'yel'); M.box(L - .4, -.4, -6, L + .4, .4, -5, 'yel', solid=False); M.pop()
dcrane(-24, 28, -30, 24); dcrane(24, -28, 150, 22)
f = lambda t: (50 + 34 * t, 20 + 8 * t, 1 + 24 * t); [M.beam(tuple(np.add(f(0), (0, a, b))), tuple(np.add(f(1), (0, a * .4, b * .4))), .18, .18, 'yel') for a in (-1, 1) for b in (0, 1.8)]; [M.beam(tuple(np.add(f(i / 12), (0, -1 + .05 * i, 0))), tuple(np.add(f((i + 1) / 12), (0, 1 - .05 * i, 1.4))), .1, .1, 'yel') for i in range(12)]; M.cyl(*f(1)[:2], f(1)[2], f(1)[2] + 2, .35, 'black', n=10, solid=False); M.cyl(*f(1)[:2], f(1)[2] + 2, f(1)[2] + 4.6, .8, 'flame', r1=1.3, n=10, solid=False, cap=False); M.cyl(*f(1)[:2], f(1)[2] + 4.6, f(1)[2] + 8.5, 1.3, 'flame', r1=.05, n=10, solid=False, cap=False); M.lamp(*f(1)[:2], f(1)[2] + 6, (1, .5, .15), 9000, 2.0)
for x, y in ((-49, -31), (49, -31), (49, 31), (-49, 31), (0, -31), (0, 31)): M.box(x - .12, y - .12, 0, x + .12, y + .12, 6, 'yel'); M.box(x - .5, y - .3, 6, x + .5, y + .3, 6.3, 'glow', solid=False); M.lamp(x * .985, y * .97, 5.8, (1, .82, .52), 420, .25)
# ---- sea, neighbours and the perch on a tender rig
M.quad((-1600, -1600, SEA), (1600, -1600, SEA), (1600, 1600, SEA), (-1600, 1600, SEA), 'water', solid=False, dens=.02)
def far(x, y, s):
    M.push(x, y, 0, 0, s) if False else M.push(x, y, 0, 0); [M.cyl(a * 14, b * 10, SEA, 0, 2, 'leg', n=10, dens=.1, solid=False) for a in (-1, 1) for b in (-1, 1)]; M.box(-20, -15, 0, 20, 15, 3, 'trim', dens=.1); M.box(-18, -12, 3, -4, 12, 13, 'white', dens=.1); M.box(4, -8, 3, 16, 6, 10, 'rustp', dens=.1); [M.beam((a * 4 + 3, b * 4, 3), (a + 3, b, 38), .5, .5, 'yel', dens=.1) for a in (-1, 1) for b in (-1, 1)]; [M.beam((-4 + 3 * i / 6 + 3, -4 + 3 * i / 6, 3 + 5.8 * i), (4 - 3 * i / 6 + 3, -4 + 3 * i / 6, 8.8 + 5.8 * i), .3, .3, 'yel', dens=.1) for i in range(6)]; M.pop()
far(-240, 260, 1); far(300, 180, 1); far(60, 420, 1)
M.push(0, -176, 0); [M.cyl(a * 12, b * 8, SEA, 12, 1.8, 'leg', n=12, dens=.15, solid=False) for a in (-1, 1) for b in (-1, 1)]; M.box(-18, -13, 11, 18, 13, 14, 'trim', top='deck', dens=.4); M.box(-12, -10, 14, 6, -2, 20, 'white', top='trim', dens=.4); ring([(-18, 13), (18, 13)], 14) ; ring([(18, -13), (18, 13)], 14); ring([(-18, 13), (-18, -13)], 14); M.box(8, 2, 14, 14, 5, 15.6, 'blue'); M.mark('perch', (0, 11.6, 14)); M.pop()
for i in range(8): M.spawn('a', -46 + (i % 4) * 2.3, -28 + (i // 4) * 2.6 if i > 3 else -29, 0, 0); M.spawn('b', 46 - (i % 4) * 2.3, 28 - (i // 4) * 2.6 if i > 3 else 29.4, 0, 180)
if __name__ == '__main__': bake(M, quick='-q' in sys.argv)
