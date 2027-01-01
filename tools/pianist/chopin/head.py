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
# the lids are sheets: a narrow wet band goes from their edge back to the eyeball, or one would see into his head at the corners
EYE = EYE + [[.16, 0, .0], [-.16, 0, .0]]; RB = 1.05; wet = len(V); e_ = np.sort(np.r_[T[:, :2], T[:, 1:], T[:, [2, 0]]], 1); u_, c_ = np.unique(e_, axis=0, return_counts=True); u_ = u_[c_ == 1]
for s, e0 in zip((1, -1), EYE):
    near_ = (np.linalg.norm(V[u_[:, 0]] - e0, axis=1) < 2.4) & (V[u_[:, 0], 2] > 6.5); ed = u_[near_]; ids, inv_ = np.unique(ed, return_inverse=True); inv_ = inv_.reshape(-1, 2); p_ = V[ids]; c0 = e0 + [0, 0, .30]; dir_ = unit(p_ - c0 + [0, 0, -.22]); q_ = c0 + dir_ * RB * .96; mid_ = (p_ + q_) / 2 + [0, 0, -.02]; k0 = len(V); m_ = len(ids); print('lid edge', m_)
    tu_of = np.zeros(len(V), int); tu_of[T.ravel()] = TU.ravel(); ring = [ids, k0 + np.arange(m_), k0 + m_ + np.arange(m_)]; V = np.r_[V, mid_, q_]; LID, DOWN, ROUND = [np.r_[a, a[ids] * .6, a[ids] * .15] for a in (LID, DOWN, ROUND)]; MEAN0 = np.r_[MEAN0, MEAN0[ids] + [0, 0, -.6], MEAN0[ids] + [0, 0, -.9]]
    for a_, b_ in zip(ring[:-1], ring[1:]):
        A_, B_, C_, D_ = a_[inv_[:, 0]], a_[inv_[:, 1]], b_[inv_[:, 1]], b_[inv_[:, 0]]; tt = np.r_[np.c_[A_, B_, C_], np.c_[A_, C_, D_]]; uu = np.r_[np.c_[tu_of[ids[inv_[:, 0]]], tu_of[ids[inv_[:, 1]]], tu_of[ids[inv_[:, 1]]]], np.c_[tu_of[ids[inv_[:, 0]]], tu_of[ids[inv_[:, 1]]], tu_of[ids[inv_[:, 0]]]]]
        n_ = np.cross(V[tt[:, 1]] - V[tt[:, 0]], V[tt[:, 2]] - V[tt[:, 0]]); c_0 = V[ids].mean(0); flip = (n_ * (c_0 + [0, 0, 1.2] - V[tt].mean(1))).sum(1) < 0; tt[flip] = tt[flip][:, ::-1]; uu[flip] = uu[flip][:, ::-1]; T, TU, FACE = np.r_[T, tt], np.r_[TU, uu], np.r_[FACE, np.ones(len(tt), bool)]
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, wet=len(V) - wet, lid=LID, down=DOWN, round=ROUND, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER, jaw=np.stack([JP, JO, JN]))
