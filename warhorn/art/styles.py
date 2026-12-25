"""Six ways of building: west (English), med (Spanish), steppe (Huns, Mongols), mid (Persians, Turks), east (Chinese), north (Vikings)."""
from kit import *
class Style: pass
STYLES = ['west', 'med', 'steppe', 'mid', 'east', 'north']
def style(name):
    standard(); S = Style(); S.name = name; S.frame = False; S.arch = True; S.w, S.l = .075, .11; S.pitch = .5; S.kind = 'slate'
    if name == 'west':
        mat('wall', 'white_rough_plaster', (1.0, .93, .80), .5, .2, grime=.35); mat('base', 'medieval_wall_01', (1, .97, .9), 1.1, .5); mat('fort', 'medieval_wall_02', (1.5, 1.44, 1.34), .75, .6, grime=.25, sat=.8, val=1.25); mat('trim', 'medieval_blocks_05', (1.05, 1.02, .95), 1.5, .2, vary=.15); mat('roof', tint=(.20, .125, .085), vary=.5, rough=.8); mat('roof2', tint=(.12, .15, .19), vary=.4, rough=.6); S.frame = True; S.pitch = .85; S.arch = True
    if name == 'med':
        mat('wall', 'worn_plaster_wall', (1.3, 1.17, .97), .6, .3, grime=.3, sat=.8, val=1.15); mat('base', 'castle_wall_slates', (1.05, .98, .85), .9, .6); mat('fort', 'castle_wall_slates', (1.12, 1.04, .9), .8, .7, grime=.25); mat('trim', 'medieval_blocks_05', (1.15, 1.02, .85), 1.5, .2, vary=.15); mat('roof', 'clay_roof_tiles_02', (1.05, .82, .58), 1.2, 0, vary=.45, val=1.1, sat=.8); mat('roof2', 'clay_roof_tiles_02', (.62, .52, .42), 1.2, 0, vary=.4, sat=.5); S.kind = 'barrel'; S.pitch = .48
    if name == 'steppe':
        mat('wall', 'raw_plank_wall', (1.0, .82, .62), .9, .4, vary=.1, grime=.3); mat('base', 'rustic_stone_wall_02', (1, .95, .85), 1, .5); mat('fort', 'rustic_stone_wall_02', (1.05, .96, .84), .7, .7, grime=.25); mat('trim', 'dark_wood', (1.1, .85, .6), 1.4, .2, vary=.2); mat('roof', 'thatch_roof_angled', (1.75, 1.25, .72), 1.3, .4, vary=.3, val=1.25); mat('roof2', tint=(.30, .15, .08), vary=.3); mat('felt', 'white_rough_plaster', (.92, .78, .56), .5, .25, vary=.12, sat=.6); mat('hide', tint=(.33, .20, .11), vary=.25); S.kind = 'thatch'; S.pitch = .6; S.w, S.l = .06, .13; S.arch = False
    if name == 'mid':
        mat('wall', 'clay_plaster', (1.45, 1.4, 1.22), .7, .25, grime=.3, val=1.3, sat=.75); mat('base', 'sandstone_blocks_05', (.85, .76, .62), .9, .4); mat('fort', 'sandstone_blocks_05', (1.12, 1.0, .82), .75, .5, grime=.2); mat('trim', 'sandstone_blocks_05', (1.2, 1.12, .95), 1.5, .2, vary=.12); mat('roof', tint=(.035, .21, .25), vary=.35, rough=.42); mat('roof2', tint=(.42, .28, .15), vary=.3); mat('floor2', 'clay_plaster', (1.25, 1.15, .95), .9, .2, val=1.15, sat=.8); mat('blue', tint=(.03, .13, .33), vary=.4, rough=.3); mat('domeskin', tint=(.035, .21, .25), rough=.42); S.pitch = .3; S.w = .06
    if name == 'east':
        mat('wall', 'white_plaster_02', (.98, .93, .84), .6, .2, grime=.3); mat('base', 'stone_block_wall', (1, .97, .92), .9, .4); mat('fort', 'medieval_blocks_06', (.95, .95, .95), .8, .5, grime=.25, sat=.6); mat('trim', tint=(.36, .055, .03), vary=.15, rough=.5); mat('roof', tint=(.085, .125, .115), vary=.45, rough=.45); mat('roof2', tint=(.50, .30, .05), vary=.3, rough=.4); mat('white', tint=(.75, .70, .62)); S.kind = 'barrel'; S.pitch = .5; S.arch = False
    if name == 'north':
        mat('wall', 'wood_trunk_wall', (1.0, .80, .60), 1.0, .5, vary=.1, grime=.3); mat('base', 'old_stone_wall', (.95, .95, .92), 1, .5); mat('fort', 'old_stone_wall', (.98, .98, .96), .75, .7, grime=.25, sat=.7); mat('trim', 'dark_wood', (1.2, .82, .55), 1.4, .2, vary=.2); mat('roof', 'wood_planks_grey', (.85, .72, .58), 2, .2, vary=.45); mat('roof2', 'thatch_roof_angled', (1.6, 1.25, .75), 1.3, .5, vary=.3, val=1.2); mat('turf', 'leafy_grass', (.9, 1.1, .6), 1.0, .4); S.pitch = 1.05; S.w, S.l = .07, .11; S.arch = False
    return S

