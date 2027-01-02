"""His head: the shape found from the photographs (free.pkl), the likeness modelled further by hand in sculpt.py, and what it does when he sings: lids, brows, mouth, teeth. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
from common import *; import pickle, scipy.sparse as sp
from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; EA = M['E'].astype('f8'); E = EA[:, :n0]; BASE = D['V']; MEAN = M['v'][:n0].astype('f8'); ALL = M['v'].astype('f8')
def ex(A=E, **k): return sum(w * (A[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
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
def onball(X, out=None):
    """his lids lie on the balls of his eyes: whatever of them, seen from outside, would be inside of a ball is laid on it, and what is their inner side goes into it, so that the edge is one clean line"""
    N = normals(X if out is None else out, T); X0 = X if out is None else out; X = X.copy()
    for s in (1, -1):
        c = np.array([s * 3.05, 3.42, 8.06]); q = X - c; r = np.linalg.norm(q, axis=1); d = q / r[:, None]; outer = (N * unit(X0 - c)).sum(1) > 0; near = (np.linalg.norm(MEAN - [s * 3.03, 3.45, 9.0], axis=1) < 2.2) * np.clip((d[:, 2] - .15) / .25, 0, 1); X = X + d * (near * np.where(outer, np.clip(np.where(d[:, 1] < 0, 1.285, 1.31) - r, 0, .6), np.where(r < 1.45, np.minimum(0, .7 - r), 0)))[:, None]
    return X
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/sculpt.py').read()); V = onball(V); np.save(WORK + 'sculpted.npy', V)
# What his face does. Each is a way every point goes: eyes shut; brows pulled together; singing with the mouth open; teeth bared, half in pain
DO = dict(lid=dict(eyeBlink=.88), frown=dict(browDown=1.25, browInnerUp=.12, noseSneer=.45, eyeSquint=.25, cheekSquint=.25), sing=dict(jawOpen=.25, mouthFunnel=.12, mouthStretch=.06, mouthSmile=.10, mouthUpperUp=.06, noseSneer=.26, cheekSquint=.50, mouthRollLower=.12), wince=dict(mouthUpperUp=.75, mouthLowerDown=.45, mouthStretch=.55, mouthSmile=.45, cheekSquint=.9, noseSneer=.55, jawOpen=.16, eyeSquint=.5))
DID = {k: ex(**w) for k, w in DO.items()}; DID['lid'] = onball(V + DID['lid'], V) - V
def lowlid(X, much=12.):
    """and his lower lids when he looks down: they slide down on the balls of his eyes, most in the middle"""
    Y = X.copy(); step = lambda a: np.clip(a, 0, 1) ** 2 * (3 - 2 * np.clip(a, 0, 1))
    for s in (1, -1): q = X - [s * 3.05, 3.42, 8.06]; r = np.linalg.norm(q, axis=1); a = np.radians(much) * step(1.25 - (q[:, 0] / 1.45) ** 2) * step((.06 - q[:, 1]) / .30) * step((q[:, 1] + 1.9) / 1.3) * step((2.9 - r) / 1.3) * (q[:, 2] > 0); Y = Y + np.stack([0 * a, q[:, 1] * (np.cos(a) - 1) - q[:, 2] * np.sin(a), q[:, 2] * (np.cos(a) - 1) + q[:, 1] * np.sin(a)], 1)
    return Y - X
DID['look'] = lowlid(V)
# the inside of his mouth goes with it, moved to where his own mouth is: the plain head's lips tell how far
lips_ = cKDTree(MEAN); IN = [(a, m) for a, m in zip(M['f'], M['m']) if m in ('M_Teeth', 'M_GumsTongue')]; bag = [(a, 'bag') for a, m in zip(M['f'], M['m']) if m == 'M_BackHead' and min(a) >= n0 and ALL[a][:, 1].mean() < .5 and np.abs(ALL[a][:, 0]).mean() < 4.5]
near = (MEAN[:, 2] > 9.5) & (MEAN[:, 1] < -2.4) & (MEAN[:, 1] > -5) & (np.abs(MEAN[:, 0]) < 2.4); SHIFT = (V - MEAN)[near].mean(0) * [0, 1, 1] + [0, -.06, -.22]; print('mouth moved', SHIFT.round(2), 'bag', len(bag))
def inner(fs, keep=lambda c: np.ones(len(c), bool)):
    t = np.array([(a[0], a[i], a[i + 1]) for a, _ in fs for i in range(1, len(a) - 1)]); t = t[keep(ALL[t].mean(1))]; u, i = np.unique(t, return_inverse=True); return u, i.reshape(-1, 3)
TEETH = inner([f for f in IN if f[1] == 'M_Teeth'], lambda c: (c[:, 2] > 7.)); GUM = inner([f for f in IN if f[1] == 'M_GumsTongue'], lambda c: c[:, 2] > 5); BAG = inner(bag) if bag else (np.zeros(0, int), np.zeros((0, 3), int))
MO = [(k, u, t, ALL[u] + SHIFT, {q: ex(EA, **w)[u] for q, w in DO.items() if q in ('sing', 'wince')}) for k, (u, t) in enumerate((TEETH, GUM, BAG))]; off = np.cumsum([0] + [len(m[1]) for m in MO]); mouth = dict(mv=np.concatenate([m[3] for m in MO]), mt=np.concatenate([m[2] + o for m, o in zip(MO, off)]), mk=np.concatenate([np.full(len(m[1]), m[0]) for m in MO]), **{'m' + q: np.concatenate([m[4][q] for m in MO]) for q in ('sing', 'wince')}); print('mouth', len(mouth['mv']), len(mouth['mt']))
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; more = [DID[k][used] for k in DO] + [DID['look'][used], ex(eyeLookDown=1.)[used], MEAN[used]]
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = more[-1][T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, more = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, more); print('head points', len(V), 'triangles', len(T))
# On the finer face: what only shows when he frowns or sings, as in Molde in 1972. Upright furrows over his nose between the swollen ends of his brows, lids squeezed under the skin that comes down on them, crow's feet, and the fold from his nose round the corners of his mouth
L_, Fr, Si, Wi = more[:4]; Q = more[-1]; X, Y, Z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]; sg = np.sign(Q[:, 0]); N_ = normals(V, T); fore = np.clip((Z - 4) / 2, 0, 1)
def hump(x, y, rx, ry, p=1.5): return np.clip(1 - ((X - x) / rx) ** 2 - ((Y - y) / ry) ** 2, 0, 1) ** p * fore
def go(x, y, z): return np.stack([sg * x, np.full(len(X), y), np.full(len(X), z)], 1)
def groove(pts, deep, wide, side=0., ends=.25):
    """a fold along points (x, y), both halves alike: how deep, how wide, and how much the skin swells beside it"""
    p = np.array(pts, float); q = np.stack([np.interp(np.linspace(0, len(p) - 1, 80), np.arange(len(p)), p[:, k]) for k in (0, 1)], 1); d, i = cKDTree(q).query(np.c_[X, Y]); u = i / 79; e = np.clip(u / ends, 0, 1) * np.clip((1 - u) / ends, 0, 1) * fore; return N_ * (e * (-deep * np.exp(-(d / wide) ** 2) + side * np.exp(-((d - wide * 2) / wide) ** 2)))[:, None]
knit = groove([(.50, 3.95), (.52, 4.6), (.68, 5.3), (1.05, 5.9)], .14, .17, .05) + groove([(.02, 4.2), (.05, 4.8), (.08, 5.4)], .06, .14) + groove([(0, 3.72), (.5, 3.74), (.95, 3.95)], .10, .14, .03, .05)
knit = knit + hump(1.35, 4.75, 1.15, .75)[:, None] * go(-.18, -.22, .16) + hump(3.0, 4.95, 1.9, .75)[:, None] * go(-.05, -.24, .10)
over = (np.clip((Y - 4.05) / .30, 0, 1) * np.clip((5.3 - Y) / .75, 0, 1) * np.clip(1 - ((X - 3.15) / 1.95) ** 2, 0, 1) ** .6 * fore)[:, None] * go(0, -.34, .15)
under = hump(3.1, 2.1, 1.9, .75)[:, None] * go(0, .24, .12); feet_ = sum(groove(p, .07, .10, .03) for p in ([(4.6, 3.3), (5.2, 3.65), (5.8, 4.05)], [(4.6, 3.15), (5.3, 3.15), (6.0, 3.2)], [(4.55, 2.95), (5.1, 2.6), (5.6, 2.15)]))
deep_ = groove([(1.80, .25), (2.28, -.7), (2.8, -1.6), (3.2, -2.5), (3.42, -3.3), (3.3, -4.1)], .16, .26, .12) + hump(3.9, -.35, 1.9, 1.7)[:, None] * go(.10, .22, .14) + hump(1.45, .05, .75, .75)[:, None] * go(.13, .03, .03)
Fr[:] = Fr + .75 * knit + .55 * over + .5 * under + .5 * feet_; Si[:] = Si + .35 * knit + .45 * over + .55 * under + .6 * feet_ + deep_; Wi[:] = Wi + .4 * under + .6 * feet_ + .8 * deep_
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, jaw=np.stack([JP, JO, JN]), look=more[-3], down=more[-2], mean=more[-1], eye=EYE * [0, 0, 0] + np.array([[3.05, 3.42, 8.06], [-3.05, 3.42, 8.06]]), eyer=EYER, **dict(zip(DO, more)), **mouth)
