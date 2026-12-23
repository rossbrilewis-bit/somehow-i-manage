import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('harbour', title='Pier 19', seed=19, bounds=[-62, -64, 0, 62, 44, 20], sky='wasteland_clouds_puresky', skylum=.55, sun=[118, 17], sunpower=2.7, suncolor=(1, .74, .5), sunsize=1.5, fog=.0036, fogtint=[1, .98, .97])
std(M); containers(M); M.mat('ct_white', 'container_grey', 2.6, (.9, .9, .87), metal=.1); M.mat('ct_org', 'container_grey', 2.6, (.78, .25, .05), metal=.1)
M.mat('apron', 'concrete_floor_damaged_01', 4.5, (1.5, 1.6, 1.75)); M.mat('asph', 'asphalt_02', 5, (.8, .8, .82)); M.mat('quay', 'concrete_panels', 5, (.62, .64, .66)); M.mat('line', '', 1, (.55, .42, .05), rough=.8); M.mat('sheet', 'worn_corrugated_iron', 2.6, (.8, .86, .92), metal=.2); M.mat('sheet2', 'corrugated_iron_02', 2.4, (1.0, 1.05, 1.1), metal=.3); M.mat('brick', 'brick_wall_09', 3, (.75, .72, .7)); M.mat('in', 'worn_plaster_wall', 3, (1, .98, .92)); M.mat('floor', 'concrete_floor_worn_001', 3, (1, 1, 1)); M.mat('yel', 'container_grey', 9, (.86, .50, .03), metal=.1, bump=.2); M.mat('blue', 'blue_metal_plate', 2.6, (.9, .95, 1.1), metal=.2); M.mat('hullr', 'container_grey', 11, (.42, .06, .04), bump=.3); M.mat('hullb', 'container_grey', 11, (.055, .075, .12), bump=.3); M.mat('deck', 'metal_plate_02', 2.6, (1.0, .8, .72), metal=.2); M.mat('shipw', 'container_grey', 7, (1.05, 1.04, 1.0), bump=.3); M.mat('water', '', 1, (.022, .055, .06), water=1); M.mat('silo', 'concrete_wall_006', 6, (1.3, 1.3, 1.3)); M.mat('hill', 'rocky_terrain_02', 30, (.9, .8, .7)); M.mat('trim', 'concrete_wall_006', 2.6, (1.2, 1.2, 1.2))
R = M.rng
M.quad((-62, -34, 0), (62, -34, 0), (62, 44, 0), (-62, 44, 0), 'apron', dens=.9); M.quad((-62, 12, .015), (62, 12, .015), (62, 19, .015), (-62, 19, .015), 'asph', solid=False, dens=.8)
M.quad((-400, -34, -7), (400, -34, -7), (400, -34, 0), (-400, -34, 0), 'quay', dens=.5); M.quad((-900, -900, -2.2), (900, -900, -2.2), (900, -34, -2.2), (-900, -34, -2.2), 'water', solid=False, dens=.05); M.quad((-420, 44, -.02), (420, 44, -.02), (420, 260, -.02), (-420, 260, -.02), 'asph', dens=.05); M.quad((-420, -34, -.02), (-62, -34, -.02), (-62, 44, -.02), (-420, 44, -.02), 'apron', dens=.08); M.quad((62, -34, -.02), (420, -34, -.02), (420, 44, -.02), (62, 44, -.02), 'apron', dens=.08)
M.box(-62, -34.02, -.35, 62, -33.5, .22, 'yel', solid=True, dens=.6); [M.cyl(x, -33, 0, .5, .22, 'black', r1=.28, n=10) for x in range(-56, 60, 10)]; [M.cyl(x, -34.35, -2.6, -.3, .42, 'black', n=10, dens=.3) for x in range(-58, 60, 6)]
for x in range(-60, 61, 8): M.quad((x, -28.4, .02), (x + 5, -28.4, .02), (x + 5, -28.15, .02), (x, -28.15, .02), 'line', solid=False, dens=.3); M.quad((x, 15.4, .03), (x + 4, 15.4, .03), (x + 4, 15.6, .03), (x, 15.6, .03), 'line', solid=False, dens=.3)
for y in (-31.4, -20.4): [M.box(-62, y + s - .04, .0, 62, y + s + .04, .06, 'rail', solid=False, dens=.3) for s in (-.12, .12)] if 'rail' in M.mats else M.box(-62, y - .06, 0, 62, y + .06, .05, 'steel', solid=False, dens=.3)
# ---- freighter alongside
sx0, sx1, sy0, sy1, DK = -52, 44, -60, -40, 3.4
for a, b in (((sx0, sy0), (sx1 - 8, sy0)), ((sx1 - 8, sy0), (sx1 + 6, -50)), ((sx1 + 6, -50), (sx1 - 8, sy1)), ((sx1 - 8, sy1), (sx0, sy1)), ((sx0, sy1), (sx0, sy0))): M.wall(a, b, -1.2, DK + 1.0, .25, 'hullb', cap='shipw') if (a, b) != ((sx1 - 8, sy1), (sx0, sy1)) else M.wall(a, b, -1.2, DK + 1.0, .25, 'hullb', [(43, 45.4, DK, DK + 1.0)], cap='shipw'); M.wall(a, b, -3.5, -1.2, .25, 'hullr')
M.quad((sx0, sy0, DK), (sx1 - 8, sy0, DK), (sx1 - 8, sy1, DK), (sx0, sy1, DK), 'deck'); M.quad((sx1 - 8, sy0, DK), (sx1 + 6, -50.02, DK), (sx1 + 6, -49.98, DK), (sx1 - 8, sy1, DK), 'deck')
gx = sx1 - 8 - 44.2; M.push(gx, -40.2, 0, 0); M.stairs(0, 6.6, 0.02, DK, 2.0, 6.6, 180, 'grate', 'yel', 'steel'); M.pop()
# superstructure aft (west)
for i, (z, e, h) in enumerate(((DK, 0, 3.0), (DK + 3, 1.2, 2.8), (DK + 5.8, 2.6, 2.8), (DK + 8.6, 4.0, 2.7))):
    x0, x1, y0, y1 = sx0 + 2, sx0 + 15 - e, sy0 + 2 + e * .5, sy1 - 2 - e * .5
    if i == 3: facade(M, (x1, y0), (x1, y1), z, z + h, .2, 'shipw', [(.8 + k * 2.3, 2.7 + k * 2.3, z + 1, z + 2.1) for k in range(5)], 'black', 'shipw', 'shipw', nx=1, nz=1, glass=.0, sill=False); facade(M, (x0, y0), (x1, y0), z, z + h, .2, 'shipw', [(1, 3, z + 1, z + 2.1)], 'black', 'shipw', 'shipw', nx=1, nz=1, glass=0, sill=False, doors=[(4.4, 5.6, z, z + 2.2)]); facade(M, (x1, y1), (x0, y1), z, z + h, .2, 'shipw', [(4, 6, z + 1, z + 2.1)], 'black', 'shipw', 'shipw', nx=1, nz=1, glass=0, sill=False, doors=[(1.6, 2.8, z, z + 2.2)]); M.wall((x0, y1), (x0, y0), z, z + h, .2, 'shipw'); M.slab(x0 - .3, y0 - .3, x1 + .5, y1 + .3, z + h, z + h + .15, 'shipw'); M.box(x0 + 5, y0 + 4, z, x0 + 6, y1 - 4, z + 1.05, 'blue')
    else: M.box(x0, y0, z, x1, y1, z + h, 'shipw', top='deck', skip='b'); row(M, (x1, y0), (x1, y1), z, 1, h, 5, .7, .7, 1.4, 'black', bars=0, dens=.4); row(M, (x0, y0), (x1, y0), z, 1, h, 4, .7, .7, 1.4, 'black', bars=0, dens=.4); row(M, (x1, y1), (x0, y1), z, 1, h, 4, .7, .7, 1.4, 'black', bars=0, dens=.4)
    if i < 3: M.rail([(x0, y0), (x1, y0)], z + h, 'yel'); M.rail([(x1, y1), (x0, y1)], z + h, 'yel'); M.rail([(x1, y0), (x1, y1 - 3)], z + h, 'yel')
    M.ladder(x1 + .3, y1 - 1.6, z, z + (h if i < 3 else h + .15), 90, 'yel')
