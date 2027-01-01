"""Paints his skin: colour, the relief of lines and pores, and how much it shines. Everything is computed from places on the face; no photograph is in it. -> work/face.png, face_n.png, face_r.png"""
from common import *; import sys, json, cv2; from scipy import ndimage as nd
h = np.load(WORK + 'head.npz'); p_ = np.load(WORK + 'person.npz'); c_ = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../fit/corr.json'))['idx']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); rng = np.random.default_rng(3)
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
AGE = .74  # 48, and a full face
n1, n2, n3, n4 = noise(1.6, 1), noise(.55, 2), noise(.21, 3), noise(.08, 4); relief = np.zeros((H, W), 'f4'); dirt = np.zeros((H, W), 'f4')
def fold(pts, deep, wide, ridge=0., rw=3., ends=.18):
    global relief, dirt; deep, ridge = deep * AGE, ridge * AGE; d, k = line(pts); d = d + .035 * n2 + .015 * n3; e = np.clip(k / ends, 0, 1) * np.clip((1 - k) / ends, 0, 1) if ends else 1; e = e * np.clip(.72 + .5 * n1 + .3 * n2, .15, 1.15); w = wide / 10; relief += e * (-deep * np.exp(-(d / w) ** 2) + ridge * np.exp(-((d - w * rw * .8) / (w * rw * .55)) ** 2)); dirt += e * deep * np.exp(-(d / (w * 1.3)) ** 2)