def skirt(s, m, x, y, z0, a0, b0, z1, a1, b1, w, l, kind):
    """four sloping panels from a big rectangle to a smaller one above it"""
    c = lambda a, b, z: [(x - a / 2, y - b / 2, z), (x + a / 2, y - b / 2, z), (x + a / 2, y + b / 2, z), (x - a / 2, y + b / 2, z)]; P, Q = c(a0, b0, z0), c(max(a1, .004), max(b1, .004), z1)
    for i in range(4): s.tiles(m, P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i], w, l, kind)
def pagoda(s, S, x, y, z, a, b, h, over=.2, m='roof', top=True):
    """A Chinese roof: shallow at the eaves, steep above, with corners that turn up."""
    A, B = a + over * 2, b + over * 2; k = min(a, b); sg = max(a, b) - k; w = .062
    s.box('trim', x, y, z - .05, a + over * .9, b + over * .9, .05); s.box('trim', x, y, z - .015, A - .05, B - .05, .02)
    skirt(s, m, x, y, z + .015, A, B, z + h * .30, a * .92 - .02, b * .92 - .02, w, .1, 'barrel')
    e = .004; ra, rb = (sg + k * .22, e) if a >= b else (e, sg + k * .22); skirt(s, m, x, y, z + h * .30, a * .93, b * .93, z + h, ra, rb, w, .1, 'barrel')
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = [(x + sx * (A / 2 + .035), y + sy * (B / 2 + .035), z + .11), (x + sx * A / 2 * .96, y + sy * B / 2 * .96, z + .055), (x + sx * a * .47, y + sy * b * .47, z + h * .32), (x + sx * ra / 2, y + sy * rb / 2, z + h + .015)]
            for i in range(3): s.rod(m, p[i], p[i + 1], .026 if i else .018, .03, 7, .35)
            s.ball('roof2', *p[0], .026, 6)
    if top:
        q = [(x - ra / 2, y, z + h + .03), (x + ra / 2, y, z + h + .03)] if a >= b else [(x, y - rb / 2, z + h + .03), (x, y + rb / 2, z + h + .03)]; s.rod(m, *q, .04, None, 8, .3)
        for e in q: s.box('roof2', e[0], e[1], e[2] - .02, .05, .05, .13, top=.5)
def dome(s, x, y, z, r, m='roof', drum=.12, n=20, onion=0., tip=True, dm='wall'):
    s.cyl(dm, x, y, z, r * 1.02, drum, n); s.lathe('trim', x, y, z + drum - .03, [(r * 1.07, 0), (r * 1.07, .035)], n); k = 10; f = lambda t: math.cos(t * math.pi / 2) ** (.82 if onion else 1) * (1 + onion * math.sin(math.pi * min(1, t * 1.6)))
    s.lathe('domeskin' if m == 'roof' else m, x, y, z + drum, [(max(.004, r * f(i / k)), r * (1.12 + onion) * math.sin(i / k * math.pi / 2)) for i in range(k + 1)], n * 2, .5); s.smooth.add('domeskin')
    for i in range(n): # ribs catch the light
        a = 2 * math.pi * i / n; pts = [(x + math.cos(a) * r * f(j / 6) * 1.006, y + math.sin(a) * r * f(j / 6) * 1.006, z + drum + r * (1.12 + onion) * math.sin(j / 6 * math.pi / 2)) for j in range(6)]; [s.rod(m, pts[j], pts[j + 1], .008, None, 4, .85 if i % 2 else .1) for j in range(5)]
    if tip: h = z + drum + r * (1.12 + onion); s.rod('gold', (x, y, h - .02), (x, y, h + .16), .012, .004); s.ball('gold', x, y, h + .05, .025, 7)
