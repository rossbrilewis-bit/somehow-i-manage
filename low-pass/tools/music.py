"""Writes the game's three tunes, from nothing but arithmetic. Usage: python3 tools/music.py   (needs numpy and ffmpeg; writes public/a/*.ogg)"""
import numpy as np, os, subprocess
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a'); R = np.random.default_rng(5); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def env(n, a, d, s=0., r=.02): t = np.arange(n) / SR; e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d)); k = min(n, int(r * SR)); e[-k:] *= np.linspace(1, 0, k); return e
def lp(x, f):  # one-pole twice, cutoff may move
    a = 1 - np.exp(-2 * np.pi * np.broadcast_to(f, x.shape) / SR); y = np.empty_like(x); u = v = 0.
    for i in range(len(x)): u += a[i] * (x[i] - u); v += a[i] * (u - v); y[i] = v
    return y
def saw(f, n, det=(0,)): t = np.arange(n) / SR; return sum(2 * ((t * f * 2 ** (d / 1200) + .37 * i) % 1) - 1 for i, d in enumerate(det)) / len(det)
class Song:
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int(bars * 4 * s.b * SR); s.L = np.zeros(s.n); s.Rr = np.zeros(s.n); s.duck = np.ones(s.n)
    def put(s, beat, x, v=1, pan=0, duck=False):
        i = int(beat * s.b * SR); idx = (i + np.arange(len(x))) % s.n; y = x * v * (s.duck[idx] if duck else 1); np.add.at(s.L, idx, y * (1 - max(0, pan))); np.add.at(s.Rr, idx, y * (1 + min(0, pan)))
    def echo(s, beats, fb, mix):
        d = int(beats * s.b * SR)
        L, Q = s.L.copy(), s.Rr.copy()
        for k in range(1, 5): g = mix * fb ** (k - 1); a, b = (Q, L) if k % 2 else (L, Q); s.L += np.roll(a, d * k) * g; s.Rr += np.roll(b, d * k) * g
    def save(s, name, gain=.9):
        x = np.stack([s.L, s.Rr], 1); x = np.tanh(x / np.abs(x).max() * 1.7) * gain * .8; raw = (x * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/{name}.ogg'], input=raw, check=True); print(name, round(s.n / SR, 1), 's')
def kick(): n = int(.3 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 34)))) * np.exp(-t * 11) + R.normal(size=n) * np.exp(-t * 420) * .3
def snare(): n = int(.24 * SR); t = np.arange(n) / SR; w = R.normal(size=n); return (w - lp(w, 900.)) * np.exp(-t * 19) * .55 + np.sin(2 * np.pi * 188 * t) * np.exp(-t * 26) * .6
def hat(d): n = int(d * 2.5 * SR); t = np.arange(n) / SR; w = R.normal(size=n); return (w - lp(w, 6500.)) * np.exp(-t / d) * .5
def bass(m, d, bite): n = int(d * SR); f = hz(m); x = saw(f, n, (-7, 6)) * .7 + np.sin(2 * np.pi * f * np.arange(n) / SR) * .6; return lp(x, 160 + bite * np.exp(-np.arange(n) / SR * 13)) * env(n, .004, d * .8, .35)
def pluck(m, d, br=3200): n = int(d * SR); return lp(saw(hz(m), n, (-6, 7)), 260 + br * np.exp(-np.arange(n) / SR * 11)) * env(n, .003, d * .4)
def pad(ms, d, cut): n = int(d * SR); t = np.arange(n) / SR; x = sum(saw(hz(m), n, (-9, 0, 10)) for m in ms) / len(ms); return lp(x, cut * (1 + .4 * np.sin(2 * np.pi * t / d))) * np.minimum(1, t / .4) * np.minimum(1, (d - t) / .4)
def lead(m, d): n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * 2 ** (np.sin(2 * np.pi * 5.3 * t) * np.minimum(1, t * 3) * .18 / 12); p = np.cumsum(f) / SR; x = np.sign(np.sin(2 * np.pi * p)) * .5 + (2 * (p % 1) - 1) * .5; return lp(x, 2300.) * env(n, .012, d, .75, .05)
K, S, H, O = kick(), snare(), hat(.028), hat(.12)
def drums(s, bar, pat, fill=False):
    for k, x, v, p in (('k', K, 1.05, 0), ('s', S, .8, 0), ('h', H, .30, .2), ('o', O, .26, -.2)):
        for i, c in enumerate(pat.get(k, '')):
            if c != '.': s.put(bar * 4 + i / 4, x, v * (1 if c == 'x' else .55), p)
    if fill: [s.put(bar * 4 + 3 + i / 4, S, .4 + .13 * i) for i in range(4)]
