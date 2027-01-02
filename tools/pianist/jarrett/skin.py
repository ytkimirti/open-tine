"""Paints his skin: colour, the relief of lines and pores, and how much it shines. Everything is computed from places on the face; no photograph is in it. After Bill's, with a smooth forehead, a moustache and no beard, two moles, and warmer. -> face.png, face_n.png, face_r.png"""
from common import *; import sys, json, cv2; from scipy import ndimage as nd
h = np.load(WORK + 'head.npz'); c_ = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); rng = np.random.default_rng(3)
H = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; W = H * 5 // 4; uv = h['uv'].copy(); tu, t, face = h['tu'], h['t'], h['face']; back = np.unique(tu[~face]); uv[back] = (uv[back] - [1, 0]) * [.2, .25] + [.8, 0]; fr = np.setdiff1d(np.arange(len(uv)), back); uv[fr] = uv[fr] * [.8, 1]
P = np.c_[uv[:, 0] * W - .5, (1 - uv[:, 1]) * H - .5, np.zeros(len(uv))]; _, tri, bc = raster(P, tu.astype(np.int32), H, W); on = tri >= 0; f = t[tri[on]]; b = bc[on][..., None]
def spread(a):
    o = np.zeros((H, W) + a.shape[1:], np.float32); o[on] = (a[f] * (b if a.ndim > 1 else b[..., 0])).sum(1); return o
fill = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); M_ = spread(h['mean'])[tuple(fill)]; S = spread(h['v'])[tuple(fill)]; x, y, z = M_[..., 0], M_[..., 1], M_[..., 2]; ax = np.abs(x); front = soft(-1, 3, z)
at = lambda i: MV[c_[i]]
import numba as nb
@nb.njit(cache=True, parallel=True, fastmath=True)
def _value(Q, G):
    o = np.zeros(len(Q), np.float32)
    for i in nb.prange(len(Q)):
        a = np.floor(Q[i]); f = Q[i] - a; f = f * f * (3 - 2 * f); r = 0.
        for k in range(8): x, y, z = k & 1, k >> 1 & 1, k >> 2; r += G[int(a[0] + x) & 31, int(a[1] + y) & 31, int(a[2] + z) & 31] * (f[0] if x else 1 - f[0]) * (f[1] if y else 1 - f[1]) * (f[2] if z else 1 - f[2])
        o[i] = r
    return o
def noise(scale, seed, src=S):
    o = np.zeros((H, W), 'f4'); o[on] = _value((src[on] / scale).astype('f4'), np.random.default_rng(seed).random((32, 32, 32)).astype('f4')) * 2 - 1; return o
low = cv2.resize; surfz = lambda X, Y: h['mean'][np.argmin(np.where(h['mean'][:, 2] > 4, np.hypot(h['mean'][:, 0] - X, h['mean'][:, 1] - Y), 9e9)), 2]
def line(pts, n=60):
    """distance in cm to a line on the face through points (x, y), on both halves alike"""
    from scipy.interpolate import CubicSpline; p = np.array(pts, float); u = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = CubicSpline(u, p)(np.linspace(0, u[-1], n)); q = np.c_[q, [surfz(*a) for a in q]]; from scipy.spatial import cKDTree
    m = (np.abs(M_[..., 1] - p[:, 1].mean()) < np.ptp(p[:, 1]) + 2.2) & (z > 2) & on; d = np.full((H, W), 9., 'f4'); k = np.zeros((H, W), 'f4'); X = np.stack([ax[m], y[m], z[m]], 1); dd, i = cKDTree(q).query(X, distance_upper_bound=2.); d[m] = np.minimum(dd, 9); k[m] = np.where(i < n, i, 0) / (n - 1); return d, k
