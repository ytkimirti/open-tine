"""Folds. The draped cloth is smooth: what it has too much of slides down to belt and cuff. Here every point is held near where it lies, and its cloth is a little longer than the way it has to go, more so at the waist, under the arm, in the elbow and along the forearm. So it has to fold on the spot, and where a pose stretches it the folds go away by themselves. python crease.py <shirt|jeans>: <name>.npz -> <name>-folds.npz"""
import sys, time; from common import *; import numba as nb; from scipy.spatial import cKDTree; import body as bd
what = sys.argv[1]; KNIT = what == 'shirt'; b = np.load(WORK + 'body.npz'); c = np.load(WORK + 'cut.npz'); d = np.load(WORK + what + '.npz'); names = d.files; d = {k: d[k] for k in names}; f, X0 = d['f'], d['rest']; n = len(X0); uv = c[what + '_uv']; BELT = float(c['BELT']); rng = np.random.default_rng(3)
E = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); opp = np.r_[f[:, 2], f[:, 0], f[:, 1]]; key = E[:, 0] * n + E[:, 1]; o_ = np.argsort(key, kind='stable'); key, E, opp = key[o_], E[o_], opp[o_]; same = np.where(key[1:] == key[:-1])[0]; Ed = E[np.r_[True, key[1:] != key[:-1]]]; Bd = np.stack([opp[same], opp[same + 1]], 1); Ed = Ed[rng.permutation(len(Ed))].astype(np.int64); Bd = Bd[rng.permutation(len(Bd))].astype(np.int64)
# noise that is long along a fold and short across it
G_ = rng.normal(size=(3, 256, 256)); from scipy.ndimage import map_coordinates, gaussian_filter
def noise(k, x, y): return map_coordinates(G_[k], [x % 256, y % 256], order=3, mode='grid-wrap')
def band(k, along, across, L, w): a = across + 16 * noise(k, along / 90, across / 150) * (w / 30) + 8 * noise(k, along / 37 + 9, across / 60) * (w / 30); return noise(k, along / L + 31, a / w * 1.15)
u, v = uv[:, 0], uv[:, 1]; X = X0 - [0, 0, 972.]; body_side = np.sign(X0[:, 0])
if KNIT:
    arm = c['sleeve'] != 0; side = np.where(arm, c['sleeve'], body_side); uu = u * side + np.where(arm, 900 * (side > 0) + 1700, 700 * (side > 0)); A0 = b['A0']; name = list(b['name']); pit = np.array([A0[name.index('upperarm01.R')][0] - 28, A0[name.index('upperarm01.R')][1] - 70]); px, py = np.abs(X0[:, 0]) - pit[0], v - pit[1]; front = X[:, 2] < c['HIP'][2] - 25
    near = np.exp(-(np.hypot(px, py) / 105) ** 2) * ~arm; waist = soft(BELT + 330, BELT + 110, v) * ~arm; flank = np.exp(-(np.hypot(px, py + 50) / 150) ** 2) * ~arm; fan_ = np.exp(-(np.hypot(px, py) / 190) ** 2) * soft(25, 75, np.hypot(px, py)) * soft(BELT + 20, BELT + 90, v) * ~arm; ring = np.exp(-((v - 425) / 38) ** 2) * arm; elbow = np.exp(-((v - 275) / 62) ** 2) * arm; fore = soft(300, 360, v) * soft(545, 480, v) * arm; over = soft(70, 150, v) * soft(250, 210, v) * arm
    ray = np.arctan2(px, -py) * 105; h1 = band(0, uu, v + .13 * np.abs(u), 150, 25); h2 = band(1, np.hypot(px, py), ray, 300, 40); h3 = band(2, uu, v, 52, 19) * soft(330, 290, v) + band(1, uu, v, 44, 14.5) * soft(290, 330, v); mix_ = np.clip(1.5 * fan_, 0, 1); H = np.where(arm, h3, h1 * (1 - mix_) + h2 * mix_); A = 5.0 * waist * (1 - .6 * mix_) * (.65 + .35 * noise(0, uu / 80, v / 70)) + 5.4 * fan_ + 3.4 * elbow + 1.9 * fore + 2.4 * ring + .6 * over + .25
    long_ = .012 + .15 * waist + .02 * near + .20 * elbow + .105 * fore + .07 * ring + .03 * over; wide_ = .004 + .11 * fan_ + .012 * waist; FAR, BEND, THICK, STEPS = 10., .16, 2.6, 150; BEND = np.where(arm, .15, .30); calm = np.maximum(np.maximum(waist, np.clip(1.6 * flank, 0, 1)), .8 * front * ~arm * soft(BELT + 430, BELT + 340, v)) * soft(BELT + 4, BELT + 26, v)