def race():  # D minor, quick, broken beat
    s = Song(172, 32); ch = [(38, (62, 65, 69)), (34, (58, 62, 65)), (41, (60, 65, 69)), (36, (60, 64, 67)), (38, (62, 65, 69)), (34, (58, 62, 65)), (43, (58, 62, 67)), (45, (57, 61, 64))]
    A = {'k': 'x.......x.x.....', 's': '....x..o.o..x..o', 'h': 'x.x.x.x.x.x.x.x.'}; B = {'k': 'x..x......x.....', 's': '....x..o.o..x...', 'h': 'x.xxx.xxx.xxx.xx', 'o': '......x.......x.'}
    mel = [(0, 69, 1.5), (1.5, 72, .5), (2, 74, 2), (4, 77, 1), (5, 76, .5), (5.5, 74, 1.5), (7, 72, 1), (8, 72, 1.5), (9.5, 69, .5), (10, 77, 2), (12, 76, 1.5), (13.5, 72, .5), (14, 67, 2), (16, 69, 1.5), (17.5, 74, .5), (18, 77, 2), (20, 81, 1), (21, 79, .5), (21.5, 77, 1.5), (23, 74, 1), (24, 74, 1), (25, 77, 1), (26, 82, 2), (28, 81, 2), (30, 76, 2)]
    for b in range(32):
        r, c = ch[b % 8]; q = b // 8; full = q in (1, 3)
        if q != 2: drums(s, b, B if full else A, b % 8 == 7)
        elif b % 2 == 0: s.put(b * 4, K, 1)
        for i in range(8):
            o = [0, 0, 12, 0, 0, 7, 0, 10][i]; s.put(b * 4 + i / 2, bass(r + o, .19, 1500 if full else 800), .62 if q != 2 else .4)
        s.put(b * 4, pad(c, 4 * s.b * 1.03, 1700 if full else 900), .34)
        for i in range(16):
            if q > 0 or b >= 4: s.put(b * 4 + i / 4, pluck(c[[0, 1, 2, 1, 2, 0, 1, 2][i % 8]] + (12 if i % 3 == 0 else 0), .2, 2600 if full else 1500), .17, .5 if i % 2 else -.5)
    for q in (1, 3): [s.put(q * 32 + t, lead(m, d * s.b * .96), .30, .1) for t, m, d in mel]
    s.echo(.75, .4, .16); s.save('race')
def fight():  # E minor, heavy and slower
    s = Song(146, 24); ch = [40, 40, 43, 38, 40, 40, 36, 35]; A = {'k': 'x..x..x.x.....x.', 's': '....x.......x...', 'h': 'x.x.x.x.x.x.x.x.'}; B = {'k': 'x.x..x..x.x..x..', 's': '....x.......x.oo', 'h': 'xxx.xxx.xxx.xxx.', 'o': '..x...x...x...x.'}
    rif = [0, None, 0, 12, None, 0, 10, None, 0, 0, None, 7, None, 6, 5, 3]
    for b in range(24):
        r = ch[b % 8]; q = b // 8
        if not (q == 1 and b % 8 < 4): drums(s, b, B if q == 2 else A, b % 4 == 3)
        for i, o in enumerate(rif):
            if o is not None: s.put(b * 4 + i / 4, bass(r + o, .13, 2400 if q else 1300), .6); (q == 2) and s.put(b * 4 + i / 4, pluck(r + o + 24, .14, 3600), .22, .4 if i % 2 else -.4)
        s.put(b * 4, pad((r + 12, r + 19, r + 24, r + 27 if r in (40, 35) else r + 28), 4 * s.b * 1.03, 1300 if q else 800), .36)
    for t, m, d in [(32, 76, 3), (35, 79, 1), (36, 78, 2), (38, 74, 2), (40, 71, 4), (44, 74, 2), (46, 69, 2), (48, 76, 3), (51, 79, 1), (52, 83, 2), (54, 81, 2), (56, 79, 3), (59, 78, 1), (60, 75, 4), (64, 76, 3), (67, 79, 1), (68, 83, 2), (70, 86, 2), (72, 84, 2), (74, 83, 2), (76, 81, 2), (78, 78, 2), (80, 79, 4), (84, 76, 4), (88, 72, 2), (90, 76, 2), (92, 75, 4)]: s.put(t, lead(m, d * s.b * .95), .27, -.1)
    s.echo(.75, .35, .13); s.save('fight')
def menu():  # G major, unhurried
    s = Song(104, 16); ch = [(43, (59, 62, 66, 71)), (40, (59, 62, 67, 71)), (36, (60, 64, 67, 71)), (38, (57, 62, 66, 69))]; A = {'k': 'x.......x..x....', 's': '....x.......x...', 'h': '..x...x...x...x.', 'o': '..............x.'}
    for b in range(16):
        r, c = ch[b % 4]; b >= 4 and drums(s, b, A)
        for t, o in ((0, 0), (1.5, 0), (2.5, 7), (3, 12)): s.put(b * 4 + t, bass(r + o, .42, 420), .55)
        s.put(b * 4, pad(c, 4 * s.b * 1.05, 1250), .42)
        for i in range(8): s.put(b * 4 + i / 2, pluck(c[(i * 3) % 4] + 12, .5, 1700), .2, .6 * np.sin(i))
    for t, m, d in [(16, 74, 1.5), (17.5, 78, .5), (18, 79, 2), (20, 78, 1.5), (21.5, 74, .5), (22, 71, 2), (24, 72, 1.5), (25.5, 76, .5), (26, 79, 2), (28, 78, 3), (31, 76, 1), (48, 83, 1.5), (49.5, 81, .5), (50, 78, 2), (52, 79, 1.5), (53.5, 78, .5), (54, 74, 2), (56, 76, 1.5), (57.5, 79, .5), (58, 83, 2), (60, 81, 4)]: s.put(t, lead(m, d * s.b * .95), .2, .15)
    s.echo(.75, .45, .24); s.save('menu')
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as e: [f.result() for f in [e.submit(f) for f in (race, fight, menu)]]