def thatch(s, m, a, b, c, d, layers=4):
    """a thick straw slope in steps, with straws along the edge"""
    a, b, c, d = (R3(*p) for p in (a, b, c, d)); nr = np.cross(b - a, d - a); nr /= np.linalg.norm(nr); r = s.r
    for i in range(layers):
        t0, t1 = i / layers, min(1, (i + 1.25) / layers); o0, o1 = nr * .06, nr * .028; P = [a + (d - a) * t0 + o0, b + (c - b) * t0 + o0, b + (c - b) * t1 + o1, a + (d - a) * t1 + o1]; s.slab(m, P, .05, r.uniform(.25, .75)); n = int(np.linalg.norm(P[1] - P[0]) / .016); up = (P[3] - P[0]) / np.linalg.norm(P[3] - P[0])
        for j in range(n): q = P[0] + (P[1] - P[0]) * (j + r.random()) / n - nr * .012 - up * r.uniform(.0, .035); w = (P[1] - P[0]) / np.linalg.norm(P[1] - P[0]) * .012; L = r.uniform(.07, .16); s.poly(m, [q - w, q + w, q + w * .7 + up * L + nr * .02, q - w * .7 + up * L + nr * .02], r.random())
def roof(s, S, x, y, z, a, b, axis='x', ends=True, h=None, over=None, m='roof', hip=False):
    k = b if axis == 'x' else a; h = h or k / 2 * S.pitch * (1 if S.name != 'mid' else 1)
    if S.name == 'mid':
        s.box('floor2', x, y, z - .02, a, b, .05); s.box('trim', x, y, z + .03, a + .06, b + .06, .035)
        t = .05; [s.box('wall', x + ox, y + oy, z + .06, w, d, .1) for ox, oy, w, d in ((a / 2 - t / 2, 0, t, b), (-a / 2 + t / 2, 0, t, b), (0, b / 2 - t / 2, a, t), (0, -b / 2 + t / 2, a, t))]; s.box('floor2', x, y, z + .05, a - .02, b - .02, .02); return
    if S.name == 'east': pagoda(s, S, x, y, z, a, b, h * 1.25, over or .15, m); return
    if S.kind == 'thatch' or m == 'roof2' and S.name == 'north':
        o = over or .12; s.push((x, y, z), None if axis == 'x' else rot('z', math.pi / 2)); A, B = (a / 2, b / 2) if axis == 'x' else (b / 2, a / 2); dz = h / B * o
        for q in (0, math.pi): s.push(M=rot('z', q)); thatch(s, m, (-A - o, -B - o, -dz), (A + o, -B - o, -dz), (A + o, 0, h), (-A - o, 0, h)); s.poly('wall', [(A, -B, -.01), (A, B, -.01), (A, 0, h)]); s.pop()
        s.rod(m, (-A - o, 0, h + .05), (A + o, 0, h + .05), .06, None, 8, .3); [s.rod('timber', (t, -.13, h - .06), (t, .06, h + .16), .014) or s.rod('timber', (t, .13, h - .06), (t, -.06, h + .16), .014) for t in np.linspace(-A * .85, A * .85, 4)]; s.pop(); return
    if hip: s.hip(m, x, y, z, a, b, h, over or .1, S.kind, S.w, S.l); return
    s.gable(m, 'wall' if ends else None, x, y, z, a, b, h, over or .09, axis, S.kind, S.w, S.l, end='timber' if S.name in ('west', 'north') else None)
    if S.name == 'north': # carved beasts on the gables
        s.push((x, y, z), None if axis == 'x' else rot('z', math.pi / 2)); A = (a if axis == 'x' else b) / 2 + .09
        for sg in (1, -1): s.rod('timber', (sg * (A - .02), 0, h - .02), (sg * (A + .06), 0, h + .15), .026, .02); s.rod('timber', (sg * (A + .06), 0, h + .15), (sg * (A + .15), 0, h + .17), .024, .01)
        s.pop()
