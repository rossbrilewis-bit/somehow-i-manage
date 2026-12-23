import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('ironworks', title='Ironworks', seed=3, bounds=[-64, -46, 0, 64, 46, 22], sky='drackenstein_quarry_puresky', skypower=.42, sun=[232, 25], sunpower=3.4, suncolor=(1, .78, .52), sunsize=1.2)
std(M); containers(M)
M.mat('brick', 'factory_brick', 3.0, (.88, .82, .78)); M.mat('brickin', 'brick_wall_10', 2.6, (.8, .78, .75)); M.mat('trim', 'concrete_wall_006', 2.5, (.8, .78, .74)); M.mat('floor', 'concrete_floor_worn_001', 3.0, (.8, .8, .8)); M.mat('slab', 'concrete_floor_damaged_01', 3.5, (.75, .75, .75))
M.mat('yard', 'gravel_concrete_02', 4.0, (.72, .69, .64)); M.mat('road', 'asphalt_05', 4.0, (.7, .7, .72)); M.mat('ballast', 'gravel_ground_01', 2.2, (.55, .52, .5)); M.mat('dirt', 'dirt_floor', 4.0, (.7, .66, .6)); M.mat('grass', 'sparse_grass', 4.0, (.62, .62, .5)); M.mat('sheet', 'corrugated_iron_02', 2.4, (.72, .74, .74), metal=.3); M.mat('sheet2', 'worn_corrugated_iron', 2.4, (.75, .72, .68), metal=.2); M.mat('sleeper', 'weathered_planks', 1.5, (.45, .4, .36)); M.mat('rail', 'rusty_metal_02', 1.2, (.7, .6, .55), metal=.6, spec=1.5); M.mat('tank', 'green_metal_rust', 3.5, (.75, .8, .74), metal=.2); M.mat('blue', 'blue_metal_plate', 2.4, (.8, .8, .8), metal=.2)
R = M.rng
# ---- ground
M.quad((-64, -46, 0), (64, -46, 0), (64, -10, 0), (-64, -10, 0), 'yard', dens=.8); M.quad((-64, 10, 0), (64, 10, 0), (64, 46, 0), (-64, 46, 0), 'yard', dens=.8); M.quad((-64, -10, 0), (64, -10, 0), (64, 10, 0), (-64, 10, 0), 'dirt', dens=.8)
hill = lambda x, y: -.1 + 9 * max(0, (math.hypot(x, y * 1.2) - 130) / 260) ** 1.3 * (1 + .5 * math.sin(x * .013) * math.cos(y * .017))
for a in ((-420, 46, 420, 420), (-420, -420, 420, -46), (-420, -46, -64, 46), (64, -46, 420, 46)): M.terrain(*a, 22, hill, 'grass', dens=.06)
for y in (-5.4, 0, 5.4): track(M, -64, 64, y); M.quad((-300, y - 1.8, .06), (-64, y - 1.8, .06), (-64, y + 1.8, .06), (-300, y + 1.8, .06), 'ballast', dens=.1, solid=False); M.quad((64, y - 1.8, .06), (300, y - 1.8, .06), (300, y + 1.8, .06), (64, y + 1.8, .06), 'ballast', dens=.1, solid=False)
M.quad((-64, 10, .02), (64, 10, .02), (64, 14.5, .02), (-64, 14.5, .02), 'road', solid=False, dens=.8); M.quad((-64, -14.5, .02), (64, -14.5, .02), (64, -10, .02), (-64, -10, .02), 'road', solid=False, dens=.8)
# ---- trains
wagon(M, -24, -5.4, 'box', 'ct_red'); wagon(M, -10.6, -5.4, 'open', 'ct_grey'); wagon(M, 30, -5.4, 'box', 'ct_green'); wagon(M, -40, 0, 'open', 'ct_green'); wagon(M, 4, 0, 'box', 'ct_blue'); wagon(M, 17.4, 0, 'flat'); container(M, 17.4, 0, 1.54, 0, 'ct_yel'); wagon(M, 46, 0, 'open', 'ct_red'); wagon(M, -8, 5.4, 'flat'); wagon(M, 32, 5.4, 'box', 'ct_grey'); wagon(M, -32, 5.4, 'box', 'ct_yel')
# ---- north: the brick hall, two storeys, roof is walkable
X0, X1, Y0, Y1, H1, H2 = -36, 14, 17, 38, 5.2, 10.4; W = X1 - X0; D = Y1 - Y0; T = .45
lo = spread(W, 8, 3.4, 1.2, 4.2, 2.2); hi = spread(W, 8, 3.4, 6.3, 9.4, 2.2); dl = [(lo[1][0] + .2, lo[1][1] - .2, 0, 3.6), (lo[6][0] + .2, lo[6][1] - .2, 0, 3.6)]
facade(M, (X0, Y0), (X1, Y0), 0, H2 + 1, T, 'brick', [w for i, w in enumerate(lo) if i not in (1, 6)] + hi, 'black', 'brickin', 'trim', glass=.45, nx=5, nz=4, doors=dl)
facade(M, (X1, Y1), (X0, Y1), 0, H2 + 1, T, 'brick', lo[1:7] + hi, 'black', 'brickin', 'trim', glass=.7, nx=5, nz=4, doors=[(lo[0][0], lo[0][0] + 2.4, 0, 3)])
for a, b in (((X1, Y0), (X1, Y1)), ((X0, Y1), (X0, Y0))): facade(M, a, b, 0, H2 + 1, T, 'brick', spread(D, 3, 3, 6.3, 9.4, 2.4) + [spread(D, 3, 3, 1.2, 4.2, 2.4)[0]], 'black', 'brickin', 'trim', glass=.5, nx=5, nz=4, doors=[(D / 2 - 1.6, D / 2 + 1.6, 0, 3.8)])
for z in (H1 - .15, H2 + .55): 
    for a, b in (((X0, Y0), (X1, Y0)), ((X1, Y0), (X1, Y1)), ((X1, Y1), (X0, Y1)), ((X0, Y1), (X0, Y0))): L = math.hypot(b[0] - a[0], b[1] - a[1]); M.push(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))); M.box(-.1, -.12, z, L + .1, 0, z + .3, 'trim', solid=False, skip='n'); M.pop()
