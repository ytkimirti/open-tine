"""His neck and throat: one skin from behind his ears and under his jaw down into the open shirt, as thick as a strong young man's, with the muscles from ear to collarbone, the throat and the hollow between the collarbones. The head (head.py) takes its lower end from here, so that head and throat are the same surface where they meet. Standing, millimetres, x to his right, y up, z towards his back."""
from common import *
TOMM = np.array([-10., 10, -10]); UP = np.array([0, 1644., -48.]); PIVOT = np.array([0, -3.2, -.6])
def sizes(y): return np.stack([1.125 - .075 * soft(2.5, 7.5, y) - .065 * soft(-5, -11, y), np.full(np.shape(y), 1.125), 1.125 - .06 * soft(-5, -11, y)], -1)
def grown(v):
    """the face kit's people are smaller than people are: a real head, but with the skull as narrow as his"""
    v = np.asarray(v, float); return (v - PIVOT) * sizes(v[..., 1]) + PIVOT
stand = lambda v: grown(v) * TOMM + UP
def back(p):
    """from standing millimetres to the head kit's centimetres"""
    q = (np.asarray(p, float) - UP) / TOMM; y = (q[..., 1] - PIVOT[1]) / 1.125 + PIVOT[1]; return (q - PIVOT) / sizes(y) + PIVOT
DEG = np.pi / 180; GA, GY = np.arange(-180, 180, 4.) * DEG, np.arange(1330., 1668., 5.)
axis = lambda y: -15 - 30 * np.clip((np.asarray(y, float) - 1470) / 120, 0, 1)
polar = lambda p: (np.arctan2(p[..., 0], -(p[..., 2] - axis(p[..., 1]))), np.hypot(p[..., 0], p[..., 2] - axis(p[..., 1])))
def place(a, y, r): a, y, r = np.broadcast_arrays(a, y, r); return np.stack([np.sin(a) * r, y, axis(y) - np.cos(a) * r], -1)
def starts(a): return np.interp(np.abs(a) / DEG, [0, 25, 60, 90, 120, 180], [1560., 1564, 1583, 1605, 1626, 1652])  # under his jaw, below his ears, at his nape: from here down it is this neck
def wide(a): return np.interp(np.abs(a) / DEG, [0, 90, 125, 180], [24., 26, 42, 66])  # over how much of it the head turns into the neck
def line(P, pts, wide, grow=None):
    """a soft cord through points: 1 on it, 0 beside it"""
    o = np.zeros(P.shape[:-1]); pts = np.array(pts, float); n = len(pts) - 1
    for i in range(n):
        d = pts[i + 1] - pts[i]; t = np.clip(((P - pts[i]) @ d) / (d @ d), 0, 1); w = wide if grow is None else wide + (grow - wide) * (i + t) / n; o = np.maximum(o, np.exp(-(np.linalg.norm(P - pts[i] - d * t[..., None], axis=-1) / w) ** 2))
    return o
def deep(p):
    """how far down the seam between head and neck a point lies: 0 under his jaw, 1 where the head has become the neck"""
    a = polar(p)[0]; return (starts(a) - p[..., 1]) / wide(a)
