"""Paints his skin: colour, the relief of lines and pores, and how much it shines. Everything is computed from places on the face; no photograph is in it. -> work/face.png, face_n.png, face_r.png"""
from common import *; import sys, json, cv2; from scipy import ndimage as nd
h = np.load(WORK + 'head.npz'); fi = np.load(WORK + 'fine.npz'); HR = np.load(WORK + 'hair.npz'); c_ = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); rng = np.random.default_rng(3)
H = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; W = H * 5 // 4; uv = h['uv'].copy(); tu, t, face = h['tu'], h['t'], h['face']; back = np.unique(tu[~face]); uv[back] = (uv[back] - [1, 0]) * [.2, .25] + [.8, 0]; fr = np.setdiff1d(np.arange(len(uv)), back); uv[fr] = uv[fr] * [.8, 1]
P = np.c_[uv[:, 0] * W - .5, (1 - uv[:, 1]) * H - .5, np.zeros(len(uv))]; _, tri, bc = raster(P, tu.astype(np.int32), H, W); on = tri >= 0; f = t[tri[on]]; b = bc[on][..., None]
def spread(a):
    o = np.zeros((H, W) + a.shape[1:], np.float32); o[on] = (a[f] * (b if a.ndim > 1 else b[..., 0])).sum(1); return o
fill = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); M_ = spread(h['mean'])[tuple(fill)]; S = spread(h['v'])[tuple(fill)]; x, y, z = M_[..., 0], M_[..., 1], M_[..., 2]; ax = np.abs(x); front = soft(-1, 3, z)
at = lambda i: MV[c_[i]]
# what the finer modelling has and the mesh of the page has not, millimetres out of the skin
uvf = fi['uv'].copy(); tuf, tf, ff = fi['tu'], fi['t'], fi['face']; bk = np.unique(tuf[~ff]); uvf[bk] = (uvf[bk] - [1, 0]) * [.2, .25] + [.8, 0]; f2 = np.setdiff1d(np.arange(len(uvf)), bk); uvf[f2] = uvf[f2] * [.8, 1]; _, tr2, bc2 = raster(np.c_[uvf[:, 0] * W - .5, (1 - uvf[:, 1]) * H - .5, np.zeros(len(uvf))], tuf.astype(np.int32), H, W); on2 = (tr2 >= 0) & on; Sf = S.copy(); Sf[on2] = (fi['v'][tf[tr2[on2]]] * bc2[on2][..., None]).sum(1); NC = unit(spread(normals(h['v'], t).astype('f4')) + 1e-9); more_ = np.where(on2, ((Sf - S) * NC).sum(-1) * 10, 0).astype('f4'); more_ = np.clip(more_, -1.5, 1.5) * (1 - np.exp(-(((ax - 3.7) / 2.5) ** 2 + ((y - 3.4) / 1.0) ** 2) ** 2)); print('left out by the mesh, mm', np.percentile(np.abs(more_[on2]), [50, 90, 99, 100]).round(2))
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
n1, n2, n3, n4 = noise(1.6, 1), noise(.55, 2), noise(.21, 3), noise(.08, 4); relief = np.zeros((H, W), 'f4'); dirt = np.zeros((H, W), 'f4')
# his lines, where the plates have them (fit/lines.py), each on its own side of the face
from scipy.spatial import cKDTree; X_ = M_[on]
for i, (deep, wide, ridge, far_, side) in enumerate(fi['kind']):
    q = fi[f'line{i:02d}'][:, :3]; u = np.linspace(0, 1, 300); q = np.stack([np.interp(u, np.linspace(0, 1, len(q)), np.convolve(np.pad(q[:, k], 2, mode='edge'), np.ones(5) / 5, 'valid')) for k in range(3)], 1); d = np.full((H, W), 9., 'f4'); k_ = np.zeros((H, W), 'f4'); dd, j = cKDTree(q).query(X_, distance_upper_bound=1.); d[on] = np.minimum(dd, 9) * 10; k_[on] = np.where(j < 300, j, 0) / 299; d = np.maximum(0, d + .35 * n2 + .22 * n3); e = np.clip(k_ / .22, 0, 1) * np.clip((1 - k_) / .22, 0, 1) * np.clip(.80 + .45 * n1 + .35 * n2, .25, 1.2)
    relief += e * (-deep * .54 * (.6 * np.exp(-(d / wide) ** 1.7) + .4 * np.exp(-(d / (2.6 * wide)) ** 1.5)) + .4 * ridge * np.exp(-((d - 2.4 * wide) / (1.8 * wide)) ** 2)); dirt = np.maximum(dirt, e * min(1, deep * 2.0) * np.exp(-(d / (wide * 1.3)) ** 2))