for i in range(9): x = X0 + 1.0 + i * (W - 2) / 8; M.box(x - .35, Y0 - .16, 0, x + .35, Y0, H2 + .55, 'brick', skip='nb', solid=False)
M.quad((X0, Y0, .03), (X1, Y0, .03), (X1, Y1, .03), (X0, Y1, .03), 'floor')
st = (X0 + 3, Y1 - 9.5, X0 + 5.4, Y1 - 2.0); void = (-22, 21.5, 2, 33.5); M.slab(X0 + T, Y0 + T, X1 - T, Y1 - T, H1 - .3, H1, 'conc', [st, void], top='floor'); st2 = (X1 - 5.4, Y1 - 9.5, X1 - 3, Y1 - 2.0); M.slab(X0 + T, Y0 + T, X1 - T, Y1 - T, H2 - .3, H2, 'conc', [st2], top='roof')
M.stairs(X0 + 4.2, Y1 - 9.5, .03, H1, 2.3, 7.5, 0, 'conc', rail='black'); M.stairs(X1 - 4.2, Y1 - 9.5, H1, H2, 2.3, 7.5, 0, 'conc', rail='black'); a, b, c, d = void; M.rail([(a, b), (c, b), (c, d), (a, d), (a, b)], H1, 'paint'); a, b, c, d = st2; M.rail([(a, d), (a, b), (c, b), (c, d)], H2, 'black')
for x in np.linspace(X0 + 7, X1 - 7, 5):
    for y in (21, 34): M.ibeam((x, y, 0), (x, y, H2 - .3), .3, .3, 'paint', solid=True)