def frames(s, x, y, z, a, b, h, side, n=None):
    """dark timbers in a plastered wall"""
    L = b if side == 'x' else a; s.face(*((x + a / 2, y, z) if side == 'x' else (x, y + b / 2, z)), side); n = n or max(2, round(L / .34)); w = .032
    for t in (0, h - w): s.box('timber', 0, t + w / 2, -.01, L, w, .028)
    for i in range(n + 1): s.box('timber', -L / 2 + L * i / n, h / 2, -.01, w, h, .03)
    for i in range(n):
        if s.r.random() < .5: p, q = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n; sg = s.r.random() < .5; s.beam('timber', (p if sg else q, 0, .008), (q if sg else p, h, .008), w * .85, .025)
    s.pop()
def opening(s, S, x, y, z, side, w, h, door=True, big=False):
    if S.name == 'mid': # a pointed arch in a tall frame
        s.face(x, y, z, side); s.box('trim', 0, h * .58, -.012, w * 1.5, h * 1.18, .03); P = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .62), (w * .33, h * .82), (0, h), (-w * .33, h * .82), (-w / 2, h * .62)]; s.poly('dark', [(p, q, .024) for p, q in P]); s.box('blue', 0, h * 1.12, 0, w * 1.4, h * .07, .025); door and s.poly('wood', [(p * .85, q * .96, .028) for p, q in P]); s.pop()
    else: s.arch('dark', 'trim', x, y, z, side, w, h, round=S.arch, door='wood' if door else None)
def win(s, S, x, y, z, side, w=.12, h=.19):
    if S.name in ('mid',): s.arch('dark', 'trim', x, y, z, side, w * .8, h * 1.1, frame=.02)
    elif S.name == 'east': s.window('dark', 'trim', x, y, z, side, w * 1.3, h, bars=True)
    else: s.window('dark', 'timber' if S.name != 'med' else 'trim', x, y, z, side, w, h, shut='wood' if s.r.random() < .6 else None, bars=S.name == 'west')