else:
    side = body_side; uu = u * side + 900 * (side > 0); kn = float(c['KNEE']); cr = float(c['crotch']); back = X0[:, 2] > np.median(X0[:, 2]); hipf = np.exp(-((v - cr - 62) / 55) ** 2) * ~back; seat = np.exp(-((v - cr + 40) / 75) ** 2) * back; ham = np.exp(-((v - kn - 12) / 62) ** 2) * back; kneef = np.exp(-((v - kn - 100) / 60) ** 2) * ~back; low = soft(float(c['HEM']) + 260, float(c['HEM']) + 90, v)
    h1 = band(0, uu, v + .35 * np.abs(u), 105, 36); h2 = band(1, v, uu, 260, 60); H = h1; fan = np.exp(-((v - cr - 25) / 85) ** 2) * soft(8, 45, np.abs(X0[:, 0])) * np.where(back, .9, 1.); 
    A = 2.4 * hipf + 2.2 * seat + 3.0 * ham + 1.0 * kneef + 1.4 * low + .35; long_ = .006 + .085 * hipf + .05 * seat + .10 * ham + .02 * kneef + .035 * low; wide_ = .004 + 0 * u
    # on his feet: a fan of sharp folds from the crotch over the hip, and folds behind the knee that is bent
    h3 = band(2, np.hypot(np.abs(X0[:, 0]) + 10, v - cr + 30), np.arctan2(v - cr + 30, np.abs(X0[:, 0]) + 10) * 120 + 400 * (side > 0) + 900 * back, 210, 27); H_up = np.where(fan > .25, h3, h1); A_up = np.maximum(A, 7.5 * fan) + 2.4 * ham; long_up = long_ + .02 * fan + .08 * ham; wide_up = .004 + .19 * fan; FAR, BEND, THICK, STEPS = 9., .34, 3.2, 150; calm = 0 * u
    # seated: short deep folds from the front pocket round the hip, where the thigh bends; and the seat spans what is between its halves
    hip_ = np.exp(-((u + 30) / 55) ** 2 - ((v - cr - 55) / 50) ** 2); h4 = band(0, np.hypot(u + 112, v - cr - 112), np.arctan2(v - cr - 112, u + 112) * 105 + 500 * (side > 0), 170, 23); cleft = soft(66, 54, np.abs(X0[:, 0])) * back * soft(cr - 25, cr + 5, v) * soft(BELT - 50, BELT - 100, v)