for y in (21, 34): M.ibeam((X0 + T, y, H2 - .55), (X1 - T, y, H2 - .55), .25, .5, 'paint')
M.box(X0 + 14, 27, H2, X0 + 19, 32, H2 + 2.6, 'brick', top='roof'); M.box(-2, 22, H2, 1, 25, H2 + 1.3, 'sheet'); M.cyl(-14, 30, H2, H2 + 2.2, .7, 'sheet', n=14); M.cyl(-10.5, 30, H2, H2 + 1.7, .5, 'sheet', n=14)
for x, y, h in ((-17, 24, 2.1), (-9, 30, 1.6), (-3, 25, 2.4)): M.box(x - 1.6, y - 1, .03, x + 1.6, y + 1, .3, 'conc'); M.box(x - 1.3, y - .8, .3, x + 1.3, y + .8, h, 'blue'); M.cyl(x + .5, y, h, h + .7, .35, 'steel'); M.tube([(x - .8, y, h - .2), (x - .8, y, H1 + 3), (x - .8, 36, H1 + 3)], .12, 'rust')
M.lamp(-10, 27, 9.2, (1, .74, .45), 900, .4); M.lamp(-28, 24, 4.2, (1, .74, .45), 260, .3); M.lamp(8, 28, 4.2, (1, .74, .45), 260, .3)
M.ladder(X0 - .3, 21, 0, H2, 270, 'paint', cage=True)
# ---- south: loading warehouse in sheet metal
X0, X1, Y0, Y1, H = -16, 36, -38, -18, 7.0; W = X1 - X0
facade(M, (X1, Y1), (X0, Y1), 0, H + .9, .25, 'sheet', spread(W, 6, 3, 4.6, 6.2, 3), 'black', 'sheet2', 'steel', glass=.6, nx=4, nz=2, doors=[(4, 8, 1.1, 4.2), (24, 28, 1.1, 4.2), (43, 47, 1.1, 4.2)])
facade(M, (X0, Y0), (X1, Y0), 0, H + .9, .25, 'sheet', spread(W, 6, 3, 4.6, 6.2, 3), 'black', 'sheet2', 'steel', glass=.8, nx=4, nz=2, doors=[(20, 23, 0, 3.4)])
facade(M, (X1, Y0), (X1, Y1), 0, H + .9, .25, 'sheet', [], 'black', 'sheet2', 'steel', doors=[(8, 12, 0, 4)]); facade(M, (X0, Y1), (X0, Y0), 0, H + .9, .25, 'sheet', [(3, 6, 1.4, 3.2)], 'black', 'sheet2', 'steel', doors=[(9, 12, 0, 3.4)])
M.quad((X0, Y0, .03), (X1, Y0, .03), (X1, Y1, .03), (X0, Y1, .03), 'slab'); M.slab(X0 + .25, Y0 + .25, X1 - .25, Y1 - .25, H - .25, H, 'sheet2', [], top='roof', bot='sheet2')
M.box(X0, Y1 + 0, 0, X1, Y1 + 2.4, 1.1, 'conc', top='slab'); M.stairs(X0 + 1, Y1 + 4.0, 0, 1.1, 2, 1.6, 180, 'conc'); M.stairs(X1 - 1.2, Y1 + 4.0, 0, 1.1, 2, 1.6, 180, 'conc'); M.stairs(X0 + 5.7, Y1 - 2.2, .03, 1.1, 4, 1.9, 0, 'conc'); M.stairs(X0 + 26, Y1 - 2.2, .03, 1.1, 4, 1.9, 0, 'conc'); M.stairs(X0 + 45.4, Y1 - 2.2, .03, 1.1, 4, 1.9, 0, 'conc')
for x in np.linspace(X0 + 6, X1 - 6, 6): M.ibeam((x, -28, 0), (x, -28, H - .25), .3, .3, 'paint', solid=True); M.ibeam((x, Y0 + .3, H - .5), (x, Y1 - .3, H - .5), .2, .45, 'paint')
for x in (X0 + 3, X0 + 11, X0 + 20, X0 + 30, X0 + 40): M.box(x, Y1 + 2.4, .5, x + .6, Y1 + 2.6, .95, 'black')
M.box(X0, Y1, 4.7, X1, Y1 + 2.9, 4.85, 'sheet2'); 
for x in np.linspace(X0 + .5, X1 - .5, 8): M.beam((x, Y1 + 2.8, 4.7), (x, Y1, 6.2), .06, .06, 'black')
M.ladder(X1 + .3, -34, 0, H, 90, 'paint', cage=True); M.ladder(X0 - .3, -22, 0, H, 270, 'paint', cage=True)
M.box(2, -33, H, 7, -29, H + 1.5, 'sheet'); M.box(18, -27, H, 21, -24, H + 1.3, 'sheet2'); M.cyl(28, -32, H, H + 1.6, .8, 'sheet', n=14); sandbags(M, 0, -19.3, H, 0, 5, 3); sandbags(M, 25, -19.3, H, 0, 5, 3)
for x, y in ((-8, -24), (-3, -33), (10, -25), (14, -34), (22, -32), (30, -26)):
    for i in range(int(R.integers(2, 5))): pallet(M, x, y, .03 + i * .135, R.normal(0, 4))
    M.prop('wooden_crate_02', x, y, .03 + .135 * 4, R.uniform(0, 90), 1.3, tris=500); M.prop('cardboard_box_01', x + 1.4, y + .3, .03, R.uniform(0, 90), 1.4, tris=300)