M.cyl(sx0 + 4.5, -50, DK + 11.4, DK + 16, 1.5, 'hullr', n=16, capmat='black'); M.tube([(sx0 + 7.5, -50, DK + 11.4), (sx0 + 7.5, -50, DK + 18)], .12, 'shipw'); M.lamp(sx0 + 8, -50, DK + 11, (1, .85, .6), 60)
for i, x in enumerate((-29, -22.6, -16.2, -3.4, 3, 9.4, 22)):
    for j, y in enumerate((-56.2, -53.5, -47.2, -44.6)):
        h = (2, 1, 1, 2, 1, 2, 1)[i] - (1 if (i + j) % 3 == 0 else 0)
        for k in range(h): container(M, x, y, DK + .02 + k * 2.6, 0, ('ct_red', 'ct_blue', 'ct_grey', 'ct_org', 'ct_green', 'ct_white')[(i * 3 + j * 5 + k * 7) % 6])
M.ladder(-12.87, -44.6, DK, DK + 2.6, 90, 'yel'); M.ladder(6.05 + 6.7, -47.2, DK, DK + 5.2, 270 - 180, 'yel') if False else None; M.box(34, -51.2, DK, 38, -48.8, DK + 1.4, 'yel'); M.cyl(36, -50, DK + 1.4, DK + 9, .35, 'yel', n=10); M.beam((36, -50, DK + 8.4), (24, -50, DK + 11), .4, .5, 'yel')
# ---- gantry cranes
def crane(x):
    for s in (-5.5, 5.5):
        for y in (-31.4, -20.4): M.box(x + s - .45, y - .45, 0, x + s + .45, y + .45, 15, 'yel', dens=.6); M.box(x + s - 1, y - .7, 0, x + s + 1, y + .7, .9, 'yel')
        M.box(x + s - .35, -31.4, 13.6, x + s + .35, -20.4, 14.6, 'yel', dens=.5); M.beam((x + s, -31, 1.2), (x + s, -20.8, 8), .25, .25, 'yel'); M.box(x + s - .4, -31.4, 7.6, x + s + .4, -20.4, 8.0, 'yel', dens=.5)
    for y in (-31.4, -20.4): M.box(x - 5.5, y - .35, 14, x + 5.5, y + .35, 15, 'yel', dens=.5)
    for s in (-2.2, 2.2): M.box(x + s - .35, -66, 15, x + s + .35, -8, 16.3, 'yel', dens=.4); 
    M.box(x - 5.1, -20.0, 7.9, x + 5.1, -18.4, 8.0, 'grate'); M.rail([(x - 5.1, -18.4), (x + 5.1, -18.4)], 8.0, 'yel'); M.rail([(x + 5.1, -20.0), (x + 5.1, -18.4)], 8.0, 'yel'); M.ladder(x - 5.5, -19.2, 0, 8.0, 270, 'yel', cage=True); M.box(x + 2.55, -32, 14.9, x + 3.9, -10, 15.0, 'grate'); M.rail([(x + 3.9, -32), (x + 3.9, -20)], 15, 'yel'); M.rail([(x + 3.9, -18.6), (x + 3.9, -10)], 15, 'yel'); M.ladder(x + 3.2, -19.6 + 1.2, 8.0, 15.0, 0, 'yel') if False else M.ladder(x + 4.1, -19.3, 8.0, 15.0, 90, 'yel')
    M.box(x - 1.5, -26, 11.9, x + 1.5, -22, 14.2, 'ct_white', top='black'); M.tube([(x - 1, -50, 15), (x - 1, -50, 8)], .04, 'black'); M.tube([(x + 1, -50, 15), (x + 1, -50, 8)], .04, 'black'); M.box(x - 3, -51.2, 7.6, x + 3, -48.8, 8, 'yel'); [M.tube([(x + s, -31.4, 24), (x + s, -64, 16.4)], .08, 'yel') or M.tube([(x + s, -31.4, 24), (x + s, -9, 16.4)], .08, 'yel') or M.box(x + s - .3, -31.7, 15, x + s + .3, -31.1, 24, 'yel', dens=.4) for s in (-2.2, 2.2)]; M.lamp(x, -26, 11.6, (1, .9, .7), 700, .4, 120, M.P((x, -26, 0)))
