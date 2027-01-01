# what he wears under the coat: shirt with two standing points, a wide black cravat with a flat bow, a velvet waistcoat; run by tailor.py
hd = np.load(WORK + 'person.npz'); HV, HT = hd['head'].astype(float), hd['headt']
base, ax_, fw = bd.neck_frame(); rt = np.array([1., 0, 0]); NW = one('neck01', 1)[0] * .5 + one('spine01', 1)[0] * .5; NU_ = one('neck02', 1)[0] * .6 + NW * .4
# how thick he is all round, at heights along the neck: his own skin, and the shoulders and chest below it
BS = seat(b['V0'].astype(float), BW); sel_ = BW[:, armk].sum(1) < .4; PQ = np.r_[HV, BS[sel_]]; PN_ = np.r_[normals(HV, HT), normals(BS, BT)[sel_]]; q = PQ - base; hh, th, rr = q @ ax_, np.arctan2(q @ rt, q @ fw), np.hypot(q @ rt, q @ fw); ok_ = (np.abs(hh) < 120) & (rr < 170) & (((PN_ @ rt) * np.sin(th) + (PN_ @ fw) * np.cos(th)) > .1); hh, th, rr = hh[ok_], th[ok_], rr[ok_]
GA, GH = np.linspace(-np.pi, np.pi, 73), np.linspace(-80, 70, 76); GR = np.zeros((73, 76))
for i, a in enumerate(GA):
    dt = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi)
    for k, h in enumerate(GH): w = np.exp(-((hh - h) / 4.) ** 2 - (dt / .16) ** 2) + 1e-12; GR[i, k] = (w * rr).sum() / w.sum()
