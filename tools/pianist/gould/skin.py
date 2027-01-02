"""Paints his skin: colour, the relief of lines and pores, and how much it shines. Everything is computed from places on the face; no photograph is in it. -> work/face.png, face_n.png, face_r.png"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; import json, cv2; from scipy import ndimage as nd
h = np.load(WORK + 'head.npz'); p_ = np.load(WORK + 'person.npz'); c_ = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); rng = np.random.default_rng(3)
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
AGE = .13  # he is twenty-three
n1, n2, n3, n4 = noise(1.6, 1), noise(.55, 2), noise(.21, 3), noise(.08, 4); relief = np.zeros((H, W), 'f4'); dirt = np.zeros((H, W), 'f4')
def fold(pts, deep, wide, ridge=0., rw=3., ends=.18):
    global relief, dirt; deep, ridge = deep * AGE, ridge * AGE; d, k = line(pts); d = d + .035 * n2 + .015 * n3; e = np.clip(k / ends, 0, 1) * np.clip((1 - k) / ends, 0, 1) if ends else 1; e = e * np.clip(.72 + .5 * n1 + .3 * n2, .15, 1.15); w = wide / 10; relief += e * (-deep * np.exp(-(d / w) ** 2) + ridge * np.exp(-((d - w * rw * .8) / (w * rw * .55)) ** 2)); dirt += e * deep * np.exp(-(d / (w * 1.3)) ** 2)
# lines of the forehead, deeper towards the middle; between the brows; round the eyes
for y0, amp, dp, xe in ((6.75, .22, .17, 4.6), (7.75, .26, .24, 4.7), (8.75, .24, .18, 4.0), (9.55, .16, .08, 3.0)): X = np.linspace(0, xe, 9); fold(np.c_[X, y0 + amp * np.sin(np.clip(X / 3.4, 0, 1.45) * np.pi / 1.45 * .9) - .10 * np.maximum(0, X - 3) ** 2], dp, 1.5, dp * .4, 3.6, 0)
fold([(.72, 4.25), (.62, 4.9), (.72, 5.5), (.95, 6.0)], .36, 1.1, .12); fold([(0, 3.72), (.45, 3.78), (.8, 3.95)], .22, .9, .05, 3, 0)
for e, dp in (((6.2, 4.15), .2), ((6.4, 3.3), .22), ((6.1, 2.45), .18)): fold([(4.95, 3.2 + (e[1] - 3.3) * .25), (5.5, 3.25 + (e[1] - 3.3) * .55), e], dp, .75, .05)
fold([(1.55, 2.9), (2.2, 2.25), (3.1, 2.0), (4.1, 2.25), (4.7, 2.75)], .34, 1.2, .22, 3); fold([(1.7, 2.35), (2.4, 1.7), (3.2, 1.35), (4.0, 1.35)], .22, 1.6, .1, 3)
# from the nose to the corners of the mouth, and down from there; under the lip
fold([(1.75, .35), (2.15, -.35), (2.65, -1.4), (3.15, -2.5), (3.4, -3.5)], .95, 1.9, .55, 3.4); fold([(2.85, -3.75), (3.05, -4.4), (3.0, -5.2)], .42, 1.5, .18, 3); fold([(0, -5.35), (.8, -5.4), (1.6, -5.7)], .4, 2.2, .1, 3, 0); fold([(4.1, -1.4), (4.5, -2.6), (4.5, -4.0)], .4, 2.6, .1, 3)
# where the wing of the nose meets the cheek
fold([(1.3, .75), (1.75, .5), (1.95, -.1), (1.85, -.7)], .5, 1.0, .1, 2.5)
# lips
lip = np.array([at(i)[:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]); lip[1:10, 1] -= .07 * np.sin(np.arange(1, 10) / 10 * np.pi); lip = (lip + np.roll(lip[::-1], 11, 0) * [-1, 1]) / 2 if False else lip
for _ in range(3): lip = np.stack([.75 * lip + .25 * np.roll(lip, -1, 0), .25 * lip + .75 * np.roll(lip, -1, 0)], 1).reshape(-1, 2)  # a curve and no corners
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
relief += skin_ * (-(.045 + .07 * nose + .05 * cheek) * np.exp(-(pore / .30) ** 2) - .022 * np.exp(-(fine / .4) ** 2) + .035 * n4 + .05 * n3 * .6)
# beard: shaved, but it shows
dy = -y; jaw = soft(-1.2, -2.4, y + .35 * np.clip(ax - 3.0, 0, 4) * -1 * .55) ; upper = np.exp(-((y + 1.95) / .75) ** 2) * soft(3.7, 1.3, ax) * soft(9, 10.5, z); chin = soft(-3.6, -4.8, y) * soft(6.8, 5.2, ax); side = soft(3.0, 4.2, ax) * soft(-.6, -2.2, y - .28 * (ax - 5)) ; beard = np.clip(np.maximum(np.maximum(upper, chin), side), 0, 1) * soft(-12.2, -9.4, y) * soft(1.0, 3.2, z + .25 * np.minimum(y + 6, 0) * 0) * .68 * (1 - lips); beard = cv2.GaussianBlur(beard, (0, 0), H / 146) * (1 - lips); burnline = soft(5.0, 5.8, ax) * soft(5.3, 4.2, z) * soft(1.7, 2.5, z) * soft(-1., .9, y) * soft(5.4, 4.6, y); beard = np.maximum(beard, .85 * burnline)
hairs = cells(.062, 9); dots = np.exp(-(hairs / .30) ** 2); relief += beard * dots * .035
# brows: the shade under the hairs
upb = [at(i)[:2] for i in (70, 63, 105, 66, 107)]; lob = [at(i)[:2] for i in (55, 65, 52, 53, 46)]; upb, lob = [[(a_, c_ + r_) for (a_, c_), r_ in zip(q, r)] for q, r in ((upb, (-.06, .03, .11, .22, .30)), (lob, (.30, .22, .11, .03, -.06)))]; dbR = poly(upb + lob, 0); dbL = nd.map_coordinates(dbR, [np.arange(H)[:, None] * np.ones(W), np.arange(W)[None] * np.ones((H, 1))], order=0) if False else poly([(-a, b_) for a, b_ in upb + lob], 0); brow = soft(-.16, .16, np.maximum(dbR, dbL) + .06 * n3) * (z > 6)
# colour, linear
base = np.array([.73, .505, .40]); col = np.ones((H, W, 3), 'f4') * base
def tint(m, c): global col; col *= 1 + m[..., None] * (np.array(c, 'f4') - 1)
eyez = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 3.2) / 1.2) ** 2)) * soft(5, 7, z); ear = soft(7.2, 7.8, ax) * soft(5.2, 4.6, y) * soft(-3.4, -2.6, y)
tint(np.clip(.75 * nose * soft(2.2, -.4, y), 0, 1), (1.03, .82, .80)); tint(cheek * .9 * (.85 + .25 * n2), (1.04, .85, .81)); tint(ear, (1.03, .80, .75)); tint(soft(5, 9, y) * front, (1.03, 1.02, .97)); tint(eyez * .40, (.96, .90, .89)); tint(np.exp(-(((ax - 2.9) / 1.6) ** 2 + ((y - 1.9) / .55) ** 2)) * front, (.96, .925, .93)); tint(soft(-8, -11, y), (.97, .94, .93)); tint(np.exp(-((ax / 1.2) ** 2 + ((y + 6.6) / 1.1) ** 2)) * front, (1.02, .90, .88))
tint(lips, (.78, .66, .67)); tint(lips * soft(.0, .5, dl) * .5, (.92, .84, .85)); tint(np.clip(dirt, 0, 1) * .75, (.74, .60, .56)); tint(np.clip(n1 * .5 + n2 * .5, -1, 1), (1.03, .955, .95)); tint(np.clip(n3, -1, 1) * .5, (1.03, .97, .96)); tint(np.exp(-(pore / .33) ** 2) * (.25 + .6 * nose) * skin_, (.86, .78, .75))
tint(np.exp(-(((ax - 2.9) / 1.5) ** 2 + ((y - 4.1) / .36) ** 2)) * front, (.92, .86, .84))  # the shadow under his brows
RIM = [line([(abs(at(i)[0]), at(i)[1]) for i in q])[0] for q in ((362, 398, 384, 385, 386, 387, 388, 466, 263), (362, 382, 381, 380, 374, 373, 390, 249, 263))]; tint(np.exp(-(RIM[0] / .05) ** 2) * .6 * front, (.52, .42, .38)); tint(np.exp(-(RIM[1] / .05) ** 2) * .3 * front, (.74, .60, .56))  # where the lashes grow
tint(beard * .55, (.80, .82, .86)); tint(beard * dots * .6, (.62, .60, .60)); tint(brow * .85, (.50, .43, .40)); spots = cells(.95, 21); tint((spots < .04 + .02 * n2) * .4 * skin_, (.78, .66, .58))
# small moles: on his right cheek before the ear, lower on the same side, and on the neck; flat and soft
for X, Y, Z, r_, k_ in ((-5.6, -.9, 5.2, .085, .8), (-4.4, -3.6, 7.4, .06, .6), (-5.2, -8.6, 2.6, .09, .7), (4.9, -7.9, 3.2, .07, .6), (-3.2, -1.2, 9.6, .05, .4)): P_ = h['mean'][np.argmin(((h['mean'] - [X, Y, Z]) ** 2).sum(1))]; tint(np.exp(-((M_ - P_) ** 2).sum(-1) / r_ ** 2) * k_, (.36, .24, .18))
hold = spread(np.load(WORK + 'hair.npz')['hold'].astype('f4')[:, None])[..., 0][tuple(fill)]; roots = cells(.10, 31); fade = soft(3.6, 2.4, y) * soft(5.5, 4.5, z); scalp = (soft(-.25, 1.25, hold + .16 * n2 + .10 * n3) * (1 - fade) + fade * soft(-.3, 3.0, hold + .2 * n2 + .1 * n3)) * (ear < .3); tint(scalp * .8, (.36, .31, .28)); tint(scalp * soft(5.0, 6.0, ax) * soft(3.2, 2.0, y) * soft(1, 2.5, z) * .8, (.35, .33, .33)); tint(soft(-.45, .3, hold + .1 * n2) * np.exp(-(roots / .28) ** 2) * (ear < .3), (.42, .38, .36))
shine = .50 + .05 * n2 + .06 * beard - .10 * nose - .07 * np.exp(-((ax / 3.6) ** 2 + ((y - 7.6) / 1.8) ** 2)) * front - .12 * lips + .06 * cheek + .05 * eyez + .05 * soft(-8, -10, y); shine = shine + (.95 - shine) * np.clip(1.6 * eyez, 0, 1); warm = np.clip(.55 * ear + .35 * nose + .25 * lips + .2 * eyez, 0, 1)
# towards his collar the skin is one even colour, which the throat and chest in his open shirt go on with (neck.py)
import neck; down_ = soft(.15, .8, neck.deep(neck.stand(S))) * (1 - soft(8., 9., z)); NECKCOL = base * (1.0, .965, .945); col = col * (1 - down_[..., None]) + NECKCOL * (1 + .018 * np.clip(n2, -1, 1) + .012 * np.clip(n3, -1, 1))[..., None] * down_[..., None]; shine = shine * (1 - down_) + .54 * down_; warm = warm * (1 - down_); beard = beard * (1 - down_); relief *= 1 - .96 * soft(-.35, .25, neck.deep(neck.stand(S))) * (1 - soft(8., 9., z))
# relief to normals
du = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 1, 0, ksize=3) / 8, axis=2) * 10 + 1e-3; dv = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 0, 1, ksize=3) / 8, axis=2) * 10 + 1e-3; du, dv = np.maximum(cv2.GaussianBlur(du, (0, 0), 3), .02), np.maximum(cv2.GaussianBlur(dv, (0, 0), 3), .02); relief[~on] = 0
gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=3) / 8 / du; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=3) / 8 / dv; e = nd.binary_erosion(on, iterations=2); gx, gy = np.where(e, np.clip(gx, -1.2, 1.2), 0), np.where(e, np.clip(gy, -1.2, 1.2), 0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); out = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
# inside his nostrils it is dark, lamp or not: where the skin looks at more skin close by
nv, nn = h['v'], normals(h['v'], t); c_ = np.where((np.abs(nv[:, 0]) < 1.9) & (nv[:, 1] > -1.6) & (nv[:, 1] < 1.6) & (nv[:, 2] > 9.0))[0]; tn = t[(np.abs(nv[t].mean(1) - [0, 0, 11.3]) < [2.0, 2.0, 2.4]).all(1)]; a0, e1, e2 = nv[tn[:, 0]], nv[tn[:, 1]] - nv[tn[:, 0]], nv[tn[:, 2]] - nv[tn[:, 0]]; hole = np.zeros(len(nv), 'f4')
for i in c_:
    q = np.cross(nn[i], e2); det = (e1 * q).sum(1); det = np.where(np.abs(det) < 1e-9, 1e-9, det); r = nv[i] + nn[i] * .02 - a0; u_ = (r * q).sum(1) / det; w_ = np.cross(r, e1); v_ = w_ @ nn[i] / det; far = (e2 * w_).sum(1) / det; hole[i] = ((u_ > 0) & (v_ > 0) & (u_ + v_ < 1) & (far > .03) & (far < 1.3)).any()
hole_ = cv2.GaussianBlur(spread(hole[:, None])[..., 0], (0, 0), H / 1000); tint(np.clip(hole_ * 1.25, 0, 1), (.20, .12, .11)); shine = shine + (.85 - shine) * np.clip(hole_, 0, 1); print('nostrils', int(hole.sum()), 'of', len(c_))
# patches in a corner no skin uses: the bed of his eye, black, and from the wet inside of his lips to the back of his mouth, a dark warm red and never black
for at_, rgb, wet in ((.93, (.62, .55, .435), .52), (.53, (.026, .0165, .011), .62)): a_, b_ = slice(int((1 - at_ - .045) * H), int((1 - at_ + .045) * H)), slice(int(.83 * W), int(.97 * W)); col[a_, b_] = rgb; N[a_, b_] = (0, 0, 1); shine[a_, b_] = wet; warm[a_, b_] = .3; beard[a_, b_] = 0
a_, b_ = slice(int((1 - .880) * H), int((1 - .580) * H)), slice(int(.83 * W), int(.97 * W)); deep_ = np.clip((.865 - (1 - (np.arange(H) + .5) / H)) / .27, 0, 1)[a_]; col[a_, b_] = np.stack([np.interp(deep_, (0, .25, .5, 1), c) for c in ((.34, .30, .23, .13), (.145, .108, .070, .034), (.125, .090, .058, .028))], -1)[:, None]; N[a_, b_] = (0, 0, 1); shine[a_, b_] = np.interp(deep_, (0, .4, 1), (.62, .7, .85))[:, None]; warm[a_, b_] = .4; beard[a_, b_] = 0
uu = ((np.arange(W) + .5) / W - .90) / .05 * 3.5; vv = 1 - (np.arange(H) + .5) / H - .93; a_, b_ = slice(int((1 - .93 - .045) * H), int((1 - .93 + .045) * H)), slice(int(.83 * W), int(.97 * W)); cut_ = np.min([np.abs(np.abs(uu) - g) for g in (0, .84, 1.49, 2.24, 2.92)], 0); col[a_, b_] *= (1 - .45 * np.exp(-(cut_[b_] / .045) ** 2))[None, :, None] * np.where(vv[a_] < 0, .92, 1.)[:, None, None]  # dark between the teeth, and the lower ones in the shade
col = np.clip(col, .004, .95); cv2.imwrite(WORK + 'face.png', out(srgb(col))[..., ::-1]); cv2.imwrite(WORK + 'face_n.png', out(N * .5 + .5)[..., ::-1]); cv2.imwrite(WORK + 'face_r.png', cv2.resize(np.stack([warm, shine, beard], -1).astype('f4'), (W // 4, H // 4), interpolation=cv2.INTER_AREA)[..., ::-1] * 255); np.savez_compressed(WORK + 'skin.npz', uv=uv)
