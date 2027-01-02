"""His head: the shape found from the photographs (free.pkl) with the likeness modelled further by hand. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; import pickle, scipy.sparse as sp
from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; E = M['E'][:, :n0].astype('f8'); BASE = D['V']; MEAN = M['v'][:n0].astype('f8')
ex = lambda **k: sum(w * (E[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
F = [(a, t, m == 'M_Face') for a, t, m in zip(M['f'], M['ft'], M['m']) if m in ('M_Face', 'M_BackHead') and max(a) < n0]
T = np.array([(a[0], a[i], a[i + 1]) for a, _, _ in F for i in range(1, len(a) - 1)]); TU = np.array([(a[0], a[i], a[i + 1]) for _, a, _ in F for i in range(1, len(a) - 1)]); FACE = np.array([m for a, _, m in F for i in range(1, len(a) - 1)])
# upper and lower lip lie on each other: told apart by which way they look
MN = normals(MEAN, T); _, MIR = cKDTree(np.c_[MEAN, .35 * MN]).query(np.c_[MEAN, .35 * MN] * [-1, 1, 1, -1, 1, 1]); V = BASE.copy(); EYE = np.array([[3.03, 3.50, 7.84], [-3.03, 3.50, 7.84]]); EYER = 1.56
def ball(at, r, p=2): return np.clip(1 - (((V - np.array(at, float)) / np.array(r, float)) ** 2).sum(1), 0, 1) ** p
def brush(at, r, move, p=2, one=False):
    """pushes the skin round a point, on both sides of the face alike: r = radius or (rx, ry, rz)"""
    global V; at = np.array(at, float); V = V + sum(ball(at * [s, 1, 1], r, p)[:, None] * np.array(move, float) * [s, 1, 1] for s in ((1, -1) if abs(at[0]) > .05 and not one else (1,)))
def iron(X, n, at, r, W, k=.8):
    m = ball(at, r, 1)[:, None] * k
    for _ in range(n): X = X + m * (W @ X - X)
    return X
exec(open(__file__.replace('head.py', 'sculpt.py')).read())
import neck, json; cor = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; SING = dict(jawOpen=.30, mouthFunnel=.16, mouthLowerDown=.06, mouthUpperUp=.05)
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; LID = ex(eyeBlink=1.)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; JAW = ex(**SING)[used]; MEAN0 = MEAN[used]; NEW = np.zeros(n0, int); NEW[used] = np.arange(len(used)); NEW = NEW[to]; MIR = NEW[MIR[used]]; JAW = (JAW + JAW[MIR] * [-1, 1, 1]) / 2
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
# ---- his lips: closed, they lie on each other along one smooth line; open, they stay two whole even lips. What the fit had left between them is moved as softly as a skin can move
def open_edges(T):
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = set(map(tuple, e.tolist())); nx = {a: b_ for a, b_ in k if (b_, a) not in k}; out = []
    while nx:
        s, n = nx.popitem(); L = [s]
        while n != s and n in nx: L.append(n); n = nx.pop(n)
        out.append(np.array(L))
    return out
from scipy.sparse.csgraph import dijkstra; from scipy.sparse.linalg import splu
e_ = np.unique(np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1), axis=0); far_ = np.linalg.norm(MEAN0[e_[:, 0]] - MEAN0[e_[:, 1]], axis=1) + 1e-6; G_ = sp.coo_matrix((np.r_[far_, far_], (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), shape=(len(V),) * 2).tocsr()
mouth_ = min(open_edges(T), key=lambda l: np.linalg.norm(V[l].mean(0) - [0, -3.3, 10.5])); q_ = MEAN0[mouth_]; c0, c1 = np.argmin(q_[:, 0]), np.argmax(q_[:, 0]); halves = [np.roll(mouth_, -c0)[:(c1 - c0) % len(mouth_) + 1], np.roll(mouth_, -c1)[:(c0 - c1) % len(mouth_) + 1]]; halves.sort(key=lambda l: -MEAN0[l][:, 1].mean())
near_u, near_l = [dijkstra(G_, indices=l, min_only=True) for l in halves]; upper = near_u < near_l; LIP = np.minimum(near_u, near_l) < .74; LIP |= LIP[MIR]; mid_ = np.abs(near_u - near_l) < 1e-9  # both lips from their inner edge to where they lie on each other
WX = 2.12; even = lambda x, y, k: (lambda c: lambda q: np.stack([np.minimum(np.abs(q) / WX, 1.) ** (2 * i) for i in range(k)], -1) @ c)(np.linalg.lstsq(np.stack([(x / WX) ** (2 * i) for i in range(k)], 1), y, rcond=None)[0]); gx_ = np.linspace(-1.96, 1.96, 57)
def edge(F, k=4):
    """a value along the edge of the upper and of the lower lip, where they meet, as one smooth curve of how far out one is"""
    o = []
    for m, sgn in ((LIP & upper, 1), (LIP & ~upper, -1)):
        ix = np.where(m)[0]; y = np.array([(lambda w: F[ix[w]][np.argmin(sgn * V[ix[w], 1])])(np.abs(V[ix, 0] - g) < .11) for g in gx_]); o.append(even(gx_, y, k))
    return o
CORNER = lambda V: np.clip(1 - (((np.abs(V[:, [0]]) - 2.12) / .62) ** 2)[:, 0] - ((V[:, 1] + 3.25) / .55) ** 2 - ((V[:, 2] - 10.15) / .9) ** 2, 0, 1); LIPS_ = np.where(LIP)[0]; both = LIPS_[np.abs(V[LIPS_, 0]) < 1.72]; up_ = upper; W0_ = around(T, len(V)).tocsr(); dist_ = cKDTree(V[LIPS_]).query(V)[0]
def soften(want, r1=1.5):
    """moves of the whole mouth that are these on both lips, nothing further off, and bend as little as can be between"""
    free = np.where((dist_ < r1) & (V[:, 2] > 4))[0]; j = np.full(len(V), -1); j[free] = np.arange(len(free)); L = W0_[free][:, free] - sp.eye(len(free)); w = np.zeros(len(free)); w[j[both]] = 1e3; w += 1e2 * (dist_[free] > r1 - .35); b_ = np.zeros((len(free), 3)); b_[j[both]] = 1e3 * want; o = np.zeros_like(V); o[free] = splu((L.T @ L + sp.diags(w)).tocsc()).solve(b_); return o
uy, ly = edge(V[:, 1]); uz, lz = edge(V[:, 2]); x_ = V[both, 0]; out_ = np.minimum(np.abs(x_) / WX, 1); print('lips', len(both), 'open before by', (uy(gx_) - ly(gx_))[28::7].round(2), 'upper in front by', (uz(gx_) - lz(gx_))[28::7].round(2)); seam = (uy(x_) + ly(x_)) / 2 + .05 * out_ ** 4; gone = 1 - soft(.97, 1.12, np.abs(x_) / WX)
V = V + soften(np.c_[0 * x_, (seam - np.where(up_[both], uy(x_) + .008 + .03 * out_ ** 3, ly(x_) - .008 - .03 * out_ ** 3)) * gone, (np.clip(uz(x_) - lz(x_), .02, .10) - (uz(x_) - lz(x_))) * np.where(up_[both], .5, -.5) * gone])
for k in range(3): r_ = soft(1.5, .7, dist_) * soft(0, .25, dist_) * (V[:, 2] > 4); V = V + (.35 * r_)[:, None] * (W0_ @ V - V)  # no dents beside them
# how far they open when he sings: half a centimetre, widest in the middle, and even
uj, lj = edge(JAW[:, 1]); uk, lk = edge(JAW[:, 2]); off = soft(.35, 1., out_); e1, e2 = (uj(x_) + lj(x_)) / 2, (uk(x_) + lk(x_)) / 2; wide_open = float(uj(0.) - lj(0.)); JAW = JAW + soften(np.c_[-JAW[both, 0] * .5, np.where(up_[both], uj(x_), lj(x_)) * (1 - off) + e1 * off - JAW[both, 1], np.where(up_[both], uk(x_), lk(x_)) * (1 - off) + e2 * off - JAW[both, 2]]); JAW *= .46 / wide_open; print('opens', round(wide_open, 2), '-> .46 cm')
corner_ = CORNER(V)[:, None]
for k in range(14): V = V + .55 * np.sqrt(corner_) * (W0_ @ V - V); JAW = JAW + .55 * np.sqrt(corner_) * (W0_ @ JAW - JAW)  # the corners round and without creases
V, JAW = (V + V[MIR] * [-1, 1, 1]) / 2, (JAW + JAW[MIR] * [-1, 1, 1]) / 2
# ---- and his neck
BODY = np.load(WORK + 'body.npz'); NECK = neck.Neck(BODY); P_ = neck.stand(V); far_ = P_[:, 1] < neck.starts(neck.polar(P_)[0]) + 2; Q_ = NECK.shape(P_); V = np.where(far_[:, None], neck.back(Q_), V); a_ = neck.polar(P_)[0]; f_ = soft(1.1, .3, np.abs((neck.starts(a_) - P_[:, 1]) / neck.wide(a_) - .35)) * (np.abs(V[:, 2]) < 9); [V.__iadd__((.45 * f_)[:, None] * (W0_ @ V - V)) for _ in range(22)]; P_ = neck.stand(V); V = np.where((neck.deep(P_) > .4)[:, None], neck.back(NECK.settle(P_)), V); THROAT = NECK.throat()
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0, JAW) = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, [LID, DOWN, ROUND, MEAN0, JAW]); print('head points', len(V), 'triangles', len(T))
# ---- inside his mouth: what one sees between his lips is the wet inside of them, and it closes behind them. No teeth and no hole: he never opens it that far
L_ = min(open_edges(T), key=lambda l: np.linalg.norm(V[l].mean(0) - [0, -3.3, 10.5])); q = V[L_]; i = int(np.argmin(q[:, 0])); L_ = np.roll(L_, -i); q = V[L_]; half = int(np.argmax(q[:, 0])); m_ = len(L_); ix = np.arange(m_); a_, b_ = (ix[:half + 1], ix[half:]); top = V[L_[a_]][:, 1].mean() > V[L_[b_]][:, 1].mean(); U_, D_ = (a_, b_) if top else (b_, a_); J_ = JAW[L_]
def across(F): u, l = [(lambda s: (q[s][np.argsort(q[s][:, 0]), 0], F[s][np.argsort(q[s][:, 0])]))(s) for s in (U_, D_)]; return np.stack([(np.interp(q[:, 0], u[0], u[1][:, k]) + np.interp(q[:, 0], l[0], l[1][:, k])) / 2 for k in range(3)], 1)
Qm, Jm = across(q), across(J_); deep_ = np.array([0, .10, .28, .52, .80, 1.1, 1.4]); share = np.array([1, 1.0, .96, .84, .62, .34, 0.]); R_ = len(deep_); s_ = np.where(np.isin(ix, U_), 1., -1.); puff = np.array([0, .05, .10, .11, .08, .04, 0.])
MV_ = np.concatenate([np.c_[q[:, 0] * (1 - .10 * d / 1.4), Qm[:, 1] + (q[:, 1] - Qm[:, 1]) * k + s_ * u * (1 - (q[:, 0] / np.abs(q[:, 0]).max()) ** 4), q[:, 2] * k + Qm[:, 2] * (1 - k) - d] for d, k, u in zip(deep_, share, puff)]); MJ = np.concatenate([J_ * k + Jm * (1 - k) for k in share]); kind = np.repeat(np.linspace(0, 1, R_), m_); MUV = np.c_[.90 + .04 * np.clip(MV_[:, 0] / 3, -1, 1), .865 - .27 * kind]
i = (np.arange(R_ - 1)[:, None] * m_ + ix).ravel(); j = (np.arange(R_ - 1)[:, None] * m_ + (ix + 1) % m_).ravel(); MF = np.r_[np.c_[i, j, i + m_], np.c_[j, j + m_, i + m_]]; fn = np.cross(MV_[MF[:, 1]] - MV_[MF[:, 0]], MV_[MF[:, 2]] - MV_[MF[:, 0]]).sum(0); t_ = MF[:m_]; c_ = MV_[t_].mean(1); f0 = (np.cross(MV_[t_[:, 1]] - MV_[t_[:, 0]], MV_[t_[:, 2]] - MV_[t_[:, 0]])[:, 1] * (Qm[:, 1] - q[:, 1])).sum(); MF = MF if f0 > 0 else MF[:, ::-1]; print('inside his mouth', len(MV_), len(MF))
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, down=DOWN, round=ROUND, jaw=JAW, mouth=MV_, moutht=MF, mouthuv=MUV, mouthjaw=MJ, mouthkind=kind, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER, throat=THROAT[0], throatt=THROAT[1], throatw=THROAT[2], throat0=THROAT[3])