crane(-26); crane(24)
# ---- container yard
C = ('ct_red', 'ct_blue', 'ct_grey', 'ct_org', 'ct_green', 'ct_white', 'ct_yel'); k = 0
for bx, hs in ((-44, (3, 2, 1, 2)), (-31, (1, 3, 3, 1)), (-14.5, (2, 2, 1, 3)), (-1.5, (3, 1, 2, 2)), (15, (1, 2, 3, 1)), (28, (2, 3, 1, 2)), (44, (3, 2, 2, 1))):
    for i, h in enumerate(hs):
        y = -12.4 + i * 5.3 + (.0 if i < 2 else 1.0)
        for z in range(h):
            for dy in (0, 2.5):
                k += 1
                if i == 2 and bx in (-31, 15) and dy: continue
                container(M, bx + R.normal(0, .06), y + dy, z * 2.6, R.normal(0, .5), C[(k * 5 + i) % 7], open=(z == 0 and h == 1 and dy == 0))
M.ladder(-40.7, -7.1, 0, 5.2, 90, 'yel'); M.ladder(-27.7, -12.4, 0, 2.6, 90, 'yel'); M.ladder(-34.3, -5.9, 0, 7.8, 270, 'yel'); M.ladder(-11.2, -11, 0, 5.2, 90, 'yel'); M.ladder(1.8, 4.2, 0, 5.2, 90, 'yel') if False else None; M.ladder(-4.8, -7, 0, 2.6, 270, 'yel'); M.ladder(18.3, -6, 0, 5.2, 90, 'yel'); M.ladder(31.3, -7, 0, 7.8, 90, 'yel'); M.ladder(40.7, -6, 0, 5.2, 270, 'yel'); M.ladder(47.3, 0, 0, 5.2, 90, 'yel')
for x0, x1, y, z in ((-41, -34, -6, 5.2), (-11.6, -4.5, -11.2, 5.2) if False else (-28, -17.4, -6.3, 5.25), (31, 41, -5.6, 5.22), (1.4, 12, -6.2, 2.62)): M.box(x0, y - .5, z - .02, x1, y + .5, z + .08, 'wood')
# ---- transit shed (north), mezzanine and walkable roof
X0, X1, Y0, Y1, H = -34, 22, 21, 41, 7.4; W = X1 - X0
facade(M, (X0, Y0), (X1, Y0), 0, H + .9, .3, 'sheet', spread(W, 7, 3.2, 4.9, 6.4, 3), 'black', 'sheet2', 'trim', glass=.6, nx=4, nz=2, doors=[(5, 9.5, 0, 4.2), (25, 29.5, 0, 4.2), (46, 50.5, 0, 4.2)]); facade(M, (X1, Y1), (X0, Y1), 0, H + .9, .3, 'sheet', spread(W, 7, 3.2, 4.9, 6.4, 3), 'black', 'sheet2', 'trim', glass=.8, nx=4, nz=2); facade(M, (X1, Y0), (X1, Y1), 0, H + .9, .3, 'sheet', [], 'black', 'sheet2', 'trim', doors=[(8, 11.4, 0, 3.4)]); facade(M, (X0, Y1), (X0, Y0), 0, H + .9, .3, 'sheet', [(3, 6, 1.4, 3)], 'black', 'sheet2', 'trim', doors=[(9, 12, 0, 3.4)])
M.quad((X0, Y0, .03), (X1, Y0, .03), (X1, Y1, .03), (X0, Y1, .03), 'floor'); M.slab(X0 + .3, Y0 + .3, X1 - .3, Y1 - .3, H - .25, H, 'sheet2', [(-7, 29, -1, 35.4)], top='roof', bot='sheet2'); M.rail([(-4.7, 35.4), (-7, 35.4), (-7, 29), (-1, 29), (-1, 35.4), (-3.3, 35.4)], H, 'yel'); M.slab(X0 + .3, 34, X1 - .3, Y1 - .3, 3.5, 3.7, 'grate'); M.rail([(X0 + .3, 34), (-22.2, 34)], 3.7, 'yel'); M.rail([(-19.8, 34), (8.0, 34)], 3.7, 'yel'); M.rail([(10.2, 34), (X1 - .3, 34)], 3.7, 'yel'); M.stairs(-21, 28.4, .03, 3.7, 2, 5.6, 0, 'grate', 'yel', 'yel'); M.stairs(9.1, 28.4, .03, 3.7, 2, 5.6, 0, 'grate', 'yel', 'yel')
for x in np.linspace(X0 + 7, X1 - 7, 6): M.ibeam((x, 34, 0), (x, 34, H - .25), .3, .3, 'yel', solid=True); M.ibeam((x, Y0 + .3, H - .5), (x, Y1 - .3, H - .5), .2, .45, 'steel')
M.ladder(X1 + .3, 38, 0, H, 90, 'yel', cage=True); M.ladder(X0 - .3, 24, 0, H, 270, 'yel', cage=True); M.ladder(-4, 35.3, 3.7, H, 0, 'yel'); [M.lamp(x, 28, 6.2, (1, .86, .62), 520, .3) for x in (-26, -6, 13)]
sandbags(M, -20, 21.7, H, 0, 5, 3); sandbags(M, 8, 21.7, H, 0, 5, 3); M.box(-14, 35, H, -9, 38, H + 1.5, 'sheet2'); M.box(12, 30, H, 15, 33, H + 1.3, 'blue')
for x, y in ((-28, 26), (-12, 25), (2, 26), (16, 30), (-30, 38)):
    for i in range(int(R.integers(2, 5))): pallet(M, x, y, (3.7 if y > 34 else .03) + i * .135, R.normal(0, 4))
    M.prop('wooden_crate_02', x, y, (3.7 if y > 34 else .03) + .5, R.uniform(0, 90), 1.4, tris=500); M.prop('cement_bag', x + 1.3, y, 3.7 if y > 34 else .03, 20, 1.2, tris=200)
