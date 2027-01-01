"""His head: the shape found from the photographs (free.pkl) with the likeness modelled further by hand. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; import pickle, scipy.sparse as sp
from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; E = M['E'][:, :n0].astype('f8'); BASE = D['V']; MEAN = M['v'][:n0].astype('f8')
ex = lambda **k: sum(w * (E[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
F = [(a, t, m == 'M_Face') for a, t, m in zip(M['f'], M['ft'], M['m']) if m in ('M_Face', 'M_BackHead') and max(a) < n0]
T = np.array([(a[0], a[i], a[i + 1]) for a, _, _ in F for i in range(1, len(a) - 1)]); TU = np.array([(a[0], a[i], a[i + 1]) for _, a, _ in F for i in range(1, len(a) - 1)]); FACE = np.array([m for a, _, m in F for i in range(1, len(a) - 1)])
_, MIR = cKDTree(MEAN).query(MEAN * [-1, 1, 1]); V = BASE.copy(); EYE = np.array([[3.03, 3.50, 7.84], [-3.03, 3.50, 7.84]]); EYER = 1.56
def ball(at, r, p=2): return np.clip(1 - (((V - np.array(at, float)) / np.array(r, float)) ** 2).sum(1), 0, 1) ** p
def brush(at, r, move, p=2, one=False):
    """pushes the skin round a point, on both sides of the face alike: r = radius or (rx, ry, rz)"""
    global V; at = np.array(at, float); V = V + sum(ball(at * [s, 1, 1], r, p)[:, None] * np.array(move, float) * [s, 1, 1] for s in ((1, -1) if abs(at[0]) > .05 and not one else (1,)))
def iron(X, n, at, r, W, k=.8):
    m = ball(at, r, 1)[:, None] * k
    for _ in range(n): X = X + m * (W @ X - X)
    return X
exec(open(__file__.replace('head.py', 'sculpt.py')).read())
# ---- his lips meet: what the fit and the modelling left open between them is shut, half from above and more from below
import json; cor = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; rim_ = lambda ix: np.array([cor[i] for i in ix]); UPL, LOL = rim_((78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308)), rim_((78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308))
def rims(X): u, l = X[UPL], X[LOL]; u, l = u[np.argsort(u[:, 0])], l[np.argsort(l[:, 0])]; f = lambda a, k: (lambda x: np.interp(x, a[:, 0], a[:, k])); return f(u, 1), f(l, 1)
for s_ in (1, -1): V = iron(V, 8, (s_ * 2.35, -3.4, 10.6), (.9, .6, 1.5), W, .5)  # the corners without creases
mu, ml = rims(MEAN); near_ = (np.abs(MEAN[:, 0]) < 3.2) & (MEAN[:, 2] > 7.5) & (MEAN[:, 1] > -6) & (MEAN[:, 1] < -1); print('lips', UPL.tolist(), 'mean gap', (mu(0.) - ml(0.)).round(3))
for k in range(4):
    vu, vl = rims(V); x_ = V[:, 0]; gap = np.clip(vu(x_) - vl(x_) + .012, -.1, .5) * soft(2.9, 2.3, np.abs(x_)); s_ = MEAN[:, 1] - (mu(MEAN[:, 0]) + ml(MEAN[:, 0])) / 2; fall = np.exp(-(s_ / np.where(s_ > 0, .75, 1.0)) ** 2) * near_; print('gap', round(float(vu(0.) - vl(0.)), 3), end=' '); V[:, 1] += np.where(s_ > 0, -.35 * gap, .65 * gap) * fall
print()
# ---- inside his mouth: teeth, gums, tongue and the hollow behind the lips, brought to where his lips are
SING = dict(jawOpen=.40, mouthFunnel=.28, mouthLowerDown=.20, mouthUpperUp=.10); AV = M['v'].astype('f8'); near = (np.abs(MEAN[:, 0]) < 2.6) & (MEAN[:, 1] > -5.8) & (MEAN[:, 1] < -1.4) & (MEAN[:, 2] > 8.5); sc = np.clip(V[near].std(0) / MEAN[near].std(0), .88, 1.1); tr = V[near].mean(0) - sc * MEAN[near].mean(0); print('mouth', sc.round(3), tr.round(2))
MF, MK = [], []
for a in M['f']:
    lo, hi_ = min(a), max(a); c = AV[list(a)].mean(0); k = 3 if lo >= 11248 and hi_ < 13294 else 1 if lo >= 14062 and hi_ < 17039 else 0 if lo >= 17039 and hi_ < 21451 else None
    if k is None or c[2] < (-99. if k == 3 else 5.0 if k == 1 else 6.6): continue  # the hollow is whole: else one looks through his head
    n_ = np.cross(AV[a[1]] - AV[a[0]], AV[a[2]] - AV[a[0]])
    if k == 0 and n_ @ (c - [0, c[1], 6.2]) < 0: continue
    for i in range(1, len(a) - 1): MF.append((a[0], a[i], a[i + 1])); MK.append(k)
MF, MK = np.array(MF), np.array(MK); um, inv = np.unique(MF, return_inverse=True); MF = inv.reshape(-1, 3); kind = np.zeros(len(um), int); kind[MF.ravel()] = np.repeat(MK, 3); MV_ = AV[um] * sc + tr - [0, 0, .06]; MV_[kind == 3] -= [0, 0, .12]; MV_[kind < 2] -= [0, 0, .09];  # behind the lips, or they shine through them
MJ = sum(w * M['E'][EXN.index(n)].astype('f8')[um] for n, w in SING.items() if n in EXN); q = np.array([.91, .03]); MUV = np.c_[.90 + .05 * np.clip(AV[um, 0] / 3.5, -1, 1), np.array([.93, .83, .73, .63])[kind] + .025 * np.clip((AV[um, 1] + 3.3) / 2, -1, 1)]; tong = (kind == 1) & (np.abs(AV[um, 0]) < 2.1) & (AV[um, 2] < 9.6) & (AV[um, 1] > -4.6) & (AV[um, 1] < -2.6); MUV[tong, 1] = .73; print('inside his mouth', len(um), len(MF), [int((kind == k).sum()) for k in range(4)])
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; LID = ex(eyeBlink=1.)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; JAW = ex(**SING)[used]; MEAN0 = MEAN[used]
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0, JAW) = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, [LID, DOWN, ROUND, MEAN0, JAW]); print('head points', len(V), 'triangles', len(T))
# a dark bowl behind his lips, its edge a centimetre under the skin (nearer, and the light through his skin shows it) and going with the jaw: no light from behind him comes through the corners of his mouth
a_, r_ = np.meshgrid(np.linspace(0, 2 * np.pi, 41)[:-1], np.linspace(0, 1, 15), indexing='ij'); bx, by = (3.0 * r_ * np.cos(a_)).ravel(), (-3.55 + 1.75 * r_ * np.sin(a_)).ravel(); fr = (V[:, 2] > 6) & (np.abs(V[:, 0]) < 5) & (V[:, 1] > -8) & (V[:, 1] < 0)
d_, i_ = cKDTree(V[fr][:, :2]).query(np.c_[bx, by], k=8); w_ = 1 / (d_ + .08); w_ /= w_.sum(1, keepdims=True); bz = (V[fr][:, 2][i_] * w_).sum(1) - .95 - 2.9 * (1 - r_.ravel() ** 5); BJ = (JAW[fr][i_] * w_[..., None]).sum(1); g_ = np.arange(600).reshape(40, 15); p_, q_ = g_[:, :-1], np.roll(g_, -1, 0)[:, :-1]; f_ = np.r_[np.c_[p_.ravel(), p_.ravel() + 1, q_.ravel() + 1], np.c_[p_.ravel(), q_.ravel() + 1, q_.ravel()]]
MF = np.r_[MF, f_ + len(MV_)]; MV_ = np.r_[MV_, np.c_[bx, by, bz]]; MJ = np.r_[MJ, BJ]; MUV = np.r_[MUV, np.tile([.90, .53], (600, 1))]; kind = np.r_[kind, np.full(600, 3)]
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, down=DOWN, round=ROUND, jaw=JAW, mouth=MV_, moutht=MF, mouthuv=MUV, mouthjaw=MJ, mouthkind=kind, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER)
