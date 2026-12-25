"""Every unit, posed and photographed: 5 directions (the game mirrors the other 3), and for each a walk, an attack (or jobs), standing and falling.
usage: python units.py [name ...]   (writes OUT/units/NAME.png, NAME.m.png and NAME.json)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
cos, sin, pi, rad = math.cos, math.sin, math.pi, math.radians
H = .74                                            # how tall a person is, in tiles
DIRS = [45, 0, -45, -90, -135]                     # facing down, down-left, left, up-left and up on the screen
def lerp(a, b, t): return a + (b - a) * t
def keys(t, *k):
    """a value that moves through (time, value) pairs, easing between them"""
    for (t0, v0), (t1, v1) in zip(k, k[1:]):
        if t <= t1: u = max(0, min(1, (t - t0) / (t1 - t0) if t1 > t0 else 1)); u = u * u * (3 - 2 * u); return lerp(v0, v1, u)
    return k[-1][1]
def mats():
    reset(); standard(); lights((.24, .20, .13)); M = lambda n, c, **k: mat(n, tint=c, **k)
    M('skin', (.52, .29, .17)); M('skin2', (.30, .16, .09)); M('hair', (.10, .05, .025)); M('fair', (.42, .27, .09)); M('white', (.72, .68, .58)); M('brown', (.17, .09, .045)); M('tan', (.40, .27, .15)); M('boot', (.07, .04, .025)); M('green', (.09, .14, .05)); M('greyc', (.25, .25, .25)); M('red', (.42, .035, .025)); M('blue', (.05, .10, .28)); M('ochre', (.52, .30, .06))
    M('steel', (.50, .52, .56), metal=.75, rough=.38); M('mail', (.27, .28, .30), metal=.6, rough=.55); M('dsteel', (.16, .17, .19), metal=.6, rough=.45); M('bronze', (.62, .38, .12), metal=.8, rough=.4); M('hbay', (.20, .085, .035)); M('hblack', (.035, .028, .025)); M('hgrey', (.42, .41, .39)); M('hdun', (.40, .25, .11)); M('hwhite', (.66, .63, .57)); M('camel', (.46, .30, .14)); M('eleph', (.23, .215, .205), rough=.95); M('elephd', (.16, .15, .14)); M('ivory', (.80, .74, .60)); M('string', (.75, .70, .55)); M('wool', (.70, .65, .54), vary=.2); M('deer', (.33, .17, .07)); M('fire', (1, .36, .06), glow=6); M('paper', (.85, .35, .12), glow=.35); M('parch', (.72, .60, .38)); M('hide2', (.30, .19, .10)); M('fur', (.22, .15, .09), vary=.3)
def vec(p, o, side):
    """which way a limb points. p: 0 hangs down, 90 forward, 180 up. o: out to the side"""
    p, o = rad(p), rad(o); return R3(sin(p) * cos(o), side * sin(o), -cos(p) * cos(o))
class Pose:
    def __init__(s, **k): s.lean = 0; s.twist = 0; s.z = 0; s.x = 0; s.rl = (0, 0); s.ll = (0, 0); s.ra = (8, 12, 18); s.la = (8, 12, 18); s.head = 0; s.w = 90; s.wo = 0; s.draw = 0; s.fall = 0; s.fire = 0; s.kneel = 0; s.roll = 0; s.__dict__.update(k)

def person(s, k, p, seat=None):
    """k: what they wear and carry. seat: height of a saddle, if riding"""
    skin = k.get('skin', 'skin'); top = k.get('top', 'team'); leg = k.get('leg', 'brown'); boot = k.get('boot', 'boot'); arm = k.get('arm', top); fat = k.get('fat', 1.); hip = .47 + p.z if seat is None else seat
    s.push((p.x, 0, 0))
    if p.fall: s.push((0, 0, .06 * p.fall), rot('y', rad(-88 * p.fall)) @ rot('z', .3 * p.fall))
    for sd, l in ((-1, p.rl), (1, p.ll)):
        if seat is None: a, b = l; o = 4
        else: a, b, o = 62, -62, 42
        h = R3(0, sd * .055, hip); d1 = vec(a, o, sd); d2 = vec(a + b, o * (1 if seat is None else .15), sd); kn = h + d1 * .235; ft = kn + d2 * .215; s.rod(leg, h, kn, .062 * fat, .045, 8); s.rod(boot if k.get('tall', 1) else leg, kn, ft, .046, .036, 8); s.ball(leg, *kn, .046, 6); s.box(boot, ft[0] + .03, ft[1], max(ft[2] - .035, .0) if not p.fall else ft[2] - .03, .13, .062, .05)
    s.push((0, 0, hip), rot('y', rad(p.lean)) @ rot('z', rad(p.twist))); L = .30
    s.lathe(top, 0, 0, -.03, [(.082 * fat, 0), (.088 * fat, .06), (.10 * fat, .2), (.106 * fat, .27), (.05, .335)], 10, sx=.82, sy=1.18)
    sk = k.get('skirt', .14)
    if sk: s.lathe(k.get('skirtm', top), 0, 0, -.03 - sk, [((.115 if seat is None else .13) * fat + sk * .16, 0), (.088 * fat, sk + .03)], 10, sx=.95, sy=1.1, cap=False)
    s.lathe(k.get('belt', 'boot'), 0, 0, -.005, [(.094 * fat, 0), (.094 * fat, .03)], 10, sx=.84, sy=1.18)
    if k.get('chest'): s.lathe(k['chest'], 0, 0, .06, [(.095 * fat, 0), (.112 * fat, .13), (.112 * fat, .2), (.06, .25)], 10, sx=.88, sy=1.16)
    if k.get('sash'): s.beam(k['sash'], (.085, -.09, .27), (.085, .08, .02), .035, .02)
    if k.get('cape'): s.slab(k['cape'], [(-.09, -.11, .29), (-.17, -.15, -.24), (-.17, .15, -.24), (-.09, .11, .29)], .015)
    if k.get('quiver'): s.rod('hide2', (-.11, .02, .0), (-.13, -.07, .27), .034, .038, 8); [s.rod('white', (-.13 + .01 * i, -.07 + .012 * i, .27), (-.135 + .01 * i, -.08 + .012 * i, .34), .007, None, 4) for i in range(-1, 3)]
    if k.get('pack'): s.rod(k['pack'], (-.15, -.1, .2), (-.15, .1, .2), .05, None, 8)
    sh = .29; hands = []
    for sd, a in ((-1, p.ra), (1, p.la)):
        o = R3(0, sd * .125 * fat, sh - .02); d1 = vec(a[0], a[1], sd); el = o + d1 * .155; d2 = vec(a[0] + a[2], a[1] * (.4 if a[2] > 40 else 1) - (a[3] if len(a) > 3 else 0), sd); hd = el + d2 * .145; s.ball(k.get('pad', arm), *o, .058 * fat if k.get('pad') else .05, 7); s.rod(arm, o, el, .043, .036, 7); s.ball(arm, *el, .037, 6); s.rod(k.get('fore', arm), el, hd, .037, .028, 7); s.ball(k.get('glove', skin), *hd, .032, 6); hands.append((hd, d2))
    # head
    hz = .30; s.rod(skin, (0, 0, hz), (.01, 0, hz + .06), .034); hh = R3(.012, 0, hz + .115); s.push(hh, rot('y', rad(p.head))); s.ball(skin, 0, 0, 0, .068, 10, sz=1.15); s.ball(skin, .066, 0, -.01, .014, 5); hat(s, k.get('hat', 'hair'), k); s.pop()
    (rh, rd), (lh, ld) = hands; fwd = R3(cos(rad(p.lean)), 0, 0)
    wv = k.get('weapon'); q = rd; side = np.cross(q, (0, -1., 0)); side = side / max(1e-6, np.linalg.norm(side)); a = rad(p.w); wd = q * cos(a) + side * sin(a); wd = wd + R3(0, 1, 0) * sin(rad(p.wo)); wd /= np.linalg.norm(wd)
    if not (p.fall > .3 and wv in ('spear', 'pike', 'lance')): weapon(s, wv, rh, wd, p, lh, k)
    if k.get('shield'): shield(s, k['shield'], lh, ld, k)
    if k.get('off'): weapon(s, k['off'], lh, wd * R3(1, -1, 1), p, rh, k)
    s.pop()
    if p.fall: s.pop()
    s.pop()
def hat(s, h, k):
    f = lambda m, r=.074, b=pi: s.ball(m, -.004, 0, .012, r, 10, sz=1.12, a=pi * .47, b=b)
    if h == 'hair': f(k.get('hairm', 'hair')); s.ball(k.get('hairm', 'hair'), -.03, 0, -.005, .062, 8)
    elif h == 'bun': f(k.get('hairm', 'hair')); s.ball(k.get('hairm', 'hair'), -.075, 0, .02, .034, 7); s.ball(k.get('hairm', 'hair'), -.03, 0, -.01, .064, 8)
    elif h == 'scarf': f(k.get('hatm', 'white'), .078); s.lathe(k.get('hatm', 'white'), -.02, 0, -.10, [(.07, 0), (.074, .1)], 9, cap=False)
    elif h == 'straw': s.lathe('straw', 0, 0, .03, [(.135, 0), (.075, .02), (.055, .07), (.01, .085)], 12)
    elif h == 'conical': s.lathe('straw', 0, 0, .02, [(.15, 0), (.01, .10)], 14)
    elif h == 'cap': f(k.get('hatm', 'brown'), .077)
    elif h == 'kettle': s.lathe('steel', 0, 0, .025, [(.12, 0), (.078, .015), (.07, .05), (.03, .085), (.005, .092)], 12)
    elif h == 'morion': s.lathe('steel', 0, 0, .02, [(.115, 0), (.076, .015), (.07, .055), (.03, .085), (.005, .09)], 12, sx=1.3, sy=.95); s.slab('steel', [(-.07, .006, .06), (.07, .006, .06), (.03, .006, .135), (-.03, .006, .135)], .012)
    elif h == 'nasal': s.lathe('steel', 0, 0, .0, [(.078, 0), (.074, .04), (.045, .085), (.004, .115)], 12); s.box('steel', .076, 0, -.045, .012, .018, .06)
    elif h == 'great': s.lathe('steel', 0, 0, -.075, [(.076, 0), (.082, .06), (.08, .13), (.06, .165), (.005, .172)], 12); s.box('dark', .078, 0, .005, .012, .11, .014); k.get('plume') and plume(s, k['plume'])
    elif h == 'coif': s.lathe('mail', 0, 0, -.09, [(.085, 0), (.076, .06), (.077, .12), (.05, .17), (.004, .185)], 12)
    elif h == 'horned': s.lathe('dsteel', 0, 0, .0, [(.08, 0), (.074, .045), (.04, .08), (.004, .09)], 12); [s.rod('ivory', (0, q * .07, .04), (.01, q * .12, .10), .016, .004) for q in (-1, 1)]
    elif h == 'spike': s.lathe('steel', 0, 0, .0, [(.08, 0), (.072, .05), (.035, .09), (.008, .12), (.003, .19)], 12); s.lathe('mail', -.012, 0, -.08, [(.08, 0), (.078, .09)], 10, cap=False)
    elif h == 'turban': s.lathe(k.get('hatm', 'white'), 0, 0, .01, [(.075, 0), (.10, .025), (.098, .06), (.06, .092), (.01, .10)], 12); s.ball('red', 0, 0, .10, .025, 6)
    elif h == 'bork': s.lathe('white', -.01, 0, .02, [(.078, 0), (.07, .1), (.075, .17), (.04, .185)], 10); s.slab('white', [(-.06, -.05, .19), (-.06, .05, .19), (-.12, .05, .0), (-.12, -.05, .0)], .012); s.lathe('bronze', 0, 0, .015, [(.081, 0), (.081, .03)], 10, cap=False)
    elif h == 'fur': s.lathe('fur', 0, 0, .0, [(.085, 0), (.10, .03), (.09, .055)], 12); s.lathe(k.get('hatm', 'red'), 0, 0, .05, [(.075, 0), (.045, .05), (.004, .09)], 10)
    elif h == 'mongol': s.lathe('fur', 0, 0, .0, [(.082, 0), (.095, .025), (.085, .05)], 12); s.lathe('steel', 0, 0, .045, [(.076, 0), (.045, .05), (.012, .085), (.004, .14)], 10); s.lathe('hide2', -.015, 0, -.08, [(.08, 0), (.08, .08)], 10, cap=False)
    elif h == 'china': s.lathe('dsteel', 0, 0, .0, [(.08, 0), (.074, .05), (.035, .085), (.01, .1)], 12); s.ball('red', 0, 0, .13, .025, 6); s.lathe('hide2', -.012, 0, -.08, [(.09, 0), (.08, .09)], 10, cap=False)
    elif h == 'hood': s.ball(k.get('hatm', 'brown'), -.012, 0, .005, .083, 10, sz=1.12, a=pi * .2); s.lathe(k.get('hatm', 'brown'), -.01, 0, -.12, [(.1, 0), (.075, .07)], 10, cap=False)
    elif h == 'mitre': s.lathe('white', 0, 0, .02, [(.075, 0), (.08, .06), (.045, .13), (.004, .17)], 10, sx=.7); s.box('gold', .055, 0, .03, .01, .02, .1)
    elif h == 'bald': s.lathe('hair', 0, 0, .005, [(.074, 0), (.076, .03)], 10, cap=False)
    elif h == 'crown': f('hair'); s.lathe('gold', 0, 0, .03, [(.078, 0), (.085, .045)], 10, cap=False)
    if k.get('beard'): s.ball(k['beard'], .038, 0, -.055, .048, 8, sz=1.2)
    if k.get('plume') and h != 'great': plume(s, k['plume'])
def plume(s, m): [s.ball(m, -.02 * i, 0, .16 + .012 * i - .008 * i * i, .03 - .003 * i, 6) for i in range(5)]
def shield(s, h, at, d, k):
    s.push(at + R3(.035, .035, .0), rot('z', rad(22)) @ rot('y', rad(90)))
    if h == 'round': s.lathe('team', 0, 0, 0, [(.14, 0), (.11, .022), (.03, .035), (.005, .04)], 16); s.lathe('steel', 0, 0, -.004, [(.148, 0), (.148, .012), (.13, .014)], 16, cap=False); s.ball('steel', 0, 0, .035, .032, 8)
    elif h == 'small': s.lathe('hide2', 0, 0, 0, [(.105, 0), (.08, .02), (.005, .03)], 14); s.ball('bronze', 0, 0, .025, .026, 7)
    elif h == 'kite': P = [(-.12, -.085), (-.15, 0), (-.12, .085), (0, .1), (.13, .05), (.22, 0), (.13, -.05), (0, -.1)]; s.slab('steel', [(a * 1.06, b * 1.08, .012) for a, b in P], .012); s.slab('team', [(a, b, .022) for a, b in P], .012); s.box('white', .02, 0, .022, .3, .02, .003); s.box('white', -.03, 0, .022, .02, .16, .003)
    elif h == 'oval': s.lathe('team', 0, 0, 0, [(.15, 0), (.12, .025), (.005, .04)], 14, sy=.72); s.box('bronze', 0, 0, .03, .24, .02, .012)
    s.pop()
def weapon(s, w, h, d, p, other, k):
    up = R3(0, 0, 1); L = lambda a, b, m, r, r2=None, n=6: s.rod(m, h + d * a, h + d * b, r, r2, n); n = np.cross(d, (0, 1., 0)); n = n / max(1e-6, np.linalg.norm(n))
    if w == 'sword': L(-.05, .05, 'boot', .014); s.rod('bronze', h + d * .05 - n * .05, h + d * .05 + n * .05, .012); s.beam('steel', h + d * .05, h + d * .36, .012, .036); L(.36, .41, 'steel', .016, .003, 4)
    elif w == 'big': L(-.1, .07, 'boot', .015); s.rod('dsteel', h + d * .07 - n * .08, h + d * .07 + n * .08, .013); s.beam('steel', h + d * .07, h + d * .55, .012, .042); L(.55, .62, 'steel', .018, .003, 4)
    elif w == 'sabre':
        L(-.05, .05, 'boot', .014); a = h + d * .05
        for i in range(4): b = a + (d * cos(.2 * i) - n * sin(.2 * i)) * .09; s.beam('steel', a, b, .011, .036 - .005 * i); a = b
    elif w in ('spear', 'pike', 'lance', 'halberd'):
        a, b = {'spear': (-.35, .55), 'pike': (-.45, .85), 'lance': (-.35, .8), 'halberd': (-.42, .5)}[w]; L(a, b, 'cutwood', .013); L(b, b + .1, 'steel', .026, .002, 4)
        if w == 'halberd': c = h + d * (b - .03); s.slab('steel', [c, c + n * .12 + d * .05, c + n * .12 - d * .07, c - d * .05], .012); s.rod('steel', c, c - n * .08, .012, .002)
        if w == 'lance': c = h + d * (b - .06); s.poly('team', [c, c - d * .13, c - d * .1 - R3(0, 0, .11)]); s.poly('team', [c, c - d * .1 - R3(0, 0, .11), c - d * .13])
    elif w == 'javelin': L(-.3, .3, 'cutwood', .011); L(.3, .37, 'steel', .018, .002, 4)
    elif w == 'axe': L(-.1, .2, 'cutwood', .014); c = h + d * .18; s.slab('steel', [c + d * .03, c - n * .10 + d * .06, c - n * .10 - d * .06, c - d * .03], .016)
    elif w == 'baxe':
        L(-.18, .34, 'cutwood', .016); c = h + d * .3
        for q in (1, -1): s.slab('steel', [c + d * .03, c - n * .12 * q + d * .10, c - n * .14 * q, c - n * .12 * q - d * .10, c - d * .03], .016)
    elif w == 'pick': L(-.12, .24, 'cutwood', .014); c = h + d * .23; s.rod('dsteel', c, c - n * .13 - d * .04, .018, .004); s.rod('dsteel', c, c + n * .11 - d * .03, .018, .008)
    elif w == 'hammer': L(-.06, .16, 'cutwood', .013); c = h + d * .16; s.rod('dsteel', c - n * .05, c + n * .05, .024)
    elif w == 'hoe': L(-.25, .3, 'cutwood', .012); c = h + d * .3; s.slab('dsteel', [c, c - n * .1 + R3(0, .04, 0), c - n * .1 - R3(0, .04, 0)], .01)
    elif w == 'mace': L(-.08, .22, 'boot', .014); s.ball('dsteel', *(h + d * .24), .038, 7); [s.rod('dsteel', h + d * .24, h + d * .24 + R3(cos(a) * .0, sin(a) * .06, cos(a) * .06), .01, .003, 4) for a in np.arange(0, 6.2, 1.05)]
    elif w == 'torch': L(-.1, .2, 'cutwood', .016); s.ball('fire', *(h + d * .25), .042, 7, sz=1.7); s.ball('fire', *(h + d * .25 + R3(-.01, 0, .06)), .024, 6, sz=1.8)
    elif w == 'staff': L(-.38, .42, 'cutwood', .014); c = h + d * .42; kk = k.get('staff', 'cross'); (s.rod('gold', c, c + d * .13, .013), s.rod('gold', c + d * .07 - R3(0, .05, 0), c + d * .07 + R3(0, .05, 0), .012)) if kk == 'cross' else s.ball('gold', *(c + d * .04), .038, 8)
    elif w in ('bow', 'longbow', 'recurve'):
        o = other; f = o - h; f = f / max(1e-6, np.linalg.norm(f)); f = R3(1, 0, 0) if not p.draw else f; sz = {'bow': .24, 'longbow': .36, 'recurve': .20}[w]; pts = []; v = R3(0, .15, 1.); v = v / np.linalg.norm(v)
        for i in range(-4, 5): t = i / 4; pts.append(o + v * sz * t * .95 + f * (.03 - .11 * t * t + (.05 * abs(t) ** 6 if w == 'recurve' else 0)))
        [s.rod('cutwood' if w != 'recurve' else 'bronze', a, b, .012) for a, b in zip(pts, pts[1:])]; m = h if p.draw else (pts[0] + pts[-1]) / 2; s.rod('string', pts[0], m, .004, None, 4); s.rod('string', m, pts[-1], .004, None, 4)
        if p.draw: s.rod('cutwood', h, h + f * .34, .007, None, 4); s.rod('steel', h + f * .34, h + f * .39, .012, .002, 4)
    elif w in ('xbow', 'repeater'):
        f = R3(cos(rad(p.aim)) if hasattr(p, 'aim') else .9, 0, sin(rad(p.aim)) if hasattr(p, 'aim') else -.3); c = h + f * .03; s.beam('timber', c - f * .12, c + f * .24, .035, .04); e = c + f * .2; [s.rod('dsteel', e, e + R3(-.05, q * .13, 0), .013, .008) for q in (-1, 1)]; [s.rod('string', e + R3(-.05, q * .13, 0), c + f * .05, .004, None, 4) for q in (-1, 1)]
        if w == 'repeater': s.push(c + f * .08 + R3(0, 0, .02)); s.box('timber', 0, 0, 0, .15, .04, .075); s.pop(); s.rod('timber', c - f * .02 + R3(0, 0, .09), c - f * .12 + R3(0, 0, .17 - .08 * p.fire), .012)
        else: s.rod('cutwood', c, c + f * .27, .007, None, 4)
    elif w == 'gun':
        f = R3(cos(rad(getattr(p, 'aim', 60))), 0, sin(rad(getattr(p, 'aim', 60)))); c = h + f * .02; s.beam('timber', c - f * .2 - R3(0, 0, .03), c + f * .08, .035, .055); s.rod('timber', c, c + f * .3, .02); s.rod('dsteel', c, c + f * .48, .014)
        if p.fire > .5: e = c + f * .52; s.ball('fire', *e, .05, 7); s.rod('fire', e, e + f * .12, .04, .005)

# ---------- beasts ----------
def leg4(s, m, h, a, b, l1, l2, r, hoof='boot', sd=1):
    k = h + vec(a, 3, sd) * l1; f = k + vec(a + b, 2, sd) * l2; s.rod(m, h, k, r, r * .62, 8); s.ball(m, *k, r * .64, 6); s.rod(m, k, f, r * .58, r * .45, 7); s.rod(hoof, f, f + R3(.01, 0, -.035), r * .55, r * .7, 7); return f
def tube(s, m, pts, n=10, sy=1.):
    """a smooth body through (x, z, radius) sections"""
    V = []; F = []; P = [R3(x, 0, z) for x, z, r in pts]
    for i, (x, z, r) in enumerate(pts):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); u = R3(-d[2], 0, d[0]); V += [P[i] + u * cos(2 * pi * j / n) * r + R3(0, 1, 0) * sin(2 * pi * j / n) * r * sy for j in range(n)]
    for i in range(len(pts) - 1): F += [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for j in range(n)]
    F += [tuple(range(n)), tuple((len(pts) - 1) * n + j for j in range(n))[::-1]]; s.add(m, V, F)
def horse(s, k, g, rider=None, rp=None, fall=0.):
    """g: where in its stride it is, or None standing"""
    m = k.get('horse', 'hbay'); s.push((0, 0, .05 * fall), rot('x', rad(84 * fall))); st = g is not None; bob = abs(sin(2 * pi * g)) * .03 if st else 0; s.push((0, 0, bob), rot('y', rad(3 * sin(4 * pi * g))) if st else None); mane = 'hblack' if m != 'hblack' else 'greyc'
    tube(s, m, [(-.36, .60, .06), (-.31, .62, .125), (-.18, .61, .148), (0, .585, .142), (.15, .60, .145), (.27, .63, .12), (.33, .66, .08)], sy=.82)
    tube(s, m, [(.20, .66, .12), (.33, .80, .085), (.42, .93, .062), (.45, .97, .05)], 8, .7); tube(s, m, [(.41, .985, .058), (.50, .945, .055), (.60, .865, .036), (.64, .835, .034)], 8, .78); [s.rod(m, (.42, q * .03, 1.02), (.42, q * .035, 1.08), .017, .003, 5) for q in (-1, 1)]; [s.ball(mane, .34 + .025 * i - .02, 0, .92 + .034 * i - .035, .034, 6) for i in range(-4, 4)]
    tl = [(-.36, 0, .64), (-.45, 0, .58), (-.49 - (.06 if st else 0), 0, .42), (-.47 - (.08 if st else 0), 0, .28)]; [s.rod(mane, tl[i], tl[i + 1], .034 - .005 * i, .034 - .007 * i, 7) for i in range(3)]
    for i, (x, sd, ph) in enumerate(((.24, -1, 0), (.24, 1, .12), (-.27, -1, .55), (-.27, 1, .67))):
        if st: a = sin(2 * pi * (g + ph)); b = max(0, cos(2 * pi * (g + ph))); fr = i < 2; leg4(s, m, R3(x, sd * .075, .54), a * 36, (-b * 62 if fr else -b * 40 + 14), .25, .25, .058, sd=sd)
        else: leg4(s, m, R3(x, sd * .075, .54), (4 if i < 2 else -8) + (3 if i % 2 else 0), (-4 if i < 2 else 12), .25, .25, .058, sd=sd)
    if k.get('barding'):
        c = k['barding']; tube(s, c, [(-.38, .60, .10), (-.31, .60, .155), (-.15, .59, .172), (.1, .58, .168), (.27, .61, .15), (.35, .66, .11)], sy=.86); [s.slab(c, [(x0, q * .13, .58), (x1, q * .13, .58), (x1 + .02, q * .165, .27), (x0 - .02, q * .165, .27)], .014) for q in (-1, 1) for x0, x1 in ((-.36, -.12), (.12, .33))]; tube(s, c, [(.26, .72, .115), (.36, .86, .088), (.42, .96, .07)], 8, .75)
        if k.get('face'): tube(s, k['face'], [(.42, 1.01, .056), (.50, .965, .06), (.59, .885, .042)], 8, .8)
    s.box(k.get('saddle', 'team'), -.02, 0, .705, .34, .24, .03, top=.8); [s.slab(k.get('saddle', 'team'), [(-.19, q * .10, .72), (.14, q * .10, .72), (.12, q * .148, .52), (-.17, q * .148, .52)], .012) for q in (-1, 1)]; s.box('hide2', -.03, 0, .725, .2, .16, .045, top=.7); s.rod('boot', (.6, .045, .87), (.18, .05, .80), .006, None, 4); s.rod('boot', (.6, -.045, .87), (.18, -.05, .80), .006, None, 4)
    if rider: s.push((-.03, 0, 0)); person(s, rider, rp, seat=.745); s.pop()
    s.pop(); s.pop()
def camel(s, k, g, rider=None, rp=None, fall=0.):
    m = 'camel'; s.push((0, 0, .05 * fall), rot('x', rad(84 * fall))); st = g is not None; tube(s, m, [(-.36, .72, .06), (-.3, .74, .12), (-.15, .78, .15), (-.03, .84, .13), (.1, .78, .15), (.25, .74, .12), (.32, .76, .07)], sy=.8); tube(s, m, [(.24, .74, .09), (.38, .70, .062), (.48, .80, .05), (.50, .98, .045), (.52, 1.04, .045)], 8, .8); tube(s, m, [(.48, 1.06, .05), (.57, 1.05, .048), (.68, .99, .034)], 8, .8)
    for i, (x, sd, ph) in enumerate(((.24, -1, 0), (.24, 1, .5), (-.27, -1, .1), (-.27, 1, .6))): a = sin(2 * pi * (g + ph)) * 26 if st else (3 if i % 2 else -3); b = -max(0, cos(2 * pi * (g + ph))) * 34 if st else 0; leg4(s, m, R3(x, sd * .075, .70), a, b, .34, .33, .05, sd=sd)
    s.rod(m, (-.36, 0, .74), (-.42, 0, .45), .014, .02); s.box('team', -.04, 0, .90, .34, .26, .04, top=.8); [s.slab('team', [(-.2, q * .11, .92), (.13, q * .11, .92), (.11, q * .155, .58), (-.18, q * .155, .58)], .012) for q in (-1, 1)]
    if rider: s.push((-.04, 0, 0)); person(s, rider, rp, seat=.95); s.pop()
    s.pop()
def elephant(s, k, g, att=0., crew=None, fall=0.):
    m = 'eleph'; st = g is not None; s.push((0, 0, .1 * fall), rot('x', rad(80 * fall))); s.push((0, 0, 0), rot('x', rad(2 * sin(2 * pi * g))) if st else None)
    tube(s, m, [(-.62, .98, .12), (-.52, 1.0, .30), (-.25, 1.02, .39), (.05, 1.0, .40), (.35, 1.04, .35), (.5, 1.08, .24)], 14, .86); tube(s, m, [(.44, 1.16, .24), (.62, 1.22, .245), (.76, 1.12, .20), (.82, 1.0, .13)], 12, .9)
    lift = att * 70; q = R3(.84, 0, 1.0); a = -8 + (6 * sin(2 * pi * g) if st else 0)
    for i in range(7): d = vec(a + lift * (.4 + i * .16), 0, 1); e = q + d * .135; s.rod(m, q, e, .095 - .010 * i, .087 - .010 * i, 9); q = e; a += 6 + (0 if att < .3 else 8)
    for sd in (-1, 1): s.rod('ivory', (.80, sd * .12, .98), (1.0, sd * .15, .80), .036, .028, 8); s.rod('ivory', (1.0, sd * .15, .80), (1.2, sd * .12, .84), .028, .006, 8); E = [(.55, sd * .20, 1.36), (.42, sd * .42, 1.34), (.34, sd * .46, 1.08), (.42, sd * .36, .86), (.56, sd * .22, .98)]; s.slab(m, E if sd > 0 else E[::-1], .03)
    for i, (x, sd, ph) in enumerate(((.34, -1, 0), (.34, 1, .5), (-.42, -1, .25), (-.42, 1, .75))): v = sin(2 * pi * (g + ph)) * 19 if st else 0; b = -max(0, cos(2 * pi * (g + ph))) * 24 if st else 0; h = R3(x, sd * .20, .88); kn = h + vec(v, 0, sd) * .42; f = kn + vec(v + b, 0, sd) * .43; s.rod(m, h, kn, .15, .115, 10); s.rod(m, kn, f, .112, .118, 10); s.rod('ivory', f + R3(.05, 0, .01), f + R3(.05, 0, -.03), .07, .075, 8)
    s.rod(m, (-.66, 0, 1.0), (-.72, 0, .6), .022, .012); tube(s, 'team', [(-.45, 1.06, .33), (-.25, 1.055, .41), (.05, 1.035, .42), (.28, 1.06, .385)], 14, .9); s.box('gold', -.1, 0, 1.44, .8, .1, .02); s.box('team', .72, 0, 1.36, .22, .24, .03, top=.6); s.ball('gold', .82, 0, 1.31, .03, 6)
    if crew:
        s.box('timber', -.12, 0, 1.42, .62, .56, .06); [s.rod('timber', (-.12 + a * .29, b * .26, 1.45), (-.12 + a * .29, b * .26, 1.78), .022) for a in (-1, 1) for b in (-1, 1)]
        for z in (1.58, 1.74): s.lathe('hide2', -.12, 0, z, [(.42, 0), (.42, .07)], 4, cap=False, a0=pi / 4, sy=.92)
        for (x, y), (kk, pp) in zip(((.0, -.1), (-.22, .12)), crew[1:]): s.push((x, y, 1.03)); person(s, kk, pp); s.pop()
        s.push((.36, 0, .0)); person(s, crew[0][0], crew[0][1], seat=1.42); s.pop()
    s.pop(); s.pop()
def small(s, kind, g, eat=0., fall=0.):
    s.push((0, 0, .03 * fall), rot('x', rad(85 * fall))); st = g is not None; r = random.Random(4)
    if kind == 'sheep': tube(s, 'wool', [(-.23, .27, .07), (-.17, .29, .13), (0, .29, .15), (.14, .29, .13), (.2, .29, .07)]); [s.ball('wool', r.uniform(-.17, .15), r.uniform(-.1, .1), .3 + r.uniform(.02, .09), .06, 6) for _ in range(22)]; hz = .33 - .24 * eat; tube(s, 'hblack', [(.17, .33 - .05 * eat, .05), (.25, hz + .01, .05), (.34, hz - .04, .03)], 8, .8); L, z, m, r1, xs = .17, .19, 'hblack', .025, .13
    else: tube(s, 'deer', [(-.28, .46, .05), (-.23, .47, .1), (-.08, .46, .112), (.1, .46, .11), (.2, .49, .08)], sy=.75); hz = .76 - .6 * eat; tube(s, 'deer', [(.17, .50, .07), (.27, (.5 + hz) / 2, .045), (.33, hz, .036)], 8, .8); tube(s, 'deer', [(.31, hz + .01, .042), (.40, hz - .03, .034), (.46, hz - .06, .02)], 8, .8); [(s.rod('tan', (.32, q * .025, hz + .04), (.28, q * .09, hz + .17), .011), s.rod('tan', (.28, q * .09, hz + .17), (.36, q * .13, hz + .27), .009), s.rod('tan', (.28, q * .09, hz + .17), (.22, q * .13, hz + .25), .008)) for q in (-1, 1)]; s.ball('white', -.29, 0, .48, .04, 6); L, z, m, r1, xs = .38, .42, 'deer', .034, .17
    for i, (x, sd, ph) in enumerate(((xs, -1, 0), (xs, 1, .5), (-xs * 1.05, -1, .5), (-xs * 1.05, 1, 0))): a = sin(2 * pi * (g + ph)) * 30 if st else 0; b = -max(0, cos(2 * pi * (g + ph))) * 40 if st else 0; leg4(s, m, R3(x, sd * .055, z), a, b, L / 2, L / 2, r1, sd=sd)
    s.pop()

# ---------- engines ----------
def wheels(s, xs, y, r, a, w=.06):
    for x in xs:
        for sd in (-1, 1):
            s.push((x, sd * y, r), rot('x', pi / 2) @ rot('z', a)); s.lathe('wood', 0, 0, -w / 2, [(r, 0), (r, w), (r * .78, w), (r * .78, 0), (r, 0)], 14, cap=False); [s.beam('wood', (cos(t) * r * .82, sin(t) * r * .82, 0), (-cos(t) * r * .82, -sin(t) * r * .82, 0), w * .5, .03) for t in (0, pi / 3, 2 * pi / 3)]; s.lathe('iron', 0, 0, -w * .65, [(r * .2, 0), (r * .2, w * 1.3)], 8); s.pop()
def ram(s, g, t):
    a = -(g or 0) * 2 * pi / 6; wheels(s, (-.42, .42), .34, .15, a); [s.box('timber', 0, y, .16, 1.15, .07, .09) for y in (-.27, .27)]; [s.box('timber', x, y, .2, .06, .06, .45) for x in (-.5, 0, .5) for y in (-.27, .27)]; sw = keys(t, (0, 0), (.35, -.22), (.5, .26), (1, 0)) if t is not None else 0; s.rod('bark', (-.55 + sw, 0, .36), (.62 + sw, 0, .36), .085, .085, 10); s.rod('iron', (.62 + sw, 0, .36), (.80 + sw, 0, .36), .11, .06, 10); [s.rod('string', (x, 0, .72), (x + sw, 0, .40), .012, None, 4) for x in (-.35, .35)]
    s.r.seed(3)
    for q in (0, pi): s.push(M=rot('z', q)); s.tiles('hide2', (-.68, -.40, .56), (.68, -.40, .56), (.68, 0, .92), (-.68, 0, .92), .16, .15, 'slate'); s.pop()
    s.rod('team', (-.7, 0, .93), (.7, 0, .93), .035); [s.slab('team', [(x, -.405, .57), (x + .16, -.405, .57), (x + .08, -.41, .40)], .01) for x in (-.6, -.2, .2)]; [s.slab('team', [(x + .16, .405, .57), (x, .405, .57), (x + .08, .41, .40)], .01) for x in (-.6, -.2, .2)]
def mangonel(s, g, t):
    a = -(g or 0) * 2 * pi / 6; wheels(s, (-.38, .38), .33, .15, a); [s.box('timber', 0, y, .16, 1.1, .08, .11) for y in (-.25, .25)]; [s.box('timber', x, 0, .17, .08, .5, .09) for x in (-.45, -.05, .45)]; [s.beam('timber', (.02, y, .25), (.16, y, .72), .07) for y in (-.25, .25)]; [s.beam('timber', (.45, y, .25), (.18, y, .70), .05) for y in (-.25, .25)]; s.rod('timber', (.16, -.3, .72), (.16, .3, .72), .045); s.box('team', .17, 0, .69, .1, .4, .07); s.rod('string', (-.05, -.24, .25), (-.05, .24, .25), .06, None, 9)
    an = rad(keys(t, (0, 12), (.3, 12), (.42, 98), (.55, 92), (1, 12))) if t is not None else rad(12); d = R3(-cos(an), 0, sin(an)); o = R3(-.05, 0, .27); e = o + d * .62; s.rod('cutwood', o, e, .035, .028); s.lathe('wood', e[0], e[1], e[2] - .02, [(.03, 0), (.095, .05), (.095, .07)], 10); (t is None or t < .4) and s.ball('grey', e[0], e[1], e[2] + .05, .065, 8)
def treb(s, g, t):
    [s.box('timber', 0, y, 0, 1.7, .1, .11) for y in (-.33, .33)]; [s.box('timber', x, 0, .02, .1, .76, .09) for x in (-.75, 0, .75)]; top = R3(0, 0, 1.55); [s.beam('timber', (x, y, .1), (0, y * .7, 1.6), .075) for x in (-.6, .6) for y in (-.33, .33)]; [s.box('timber', 0, y * .85, .75, .62, .05, .06) for y in (-.33, .33)]; s.rod('iron', (0, -.3, 1.55), (0, .3, 1.55), .045)
    an = rad(keys(t, (0, -32), (.25, -32), (.45, 82), (.6, 66), (1, -32))) if t is not None else rad(-32); d = R3(-cos(an), 0, sin(an)); e = top + d * 1.45; b = top - d * .5; s.beam('cutwood', b, e, .085, .09); s.push(b - R3(0, 0, .52)); s.box('wood', 0, 0, 0, .42, .4, .4); s.box('iron', 0, 0, .05, .44, .42, .04); s.box('rock2', 0, 0, .38, .36, .34, .06); s.pop(); s.rod('iron', b, b - R3(0, 0, .15), .025); sl = R3(-.1, 0, -.35) if an < 0 else d * .4 + R3(.2, 0, .1); s.rod('string', e, e + sl, .012, None, 4); (t is None or t < .42) and s.ball('grey', *(e + sl), .09, 9); s.pole('team', 'timber', .8, .33, .1, .7, .26, .16)
def bombard(s, g, t):
    a = -(g or 0) * 2 * pi / 6; rc = keys(t, (0, 0), (.3, 0), (.36, -.16), (1, 0)) if t is not None else 0; s.push((rc, 0, 0)); wheels(s, (.12,), .27, .21, a, .07); wheels(s, (-.42,), .2, .1, a, .06); s.beam('timber', (-.5, 0, .14), (.2, 0, .27), .2, .1); s.push((0, 0, .36), rot('y', rad(80))); s.lathe('bronze', 0, 0, -.38, [(.02, -.05), (.05, -.03), (.13, 0), (.13, .1), (.115, .12), (.11, .42), (.125, .44), (.125, .5), (.10, .52), (.095, .86), (.12, .88), (.12, .95), (.07, .95), (.07, .8)], 16); s.pop(); s.lathe('team', 0, 0, 0, [(.001, 0), (.001, .001)], 4)
    [s.slab('team', [(-.1, q * .14, .42), (.12, q * .14, .45), (.12, q * .15, .3), (-.1, q * .15, .28)], .012) for q in (-1, 1)]
    if t is not None and .3 < t < .45: s.ball('fire', .70, 0, .48, .14, 8); s.rod('fire', (.6, 0, .46), (.95, 0, .55), .11, .01)
    s.pop()
def lantern(s, g, t):
    b = sin(2 * pi * (g or 0)) * .02; s.push((0, 0, .55 + b)); s.lathe('paper', 0, 0, .35, [(.17, 0), (.30, .18), (.36, .38), (.33, .56), (.20, .70), (.01, .75)], 16); [s.rod('timber', (cos(q) * .17, sin(q) * .17, .35), (cos(q) * .12, sin(q) * .12, .12), .009) for q in np.arange(0, 6.2, pi / 3)]; s.lathe('team', 0, 0, .62, [(.345, 0), (.365, .06), (.365, .12)], 16, cap=False); s.lathe('team', 0, 0, .34, [(.18, 0), (.21, .06)], 16, cap=False); s.ball('fire', 0, 0, .30, .06, 7, sz=1.5); s.lathe('wood', 0, 0, -.03, [(.12, 0), (.17, .15)], 10); s.push((0, 0, -.28)); s.push(M=np.eye(3) * .8); person(s, dict(hat='china', top='red', skirt=0), Pose(ra=(60, 10, 40), la=(120, 10, 20))); s.pop(); s.pop()
    if t is not None and t > .3: s.ball('fire', .1, 0, -.15 - (t - .3) * .5, .06, 7, sz=1.4)
    s.pop()
def glider(s, g, t):
    f = sin(2 * pi * (g or 0)) * .28; s.push((0, 0, .75 + sin(2 * pi * (g or 0)) * .03), rot('y', rad(78))); person(s, dict(hat='turban', top='team', leg='white', weapon='torch' if t is not None and t < .4 else None), Pose(ra=(150, 20, 10), la=(150, 20, 10), rl=(-8, 5), ll=(6, 5))); s.pop()
    for sd in (-1, 1):
        o = R3(-.08 + .0, sd * .05, .84); q = R3(.05, sd * .5, .92 + f * .55); w = R3(-.12, sd * 1.0, .86 + f * 1.2); back = R3(-.42, sd * .12, .80); s.rod('cutwood', o + R3(.12, 0, 0), q, .014); s.rod('cutwood', q, w, .012, .006); n = 5
        for i in range(n): u, v = i / n, (i + 1) / n; A = lambda u: (lerp(o + R3(.12, 0, 0), q, u * 2) if u < .5 else lerp(q, w, u * 2 - 1)); Bk = lambda u: lerp(back, w + R3(-.12, 0, 0), u) + R3(-.1 * sin(pi * u * n), 0, 0); P = [A(u), A(v), Bk(v) + R3(-.05, 0, 0), Bk(u) + R3(-.05, 0, 0)]; m = 'team' if i % 2 else 'parch'; s.slab(m, P if sd > 0 else P[::-1], .008)
    s.slab('team', [(-.5, -.03, .78), (-.5, .03, .78), (-.78, .16, .80), (-.78, -.16, .80)], .008)
def merchant(s, g, t): a = -(g or 0) * 2 * pi / 3; wheels(s, (-.35,), .25, .19, a); s.box('wood', -.35, 0, .2, .55, .42, .2, top=1.08); s.lathe('team', -.35, 0, .4, [(.26, 0), (.24, .12), (.14, .2), (.01, .23)], 12, sx=1.1, sy=.85); s.push((.35, 0, 0), np.eye(3) * .8); horse(s, dict(horse='hdun', saddle='hide2'), g); s.pop(); [s.rod('timber', (-.1, q * .15, .32), (.4, q * .13, .42), .013) for q in (-1, 1)]
def village(s, g, t): pass

# ---------- how people move ----------
def walk(g, k, seat=None):
    a = sin(2 * pi * g); L = lambda ph: (30 * sin(2 * pi * (g + ph)), -max(0, cos(2 * pi * (g + ph))) * 52 - 5); hold = k.get('hold'); p = Pose(z=-abs(a) * .022, lean=6, rl=L(0), ll=L(.5), ra=(-24 * a, 12, 24), la=(24 * a, 12, 24), w=88)
    if k.get('weapon') in ('spear', 'pike', 'halberd', 'lance'): p.ra = (32 - 5 * a, 12, 62); p.w = {'pike': -80, 'lance': -72}.get(k['weapon'], -86)
    if k.get('weapon') in ('gun', 'xbow', 'repeater'): p.ra = (18, 14, 78); p.la = (38, 8, 52, 30); p.aim = 52 if k['weapon'] == 'gun' else 25
    if k.get('weapon') == 'staff': p.ra = (38 - 12 * a, 14, 48); p.w = -92
    if k.get('weapon') in ('bow', 'longbow', 'recurve'): p.la = (22 + 9 * a, 14, 40)
    if k.get('weapon') == 'javelin': p.ra = (60, 25, 110); p.w = -50
    if k.get('shield'): p.la = (28 + 6 * a, 16, 62)
    if seat: p.lean = 8; p.z = 0
    return p
def act(kind, t, k):
    """one swing, shot or job, t from 0 to 1"""
    b = (-14, -8), (22, -14)
    if kind == 'slash': s = keys(t, (0, 40), (.35, 175), (.5, 62), (.62, 40), (1, 40)); return Pose(ra=(s, 14, keys(t, (0, 40), (.35, 65), (.5, 8), (1, 40))), la=(30, 18, 60), lean=keys(t, (0, 4), (.35, -6), (.5, 18), (1, 4)), twist=keys(t, (0, 0), (.35, -28), (.5, 24), (1, 0)), rl=b[0], ll=b[1], w=keys(t, (0, 60), (.35, 95), (.5, 25), (1, 60)))
    if kind == 'heavy': s = keys(t, (0, 60), (.38, 185), (.52, 58), (1, 60)); e = keys(t, (0, 40), (.38, 55), (.52, 10), (1, 40)); return Pose(ra=(s, 2, e, 10), la=(s, 2, e, 14), lean=keys(t, (0, 5), (.38, -10), (.52, 26), (1, 5)), rl=b[0], ll=b[1], w=keys(t, (0, 50), (.38, 80), (.52, 20), (1, 50)))
    if kind == 'thrust': e = keys(t, (0, 0), (.35, -1), (.5, 1), (.65, .8), (1, 0)); return Pose(ra=(28 + e * 34, 10, 62 - e * 48), la=(48 + e * 16, 6, 38 - e * 20, 10), lean=6 + e * 14, x=e * .06, rl=(-18 - e * 8, -6), ll=(20 + e * 14, -16 - e * 8), w=2 + e * 2)
    if kind == 'bow': d = keys(t, (0, 0), (.15, .15), (.5, 1), (.62, 1), (.66, .15), (1, 0)); up = keys(t, (0, 0), (.2, 1), (.75, 1), (1, 0)); return Pose(la=(30 + up * 58, 8, 28 - up * 24), ra=(20 + up * (58 - d * 8), 14 + d * 34, 40 + d * 88, -10 * d), draw=1 if .12 < t < .64 else 0, lean=2, twist=-22 * up, rl=(-12, -4), ll=(16, -8))
    if kind == 'aim': u = keys(t, (0, 0), (.22, 1), (.6, 1), (.8, 0), (1, 0)); f = 1 if .44 < t < .54 else 0; p = Pose(ra=(24 + 34 * u, 18, 78 - 6 * u), la=(40 + 34 * u, 4, 44 - 24 * u, 26), lean=3 - f * 7, rl=(-14, -4), ll=(16, -10), fire=f); p.aim = lerp(50 if k.get('weapon') == 'gun' else 10, 2, u) + f * 9; return p
    if kind == 'throw': s = keys(t, (0, 70), (.4, 188), (.55, 95), (1, 70)); return Pose(ra=(s, 24, keys(t, (0, 90), (.4, 60), (.55, 5), (1, 90))), la=(40, 18, 50), twist=keys(t, (0, 0), (.4, -34), (.55, 28), (1, 0)), lean=keys(t, (0, 2), (.4, -10), (.55, 18), (1, 2)), rl=(-20, -5), ll=(24, -14), w=keys(t, (0, -45), (.4, -55), (.55, -5), (1, -45)))
    if kind == 'cast': u = keys(t, (0, 0), (.35, 1), (.7, 1), (1, 0)); return Pose(ra=(38 + 80 * u, 16, 48 - 20 * u), la=(20 + 120 * u, 26, 30), w=-92 + 34 * u, lean=-4 * u, head=-10 * u)
    if kind == 'chop': s = keys(t, (0, 70), (.45, 168), (.62, 62), (.75, 66), (1, 70)); e = keys(t, (0, 25), (.45, 48), (.62, 14), (1, 25)); return Pose(ra=(s, 2, e, 8), la=(s - 8, 2, e, 12), lean=keys(t, (0, 12), (.45, -4), (.62, 24), (1, 12)), twist=keys(t, (0, 0), (.45, -24), (.62, 16), (1, 0)), rl=(-16, -6), ll=(22, -14), w=keys(t, (0, 40), (.45, 75), (.62, 15), (1, 40)))
    if kind == 'mine': s = keys(t, (0, 60), (.45, 178), (.62, 44), (.75, 48), (1, 60)); e = keys(t, (0, 20), (.45, 40), (.62, 12), (1, 20)); return Pose(ra=(s, 2, e, 8), la=(s - 8, 2, e, 12), lean=keys(t, (0, 18), (.45, -4), (.62, 36), (1, 18)), rl=(-16, -6), ll=(24, -18), w=keys(t, (0, 35), (.45, 70), (.62, 10), (1, 35)))
    if kind == 'hoe': s = keys(t, (0, 60), (.4, 100), (.6, 40), (1, 60)); return Pose(ra=(s, 2, 30, 6), la=(s - 22, 6, 34, 8), lean=keys(t, (0, 22), (.4, 14), (.6, 34), (1, 22)), rl=(-14, -6), ll=(20, -14), w=keys(t, (0, 10), (.4, 25), (.6, 0), (1, 10)))
    if kind == 'pickup': u = keys(t, (0, 0), (.5, 1), (1, 0)); return Pose(ra=(45 + 25 * u, 6, 25), la=(60 - 20 * u, 6, 25), lean=38 + 10 * u, z=-.13, rl=(38, -86), ll=(52, -80), w=60)
    if kind == 'build': s = keys(t, (0, 60), (.4, 128), (.55, 52), (.7, 56), (1, 60)); return Pose(ra=(s, 8, keys(t, (0, 60), (.4, 80), (.55, 24), (1, 60))), la=(48, 4, 40, 8), lean=20, z=-.07, rl=(30, -62), ll=(36, -58), w=keys(t, (0, 60), (.4, 95), (.55, 60), (1, 60)))
    return Pose()
S_ = dict; V = lambda **k: S_(hat='hair', top='tan', skirt=.16, skirtm='team', sash='team', **k)
# name: (kind, look, attack, mount)
U = {
 'villager': ('job', V(weapon=None, leg='tan', arm='white'), None, None), 'villagress': ('job', S_(hat='scarf', top='white', skirt=.36, skirtm='team', leg='white', weapon=None, tall=0, belt='brown', hairm='fair'), None, None),
 'militia': ('foot', S_(hat='cap', weapon='sword', shield='small', chest='hide2'), 'slash', None), 'swordsman': ('foot', S_(hat='nasal', weapon='sword', shield='kite', chest='mail', arm='mail', leg='mail'), 'slash', None), 'champion': ('foot', S_(hat='great', plume='team', weapon='big', chest='steel', arm='steel', leg='steel', pad='steel', glove='steel', fore='steel', fat=1.06), 'heavy', None),
 'spearman': ('foot', S_(hat='cap', hatm='hide2', weapon='spear', shield='round', chest='hide2'), 'thrust', None), 'pikeman': ('foot', S_(hat='kettle', weapon='halberd', chest='steel', arm='mail', leg='brown'), 'thrust', None),
 'archer': ('foot', S_(hat='hood', hatm='green', weapon='bow', quiver=1, chest='hide2'), 'bow', None), 'crossbow': ('foot', S_(hat='kettle', weapon='xbow', quiver=1, chest='mail', arm='mail'), 'aim', None), 'skirmisher': ('foot', S_(hat='cap', hatm='brown', weapon='javelin', shield='oval', quiver=1, arm='skin', leg='skin'), 'throw', None),
 'monk': ('foot', S_(hat='bald', top='brown', skirt=.40, skirtm='brown', leg='brown', sash='team', belt='team', weapon='staff', cape=None, tall=0), 'cast', None), 'monkeast': ('foot', S_(hat='turban', hatm='white', top='white', skirt=.40, skirtm='white', leg='white', sash='team', belt='team', weapon='staff', staff='orb', beard='greyc', tall=0), 'cast', None),
 'scout': ('horse', S_(hat='cap', hatm='brown', weapon='spear', horse='hbay'), 'thrust', None), 'hussar': ('horse', S_(hat='fur', hatm='team', weapon='sabre', horse='hgrey', chest='mail', cape='team', shield='small'), 'slash', None), 'knight': ('horse', S_(hat='nasal', weapon='sword', shield='kite', chest='mail', arm='mail', leg='mail', horse='hblack'), 'slash', None), 'paladin': ('horse', S_(hat='great', plume='team', weapon='lance', shield='kite', chest='steel', arm='steel', leg='steel', pad='steel', horse='hwhite', barding='team', face='steel'), 'thrust', None),
 'horsearcher': ('horse', S_(hat='fur', weapon='recurve', quiver=1, horse='hdun', chest='hide2'), 'bow', None), 'camelrider': ('camel', S_(hat='turban', weapon='sabre', shield='small', top='white', skirtm='white', sash='team'), 'slash', None),
 # each nation's own
 'longbowman': ('foot', S_(hat='kettle', weapon='longbow', quiver=1, top='team', chest=None, leg='white', sash='white', fat=1.05), 'bow', None), 'billman': ('foot', S_(hat='coif', weapon='halberd', chest='mail', top='team', arm='mail', leg='red', sash='white', fat=1.05), 'heavy', None),
 'conquistador': ('horse', S_(hat='morion', plume='red', weapon='gun', chest='steel', pad='steel', leg='red', horse='hbay', beard='hair'), 'aim', None), 'missionary': ('horse', S_(hat='bald', top='brown', skirt=.3, skirtm='brown', leg='brown', sash='team', belt='team', weapon='staff', horse='hgrey', saddle='team'), 'cast', None),
 'tarkan': ('horse', S_(hat='spike', weapon='torch', chest='mail', cape='fur', arm='hide2', horse='hblack', barding='hide2'), 'slash', None), 'raider': ('horse', S_(hat='fur', hatm='hide2', weapon='axe', off=None, chest='fur', arm='skin', horse='hbay', saddle='fur'), 'slash', None),
 'mangudai': ('horse', S_(hat='mongol', weapon='recurve', quiver=1, chest='hide2', pad='steel', horse='hwhite', arm='blue'), 'bow', None), 'keshik': ('horse', S_(hat='mongol', plume='team', weapon='lance', chest='bronze', pad='bronze', arm='hide2', horse='hdun', barding='bronze'), 'thrust', None),
 'warelephant': ('elephant', None, None, None), 'immortal': ('foot', S_(hat='turban', hatm='ochre', weapon='spear', shield='oval', top='ochre', skirt=.34, skirtm='team', leg='ochre', chest='bronze', beard='hair', skin='skin2'), 'thrust', None),
 'repeater': ('foot', S_(hat='china', weapon='repeater', chest='hide2', quiver=1, skirt=.2, leg='white'), 'aim', None), 'lantern': ('engine', lantern, None, None),
 'janissary': ('foot', S_(hat='bork', weapon='gun', top='team', skirt=.26, leg='white', chest=None, sash='ochre', beard='hair', cape=None, belt='ochre'), 'aim', None), 'glider': ('engine', glider, None, None),
 'berserker': ('foot', S_(hat='horned', weapon='baxe', top='fur', chest='fur', arm='skin', skirtm='team', beard='fair', leg='hide2', fat=1.12), 'heavy', None), 'huscarl': ('foot', S_(hat='nasal', weapon='axe', shield='round', chest='mail', arm='mail', cape='team', beard='fair', fat=1.06), 'slash', None),
 'ram': ('engine', ram, None, None), 'mangonel': ('engine', mangonel, None, None), 'trebuchet': ('engine', treb, None, None), 'bombard': ('engine', bombard, None, None), 'merchant': ('engine', merchant, None, None),
 'sheep': ('beast', 'sheep', None, None), 'deer': ('beast', 'deer', None, None),
 'king': ('horse', S_(hat='crown', weapon='big', chest='steel', pad='gold', arm='mail', cape='team', beard='hair', horse='hwhite', barding='team', face='gold'), 'slash', None),
}
JOBS = [('chop', 'chop', 'axe'), ('mine', 'mine', 'pick'), ('farm', 'hoe', 'hoe'), ('pick', 'pickup', None), ('build', 'build', 'hammer'), ('fight', 'slash', 'axe')]
def frames(n):
    """what to draw for each frame: a list of (action name, function)"""
    kind, k, at, _ = U[n]; out = []
    def fig(w, p, g=None, fall=0.):
        def f(s):
            kk = dict(k); kk.update(w or {}); m = np.eye(3) * H; s.push((0, 0, 0), m)
            if kind in ('horse', 'camel'): (horse if kind == 'horse' else camel)(s, kk, g, kk, p, fall)
            else: p.fall = fall; person(s, kk, p)
            s.pop()
        return f
    if kind in ('foot', 'horse', 'camel', 'job'):
        nw = 10 if kind != 'horse' else 8; rid = kind in ('horse', 'camel')
        for i in range(nw): out.append(('walk', fig(None, walk(i / nw, k, rid), i / nw)))
        out.append(('idle', fig(None, walk(0, {**k}, rid) if rid else (lambda p: (setattr(p, 'rl', (-4, -2)), setattr(p, 'll', (6, -4)), setattr(p, 'lean', 1), setattr(p, 'z', 0)) and p)(walk(0, k)))))
        if kind == 'job':
            for nm, a, w in JOBS:
                for i in range(8): out.append((nm, fig({'weapon': w}, act(a, i / 8, {'weapon': w}))))
            for i in range(8): p = walk(i / 8, k); p.ra = (50, 4, 40, 6); p.la = (50, 4, 40, 6); out.append(('haul', (lambda p, i: lambda s: (fig(None, p, i / 8)(s), s.push((0, 0, 0), np.eye(3) * H), s.ball('cloth', .24, 0, .62, .1, 8, sz=.85), s.pop()))(p, i)))
        else:
            for i in range(10): p = act(at, i / 10, k); p.lean = p.lean * (.5 if rid else 1); p.x = 0 if rid else p.x; out.append(('attack', fig(None, p)))
        for i in range(6): t = [.12, .35, .65, .92, 1., 1.][i]; p = Pose(ra=(30 + 60 * t, 30 + 30 * t, 20), la=(40 + 60 * t, 35 + 30 * t, 25), rl=(-10 * t, -30 * t), ll=(24 * t, -44 * t), lean=-10 * t, w=40); out.append(('die', fig(None, p, None, t)))
    elif kind == 'elephant':
        dr = dict(hat='turban', hatm='ochre', top='white', skirt=0, weapon='spear', skin='skin2'); a1 = dict(hat='turban', hatm='team', top='ochre', skirt=.1, weapon='bow', quiver=1, skin='skin2')
        def ef(g, t, fall=0.): c = [(dr, Pose(ra=(50, 10, 40), la=(40, 10, 40), w=-70)), (a1, act('bow', t if t is not None else .0, a1)), (dict(a1, weapon='spear'), Pose(ra=(60, 10, 60), w=-66))]; return lambda s: (s.push((0, 0, 0), np.eye(3) * H * 1.02), elephant(s, None, g, keys(t, (0, 0), (.4, 1), (.6, .1), (1, 0)) if t is not None else 0., c, fall), s.pop())
        out += [('walk', ef(i / 10, None)) for i in range(10)] + [('idle', ef(None, None))] + [('attack', ef(None, i / 10)) for i in range(10)] + [('die', ef(None, None, t)) for t in (.1, .3, .6, .9, 1., 1.)]
    elif kind == 'engine':
        z = H * (1.15 if n in ('ram', 'mangonel', 'bombard') else 1.2 if n == 'trebuchet' else 1.); ef = lambda g, t: lambda s: (s.push((0, 0, 0), np.eye(3) * z), k(s, g, t), s.pop()); nw = 6 if n in ('ram', 'mangonel', 'bombard') else 1 if n == 'trebuchet' else 8; out += [('walk', ef(i / nw, None)) for i in range(nw)] + [('idle', ef(0, None))] + ([('attack', ef(0, i / 10)) for i in range(10)] if n != 'merchant' else [])
    elif kind == 'beast':
        bf = lambda g, e=0., f=0.: lambda s: (s.push((0, 0, 0), np.eye(3) * H * 1.1), small(s, k, g, e, f), s.pop()); out += [('walk', bf(i / 8)) for i in range(8)] + [('idle', bf(None)), ('attack', bf(None, .5)), ('attack', bf(None, 1.))] + [('die', bf(None, 0, t)) for t in (.3, .8, 1.)]
    return out
def draw(n, out, spp=72):
    F = frames(n); parts = []; x0 = y0 = 1e9; x1 = y1 = -1e9
    for d in DIRS:
        for i, (nm, f) in enumerate(F):
            s = Mesh(5); s.push((0, 0, 0), rot('z', rad(d))); f(s); s.pop(); P = np.vstack([np.vstack(e[0]) for e in s.d.values()]); a, b = P @ RIGHT * PPU, -(P @ UP) * PPU; parts.append((s, (a.min(), a.max(), b.min(), b.max()))); x0, x1, y0, y1 = min(x0, a.min()), max(x1, a.max()), min(y0, b.min()), max(y1, b.max())
    x0, y0 = math.floor(x0) - 3, math.floor(y0) - 3; cw, ch = math.ceil(x1) + 3 - x0, math.ceil(y1) + 3 - y0; nf = len(F); cols = nf; rows = len(DIRS); S = Mesh(1); S.d = {}
    for j, (s, _) in enumerate(parts):
        c, r = j % cols, j // cols; off = RIGHT * (c * cw / PPU) - UP * (r * ch / PPU) - VIEW * 4.0 * j
        for k, e in s.d.items():
            t = S.d.setdefault(k, [[], [], [], 0]); V = np.vstack(e[0]) + off; t[0].append(V); t[1].extend([tuple(q + t[3] for q in f) for f in e[1]]); t[2] += e[2]; t[3] += len(V)
    obs = S.build(); W, Ht = cols * cw, rows * ch; c = camera(-x0, -y0, W, Ht); os.makedirs(out, exist_ok=True); mode(0); shoot(f'{out}/{n}.png', spp); mode(1); shoot(f'{out}/{n}.m.png', 10, False); mode(0); bpy.data.objects.remove(c)
    for o in obs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    acts = {}; [acts.setdefault(nm, []).append(i) for i, (nm, _) in enumerate(F)]; json.dump({'cw': cw, 'ch': ch, 'cx': -x0, 'cy': -y0, 'cols': cols, 'rows': rows, 'acts': {a: [v[0], len(v)] for a, v in acts.items()}}, open(f'{out}/{n}.json', 'w')); print('made', n, W, Ht, 'cell', cw, ch, flush=True)
if __name__ == '__main__':
    mats(); mat('rock2', 'rock_face_03', (1, .97, .92), .9, .5)
    for n in sys.argv[1:] or list(U): draw(n, f'{OUT}/units')