# ---- harbour master's office
house(M, 32, 23, 46, 37, 3, 3.3, 'brick', 'in', 'trim', 'floor', {('s', 0): [(6, 7.6)], ('w', 0): [(8.6, 10)], ('e', 1): [(4, 5.2)], ('n', 0): [(3, 4.4)]}, 3, stair='nw', frame='black', top='roof', glass=.5); M.ladder(46.4, 33, 0, 9.9, 90, 'yel', cage=True); M.box(46, 26, 3.1, 48, 30, 3.3, 'grate'); M.rail([(46, 26), (48, 26), (48, 30), (46, 30)], 3.3, 'yel'); M.stairs(47, 35.6, 0, 3.3, 1.8, 5.6, 180, 'grate', 'yel', 'yel') if False else None; [M.lamp(39, 30, z, (1, .8, .55), 110) for z in (2.9, 6.2, 9.4)]; M.box(36, 32, .03, 38, 33, .8, 'wood'); M.box(41, 26, 3.33, 43, 27, 4.1, 'wood')
M.tube([(39, 30, 9.9), (39, 30, 17)], .08, 'steel'); M.prop('metal_office_desk', 40, 25.5, 6.63, 10, 1, tris=400)
# ---- lighting masts, bits, fence
for x, y in ((-52, 14), (-7, 10.6), (36, 13), (55, -18), (-55, -20)): M.cyl(x, y, 0, 14, .22, 'steel', r1=.12, n=8, cap=False); M.box(x - .6, y - .6, 0, x + .6, y + .6, .9, 'yel'); M.box(x - 1.4, y - .25, 13.8, x + 1.4, y + .25, 14.3, 'black', solid=False); M.lamp(x, y, 13.6, (1, .8, .52), 1500, .5, 130, M.P((x, y, 0)))
for x, y, r in ((-20, -24, 5), (-4, -26, 90), (8, -23, 0), (36, -25, 12), (-40, -24, 88), (50, -8, 90), (-54, 2, 90), (-24, 17, 0), (12, 16.6, 4), (28, 18, 92)): M.prop('concrete_road_barrier_02', x, y, 0, r, 1.0, tris=500, tex=1024); M.prop('concrete_road_barrier_02', x + 1.75 * math.cos(math.radians(r)), y + 1.75 * math.sin(math.radians(r)), 0, r + 3, 1.0, tris=500, tex=1024)
for x, y, n in ((-10, -18, 4), (34, 8, 3), (-48, 21, 3), (25, 24, 4), (56, 20, 3), (-56, -29, 2), (12, -30, 3)):
    for i in range(n): M.prop('barrel_03' if R.random() < .5 else 'Barrel_01', x + R.uniform(-.7, .7) + (i % 2) * .5, y + i * .62, 0, R.uniform(0, 360), 1, tris=420)
