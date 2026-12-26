"""Writes the game's tunes, from nothing but arithmetic. Usage: python3 tools/music.py   (needs numpy and ffmpeg; writes public/a/*.ogg)"""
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
def organ(m, d):  # a ballpark organ: a few drawbars and a slow turning speaker
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m); w = 1 + .012 * np.sin(2 * np.pi * 6.1 * t); x = sum(k * np.sin(2 * np.pi * f * h * t + .25 * h * np.sin(2 * np.pi * 6.1 * t)) for h, k in ((.5, .35), (1, 1), (2, .6), (3, .32), (4, .22), (8, .06))); return x * w * np.minimum(1, t / .008) * np.minimum(1, (d - t) / .03) * .34
def upright(m, d): n = int(d * SR); t = np.arange(n) / SR; f = hz(m); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 7) + .22 * np.sin(6 * np.pi * f * t) * np.exp(-t * 14)) * np.exp(-t * 3.4) * np.minimum(1, t / .004) * np.minimum(1, np.maximum(0, d - t) / .03)
def guitar(m, d, v=1): n = int(d * SR); t = np.arange(n) / SR; f = hz(m); return sum(np.sin(2 * np.pi * f * h * (1 + .0003 * h * h) * t) / h ** 1.25 * np.exp(-t * (2.2 + h * 1.5)) for h in range(1, 9)) * np.minimum(1, t / .002) * np.minimum(1, np.maximum(0, d - t) / .03) * v * .5
def clap(): n = int(.2 * SR); t = np.arange(n) / SR; w = R.normal(size=n); return (w - lp(w, 1100.)) * sum(np.exp(-np.maximum(0, t - o) * 46) * (t >= o) for o in (0, .011, .023)) * .3
P = clap()
def swing8(i): return i / 2 + (.12 if i % 2 else 0)
def menu():  # F major: an afternoon at the ballpark, brushed and swung
    s = Song(112, 24); I, ii, IV, V, vi = (41, (57, 60, 65)), (43, (58, 62, 67)), (46, (58, 62, 65)), (48, (58, 60, 64)), (38, (57, 62, 65)); ch = [I, I, vi, vi, ii, V, I, V, IV, IV, I, vi, ii, V, I, I]
    for b in range(24):
        r, c = ch[b % 16]; q = b // 8
        for t, o in ((0, 0), (1, 7), (2, 12), (3, 7 if b % 2 else 4 if c != (57, 62, 65) else 3)): s.put(b * 4 + t, upright(r + o, .9 * s.b), .55)
        for i in range(8): s.put(b * 4 + swing8(i), H, .17 if i % 2 else .26, .25)
        s.put(b * 4, K, .5); s.put(b * 4 + 2, K, .35)
        for t in (1, 3): s.put(b * 4 + t, P if q == 2 else S, .5 if q == 2 else .28, -.1); [s.put(b * 4 + t + k * .012, guitar(n + 12, .5 * s.b), .22, -.45) for k, n in enumerate(c)]
        if q != 1 or b % 2: s.put(b * 4 + 2.62, guitar(c[2] + 12, .4), .2, -.4)
    tune = [(0, 72, .5), (.62, 69, .3), (1, 72, .9), (2, 74, .5), (2.62, 72, .3), (3, 69, .8), (4, 65, .5), (4.62, 67, .3), (5, 69, 2.2), (8, 69, .5), (8.62, 70, .3), (9, 69, .9), (10, 65, .9), (11, 62, .8), (12, 65, 2.6), (16, 70, .5), (16.62, 69, .3), (17, 67, .9), (18, 70, .5), (18.62, 74, .3), (19, 72, .8), (20, 70, .5), (20.62, 67, .3), (21, 64, 1.6), (23, 67, .6), (24, 69, 1.4), (25.62, 72, .3), (26, 77, 1.8), (28, 76, .5), (28.62, 74, .3), (29, 72, 1.6)]
    more = [(0, 74, 1.4), (1.62, 77, .3), (2, 79, .9), (3, 77, .8), (4, 74, .9), (5, 70, 1.6), (8, 72, .5), (8.62, 74, .3), (9, 77, .9), (10, 72, .5), (10.62, 69, .3), (11, 65, .8), (12, 69, 2.4), (16, 67, .5), (16.62, 70, .3), (17, 74, 1.4), (19, 72, .8), (20, 76, .5), (20.62, 74, .3), (21, 72, 1.6), (24, 69, .5), (24.62, 72, .3), (25, 77, .9), (26, 81, .9), (27, 79, .8), (28, 77, 2.6)]
    for off, T, v in ((0, tune, .30), (32, more, .32)):
        for t, m, d in T: s.put(off + t, organ(m, d * s.b), v, .15)
    for t, m, d in tune[:19]: s.put(64 + t, organ(m, d * s.b), .3, .15); s.put(64 + t, organ(m - 12 + (3 if m % 12 in (9, 2, 4) else 4), d * s.b), .16, -.15)
    for t, m, d in [(20, 76, .5), (20.62, 77, .3), (21, 79, .9), (22, 76, .9), (24, 77, .4), (24.62, 72, .3), (25, 69, .4), (25.62, 72, .3), (26, 77, 1.8), (30, 60, .3), (30.62, 64, .3), (31, 67, .3), (31.62, 70, .3)]: s.put(64 + t, organ(m, d * s.b), .3, .15)
    s.echo(.5, .25, .08); s.save('menu')
if __name__ == '__main__': menu()