# fine creases of skin that has been lived in: across under the eyes, across the forehead, along the cheeks
def grainlines(scale, seed, amp, where):
    global relief; q = _value((X_ * np.array(scale)).astype('f4'), np.random.default_rng(seed).random((32, 32, 32)).astype('f4')) * 2 - 1; o = np.zeros((H, W), 'f4'); o[on] = -np.maximum(0, 1 - np.abs(q) * 5); relief += amp * where * o
under = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 2.35) / .95) ** 2)) * soft(4, 7, z); grainlines((1.1, 7.5, 2.), 41, .075, under); grainlines((2.6, 6., 2.), 42, .05, under); grainlines((.45, 3.2, .5), 43, .035, soft(5.2, 6.4, y) * soft(5, 8, z)); grainlines((3.8, .55, 1.4), 44, .05, np.exp(-(((ax - 4.9) / 1.5) ** 2 + ((y + .6) / 2.6) ** 2)) * soft(2, 5, z)); grainlines((4., 1.2, 2.), 45, .02, np.exp(-(((ax - 5.5) / 1.) ** 2 + ((y - 2.6) / 1.2) ** 2)) * soft(2, 5, z)); grainlines((.8, 2.4, .8), 46, .12, soft(-8, -10, y))
# lips
lip = np.array([at(i)[:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]); lip = (lip + np.roll(lip[::-1], 11, 0) * [-1, 1]) / 2 if False else lip
def poly(pts, soft_, cond=True):
    s = 40; im = np.zeros((900, 900), np.uint8); q = ((np.array(pts) + [11, 11]) * s).astype(np.int32); cv2.fillPoly(im, [q], 1); d = (nd.distance_transform_edt(im) - nd.distance_transform_edt(1 - im)) / s; return nd.map_coordinates(d, [np.clip((y + 11) * s, 0, 899), np.clip((x + 11) * s, 0, 899)], order=1) if cond is True else None
dl = poly(lip, 0) + .03 * n3; lips = soft(-.15, .16, dl) * (z > 7.5) * (.15 + .85 * soft(2.85, 2.25, ax)); relief += lips * .035 * np.sin(ax * 27 + 5 * n2 + 5 * n1) * np.clip(.4 + .9 * n3, 0, 1); relief += .07 * np.exp(-((dl) / .12) ** 2) * (z > 8) * soft(2.4, 1.6, ax)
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
relief += skin_ * (-(.060 + .035 * soft(4.2, 5.6, y) + .06 * nose + .05 * cheek) * np.exp(-(pore / .30) ** 2) - .022 * np.exp(-(fine / .4) ** 2) + .035 * n4 + .05 * n3 * .6)
# beard: shaved, but it shows
dy = -y; jaw = soft(-1.2, -2.4, y + .35 * np.clip(ax - 3.0, 0, 4) * -1 * .55) ; upper = np.exp(-((y + 1.95) / .75) ** 2) * soft(3.1, 2.2, ax) * soft(9, 10.5, z); chin = soft(-3.6, -4.8, y) * soft(6.8, 5.2, ax); side = soft(3.0, 4.2, ax) * soft(-.6, -2.2, y - .28 * (ax - 5)) ; beard = np.clip(np.maximum(np.maximum(upper, chin), side), 0, 1) * soft(-12.2, -9.4, y) * soft(1.0, 3.2, z + .25 * np.minimum(y + 6, 0) * 0) * (1 - lips); beard = cv2.GaussianBlur(beard * np.where(side >= np.maximum(upper, chin), .72, 1).astype('f4'), (0, 0), H / 62) * (1 - lips); 
hairs = cells(.062, 9); dots = np.exp(-(hairs / .30) ** 2); relief += beard * dots * .035
# brows: the shade under the hairs
upb = [at(i)[:2] for i in (70, 63, 105, 66, 107)]; lob = [at(i)[:2] for i in (55, 65, 52, 53, 46)]; dbR = poly(upb + lob, 0); dbL = nd.map_coordinates(dbR, [np.arange(H)[:, None] * np.ones(W), np.arange(W)[None] * np.ones((H, 1))], order=0) if False else poly([(-a, b_) for a, b_ in upb + lob], 0); brow = soft(-.34, .20, np.maximum(dbR, dbL) + .10 * n3) * (z > 6)
# colour, linear
base = np.array([.682, .450, .340]); col = np.ones((H, W, 3), 'f4') * base
def tint(m, c): global col; col *= 1 + m[..., None] * (np.array(c, 'f4') - 1)
eyez = np.exp(-(((ax - 3.0) / 1.9) ** 2 + ((y - 3.2) / 1.2) ** 2)) * soft(5, 7, z); ear = soft(7.2, 7.8, ax) * soft(5.2, 4.6, y) * soft(-3.4, -2.6, y)
tint(np.clip(.5 * nose * soft(2.2, -.4, y), 0, 1), (1.02, .87, .85)); tint(cheek * .42, (1.02, .89, .87)); tint(ear * .35, (1.03, .84, .81)); tint(soft(5, 9, y) * front, (1.03, 1.02, .97)); tint(eyez * .6, (.86, .78, .79)); tint(under * .5, (.84, .74, .78)); tint(np.exp(-(((ax - 1.55) / .7) ** 2 + ((y - 3.5) / .9) ** 2)) * soft(7, 9, z) * .7, (.72, .62, .64)); tint(np.exp(-(((ax - 2.9) / 1.6) ** 2 + ((y - 1.9) / .55) ** 2)) * front * .7, (.89, .82, .84)); tint(soft(-8, -11, y), (.97, .94, .93)); tint(np.exp(-((ax / 1.2) ** 2 + ((y + 6.6) / 1.1) ** 2)) * front, (1.02, .90, .88))
tint(lips, (.88, .68, .68)); stoma = (at(13)[1] + at(14)[1]) / 2; upl = lips * soft(stoma - .05, stoma + .08, y + .05 * np.cos(ax * 2.)); tint(upl, (.84, .76, .77)); sm = line([at(i)[:2] * [np.sign(at(i)[0] + 1e-9), 1] for i in (13, 312, 311, 310, 415, 291)])[0]; tint(np.exp(-(sm / .10) ** 2) * (z > 7), (.66, .50, .48)); tint(lips * soft(.0, .5, dl) * .5, (.94, .86, .87)); tint(np.clip(dirt, 0, 1) * .38, (.80, .71, .69))
cor = at(61); tint(np.exp(-(((ax - abs(cor[0]) + .05) / .55) ** 2 + ((y - cor[1] + .20 + .5 * (ax - abs(cor[0]))) / .36) ** 2)) * (z > 6), (.52, .44, .43)); tint(np.exp(-((ax / 1.5) ** 2 + ((y - at(17)[1] + .52) / .38) ** 2)) * (z > 8), (.62, .54, .53))  # the corners of his mouth lie in shade, and so does the skin under the lower lip
# living skin is never one colour: blood in blotches, paler between them, and pores
blot = np.clip(.6 * noise(1.15, 51) + .5 * noise(.5, 52) + .3 * n3, -1, 1); tint(np.clip(blot, 0, 1) * skin_, (1.03, .87, .84)); tint(np.clip(-blot, 0, 1) * skin_, (.97, 1.025, 1.01)); tint(np.clip(n3, -1, 1) * .9, (1.03, .95, .935)); sun = np.clip(noise(.42, 57) + .5 * noise(.2, 58), 0, 1) * soft(3.6, 5.4, y) * front; tint(sun * .5, (.93, .83, .77)); tint(np.exp(-(pore / .33) ** 2) * (.3 + .6 * nose + .3 * cheek) * skin_, (.84, .75, .71))
flush = np.clip(np.exp(-(((ax - 4.2) / 1.9) ** 2 + ((y + .1) / 1.7) ** 2)) * soft(3, 6, z) + .9 * np.exp(-((ax / 1.35) ** 2 + ((y + .2) / 1.15) ** 2)) * soft(10.5, 12, z), 0, 1); veins = np.exp(-(np.abs(noise(.34, 53) + .5 * noise(.16, 54)) / .07) ** 2) * np.clip(.35 + 1.1 * noise(.9, 55), 0, 1)
tint(flush * (.88 + .25 * n2), (1.05, .775, .72)); tint(flush * veins * .5, (.98, .70, .68)); tint(ear * (.8 + .3 * n2), (1.03, .82, .78)); tint(np.exp(-((ax / 1.7) ** 2 + ((y + 7.2) / 1.0) ** 2)) * front * .7, (1.02, .84, .80)); tint(soft(-7.6, -9.4, y) * (.45 + .3 * n1), (1.0, .94, .91))  # cheeks, nose, ears, chin, and a neck that rubs on starch
# the jawbone throws its shade: darker under its edge and behind its corner, a little lighter on it, and the cheek hollow above
from scipy.spatial import cKDTree; JP, JO, JN = h['jaw']; q_ = S.astype('f8'); q_[..., 0] = np.abs(q_[..., 0]); m_ = on & (q_[..., 1] < .5) & (q_[..., 2] > -4); dj, ij = cKDTree(JP).query(q_[m_]); uj = ((q_[m_] - JP[ij]) * JN[ij]).sum(1); ny = spread(normals(h['v'], t))[..., 1][m_]; ey, ez = q_[m_][:, 1], q_[m_][:, 2]
under_, ridge_ = np.zeros((H, W), 'f4'), np.zeros((H, W), 'f4'); under_[m_] = np.maximum(soft(.10, .85, uj) * soft(7.5, 2.4, dj) * soft(-1.6, -4.2, ey) * soft(-2.2, 2.6, ez + .25 * np.minimum(ey + 5, 0)), soft(-.35, -.85, ny) * soft(-5.8, -7.0, ey)); ridge_[m_] = np.exp(-((uj + .35) / .55) ** 2) * soft(1.6, .5, dj) * soft(-2.4, -3.8, ey)
under_, ridge_ = [cv2.GaussianBlur(m, (0, 0), H / 700) / np.maximum(cv2.GaussianBlur(on.astype('f4'), (0, 0), H / 700), .02) for m in (under_, ridge_)]; tint(under_ * .8, (.58, .525, .505)); tint(ridge_ * .8, (1.10, 1.09, 1.07)); tint(np.exp(-(((ax - 4.9 + .25 * (y + 1.6)) / 1.25) ** 2 + ((y + 1.7) / 2.2) ** 2)) * soft(3, 6, z) * .40, (.84, .79, .78))
tint(beard * (.85 + .14 * n2), (.68, .75, .81)); tint(beard * dots * .8, (.50, .52, .56)); tint(np.clip(brow * (.55 + .5 * n3) * soft(5.4, 3.2, ax) + brow * .2, 0, 1) * (.15 + .85 * soft(.9, 2.3, ax)), (.36, .29, .24)); spots = cells(.95, 21); tint((spots < .055 + .02 * n2) * .35 * skin_, (.76, .64, .56))
freck = cells(.62, 77); tint(soft(.15, .06, freck + .05 * n4) * np.clip(.5 + .8 * n1, 0, 1) * np.exp(-(((ax - 4.3) / 2.6) ** 2 + ((y - .9) / 3.2) ** 2)) * skin_ * (1 - beard) * .45, (.78, .62, .52))
for X_0, Y_0, r0, k0 in ((4.75, .05, .075, .55), (5.9, -1.5, .055, .5), (-4.3, -.9, .06, .5), (-5.3, 1.6, .05, .4), (2.3, -2.7, .05, .55), (-2.9, 7.4, .05, .5)): q0 = np.exp(-(((x - X_0) ** 2 + (y - Y_0) ** 2) / r0 ** 2) ** 1.5) * (z > 2); tint(q0 * k0, (.42, .30, .25)); relief += q0 * .25  # small moles
for X_0, Y_0, r0, k0 in ((6.3, 5.9, .26, .5), (5.7, 7.1, .17, .42), (6.9, 4.9, .15, .45), (-6.1, 6.5, .22, .5), (-6.7, 5.3, .17, .42), (-5.2, 7.7, .13, .4), (4.1, 8.6, .12, .32)): tint(soft(1.15, .55, np.hypot(x - X_0, y - Y_0) / r0 + .35 * n3 + .25 * n4) * (z > 0) * k0, (.70, .55, .44))  # the first brown spots of age, at his temples
import lids
for l_ in lids.loops(h['t']):  # the edges of the lids: dark along the lashes above, a little red below
    q = h['mean'][l_]; c0 = q.mean(0)
    if not (2 < abs(c0[0]) < 4 and c0[2] > 8 and 2.5 < c0[1] < 4.5): continue
    s_ = np.sign(c0[0]); a_ = q[:, 0] * s_; b0_, b1_ = q[a_.argmin(), 1], q[a_.argmax(), 1]; mid_ = b0_ + (b1_ - b0_) * (a_ - a_.min()) / np.ptp(a_); near_ = on & (np.abs(x - c0[0]) < 2.4) & (np.abs(y - c0[1]) < 1.6) & (z > 6.5); X = M_[near_]
    for upper_, wide_, much_, tone_ in ((True, .085, .85, (.20, .15, .13)), (True, .34, .60, (.50, .41, .39)), (False, .07, .55, (.62, .42, .38)), (False, .20, .30, (.80, .66, .64))): dd = cKDTree(q[(q[:, 1] > mid_) == upper_]).query(X)[0]; m = np.zeros((H, W), 'f4'); m[near_] = np.exp(-(dd / wide_) ** 2) * much_; tint(m, tone_)
for v_, tone_ in ((.62, (.030, .024, .021)), (.42, (.50, .33, .29)), (.77, (.045, .034, .030)), (.92, (.26, .140, .122))): col[int((1 - v_ - .06) * H):int((1 - v_ + .06) * H), int(.83 * W):int(.97 * W)] = tone_
hold = spread(HR['hold'].astype('f4')[:, None])[..., 0][tuple(fill)]; roots = cells(.085, 31); scalp = soft(-.1, 3.2, hold + .50 * n2 + .38 * n3); thick_ = scalp * soft(.4, 3.0, hold); greyer = np.clip(spread(HR['greyv'].astype('f4')[:, None])[..., 0][tuple(fill)], 0, 1)
lock_ = (np.array([.060, .043, .032], 'f4') * (1 - greyer[..., None]) + np.array([.200, .165, .136], 'f4') * greyer[..., None]); m_ = ((.34 * scalp + .50 * thick_) * (1 - .15 * greyer))[..., None]; col = col * (1 - m_) + lock_ * m_ * (.85 + .3 * np.exp(-(roots / .34) ** 2)[..., None] * 0 + .22 * n3[..., None] + .12 * n4[..., None]); col *= (1 - .30 * (scalp * np.exp(-(roots / .34) ** 2) * (1 - .55 * greyer))[..., None])  # so close together that from a little way off the skin is as dark as they are
relief += .05 * scalp * np.exp(-(roots / .34) ** 2)
bone_ = np.exp(-(((ax - 4.9) / 1.5) ** 2 + ((y - 1.5) / 1.1) ** 2)) * front; shine = .55 + .10 * n2 + .10 * n3 + .08 * n4 + .10 * np.exp(-(pore / .33) ** 2) + .07 * beard - .15 * nose - .02 * np.exp(-((ax / 4.2) ** 2 + ((y - 7.8) / 2.2) ** 2)) * front - .09 * bone_ - .03 * lips + .03 * cheek + .05 * eyez + .05 * soft(-8, -10, y); warm = np.clip(.55 * ear + .35 * nose + .25 * lips + .2 * eyez, 0, 1)
# relief to normals
du = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 1, 0, ksize=3) / 8, axis=2) * 10 + 1e-3; dv = np.linalg.norm(cv2.Sobel(S, cv2.CV_32F, 0, 1, ksize=3) / 8, axis=2) * 10 + 1e-3; du, dv = np.maximum(cv2.GaussianBlur(du, (0, 0), 3), .02), np.maximum(cv2.GaussianBlur(dv, (0, 0), 3), .02); relief[~on] = 0; relief = relief + more_
gx = cv2.Sobel(relief, cv2.CV_32F, 1, 0, ksize=3) / 8 / du; gy = cv2.Sobel(relief, cv2.CV_32F, 0, 1, ksize=3) / 8 / dv; e = nd.binary_erosion(on, iterations=2); gx, gy = np.where(e, np.clip(gx, -1.2, 1.2), 0), np.where(e, np.clip(gy, -1.2, 1.2), 0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055); out = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
col = np.clip(col, .004, .95); cv2.imwrite(WORK + 'face.png', out(srgb(col))[..., ::-1]); cv2.imwrite(WORK + 'face_n.png', out(N * .5 + .5)[..., ::-1]); cv2.imwrite(WORK + 'face_r.png', cv2.resize(np.stack([warm, shine, beard], -1).astype('f4'), (W // 4, H // 4), interpolation=cv2.INTER_AREA)[..., ::-1] * 255); np.savez_compressed(WORK + 'skin.npz', uv=uv)