for x, y, r in ((-15, 20.2, 0), (30.8, 30, 90), (-36, -26, 40), (18, -26, 10), (-50, 30, 0)): M.prop('wooden_military_crate', x, y, 0, r, 1.25, tris=700); M.prop('old_military_crate', x + .3, y + 1.1, 0, r + 20, 1.15, tris=600)
M.prop('covered_car', 50, 16, 0, 80, 1.1, tris=1500, tex=1024); M.prop('covered_car', -44, 25, 0, 5, 1.1, tris=1500, tex=1024); M.prop('old_military_compressor', 26.5, 20.4, 0, 60, 1.2, tris=900); M.prop('hand_truck', -13, 20.6, 0, 200, 1.1, tris=400, col=None); [M.prop('lifebuoy', x, -40.45 + .55 if False else -33.4, .9, 0, 1, tris=300, col=None) for x in ()]
for a, b in (((62, 44), (-62, 44)), ((-62, 44), (-62, -34)), ((62, -34), (62, 44))): M.wall(b, a, 0, 3.2, .3, 'trim', cap='trim')
# ---- far shore
for i in range(16): x = -330 + i * 44 + R.uniform(-8, 8); y = R.uniform(60, 130); w = R.uniform(24, 40); M.box(x - w / 2, y, 0, x + w / 2, y + R.uniform(18, 30), R.uniform(8, 20), ('sheet', 'brick', 'silo', 'sheet2')[i % 4], top='roof', dens=.12)
for i in range(7): M.cyl(-150 + i * 13, 74, 0, 34, 6, 'silo', n=20, dens=.15)
for s, x in ((1, 95), (1, 150), (-1, -100), (-1, -165)): M.push(x, 0); crane(0); M.pop()
for i in range(12):
    for j in range(3): M.box(-250 + i * 12.6 if i < 6 else 90 + (i - 6) * 12.6, -14 + j * 9, 0, -238 + i * 12.6 if i < 6 else 102 + (i - 6) * 12.6, -8 + j * 9, 2.6 * R.integers(2, 5), C[(i * 3 + j) % 7], dens=.12)
