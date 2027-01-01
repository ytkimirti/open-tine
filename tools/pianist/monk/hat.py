"""His hat in Copenhagen: black felt, a crown about as tall as his forehead with a dent along the top and pinched in front, a wide ribbon with a flat bow on his left, a narrow brim curled up at the sides. Made round his own skull, in the space of the head (centimetres, x to his left, y up, z forwards). -> hat.npz"""
from common import *; from scipy.ndimage import gaussian_filter1d
h = np.load(WORK + 'head.npz'); SV = h['v']
# where it sits: the plane of the brim, low at the back; round it the hair keeps it a little off the skull
AT, TILT = np.array([0, 4.72, .35]), np.radians(-15.)
c, s = np.cos(TILT), np.sin(TILT); AX = np.array([[1, 0, 0], [0, c, s], [0, -s, c]]) @ rot([0, 0, 1], 1.6).T  # rows: his left, up out of the hat, forwards along the brim. The front is the higher end
M = 144; ph = np.linspace(0, 2 * np.pi, M, endpoint=False); q = (SV - AT) @ AX.T; near = np.abs(q[:, 1]) < .9; ear = (np.abs(SV[:, 0]) > 7.15) & (SV[:, 1] < 5.2); ring = q[near & ~ear]; an = np.arctan2(ring[:, 0], ring[:, 2]); rr = np.hypot(ring[:, 0], ring[:, 2])
R0 = np.array([rr[np.abs((an - a + np.pi) % (2 * np.pi) - np.pi) < .12].max() for a in ph]); R0 = gaussian_filter1d(R0, 5, mode='wrap'); R0 = (R0 + R0[(-np.arange(M)) % M]) / 2; R0 = R0 + .14 + .85 * soft(.5, -.3, np.cos(ph)) + .44 * np.abs(np.sin(ph)) ** 1.5; print('hat', 'wide', (R0[36] + R0[108]).round(1), 'long', (R0[0] + R0[72]).round(1))
side, fr = np.abs(np.sin(ph)), np.cos(ph); S_, C_ = np.sin(ph), np.cos(ph); parts = []
def grid(P, close=True):
    a, b = P.shape[:2]; i = np.arange(a - 1)[:, None] * b + np.arange(b); j = np.arange(a - 1)[:, None] * b + (np.arange(b) + 1) % b; i, j = (i, j) if close else (i[:, :-1], j[:, :-1]); i, j = i.ravel(), j.ravel(); return P.reshape(-1, 3), np.r_[np.c_[i, j, i + b], np.c_[j, j + b, i + b]]
def add(P, uv, tag, out, close=True):
    V, T = grid(P, close); cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (cr * out.reshape(-1, 3)[T[:, 0]]).sum() > 0 else T[:, ::-1]; parts.append((V, T, normals(V, T), uv.reshape(-1, 2), np.tile(np.array(tag, float), (len(V), 1))))
ringp = lambda r, y: np.stack([S_ * r, np.broadcast_to(y, r.shape), C_ * r], -1); H = 9.45 + .15 * C_ - .6 * np.abs(S_) ** 2.4  # how tall the crown is: a little more in front, less at the sides
def dents(P):
    """the crease along the top, and the two fingers' pinch in front"""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; up = soft(5.2, 9.0, y); along = soft(-8.6, -3.5, z) * soft(8.8, 5.5, z); P = P.copy(); P[..., 1] = y - up * .55 * np.exp(-(x / 2.3) ** 2) * along - up * .35 * np.exp(-((z - 7.6) / 2.2) ** 2) * np.exp(-(x / 2.) ** 2); pin = np.exp(-((np.abs(x) - 5.3) / 2.4) ** 2 - ((z - 6.6) / 2.6) ** 2) * soft(3.2, 8.2, y); P[..., 0] = P[..., 0] - np.sign(x) * .75 * pin; P[..., 2] = P[..., 2] - .25 * pin; return P
