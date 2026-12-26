"""Engine sounds, worked out from how each engine fires: python engines.py outdir
Each file holds ten loops one after another: six with the throttle open (idle to the red line), four with it shut. sounds.json says where each begins, how long it is and at what revs it was made."""
import sys, json, os, subprocess, tempfile, wave, numpy as np
from scipy.signal import lfilter, butter
SR = 44100; out = sys.argv[1]; rng = np.random.default_rng(7)
# name: cylinders, red line, idle, banks (which pipe each firing goes to, in order), uneven, pipe lengths in m, boominess, brightness, rasp, whine, intake
CARS = {
 'brannock': dict(n=8, red=6200, idle=850, bank='01001011', pipe=(2.9, 3.05), low=95, body=(150, 330, 760), bright=2300, rasp=.22, whine=.0, intake=.35, jit=.10, drive=2.2),
 'falke': dict(n=6, red=8000, idle=950, bank='000000', pipe=(2.1, 2.1), low=120, body=(240, 620, 1500), bright=4200, rasp=.34, whine=.03, intake=.5, jit=.05, drive=2.0),
 'goblin': dict(n=12, red=8600, idle=1000, bank='010101010101', pipe=(1.5, 1.56), low=140, body=(330, 900, 2100), bright=6200, rasp=.36, whine=.02, intake=.6, jit=.045, drive=2.4),
 'cumbre': dict(n=4, red=7600, idle=1100, bank='0000', pipe=(1.35, 1.35), low=110, body=(190, 520, 1250), bright=3600, rasp=.5, whine=.10, intake=.45, jit=.07, drive=2.8),
 'sorano': dict(n=8, red=7600, idle=1300, bank='01010101', pipe=(1.15, 1.2), low=105, body=(210, 560, 1450), bright=5200, rasp=.45, whine=.12, intake=.4, jit=.06, drive=3.0),
 'vela': dict(n=8, red=8400, idle=1000, bank='01100101', pipe=(1.7, 1.75), low=115, body=(200, 700, 1800), bright=4600, rasp=.3, whine=.16, intake=.35, jit=.05, drive=2.3),
}
def peak(x, f, q, g):
    w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q); return lfilter(np.array([a, 0, -a]) / (1 + a), [1, -2 * np.cos(w) / (1 + a), (1 - a) / (1 + a)], x) * g
