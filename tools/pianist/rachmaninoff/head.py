"""His head: the shape found from the photographs (free.pkl) as he looks in the plate of 1922, with folds, bags and lids modelled where the plates show them (fit/lines.py). ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/fit'); import lift, lines
from common import *; import pickle, scipy.sparse as sp; from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; E = M['E'][:, :n0].astype('f8'); MEAN = M['v'][:n0].astype('f8')
ex = lambda **k: sum(w * (E[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
F = [(a, t, m == 'M_Face') for a, t, m in zip(M['f'], M['ft'], M['m']) if m in ('M_Face', 'M_BackHead') and max(a) < n0]
T = np.array([(a[0], a[i], a[i + 1]) for a, _, _ in F for i in range(1, len(a) - 1)]); TU = np.array([(a[0], a[i], a[i + 1]) for _, a, _ in F for i in range(1, len(a) - 1)]); FACE = np.array([m for a, _, m in F for i in range(1, len(a) - 1)])
# his face in the plate, with the lips closed: what the jaw opens, the lips follow
p_ = dict(zip([EXN[i] for i in lift._f.EX], lift._X[lift._f.NI + lift._f.N.index('deck') * lift._f.NV:][7:lift._f.NV])); low_ = soft(-3.9, -6.2, MEAN[:, 1:2]); V = D['V'] + lift.expression('deck') - p_['mouthClose'] * ex(mouthClose=1.) - p_['jawOpen'] * ex(jawOpen=1.) * (1 - low_)
# where his eyeballs are: those of the plain face, moved as their lids moved
rim = [np.where((np.linalg.norm(ex(eyeBlink=1.), axis=1) > .25) & (MEAN[:, 0] * s > 0))[0] for s in (1, -1)]; EYE = np.array([np.array([3.03 * s, 3.50, 7.84]) + (V - MEAN)[r].mean(0) for s, r in zip((1, -1), rim)]); EYER = 1.56; print('eyes', EYE.round(2))
# the two halves of the model are sewn together
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
def marks(group):
    """every line as places on the mesh before it is made finer"""
    o = []
    for n, pts, deep, wide, bulge, at, side in group: q = lift.smooth(pts); I, B = lift.on_face(n, q); o.append((to[I], B, deep, wide, bulge, at, side))
    return o
BROAD, FINE = marks(lines.BROAD), marks(lines.FINE); V0 = V.copy(); curve = lambda X, m: (X[m[0]] * m[1][..., None]).sum(1)
T = to[T]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; LID = ex(eyeBlink=1.)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; OPEN = np.linalg.norm(ex(jawOpen=1.), axis=1)[used][:, None]; MEAN0 = MEAN[used]; UV = M['vt'].astype('f8')
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 9.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0, OPEN) = split(V, T, TU, UV, FACE, keep, [LID, DOWN, ROUND, MEAN0, OPEN])
# finer once more where the folds are. The page gets the coarser one; what it lacks goes into the relief of the skin (skin.py)
n1, T1, TU1, UV1, FACE1 = len(V), T, TU, UV, FACE
c = MEAN0[T].mean(1); keep = FACE & (c[:, 2] > 5) & (c[:, 1] > -6.2) & (c[:, 1] < 6.6) & (np.abs(c[:, 0]) < 6.2); V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0, OPEN) = split(V, T, TU, UV, FACE, keep, [LID, DOWN, ROUND, MEAN0, OPEN])
W = around(T, len(V)); m0 = MEAN0
def ball(at, r, p=2): return np.clip(1 - (((m0 - np.array(at, float)) / np.array(r, float)) ** 2).sum(1), 0, 1) ** p
def brush(at, r, move, p=2, one=False):
    """pushes the skin round a point of the plain face, on both sides alike unless told otherwise"""
    global V; at = np.array(at, float); V = V + sum(ball(at * [s, 1, 1], r, p)[:, None] * np.array(move, float) * [s, 1, 1] for s in ((1, -1) if abs(at[0]) > .05 and not one else (1,)))
def iron(n, at, r, k=.8):
    global V; m = ball(at, r, 1)[:, None] * k
    for _ in range(n): V = V + m * (W @ V - V)
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/sculpt.py').read())
print('head points', n1, 'fine', len(V), 'triangles', len(T), 'from chin to crown', (V[:, 1].max() - V[(np.abs(V[:, 0]) < .5) & (m0[:, 1] < -6.5) & (m0[:, 2] > 8)][:, 1].min()).round(1), 'wide', np.ptp(V[(m0[:, 1] > 5)][:, 0]).round(1))
np.savez_compressed(WORK + 'head.npz', v=V[:n1], t=T1, tu=TU1, uv=UV1, face=FACE1, lid=LID[:n1], down=DOWN[:n1], round=ROUND[:n1], mean=MEAN0[:n1], x=D['x'], eye=EYE, eyer=EYER, jaw=np.stack([JP, JO, JN]))
np.savez_compressed(WORK + 'fine.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, mean=MEAN0, **{f'line{i:02d}': np.c_[curve(MEAN, m), curve(V0, m)] for i, m in enumerate(FINE)}, kind=np.array([m[2:] for m in FINE]))
