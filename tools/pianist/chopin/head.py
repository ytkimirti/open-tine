"""His head: the shape the casts, the bust and the pictures agree on (free.pkl), then the flesh that illness had taken from the mask, modelled by hand in sculpt.py. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE + '..']; from common import *; import pickle, scipy.sparse as sp
from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; E = M['E'][:, :n0].astype('f8'); BASE = D['V']; MEAN = M['v'][:n0].astype('f8')
ex = lambda **k: sum(w * (E[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
F = [(a, t, m == 'M_Face') for a, t, m in zip(M['f'], M['ft'], M['m']) if m in ('M_Face', 'M_BackHead') and max(a) < n0]
T = np.array([(a[0], a[i], a[i + 1]) for a, _, _ in F for i in range(1, len(a) - 1)]); TU = np.array([(a[0], a[i], a[i + 1]) for _, a, _ in F for i in range(1, len(a) - 1)]); FACE = np.array([m for a, _, m in F for i in range(1, len(a) - 1)])
_, MIR = cKDTree(MEAN).query(MEAN * [-1, 1, 1]); V = BASE.copy(); W = around(T, n0)
def ball(at, r, p=2): return np.clip(1 - (((MEAN - np.array(at, float)) / np.array(r, float)) ** 2).sum(1), 0, 1) ** p  # places are those of the average face, so that they stay with the feature
def brush(at, r, move, p=2, one=False):
    """pushes the skin round a point, on both sides of the face alike: r = radius or (rx, ry, rz)"""
    global V; at = np.array(at, float); V = V + sum(ball(at * [s, 1, 1], r, p)[:, None] * np.array(move, float) * [s, 1, 1] for s in ((1, -1) if abs(at[0]) > .05 and not one else (1,)))
def iron(X, n, at, r, k=.8):
    m = ball(at, r, 1)[:, None] * k
    for _ in range(n): X = X + m * (W @ X - X)
    return X
here = lambda *p: V[np.argmin(((MEAN - p) ** 2).sum(1))]
exec(open(HERE + 'sculpt.py').read())
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); rim = [np.where((np.linalg.norm(ex(eyeBlink=1.), axis=1) > .25) & (MEAN[:, 0] * s > 0))[0] for s in (1, -1)]
EYE = np.array([np.array([s * 3.03, 3.50, 7.84]) + (V - MEAN)[r].mean(0) * [1, 1, 1] + [0, 0, -EYEIN] for s, r in zip((1, -1), rim)]); EYER = 1.56; print('eyes', EYE.round(2))
V = V[used]; LID = ex(eyeBlink=1.)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; MEAN0 = MEAN[used]
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0) = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, [LID, DOWN, ROUND, MEAN0]); print('head points', len(V), 'triangles', len(T), 'high', V[:, 1].max().round(2), 'chin', V[(np.abs(V[:, 0]) < .5) & (V[:, 2] > 8), 1].min().round(2), 'wide', np.ptp(V[(V[:, 1] > 6)][:, 0]).round(1))
SIZE = 1.13  # pictures do not say how large he is: with this his eyes are 57 mm apart and the head 226 mm high, as usual for a man of 1.70 m
V, LID, DOWN, ROUND, EYE, JP = [a * SIZE for a in (V, LID, DOWN, ROUND, EYE, JP)]; EYER *= 1.04
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, down=DOWN, round=ROUND, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER, jaw=np.stack([JP, JO, JN]))