AGE = .92  # he is twenty-nine, and has frowned a good deal
n1, n2, n3, n4 = noise(1.6, 1), noise(.55, 2), noise(.21, 3), noise(.08, 4); relief = np.zeros((H, W), 'f4'); dirt = np.zeros((H, W), 'f4')
def fold(pts, deep, wide, ridge=0., rw=3., ends=.18):
    global relief, dirt; deep, ridge = deep * AGE, ridge * AGE; d, k = line(pts); d = d + .035 * n2 + .015 * n3; e = np.clip(k / ends, 0, 1) * np.clip((1 - k) / ends, 0, 1) if ends else 1; e = e * np.clip(.72 + .5 * n1 + .3 * n2, .15, 1.15); w = wide / 10; relief += e * (-deep * np.exp(-(d / w) ** 2) + ridge * np.exp(-((d - w * rw * .8) / (w * rw * .55)) ** 2)); dirt += e * deep * np.exp(-(d / (w * 1.3)) ** 2)
# lines of the forehead, deeper towards the middle; between the brows; round the eyes
# (short, shallow, each with its own wave and broken in places: seen only when the lamp is low)
for y0, amp, dp, xa, xe in ((6.7, .10, .13, .3, 3.3), (7.35, .06, .09, 1.2, 4.3), (7.95, .12, .15, .0, 3.8), (8.75, .10, .09, .5, 3.4)): X = np.linspace(xa, xe, 9); fold(np.c_[X, y0 + amp * np.sin(X * 1.35 + y0 * 3) - .05 * np.maximum(0, X - 2.6) ** 2], dp, 1.3, dp * .3, 3.6, .22)
fold([(.72, 4.25), (.62, 4.9), (.72, 5.5), (.95, 6.0)], .12, 1.3, .05); fold([(0, 3.72), (.45, 3.78), (.8, 3.95)], .12, .9, .05, 3, 0)
for e, dp in (((6.2, 4.15), .2), ((6.4, 3.3), .22), ((6.1, 2.45), .18)): fold([(4.95, 3.2 + (e[1] - 3.3) * .25), (5.5, 3.25 + (e[1] - 3.3) * .55), e], dp, .75, .05)
fold([(1.55, 2.9), (2.2, 2.25), (3.1, 2.0), (4.1, 2.25), (4.7, 2.75)], .34, 1.2, .22, 3); fold([(1.7, 2.35), (2.4, 1.7), (3.2, 1.35), (4.0, 1.35)], .22, 1.6, .1, 3)
# the crease his upper lid folds along, seen when it is shut
fold([(1.95, 3.8), (2.5, 4.22), (3.1, 4.36), (3.8, 4.2), (4.45, 3.7)], .26, .8, .06, 3)
# from the nose to the corners of the mouth, and down from there; under the lip
fold([(1.75, .35), (2.15, -.35), (2.65, -1.4), (3.15, -2.5), (3.4, -3.5)], .95, 1.9, .55, 3.4); fold([(2.85, -3.75), (3.05, -4.4), (3.0, -5.2)], .16, 2.2, .08, 3); fold([(0, -5.35), (.8, -5.4), (1.6, -5.7)], .4, 2.2, .1, 3, 0); fold([(4.1, -1.4), (4.5, -2.6), (4.5, -4.0)], .4, 2.6, .1, 3)
# where the wing of the nose meets the cheek
fold([(1.3, .75), (1.75, .5), (1.95, -.1), (1.85, -.7)], .5, 1.0, .1, 2.5)
# lips
lip = np.array([at(i)[:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]); lip = (lip + np.roll(lip[::-1], 11, 0) * [-1, 1]) / 2 if False else lip
def poly(pts, soft_, cond=True):
    s = 40; im = np.zeros((900, 900), np.uint8); q = ((np.array(pts) + [11, 11]) * s).astype(np.int32); cv2.fillPoly(im, [q], 1); d = (nd.distance_transform_edt(im) - nd.distance_transform_edt(1 - im)) / s; return nd.map_coordinates(d, [np.clip((y + 11) * s, 0, 899), np.clip((x + 11) * s, 0, 899)], order=1) if cond is True else None
dl = poly(lip, 0) + .03 * n3; lips = soft(-.07, .10, dl) * (z > 8); relief += lips * .035 * np.sin(ax * 27 + 5 * n2 + 5 * n1) * np.clip(.4 + .9 * n3, 0, 1); relief += .16 * np.exp(-((dl) / .09) ** 2) * (z > 8)
# pores and grain
@nb.njit(cache=True, parallel=True, fastmath=True)
def _cells(Q, J):
    o = np.zeros(len(Q), np.float32); n0, n1_, n2_ = J.shape[:3]
    for i in nb.prange(len(Q)):
        x0, y0, z0 = np.floor(Q[i, 0]), np.floor(Q[i, 1]), np.floor(Q[i, 2]); fx, fy, fz = Q[i, 0] - x0, Q[i, 1] - y0, Q[i, 2] - z0; best = 9.
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    j = J[int(x0 + a) % n0, int(y0 + b) % n1_, int(z0 + c) % n2_]; d = (j[0] + a - fx) ** 2 + (j[1] + b - fy) ** 2 + (j[2] + c - fz) ** 2
                    if d < best: best = d
        o[i] = np.sqrt(best)
    return o
def cells(size, seed): o = np.full((H, W), 9., 'f4'); o[on] = _cells((S[on] / size).astype('f4'), np.random.default_rng(seed).random((61, 67, 71, 3)).astype('f4')); return o  # distance to the nearest of many scattered points
pore = cells(.085, 5); fine = cells(.045, 6); nose = np.exp(-((ax / 1.9) ** 2 + ((y - .6) / 2.4) ** 2)) * soft(9, 11, z); cheek = np.exp(-(((ax - 3.6) / 2.) ** 2 + ((y + .2) / 2.4) ** 2)); skin_ = 1 - lips
relief += skin_ * (-(.052 + .07 * nose + .05 * cheek + .035 * soft(5, 7, y) * front) * np.exp(-(pore / .30) ** 2) - .022 * np.exp(-(fine / .4) ** 2) + .035 * n4 + .05 * n3 * .6)
# beard: shaved, but it shows
dy = -y; jaw = soft(-1.2, -2.4, y + .35 * np.clip(ax - 3.0, 0, 4) * -1 * .55) ; upper = np.exp(-((y + 1.95) / .75) ** 2) * soft(3.1, 2.2, ax) * soft(9, 10.5, z); chin = soft(-3.6, -4.8, y) * soft(6.8, 5.2, ax); side = soft(3.0, 4.2, ax) * soft(-.6, -2.2, y - .28 * (ax - 5)) ; beard = np.clip(np.maximum(np.maximum(upper, chin), side), 0, 1) * soft(-12.2, -9.4, y) * soft(1.0, 3.2, z + .25 * np.minimum(y + 6, 0) * 0) * (1 - lips); beard = cv2.GaussianBlur(beard, (0, 0), H / 146) * (1 - lips); burnline = soft(5.0, 5.8, ax) * soft(5.3, 4.2, z) * soft(1.7, 2.5, z) * soft(-1., .9, y) * soft(5.4, 4.6, y); beard *= .85
mline = np.interp(ax, [0, .34, .8, 1.35, 1.95, 2.5, 2.95, 3.2], [-2.02, -1.98, -1.90, -1.98, -2.24, -2.62, -3.02, -3.36]) - .02; mwide = np.interp(ax, [.12, .34, .8, 1.35, 1.95, 2.5, 2.95, 3.2, 3.4], [.34, .44, .56, .62, .62, .56, .46, .28, .03]); must = soft(1.30, .40, np.abs(y - mline + .06 * n3) / mwide) * (z > 8) * soft(3.40, 2.55, ax) * (1 - .8 * lips)
hairs = cells(.062, 9); dots = np.exp(-(hairs / .30) ** 2); relief += beard * dots * .035
# brows: the shade under the hairs
upb = [at(i)[:2] for i in (70, 63, 105, 66, 107)]; lob = [at(i)[:2] for i in (55, 65, 52, 53, 46)]; sink = lambda q: [(a, c - .36 - .16 * np.sin(np.pi * np.clip((abs(a) - 1) / 4.2, 0, 1)) + .06 * np.clip((abs(a) - 3) / 2, 0, 1)) for a, c in q]; upb, lob = sink(upb), sink(lob); dbR = poly(upb + lob, 0); dbL = nd.map_coordinates(dbR, [np.arange(H)[:, None] * np.ones(W), np.arange(W)[None] * np.ones((H, 1))], order=0) if False else poly([(-a, b_) for a, b_ in upb + lob], 0); brow = cv2.GaussianBlur((soft(-.16, .42, np.maximum(dbR, dbL) + .12 * n3 + .08 * n2) * (z > 6)).astype('f4'), (0, 0), H / 130)
# colour, linear
base = np.array([.630, .392, .264]); col = np.ones((H, W, 3), 'f4') * base  # tanned and a little olive, as on the colour pictures of 1975, and the same as his hands in every light. What was measured against a white wall there (.68 .485 .395) was chalk beside his own shirt and hands here
def tint(m, c): global col; col *= 1 + m[..., None] * (np.array(c, 'f4') - 1)
eyez = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 3.2) / 1.2) ** 2)) * soft(5, 7, z); ear = soft(7.2, 7.8, ax) * soft(5.2, 4.6, y) * soft(-3.4, -2.6, y)
tint(np.clip(.75 * nose * soft(2.2, -.4, y), 0, 1), (1.04, .80, .76)); tint(cheek * .6, (1.05, .84, .79)); tint(ear, (1.03, .82, .77)); tint(soft(5, 9, y) * front, (1.03, .98, .93)); tint(eyez * .8, (.84, .76, .73)); tint(np.exp(-(((ax - 2.9) / 1.6) ** 2 + ((y - 1.9) / .55) ** 2)) * front, (.95, .91, .89)); tint(soft(-8, -11, y), (.97, .94, .93)); tint(np.exp(-((ax / 1.2) ** 2 + ((y + 6.6) / 1.1) ** 2)) * front, (1.02, .90, .88))
tint(lips, (.84, .58, .56)); part_, _ = line([(abs(at(i)[0]) if i != 13 else 0., at(i)[1]) for i in (13, 312, 311, 310, 415, 308)]); tint(np.exp(-(part_ / .13) ** 2) * .6, (.52, .36, .33)); tint(lips * soft(.0, .5, dl) * .5, (.92, .84, .85)); tint(np.clip(dirt, 0, 1) * .75, (.74, .60, .56)); tint(np.clip(n1 * .7 + n2 * .7, 0, 1), (1.03, .88, .85)); tint(np.clip(-n1 * .7 - n2 * .7, 0, 1), (.94, .93, .90)); tint(np.clip(n3, 0, 1) * .6, (1.03, .93, .91)); tint(np.clip(-n3, 0, 1) * .5, (.95, .94, .92)); tint(np.exp(-(pore / .33) ** 2) * (.25 + .6 * nose) * skin_, (.86, .78, .75))
# the jawbone throws its shade: darker under its edge and behind its corner, a little lighter on it, and the cheek hollow above
from scipy.spatial import cKDTree; JP, JO, JN = h['jaw']; q_ = S.astype('f8'); q_[..., 0] = np.abs(q_[..., 0]); m_ = on & (q_[..., 1] < .5) & (q_[..., 2] > -4); dj, ij = cKDTree(JP).query(q_[m_]); uj = ((q_[m_] - JP[ij]) * JN[ij]).sum(1); ny = spread(normals(h['v'], t))[..., 1][m_]; ey, ez = q_[m_][:, 1], q_[m_][:, 2]
under_, ridge_ = np.zeros((H, W), 'f4'), np.zeros((H, W), 'f4'); under_[m_] = np.maximum(soft(.10, .85, uj) * soft(7.5, 2.4, dj) * soft(-1.6, -4.2, ey) * soft(-2.2, 2.6, ez + .25 * np.minimum(ey + 5, 0)), soft(-.35, -.85, ny) * soft(-5.8, -7.0, ey)); ridge_[m_] = np.exp(-((uj + .35) / .55) ** 2) * soft(1.6, .5, dj) * soft(-2.4, -3.8, ey)
under_, ridge_ = [cv2.GaussianBlur(m, (0, 0), H / 700) / np.maximum(cv2.GaussianBlur(on.astype('f4'), (0, 0), H / 700), .02) for m in (under_, ridge_)]; tint(under_ * .42, (.62, .55, .50)); tint(ridge_ * .8, (1.10, 1.09, 1.07)); tint(np.exp(-(((ax - 4.9 + .25 * (y + 1.6)) / 1.25) ** 2 + ((y + 1.7) / 2.2) ** 2)) * soft(3, 6, z) * .12, (.80, .74, .72))
tint(beard, (.93, .88, .86)); tint(beard * dots, (.50, .47, .46)); tint(brow * .62, (.44, .38, .35)); tint(must * .74, (.24, .19, .17)); 
for mx, my, mr in ((-2.78, 5.92, .12), (-3.72, -.31, .085)): md = np.hypot(x - mx, y - my) / mr * (1 + .12 * n3); tint(soft(1.25, .7, md) * (z > 6) * .9, (.26, .17, .15)); relief += .22 * soft(1.3, .2, md) * (z > 6)
# inside of his nostrils it is dark, whatever lamp is near
nv, nm_, nn_ = h['v'], h['mean'], normals(h['v'], t); box = (np.abs(nm_[:, 0]) < 1.9) & (nm_[:, 1] > -1.6) & (nm_[:, 1] < .9) & (nm_[:, 2] > 9.2) & (nm_[:, 2] < 12.6); bt = t[(np.abs(nv[t].mean(1) - nv[box].mean(0)) < 2.2).all(1)]; dirs = unit(np.random.default_rng(5).normal(size=(64, 3)))
@nb.njit(parallel=True, fastmath=True)
def shut_(P, N, A, B, C, D):
    o = np.zeros(len(P))
    for i in nb.prange(len(P)):
        n = 0; k = 0
        for d in D:
            c = d[0] * N[i, 0] + d[1] * N[i, 1] + d[2] * N[i, 2]; e = d if c > 0 else -d
            if abs(c) < .1: continue
            n += 1
            for j in range(len(A)):
                a, b = B[j] - A[j], C[j] - A[j]; p = np.array([e[1] * b[2] - e[2] * b[1], e[2] * b[0] - e[0] * b[2], e[0] * b[1] - e[1] * b[0]]); q = a[0] * p[0] + a[1] * p[1] + a[2] * p[2]
                if abs(q) < 1e-9: continue
                s = P[i] + N[i] * .01 - A[j]; u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / q
                if u < 0 or u > 1: continue
                r = np.array([s[1] * a[2] - s[2] * a[1], s[2] * a[0] - s[0] * a[2], s[0] * a[1] - s[1] * a[0]]); w = (e[0] * r[0] + e[1] * r[1] + e[2] * r[2]) / q
                if w < 0 or u + w > 1: continue
                if (b[0] * r[0] + b[1] * r[1] + b[2] * r[2]) / q > .01: k += 1; break
        o[i] = k / max(n, 1)
    return o