rows, out = [], []
TAPER = .055 * side ** 2 + .115 * np.clip(C_, 0, 1) ** 2 + .060 * np.clip(-C_, 0, 1) ** 2  # its sides stand almost straight, the front leans back
for t in np.linspace(0, 1, 15): r = R0 * (1 - TAPER * t ** 1.1); rows.append(ringp(r, t * (H - .85))); out.append(ringp(np.ones(M), 0))
top = R0 * (1 - TAPER)
for a in np.linspace(0, np.pi / 2, 9)[1:]: rows.append(ringp(top - .85 * (1 - np.cos(a)), (H - .85) + .85 * np.sin(a))); out.append(np.stack([S_ * np.cos(a), np.full(M, np.sin(a)), C_ * np.cos(a)], -1))
for t in np.linspace(1, 0, 15)[1:]: rows.append(ringp((top - .85) * max(t, .0005), H + (H.max() - H) * .75 * (1 - t * t) + .25 * (1 - t * t))); out.append(np.tile([0, 1., 0], (M, 1)))
P = dents(np.stack(rows)); h_ = np.clip(P[..., 1] / H.mean(), 0, 1); P[..., 1] += .06 * np.sin(3 * ph + 1.)[None] * np.linspace(0, 1, len(rows))[:, None]; give = h_ * (1 - .5 * h_) * (.10 * np.sin(2 * ph + 1.9 * h_ + .4) + .08 * np.sin(5 * ph - 2.6 * h_ + 1.)) * (np.arange(len(rows)) < 24)[:, None]; P[..., 0] += give * S_; P[..., 2] += give * C_;  # felt that has been worn is not turned on a lathe
L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 0], axis=0), axis=1))]; add(P, np.stack([np.repeat((ph * 85)[None], len(rows), 0), np.repeat(L[:, None] * 10, M, 1)], -1), (0, 0), np.stack(out)); crown = P
# the nap on top runs straight across and not to a point in the middle
V_, T_, N_, U_, G_ = parts.pop(); flat_ = T_.min(1) // M >= 23; parts.append((V_, T_[~flat_], N_, U_, G_)); ts_ = P[23:].reshape(-1, 3); parts.append((ts_, T_[flat_] - 23 * M, N_[23 * M:], ts_[:, [0, 2]] * 10 + [300, 400], G_[23 * M:]))
# the brim is a shallow dish, as Copenhagen's cameras show it: flat where it leaves the crown, then rolled up in one round curve, steep at the sides and the back, hardly in front, where it dips first. Seen from the front its ends are round, not pointed
LONG = 4.35 + .45 * np.clip(C_, 0, 1) ** 1.5 + .1 * np.clip(-C_, 0, 1); DROP = np.radians(-4 - 9 * np.clip(C_, 0, 1) ** 2); TURN = np.radians(26 + 62 * side ** 1.5 + 44 * np.clip(-C_, 0, 1) ** 1.5); k_ = np.linspace(0, 1, 61); th_ = DROP + (TURN - DROP) * np.clip((k_[:, None] - .30) / .70, 0, 1) ** 1.25; across_, up__ = [np.r_[np.zeros((1, M)), np.cumsum((f(th_)[1:] + f(th_)[:-1]) / 2, 0)] / 60 * LONG for f in (np.cos, np.sin)]; wavy = .09 * np.sin(2 * ph + .7) + .06 * np.sin(3 * ph + 2.)
def brim(k): i = int(np.clip(round(k * 60), 0, 60)); return R0 - .05 + across_[i], up__[i] + wavy * max(k, 0) ** 1.5
K = np.linspace(0, 1, 21); TH = .15; up_, lo_ = [], []
for k in K: r, y = brim(k); up_.append(ringp(r, y + TH)); lo_.append(ringp(r, y - TH))
up_, lo_ = np.stack(up_), np.stack(lo_); dr = unit(up_[-1] - up_[-2]); mid = (up_[-1] + lo_[-1]) / 2; nv = unit(np.cross(np.roll(mid, -1, 0) - np.roll(mid, 1, 0), dr)); nv *= np.sign(nv[:, 1:2]); edge = np.stack([mid + nv * TH * np.cos(a) + dr * TH * 1.1 * np.sin(a) for a in np.linspace(0, np.pi, 9)[1:-1]]); inside = np.stack([ringp(R0 * (1 - TAPER * (.35 * k) ** 1.1) - .07 - .12 * k, -TH + 3.0 * k) for k in np.linspace(0, 1, 5)[1:]])
B = np.concatenate([up_, edge, lo_[::-1]]); on = np.concatenate([np.tile([0, 1., 0], (len(K), M, 1)), np.repeat(dr[None], 7, 0), np.tile([0, -1., 0], (len(K), M, 1))]); bl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(B[:, 0], axis=0), axis=1))]; add(B, np.stack([np.repeat((ph * 85)[None], len(B), 0), np.repeat(-bl[:, None] * 10 - 20, M, 1)], -1), (0, 0), on)
I_ = np.concatenate([lo_[:1], inside]); add(I_, np.stack([np.repeat((ph * 80)[None], 5, 0), np.repeat(np.linspace(0, 32, 5)[:, None], M, 1)], -1), (1, 0), -np.repeat(ringp(np.ones(M), 0)[None], 5, 0))  # the leather inside
# the ribbon, and its bow on his left
def wall(a, y, o):
    """a place on the crown: how far round (0 in front, + to his left), how high, how far off it"""
    k = np.interp(np.mod(a, 2 * np.pi), np.r_[ph, 2 * np.pi], np.arange(M + 1)); i = np.floor(k).astype(int) % M; f = (k - np.floor(k))[..., None]; t = y / (H.mean() - .85) * 14; t = np.clip(t, 0, 13.99); j = np.floor(t).astype(int); g = (t - j)[..., None]; P_ = lambda ii, jj: crown[jj, ii % M]; p = (P_(i, j) * (1 - f) + P_(i + 1, j) * f) * (1 - g) + (P_(i, j + 1) * (1 - f) + P_(i + 1, j + 1) * f) * g; return p + np.stack([np.sin(a), 0 * a, np.cos(a)], -1) * np.asarray(o)[..., None]