M.terrain(-1100, 240, 1100, 800, 45, lambda x, y: -16 + min(1, max(0, (y - 260) / 200)) * min(1, max(0, (1080 - abs(x)) / 200)) * (62 + 30 * math.sin(x * .009) + 16 * math.sin(x * .023 + 2) + 8 * math.sin(x * .05 + y * .02) + (y - 460) * .08), 'hill', dens=.02, solid=False); M.terrain(-900, -900, 900, -520, 60, lambda x, y: -6 + max(0, (-y - 520)) * .22 * (1 + .5 * math.sin(x * .01)) , 'hill', dens=.02, solid=False)
# career: grain silos across the basin
for i in range(4): M.cyl(-27 + i * 12, -196, -4, 24, 6, 'silo', n=20, dens=.25)
M.box(-36, -204, 24, 18, -187, 26, 'silo', top='roof', dens=.25); M.box(-46, -230, -4, 40, -186, -.6, 'quay', dens=.15); M.wall((18, -187), (-36, -187), 26, 26.8, .4, 'silo', cap='trim'); M.box(-24, -203, 26, 8, -196, 30, 'sheet2', top='roof', dens=.3); M.mark('perch', (-6, -188.1, 26))
for i in range(8): M.spawn('a', -57 + (i % 2) * 2.4, -4 + (i // 2) * 2.4, 0, -90); M.spawn('b', 57 - (i % 2) * 2.4, 30 - (i // 2) * 2.4, 0, 90)
if __name__ == '__main__': bake(M, quick='-q' in sys.argv)