GR = gaussian_filter(GR[:-1], (1., .8), mode=('wrap', 'nearest')); GR = np.r_[GR, GR[:1]]; from scipy.interpolate import RegularGridInterpolator; GI = RegularGridInterpolator((GA, GH), GR, bounds_error=False, fill_value=None)
wrap_ = lambda a: (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi
def him_r(a, h): a, h = np.broadcast_arrays(wrap_(a), np.clip(h, -80, 70)); return GI(np.stack([a, h], -1))
ring_ = lambda a, r, h: base + rt * (np.sin(a) * r)[..., None] + fw * (np.cos(a) * r)[..., None] + ax_ * np.asarray(h)[..., None]; out_ = lambda a: rt * np.sin(a)[..., None] + fw * np.cos(a)[..., None]
loop_ = lambda f: np.array([np.average(f, weights=np.exp(-(wrap_(GA - a) / .22) ** 2)) for a in GA])
R0 = np.minimum(np.min([him_r(GA, np.full(73, h)) for h in (-10., 0., 8.)], 0), 74); R0 = loop_(R0) + 5.5; neck_ring = lambda a: np.interp(wrap_(a), GA, R0); print('neck', R0[::9].round())
# the cravat goes up until it meets the jaw
HS = np.linspace(-20, 62, 83); JAWH = np.array([next((h for h in HS if him_r(a, h) > neck_ring(a) + 15), 62.) for a in GA]); JAWH = loop_(np.minimum(JAWH, 44)); print('jaw over the neck', JAWH[::6].round()); jaw = lambda a: np.interp(wrap_(a), GA, JAWH)
def hi_(fr): return np.minimum(jaw(fr) - 3, 24 + 12 * soft(.5, 1.5, fr) - 4 * soft(2., 2.8, fr))  # the upper edge of the cravat
LOWC = -60.
def outside(a, h):
    """how far out the cravat lies at a height"""
    fr = np.abs(wrap_(a)); h = np.asarray(h, float); return np.maximum(neck_ring(a) + 7 + .06 * np.maximum(hi_(fr) - h, 0), him_r(a, h) + 6 * soft(0, -25, h) + 4)
# ---- shirt: a band that stands inside the cravat and comes out above it along the jaw, in two points that end to either side of the chin
a = np.r_[np.linspace(.40, 1.1, 22)[:-1], np.linspace(1.1, 2 * np.pi - 1.1, 54), np.linspace(2 * np.pi - 1.1, 2 * np.pi - .40, 22)[1:]]; na = len(a); fr = np.minimum(a, 2 * np.pi - a); sg_ = np.where(a < np.pi, 1, -1); show = 7 + 15 * soft(2.0, 1.15, fr) - 5 * soft(.75, .42, fr); rows, nr = [], []; U_ = np.r_[np.linspace(0, .45, 5), np.linspace(.45, 1, 14)[1:]]
lowr = hi_(fr) - 22; top_h = hi_(fr) + show
for u_ in U_: h = lowr + (top_h - lowr) * u_; a_ = a - sg_ * .13 * soft(.9, .40, fr) * (1 - u_); stand_ = np.maximum(neck_ring(a_) + 1.5 + 5 * soft(.35, .9, u_), him_r(a_, h) + 3.4 + 2.2 * u_); rows.append((a_, stand_, h)); nr.append(out_(a_))
SR = np.stack([r[1] for r in rows]); SR = np.maximum(SR, gaussian_filter(SR, (1.6, 2.2), mode='nearest')); SR = np.maximum.accumulate(SR, 0) * .5 + SR * .5; V = np.stack([ring_(r[0], SR[i], r[2]) for i, r in enumerate(rows)]); n = np.stack(nr); W = NW * (1 - U_[:, None, None]) + NU_ * U_[:, None, None]; W = np.broadcast_to(W, V.shape[:2] + NW.shape).copy(); COLLAR = V; uv = np.stack([np.repeat((a * 66)[None], len(rows), 0), np.repeat(20 + U_[:, None] * 46, na, 1)], -1); piece('shirt', *skirt(V, W, n, uv, (1, 2, 3), 1.5)); inner = (a > .6) & (a < 2 * np.pi - .6)
# ---- the cravat: silk wound round twice, in soft folds that run a little aslant
a = np.linspace(-np.pi, np.pi, 121); fr = np.abs(a); hs = np.linspace(0, 1, 30); rows, nr = [], []
for g in hs:
    h = LOWC + (hi_(fr) - LOWC) * g; f_ = 1.5 * np.sin(g * 15 + 1.1 * np.sin(a * 2 + .6) + a * .8) + .9 * np.sin(g * 27 - a * 1.7 + 2.) + .8 * np.sin(a * 7 + g * 5) * soft(.9, .2, fr); edge_ = np.sqrt(np.clip(1 - (2 * np.clip(g, .5, 1) - 1) ** 6, 0, 1)); rows.append(ring_(a, np.maximum(outside(a, h), him_r(a, h) + 3) + f_ * (.3 + .7 * edge_) - 4. * (1 - edge_), h)); nr.append(out_(a))
rows.append(ring_(a, neck_ring(a) + 1., hi_(fr) - 3.)); nr.append(out_(a)); rows.append(ring_(a, neck_ring(a) + .5, hi_(fr) - 12.)); nr.append(out_(a)); V = np.stack(rows); V[:, -1] = V[:, 0]; v, t_ = grid(V); t_ = facing(v, t_, np.stack(nr).reshape(-1, 3)); N_ = normals(v, t_).reshape(V.shape); N_[:, 0] = N_[:, -1] = unit(N_[:, 0] + N_[:, -1]); uv = np.stack([np.repeat((a * 70)[None], len(rows), 0), np.r_[hs * 75, 78, 86][:, None] * np.ones(len(a))], -1); add('tie', v, t_, np.repeat(NW[None], len(v), 0), uv.reshape(-1, 2), None, N_.reshape(-1, 3)); CRAV = V
# the bow: two flat loops and two ends out of a small knot, close under the chin
kh = float(hi_(np.zeros(1))[0]) - 21; kr = float(outside(np.zeros(1), np.full(1, kh))[0]) + 3.5; about_ = lambda x, h, r: ring_(np.asarray(x) / (kr + 34), kr + np.asarray(r) - .0026 * np.asarray(x) ** 2, kh + np.asarray(h))
def puff(us, x, mid_h, half, thick, seed, tip=.35, pleat=1.):
    """a flat pillow of silk: along `us` from the knot outwards"""
    ang = np.linspace(0, 2 * np.pi, 37); ca, sa = np.cos(ang), np.sin(ang); P = []
    for k, u in enumerate(us):
        e = np.sign(ca) * np.abs(ca) ** .62; f = np.sign(sa) * np.abs(sa) ** .75; w_ = pleat * (.9 * np.sin(e * 7.5 + seed) + .6 * np.sin(e * 13 + seed * 2)) * (1 - .55 * u) * (sa > 0); P.append(about_(x[k] + tip * 6 * (e ** 2 - .5) * u, mid_h[k] + e * half[k], 3 + f * thick[k] + w_))
    V = np.stack(P); V[:, -1] = V[:, 0]; return V
def solid(V, uvx):
    v, t_ = grid(V); c = V.mean(1); n_ = unit((V - c[:, None]).reshape(-1, 3)); t_ = facing(v, t_, n_); N_ = normals(v, t_).reshape(V.shape); N_[:, 0] = N_[:, -1] = unit(N_[:, 0] + N_[:, -1]); k0 = len(v); end = V.shape[1]; caps = [(k0 - end + i, k0 - end + i + 1, k0) for i in range(end - 1)]; v = np.r_[v, V[-1].mean(0)[None]]; out = unit(V[-1].mean(0) - V[-3].mean(0)); cf = np.array(caps); cf = cf if (np.cross(v[cf[0, 1]] - v[cf[0, 0]], v[cf[0, 2]] - v[cf[0, 0]]) @ out) > 0 else cf[:, ::-1]; add('tie', v, np.r_[t_, cf], np.repeat(NW[None], len(v), 0), np.r_[np.stack([np.repeat(uvx[:, None], end, 1), np.repeat(np.linspace(0, 60, end)[None], len(V), 0)], -1).reshape(-1, 2), [[uvx[-1], 30]]], None, np.r_[N_.reshape(-1, 3), out[None]])
us = np.linspace(0, 1, 22)
for s in (1, -1):
    x = s * (3 + 64 * us ** .92 + (1.5 if s > 0 else 0)); half = np.interp(us, [0, .25, .6, .88, .97, 1], [7., 13, 20.5, 23, 21, 14]); thick = np.interp(us, [0, .2, .55, .9, 1], [4, 6.2, 6.8, 3.6, 1.0]); solid(puff(us, x, -3. * us + s * 1.6 * us - 9 * us ** 2, half, thick, 1.3 + s, .5), us * 50 + 200)  # a loop
    x = s * (2 + 50 * us); half = np.interp(us, [0, .4, .93, 1], [5, 9.5, 14, 12]); solid(puff(us, x, -7 - 27 * us ** 1.1, half, np.interp(us, [0, .4, .95, 1], [2.5, 2.4, 1.6, .6]), 3.3 - s, .2, .6) - fw * 3.2, us * 42 + 300)  # an end under it
u = np.linspace(-1, 1, 17); ang = np.linspace(0, 2 * np.pi, 33); V = np.stack([about_(np.sign(np.cos(ang)) * np.abs(np.cos(ang)) ** .7 * (7.6 - 1.2 * (1 - q_ * q_)), q_ * 9.2 - .5, 5.2 + np.sign(np.sin(ang)) * np.abs(np.sin(ang)) ** .7 * (5.4 * np.sqrt(1.02 - .55 * q_ * q_)) + .5 * np.sin(np.cos(ang) * 9 + q_ * 2) * (np.sin(ang) > 0)) for q_ in u]); V[:, -1] = V[:, 0]; solid(V, u * 9 + 400)
# ---- what lies over his chest, in even sheets: first the front of the shirt, then the waistcoat
fv = b['V0'].astype(float); ty = C7[1] + 8; tb = (fv[:, 1] > 900) & (fv[:, 1] < ty) & (np.abs(fv[:, 0]) < 175) & (fv[:, 2] < 35) & (BW[:, armk].sum(1) < .35); us_ = np.unique(BT[tb[BT].all(1)]); X = fv[us_]; Wb = BW[us_]; from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator; Zl_, Zn_, Wn_ = LinearNDInterpolator(X[:, :2], X[:, 2]), NearestNDInterpolator(X[:, :2], X[:, 2]), NearestNDInterpolator(X[:, :2], Wb)
def sheet_on(P, off, calm_=5.4):
    """places (rows, columns, x and y standing) laid over his chest `off` millimetres from it, then sat down"""
    SY, SX = P.shape[:2]; Zi = Zl_(P[..., 0], P[..., 1]); Zi = np.where(np.isnan(Zi), Zn_(P[..., 0], P[..., 1]), Zi); g_ = gaussian_filter(Zi, calm_, mode='nearest'); Zi = np.minimum(g_, Zi) * .7 + g_ * .3 - off; Pw = Wn_(P[..., 0], P[..., 1]); Pw = np.stack([gaussian_filter(Pw[..., k], calm_, mode='nearest') for k in range(Pw.shape[2])], -1); Pw /= Pw.sum(-1, keepdims=True); V0 = np.concatenate([P, Zi[..., None]], -1).reshape(-1, 3); return seat(V0, Pw.reshape(len(V0), -1)).reshape(SY, SX, 3), Pw
front_n = lambda V: normals(*(lambda v, t_: (v, facing(v, t_, np.repeat([[0, 0, -1.]], len(v), 0))))(*grid(V))).reshape(V.shape)
SY, SX = 64, 60; P = np.stack(np.meshgrid(np.linspace(-100, 100, SX), np.linspace(1225, C7[1] - 26, SY)), -1); P[..., 0] *= 1 - .12 * soft(1330, 1430, P[..., 1]); Vs, Pw = sheet_on(P, 3.2); ns_ = front_n(Vs); xx_, yy_ = P[..., 0], P[..., 1]; pleats = .8 * np.abs(np.sin(xx_ / 6.5)) * (np.abs(xx_) > 15) * (np.abs(xx_) < 62) + 1.1 * (np.abs(xx_) < 13); Vs = Vs + ns_ * (pleats + .8 * np.sin(yy_ / 31. + xx_ / 40.))[..., None]; v_, t_x = grid(Vs); t_x = facing(v_, t_x, ns_.reshape(-1, 3)); add('shirt', v_, t_x, Pw.reshape(len(v_), -1), P.reshape(-1, 2) + [500, 0]); SHIRTF = len(parts['shirt']) - 1
# the waistcoat: from side to side under the coat, its opening a long V with a narrow rolled collar, five small buttons, a straight lower edge with a small point
VT = C7[1] - 46; VH = 66.; VB = VT - VH; WLOW = 922.; neckx = lambda y: np.interp(y, [WLOW, VB - 1, VB, VB + .75 * VH, VT], [0, 0, 1.5, 20, 52.]); ny, nx = 96, 46; yv = np.r_[np.linspace(0, 1, 60) * (VB - WLOW) + WLOW, np.linspace(VB, VT, ny - 59)[1:]]; halves = []
for s in (1, -1):
    xs = np.linspace(0, 1, nx); x0 = neckx(yv) - np.where(s < 0, 11, -11) * soft(VB + 14, VB - 4, yv) * 1.; x1 = np.interp(yv, [WLOW, 1100, 1250, VT], [140, 146, 148, 112]); Px = x0[:, None] + (x1 - x0)[:, None] * xs[None]; low_ = np.maximum(0, WLOW + 30 - yv)[:, None] / 30; py = yv[:, None] + low_ * (10 * soft(0, 60, Px) - 9 * np.exp(-np.abs(Px) / 16)); P = np.stack([s * Px if s > 0 else -Px, py], -1)
    V, Pw = sheet_on(P, 7.4 + (1.6 if s < 0 else 0) + 5. * soft(1000, 950, P[..., 1]), (4, 3)); n = front_n(V); xx_, yy_ = P[..., 0], P[..., 1]; pull_ = .9 * np.sin((yy_ - 980) / 48 * 6.283) * np.exp(-np.abs(xx_) / 40) * soft(VB, VB - 30, yy_) + 1.2 * np.sin(yy_ / 17. + np.abs(xx_) / 30.) * soft(1080, 1000, yy_) * soft(10, 50, np.abs(xx_)); V = V + n * pull_[..., None]; uv = np.stack([xx_ + 500, yy_ - 900], -1); piece('velvet', *skirt(V, Pw, n, uv, (0, 2), 2.4)); halves.append((V, Pw, n, P))
    # its rolled collar, a fourth of a hand wide
    i0 = int(np.searchsorted(yv, VB - 6)); m_ = ny - i0; q_ = np.linspace(0, 1, 12); wide = np.interp(yv[i0:], [VB - 6, VB + .12 * VH, VB + .56 * VH, VB + .93 * VH, VT], [5, 16, 32, 37, 36]); ys_ = yv[i0:]; edge_x = np.maximum(neckx(ys_), .5) + (-3); X_ = edge_x[:, None] + wide[:, None] * q_[None]; P2 = np.stack([s * X_, ys_[:, None] - .30 * wide[:, None] * q_[None]], -1); V2, W2 = sheet_on(P2, 10.6, (3, 2)); n2 = front_n(V2); lift_ = 4.6 * np.exp(-(q_ / .26) ** 2) + 1.2; V2 = V2 + n2 * lift_[None, :, None]; back2 = V2[:, :1] - n2[:, :1] * np.array([2., 4.5, 7.5])[::-1][None, :, None] + np.array([s, 0, 0]) * np.array([1.6, .2, .1])[::-1][None, :, None] * 1.5; V2 = np.concatenate([back2, V2], 1); W2 = np.concatenate([np.repeat(W2[:, :1], 3, 1), W2], 1); n2 = np.concatenate([np.repeat(n2[:, :1], 3, 1), n2], 1); uv2 = np.stack([np.r_[-7, -5, -2, q_ * 38][None] + 700 + 0 * ys_[:, None], np.repeat((ys_ - 900)[:, None], 15, 1)], -1); piece('velvet', *skirt(V2, W2, n2, uv2, (3, 0), 2.4))
V, Pw, n, P = halves[1]  # its left front lies over the right one
WBUT = [int(np.argmin(np.linalg.norm(parts['velvet'][2][0] - V[np.unravel_index(np.argmin(np.hypot(P[..., 0] - 2.5, P[..., 1] - y_)), P.shape[:2])], axis=1))) for y_ in np.linspace(VB - 12, 948, 8)]  # where its buttons go, once it lies as it should
