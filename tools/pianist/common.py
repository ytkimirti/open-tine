"""What all steps share: where things are kept, and a few tools for meshes. His frame: millimetres, x to his right, y up, z towards his back; the keys end at z = 554 and lie at y = 50."""
import os, json, numpy as np
WORK = os.path.expanduser(os.environ.get('WORK', '~/storage/bill-evans-evans-a/work')) + '/'
MH = os.path.expanduser(os.environ.get('MAKEHUMAN', '~/storage/evans/mhsrc/makehuman/data')) + '/'
SYS = os.path.expanduser(os.environ.get('MAKEHUMAN_ASSETS', '~/storage/evans/mh/sys')) + '/'
ICT = os.path.expanduser(os.environ.get('ICT', '~/storage/bill-evans-evans-a/ict/FaceXModel')) + '/'
unit = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def rot(axis, deg):
    a = np.radians(deg); x, y, z = unit(np.array(axis, float)); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def between(a, b):
    """the shortest turn from a to b"""
    a, b = unit(np.array(a, float)), unit(np.array(b, float)); v = np.cross(a, b); c = a @ b
    if c < -0.9999: return rot(np.cross(a, [1, 0.1, 0]), 180)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def slerp(R, t):
    """part of a turn"""
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6: return np.eye(3)
    return rot([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]], np.degrees(a) * t)
def normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return unit(N)
def fan(faces): return np.array([(f[0], f[i], f[i + 1]) for f in faces for i in range(1, len(f) - 1)], np.int32)
def obj(path, group=None):
    v, vt, f, ft, g = [], [], [], [], None
    for l in open(path):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else None
        elif p[0] == 'f' and (group is None or g == group): t = [x.split('/') for x in p[1:]]; f.append([int(x[0]) - 1 for x in t]); ft.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in t])
    return np.array(v), np.array(vt), f, ft
def soft(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
import numba as _nb, scipy.sparse as sp
def around(T, n): e = np.unique(np.sort(np.r_[T[:, :2], T[:, 1:], T[:, [0, 2]]], 1), axis=0); W = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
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
@_nb.njit(cache=True)
def raster(P, T, H, W):
    """nearest triangle in every pixel and where in it: P = x, y in pixels and depth"""
    z = np.full((H, W), 1e18); t = np.full((H, W), -1, np.int32); b = np.zeros((H, W, 3), np.float32)
    for k in range(len(T)):
        a, c, d = P[T[k, 0]], P[T[k, 1]], P[T[k, 2]]; den = (c[1] - d[1]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[1] - d[1])
        if abs(den) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(a[1], c[1], d[1])))), min(H - 1, int(np.ceil(max(a[1], c[1], d[1])))) + 1):
            for x in range(max(0, int(np.floor(min(a[0], c[0], d[0])))), min(W - 1, int(np.ceil(max(a[0], c[0], d[0])))) + 1):
                u = ((c[1] - d[1]) * (x - d[0]) + (d[0] - c[0]) * (y - d[1])) / den; v = ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (y - d[1])) / den; w = 1 - u - v
                if u < -1e-4 or v < -1e-4 or w < -1e-4: continue
                q = u * a[2] + v * c[2] + w * d[2]
                if q < z[y, x]: z[y, x] = q; t[y, x] = k; b[y, x, 0] = u; b[y, x, 1] = v; b[y, x, 2] = w
    return z, t, b