# lines of the forehead, deeper towards the middle; between the brows; round the eyes
for y0, amp, dp, xe in ((6.5, .22, .10, 3.6), (7.4, .26, .15, 4.2), (8.3, .24, .10, 3.6)): X = np.linspace(0, xe, 9); fold(np.c_[X, y0 + amp * np.sin(np.clip(X / 3.4, 0, 1.45) * np.pi / 1.45 * .9) - .10 * np.maximum(0, X - 3) ** 2], dp, 1.5, dp * .4, 3.6, 0)
fold([(.55, 3.95), (.48, 4.6), (.52, 5.2), (.66, 5.8)], .52, 1.3, .22); fold([(0, 3.66), (.45, 3.72), (.8, 3.9)], .20, 1.0, .05, 3, 0)
for e, dp in (((6.2, 4.15), .2), ((6.4, 3.3), .22), ((6.1, 2.45), .18)): fold([(4.95, 3.2 + (e[1] - 3.3) * .25), (5.5, 3.25 + (e[1] - 3.3) * .55), e], dp, .75, .05)
fold([(1.55, 2.9), (2.2, 2.25), (3.1, 2.0), (4.1, 2.25), (4.7, 2.75)], .34, 1.2, .22, 3); fold([(1.7, 2.35), (2.4, 1.7), (3.2, 1.35), (4.0, 1.35)], .22, 1.6, .1, 3)
# from the nose to the corners of the mouth, and down from there; under the lip
fold([(1.75, .35), (2.15, -.35), (2.65, -1.4), (3.15, -2.5), (3.4, -3.5)], 1.15, 2.1, .65, 3.4); fold([(2.85, -3.75), (3.05, -4.4), (3.0, -5.2)], .42, 1.5, .18, 3); fold([(0, -5.35), (.8, -5.4), (1.6, -5.7)], .4, 2.2, .1, 3, 0); fold([(4.1, -1.4), (4.5, -2.6), (4.5, -4.0)], .4, 2.6, .1, 3)
# where the wing of the nose meets the cheek
fold([(1.3, .75), (1.75, .5), (1.95, -.1), (1.85, -.7)], .5, 1.0, .1, 2.5)
# lips
lip = np.array([at(i)[:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]); lip = (lip + np.roll(lip[::-1], 11, 0) * [-1, 1]) / 2 if False else lip
def poly(pts, soft_, cond=True):
    s = 40; im = np.zeros((900, 900), np.uint8); q = ((np.array(pts) + [11, 11]) * s).astype(np.int32); cv2.fillPoly(im, [q], 1); d = (nd.distance_transform_edt(im) - nd.distance_transform_edt(1 - im)) / s; return nd.map_coordinates(d, [np.clip((y + 11) * s, 0, 899), np.clip((x + 11) * s, 0, 899)], order=1) if cond is True else None
dl = poly(lip, 0) + .03 * n3; lips = soft(-.07, .10, dl) * (z > 8); relief += lips * .055 * np.sin(ax * 27 + 5 * n2 + 5 * n1) * np.clip(.5 + .9 * n3, 0, 1); relief += .05 * np.exp(-((dl) / .16) ** 2) * (z > 8)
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
# beard: the skin under it is dark, and every hair leaves a small pit
import growth as gr; mm_ = np.stack([x[on], y[on], z[on]], 1).astype('f8'); beard = np.zeros((H, W), 'f4'); beard[on] = np.clip(np.maximum.reduce([gr.tash(mm_) * .85, gr.patch(mm_) * .9, gr.chin(mm_), gr.cheek(mm_) * .85]), 0, 1); beard = cv2.GaussianBlur(beard, (0, 0), H / 170) * (1 - lips)
hairs = cells(.062, 9); dots = np.exp(-(hairs / .30) ** 2); relief += beard * dots * .03
# the small raised mole low on his left cheek
mole = np.exp(-(((x - 4.45) ** 2 + (y + 2.05) ** 2) / .16 ** 2) ** 1.5) * (z > 4); relief += mole * .55
# brows: the shade under the hairs
ring_ = [tuple(q[:2]) for q in gr.BROW[0]] + [tuple(q[:2]) for q in gr.BROW[1][::-1]]; brow = soft(-.42, .42, np.maximum(poly(ring_, 0), poly([(-a, b_) for a, b_ in ring_], 0)) + .08 * n3) * (z > 6)
# colour, linear: deep warm brown, lighter where the bone is near, darker and cooler round the eyes and under the jaw
base = np.array([.258, .148, .0985]); col = np.ones((H, W, 3), 'f4') * base
def tint(m, c): global col; col *= 1 + m[..., None] * (np.array(c, 'f4') - 1)
eyez = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 3.0) / 1.15) ** 2)) * soft(5, 7, z); ear = soft(7.2, 7.8, ax) * soft(5.2, 4.6, y) * soft(-3.4, -2.6, y); fore = soft(5.2, 7.2, y) * front * soft(5.6, 3.4, ax)
tint(fore, (1.12, 1.13, 1.12)); tint(np.exp(-(((ax - 3.9) / 1.7) ** 2 + ((y - .7) / 1.4) ** 2)) * front * .9, (1.16, 1.12, 1.06)); tint(np.clip(nose * soft(2.6, .4, y), 0, 1) * .8, (1.10, .98, .94)); tint(nose * soft(.4, -.9, y), (.80, .72, .70)); tint(ear, (1.10, .92, .86)); tint(eyez * .85, (.66, .60, .62)); tint(np.exp(-(((ax - 2.9) / 1.5) ** 2 + ((y - 1.75) / .5) ** 2)) * front, (.80, .74, .76)); tint(soft(-8, -11, y), (.84, .82, .84)); tint(soft(3.6, 5.6, ax) * soft(6, 2, z) * soft(4, 0, y) * .6, (.88, .85, .86)); tint(soft(5.4, 6.3, ax) * soft(2.4, 3.6, y) * soft(6.2, 5.4, y) * soft(5.4, 4.2, z) * soft(-3, -1, z), (.34, .33, .34))
up_, lo_ = lips * soft(-3.45, -3.15, y), lips * soft(-3.15, -3.55, y); tint(up_, (.94, .93, .99)); tint(lo_, (1.24, 1.23, 1.30)); tint(lo_ * soft(.9, 2.3, ax), (.70, .70, .74)); tint(lo_ * soft(-3.3, -3.7, y) * soft(-4.7, -4.0, y) * soft(2.3, .8, ax), (1.18, 1.20, 1.24)); tint(lips * np.exp(-(dl / .16) ** 2) * .45, (.74, .70, .72))
tint(np.clip(dirt, 0, 1) * .85, (.60, .54, .54)); tint(np.clip(n1 * .5 + n2 * .5, -1, 1), (1.07, 1.05, 1.03)); tint(np.clip(n3, -1, 1) * .5, (1.05, 1.03, 1.02)); tint(np.exp(-(pore / .33) ** 2) * (.35 + .5 * nose) * skin_, (.74, .70, .70))
JP, JO, JN = h['jaw']; from scipy.spatial import cKDTree; tint(soft(-.25, -.8, spread(normals(h['v'], t))[..., 1]) * soft(-5.4, -6.8, y), (.72, .70, .72))
tint(beard, (.44, .41, .40)); tint(beard * dots, (.52, .50, .49)); tint(brow * .75, (.48, .45, .45)); tint(mole, (.80, .74, .74)); spots = cells(.55, 21); tint((spots < .05 + .02 * n2) * .7 * skin_ * soft(5.5, 3.8, np.abs(ax - 3.4) + np.abs(y - 1.2)), (.62, .56, .55))
hold = spread(np.load(WORK + 'hair.npz')['hold'].astype('f4')[:, None])[..., 0][tuple(fill)]; roots = cells(.10, 31); own = (np.abs(S[..., 0]) > 7.05) & (S[..., 1] < 2.9) & (S[..., 1] > -3.2) & (S[..., 2] > -2.6) & (S[..., 2] < 3.4); scalp = soft(-.55, .55, hold + .18 * n2 + .12 * n3) * ~own * np.maximum(soft(-2.6, 1.4, y), soft(1.5, 0, z)); beard = np.maximum(beard, scalp); tint(scalp, (.18, .185, .20)); tint(scalp * soft(5.0, 6.0, ax) * soft(3.2, 2.0, y) * soft(1, 2.5, z) * .8, (.6, .6, .6)); tint(soft(-.45, .3, hold + .1 * n2) * np.exp(-(roots / .28) ** 2) * ~own, (.42, .38, .36))
shine = .47 + .05 * n2 + .05 * n3 + .36 * beard - .09 * nose - .07 * np.exp(-((ax / 3.6) ** 2 + ((y - 7.6) / 1.8) ** 2)) * front - .02 * lips + .06 * cheek + .05 * eyez + .05 * soft(-8, -10, y); hole = soft(1.5, 1.3, ax) * soft(.42, .58, ax) * soft(-1.1, -.9, y) * soft(.55, .25, y) * soft(11.7, 11.35, z) * soft(9.3, 9.6, z); tint(hole, (.34, .26, .25)); wing = np.exp(-(((ax - 1.75) / .6) ** 2 + ((y + .1) / 1.0) ** 2)) * soft(9.5, 10.5, z); shine = np.maximum(shine + .22 * wing, hole); warm = np.clip(.55 * ear + .35 * nose + .25 * lips + .2 * eyez, 0, 1)
# relief to normals
du = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 1, 0, ksize=3) / 8, axis=2) * 10 + 1e-3; dv = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 0, 1, ksize=3) / 8, axis=2) * 10 + 1e-3; du, dv = np.maximum(cv2.GaussianBlur(du, (0, 0), 3), .02), np.maximum(cv2.GaussianBlur(dv, (0, 0), 3), .02); relief[~on] = 0
gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=3) / 8 / du; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=3) / 8 / dv; e = nd.binary_erosion(on, iterations=2); gx, gy = np.where(e, np.clip(gx, -1.2, 1.2), 0), np.where(e, np.clip(gy, -1.2, 1.2), 0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); out = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
col = np.clip(col, .003, .95); cv2.imwrite(WORK + 'face.png', out(srgb(col))[..., ::-1]); cv2.imwrite(WORK + 'face_n.png', out(N * .5 + .5)[..., ::-1]); cv2.imwrite(WORK + 'face_r.png', cv2.resize(np.stack([warm, shine, beard], -1).astype('f4'), (W // 4, H // 4), interpolation=cv2.INTER_AREA)[..., ::-1] * 255); np.savez_compressed(WORK + 'skin.npz', uv=uv)
