"""Writes the game's three tunes, from nothing but arithmetic: plucked strings, a pipe, a drone and hand drums. Usage: python3 tools/music.py   (needs numpy, scipy and ffmpeg; writes public/a/*.ogg)"""
import numpy as np, os, subprocess
from scipy.signal import lfilter, butter
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a'); R = np.random.default_rng(9); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def low(x, f): b, a = butter(2, min(.95, f / (SR / 2))); return lfilter(b, a, x)
def band(x, a, b): p, q = butter(2, [a / (SR / 2), b / (SR / 2)], 'band'); return lfilter(p, q, x)
def lute(m, d, bright=.5):  # a plucked string: a burst of noise going round and round, losing a little each time
    n = int(d * SR); f = hz(m); p = int(SR / f - .5); s = R.uniform(-1, 1, p); s = low(np.tile(s, 3), 1500 + 5200 * bright)[p:2 * p]; x = np.zeros(n); x[:min(p, n)] = s[:n]; g = .996 if m > 60 else .9975; b = np.zeros(p + 2); b[0] = 1.; a = np.zeros(p + 2); a[0] = 1; a[p] = -g * .5; a[p + 1] = -g * .5; y = lfilter([1.], a, x); y *= np.exp(-np.arange(n) / SR / (d * .55)); k = min(n, 900); y[-k:] *= np.linspace(1, 0, k); return y / (np.abs(y).max() + 1e-9)
def pipe(m, d):  # a wooden flute, a little breath, a late tremble
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * 2 ** (np.sin(2 * np.pi * 4.8 * t) * np.clip(t * 2 - .5, 0, 1) * .14 / 12); p = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(p) + .22 * np.sin(2 * p) + .11 * np.sin(3 * p) + band(R.normal(size=n), hz(m) * .9, min(15000, hz(m) * 2.4)) * .09; e = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .07) * (.86 + .14 * np.exp(-t * 4)); return x * e * .6
def drone(m, d):  # hurdy-gurdy: two reeds and a fifth
    n = int(d * SR); t = np.arange(n) / SR; x = sum(2 * ((t * hz(m + o) * k + .3 * i) % 1) - 1 for i, (o, k) in enumerate(((0, 1), (0, 1.003), (7, .999), (12, 1.001)))) / 4; return low(x, 900) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .5) * (1 + .1 * np.sin(2 * np.pi * 2.1 * t))
def horn(m, d): n = int(d * SR); t = np.arange(n) / SR; f = hz(m); x = sum(2 * ((t * f * k + .2 * i) % 1) - 1 for i, k in enumerate((1, 1.004, .997))) / 3; e = np.minimum(1, t / .09) * np.minimum(1, (d - t) / .14); return low(x, f * 4.2) * e
def strings(ms, d, cut=1500): n = int(d * SR); t = np.arange(n) / SR; x = sum(2 * ((t * hz(m) * k + .13 * i) % 1) - 1 for m in ms for i, k in enumerate((1, 1.005, .996))) / (3 * len(ms)); return low(x, cut) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .5)
def thud(f=62, d=.5): n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f * t + 5 * (1 - np.exp(-t * 26)))) * np.exp(-t * 8) + low(R.normal(size=n), 700) * np.exp(-t * 60) * .9
def slap(): n = int(.18 * SR); t = np.arange(n) / SR; return band(R.normal(size=n), 350, 1500) * np.exp(-t * 34) * 1.4 + np.sin(2 * np.pi * 195 * t) * np.exp(-t * 30) * .5
def shake(): n = int(.09 * SR); t = np.arange(n) / SR; return band(R.normal(size=n), 5200, 11000) * np.exp(-t * 48)
D, T, J = thud(), slap(), shake(); W = thud(46, .8)
class Song:
    def __init__(s, bpm, beats): s.b = 60 / bpm; s.beats = beats; s.n = int(beats * s.b * SR); s.L = np.zeros(s.n); s.Rr = np.zeros(s.n)
    def put(s, beat, x, v=1, pan=0): i = int(beat * s.b * SR); idx = (i + np.arange(len(x))) % s.n; np.add.at(s.L, idx, x * v * (1 - max(0, pan))); np.add.at(s.Rr, idx, x * v * (1 + min(0, pan)))
    def hall(s, sec=2.2, mix=.22):
        n = int(sec * SR); t = np.arange(n) / SR
        for c in ('L', 'Rr'): h = low(R.normal(size=n), 3800) * np.exp(-t * 6.9 / sec); h /= np.sqrt((h ** 2).sum()); x = getattr(s, c); m = len(x); setattr(s, c, x + mix * np.real(np.fft.ifft(np.fft.fft(x) * np.fft.fft(h, m))))
    def save(s, name):
        s.hall(); x = np.stack([s.L, s.Rr], 1); x = np.tanh(x / np.abs(x).max() * 1.5) * .74; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/{name}.ogg'], input=(x * 32767).astype('<i2').tobytes(), check=True); print(name, round(s.n / SR, 1), 's')
