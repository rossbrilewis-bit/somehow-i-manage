"""clips.py CMU_DIR : writes public/a/moves.bin + moves.json. General moves come from Backspin; the pitch and the swing are cut from
Carnegie Mellon's recordings (subject 124). Those keep their travel, so feet do not slide. +z is towards the other end: the pitcher throws that way, and the batter stands with the pitcher that way."""
import sys, os, json, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..'); sys.path.insert(0, os.path.join(ROOT, 'untagged', 'tools'))
import mocap as M
SRC = sys.argv[1]; OUT = os.path.join(H, '..', 'public', 'a')
old = json.load(open(f'{ROOT}/backspin/public/a/moves.json')); raw = open(f'{ROOT}/backspin/public/a/moves.bin', 'rb').read(); clips = {}; buf = b''
def put(n, b, k, dur, loop, v=0.):
    global buf
    clips[n] = dict(o=len(buf), n=k, dur=round(dur, 4), loop=loop, v=round(v, 3)); buf += b
for n in 'ready walk jog run sprint stand win cheer pump taunt dive split shuffle'.split(): c = old['clips'][n]; put(n, raw[c['o']:c['o'] + c['n'] * 182], c['n'], c['dur'], c['loop'], c['v'])
def src(f): return M.resample(M.cut(M.bvh(f'{SRC}/data/124/{f}.bvh'), 1 / 120, 9e9), 60)
def floor(c):
    f = M.fk(c); lo = min(f[:, M.IX['LToe'], 1].min(), f[:, M.IX['RToe'], 1].min(), f[:, M.IX['LFoot'], 1].min() - .09, f[:, M.IX['RFoot'], 1].min() - .09); c['hip'] = c['hip'].copy(); c['hip'][:, 1] -= lo; return c
def cut(f, a, b, at, turn=0.):
    """a to b seconds, with the hips at moment `at` standing over the middle"""
    s = src(f); s = M.turn(s, np.radians(turn)); i = int(at * 60); p = s['hip'][i].copy(); c = M.cut(s, a, b); c['hip'] = c['hip'].copy(); c['hip'][:, 0] -= p[0]; c['hip'][:, 2] -= p[2]; return floor(c)
def local(G):
    """the game wants each joint turned relative to the one it hangs from"""
    from scipy.spatial.transform import Rotation as R
    return M.fix(np.stack([G[:, j] if M.PAR[j] < 0 else (R.from_quat(G[:, M.PAR[j]]).inv() * R.from_quat(G[:, j])).as_quat() for j in range(22)], 1))
def pack(c): return np.round(np.clip(local(c['G']), -1, 1) * 32767).astype('<i2').tobytes() + np.round(c['hip'] * 8192).clip(-32767, 32767).astype('<i2').tobytes()
def add(n, c, loop=0): k = len(c['G']); put(n, pack(c), k, (k - 1) / 60 if not loop else k / 60, loop); f = M.fk(c); print(n, k, 'hips', c['hip'][0].round(2), c['hip'][-1].round(2), 'peak hand', np.linalg.norm(np.gradient(f[:, 13], 1 / 60, axis=0), axis=1).argmax() / 60)
def breathe(c, slow=1.5): i = np.concatenate([np.arange(len(c['G'])), np.arange(len(c['G']) - 2, 0, -1)]); return dict(G=M.fix(c['G'][i].copy()), hip=c['hip'][i])
st = cut('124_07', 1.0, 1.95, 1.9); st = M.smooth(st, .05); add('stance', breathe(st), 1)
add('swing', cut('124_07', 1.95, 3.55, 1.9)); add('pitch', cut('124_01', 2.05, 4.75, 2.05, 15)); add('set', breathe(M.smooth(cut('124_01', 1.95, 2.2, 2.05, 15), .05), 1.5), 1); add('throw', cut('124_01', 3.3, 4.2, 3.3, 15))
open(OUT + '/moves.bin', 'wb').write(buf); json.dump(dict(joints=old['joints'], parent=old['parent'], clips=clips), open(OUT + '/moves.json', 'w'), separators=(',', ':')); print(len(buf) // 1024, 'KB')