def block(s, S, x, y, a, b, h, z=0., axis='x', wins='xy', floors=1, door=None, rf=True, band=True, hip=False, rh=None, frame=None):
    """One plain building in the style: walls, base, windows, roof. door: 'x' or 'y'"""
    if S.name == 'steppe' and 0: pass
    s.box('wall', x, y, z, a, b, h); s.box('base', x, y, z, a + .04, b + .04, .13 if z == 0 else .0001)
    if S.name == 'east':
        for i in range(3): s.box('trim', x + a / 2, y + b * (i / 2 - .5) * .98, z, .05, .05, h); s.box('trim', x + a * (i / 2 - .5) * .98, y + b / 2, z, .05, .05, h)
    if S.name in ('north', 'steppe'):
        for p in ((a / 2, b / 2), (a / 2, -b / 2), (-a / 2, b / 2)): s.box('timber', x + p[0], y + p[1], z, .07, .07, h)
    if (S.frame if frame is None else frame): frames(s, x, y, z + (.13 if z == 0 else 0), a, b, h - (.13 if z == 0 else 0), 'x'); frames(s, x, y, z + (.13 if z == 0 else 0), a, b, h - (.13 if z == 0 else 0), 'y')
    fh = h / floors
    for f in range(floors):
        for side in wins:
            L = b if side == 'x' else a; n = max(1, round(L / .5))
            for i in range(n):
                u = -L / 2 + L * (i + .5) / n
                if door == side and f == 0 and i == n // 2: continue
                p = (x + a / 2, y + u) if side == 'x' else (x + u, y + b / 2); win(s, S, *p, z + fh * f + fh * .42, side, h=min(.2, fh * .38))
    if door:
        L = b if door == 'x' else a; n = max(1, round(L / .5)); u = -L / 2 + L * (n // 2 + .5) / n; opening(s, S, *((x + a / 2, y + u) if door == 'x' else (x + u, y + b / 2)), z, door, .24, min(.5, h * .8))
    if band: s.box('team', x, y, z + h - .1, a + .016, b + .016, .05, v=.5)
    if rf: roof(s, S, x, y, z + h, a, b, axis, hip=hip, h=rh)
def yurt(s, x, y, r, h=.5):
    s.cyl('felt', x, y, 0, r, h, 26); s.lathe('felt', x, y, h, [(r * 1.05, -.02), (r * .98, .05), (r * .55, r * .42), (r * .16, r * .55)], 26, .7); s.lathe('team', x, y, h - .08, [(r * 1.015, 0), (r * 1.015, .055)], 26, cap=False); s.lathe('hide', x, y, h * .32, [(r * 1.012, 0), (r * 1.012, .03)], 26, cap=False); s.lathe('timber', x, y, h + r * .52, [(r * .2, 0), (r * .2, .05)], 12); s.cyl('dark', x, y, h + r * .55, r * .14, .035, 10)
    for i in range(14): a = 2 * math.pi * i / 14; s.rod('hide', (x + math.cos(a) * r * 1.0, y + math.sin(a) * r * 1.0, h), (x + math.cos(a) * r * .2, y + math.sin(a) * r * .2, h + r * .54), .009, None, 4)
    s.push((x, y, 0), rot('z', math.radians(12))); s.box('timber', r * .97, 0, 0, .09, .3, .42); s.box('hide', r * .99, 0, 0, .1, .22, .36, v=.9); s.pop()
def turret(s, S, x, y, r, h, z=0, flag=True, cone=True, fl=None):
    """a round or square tower for castles and gates, with its style's own top"""
    if S.name in ('west', 'north'):
        s.cyl('fort', x, y, z, r, h, 24, top=.95); s.lathe('trim', x, y, z + h - .12, [(r * .96, 0), (r * 1.12, .1), (r * 1.12, .14)], 24)
        if cone: s.ringmerlons('fort', x, y, z + h, r * 1.12, max(8, int(r * 26))); s.cyl('wall' if S.name == 'west' else 'trim', x, y, z + h, r * .86, .16, 20); s.cone('roof2' if S.name == 'west' else 'roof', x, y, z + h + .16, r * 1.08, r * (2.1 if S.name == 'west' else 1.6), 22); tz = z + h + .16 + r * (2.1 if S.name == 'west' else 1.6); s.rod('gold', (x, y, tz - .03), (x, y, tz + .1), .01)
        else: s.ringmerlons('fort', x, y, z + h, r * 1.12, max(8, int(r * 26))); s.cyl('base', x, y, z + h - .02, r, .05, 20)
        for a in (.35, 1.2): s.push((x + math.cos(a) * r * .975, y + math.sin(a) * r * .975, z + h * .62), rot('z', a)); s.box('dark', 0, 0, 0, .025, .035, .15); s.pop()
    elif S.name == 'east':
        s.box('fort', x, y, z, r * 2, r * 2, h * .8, top=.88); s.box('trim', x, y, z + h * .8, r * 1.95, r * 1.95, .05); s.box('wall', x, y, z + h * .8 + .05, r * 1.6, r * 1.6, h * .2 + .06); win(s, S, x + r * .8, y, z + h * .8 + .1, 'x', .14, .13); win(s, S, x, y + r * .8, z + h * .8 + .1, 'y', .14, .13); pagoda(s, S, x, y, z + h + .1, r * 1.7, r * 1.7, r * .95, .13)
    else:
        s.box('fort', x, y, z, r * 2, r * 2, h, top=.94); s.corbels('trim', x, y, z + h, r * 1.88, r * 1.88); s.box('fort', x, y, z + h, r * 2.12, r * 2.12, .1); s.merlons('fort', x, y, z + h + .1, r * 2.12, r * 2.12, cap='trim' if S.name != 'steppe' else None); s.slit('dark', x + r * .96, y, z + h * .6, 'x'); s.slit('dark', x, y + r * .96, z + h * .6, 'y')
        if S.name == 'steppe' and cone:
            for p in ((1, 1), (1, -1), (-1, 1), (-1, -1)): s.box('timber', x + p[0] * r * .8, y + p[1] * r * .8, z + h + .1, .06, .06, .42)
            s.hip('roof2', x, y, z + h + .5, r * 1.9, r * 1.9, r * .9, .1, 'slate', .1, .1)
        if S.name == 'mid' and cone: s.cyl('wall', x, y, z + h + .1, r * .72, .2, 16); dome(s, x, y, z + h + .3, r * .66, drum=.03, n=14, onion=.12)
    if flag: s.flag('team', 'wood', x + r * .985, y, z + h * .9, 'x', min(.22, r * .75), min(.55, h * .35))
def yard(s, m, a, b, x=0, y=0, h=.012): pass  # the game paints the ground under buildings itself
def fence(s, p, q, h=.22, m='timber'):
    p, q = R3(*p, 0), R3(*q, 0); L = np.linalg.norm(q - p); n = max(1, round(L / .3))
    for i in range(n + 1): c = p + (q - p) * i / n; s.rod(m, c, c + (0, 0, h), .018)
    for t in (.45, .85): s.rod(m, p + (0, 0, h * t), q + (0, 0, h * t), .013)
def dummy(s, x, y): s.rod('timber', (x, y, 0), (x, y, .46), .02); s.rod('timber', (x, y - .16, .33), (x, y + .16, .33), .014); s.ball('straw', x, y, .3, .075, 8, sz=1.5); s.ball('straw', x, y, .5, .05, 8)
def target(s, x, y, side='x'):
    s.face(x, y, .32, side); s.lathe('straw', 0, 0, -.05, [(.17, 0), (.17, .07)], 18, .5)
    for i, (r, m) in enumerate((('.135', 'white2'), ('.09', 'team'), ('.045', 'red'))): s.lathe(m, 0, 0, .02 + i * .004, [(float(r), 0), (float(r), .004)], 18)
    s.pop(); s.rod('timber', (x - .05, y - .12, 0), (x, y - .05, .5), .014); s.rod('timber', (x - .05, y + .12, 0), (x, y + .05, .5), .014)
def rack(s, x, y, L=.5):
    s.rod('timber', (x, y - L / 2, 0), (x, y - L / 2, .3), .016); s.rod('timber', (x, y + L / 2, 0), (x, y + L / 2, .3), .016); s.rod('timber', (x, y - L / 2, .27), (x, y + L / 2, .27), .013)
    for i in range(5): o = y - L / 2 + L * (i + .5) / 5; s.rod('cutwood', (x + .1, o, 0), (x - .02, o, .52), .009); s.rod('iron', (x - .02, o, .52), (x - .045, o, .62), .016, .002)
def wheel(s, x, y, z, r, side='x', w=.05, m='wood'):
    s.face(x, y, z, side); s.lathe(m, 0, 0, -w / 2, [(r, 0), (r, w), (r * .8, w), (r * .8, 0), (r, 0)], 18, cap=False); s.lathe('iron', 0, 0, -w / 2, [(r * 1.02, .004), (r * 1.02, w - .004)], 18, cap=False); [s.beam(m, (math.cos(a) * r * .85, math.sin(a) * r * .85, 0), (-math.cos(a) * r * .85, -math.sin(a) * r * .85, 0), w * .5, .022) for a in (0, math.pi / 4, math.pi / 2, math.pi * .75)]; s.lathe('iron', 0, 0, -w * .7, [(r * .18, 0), (r * .18, w * 1.4)], 9); s.pop()
def extras(): mat('white2', tint=(.75, .72, .65)); mat('red', tint=(.45, .03, .02)); mat('fire', tint=(1, .32, .05), glow=5); mat('wheat', tint=(.62, .42, .12), leaf=True, vary=.3); mat('crop', tint=(.16, .27, .05), leaf=True, vary=.4); mat('rock', 'rock_face_03', (1, .97, .92), .9, .5, vary=.15); mat('ore', tint=(.95, .60, .10), rough=.3, metal=.85, vary=.2); mat('paving', 'stone_pathway_02', (1.0, .94, .84), .55, .4); mat('path', 'stony_dirt_path', (1.0, .92, .8), .5, .3); mat('awning', tint=(.62, .55, .42), vary=.1)