hi = 3.3; ys = np.r_[.10, .12, .22, np.linspace(.5, hi - .4, 9), hi - .12, hi - .02, hi]; of = np.r_[0., .07, .11, np.full(9, .13), .11, .07, 0]; aa = np.repeat(ph[None], len(ys), 0); BP = wall(aa, np.repeat(ys[:, None], M, 1), np.repeat(of[:, None], M, 1)); add(BP, np.stack([aa * 85, np.repeat(ys[:, None] * 10, M, 1)], -1), (.5, 0), np.repeat(ringp(np.ones(M), 0)[None], len(ys), 0))
def flat(a0, a1, y0, y1, o, n=24, m=9, bulge=0.):
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); e = np.minimum(np.minimum(u, 1 - u) * 12, np.minimum(v, 1 - v) * 8).clip(0, 1); add(wall(a0 + (a1 - a0) * u, y0 + (y1 - y0) * v, .10 + (o - .10) * np.sqrt(e) + bulge * np.sin(np.pi * u) * np.sin(np.pi * v)), np.stack([(a0 + (a1 - a0) * u) * 85, (y0 + (y1 - y0) * v) * 10], -1), (.5, 0), np.stack([np.sin(a0 + (a1 - a0) * u), 0 * u, np.cos(a0 + (a1 - a0) * u)], -1), False)
W90 = np.pi / 2; flat(W90 - .30, W90 + .34, .22, hi - .15, .24, bulge=.05); flat(W90 - .21, W90 + .25, .40, hi - .32, .36, bulge=.06); flat(W90 - .05, W90 + .06, .12, hi - .05, .50, 12)
V, T, N, UV, TAG = [], [], [], [], []; o = 0
for v, t, n, u, g in parts: V.append(v @ AX + AT); T.append(t + o); N.append(n @ AX); UV.append(u); TAG.append(g); o += len(v)
np.savez_compressed(WORK + 'hat.npz', v=np.concatenate(V), t=np.concatenate(T), n=np.concatenate(N), uv=np.concatenate(UV), tag=np.concatenate(TAG), at=AT, ax=AX, r0=R0, ph=ph, h=H); print('hat points', o)