def longer(P, long_=long_, wide_=wide_): e = np.abs(uv[P[:, 0], 1] - uv[P[:, 1], 1]) / np.maximum(np.linalg.norm(X0[P[:, 0]] - X0[P[:, 1]], axis=1), 1e-6); e = np.clip(e, 0, 1) ** 2; return 1 + e * long_[P].mean(1) + (1 - e) * wide_[P].mean(1)
L0 = np.linalg.norm(X0[Ed[:, 0]] - X0[Ed[:, 1]], axis=1) * longer(Ed); L_SIT, H_SIT, A_SIT = L0, H, A; L_UP = L_SIT if KNIT else np.linalg.norm(X0[Ed[:, 0]] - X0[Ed[:, 1]], axis=1) * longer(Ed, long_up, wide_up); B0 = np.linalg.norm(X0[Bd[:, 0]] - X0[Bd[:, 1]], axis=1)
if KNIT: held = (v < BELT + 3) & ~arm | (c['sleeve'] != 0) & (v > v[arm].max() - 9) | ((X0 - [0, 0, 972.] - c['NB']) @ c['NU'] > -14) & (np.abs(X0[:, 0]) < 110)
else: held = v > BELT - 46
im = np.where(held, 0., 1.)
@nb.njit(cache=True, fastmath=True)
def pull(x, im, E, L, stiff, press):
    for k in range(len(E)):
        i, j = E[k, 0], E[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9; s = (l - L[k]) / l / w * (stiff if l > L[k] else press); a = s * im[i]; b = s * im[j]
        x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
@nb.njit(cache=True, fastmath=True)
def bend(x, im, E, L, K):
    for k in range(len(E)):
        i, j = E[k, 0], E[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9; s = (l - L[k]) / l / w * K[k]; a = s * im[i]; b = s * im[j]
        x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
BK = (BEND + 0. * u)[Bd].mean(1); BK_UP = BK if KNIT else (BEND - .22 * np.clip(fan + .7 * ham, 0, 1))[Bd].mean(1)
ed = np.unique(np.r_[E, E[:, ::-1]], axis=0); deg = np.bincount(ed[:, 0], minlength=n)
def even(x, k=1):
    for _ in range(k): x = .5 * x + .5 * np.stack([np.bincount(ed[:, 0], x[ed[:, 1], q], n) for q in range(3)], 1) / deg[:, None]
    return x
F = b['F']; BT = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; BT = BT[(BT[:, 0] != BT[:, 1]) & (BT[:, 1] != BT[:, 2]) & (BT[:, 0] != BT[:, 2])]; BV, BW = b['V0'], b['W'].astype(float); Bn = normals(BV, BT); PV = np.r_[BV, BV[BT].mean(1)]; PW = np.r_[BW, BW[BT].mean(1)]; PN = unit(np.r_[Bn, Bn[BT].sum(1)])
if KNIT:
    for s, t_ in zip('LR', b['scan']): m_ = t_.mean(1, keepdims=True); PV = np.r_[PV, t_.reshape(-1, 3)]; PN = np.r_[PN, unit(t_ - m_).reshape(-1, 3)]; PW = np.r_[PW, np.eye(len(b['name']))[np.full(t_.shape[0] * t_.shape[1], list(b['name']).index('lowerarm01.' + s))]]
def crease(q):
    t0 = time.time(); L0, H, A, BK_ = (L_UP, H_up, A_up, BK_UP) if not KNIT and q in ('rise', 'stand') else (L_SIT, H_SIT, A_SIT, BK); base = even(d[q], 2); far_ = even(base, 60); base = base + (far_ - base) * calm[:, None]; base = base + (even(base, 160) - base) * np.clip(1.6 * flank - .2, 0, 1)[:, None] if KNIT else base;  # what the arm pushed together under itself is let out, and lies in folds from the armpit to the waist instead
    if not KNIT:  # a skin from one half to the other
        for _ in range(500): base = base + (even(base) - base) * cleft[:, None]
    base = np.where(held[:, None], d[q], base); N = normals(even(base, 6), f); RT = bd.turns(q); P = bd.carry(RT, PV, PW); PN_ = unit(np.einsum('vb,vbi->vi', PW, np.einsum('bij,vj->vbi', RT[0], PN))); P, PN_ = (P, PN_) if KNIT else [np.r_[a, q_] for a, q_ in zip((P, PN_), bd.shoes(RT)[:2])]; i = np.zeros((n, 3), int)
    for mine, his in ([(arm, ARMS > .3), (~arm, ARMS < .7)] if KNIT else [(side > 0, P[:, 0] > -30), (side <= 0, P[:, 0] < 30)]): h_ = np.where(his)[0]; i[mine] = h_[cKDTree(P[h_]).query(base[mine], k=3)[1]]
    pn = unit(PN_[i].mean(1)); pc = P[i].mean(1); gap = ((base - pc) * pn).sum(1); ok = (gap > -25) & (gap < 30) & ((pn * N).sum(1) > .1)
    x = base + N * (H * A * (im > 0))[:, None]
    for k in range(STEPS):
        for _ in range(3): pull(x, im, Ed, L0, .9, .85)
        bend(x, im, Bd, B0, BK_); o = x - base; h = (o * N).sum(1); t = o - h[:, None] * N; l = np.linalg.norm(t, axis=1); t *= np.minimum(1, FAR * .6 / np.maximum(l, 1e-9))[:, None] * .97; x = np.where(im[:, None] > 0, base + t + N * np.clip(h, -FAR * .55, FAR)[:, None] * .995, x)
        g_ = ((x - pc) * pn).sum(1); m = ok & (g_ < np.maximum(1.2, np.minimum(THICK, gap))) & (im > 0); x[m] += pn[m] * (np.maximum(1.2, np.minimum(THICK, gap)) - g_)[m][:, None]
    x = np.where(im[:, None] > 0, x + .35 * (even(x) - x), x)
    if KNIT:  # over the belt it lies in one soft roll
        r_ = soft(BELT + 62, BELT + 26, v) * ~arm * (im > 0)
        for _ in range(10): x = x + (even(x) - x) * (.6 * r_)[:, None]
    for _ in range(3): g_ = ((x - pc) * pn).sum(1); m = ok & (g_ < 1.6) & (im > 0) & (np.linalg.norm(x - base, axis=1) < 30); x[m] += pn[m] * (1.6 - g_[m])[:, None]; x = np.where(im[:, None] > 0, x + .2 * (even(x) - x), x)
    if KNIT: x += N * ((2.3 * waist * (1 - .6 * mix_) * np.clip(h1, -.7, 1.3) + 2.8 * fan_ * np.clip(h2, -.7, 1.3) + 2.0 * elbow * np.clip(h3, -.6, 1.3)) * soft(BELT + 24, BELT + 60, np.where(arm, 9e9, v)) * (im > 0))[:, None]
    elif q == 'sit': x += N * (17.0 * hip_ * np.clip(np.abs(h4) * 1.6 - .5, -.5, 1.1) * (im > 0))[:, None]
    if not KNIT and q in ('rise', 'stand'): x += N * (3.4 * fan * soft(BELT - 60, BELT - 120, v) * np.clip(h3, -1., 1.4) * (im > 0))[:, None]  # denim drawn tight from the crotch keeps its creases
    h = ((x - base) * N).sum(1); print(what, q, round(time.time() - t0), 's folds', np.percentile(h, [5, 50, 95]).round(1), 'stretch', np.percentile(np.linalg.norm(x[Ed[:, 0]] - x[Ed[:, 1]], axis=1) / L0, [2, 50, 98]).round(2), flush=True); return x
ARMS = PW[:, [k for k, b_ in enumerate(b['name']) if 'arm' in b_]].sum(1)
if __name__ == '__main__':
    qs = [q for q in ('sit', 'dive', 'back', 'rise', 'stand') if q in d]; from multiprocessing import get_context; pull(X0.copy(), im, Ed[:10], L0, .1, .1)
    if os.environ.get('QUICK'): out = {'sit': crease('sit')}
    else:
        with get_context('fork').Pool(3) as p: out = dict(zip(qs, p.map(crease, qs)))
    np.savez_compressed(WORK + what + '-folds.npz', **{k: d[k] for k in d if k not in qs}, **out)