def tune(s, l, start, inst, v, pan=0, up=0, k=.97):
    t = start
    for m, d in l: (m is not None) and s.put(t, inst(m + up, d * s.b * k), v, pan); t += d
    return t
N = None
# D dorian, three in a bar: the hall by the fire
A1 = [(62, 2), (65, 1), (69, 2), (67, 1), (65, 1), (64, 1), (62, 1), (64, 3), (65, 2), (67, 1), (69, 1), (71, 1), (72, 1), (69, 3), (69, 3)]; A2 = [(74, 2), (72, 1), (71, 1), (69, 1), (67, 1), (69, 2), (65, 1), (67, 3), (65, 2), (64, 1), (62, 1), (64, 1), (60, 1), (62, 3), (62, 3)]
CH1 = [(50, 57, 62), (50, 57, 65), (45, 57, 60), (48, 55, 64), (53, 57, 60), (55, 59, 62), (45, 57, 64), (45, 57, 60)]; CH2 = [(50, 57, 62), (55, 59, 62), (53, 57, 60), (48, 55, 64), (46, 53, 62), (48, 55, 60), (50, 57, 62), (50, 57, 62)]
def menu():
    s = Song(108, 24 * 8)
    for q in range(8):
        ch = CH1 if q % 2 == 0 else CH2
        if q >= 1: s.put(q * 24, drone(38, 24 * s.b * 1.02), .16)
        for b, c in enumerate(ch):
            for i, k in enumerate((0, 1, 2, 1, 2, 1)): s.put(q * 24 + b * 3 + i / 2, lute(c[k] + (12 if k and q > 3 else 0), 1.3, .45), .34 if i == 0 else .2, -.35)
            if q in (2, 3, 6, 7): s.put(q * 24 + b * 3, D, .5); s.put(q * 24 + b * 3 + 2, T, .22, .2); [s.put(q * 24 + b * 3 + i, J, .16, .4) for i in (1, 1.5, 2, 2.5)]
        l = A1 if q % 2 == 0 else A2
        if q in (0, 1): tune(s, l, q * 24, lambda m, d: lute(m, d + .9, .8), .5, .15, 12)
        elif q in (2, 3): tune(s, l, q * 24, pipe, .42, .2, 12)
        elif q in (4, 5): tune(s, l, q * 24, lambda m, d: horn(m, d), .3, -.1); s.put(q * 24, strings((50, 57, 62), 24 * s.b), .16)
        else: tune(s, l, q * 24, pipe, .4, .25, 12); tune(s, [(m and m - (5 if i % 3 else 7), d) for i, (m, d) in enumerate(l)], q * 24, lambda m, d: lute(m, d + .6, .6), .28, -.2, 12)
    s.save('menu')
