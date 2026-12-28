"""His head: the shape found from the photographs (free.pkl) with the likeness modelled further by hand. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> head.npz"""
from common import *; import pickle, scipy.sparse as sp
from scipy.spatial import cKDTree
M = pickle.load(open(WORK + 'ict.pkl', 'rb')); D = pickle.load(open(WORK + 'free.pkl', 'rb')); n0 = 11248; EXN = M['ex']; E = M['E'][:, :n0].astype('f8'); BASE = D['V']; MEAN = M['v'][:n0].astype('f8')
ex = lambda **k: sum(w * (E[EXN.index(n + s)] if n + s in EXN else 0) for n, w in k.items() for s in (('_L', '_R') if n + '_L' in EXN else ('',)))
F = [(a, t, m == 'M_Face') for a, t, m in zip(M['f'], M['ft'], M['m']) if m in ('M_Face', 'M_BackHead') and max(a) < n0]
T = np.array([(a[0], a[i], a[i + 1]) for a, _, _ in F for i in range(1, len(a) - 1)]); TU = np.array([(a[0], a[i], a[i + 1]) for _, a, _ in F for i in range(1, len(a) - 1)]); FACE = np.array([m for a, _, m in F for i in range(1, len(a) - 1)])
_, MIR = cKDTree(MEAN).query(MEAN * [-1, 1, 1]); V = BASE.copy(); EYE = np.array([[3.03, 3.50, 7.84], [-3.03, 3.50, 7.84]]); EYER = 1.56
def around(T, n): e = np.unique(np.sort(np.r_[T[:, :2], T[:, 1:], T[:, [0, 2]]], 1), axis=0); W = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
def ball(at, r, p=2): return np.clip(1 - (((V - np.array(at, float)) / np.array(r, float)) ** 2).sum(1), 0, 1) ** p
def brush(at, r, move, p=2, one=False):
    """pushes the skin round a point, on both sides of the face alike: r = radius or (rx, ry, rz)"""
    global V; at = np.array(at, float); V = V + sum(ball(at * [s, 1, 1], r, p)[:, None] * np.array(move, float) * [s, 1, 1] for s in ((1, -1) if abs(at[0]) > .05 and not one else (1,)))
def iron(X, n, at, r, W, k=.8):
    m = ball(at, r, 1)[:, None] * k
    for _ in range(n): X = X + m * (W @ X - X)
    return X
def split(V, T, TU, UV, FACE, keep, more):
    """Loop's subdivision where `keep` says so, joined cleanly to the rest; `more` are further per-point values"""
    n = len(V); H = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1).reshape(-1, 2), 1); K, inv, cnt = np.unique(H[:, 0].astype('i8') * n + H[:, 1], return_inverse=True, return_counts=True); a, b = K // n, K % n; cut_ = np.zeros(len(K), bool); cut_[inv.reshape(-1, 3)[keep].ravel()] = True
    inner = np.ones(n, bool); inner[np.unique(T[~keep])] = False; edge = np.unique(np.r_[a[cnt == 1], b[cnt == 1]]); inner[edge] = False
    op = np.stack([T[:, 2], T[:, 0], T[:, 1]], 1).ravel(); O = np.zeros((len(K), 2), int); seen = np.zeros(len(K), int)
    order = np.argsort(inv.ravel(), kind='stable'); s = inv.ravel()[order]; first = np.r_[True, s[1:] != s[:-1]]; O[s[first], 0] = op[order[first]]; O[s[~first], 1] = op[order[~first]]
    new = -np.ones(len(K), int); new[cut_] = n + np.arange(cut_.sum()); c = np.where(cut_)[0]; smooth = (cnt[c] == 2) & inner[a[c]] | (cnt[c] == 2) & inner[b[c]]; i = np.arange(len(c)); w = np.where(smooth, 3 / 8, .5); o = np.where(smooth, 1 / 8, 0)
    S2 = sp.coo_matrix((np.r_[w, w, o, o], (np.r_[i, i, i, i], np.r_[a[c], b[c], O[c, 0], O[c, 1]])), (len(c), n)); L = around(T, n); be = np.where(inner, 3 / 8, 0); S1 = sp.diags(1 - be) + sp.diags(be) @ L; S = sp.vstack([S1, S2]).tocsr()
    I = inv.reshape(-1, 3); nT, nU, nF, uv = [], [], [], [UV]; uvn = len(UV); mid = {}
    def m(f, k):
        e = I[f, k]
        if new[e] < 0: return None
        x, y = TU[f, k], TU[f, (k + 1) % 3]; q = (min(x, y), max(x, y))
        if q not in mid: mid[q] = uvn + len(mid); uv.append(((UV[x] + UV[y]) / 2)[None])
        return new[e], mid[q]
    for f in range(len(T)):
        P = [(T[f, k], TU[f, k]) for k in range(3)]; Q = [m(f, k) for k in range(3)]; k = sum(q is not None for q in Q)
        if k == 0: out = [P]
        elif k == 3: out = [[P[0], Q[0], Q[2]], [Q[0], P[1], Q[1]], [Q[2], Q[1], P[2]], [Q[0], Q[1], Q[2]]]
        elif k == 1: j = [q is not None for q in Q].index(True); out = [[P[j], Q[j], P[(j + 2) % 3]], [Q[j], P[(j + 1) % 3], P[(j + 2) % 3]]]
        else: j = [q is None for q in Q].index(True); A, B, C = P[j], P[(j + 1) % 3], P[(j + 2) % 3]; q1, q2 = Q[(j + 1) % 3], Q[(j + 2) % 3]; out = [[A, B, q1], [A, q1, q2], [q2, q1, C]]
        for t in out: nT.append([p[0] for p in t]); nU.append([p[1] for p in t]); nF.append(FACE[f])
    return S @ V, np.array(nT), np.array(nU), np.concatenate(uv), np.array(nF), [S @ x for x in more]
exec(open(__file__.replace('head.py', 'sculpt.py')).read())
