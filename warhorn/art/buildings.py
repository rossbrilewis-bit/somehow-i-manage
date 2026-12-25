"""Every building in every style. usage: python buildings.py STYLE [name ...]   (writes OUT/b_STYLE/*.png)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from styles import *
cos, sin, pi = math.cos, math.sin, math.pi
N = lambda S, *k: S.name in k

def house(s, S, v):
    if N(S, 'steppe'):
        if v == 0: yurt(s, -.1, -.1, .68, .46); s.barrel(.62, .5); s.logs(-.2, .8, n=3, L=.4)
        else: yurt(s, -.38, -.32, .5, .4); yurt(s, .34, .36, .46, .38); s.pole('team', 'timber', .55, -.45, 0, .8); s.crate(-.5, .6)
        return
    if v == 0: block(s, S, -.1, -.12, 1.5, 1.05, .62, axis='x', door='x'); block(s, S, .3, .52, .72, .6, .46, axis='y', wins='y', band=False); s.barrel(.86, .55); s.crate(-.45, .6)
    elif v == 1: block(s, S, -.12, 0, 1.0, 1.55, .66, axis='y', door='x', hip=True); s.box('base', .56, .45, 0, .3, .3, .24); s.barrel(.72, -.6); s.logs(-.05, .92, n=3, L=.5, r=.03)
    else: block(s, S, -.25, -.2, 1.05, 1.1, .98 if not N(S, 'north') else .7, axis='y', floors=2, door='x'); block(s, S, .5, .2, .62, .85, .42, axis='x', wins='x', band=False); s.crate(.2, .85); s.barrel(.0, .8)
    if N(S, 'med', 'west') : s.ivy(-.45 if v == 0 else -.3, .405 if v == 0 else .776 if v == 1 else .351, 0, 'y', .4, .55, 200)
    if N(S, 'west', 'med', 'north') and v < 2: x, y = (-.5, -.35) if v == 0 else (-.3, -.4); s.box('base', x, y, .5, .17, .17, .75 if not N(S, 'north') else .85); s.box('trim', x, y, 1.25 if not N(S, 'north') else 1.35, .21, .21, .04)
def sails(s, x, y, z, side, L=.72):
    s.face(x, y, z, side); s.rod('timber', (0, 0, -.12), (0, 0, .1), .04)
    for i in range(4):
        s.push(M=rot('z', pi / 4 + .2 + pi / 2 * i)); s.box('timber', 0, L / 2, .06, .028, L, .028); [s.box('timber', .07, .16 + t * (L - .2) / 5, .062, .15, .012, .012) for t in range(6)]; s.box('cloth', .075, .16 + (L - .2) / 2, .07, .13, L - .2, .006, v=.8); s.pop()
    s.pop()
def mill(s, S):
    if N(S, 'west', 'med', 'north'):
        s.lathe('wall' if not N(S, 'west') else 'fort', -.15, -.15, 0, [(.52, 0), (.40, 1.05)], 20); s.lathe('base', -.15, -.15, 0, [(.55, 0), (.53, .16)], 20); s.lathe('team', -.15, -.15, .95, [(.425, 0), (.415, .06)], 20, cap=False); s.cone('roof', -.15, -.15, 1.05, .52, .5, 22); s.push((-.15, -.15, 0), rot('z', 0)); opening(s, S, .5, 0, 0, 'x', .24, .42); s.pop(); sails(s, .36, -.15, 1.0, 'x'); s.window('dark', 'timber', -.15, .28, .5, 'y', .1, .14)
    else: block(s, S, -.2, -.2, 1.2, 1.2, .6, door='x', hip=True); [s.lathe('straw' if N(S, 'steppe') else 'wall', .15 + .4 * i, .72, 0, [(.1, 0), (.2, .12), (.2, .28), (.02, .5)], 12) for i in range(-1, 2)]
    [s.sack(.62 + .13 * (i % 2), .35 + .14 * i, 0) for i in range(4)]; s.sack(.68, .5, .1); s.lathe('straw', -.5, .7, 0, [(.24, 0), (.27, .15), (.17, .32), (.01, .42)], 14); s.lathe('trim', .75, -.5, 0, [(.13, 0), (.13, .07)], 14)
def shed(s, S, x, y, a, b, h=.5, axis='x', back=True):
    for p in ((1, 1), (1, -1), (-1, 1), (-1, -1)): s.box('timber', x + p[0] * a * .46, y + p[1] * b * .46, 0, .06, .06, h)
    if back: s.box('wall', x - a * .46, y, 0, .05, b * .9, h); s.box('wall', x, y - b * .46, 0, a * .9, .05, h)
    s.box('timber', x, y, h - .05, a * .98, b * .98, .05); s.box('team', x, y, h - .06, a + .02, b + .02, .045, v=.5); roof(s, S, x, y, h, a, b, axis)
def lumber(s, S):
    yard(s, 'path', 1.8, 1.8); shed(s, S, -.3, -.25, 1.05, 1.15, .5, 'x'); s.logs(.55, -.35, n=4, L=.75, r=.045, ax='x'); s.logs(.1, .66, n=3, L=.62, r=.05); s.logs(-.35, -.1, n=3, L=.5, r=.04, ax='y')
    s.cyl('bark', .7, .55, 0, .1, .15, 10); s.cyl('cutwood', .7, .55, .15, .09, .004, 10); s.rod('cutwood', (.72, .5, .16), (.9, .32, .42), .012); s.box('iron', .72, .52, .15, .03, .09, .06); [s.box('plank', -.55, .62 + .0 * i, .03 * i, .12, .5, .025) for i in range(5)]
def mining(s, S):
    yard(s, 'path', 1.8, 1.8); shed(s, S, -.32, -.3, 1.0, 1.0, .5, 'y'); r = s.r
    for i in range(16): s.push((.45 + r.gauss(0, .13), .55 + r.gauss(0, .14), 0), rot('z', r.uniform(0, 6)) @ rot('x', r.uniform(-.4, .4))); q = r.uniform(.05, .11); s.box('rock' if i % 4 else 'ore', 0, 0, 0, q * 1.4, q, q, wob=.02, top=.7); s.pop()
    s.push((.62, -.35, 0)); s.box('wood', 0, 0, .09, .3, .42, .17, top=1.15); [wheel(s, .17 * i, .13 * j, .07, .07, 'x') for i in (-1, 1) for j in (-1, 1)]; [s.box('ore' if j % 2 else 'rock', r.uniform(-.1, .1), -.15 + .06 * j, .22, .09, .08, .08, wob=.02) for j in range(6)]; s.pop()
    s.rod('cutwood', (-.35, .5, 0), (-.2, .3, .42), .013); s.rod('iron', (-.3, .22, .4), (-.12, .36, .43), .014); s.barrel(-.6, .55); s.crate(-.35, .7)
def barracks(s, S):
    yard(s, 'path', 2.75, 2.75); block(s, S, -.85, 0, .85, 2.5, .72, axis='y', door='x'); block(s, S, .25, -.85, 1.35, .8, .62, axis='x'); 
    if N(S, 'steppe', 'north'): shed(s, S, .1, .95, .9, .55, .5, 'x', back=False)
    else: turret(s, S, -.8, 1.0, .26, 1.15, cone=False)
    dummy(s, .35, .15); dummy(s, .8, .45); rack(s, -.25, .3, .6); s.pole('team', 'timber', 1.15, -.3, 0, 1.1, .36, .22); s.pole('team', 'timber', 1.15, 1.15, 0, 1.1, .36, .22); s.barrel(1.15, .7); s.crate(1.1, .5); fence(s, (1.25, .1), (1.25, 1.2))
def arange(s, S):
    yard(s, 'path', 2.75, 2.75); block(s, S, -.8, -.7, .95, 1.1, .66, axis='x', door='x'); shed(s, S, -.95, .7, .7, 1.1, .46, 'y'); target(s, -.1, -.1 - .9); target(s, -.1, -.45); target(s, -.1, .1); [s.rod('timber', (1.2, y, 0), (1.2, y, .26), .018) for y in (-1.1, -.4, .3, 1.0)]; s.rod('timber', (1.2, -1.15, .24), (1.2, 1.05, .24), .015); rack(s, .45, .9, .5); s.pole('team', 'timber', 1.2, 1.25, 0, 1.1, .36, .22); s.pole('team', 'timber', -.15, 1.2, 0, 1.1, .36, .22); [s.lathe('straw', .9, .7 + .22 * i, 0, [(.1, 0), (.1, .16)], 10) for i in range(2)]
def stable(s, S):
    yard(s, 'path', 2.75, 2.75); block(s, S, -.75, 0, 1.0, 2.45, .62, axis='y', wins='', door=None)
    for y in (-.8, -.27, .27, .8): opening(s, S, -.25, y, 0, 'x', .32, .48, door=False); s.box('wood', -.235, y, 0, .03, .3, .2)
    fence(s, (0, -1.2), (1.2, -1.2)); fence(s, (1.2, -1.2), (1.2, 1.2)); fence(s, (0, 1.2), (.7, 1.2)); s.box('wood', .75, -.75, 0, .22, .6, .14); s.box('straw', .75, -.75, .1, .17, .54, .07); [s.box('straw', .5 + .16 * (i % 2), .75 + .2 * (i // 2), 0, .15, .19, .13) for i in range(4)]; s.box('straw', .58, .84, .13, .15, .19, .13); s.pole('team', 'timber', 1.2, 1.2, 0, 1.0, .34, .2); s.barrel(.15, 1.05)
def smith(s, S):
    yard(s, 'path', 2.6, 2.6); block(s, S, -.55, -.35, 1.15, 1.5, .66, axis='y', door='x'); shed(s, S, .35, .72, 1.1, .85, .5, 'x', back=False); s.box('fort', -.1, .9, 0, .4, .4, 1.25, top=.8); s.box('trim', -.1, .9, 1.25, .36, .36, .06); s.box('dark', .11, .9, .14, .02, .22, .2); s.box('fire', .115, .9, .14, .02, .18, .07); s.cyl('bark', .55, .55, 0, .085, .17, 10); s.box('iron', .55, .55, .17, .1, .2, .07, top=1.25); rack(s, .95, -.45, .55); s.barrel(.85, .15); s.barrel(1.0, .22); [s.box('iron', .75, -.9 + .05 * i, 0, .3, .035, .03 + .01 * i) for i in range(5)]; s.pole('team', 'timber', 1.1, 1.1, 0, .95, .32, .18)
def stall(s, x, y, a, b, h=.46, ax='x', c='team'):
    for p in ((1, 1), (1, -1), (-1, 1), (-1, -1)): s.rod('timber', (x + p[0] * a / 2, y + p[1] * b / 2, 0), (x + p[0] * a / 2, y + p[1] * b / 2, h + (.13 if (p[0] if ax == 'x' else p[1]) < 0 else 0)), .015)
    L = b if ax == 'x' else a; n = max(4, round(L / .11))
    for i in range(n):
        u0, u1 = -L / 2 - .03 + (L + .06) * i / n, -L / 2 - .03 + (L + .06) * (i + 1) / n; f = lambda q, u, z: (x + q, y + u, z) if ax == 'x' else (x + u, y + q, z); w = (a if ax == 'x' else b) / 2; m = c if i % 2 else 'awning'; P = [f(w + .08, u0, h - .03), f(w + .08, u1, h - .03), f(-w - .03, u1, h + .16), f(-w - .03, u0, h + .16)]; P = P if ax == 'x' else P[::-1]; s.poly(m, P, .5); e = [f(w + .08, u0, h - .09), f(w + .08, u1, h - .09), f(w + .08, u1, h - .03), f(w + .08, u0, h - .03)]; s.poly(m, e if ax == 'x' else e[::-1], .5)
    s.box('wood', x, y, 0, a * .7, b * .7, .2); r = s.r
    for i in range(12): s.ball(r.choice(['red', 'crop', 'wheat', 'gold', 'cloth']), x + r.uniform(-.3, .3) * a, y + r.uniform(-.3, .3) * b, .22, .035, 6)
def market(s, S):
    yard(s, 'paving', 2.8, 2.8); block(s, S, -.75, -.75, 1.1, 1.1, .85 if not N(S, 'north') else .62, axis='x', door='x', floors=2 if not N(S, 'north', 'steppe') else 1); stall(s, .75, -.85, .6, .8); stall(s, .8, .25, .55, .75); stall(s, -.85, .85, .85, .6, ax='y'); stall(s, .1, .9, .65, .5, ax='y'); [s.barrel(-.05 + .13 * i, .1 + .03 * i) for i in range(3)]; [s.crate(.2, -.35 + .16 * i) for i in range(2)]; s.sack(.4, -.2); s.sack(-.2, .3); s.pole('team', 'timber', 1.25, 1.2, 0, 1.0, .34, .2)
def church(s, S, big=1.):
    k = big; s.push((0, 0, 0), np.eye(3) * k); n = S.name
    if n == 'west':
        yard(s, 'paving', 2.6, 2.6); block(s, S, -.35, 0, 1.15, 2.2, .85, axis='y', frame=False, wins='x'); s.box('fort', .2, 0, 0, .001, .001, .001)
        for y in (-.9, -.35, .35): s.box('trim', .28, y - .2, 0, .14, .08, .72, top=(.4, 1))
        block(s, S, .32, .1, .9, .62, .8, axis='x', frame=False, wins='', door='x'); s.box('fort', -.35, .95, 0, .72, .72, 1.75, top=.95); s.merlons('fort', -.35, .95, 1.75, .74, .74, cap='trim'); s.cone('roof2', -.35, .95, 1.8, .34, .75, 8); [s.arch('dark', 'trim', -.35 + (.345 if q == 'x' else 0), .95 + (.345 if q == 'y' else 0), 1.25, q, .17, .34) for q in 'xy']; s.face(.77, .1, .95, 'x'); s.lathe('trim', 0, 0, 0, [(.13, 0), (.13, .03)], 14); s.lathe('blueglass', 0, 0, .02, [(.095, 0), (.095, .02)], 14); s.pop(); s.rod('gold', (-.35, .95, 2.5), (-.35, .95, 2.75), .013); s.rod('gold', (-.35, .88, 2.66), (-.35, 1.02, 2.66), .013); s.bush(.85, .9, 0, .2); s.bush(.9, -.8, 0, .17); s.ivy(-.1, 1.31, 0, 'y', .3, .8, 200)
    elif n == 'med':
        yard(s, 'paving', 2.6, 2.6); block(s, S, -.25, -.1, 1.9, .85, .85, axis='x', wins='', band=False); block(s, S, -.3, -.1, .8, 2.1, .8, axis='y', wins='x', band=False); s.cyl('fort', -.3, -.1, .9, .4, .55, 20); [s.push((-.3 + cos(a) * .4, -.1 + sin(a) * .4, 1.02), rot('z', a)) or s.box('dark', 0, 0, 0, .02, .07, .25) or s.pop() for a in np.arange(-.6, 2.4, .5)]; s.lathe('team', -.3, -.1, 1.4, [(.415, 0), (.415, .05)], 20, cap=False); s.cone('roof2', -.3, -.1, 1.45, .48, .55, 24); s.rod('gold', (-.3, -.1, 1.95), (-.3, -.1, 2.2), .013); s.rod('gold', (-.3, -.17, 2.12), (-.3, -.03, 2.12), .013); opening(s, S, .7, -.1, 0, 'x', .28, .5); s.box('fort', .55, .75, 0, .5, .5, 1.5, top=.95); s.box('wall', .55, .75, 1.5, .55, .55, .35); [s.arch('dark', 'trim', .55 + (.275 if q == 'x' else 0), .75 + (.275 if q == 'y' else 0), 1.52, q, .17, .28) for q in 'xy']; s.hip('roof', .55, .75, 1.85, .55, .55, .3); s.bush(.9, -.85, 0, .2); [s.lathe('leafdark', .3, -.85 + .0 * i, 0, [(.03, 0), (.09, .15), (.07, .5), (.01, .75)], 9) for i in range(1)]; s.ivy(-.3, .951, 0, 'y', .5, .7, 260)
    elif n == 'steppe':
        yard(s, 'path', 2.6, 2.6); yurt(s, -.15, -.1, .92, .62); s.rod('gold', (-.15, -.1, 1.15), (-.15, -.1, 1.45), .02); s.ball('gold', -.15, -.1, 1.4, .05, 8); [s.pole('team', 'timber', x, y, 0, 1.4, .3, .5) for x, y in ((1.05, .7), (.7, 1.05), (1.1, -.7))]; s.push((.95, .15, 0)); [s.box('rock', 0, 0, .08 * i, .34 - .06 * i, .34 - .06 * i, .09, wob=.02) for i in range(4)]; s.pop()
    elif n == 'mid':
        yard(s, 'paving', 2.6, 2.6); s.box('wall', -.3, -.2, 0, 1.6, 1.6, .8); s.box('base', -.3, -.2, 0, 1.64, 1.64, .1); s.box('trim', -.3, -.2, .8, 1.7, 1.7, .06); s.box('team', -.3, -.2, .72, 1.62, 1.62, .05, v=.5); dome(s, -.3, -.2, .84, .62, drum=.2, onion=.12, n=24); opening(s, S, .5, -.2, 0, 'x', .42, .62); [s.arch('dark', 'trim', .5, y, .2, 'x', .12, .3, frame=.025) for y in (-.75, .35)]; [s.arch('dark', 'trim', x, .6, .2, 'y', .14, .32, frame=.025) for x in (-.8, -.3, .2)]; minaret(s, .75, .95, 1.9); [dome(s, x, y, .86, .15, drum=.05, n=10, tip=False) for x, y in ((.33, .43), (.33, -.83), (-.93, .43))]; s.bush(.95, -.95, 0, .16)
    elif n == 'east':
        yard(s, 'paving', 2.6, 2.6); s.box('base', -.1, -.1, 0, 2.1, 2.1, .16); s.push((-.1, -.1, .16)); z = 0
        for i, a in enumerate((1.45, 1.1, .78)): block(s, S, 0, 0, a, a, .42, z=z, rf=False, band=i == 0, door='x' if i == 0 else None); pagoda(s, S, 0, 0, z + .42, a, a, .3 if i < 2 else .55, .2, top=i == 2); z += .62
        s.rod('gold', (0, 0, z + .3), (0, 0, z + .65), .02, .005); [s.ball('gold', 0, 0, z + .4 + .07 * i, .045 - .008 * i, 8) for i in range(4)]; s.pop(); [s.box('base', 1.02 + .1 * i, -.1, 0, .1, .5, .13 - .05 * i) for i in range(2)]; s.lathe('iron', 1.05, .8, 0, [(.05, 0), (.12, .1), (.1, .2), (.13, .22)], 10); s.bush(.95, -.95, 0, .16)
    elif n == 'north':
        yard(s, 'path', 2.6, 2.6); s.push((-.1, -.05, 0)); a, z = 1.7, 0
        for i, (w, h, rh) in enumerate(((1.75, .4, .45), (1.15, .32, .42), (.66, .3, .0))):
            s.box('wall', 0, 0, z, w, w * .82, h + (.12 if i else 0)); s.box('team', 0, 0, z + h - .06, w + .02, w * .82 + .02, .045, v=.5)
            if i < 2: nw = (1.15, .66)[i]; skirt(s, 'roof', 0, 0, z + h - .04, w + .22, w * .82 + .22, z + h + rh, nw, nw * .82, .07, .1, 'slate'); z += h + rh * .8
            else: z += h; s.gable('roof', 'wall', 0, 0, z, .66, .55, .5, .08, 'x', 'slate', .07, .1, end='timber'); s.cone('roof', 0, 0, z + .35, .17, .75, 8); s.rod('gold', (0, 0, z + 1.0), (0, 0, z + 1.25), .012)
        opening(s, S, .875, 0, 0, 'x', .3, .36); s.gable('roof', None, .95, 0, .4, .4, .5, .35, .05, 'x', 'slate', .07, .1, end='timber'); [s.rod('timber', (.33 + .0 * q, q * .0, 1.9), (.52, 0, 2.12), .025, .012) for q in (1,)]; s.pop(); [s.push((x, y, 0), rot('z', .3)) or s.box('rock', 0, 0, 0, .06, .16, .34, wob=.02) or s.pop() for x, y in ((1.05, .75), (.8, 1.0), (1.05, -.85))]
    s.pop()
def minaret(s, x, y, h, r=.13):
    s.box('base', x, y, 0, r * 2.6, r * 2.6, .3); s.lathe('wall', x, y, .3, [(r, 0), (r * .85, h - .3)], 14); [s.lathe('blue', x, y, h * t, [(r * .97, 0), (r * .96, .05)], 14, cap=False) for t in (.35, .6)]; s.lathe('trim', x, y, h, [(r * .85, -.08), (r * 1.5, .02), (r * 1.5, .06)], 14); s.lathe('trim', x, y, h + .06, [(r * 1.45, 0), (r * 1.45, .08), (r * 1.3, .08), (r * 1.3, 0)], 14, cap=False); s.cyl('wall', x, y, h + .06, r * .65, .26, 12); s.cone('roof', x, y, h + .32, r * .85, .42, 12, .08, w=.06); s.rod('gold', (x, y, h + .7), (x, y, h + .88), .01)
def siege(s, S):
    yard(s, 'path', 2.75, 2.75); shed(s, S, -.55, -.45, 1.55, 1.7, .72, 'x'); s.logs(.75, -.95, n=3, L=.8, r=.05); [s.box('plank', .9, -.35 + .0 * i, .03 * i, .7, .16, .028) for i in range(5)]
    s.push((.55, .55, 0), rot('z', .25)); [s.box('timber', .0, y, .12, .85, .06, .08) for y in (-.2, .2)]; [s.box('timber', x, 0, .12, .06, .44, .08) for x in (-.3, .3)]; [wheel(s, x, y, .12, .12, 'y') for x in (-.3, .3) for y in (-.27, .27)]; [s.beam('timber', (-.05, y, .18), (.1, y, .5), .05) for y in (-.18, .18)]; s.rod('timber', (.1, -.2, .5), (.1, .2, .5), .025); s.pop(); wheel(s, -.2, 1.02, .16, .16, 'y'); wheel(s, -.5, 1.05, .16, .16, 'y'); s.barrel(-.8, 1.0); s.push((-1.0, .9, 0)); [s.ball('rock', .1 * (i % 3), .1 * (i // 3), .05, .055, 8) for i in range(6)]; s.pop(); s.pole('team', 'timber', 1.2, 1.2, 0, 1.0, .34, .2)
def univ(s, S):
    yard(s, 'paving', 2.75, 2.75)
    if N(S, 'steppe'): yurt(s, -.6, -.55, .62, .5); yurt(s, .62, -.7, .45, .42); shed(s, S, -.6, .75, 1.1, .8, .5)
    else: block(s, S, -.5, 0, 1.05, 2.3, .62 if N(S, 'north') else .98, axis='y', floors=1 if N(S, 'north') else 2, door='x'); block(s, S, .45, -.8, .95, .75, .55, axis='x', wins='xy')
    if N(S, 'mid'): dome(s, -.5, .75, .98, .38, onion=.12)
    elif not N(S, 'steppe'): turret(s, S, -.45, .85, .28, 1.45, cone=True, flag=False)
    s.push((.6, .5, 0)); s.lathe('trim', 0, 0, 0, [(.22, 0), (.2, .1), (.1, .14), (.1, .32)], 14)
    for a in (0, 1.05, 2.1): s.push((0, 0, .52), rot('z', a) @ rot('x', 1.2)); s.lathe('gold', 0, 0, -.01, [(.2, 0), (.2, .025), (.18, .025), (.18, 0), (.2, 0)], 22, cap=False); s.pop()
    s.ball('gold', 0, 0, .52, .06, 9); s.pop(); s.bush(1.05, 1.05, 0, .18); s.bush(1.1, -.2, 0, .15); s.pole('team', 'timber', .2, 1.2, 0, 1.0, .34, .2)
def tower(s, S):
    n = S.name
    if n in ('west', 'north'): turret(s, S, 0, 0, .36, 1.75, cone=n == 'north'); s.lathe('base', 0, 0, 0, [(.43, 0), (.37, .2)], 22)
    elif n == 'med':
        s.box('fort', 0, 0, 0, .78, .78, 1.6, top=.92); s.corbels('trim', 0, 0, 1.72, .72, .72); s.box('wall', 0, 0, 1.6, .84, .84, .42); s.box('team', 0, 0, 1.72, .86, .86, .05, v=.5); s.hip('roof', 0, 0, 2.02, .84, .84, .42); win(s, S, .42, 0, 1.8, 'x', .13, .16); win(s, S, 0, .42, 1.8, 'y', .13, .16); s.slit('dark', .37, 0, .9, 'x'); s.slit('dark', 0, .37, 1.1, 'y'); s.arch('dark', 'trim', .39, 0, 0, 'x', .22, .4, door='wood'); s.ivy(.15, .39, 0, 'y', .4, 1.1, 320)
    else: turret(s, S, 0, 0, .37, 1.7)
    if n != 'med': s.push((.0, 0, 0)); opening(s, S, .375 if n not in ('west', 'north') else .36, 0, 0, 'x', .2, .38); s.pop()
def wallrun(s, S, a, b, x, y, ax, t=.34, h=.82):
    """a wall from a to b along an axis, with a walkway and battlements"""
    L = b - a; c = (a + b) / 2; q = (x + c, y) if ax == 'x' else (x, y + c); d = (L, t) if ax == 'x' else (t, L); s.box('fort', *q, 0, *d, h); s.box('trim', *q, h - .13, d[0] + (0 if ax == 'x' else .05), d[1] + (.05 if ax == 'x' else 0), .05); s.merlons('fort', *q, h, *d, t=.08, h=.17, w=.13, gap=.1, cap=None, sides='ns' if ax == 'x' else 'ew', low=.06)
def castle(s, S):
    n = S.name; H = 1.0; c = 1.48
    s.box('rock', 0, 0, -.02, 3.75, 3.75, .1, top=.96, wob=.03); r = s.r
    for i in range(34): a = r.uniform(-1.85, 1.85); p = (r.uniform(1.72, 1.92), a) if i % 2 else (a, r.uniform(1.72, 1.92)); s.push((*p, -.03), rot('z', r.uniform(0, 6)) @ rot('x', r.uniform(-.3, .3))); q = r.uniform(.1, .22); s.box('rock', 0, 0, 0, q * 1.3, q, q * .9, top=.65, wob=.035); s.pop()
    s.box('paving', 0, 0, .08, 3.2, 3.2, .03); s.push((0, 0, .06))
    wallrun(s, S, -c, c, c, 0, 'y', .36, H); wallrun(s, S, -c, c, 0, c, 'x', .36, H); wallrun(s, S, -c, c, -c, 0, 'y', .36, H); wallrun(s, S, -c, c, 0, -c, 'x', .36, H)
    cone = n in ('west', 'steppe', 'mid', 'east', 'north')
    for x, y in ((-c, -c), (-c, c), (c, -c), (c, c)): turret(s, S, x, y, .37, 1.45 if (x, y) != (-c, -c) else 1.7, cone=cone)
    for y in (-.38, .38): turret(s, S, c + .08, y, .23, 1.2, cone=False)
    s.box('fort', c + .05, 0, 0, .42, .56, 1.12); opening(s, S, c + .27, 0, 0, 'x', .34, .58, door=False); s.push((c + .275, 0, 0)); [s.box('iron', 0, -.13 + .065 * i, .22, .02, .018, .36) for i in range(5)]; [s.box('iron', 0, 0, .3 + .1 * i, .02, .32, .018) for i in range(3)]; s.pop()
    s.push((-.42, -.36, 0)) # the keep
    if n == 'west': s.box('fort', 0, 0, 0, 1.35, 1.35, 2.15, top=.96); s.box('trim', 0, 0, 1.2, 1.37, 1.37, .05); [turret(s, S, x, y, .2, 2.45, cone=True, flag=False) for x, y in ((-.62, -.62), (-.62, .62), (.62, -.62), (.62, .62))]; s.merlons('fort', 0, 0, 2.15, 1.36, 1.36, cap='trim'); s.gable('roof2', 'fort', 0, 0, 2.2, .95, .95, .55, .04, 'x', 'slate', .07, .1)
    elif n == 'med': s.box('fort', 0, 0, 0, 1.3, 1.3, 2.3, top=.94); s.corbels('trim', 0, 0, 2.3, 1.22, 1.22); s.box('fort', 0, 0, 2.3, 1.36, 1.36, .14); s.merlons('fort', 0, 0, 2.44, 1.36, 1.36, cap='trim'); s.box('fort', -.25, -.25, 2.3, .6, .6, .75); s.merlons('fort', -.25, -.25, 3.05, .62, .62, cap='trim'); block(s, S, 1.0, .75, .75, .8, .75, axis='x', wins='xy', band=False)
    elif n == 'steppe': s.box('fort', 0, 0, 0, 1.45, 1.45, .95, top=.96); s.box('wall', 0, 0, .95, 1.3, 1.3, .7); s.merlons('timber', 0, 0, .95, 1.45, 1.45, h=.2); skirt(s, 'roof2', 0, 0, 1.6, 1.65, 1.65, 2.0, .95, .95, .1, .11, 'slate'); s.box('wall', 0, 0, 1.9, .9, .9, .35); s.hip('roof2', 0, 0, 2.25, .9, .9, .6, .14, 'slate', .1, .1); s.rod('gold', (0, 0, 2.8), (0, 0, 3.05), .02)
    elif n == 'mid': s.box('fort', 0, 0, 0, 1.45, 1.45, 1.55, top=.97); s.merlons('fort', 0, 0, 1.55, 1.42, 1.42, cap='trim'); dome(s, 0, 0, 1.55, .52, drum=.25, onion=.14, n=24); [dome(s, x, y, 1.65, .15, drum=.1, n=10) for x, y in ((.55, .55), (.55, -.55), (-.55, .55))]; s.box('blue', 0, 0, 1.36, 1.43, 1.43, .08)
    elif n == 'east':
        s.box('fort', 0, 0, 0, 1.6, 1.6, .85, top=.88); z = .85
        for i, a in enumerate((1.3, 1.0, .7)): block(s, S, 0, 0, a, a, .36, z=z, rf=False, band=False); pagoda(s, S, 0, 0, z + .36, a, a, .28 if i < 2 else .5, .2, top=i == 2); z += .55
        s.rod('gold', (0, 0, z + .25), (0, 0, z + .55), .02, .006)
    elif n == 'north': s.box('fort', 0, 0, 0, 1.45, 1.6, 1.0, top=.96); s.box('wall', 0, 0, 1.0, 1.4, 1.5, .55); s.gable('roof', 'wall', 0, 0, 1.55, 1.4, 1.5, 1.0, .12, 'x', 'slate', .08, .12, end='timber'); s.cone('roof', 0, 0, 2.3, .22, .75, 8)
    if n not in ('east',): [win(s, S, .67, y, 1.35 if n != 'steppe' else 1.15, 'x', .12, .2) for y in (-.3, .3)]; [win(s, S, x, .67, 1.35 if n != 'steppe' else 1.15, 'y', .12, .2) for x in (-.3, .3)]
    s.flag('team', 'wood', .69, 0, 1.25, 'x', .26, .62) if n != 'east' else 0; s.flag('team', 'wood', 0, .69, 1.25, 'y', .26, .62) if n != 'east' else 0; s.pop()
    s.flag('team', 'wood', c + .19, -.85, .84, 'x', .2, .45); s.flag('team', 'wood', c + .19, .85, .84, 'x', .2, .45); [s.flag('team', 'wood', x, c + .19, .84, 'y', .2, .45) for x in (-.75, 0, .75)]; s.pop(); n in ('west', 'med') and s.ivy(.35, c + .19, .05, 'y', .5, .7, 300)
def centre(s, S):
    """the town centre"""
    yard(s, 'paving', 3.8, 3.8); n = S.name
    if n == 'steppe':
        yurt(s, -.45, -.4, 1.15, .72); yurt(s, 1.0, -1.15, .5, .4); yurt(s, -1.15, 1.1, .52, .4)
    else:
        block(s, S, -.65, -.5, 1.5, 2.0, .72 if n == 'north' else .95, axis='y', floors=1 if n == 'north' else 2, door='x'); block(s, S, .6, -.95, 1.2, 1.0, .6, axis='x', door=None); block(s, S, -.95, 1.15, 1.0, .95, .6, axis='y' if n != 'west' else 'x', wins='xy')
        if n == 'mid': dome(s, -.65, -.6, 1.0, .5, onion=.12, n=22); minaret(s, .28, .62, 1.75, .12)
        elif n == 'east': s.push((.2, .7, 0)); s.box('fort', 0, 0, 0, .75, .75, .9, top=.92); block(s, S, 0, 0, .62, .62, .36, z=.9, rf=False, band=True); pagoda(s, S, 0, 0, 1.26, .62, .62, .5, .17); s.pop()
        else: s.push((.18, .7, 0)); s.box('fort' if n != 'north' else 'wall', 0, 0, 0, .66, .66, 1.55, top=.95); s.box('wall', 0, 0, 1.55, .7, .7, .34); [s.arch('dark', 'trim', .35 if q == 'x' else 0, .35 if q == 'y' else 0, 1.57, q, .2, .26) for q in 'xy']; s.ball('gold', .2, .2, 1.66, .07, 8); s.box('team', 0, 0, 1.5, .72, .72, .06, v=.5); (s.hip('roof', 0, 0, 1.89, .7, .7, .42 if n == 'med' else .7, .1, S.kind, S.w, S.l)); s.pop()
    shed(s, S, 1.15, .95, .95, 1.1, .5, 'y', back=False); s.lathe('base', .95, .0, 0, [(.2, 0), (.2, .17), (.14, .17), (.14, .05)], 16); s.lathe('water', .95, .0, .1, [(.145, 0), (.145, .01)], 14); [s.rod('timber', (.95, q, .15), (.95, q, .5), .015) for q in (-.17, .17)]; s.rod('timber', (.95, -.2, .5), (.95, .2, .5), .018); s.barrel(1.0, .8); s.barrel(1.14, .85); s.crate(1.25, 1.15); s.sack(1.05, 1.2); s.sack(1.35, .85); s.logs(.35, 1.6, n=3, L=.5, r=.035)
    s.pole('team', 'timber', 1.75, 1.75, 0, 1.5, .46, .28); s.pole('team', 'timber', 1.75, -1.75, 0, 1.5, .46, .28); n in ('west', 'med') and (s.bush(-.2, 1.7, 0, .17), s.ivy(-1.1, 1.626, 0, 'y', .4, .5, 160))
def wonder(s, S):
    n = S.name; yard(s, 'paving', 4.8, 4.8, h=.03); s.box('base', 0, 0, 0, 4.4, 4.4, .16); s.push((0, 0, .16))
    if n == 'west':
        s.box('fort', -.3, 0, 0, 3.2, 1.25, 1.55); s.gable('roof2', 'fort', -.3, 0, 1.55, 3.2, 1.25, .95, .06, 'x', 'slate', .08, .11); s.box('fort', -.6, 0, 0, 1.15, 3.3, 1.5); s.gable('roof2', 'fort', -.6, 0, 1.5, 1.15, 3.3, .85, .06, 'y', 'slate', .08, .11); [turret(s, S, 1.45, y, .34, 2.6) for y in (-.72, .72)]; s.box('fort', -.6, 0, 1.4, .85, .85, 1.35); s.merlons('fort', -.6, 0, 2.75, .87, .87, cap='trim'); s.cone('roof2', -.6, 0, 2.8, .42, 1.7, 8); s.rod('gold', (-.6, 0, 4.4), (-.6, 0, 4.75), .02); opening(s, S, 1.32, 0, 0, 'x', .5, .85); s.face(1.31, 0, 1.45, 'x'); s.lathe('trim', 0, 0, 0, [(.3, 0), (.3, .04)], 18); s.lathe('blueglass', 0, 0, .02, [(.24, 0), (.24, .03)], 18); [s.box('trim', 0, 0, .04, .48, .02, .015) if i == 0 else (s.push(M=rot('z', i * pi / 4)), s.box('trim', 0, 0, .04, .48, .02, .015), s.pop()) for i in range(4)]; s.pop()
        for x in (-1.6, .35, .9): s.box('trim', x, .72, 0, .1, .26, 1.3, top=(1, .4)); s.cone('roof2', x, .85, 1.0, .08, .3, 8); s.arch('blueglass', 'trim', x + .25, .628, .35, 'y', .2, .75, frame=.03)
        s.arch('blueglass', 'trim', -.6, 1.655, .3, 'y', .5, 1.0); s.arch('blueglass', 'trim', -.02, 1.15, .3, 'x', .3, .8)
    elif n == 'med':
        s.box('wall', -.4, -.3, 0, 2.6, 2.9, 1.0); s.box('team', -.4, -.3, .9, 2.62, 2.92, .06, v=.5); skirt(s, 'roof', -.4, -.3, 1.0, 2.8, 3.1, 1.35, 1.9, 2.2, .075, .11, 'barrel'); s.box('wall', -.4, -.3, 1.2, 1.9, 2.2, .55); s.hip('roof', -.4, -.3, 1.75, 1.9, 2.2, .55); s.cyl('fort', -.4, -.3, 2.0, .5, .6, 20); s.cone('roof2', -.4, -.3, 2.6, .58, .7, 24); [s.arch('dark', 'trim', .9, y, 0, 'x', .32, .62) for y in np.arange(-1.45, 1.0, .46)]; [s.arch('dark', 'trim', x, 1.15, 0, 'y', .32, .62) for x in np.arange(-1.4, .8, .46)]; s.push((1.45, 1.4, 0)); s.box('fort', 0, 0, 0, .85, .85, 2.7, top=.96); s.box('trim', 0, 0, 2.7, .92, .92, .07); [s.arch('dark', 'trim', .41 if q == 'x' else o, .41 if q == 'y' else o, h, q, .15, .34, frame=.03) for q in 'xy' for h in (.8, 1.45, 2.1) for o in (-.17, .17)]; s.box('wall', 0, 0, 2.77, .7, .7, .6); [s.arch('dark', 'trim', .35 if q == 'x' else 0, .35 if q == 'y' else 0, 2.8, q, .24, .46) for q in 'xy']; s.hip('roof', 0, 0, 3.37, .7, .7, .5); s.rod('gold', (0, 0, 3.8), (0, 0, 4.15), .018); s.pop(); [s.bush(x, y, 0, .2) for x, y in ((1.6, -.6), (1.7, -1.3), (-.6, 1.7))]
    elif n == 'steppe':
        s.box('fort', 0, 0, 0, 3.6, 3.6, .5, top=.96); s.merlons('timber', 0, 0, .5, 3.5, 3.5); s.push((0, 0, .5)); yurt(s, -.2, -.2, 1.35, .9); s.rod('gold', (-.2, -.2, 1.6), (-.2, -.2, 2.35), .05, .01); [s.lathe('gold', -.2, -.2, 1.65 + .16 * i, [(.16 - .03 * i, 0), (.13 - .03 * i, .06)], 12) for i in range(4)]; s.pop(); [turret(s, S, x, y, .32, 1.5) for x, y in ((1.7, 1.7), (1.7, -1.7), (-1.7, 1.7), (-1.7, -1.7))]; opening(s, S, 1.77, 0, 0, 'x', .5, .5); [s.pole('team', 'timber', 1.95, y, 0, 2.0, .4, .7) for y in (-.55, .55)]
    elif n == 'mid':
        s.box('wall', -.2, -.2, 0, 3.0, 3.0, 1.35); s.box('trim', -.2, -.2, 1.35, 3.1, 3.1, .07); s.box('blue', -.2, -.2, 1.18, 3.02, 3.02, .09); s.merlons('trim', -.2, -.2, 1.42, 3.05, 3.05, h=.12, low=.02); dome(s, -.2, -.2, 1.42, 1.05, drum=.42, onion=.13, n=32); [dome(s, x, y, 1.42, .36, drum=.15, n=16, onion=.1) for x, y in ((.85, .85), (.85, -1.25), (-1.25, .85))]; opening(s, S, 1.3, -.2, 0, 'x', .8, 1.15); [opening(s, S, 1.3, y, .05, 'x', .3, .5, door=False) for y in (-1.3, -.9, .5, .9)]; [opening(s, S, x, 1.3, .05, 'y', .3, .5, door=False) for x in (-1.3, -.8, -.2, .4, .9)]; [minaret(s, x, y, 2.9, .17) for x, y in ((1.75, 1.75), (1.75, -1.85), (-1.85, 1.75), (-1.85, -1.85))]; s.box('water', 1.85, -.2, 0, .5, 1.2, .02)
    elif n == 'east':
        s.box('base', 0, 0, 0, 3.4, 3.4, .2); z = .2
        for i in range(6): a = 2.3 - .32 * i; block(s, S, 0, 0, a, a, .42, z=z, rf=False, band=i == 0, door='x' if i == 0 else None); pagoda(s, S, 0, 0, z + .42, a, a, .27 if i < 5 else .55, .24, top=i == 5); z += .62
        s.rod('gold', (0, 0, z + .2), (0, 0, z + .95), .035, .006); [s.lathe('gold', 0, 0, z + .4 + .09 * i, [(.1 - .013 * i, 0), (.1 - .013 * i, .03)], 12) for i in range(5)]; [s.box('base', 1.75 + .13 * i, 0, 0, .13, .8, .17 - .05 * i) for i in range(3)]; [s.push((1.95, y, 0)) or s.box('trim', 0, 0, 0, .1, .1, .5) or s.box('white', 0, 0, .5, .16, .16, .16) or pagoda(s, S, 0, 0, .66, .16, .16, .14, .05) or s.pop() for y in (-.8, .8)]; [s.bush(x, y, 0, .18) for x, y in ((1.9, 1.7), (-.8, 1.9), (1.9, -1.7))]
    elif n == 'north':
        s.push((0, 0, 0)); z = 0; ws = (3.3, 2.5, 1.75, 1.05); hs = (.55, .5, .45, .4)
        for i in range(4):
            w = ws[i]; s.box('wall', 0, 0, z, w, w * .72, hs[i] + .15); s.box('team', 0, 0, z + hs[i] - .02, w + .02, w * .72 + .02, .05, v=.5)
            if i < 3: skirt(s, 'roof', 0, 0, z + hs[i], w + .3, w * .72 + .3, z + hs[i] + .5, ws[i + 1], ws[i + 1] * .72, .08, .11, 'slate'); z += hs[i] + .42
            else: z += hs[i] + .1; s.gable('roof', 'wall', 0, 0, z, w, w * .72, .7, .1, 'x', 'slate', .08, .11, end='timber'); s.cone('roof', 0, 0, z + .5, .25, 1.3, 8); s.rod('gold', (0, 0, z + 1.7), (0, 0, z + 2.1), .018)
        s.pop(); opening(s, S, 1.65, 0, 0, 'x', .45, .5); s.gable('roof', None, 1.8, 0, .55, .7, .9, .6, .06, 'x', 'slate', .08, .11, end='timber'); [(s.rod('timber', (1.9, y, 0), (1.9, y, .9), .05), s.rod('timber', (1.9, y, .9), (2.05, y, 1.15), .05, .03), s.rod('timber', (2.05, y, 1.15), (2.2, y, 1.12), .035, .015)) for y in (-1.2, 1.2)]
    s.pop(); [s.pole('team', 'timber', 2.2, y, 0, 1.6, .46, .28) for y in (-2.2, 2.2)]; s.pole('team', 'timber', -2.2, 2.2, 0, 1.6, .46, .28)
def post(s, S): s.box('fort', 0, 0, 0, .5, .5, 1.0, top=.95); s.box('trim', 0, 0, .98, .54, .54, .06); s.merlons('fort', 0, 0, 1.04, .52, .52, t=.09, h=.15, w=.13, gap=.07, low=.05)
def halfwall(s, S, d):
    """from the middle of a tile to its edge or corner, in one of eight directions"""
    x, y = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)][d]; L = .5 * math.hypot(x, y); s.push(M=rot('z', math.atan2(y, x))); h = .78; s.box('fort', L / 2, 0, 0, L, .3, h); s.box('trim', L / 2, 0, h - .1, L, .35, .05); n = 2 if L < .6 else 3
    for q in (-1, 1):
        s.box('fort', L / 2, q * .125, h, L, .07, .06)
        for i in range(n): s.box('fort', L * (i + .5) / n, q * .125, h + .05, L / n * .56, .07, .12, wob=.004)
    s.pop()
def gate(s, S, ax, open_):
    """three tiles long. ax: which way the wall runs"""
    s.push(M=np.eye(3) if ax == 'y' else np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1.]])); [(s.box('fort', 0, y, 0, .74, .74, 1.45, top=.95), s.corbels('trim', 0, y, 1.45, .7, .7), s.box('fort', 0, y, 1.45, .78, .78, .08), s.merlons('fort', 0, y, 1.53, .78, .78, cap='trim')) for y in (-1.08, 1.08)]
    s.box('fort', 0, 0, .82, .5, 1.5, .42); s.merlons('fort', 0, 0, 1.24, .52, 1.42, cap=None, sides='ew'); s.box('trim', 0, 0, .82, .56, 1.45, .06)
    for q in (1, -1): s.box('dark', q * .05, 0, 0, .001, .001, .001)
    if not open_: s.box('wood', 0, 0, 0, .1, 1.44, .84); [s.box('iron', .055, -.62 + .155 * i, 0, .02, .025, .84) for i in range(9)]; [s.box('iron', .06, 0, .15 + .2 * i, .02, 1.42, .03) for i in range(4)]
    else: s.box('dark', -.0, 0, .66, .12, 1.44, .17); [s.box('iron', 0, -.62 + .155 * i, .6, .03, .03, .2) for i in range(9)]; [s.box('wood', -.2, q * .69, 0, .42, .06, .8) for q in (1, -1)]
    s.pop()
    for y in (-1.08, 1.08): (s.flag('team', 'wood', .365, y, 1.2, 'x', .22, .55) if ax == 'y' else s.flag('team', 'wood', y, .365, 1.2, 'y', .22, .55))
B = dict(house0=(2, lambda s, S: house(s, S, 0)), house1=(2, lambda s, S: house(s, S, 1)), mill=(2, mill), lumber=(2, lumber), mining=(2, mining), barracks=(3, barracks), range=(3, arange), stable=(3, stable), smith=(3, smith), market=(3, market), monastery=(3, church), siege=(3, siege), university=(3, univ), tower=(1, tower), castle=(4, castle), centre=(4, centre), wonder=(5, wonder), wpost=(1, post), **{f'wall{d}': (1, lambda s, S, d=d: halfwall(s, S, d)) for d in range(8)}, gatex0=(3, lambda s, S: gate(s, S, 'x', 0)), gatex1=(3, lambda s, S: gate(s, S, 'x', 1)), gatey0=(3, lambda s, S: gate(s, S, 'y', 0)), gatey1=(3, lambda s, S: gate(s, S, 'y', 1)))
B['house2'] = (2, lambda s, S: house(s, S, 2))

# ---------- photographing ----------
def bounds(s):
    P = np.vstack([np.vstack(e[0]) for e in s.d.values()]); q = SUN / SUN[2]; Z = P - P[:, 2:3] * q; f = lambda A: (A @ RIGHT * PPU, -(A @ UP) * PPU); return f(P), f(Z)
def photograph(name, make, out, seed=3, spp=80, after=None, shadow=True):
    """beauty, team mask, and the shadow on the ground. Writes three pictures and where the middle of the footprint is in each"""
    s = Mesh(seed); make(s); (x, y), (sx, sy) = bounds(s); m = 6; x0, x1, y0, y1 = int(x.min()) - m, int(x.max()) + m, int(y.min()) - m, int(y.max()) + m; W, H = x1 - x0, y1 - y0; obs = s.build(); os.makedirs(out, exist_ok=True); info = {'w': W, 'h': H, 'cx': -x0, 'cy': -y0}
    c = camera(-x0, -y0, W, H); mode(0); shoot(f'{out}/{name}.png', spp); mode(1); shoot(f'{out}/{name}.m.png', 12, False); mode(0); bpy.data.objects.remove(c)
    if shadow:
        for o in obs: o.visible_camera = False
        f = catcher(True); x0, x1 = min(int(sx.min()), int(x.min())) - 20, max(int(sx.max()), int(x.max())) + 20; y0, y1 = min(int(sy.min()), int(y.min())) - 20, int(max(sy.max(), y.max())) + 20; W, H = (x1 - x0) // 2, (y1 - y0) // 2; c = camera(-x0 / 2, -y0 / 2, W, H, .5); shoot(f'{out}/{name}.s.png', 24); info.update(sw=W, sh=H, sx=-x0 // 2, sy=-y0 // 2); bpy.data.objects.remove(c); bpy.data.objects.remove(f)
    for o in obs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    json.dump(info, open(f'{out}/{name}.json', 'w')); print('made', out.split('/')[-1], name, W, H, flush=True)
if __name__ == '__main__':
    st = sys.argv[1]; want = sys.argv[2:] or list(B); reset(); S = style(st); extras(); mat('blueglass', tint=(.05, .10, .22), rough=.15); mat('water', tint=(.02, .10, .14), rough=.08); lights()
    for i, k in enumerate(want): photograph(k, lambda s: B[k][1](s, S), f'{OUT}/b_{st}', 3 + i)