M.lamp(-6, -28, 6, (.95, .9, .8), 520, .3); M.lamp(10, -28, 6, (.95, .9, .8), 520, .3); M.lamp(26, -28, 6, (.95, .9, .8), 520, .3)
# ---- pipe bridge over the tracks, from the hall's upper floor to the warehouse roof
bx, bz = 20.5, 7.0; M.box(bx - 1.2, -18, bz - .12, bx + 1.2, 18.6, bz, 'grate'); 
for s in (-1.2, 1.2): M.ibeam((bx + s, -18, bz - .3), (bx + s, 18.6, bz - .3), .16, .4, 'rust')
M.rail([(bx - 1.2, -18), (bx - 1.2, 18.6)], bz, 'paint'); M.rail([(bx + 1.2, 18.6), (bx + 1.2, -18)], bz, 'paint')
for y in (-12.5, 12.5):
    for s in (-1.2, 1.2): M.box(bx + s - .15, y - .15, 0, bx + s + .15, y + .15, bz - .5, 'rust')
    M.beam((bx - 1.2, y, 1), (bx + 1.2, y, 6), .1, .1, 'rust'); M.beam((bx + 1.2, y, 1), (bx - 1.2, y, 6), .1, .1, 'rust')
for k, r in ((.5, .22), (0, .16), (-.5, .28)): M.tube([(bx + k, -18, bz - .95), (bx + k, 18, bz - .95)], r, 'tank' if k else 'rust', n=10)
# tower at the bridge's north end with stairs down
M.box(18, 18.6, bz - .25, 25, 24, bz, 'conc', top='grate'); [M.box(x - .2, y - .2, 0, x + .2, y + .2, bz - .25, 'rust') for x in (18.3, 24.7) for y in (19, 23.7)]; M.rail([(18, 18.6), (18, 24), (22.4, 24)], bz, 'paint'); M.rail([(25, 24), (25, 18.6), (21.7, 18.6)], bz, 'paint'); M.stairs(23.7, 33.4, 0, bz, 2.4, 9.4, 180, 'grate', 'rust', 'paint')
# ---- east: tank farm
tank(M, 44, 25, 4.2, 9, 'tank', ladder=200); tank(M, 54, 32, 4.2, 9, 'sheet', ladder=None); tank(M, 54.5, 20.5, 3.4, 6, 'tank', ladder=180); M.box(47, 26.6, 8.8, 51.2, 28.4, 9, 'grate'); M.rail([(47.2, 28.4), (50.6, 30.6)], 9, 'paint', solid=False)
for y in (18, 16.6): M.tube([(34, y, .8), (60, y, .8)], .25, 'rust', n=10, solid=True)
M.wall((39, 13.8), (62, 13.8), 0, .9, .3, 'conc'); 
# ---- west: gatehouse, two floors with balcony
X0, X1, Y0, Y1 = -60, -46, -38, -24
for a, b, dr, up in (((X0, Y0), (X1, Y0), [], 1), ((X1, Y0), (X1, Y1), [(5.5, 7.1, 0, 2.4)], 1), ((X1, Y1), (X0, Y1), [(3, 4.6, 0, 2.4)], 1), ((X0, Y1), (X0, Y0), [], 1)): facade(M, a, b, 0, 7.6, .35, 'brick', spread(14, 3, 1.8, 4.6, 6.2, 1.6) + [w for w in spread(14, 3, 1.8, 1.1, 2.7, 1.6) if not any(d[0] < w[1] and d[1] > w[0] for d in dr)], 'black', 'trim', 'trim', glass=.3, nx=2, nz=2, doors=dr)
M.quad((X0, Y0, .03), (X1, Y0, .03), (X1, Y1, .03), (X0, Y1, .03), 'floor'); hs = (X0 + .6, Y0 + 2, X0 + 2.4, Y0 + 7); M.slab(X0 + .35, Y0 + .35, X1 - .35, Y1 - .35, 3.3, 3.55, 'conc', [hs], top='floor'); M.slab(X0 + .35, Y0 + .35, X1 - .35, Y1 - .35, 6.75, 7.0, 'conc', [], top='roof'); M.stairs(X0 + 1.5, Y0 + 2, .03, 3.55, 1.7, 5, 0, 'conc', rail='black'); M.ladder(X1 + .3, -26, 0, 7.0, 90, 'paint'); sandbags(M, -48, -24.6, 7.0, 0, 4, 3); M.lamp(-53, -31, 2.9, (1, .8, .55), 120)
# ---- container yards
for x, y, z, r, c in ((-52, 20, 0, 0, 'ct_blue'), (-52, 22.6, 0, 0, 'ct_red'), (-52, 21.4, 2.59, 4, 'ct_green'), (-45, 30, 0, 90, 'ct_yel'), (-48, 30.5, 0, 90, 'ct_grey'), (-46.4, 30.5, 2.59, 88, 'ct_red'), (-46.6, 30.4, 5.18, 92, 'ct_blue'), (46, -22, 0, 0, 'ct_red'), (46, -24.7, 0, 0, 'ct_yel'), (47, -23, 2.59, -3, 'ct_blue'), (54, -32, 0, 90, 'ct_green'), (57, -32, 0, 90, 'ct_grey'), (55.4, -32, 2.59, 90, 'ct_red'), (43, -34, 0, 12, 'ct_grey'), (-26, -28, 0, 90, 'ct_green'), (-29, -30, 0, 85, 'ct_blue')): container(M, x, y, z, r, c)
container(M, -38, -16.8, 0, 0, 'ct_red', open=True); container(M, 41, 8.9, 0, 180, 'ct_grey', open=True)
M.ladder(-48.7, 20, 0, 2.59, 90, 'paint'); M.ladder(-49.0, 21.9, 2.59, 5.18, 90, 'paint'); M.ladder(49.35, -24.7, 0, 2.59, 90, 'paint'); M.ladder(50.4, -22.9, 2.59, 5.18, 90, 'paint'); M.ladder(-45, 26.6, 0, 2.59, 0, 'paint'); M.ladder(-46.4, 27.1, 2.59, 5.18, 0, 'paint')
# ---- loose cover
for x, y, r in ((-30, 12, 5), (-6, 12.6, -8), (24, 12.2, 90), (38, -12, 0), (-22, -12.4, 8), (6, -12, -4), (-46, 11, 80), (52, 11, 100), (-54, -12, 84), (0, 9.2, 0), (28, 9.4, 3)): M.prop('concrete_road_barrier_02', x, y, 0, r, 1.0, tris=500, tex=1024); M.prop('concrete_road_barrier_02', x + 1.75 * math.cos(math.radians(r)), y + 1.75 * math.sin(math.radians(r)), 0, r + 4, 1.0, tris=500, tex=1024)
for x, y, n in ((-14, -14.6, 3), (12, 15, 4), (37, 16, 3), (-40, 13, 3), (-58, 6, 2), (59, -8, 3), (33, -13.4, 2), (-19, 14.6, 2)):
    for i in range(n): M.prop('barrel_03' if R.random() < .5 else 'Barrel_01', x + R.uniform(-.8, .8) + (i % 2) * .5, y + i * .62 - .6, 0, R.uniform(0, 360), 1, tris=420, tint=(1, 1, 1))
