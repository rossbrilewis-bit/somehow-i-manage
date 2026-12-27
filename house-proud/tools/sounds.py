#!/usr/bin/env python3
"""Makes assets/sound: seamless loops from CC0 recordings on opengameart.org, and footsteps and taps worked out here.  tools/sounds.py [folder for downloads]"""
import os, subprocess, sys, numpy as np
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d
R = 44100; W = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hp-sound'; O = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sound'); os.makedirs(W, exist_ok=True); os.makedirs(O, exist_ok=True)
B = 'https://opengameart.org/sites/default/files/'
# name: file, page and author, seconds, blend, what to cut away below and above, how loud
LOOPS = {
 'birds': ('park_ambience_birds.wav', 'park-ambiences, thimras', 64, 4, 500, 12000, -27),
 'song': ('birds-isaiah658_0.ogg', 'ambient-bird-sounds, isaiah658', 34, 3, 900, 12000, -27),
 'wind': ('wind3.wav', 'wind1, lukerustltd', 50, 5, 60, 6000, -26),
 'water': ('VistulaShort_0.mp3', 'sea-and-river-wave-sounds, randommind', 56, 5, 120, 9000, -26),
 'crickets': ('crickets_1.mp3', 'crickets-ambient-noise-loopable, wolfgang', 10, 1, 900, 12000, -30)}
def read(f):
    p = os.path.join(W, f)
    if not os.path.exists(p): subprocess.run(['curl', '-sfL', '--max-time', '300', '-A', 'house-proud-tools', '-o', p, B + f], check=True)
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-t', '420', '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2); return a.astype(np.float64)
def write(name, a, q='3'):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(a.shape[1]), '-ar', str(R), '-i', '-', '-c:a', 'libvorbis', '-q:a', q, os.path.join(O, name + '.ogg')], input=a.astype(np.float32).tobytes(), check=True)
def loop(name, f, who, secs, blend, lo, hi, db):
    a = read(f); a = sosfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), a, axis=0)[R // 4:]; n = min(len(a) - R // 2, (secs + blend) * R); b = min(blend * R, n // 4)
    e = np.sqrt(uniform_filter1d((a ** 2).mean(1), R // 5)); best = None # the calmest stretch: no knocks, no voices, no car going by
    for s in range(0, len(a) - n + 1, R):
        w = e[s:s + n:R // 20]; score = np.percentile(w, 99.5) / (np.median(w) + 1e-9) + 2 * abs(np.log((w[:len(w) // 4].mean() + 1e-9) / (w[-len(w) // 4:].mean() + 1e-9)))
        if best is None or score < best[0]: best = (score, s)
    x = a[best[1]:best[1] + n].copy(); t = np.linspace(0, np.pi / 2, b)[:, None]; x[:b] = x[:b] * np.sin(t) + x[-b:] * np.cos(t); x = x[:-b]
    x *= 10 ** (db / 20) / np.sqrt((x ** 2).mean()); p = np.abs(x).max(); x = np.where(np.abs(x) > 0.35, np.sign(x) * (0.35 + 0.35 * np.tanh((np.abs(x) - 0.35) / 0.35)), x); write(name, x)
    print(f'{name:9s} {len(x) / R:5.1f} s from {best[1] / R:5.1f} s of {f}, calm {best[0]:.2f}, peak {p:.2f}, step at the join {np.abs(x[0] - x[-1]).max():.4f}')
g = np.random.default_rng(4)
def knock(secs, tones, noise, lo, hi, fall):
    t = np.arange(int(secs * R)) / R; x = sum(a * np.sin(2 * np.pi * f * t + g.uniform(0, 6)) * np.exp(-t / d) for f, a, d in tones); w = sosfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), g.normal(size=len(t))) * np.exp(-t / fall) * noise
    x = (x + w) * np.minimum(1, t / 0.0025) * np.minimum(1, (secs - t) / 0.02); return x[:, None]
def even(x, top): return x * top / np.abs(x).max()
def rain(secs=22): # worked out here: a soft hiss and thousands of single drops, going round so that the end meets the beginning
    n = secs * R; f = np.fft.rfftfreq(n, 1 / R); out = []
    for ch in range(2):
        z = np.fft.rfft(g.normal(size=n)); z *= (f > 250) * np.minimum(1, (f / 900) ** 1.0) / np.maximum(1, f / 1800) ** 0.9 * (f < 14000); hiss = np.fft.irfft(z, n); hiss /= hiss.std(); x = hiss * 0.030
        for _ in range(secs * 150):
            p = g.integers(n); q = g.uniform(900, 5200); d = g.uniform(0.0008, 0.005); m = int(d * 7 * R); t = np.arange(m) / R; k = 0.012 * g.pareto(2.6); x[(p + np.arange(m)) % n] += min(k, 0.16) * np.sin(2 * np.pi * q * t) * np.exp(-t / d) * np.minimum(1, t / 0.0004)
        out.append(x)
    a = np.stack(out, 1); a *= 10 ** (-27 / 20) / np.sqrt((a ** 2).mean()); write('rain', np.clip(a, -0.7, 0.7)); print('rain', np.abs(a).max())
if __name__ == '__main__':
    if sys.argv[-1] == 'rain': rain(); sys.exit()
    rain()
    for k, v in LOOPS.items(): loop(k, *v)
    for i in range(4):
        k = 1 + g.uniform(-0.07, 0.07); heel = knock(0.24, [(92 * k, 1.0, 0.030), (178 * k, 0.45, 0.018), (410 * k, 0.12, 0.009)], 0.5, 300, 2600, 0.012); toe = knock(0.24, [(120 * k, 0.5, 0.02)], 0.35, 500, 3500, 0.010); d = int(R * g.uniform(0.055, 0.075)); x = heel.copy(); x[d:] += toe[:-d] * 0.6; write(f'step{i}', even(x, 0.42))
        write(f'soft{i}', even(knock(0.2, [(70 * k, 1.0, 0.03)], 0.5, 200, 1100, 0.03), 0.22))
    write('tap', even(knock(0.06, [(1250, 0.6, 0.006), (620, 0.5, 0.010)], 0.15, 900, 4000, 0.004), 0.16)); write('place', even(knock(0.22, [(110, 1.0, 0.035), (235, 0.35, 0.02)], 0.35, 200, 1800, 0.02), 0.34))
