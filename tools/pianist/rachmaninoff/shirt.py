# the shirt in the opening, its collar and the tie; run by tailor.py
hd = np.load(WORK + 'person.npz'); HV, HT = hd['head'].astype(float), hd['headt']
base, ax_, fw = bd.neck_frame(); rt = np.array([1., 0, 0]); NW = one('neck01', 1)[0] * .5 + one('spine01', 1)[0] * .5
# how thick he is all round, at heights along the neck: his own skin, and the shoulders and chest below it
BS = seat(b['V0'].astype(float), BW); sel_ = BW[:, armk].sum(1) < .4; PQ = np.r_[HV, BS[sel_]]; PN_ = np.r_[normals(HV, HT), normals(BS, BT)[sel_]]; q = PQ - base; hh, th, rr = q @ ax_, np.arctan2(q @ rt, q @ fw), np.hypot(q @ rt, q @ fw); ok_ = (np.abs(hh) < 95) & (rr < 170) & (((PN_ @ rt) * np.sin(th) + (PN_ @ fw) * np.cos(th)) > .1); hh, th, rr = hh[ok_], th[ok_], rr[ok_]
GA, GH = np.linspace(-np.pi, np.pi, 73), np.linspace(-70, 45, 47); GR = np.zeros((73, 47))
for i, a in enumerate(GA):
    dt = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi)
    for k, h in enumerate(GH): w = np.exp(-((hh - h) / 8) ** 2 - (dt / .20) ** 2) + 1e-12; GR[i, k] = (w * rr).sum() / w.sum()
