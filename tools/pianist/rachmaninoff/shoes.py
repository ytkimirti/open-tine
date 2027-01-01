"""Shoes and socks: MakeHuman's CC0 shoes03 put on his feet and rounded. -> shoes.npz"""
from common import *; import body as bd; import re; V = bd.V; name = bd.name; d = SYS + 'clothes/shoes03/shoes03'
P, S, on = [], {}, False
for l in open(d + '.mhclo'):
    p = l.split()
    if not p: continue
    if p[0].endswith('_scale'): S[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
    elif p[0] == 'verts': on = True
    elif p[0] == 'delete_verts': on = False
    elif on: P.append([float(x) for x in p] if len(p) > 1 else [int(p[0])] * 3 + [1, 0, 0, 0, 0, 0])
P = np.array(P); I = P[:, :3].astype(int); k = np.array([abs(V[S[a][0], i] - V[S[a][1], i]) / S[a][2] for i, a in enumerate('xyz')]); X = (V[I] * P[:, 3:6, None]).sum(1) + P[:, 6:9] * k * [-1, 1, -1]
_, vt, f, ft = obj(d + '.obj'); T, TU = fan(f), fan(ft)
import scipy.sparse.csgraph as cg; n = len(X); G = sp.coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (n, n)); nc, lab = cg.connected_components(G, directed=False)
foot = np.array([bd.A0[name.index('foot.' + ('R' if x > 0 else 'L'))] for x in X[:, 0]]); rel = X - foot
for c in range(nc): m = lab == c; print(c, m.sum(), rel[m].min(0).round(), rel[m].max(0).round())
sock = np.array([rel[lab == c][:, 1].max() > 60 for c in range(nc)])[lab]; X, T, TU, UV, _, (so,) = split(X, T, TU, vt, np.ones(len(T), bool), np.ones(len(T), bool), [sock[:, None].astype(float)]); so = so[:, 0] > .5
foot = np.array([bd.A0[name.index('foot.' + ('R' if x > 0 else 'L'))] for x in X[:, 0]]); rel = X - foot; W = np.zeros((len(X), len(name))); up = soft(5, 70, rel[:, 1]) * so
for s, m in (('R', X[:, 0] > 0), ('L', X[:, 0] <= 0)): W[m, name.index('foot.' + s)] = 1 - up[m]; W[m, name.index('lowerleg01.' + s)] = up[m]
# inside the trousers the sock is drawn in, so that it never comes through them
for s in (1, -1): m = so & (np.sign(X[:, 0]) == s) & (rel[:, 1] > 12); ax_ = X[m]; mid = np.array([ax_[:, 0].mean(), 0, ax_[ax_[:, 1] > np.median(ax_[:, 1])][:, 2].mean()]); g_ = (1 - .42 * soft(18, 75, rel[m, 1]))[:, None]; X[m] = np.where([True, False, True], mid + (X[m] - mid) * g_, X[m])
c = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); T = T[:, ::-1] if (c * (X[T].mean(1) - foot[T[:, 0]] - [0, -20, -60])).sum() < 0 else T
R1, P1 = bd.pose(1.); P1 = P1 - np.einsum('bij,bj->bi', R1, bd.A0); Vp = np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, X) + P1)
np.savez_compressed(WORK + 'shoes.npz', v=Vp, t=T, w=W, sock=so, uv=np.stack([np.arctan2(rel[:, 0], rel[:, 2]) * 45, rel[:, 1]], 1), rel=rel); print(len(X), len(T), 'sole', rel[~so][:, 1].min())