hole = np.zeros((len(nv), 1), 'f4'); hole[box, 0] = soft(.55, .88, shut_(nv[box], nn_[box], nv[bt[:, 0]], nv[bt[:, 1]], nv[bt[:, 2]], dirs)); print('nostrils', int((hole > .5).sum())); hole = spread(hole)[..., 0]; tint(hole, (.10, .065, .055))
spots = cells(.95, 21); tint((spots < .055 + .02 * n2) * .5 * skin_, (.72, .6, .52)); tint((cells(.42, 22) < .07 + .03 * n2) * .42 * skin_ * np.clip(cheek + nose + soft(5, 7, y) * .6, 0, 1), (.74, .62, .52))
# the lashes' own line along the upper lid
lid_ = lambda q: [tuple((np.abs(at(a)[:2] if False else at(a)[:2]) * [1, 1])) for a in q]; du_, _ = line(lid_((362, 398, 384, 385, 386, 387, 388, 466, 263))); dl_, _ = line(lid_((382, 381, 380, 374, 373, 390, 249))); tint(soft(.80, .10, du_) * soft(3.25, 3.55, y) * .75, (.72, .60, .55)); dr_, _ = line(lid_((384, 385, 386, 387, 388, 466))); tint(np.exp(-(dr_ / .10) ** 2) * .85, (.20, .14, .115)); tint(np.exp(-(dl_ / .10) ** 2) * .55, (.80, .50, .44))
hold = spread(np.load(WORK + 'hair.npz')['hold'].astype('f4')[:, None])[..., 0][tuple(fill)]; roots = cells(.10, 31); scalp = soft(-.25, 1.25, hold + .16 * n2 + .10 * n3) * (ear < .3); tint(soft(-1.25, .05, hold + .30 * n2 + .22 * n3 + .12 * n1) ** 1.9 * .93, (.085, .088, .10)); tint(scalp * soft(5.0, 6.0, ax) * soft(3.2, 2.0, y) * soft(1, 2.5, z) * .8, (.35, .33, .33)); tint(soft(-.45, .3, hold + .1 * n2) * np.exp(-(roots / .28) ** 2) * (ear < .3), (.42, .38, .36))
shine = .45 + .4 * hole + .05 * n2 + .06 * beard - .10 * nose - .07 * np.exp(-((ax / 3.6) ** 2 + ((y - 7.6) / 1.8) ** 2)) * front - .12 * lips + .06 * cheek + .05 * eyez + .05 * soft(-8, -10, y); warm = np.clip(.55 * ear + .35 * nose + .25 * lips + .05 * eyez, 0, 1)
# relief to normals
du = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 1, 0, ksize=3) / 8, axis=2) * 10 + 1e-3; dv = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 0, 1, ksize=3) / 8, axis=2) * 10 + 1e-3; du, dv = np.maximum(cv2.GaussianBlur(du, (0, 0), 3), .02), np.maximum(cv2.GaussianBlur(dv, (0, 0), 3), .02); relief[~on] = 0
gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=3) / 8 / du; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=3) / 8 / dv; e = nd.binary_erosion(on, iterations=2); gx, gy = np.where(e, np.clip(gx, -1.2, 1.2), 0), np.where(e, np.clip(gy, -1.2, 1.2), 0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
# the chest in the open shirt: a field of its own to the right of the face, warmer and plainer (person.py lays it on)
cy, cx = np.mgrid[int(.02 * H):int(.72 * H), int(.805 * W):int(.995 * W)]; q = np.stack([(cx - .815 * W) / (.17 * W) * 26, (cy - .04 * H) / (.66 * H) * 27, np.zeros(cx.shape)], -1); v_ = lambda s, k: (_value((q.reshape(-1, 3) / s + 50).astype('f4'), np.random.default_rng(k).random((32, 32, 32)).astype('f4')) * 2 - 1).reshape(cx.shape); m1, m2, m3, m4 = v_(1.6, 41), v_(.55, 42), v_(.21, 43), v_(.07, 44)
c = np.ones(cx.shape + (3,), 'f4') * base * [.97, .94, .93]; red = np.exp(-(((q[..., 0] - 13) / 4.5) ** 2 + ((q[..., 1] - 9) / 7) ** 2)); c *= 1 + (red * .7)[..., None] * (np.array([1.03, .88, .86]) - 1); c *= 1 + np.clip(.5 * m1 + .5 * m2, -1, 1)[..., None] * (np.array([1.03, .95, .945]) - 1); c *= 1 + np.clip(m3, -1, 1)[..., None] * .5 * (np.array([1.03, .97, .96]) - 1); col[cy, cx] = c; h_ = .02 * m4 + .012 * m3; g0, g1 = np.gradient(h_); N[cy, cx] = unit(np.stack([-g1 * 9, g0 * 9, np.ones_like(h_)], -1)); shine[cy, cx] = .56 + .05 * m2; warm[cy, cx] = 0; beard[cy, cx] = 0
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); out = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
col = np.clip(col, .004, .95); cv2.imwrite(WORK + 'face.png', out(srgb(col))[..., ::-1]); cv2.imwrite(WORK + 'face_n.png', out(N * .5 + .5)[..., ::-1]); cv2.imwrite(WORK + 'face_r.png', cv2.resize(np.stack([warm, shine, beard], -1).astype('f4'), (W // 4, H // 4), interpolation=cv2.INTER_AREA)[..., ::-1] * 255); np.savez_compressed(WORK + 'skin.npz', uv=uv)