class Neck:
    def __init__(s, b):
        from scipy.ndimage import gaussian_filter; from scipy.interpolate import RegularGridInterpolator; from scipy.spatial import cKDTree
        V = b['V0'].astype(float); F = b['F']; T = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; c = V[T].mean(1); arm = b['W'][:, [i for i, k in enumerate(b['name']) if 'arm' in k]].sum(1)
        T = T[(c[:, 1] > 1290) & (c[:, 1] < 1700) & (np.hypot(c[:, 0], c[:, 2] + 30) < 230) & (arm[T].max(1) < .6)]; a0, e1, e2 = V[T[:, 0]], V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; A, Y = np.meshgrid(GA, GY, indexing='ij'); R = np.full(A.shape, 190.)
        for i in range(len(GA)):
            for k in range(len(GY)):
                d = np.array([np.sin(GA[i]), 0, -np.cos(GA[i])]); o = np.array([0, GY[k], axis(GY[k])]); h = np.cross(d, e2); det = (e1 * h).sum(1); det = np.where(np.abs(det) < 1e-9, 1e-9, det); r = o - a0; u = (r * h).sum(1) / det; q = np.cross(r, e1); v = q @ d / det; f = (e2 * q).sum(1) / det; m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (f > 8)
                if m.any(): R[i, k] = f[m].max() if GY[k] < 1500 else f[m].min()
        smooth = lambda R, x: gaussian_filter(R, x, mode=('wrap', 'nearest')); R = smooth(np.minimum(R, 190), (1.6, 2.2)); side, fore, aft = np.abs(np.sin(A)) ** 1.5, np.clip(np.cos(A), 0, 1), np.clip(-np.cos(A), 0, 1)
        high = soft(1490, 1535, Y); R = R + high * (side * 3.5 + fore * 1.5 + aft * 1.0); R = np.where(Y > 1500, np.minimum(R, 70 + 90 * soft(1560, 1500, Y)), R)
        P = place(A, Y, R); D = np.zeros_like(R)
        for s_ in (1, -1):
            on = lambda a, y, d=0.: place(np.array(a * s_ * DEG), np.array(float(y)), np.interp(y, GY, R[int(np.argmin(np.abs(GA - a * s_ * DEG)))]) + d)
            D = np.maximum(D, 5.0 * line(P, [on(112, 1612), on(84, 1580), on(56, 1545), on(30, 1510), on(11, 1482)], 11, 6.5)); D = np.maximum(D, 3.0 * line(P, [on(13, 1470), on(34, 1472), on(56, 1478)], 7.5))  # ear to collarbone, and the collarbone
            D -= 4.2 * line(P, [on(104, 1596), on(80, 1578), on(56, 1562), on(28, 1551)], 9); D -= 4.0 * line(P, [on(66, 1496), on(54, 1492)], 13) + 2.0 * line(P, [on(30, 1550), on(18, 1510)], 8)
        D += 3.6 * np.exp(-(A / (9 * DEG)) ** 2 - ((Y - 1531) / 9) ** 2) + 1.6 * np.exp(-(A / (13 * DEG)) ** 2) * soft(1482, 1500, Y) * soft(1560, 1545, Y); D -= 3.4 * np.exp(-(A / (11 * DEG)) ** 2 - ((Y - 1477) / 13) ** 2); D -= 1.5 * np.exp(-(A / (5 * DEG)) ** 2) * soft(1465, 1440, Y)
        R = smooth(R + D, (.45, .5)); s.R = R; s.at = RegularGridInterpolator((np.r_[GA, np.pi], GY), np.r_[R, R[:1]], bounds_error=False, fill_value=None)
        # which bones it goes with: as the body does, evened out, and above his throat with the head
        d, i = cKDTree(V).query(place(A, Y, R), k=6); w = 1 / (d + 8) ** 2; w /= w.sum(-1, keepdims=True); W = (b['W'][i].astype(float) * w[..., None]).sum(2); W = np.stack([smooth(W[..., k], (1.5, 1.5)) for k in range(W.shape[-1])], -1); k = aft[..., None] ** .5; W = W * (1 - k) + k * np.stack([smooth(W[..., i], (2., 6.)) for i in range(W.shape[-1])], -1); s.W = W / W.sum(-1, keepdims=True); s.w_ = RegularGridInterpolator((np.r_[GA, np.pi], GY), np.r_[s.W, s.W[:1]], bounds_error=False, fill_value=None); s.head = list(b['name']).index('head')
    def weights(s, p):
        """of points round his neck; from under his jaw upwards they go with his head"""
        a, r = polar(p); W = np.clip(s.w_(np.stack([a, np.clip(p[..., 1], GY[0], GY[-1])], -1)), 0, 1); k = soft(-30 - 48 * soft(1.5, 2.5, np.abs(a)), 6, p[..., 1] - starts(a))[..., None]; k = np.maximum(k, soft(20, 60, r - s.at(np.stack([a, np.clip(p[..., 1], GY[0], GY[-1])], -1)))[..., None] * (p[..., 1] > 1545)[..., None]); W = W * (1 - k); W[..., s.head] += k[..., 0]; return W / W.sum(-1, keepdims=True)
    def shape(s, p):
        """the lower end of a head laid on this neck"""
        a, r = polar(p); g = s.at(np.stack([a, np.clip(p[:, 1], GY[0], GY[-1])], -1)); k = soft(0, 1, (starts(a) - p[:, 1]) / wide(a)); return place(a, p[:, 1], r + (g - r) * k)
    def settle(s, p):
        """and exactly on it where the two meet, a hair inside below that"""
        a, r = polar(p); g = s.at(np.stack([a, np.clip(p[:, 1], GY[0], GY[-1])], -1)); q = deep(p); return place(a, p[:, 1], r + (g - r) * soft(.45, .9, q) - 2.4 * soft(0, 9, starts(a) - wide(a) + 1 - p[:, 1]))
    def throat(s):
        """from where the head ends down into the shirt: points, triangles and bones"""
        from scipy.interpolate import RectBivariateSpline; a3 = np.r_[GA - 2 * np.pi, GA, GA + 2 * np.pi]; A, Y = np.meshgrid(np.linspace(-np.pi, np.pi, 145), np.arange(GY[0], GY[-1], 2.8), indexing='ij'); R = RectBivariateSpline(a3, GY, np.r_[s.R, s.R, s.R])(A[:, 0], Y[0]); n, m = A.shape  # finer than it was worked out, or its corners throw shadows
        top = starts(A) - wide(A); P, P0 = place(A, Y, R - 2.2 * soft(-2, 9, Y - top)), place(A, Y, R); i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel(); T = np.r_[np.c_[i, i + m, i + 1], np.c_[i + 1, i + m, i + m + 1]]; P, P0, y, t, a = P.reshape(-1, 3), P0.reshape(-1, 3), Y.ravel(), top.ravel(), np.abs(A).ravel(); T = T[(y[T].min(1) < t[T].min(1) + 7) & (R.ravel()[T].max(1) < 128) & ((a[T].min(1) < 1.9) | (y[T].min(1) > 1452))]; N = normals(P, T); out = P - np.c_[0 * y, y, axis(y)]; c = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if (c * out[T[:, 0]]).sum() > 0 else T[:, ::-1]; u, j = np.unique(T, return_inverse=True); return P[u], j.reshape(-1, 3), s.weights(P0[u]), P0[u]