GR = gaussian_filter(GR[:-1], (1.2, 1.2), mode=('wrap', 'nearest')); GR = np.r_[GR, GR[:1]]; from scipy.interpolate import RegularGridInterpolator; GI = RegularGridInterpolator((GA, GH), GR, bounds_error=False, fill_value=None)
wrap_ = lambda a: (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi
def him_r(a, h): a, h = np.broadcast_arrays(wrap_(a), np.clip(h, -70, 45)); return GI(np.stack([a, h], -1))
hi_ = bd.collar_top; R0 = np.minimum(him_r(GA, np.full(73, 14.)), 66); R0 = np.array([np.average(R0, weights=np.exp(-(wrap_(GA - a) / .3) ** 2)) for a in GA]) + 2.4  # where the collar is sewn on
RT = np.minimum(him_r(GA, hi_(np.abs(GA)) - 3), 66); RT = np.array([np.average(RT, weights=np.exp(-(wrap_(GA - a) / .25) ** 2)) for a in GA]) + 1.8; RT = R0 + (np.minimum(RT, R0 + 4) - R0) * soft(.35, 1.0, np.abs(GA))  # and at its top, where his neck leans forward in it
def neck_ring(a, u=0.): return np.interp(wrap_(a), GA, R0) * (1 - u) + np.interp(wrap_(a), GA, RT) * u
print('neck', R0[::9].round())
ring_ = lambda a, r, h: base + rt * (np.sin(a) * r)[..., None] + fw * (np.cos(a) * r)[..., None] + ax_ * np.asarray(h)[..., None]; out_ = lambda a: rt * np.sin(a)[..., None] + fw * np.cos(a)[..., None]
# the band, and the collar folded over it: low and close, open in front over the knot, with two long points
long_ = lambda fr: 38 + 30 * np.clip(1 - (fr - .02) / .86, 0, 1) ** 1.15
def outside(a, h):
    """how far out the fallen collar lies at a height"""
    fr = np.abs(wrap_(a)); return np.maximum(neck_ring(a, np.clip(h / hi_(fr), 0, 1)) + 5.2 + .10 * np.maximum(hi_(fr) - h, 0), him_r(a, h) + 6.5 + 2.5 * soft(1.2, .4, fr))
gap = .006; a = np.r_[np.linspace(gap, .9, 34)[:-1], np.linspace(.9, 2 * np.pi - .9, 60), np.linspace(2 * np.pi - .9, 2 * np.pi - gap, 34)[1:]]; na = len(a); fr = np.minimum(a, 2 * np.pi - a); hi = hi_(fr); Rn = neck_ring(a, 1.); rows, nr = [], []
for h in np.linspace(-16, 1, 7): u_ = (h + 16) / 17; rows.append(ring_(a, neck_ring(a, u_) + (0 if u_ > 0 else -2), hi * u_ - 16 * (1 - u_))); nr.append(-out_(a))
for g in (.25, .5, .75): rows.append(ring_(a, Rn + 2.3 * (1 - np.cos(g * np.pi)), hi + 2.6 * np.sin(g * np.pi))); nr.append(np.repeat(ax_[None], na, 0))
sg_ = np.where(a < np.pi, 1, -1)
# the fallen half is cut in one piece: from the fold it goes outwards in straight lines, as far as what lies under it asks for, and does not follow every bump
from scipy.ndimage import maximum_filter1d; S_ = np.linspace(0, 1, 18); DROP = long_(fr) - 1.6 * np.exp(-((fr - gap) / .03) ** 2); SWING = sg_ * .25 * np.exp(-((fr - .05) / .42) ** 2); need = np.stack([(outside(a + SWING * s, hi - DROP * s) - Rn - 4.6) / s for s in S_[4:]]).max(0); need = gaussian_filter1d(maximum_filter1d(np.maximum(need, 1.5), 7), 3.5)
at_back = soft(1.1, 1.6, fr)  # there the collar of the jacket lies close over it
for s in S_: a_ = a + SWING * s; rows.append(ring_(a_, (Rn + 4.6 + need * s + 1.2 * np.sin(np.pi * s)) * (1 - at_back) + np.minimum(Rn + 4.6 + need * s, outside(a_, hi - DROP * s) - .4) * at_back, hi - DROP * s)); nr.append(out_(a_))
V, n = np.stack(rows), np.stack(nr); m_ = np.zeros(V.shape[:2]); m_[12:, 1:-1] = (.1 + .9 * soft(.10, .34, fr))[None, 1:-1]  # the points stay points
for k in range(6): Q_ = V.copy(); Q_[1:-1, 1:-1] = (V[:-2, 1:-1] + V[2:, 1:-1] + V[1:-1, :-2] + V[1:-1, 2:]) / 4; Q_[-1, 1:-1] = (V[-1, :-2] + V[-1, 2:]) / 2 * .5 + V[-1, 1:-1] * .5; V = V + .5 * m_[..., None] * (Q_ - V)
W = np.broadcast_to(NW, V.shape[:2] + NW.shape).copy(); uv = np.stack([np.repeat((a * 66)[None], len(rows), 0), np.repeat(np.arange(len(rows))[:, None] * 4., na, 1)], -1); piece('shirt', *skirt(V, W, n, uv, (1, 2, 3), 1.6))
# a small button near each point holds it down
holds = []
for e_ in (0, -1):
    row_ = 10 + 14; c_ = np.linalg.norm(V[row_] - V[row_, e_], axis=1); c_ = int(np.argmin(np.abs(c_ - 9.5) + 1e3 * (np.arange(na) > na / 2 if e_ == 0 else np.arange(na) < na / 2))); q_ = V[row_, c_]; m_ = unit(np.cross(V[row_, c_ + 1] - V[row_, c_ - 1], V[row_ + 1, c_] - V[row_ - 1, c_])); m_ = m_ * np.sign(m_ @ n[row_, c_]); holds.append((q_, m_))
# the front of the shirt down to the belt: what lies a little off his chest, smoothed
fv = b['V0'].astype(float); tb = (fv[:, 1] > 1000) & (fv[:, 1] < C7[1] + 8) & (np.abs(fv[:, 0]) < 150) & (fv[:, 2] < 25) & (BW[:, armk].sum(1) < .3); Tb = BT[tb[BT].all(1)]; us = np.unique(Tb); X = fv[us]; Wb = BW[us]
SY, SX = 90, 66; P = np.stack(np.meshgrid(np.linspace(-132, 132, SX), np.linspace(1040, C7[1] - 22, SY)), -1); P[..., 0] *= 1 - .42 * soft(1360, 1500, P[..., 1]); from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
Zi = NearestNDInterpolator(X[:, :2], X[:, 2])(P[..., 0], P[..., 1]); Zl = LinearNDInterpolator(X[:, :2], X[:, 2])(P[..., 0], P[..., 1]); Zi = np.where(np.isnan(Zl), Zi, Zl); Zi = np.minimum(gaussian_filter(Zi, 5.4), Zi) - 7 + 4 * soft(1370, 1450, P[..., 1]); Pw = NearestNDInterpolator(X[:, :2], Wb)(P[..., 0], P[..., 1]); Pw = np.stack([gaussian_filter(Pw[..., k], 4.5) for k in range(Pw.shape[2])], -1); Pw /= Pw.sum(-1, keepdims=True); V0 = np.concatenate([P, Zi[..., None]], -1).reshape(-1, 3); Vs = seat(V0, Pw.reshape(len(V0), -1)).reshape(SY, SX, 3)
n = np.repeat(np.repeat(np.array([[[0, -.5, -.85]]]), SY, 0), SX, 1); vs_, ts_ = grid(Vs); ts_ = facing(vs_, ts_, n.reshape(-1, 3)); nn_ = normals(vs_, ts_).reshape(Vs.shape); inside = np.stack([gaussian_filter(Vs[..., k], 1.8) for k in range(3)], -1)
yy_, xx_ = P[..., 1], P[..., 0]; low_ = soft(1330, 1120, yy_); ruck = low_ * (2.1 * np.sin(yy_ / 15. + 1.4 * np.sin(xx_ / 34.) + 1.1) + 1.4 * np.sin(yy_ / 27. - xx_ / 41.)) + 1.3 * np.sin(xx_ / 24. + yy_ / 90.); Vs = inside + nn_ * (ruck + 1.0 * (np.abs(xx_) < 15))[..., None]; v_, t_x = grid(Vs); t_x = facing(v_, t_x, nn_.reshape(-1, 3)); add('shirt', v_, t_x, Pw.reshape(len(v_), -1), P.reshape(-1, 2) + [500, 0])
# the tie: a small knot between the points of the collar and a narrow blade that hangs from it down the front
def shut(V, t): N = normals(*[V.reshape(-1, 3), t]).reshape(V.shape); N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1]); return N.reshape(-1, 3)
kn = ring_(np.zeros(1), outside(np.zeros(1), np.full(1, 14.)) + 4.5, np.full(1, 17.5))[0]; mid_ = (Vs[:, SX // 2 - 1] + Vs[:, SX // 2])[::-1] / 2; Wm = Pw[::-1, SX // 2]; dn = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid_, axis=0), axis=1))]; nm = nn_[::-1, SX // 2]; start = np.interp(0, [0, 1], [0, 1]); i0 = int(np.argmin(np.linalg.norm(mid_ - kn, axis=1)))
kd = unit(mid_[min(i0 + 13, len(mid_) - 1)] - kn + 0); kd = unit(kd * .8 - ax_ * .35); kz = unit(fw - kd * (fw @ kd)); u = np.linspace(-1, 1, 19); ang = np.linspace(0, 2 * np.pi, 37); ca, sa = np.cos(ang), np.sin(ang); hw = np.interp(u, [-1, -.7, .7, 1], [13.4, 14.6, 9.6, 8.6]); dp = np.interp(u, [-1, -.75, 0, .8, 1], [5., 8., 8.4, 6.8, 5.]); wr_ = .45 * np.sin(u[:, None] * 5 + ca[None] * 2.4) - (sa[None] > 0) * (1.5 * np.exp(-((u[:, None] - .55 * ca[None] + .15) / .13) ** 2) + 1.0 * np.exp(-((u[:, None] + .75 * ca[None] - .45) / .12) ** 2))
KV = kn + rt * (np.sign(ca) * np.abs(ca) ** .8 * hw[:, None] + 1.2 * u[:, None])[..., None] + kd * ((u * 15.5)[:, None] + 0 * ca[None])[..., None] + kz * (np.sign(sa) * np.abs(sa) ** .8 * dp[:, None] + wr_)[..., None]; KV[:, -1] = KV[:, 0]; KV = np.concatenate([np.stack([KV[0].mean(0) + (KV[0] - KV[0].mean(0)) * q - kd * (2.2 * (1 - q * q)) for q in (.001, .5, .86)]), KV]); v, t = grid(KV); t = facing(v, t, unit(v - kn)); add('tie', v, t, np.repeat(NW[None], len(v), 0), np.stack([np.repeat(np.cumsum(np.r_[0, np.hypot(np.diff(ca) * 11, np.diff(sa) * 7)])[None], 22, 0), np.r_[-22, -19, -16, u * 15][:, None] + 0 * ca[None]], -1).reshape(-1, 2), None, shut(KV, t))
nu, nv = 80, 17; l_ = np.linspace(0, 1, nu); P0 = kn + kd * 13 - kz * 1.; lay_ = mid_[i0 + 4:] + nm[i0 + 4:] * 7.; path = np.r_[P0[None], (P0 + kd * 14)[None], lay_[6:]]; pu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; cs = CubicSpline(pu, path); L_ = min(pu[-1], 400.); s_u = l_ * L_; c_ = cs(s_u); c_ = np.stack([gaussian_filter1d(c_[:, k], 3, mode='nearest') for k in range(3)], 1); c_[0] = P0; tw = unit(np.gradient(c_, axis=0)); zn = np.cross(rt[None], tw); zn *= np.sign((zn @ kz))[:, None]; zn = unit(zn); half_ = np.interp(s_u, [0, 20, 60, 130, 400], [7.6, 12.5, 18., 25, 37]); vv = np.linspace(-1, 1, nv); dimple = -3.2 * np.exp(-(s_u / 38) ** 2)[:, None] * np.exp(-(vv / .38) ** 2)[None]; curl = (1.6 + 1.5 * np.exp(-(s_u / 60) ** 2))[:, None] * (1 - vv[None] ** 2)
TV = c_[:, None] + rt * (vv[None] * half_[:, None] + (2.5 * np.sin(s_u / 95.))[:, None])[..., None] + zn[:, None] * (curl + dimple + 1.8 + 5 * np.sin(np.pi * np.clip(s_u / 260, 0, 1))[:, None])[..., None]; WT = np.stack([np.interp(np.clip(s_u, 0, dn[-1] - dn[i0]) + dn[i0], dn, Wm[:, k]) for k in range(Wm.shape[1])], 1); kk = soft(0, 60, s_u)[:, None]; WT = NW[None] * (1 - kk) + WT * kk; WT = np.repeat(WT[:, None], nv, 1); piece('tie', *skirt(TV, WT, np.repeat(zn[:, None], nv, 1), np.stack([vv[None] * half_[:, None] + 60, np.repeat(s_u[:, None], nv, 1)], -1), (2, 3), 2.2))
for q_, m_ in holds: button(q_ + m_ * .5, m_, ax_, NW, 4.1, 'shirt')