# G mixolydian, slow and open: fields and hammers
P1 = [(67, 3), (69, 1), (71, 2), (74, 2), (72, 3), (71, 1), (69, 4), (67, 2), (65, 2), (64, 2), (62, 2), (67, 6), (N, 2)]; P2 = [(74, 3), (76, 1), (77, 2), (74, 2), (72, 2), (74, 2), (71, 4), (69, 2), (71, 1), (72, 1), (71, 2), (69, 2), (67, 6), (N, 2)]
PC = [(43, 59, 62, 67), (43, 59, 62, 67), (48, 60, 64, 67), (50, 57, 62, 66), (41, 60, 65, 69), (48, 60, 64, 67), (43, 59, 62, 67), (43, 59, 62, 67)]
def peace():
    s = Song(74, 32 * 6)
    for q in range(6):
        for b, c in enumerate(PC):
            s.put(q * 32 + b * 4, lute(c[0], 3.2, .3), .5, -.2)
            pat = ((1, 1), (1.5, 2), (2, 3), (3, 2), (3.5, 1)) if q % 3 else ((1, 2), (2.5, 3))
            for t, k in pat: s.put(q * 32 + b * 4 + t, lute(c[k], 2.2, .4), .24, .3 if k % 2 else -.4)
            if q in (1, 2, 4, 5): s.put(q * 32 + b * 4, strings([x - (12 if x > 66 else 0) for x in c[1:]], 4 * s.b * 1.08, 1000), .17)
            if q in (2, 5): s.put(q * 32 + b * 4, D, .26); s.put(q * 32 + b * 4 + 2.5, T, .1, .3)
        if q in (1, 4): tune(s, P1, q * 32, pipe, .3, .15, 12)
        if q in (2, 5): tune(s, P2, q * 32, pipe, .3, .15, 12)
        if q == 3: tune(s, P1, q * 32, lambda m, d: lute(m, d + 1.4, .7), .38, .2, 12)
    s.save('peace')
# D minor, drums first: the war
B1 = [(62, 1.5), (62, .5), (65, 1), (69, 1), (67, 1.5), (65, .5), (64, 2), (62, 1.5), (62, .5), (65, 1), (67, 1), (69, 4), (70, 1.5), (69, .5), (67, 1), (65, 1), (69, 1.5), (67, .5), (65, 2), (64, 1), (65, 1), (67, 1), (61, 1), (62, 4)]
BC = [(38, 57, 62, 65), (36, 55, 60, 64), (38, 57, 62, 65), (41, 57, 60, 65), (34, 58, 62, 65), (41, 57, 60, 65), (33, 57, 61, 64), (38, 57, 62, 65)]
def war():
    s = Song(132, 32 * 5)
    for q in range(5):
        for b, c in enumerate(BC):
            o = q * 32 + b * 4
            for t, x, v, p in ((0, W, .9, 0), (.75, D, .4, -.2), (1.5, D, .55, .2), (2, W, .7, 0), (2.75, D, .4, -.2), (3, T, .45, .2), (3.5, T, .35, -.1)):
                if q or t in (0, 2, 3): s.put(o + t, x, v, p)
            if q >= 1: [s.put(o + i / 2, T if i % 4 == 2 else J, .2 if i % 4 == 2 else .26, .4 if i % 2 else -.4) for i in range(8)]
            if b % 4 == 3: [s.put(o + 3 + i / 4, T, .24 + .09 * i, .1) for i in range(4)]
            for i in range(8): s.put(o + i / 2, low(strings((c[0] + 12, c[0] + (12 if i % 4 else 24)), .24 * 1.1, 1700)[:int(.24 * SR)] * np.linspace(1, .1, int(.24 * SR)), 1900), .5 if q else .34, -.15)
            if q >= 1: s.put(o, strings(c[1:], 4 * s.b * 1.04, 1300), .2)
        if q in (1, 2, 4): tune(s, B1, q * 32, horn, .36, .1)
        if q in (2, 4): tune(s, B1, q * 32, pipe, .2, -.3, 24 if q == 4 else 12)
        if q == 3: [s.put(q * 32 + t, horn(m, d * s.b), .34) for t, m, d in ((0, 50, 6), (8, 53, 6), (16, 46, 6), (24, 45, 7))]
    s.save('war')
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as p: [f.result() for f in [p.submit(menu), p.submit(peace), p.submit(war)]]
