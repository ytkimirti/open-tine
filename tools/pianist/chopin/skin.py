"""Paints his skin, as ../skin.py, for a pale and ill man of 38: colour, the relief of lines and pores, and how much it shines. Everything is computed from places on the face; no photograph is in it. -> work/face.png, face_n.png, face_r.png"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *; import json, cv2; from scipy import ndimage as nd
h = np.load(WORK + 'head.npz'); p_ = np.load(WORK + 'person.npz'); c_ = json.load(open(HERE + '../fit/corr.json'))['idx']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); rng = np.random.default_rng(3)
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
AGE = .58  # he is 38, and thin
n1, n2, n3, n4 = noise(1.6, 1), noise(.55, 2), noise(.21, 3), noise(.08, 4); relief = np.zeros((H, W), 'f4'); dirt = np.zeros((H, W), 'f4')
def fold(pts, deep, wide, ridge=0., rw=3., ends=.18):
    global relief, dirt; deep, ridge = deep * AGE, ridge * AGE; d, k = line(pts); d = d + .035 * n2 + .015 * n3; e = np.clip(k / ends, 0, 1) * np.clip((1 - k) / ends, 0, 1) if ends else 1; e = e * np.clip(.72 + .5 * n1 + .3 * n2, .15, 1.15); w = wide / 10; relief += e * (-deep * np.exp(-(d / w) ** 2) + ridge * np.exp(-((d - w * rw * .8) / (w * rw * .55)) ** 2)); dirt += e * deep * np.exp(-(d / (w * 1.3)) ** 2)
# lines of the forehead, deeper towards the middle; between the brows; round the eyes
for y0, amp, dp, xe in ((7.1, .22, .10, 4.2), (8.2, .26, .09, 4.2)): X = np.linspace(0, xe, 9); fold(np.c_[X, y0 + amp * np.sin(np.clip(X / 3.4, 0, 1.45) * np.pi / 1.45 * .9) - .10 * np.maximum(0, X - 3) ** 2], dp, 1.5, dp * .4, 3.6, 0)
fold([(.70, 4.25), (.60, 4.9), (.70, 5.5), (.90, 5.9)], .14, 1.5, .04); fold([(0, 3.72), (.45, 3.78), (.8, 3.95)], .22, .9, .05, 3, 0)
for e, dp in (((6.2, 4.15), .2), ((6.4, 3.3), .22), ((6.1, 2.45), .18)): fold([(4.95, 3.2 + (e[1] - 3.3) * .25), (5.5, 3.25 + (e[1] - 3.3) * .55), e], dp, .75, .05)
fold([(1.55, 2.9), (2.2, 2.25), (3.1, 2.0), (4.1, 2.25), (4.7, 2.75)], .20, 1.2, .08, 3); fold([(1.7, 2.35), (2.4, 1.7), (3.2, 1.35), (4.0, 1.35)], .12, 1.6, .04, 3)
# from the nose to the corners of the mouth, and down from there; under the lip
fold([(1.75, .35), (2.15, -.35), (2.65, -1.4), (3.15, -2.5), (3.4, -3.5)], 1.05, 3.0, .6, 3.0); fold([(2.85, -3.75), (3.05, -4.4), (3.0, -5.2)], .5, 2.6, .2, 3); fold([(0, -5.35), (.8, -5.4), (1.6, -5.7)], .4, 2.2, .1, 3, 0); fold([(4.1, -1.4), (4.5, -2.6), (4.5, -4.0)], .2, 3.4, .05, 3)
# where the wing of the nose meets the cheek
fold([(1.3, .75), (1.75, .5), (1.95, -.1), (1.85, -.7)], .5, 1.0, .1, 2.5)
# lips
lip = np.array([at(i)[:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]); lip = (lip + np.roll(lip[::-1], 11, 0) * [-1, 1]) / 2 if False else lip
def poly(pts, soft_, cond=True):
    s = 40; im = np.zeros((900, 900), np.uint8); q = ((np.array(pts) + [11, 11]) * s).astype(np.int32); cv2.fillPoly(im, [q], 1); d = (nd.distance_transform_edt(im) - nd.distance_transform_edt(1 - im)) / s; return nd.map_coordinates(d, [np.clip((y + 11) * s, 0, 899), np.clip((x + 11) * s, 0, 899)], order=1) if cond is True else None
dl = poly(lip, 0) + .03 * n3; lips = soft(-.15, .15, dl + .03 * n4) * (z > 8); relief += lips * .035 * np.sin(ax * 27 + 5 * n2 + 5 * n1) * np.clip(.4 + .9 * n3, 0, 1); relief += .08 * np.exp(-((dl) / .12) ** 2) * (z > 8)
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
relief += skin_ * (-(.045 + .07 * nose + .05 * cheek) * np.exp(-(pore / .30) ** 2) - .022 * np.exp(-(fine / .4) ** 2) + .035 * n4 + .05 * n3 * .6)
# beard: shaved, but it shows
dy = -y; jaw = soft(-1.2, -2.4, y + .35 * np.clip(ax - 3.0, 0, 4) * -1 * .55) ; upper = np.exp(-((y + 1.95) / .75) ** 2) * soft(3.1, 2.2, ax) * soft(9, 10.5, z); chin = soft(-3.6, -4.8, y) * soft(6.8, 5.2, ax); side = soft(3.0, 4.2, ax) * soft(-.6, -2.2, y - .28 * (ax - 5)) ; beard = np.clip(np.maximum(np.maximum(upper, chin), side), 0, 1) * soft(-12.2, -9.4, y) * soft(1.0, 3.2, z + .25 * np.minimum(y + 6, 0) * 0) * (1 - lips); beard = cv2.GaussianBlur(beard, (0, 0), H / 146) * (1 - lips); burnline = soft(5.0, 5.8, ax) * soft(5.3, 4.2, z) * soft(1.7, 2.5, z) * soft(-1., .9, y) * soft(5.4, 4.6, y); beard = np.maximum(beard * .88, .4 * burnline)
hairs = cells(.062, 9); dots = np.exp(-(hairs / .30) ** 2); relief += beard * dots * .035
# brows: the shade under the hairs
low_ = lambda u: np.array([0, .12 - .12 * np.exp(-((u - .50) / .32) ** 2) + .20 * soft(.45, -.05, np.array([u]))[0] - .18 * soft(.60, 1., np.array([u]))[0]]); upb = [at(i)[:2] + low_(u) for i, u in zip((70, 63, 105, 66, 107), (1, .75, .5, .25, 0))]; lob = [at(i)[:2] + low_(u) for i, u in zip((55, 65, 52, 53, 46), (0, .25, .5, .75, 1))]; dbR = poly(upb + lob, 0); dbL = nd.map_coordinates(dbR, [np.arange(H)[:, None] * np.ones(W), np.arange(W)[None] * np.ones((H, 1))], order=0) if False else poly([(-a, b_) for a, b_ in upb + lob], 0); brow = soft(-.30, .36, np.maximum(dbR, dbL) + .10 * n3 + .05 * n4) * (z > 6)
# colour, linear
base = np.array([.715, .492, .362]); col = np.ones((H, W, 3), 'f4') * base
def tint(m, c): global col; col *= 1 + m[..., None] * (np.array(c, 'f4') - 1)
eyez = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 3.2) / 1.2) ** 2)) * soft(5, 7, z); ear = soft(7.2, 7.8, ax) * soft(5.2, 4.6, y) * soft(-3.4, -2.6, y)
tint(np.clip(.95 * nose * soft(2.6, -.2, y), 0, 1), (1.03, .72, .66)); tint(np.exp(-(((ax - 4.3) / 1.9) ** 2 + ((y - .5) / 1.7) ** 2)) * (.72 + .28 * n1 + .12 * n2) * front, (1.03, .86, .81)); tint(soft(.9, .1, np.abs(y + .9 - .2 * ax)) * soft(2.2, 1.5, ax) * front * .5, (.98, .80, .77)); tint(ear, (1.07, .68, .62)); tint(soft(5, 9, y) * front, (1.03, 1.02, .97)); tint(eyez, (.97, .88, .85)); tint(np.exp(-(((ax - 2.7) / 1.5) ** 2 + ((y - 2.75) / .30) ** 2)) * front * .25, (.96, .84, .81)); tint(np.exp(-(((ax - 1.55) / .5) ** 2 + ((y - 2.9) / .6) ** 2)) * front * .5, (.95, .82, .81)); tint(np.exp(-(((ax - 2.6) / 1.7) ** 2 + ((y - 4.0) / .55) ** 2)) * front * .8, (.90, .80, .77)); tint(np.exp(-(((ax - 2.7) / 1.6) ** 2 + ((y - 1.95 - .10 * (ax - 2.7) ** 2) / .62) ** 2)) * front * .8, (.88, .80, .83)); tint(soft(-8, -11, y), (.97, .94, .93)); tint(np.exp(-((ax / 1.2) ** 2 + ((y + 6.6) / 1.1) ** 2)) * front, (1.02, .90, .88))
inner = soft(.02, .12, dl) * soft(8.2, 7.9, z) * soft(5, 6, z); tint(inner, (.66, .46, .44)); tint(lips, (.86, .635, .59)); tint(lips * soft(-3.35, -3.0, y), (.90, .84, .84)); tint(lips * soft(.0, .5, dl) * .5, (.92, .84, .85)); tint(np.clip(dirt, 0, 1) * .75, (.74, .60, .56)); tint(np.clip(n1 * .6 + n2 * .6, -1, 1), (1.035, .935, .925)); tint(np.clip(n3, -1, 1) * .8, (1.035, .955, .945)); tint(np.clip(n4, -1, 1) * .6, (.97, .955, .95)); tint(np.exp(-(((ax - 2.3) / 1.5) ** 2 + ((y + .1) / 1.5) ** 2)) * soft(-.5, .9, n1 + n2 + .3) * front * .6, (1.03, .84, .80)); tint(np.exp(-(((ax - 5.7) / 1.1) ** 2 + ((y - 5.) / 2.) ** 2)) * .6, (.93, .95, .97)); tint(soft(.1, -.9, n2 + .6 * n1) * skin_ * .5, (.97, .97, .86)); tint(np.exp(-(pore / .33) ** 2) * (.25 + .6 * nose) * skin_, (.86, .78, .75))
# the jawbone throws its shade: darker under its edge and behind its corner, a little lighter on it, and the cheek hollow above
from scipy.spatial import cKDTree; JP, JO, JN = h['jaw']; q_ = S.astype('f8'); q_[..., 0] = np.abs(q_[..., 0]); m_ = on & (q_[..., 1] < .5) & (q_[..., 2] > -4); dj, ij = cKDTree(JP).query(q_[m_]); uj = ((q_[m_] - JP[ij]) * JN[ij]).sum(1); ny = spread(normals(h['v'], t))[..., 1][m_]; ey, ez = q_[m_][:, 1], q_[m_][:, 2]
under_, ridge_ = np.zeros((H, W), 'f4'), np.zeros((H, W), 'f4'); under_[m_] = np.maximum(soft(.10, .85, uj) * soft(7.5, 2.4, dj) * soft(-1.6, -4.2, ey) * soft(-2.2, 2.6, ez + .25 * np.minimum(ey + 5, 0)), soft(-.35, -.85, ny) * soft(-5.8, -7.0, ey)); ridge_[m_] = np.exp(-((uj + .35) / .55) ** 2) * soft(1.6, .5, dj) * soft(-2.4, -3.8, ey)
under_, ridge_ = [cv2.GaussianBlur(m, (0, 0), H / 700) / np.maximum(cv2.GaussianBlur(on.astype('f4'), (0, 0), H / 700), .02) for m in (under_, ridge_)]; tint(under_ * .7, (.60, .53, .50)); tint(ridge_ * .8, (1.10, 1.09, 1.07)); tint(np.exp(-(((ax - 4.9 + .25 * (y + 1.6)) / 1.25) ** 2 + ((y + 1.7) / 2.2) ** 2)) * soft(3, 6, z) * .15, (.84, .79, .76))
tint(beard * np.clip(.85 + .35 * n1 + .2 * n2, 0, 1.2), (.80, .80, .81)); tint(beard * dots, (.74, .71, .69)); tint(brow * .62, (.44, .36, .30)); spots = cells(.95, 21); tint((spots < .035 + .015 * n2) * .35 * skin_, (.78, .66, .58))
hold = spread(np.load(WORK + 'hair.npz')['hold'].astype('f4')[:, None])[..., 0][tuple(fill)]; roots = cells(.10, 31); line_ = soft(.85, .20, spread(np.load(WORK + 'hair.npz')['line'].astype('f4')[:, None])[..., 0][tuple(fill)]); scalp = soft(-.35, 2.0, hold + .22 * n2 + .16 * n3) * (ear < .3) * (1 - .25 * line_); tint(scalp * .7, (.58, .49, .43)); tint(soft(.9, 2.3, hold) * (ear < .3) * (1 - .55 * line_), (.36, .28, .23)); tint(line_ * soft(.2, 1., hold), (.50, .55, .60)); tint(scalp * soft(5.0, 6.0, ax) * soft(3.2, 2.0, y) * soft(1, 2.5, z) * .5, (.50, .44, .40)); tint(soft(-.45, .3, hold + .1 * n2) * np.exp(-(roots / .28) ** 2) * (ear < .3), (.42, .38, .36))
shine = .50 + .05 * n2 + .06 * beard - .10 * nose - .07 * np.exp(-((ax / 3.6) ** 2 + ((y - 7.6) / 1.8) ** 2)) * front - .12 * lips + .06 * cheek + .05 * eyez + .05 * soft(-8, -10, y); warm = np.clip(.55 * ear + .35 * nose + .25 * lips + .2 * eyez, 0, 1)
shine = shine + (.95 - shine) * soft(.3, 1.2, hold) * (ear < .3)  # the scalp is dull, or the parting would glint
# relief to normals
du = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 1, 0, ksize=3) / 8, axis=2) * 10 + 1e-3; dv = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 0, 1, ksize=3) / 8, axis=2) * 10 + 1e-3; du, dv = np.maximum(cv2.GaussianBlur(du, (0, 0), 3), .02), np.maximum(cv2.GaussianBlur(dv, (0, 0), 3), .02); relief[~on] = 0
gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=3) / 8 / du; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=3) / 8 / dv; e = nd.binary_erosion(on, iterations=2); gx, gy = np.where(e, np.clip(gx, -1.2, 1.2), 0), np.where(e, np.clip(gy, -1.2, 1.2), 0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); out = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
col = np.clip(col, .004, .95); cv2.imwrite(WORK + 'face.png', out(srgb(col))[..., ::-1]); cv2.imwrite(WORK + 'face_n.png', out(N * .5 + .5)[..., ::-1]); cv2.imwrite(WORK + 'face_r.png', cv2.resize(np.stack([warm, shine, beard], -1).astype('f4'), (W // 4, H // 4), interpolation=cv2.INTER_AREA)[..., ::-1] * 255); np.savez_compressed(WORK + 'skin.npz', uv=uv)