def loop(c, rpm, load):
    cyc = 120 / rpm; k = max(6, round(1.15 / cyc)); N = round(k * cyc * SR); per = N / k; t = np.arange(N) / SR; pipes = [np.zeros(N), np.zeros(N)]; puff = np.zeros(N); n = c['n']
    share = rpm / c['red']; wid = (.00042 - .00026 * share) * SR
    amp0 = 1 + c['jit'] * .8 * rng.standard_normal(n)  # every cylinder is a little different, always
    for j in range(k):
        for i in range(n):
            miss = 1 if load else (rng.random() < .8); a = amp0[i] * (1 + c['jit'] * rng.standard_normal()) * (1 if load else .42 + .5 * miss * rng.random()); at = (j + (i + .012 * rng.standard_normal() * (1 - share)) / n) * per; L = max(12, int(wid * 14)); idx = np.arange(L); fr = at - np.floor(at); x = (idx - fr) / wid; p = np.where(x > 0, x * np.exp(1 - x) , 0) - .35 * np.where(x > 2.2, (x - 2.2) * np.exp(1 - (x - 2.2) * .8) * .5, 0); w = (int(np.floor(at)) + idx) % N; pipes[int(c['bank'][i])][w] += a * p; puff[w] += a * np.exp(-idx / (wid * 5))
    hiss = np.fft.irfft(np.fft.rfft(rng.standard_normal(N)) * np.minimum(1, np.fft.rfftfreq(N, 1 / SR) / 900) ** .7, N); y = np.zeros(N * 3)
    for b in (0, 1):
        s = pipes[b] - pipes[b].mean(); s = s + hiss * puff * c['rasp'] * (.35 if load else .22); s = np.tile(s, 3); d = int(2 * c['pipe'][b] / 343 * SR * .5); g = -.62 if load else -.7; bb, aa = butter(1, 2600 / (SR / 2))
        # sound running up and down the exhaust, losing its top each time
        A = np.zeros(d + 2); A[0] = 1; A[1] = aa[1]; A[d] -= g * bb[0]; A[d + 1] -= g * bb[1]; s = lfilter(np.array([1, aa[1]]), A, s); y += s * (1 if b == 0 else .92)
    y = np.tanh(y / (np.std(y) * 3) * c['drive']) if load else np.tanh(y / (np.std(y) * 3) * 1.2)
    z = peak(y, c['low'], .9, 1.5) + sum(peak(y, f, 1.6, g) for f, g in zip(c['body'], (1.15, .95, .7 if load else .35))) + .9 * y; bb, aa = butter(2, min(.95, (c['bright'] * (1 if load else .45) * (.55 + .6 * share)) / (SR / 2))); z = lfilter(bb, aa, z); z = z[2 * N:]
    # the balance of low to high that microphones find beside real cars, a little different for each
    S = np.fft.rfft(z); fr = np.fft.rfftfreq(N, 1 / SR); mid = np.array([42, 85, 170, 340, 700, 1400, 2800, 5600, 11000]); lo = c['low'] / 110; want = np.array([-26, -13, -7, -4.5 + (lo - 1) * 3, -5.5, -8 - (0 if load else 5), -13 + (c['bright'] - 4000) / 700 - (0 if load else 8), -22 + (c['bright'] - 4000) / 500 - (0 if load else 9), -36.]); want = want + np.array([0, 6, 3, 1, 0, -2, -4, -6, -6]) * (1 - share); e = np.array([10 * np.log10((abs(S[(fr > m / 1.414) & (fr <= m * 1.414)]) ** 2).sum() + 1e-12) for m in mid]); e -= 10 * np.log10((abs(S) ** 2).sum()); g = np.clip(want - e, -16, 16); S *= 10 ** (np.interp(np.log(fr + 1), np.log(mid), g) / 20); z = np.fft.irfft(S, N)
    # the intake gulping, and gears singing
    fire = rpm / 120 * n; gulp = np.zeros(N)
    for h in (1, 2, 3): gulp += np.sin(2 * np.pi * h * round(fire * N / SR) / N * np.arange(N) + rng.random() * 6) / h ** 1.2
    gulp = gulp * (1 + .5 * hiss); z = z / np.std(z); z += gulp * c['intake'] * (.22 if load else .05) * share
    for o, g in ((11.3, .5), (17.9, .3), (23.7, .18)): f = round(rpm / 60 * o * N / SR) / N; z += np.sin(2 * np.pi * f * np.arange(N)) * c['whine'] * g * share * (1 if load else .8)
    z += hiss / np.std(hiss) * .03 * (1 + share); return z / np.std(z) * (.2 if load else .15), per * k
info = {}; M = 1024; os.makedirs(out, exist_ok=True)
def save(name, x, q): 
    x = np.tanh(x * 1.05) * .9; f = tempfile.mktemp('.wav'); w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-c:a', 'libvorbis', '-q:a', str(q), f'{out}/{name}.ogg'], check=True); os.remove(f)
if __name__ == '__main__':
    for key, c in CARS.items():
        parts, rows, at = [], [], 0
        for load, revs in ((1, [c['idle'], *[c['red'] * k for k in (.32, .5, .68, .85, 1.02)]]), (0, [c['idle'], *[c['red'] * k for k in (.38, .68, 1.0)]])):
            for r in revs: z, _ = loop(c, r, load); N = len(z); parts += [z[-M:], z, z[:M]]; rows.append([load, round(r), at + M, N]); at += N + 2 * M
        save('eng_' + key, np.concatenate(parts), 4); info[key] = rows
    json.dump(info, open(f'{out}/sounds.json', 'w'), separators=(',', ':'))