for x, y, r in ((-20, 15.2, 10), (9, -14.8, 80), (-42, -20, 30), (39.5, 20, 0), (-56, 14, 40), (31, 14.8, 15)): M.prop('wooden_military_crate', x, y, 0, r, 1.15, tris=700); M.prop('old_military_crate', x + .3, y + 1.1, 0, r + 20, 1.1, tris=600)
for x, y, r in ((14.8, 26, 270), (-16.6, -30, 90), (37, -29, 90)): M.prop('utility_box_02', x, y, 0, r, 1.35, tris=350)
for x, y in ((-33, -13), (15, 9.5), (50, 6), (-50, 9)):
    for i in range(4): M.prop('old_tyre', x + R.uniform(-.08, .08), y + R.uniform(-.08, .08), .12 + i * .23, 40, 1.2, tris=260, tilt=(90, 0))
M.prop('covered_car', -36, 13.2, 0, 88, 1.15, tris=1800, tex=1024); M.prop('covered_car', 10, -16.2, 0, 95, 1.0, tris=1800, tex=1024, col=None); M.prop('portable_generator', -46.6, -20, 0, 20, 1.3, tris=900)
for x, y, r in ((-44, -12, 0), (-4, 15.6, 180), (40, 12, 0), (30, -14, 180)): lamppost(M, x, y, 7.5, r)
# ---- perimeter and beyond
for a, b in (((-64, 46), (-64, 9)), ((-64, -9), (-64, -46)), ((64, -46), (64, -9)), ((64, 9), (64, 46)), ((-64, -46), (64, -46)), ((64, 46), (-64, 46))): M.wall(b, a, 0, 3.6, .3, 'brick', cap='trim'); 
for x in (-64, 64): container(M, x, 0, 0, 90, 'ct_red'); container(M, x, 0, 2.59, 90, 'ct_grey'); container(M, x, 6.2, 0, 90, 'ct_blue'); container(M, x, -6.2, 0, 90, 'ct_green'); container(M, x, 6.2, 2.59, 90, 'ct_yel'); container(M, x, -6.2, 2.59, 90, 'ct_blue')
for x, y, r, h in ((-20, 58, 2.6, 46), (32, 70, 2.2, 38)): M.cyl(x, y, 0, h, r, 'brick', r1=r * .62, n=20, dens=.35); M.cyl(x, y, h - 1.5, h - .6, r * .7, 'trim', n=20, dens=.3)
def shed(x, y, w, d, h, m, rot=0): M.push(x, y, 0, rot); M.box(-w / 2, -d / 2, -2, w / 2, d / 2, h, m, top='roof', dens=.22); [M.box(-w / 2 + k * (w - 3) / max(1, int(w / 6)) + .5, -d / 2 - .03, z, -w / 2 + k * (w - 3) / max(1, int(w / 6)) + 2.6, -d / 2, z + 1.9, 'glass', solid=False, dens=.15, hide=False) for k in range(int(w / 6) + 1) for z in np.arange(1.2, h - 2.4, 3.6)]; M.pop()
for q in ((-60, 84, 60, 22, 14, 'brick', 4), (24, 92, 44, 26, 19, 'brick', -3), (86, 76, 40, 24, 11, 'sheet', -20), (110, 20, 26, 60, 13, 'brick', -90), (112, -50, 40, 30, 9, 'sheet', -80), (-110, 40, 40, 30, 12, 'sheet2', 90), (-116, -30, 50, 24, 17, 'brick', 90), (40, -92, 56, 24, 13, 'brick', 180), (-104, -96, 46, 26, 15, 'brick', 150), (108, -110, 50, 26, 18, 'brick', 210)): shed(*q)
tank(M, 84, 44, 9, 15, 'sheet', rails=False); tank(M, -92, 78, 8, 13, 'tank', rails=False)
# career perch: roof across the street
M.box(-40, -116, 0, -8, -92, 24, 'brick', top='roof', dens=.25); M.wall((-8, -92), (-40, -92), 24, 24.75, .4, 'brick', cap='trim'); M.mark('perch', (-24, -92.9, 24))
for x, y, yaw in ((-60, -18, -90), (-60, -14, -90), (-60, 12, -90), (-60, 16, -90), (-57, -8.5, -90), (-61, 9, -90), (-58, -20, -90), (-56, 26, -90)): M.spawn('a', x, y, 0, yaw); M.spawn('b', -x, -y + 0, 0, yaw + 180)
if __name__ == '__main__': bake(M, quick='-q' in sys.argv)
