"""Everything a tailor adds to the draped cloth: turned edges, collar and lapels, sleeve ends, pockets, buttons. Shirt and tie are in shirt.py. All in the seated pose. -> clothes.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree; import scipy.sparse as sp; from scipy.interpolate import CubicSpline; from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; R1, P1 = bd.pose(1.); J = P1.copy(); P1 = P1 - np.einsum('bij,bj->bi', R1, A0); BW = b['W'].astype(float); BF = b['F']; BT = np.r_[BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]; BT = BT[(BT[:, 0] != BT[:, 1]) & (BT[:, 1] != BT[:, 2]) & (BT[:, 0] != BT[:, 2])]
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1); at = lambda n: J[name.index(n)]; one = lambda n, k: np.eye(len(name))[np.full(k, name.index(n))]
def loops(T):
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = {(a, b_) for a, b_ in e.tolist()}; nx = {a: b_ for a, b_ in k if (b_, a) not in k}; out = []
    while nx:
        s, n = nx.popitem(); L = [s]
        while n != s and n in nx: L.append(n); n = nx.pop(n)
        out.append(np.array(L))
    return out
class Cloth:
    def __init__(s, file):
        d = np.load(WORK + file + '.npz'); s.f = d['f']; s.w = d['w'].astype(float); s.rest = d['rest'] - [0, 0, 972.]; s.v = d['v'].astype(float); s.L = around(s.f, len(s.v)); edge = np.unique(np.concatenate(loops(s.f))); m = np.ones(len(s.v)); m[edge] = 0
        for k in range(3): s.v += m[:, None] * (.5 if k % 2 == 0 else -.52) * (s.L @ s.v - s.v)  # takes the jitter of the points out, not the folds
        s.n = normals(s.v, s.f); s.edge = edge; q = s.v.copy()
        for _ in range(14): q += .6 * m[:, None] * (s.L @ q - q)
        q += s.n * np.maximum(0, ((s.v - q) * s.n).sum(1))[:, None] * .6; s.smooth = q; s.sn = normals(q, s.f); s.w = s.L @ (s.L @ s.w)
    def tri(s, V, P, ok=None, k=24):
        """the nearest place on the cloth lying as V: triangle and shares"""
        T = s.f if ok is None else s.f[ok]; c = V[T].mean(1); _, i = cKDTree(c).query(P, k=k); best = np.full(len(P), 1e18); tr = np.zeros((len(P), 3), int); ba = np.zeros((len(P), 3))
        for j in range(k):
            t = T[i[:, j]]; a, e1, e2 = V[t[:, 0]], V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]; q = P - a; d00, d01, d11, d20, d21 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1), (q * e1).sum(1), (q * e2).sum(1); den = d00 * d11 - d01 ** 2 + 1e-12; v = np.clip((d11 * d20 - d01 * d21) / den, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / den, 0, 1); o = np.maximum(1, v + w); v, w = v / o, w / o; B = np.stack([1 - v - w, v, w], 1); r = ((V[t] * B[..., None]).sum(1) - P); r = (r * r).sum(1); m = r < best; best[m] = r[m]; tr[m] = t[m]; ba[m] = B[m]
        return tr, ba
    def lay(s, tr, ba, h): g = lambda a: (a[tr] * ba[..., None]).sum(1); n = unit(g(s.sn)); p, q = g(s.smooth), g(s.v); up = np.maximum(((q - p) * n).sum(1), 0); return p + n * (h + up)[:, None], g(s.w)
def grid(P):  # points (a, b, 3) to a sheet
    a, c = P.shape[:2]; i = (np.arange(a - 1)[:, None] * c + np.arange(c - 1)).ravel(); return P.reshape(-1, P.shape[-1]), np.r_[np.c_[i, i + 1, i + c], np.c_[i + 1, i + c + 1, i + c]]
def facing(V, T, n):  # turned so that it faces along n
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); return T if (c * n[T[:, 0]]).sum() > 0 else T[:, ::-1]
parts = {}
def add(kind, V, T, W, uv, tag=None, N=None):
    n = len(V); parts.setdefault(kind, []).append((V, T, W, uv, np.zeros((n, 2)) if tag is None else tag, normals(V, T) if N is None else N))
calm = lambda o: unit(o + np.roll(o, 1, 0) + np.roll(o, -1, 0))
def roll(c, L, thick=2.6, deep=16.):
    """a turned edge: the cloth goes round and a little way back inside"""
    p, n = c.v[L], c.n[L]; t = unit(calm(np.roll(p, -1, 0) - np.roll(p, 1, 0))); n = unit(calm(calm(n)) if np.ptp(p, 0).max() < 130 else n); out = np.cross(t, n); inn = -out; out *= np.sign((out * (p - (c.L @ c.v)[L])).sum(1).mean());  out = calm(calm(calm(out))); bend = np.degrees(np.arccos(np.clip((unit(p - np.roll(p, 2, 0)) * unit(np.roll(p, -2, 0) - p)).sum(1), -1, 1))); bend = maximum_filter(bend, 7, mode='wrap'); in_ = np.maximum(soft(40, 15, bend), .08)[:, None]; rows = [(0, 0), (.9, -.35), (1.25, -1.3), (.9, -2.25), (0, -thick), (-4, -thick - .2), (-deep, -thick - .6)]; flat_ = 1 - getattr(c, 'sewn', np.zeros(len(c.v)))[L][:, None]; P = np.stack([p + (out * (a * in_ if a < 0 else a) + n * h) * flat_ for a, h in rows], 1); WR = np.repeat(c.w[L][:, None], len(rows), 1)
    # what is turned in lies along the inside of the cloth, fold for fold, and is hung as the cloth there: it cannot come through to the outside
    r_ = c.rest[L]; tr_, ba_ = c.tri(c.v, p - out * 9 * in_, None, 12); rin = (c.rest[tr_] * ba_[..., None]).sum(1) - r_; rin = unit(calm(calm(rin))); far_ = np.linalg.norm((c.rest[tr_] * ba_[..., None]).sum(1) - r_, axis=1) > 40
    for k_, (a, h) in enumerate(rows):
        if a < -1: tr_, ba_ = c.tri(c.rest, r_ - rin * a * in_ * .9, None, 12); g_ = lambda q: (q[tr_] * ba_[..., None]).sum(1); P[:, k_] = np.where((flat_ > 0) & ~far_[:, None], g_(c.v) + unit(g_(c.n)) * (h - .5), P[:, k_]); WR[:, k_] = np.where(far_[:, None], WR[:, k_], g_(c.w))
    P = np.concatenate([P, P[:1]]); V, T = grid(P); nn = np.concatenate([np.repeat(np.concatenate([n, n[:1]])[:, None], len(rows), 1)]).reshape(-1, 3).copy(); m = len(rows); T = T[:]; 
    s = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); first = np.arange(len(T)) % (m - 1) == 0; T = T if (s[first] * (nn[T[first][:, 0]] + 0 * nn[T[first][:, 0]])).sum() + (s[first] * np.repeat(np.concatenate([out, out[:1]])[:, None], m, 1).reshape(-1, 3)[T[first][:, 0]]).sum() > 0 else T[:, ::-1]
    N = normals(V, T).reshape(-1, m, 3); N[-1] = N[0] = unit(N[0] + N[-1]); N[:, 0] = np.concatenate([n, n[:1]]); W = np.concatenate([WR, WR[:1]]).reshape(-1, c.w.shape[1]); return V, T, W, N.reshape(-1, 3), np.tile(np.array([0, 0, 0, 0, 0, .5, 1.]), len(L) + 1)
def cloth_uv(c, arms):
    """places on the cloth in millimetres: round the trunk from the middle of the back, or round and along a sleeve"""
    r = c.rest; x = np.arctan2(r[:, 0], r[:, 2] + 40) * 190; return np.stack([x, r[:, 1]], 1)
def sheet(P_rest, H, kind='jacket', where=None, thick=2.4, uv=None, close=False):
    """a piece of cloth laid on the jacket: rest-pose places (a, b, 3), heights over it; its outer borders are turned under"""
    a, c = P_rest.shape[:2]; tr, ba = j.tri(j.rest, P_rest.reshape(-1, 3), where); V, W = j.lay(tr, ba, H.ravel()); n = unit((j.sn[tr] * ba[..., None]).sum(1)); return V.reshape(a, c, 3), W.reshape(a, c, -1), n.reshape(a, c, 3)
def skirt(V, W, n, uv, sides, thick=2.2):
    """adds a rounded border along the given sides of a sheet: 0 first row, 1 last row, 2 first column, 3 last column"""
    def ext(V, W, n, uv):  # beyond the last row
        d = unit(V[-1] - V[-2]); r = [(.55, -.25), (.8, -.8), (.55, -thick * .75), (-.4, -thick)]; return np.r_[V, np.stack([V[-1] + d * x + n[-1] * y for x, y in r])], np.r_[W, np.repeat(W[-1:], 4, 0)], np.r_[n, np.repeat(n[-1:], 4, 0)], np.r_[uv, np.stack([uv[-1] + [0, .1 * (i + 1)] for i in range(4)])]
    f = lambda a, k: a if k == 1 else a[::-1] if k == 0 else a.transpose(1, 0, 2) if k == 3 else a.transpose(1, 0, 2)[::-1]; g = lambda a, k: a if k == 1 else a[::-1] if k == 0 else a.transpose(1, 0, 2) if k == 3 else a[::-1].transpose(1, 0, 2)
    for k in sides: q = ext(*[f(a, k) for a in (V, W, n, uv)]); V, W, n, uv = [g(a, k) for a in q]
    return V, W, n, uv
def piece(kind, V, W, n, uv, tag=(1, 0)): v, t = grid(V); t = facing(v, t, n.reshape(-1, 3)); add(kind, v, t, W.reshape(len(v), -1), uv.reshape(-1, 2), np.tile(np.array(tag, float), (len(v), 1)))
def button(p, n, up, w, r=10.5, kind='horn'):
    n = unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x); prof = [(0, 1.7), (.30, 1.7), (.62, 1.8), (.74, 2.5), (.88, 2.75), (.98, 2.2), (1, 1.2), (.86, .1)]; a = np.linspace(0, 2 * np.pi, 28, endpoint=False); R_ = np.stack([np.stack([np.cos(a) * q * r, np.sin(a) * q * r, np.full(28, h)], 1) for q, h in prof]); R_ = np.concatenate([R_, R_[:, :1]], 1); V, T = grid(R_); V3 = p + V @ np.stack([x, y, n]); T = facing(V3, T, unit(V3 - p + n * 2)); add(kind, V3, T, np.repeat(w[None], len(V3), 0), V[:, :2])
# ======== jacket
j = Cloth('jacket'); cut_ = np.load(WORK + 'cut.npz'); TOP, LOW, HEM = float(cut_['TOP']), float(cut_['LOW']), float(cut_['HEM']); C7 = A0[name.index('neck01')]
armk = [i for i, n in enumerate(name) if 'upperarm' in n or 'lowerarm' in n]; arm = j.w[:, armk].sum(1); s_ = np.sign(j.rest[:, 0]); trunk = arm < .5; ax = {}
for s in 'RL': ax[s] = (A0[name.index('upperarm01.' + s)], A0[name.index('lowerarm01.' + s)], b['wrist0'][0 if s == 'L' else 1])
def sleeve_uv(p, s):  # round the arm (0 at the back of the elbow) and along it from the shoulder
    a, e, w = ax[s]; d1, d2 = unit(e - a), unit(w - e); l1 = np.linalg.norm(e - a); t = (p - a) @ d1; far = t > l1; q = np.where(far[:, None], p - e, p - a); d = np.where(far[:, None], d2, d1); al = (q * d).sum(1); rad = q - d * al[:, None]; bk = np.array([0, 0, 1.]); bk = unit(bk - d * (d @ bk)[:, None]); sd = np.cross(d, bk); return np.stack([np.arctan2((rad * sd).sum(1), (rad * bk).sum(1)) * 62, al + np.where(far, l1, 0)], 1)
def press(c, m, n, k0=.5, k1=-.515):
    keep_ = np.ones(len(c.v)); keep_[c.edge] = 0; D_ = c.v
    for k in range(n): D_ = D_ + (keep_ * m)[:, None] * (k0 if k % 2 == 0 else k1) * (c.L @ D_ - D_)
    for l_ in loops(c.f):
        q_ = D_[l_]
        for k in range(n): q_ = q_ + m[l_][:, None] * (k0 if k % 2 == 0 else k1) * ((np.roll(q_, 1, 0) + np.roll(q_, -1, 0)) / 2 - q_)
        D_[l_] = q_
    for k in range(6): D_ = D_ + (keep_ * m)[:, None] * (.5 if k % 2 == 0 else -.51) * (c.L @ D_ - D_)
    c.v = D_; c.n = normals(c.v, c.f)
# ---- the ends of the sleeves: straight on from the arm to a round opening that lets a finger's breadth of shirt cuff be seen (its shape is in src/scene/sleeve.ts, in the frame of the hand)
ALONG = unit(np.array([-.164, -.082, 1.])); OPEN = 33.
def hand(s):
    """from him to the frame of a hand, and back; the right hand is the left one mirrored"""
    m = np.array([1 if s == 'L' else -1, 1, 1.]); w = b['wrist'][0 if s == 'L' else 1] * m; Q = between(ALONG, at('lowerarm01.' + s) * m - w); return lambda p: (p * m - w) @ Q * bd.K, lambda q: (w + q @ Q.T / bd.K) * m  # the hand is as large as life
def round_sleeve(z, a, more=0.): t = z - OPEN; return np.stack([-1.1 - .164 * (z - 4) + np.cos(a) * (39.5 + .10 * t + more), -5.2 - .082 * (z - 4) + np.sin(a) * (32.8 + .11 * t + more), z], -1)
for s in 'RL':
    to, back_ = hand(s); lo = np.where((j.w[:, name.index('lowerarm01.' + s)] > .5))[0]; q = to(j.v[lo]); lo, q = lo[q[:, 2] < 130], q[q[:, 2] < 130]; on = np.isin(lo, j.edge); turn_ = np.arctan2(q[:, 1] + 5 + .082 * q[:, 2], q[:, 0] + 1 + .164 * q[:, 2]); o_ = np.argsort(turn_[on]); rim = np.interp(turn_, turn_[on][o_], q[on, 2][o_], period=2 * np.pi); q[:, 2] = np.maximum(q[:, 2] + (OPEN - rim) * np.exp(-np.maximum(q[:, 2] - rim, 0) / 30), OPEN + .3); q[on, 2] = OPEN; c_ = round_sleeve(q[:, 2], np.pi / 2) * [1, 0, 1]; c_[:, 1] = -5.2 - .082 * (q[:, 2] - 4)
    a = np.arctan2((q[:, 1] - c_[:, 1]) / 32.8, (q[:, 0] - c_[:, 0]) / 39.5); t = soft(118, 48, q[:, 2])[:, None]; j.v[lo] = back_(q * (1 - t) + round_sleeve(q[:, 2], a) * t)
    for l_ in loops(j.f):
        if not np.isin(l_, lo).all(): continue
        q = to(j.v[l_]); a = np.unwrap(np.arctan2((q[:, 1] + 7.1) / 32.8, (q[:, 0] + 5) / 39.5)); g_ = np.sign(a[-1] - a[0]); a = g_ * np.maximum.accumulate(g_ * a + np.arange(len(a)) * 1e-4); a = np.minimum(g_ * a, g_ * a[0] + 2 * np.pi - .02) * g_; j.v[l_] = back_(round_sleeve(np.full(len(a), OPEN), a))  # no point of the rim behind the one before it
j.n = normals(j.v, j.f)
# ---- the back falls from the waist to the chair in one line and its hem hangs there; cloth left to itself puffs out over the belt and turns in under him, like a pullover. Round to the side seams, where the folds of his lap begin
fi_ = np.arctan2(j.rest[:, 0], j.rest[:, 2] + 40); lo_ = np.where((arm < .3) & (j.rest[:, 1] < 1112) & (np.abs(fi_) < 1.9))[0]; C_ = np.array([j.v[lo_, 0].mean(), 880.]); pf, pr, ph = fi_[lo_], j.rest[lo_, 1], j.v[lo_]; az = np.arctan2(ph[:, 0] - C_[0], ph[:, 2] - C_[1]); ra = np.hypot(ph[:, 0] - C_[0], ph[:, 2] - C_[1]); G_ = np.linspace(-1.9, 1.9, 58)
def round_(m, q, f=np.mean): g = np.array([f(q[m & (np.abs(pf - a) < w_)]) for a in G_ for w_ in [max(.05, np.sort(np.abs(pf[m] - a))[12] + 1e-6)]]); return np.interp(pf, G_, gaussian_filter1d(g, 2.2, mode='nearest'))
hi_row, lo_row = (pr > 1076), (pr < 1000); aT, rT, yT = (round_(hi_row, q) for q in (az, ra, ph[:, 1])); aH = round_(lo_row, az); rH = np.maximum(round_(lo_row, ra, lambda q: np.percentile(q, 90)), rT) + 1.5; u_ = np.clip((1094 - pr) / (1094 - HEM), -.07, 1); hem_ = float(np.load(WORK + 'trousers.npz')['seat']) + 5
k_ = np.clip(u_, 0, 1); R_ = rT + (rH - rT) * (1 - (1 - k_) ** 2.2) + 1.6 * k_ * np.sin(pf * 11 + .7); A_ = aT + (aH - aT) * k_; Y_ = yT + (hem_ - yT) * u_; new_ = np.stack([C_[0] + np.sin(A_) * R_, Y_, C_[1] + np.cos(A_) * R_], 1); w_ = (soft(1.5, .85, np.abs(pf)) * soft(1108, 1060, pr))[:, None]; old_ = j.v.copy(); j.v[lo_] = ph * (1 - w_ * .9) + new_ * w_ * .9; print('back hung', np.linalg.norm(j.v - old_, axis=1).max().round(), 'hem at', round(hem_)); j.n = normals(j.v, j.f)
# ---- free edges ironed: the fronts below the button and the hem
D0 = cKDTree(j.rest[j.edge[(arm[j.edge] < .3) & (j.rest[j.edge, 1] < LOW + 5)]]).query(j.rest)[0]; press(j, soft(70, 15, D0) * (arm < .3), 26)
e_ = j.edge[(j.rest[j.edge, 2] > 20) & (np.abs(j.rest[j.edge, 0]) < 9) & (j.rest[j.edge, 1] > HEM + 3) & (j.rest[j.edge, 1] < 960)]; el, er = e_[j.rest[e_, 0] < 0], e_[j.rest[e_, 0] >= 0]; el, er = el[np.argsort(j.rest[el, 1])], er[np.argsort(j.rest[er, 1])]; sewn = np.zeros(len(j.v)); mv = np.zeros((len(j.v), 3)); print('vent', len(el), len(er))
at_ = lambda e, y_: np.stack([np.interp(y_, j.rest[e, 1], j.v[e][:, c]) for c in range(3)], 1)
for a_, o_ in ((el, er), (er, el)): mv[a_] = (at_(o_, j.rest[a_, 1]) - j.v[a_]) / 2 + (np.array([1.6, 0, 0]) - j.n[a_] * .3 if a_ is el else 0); sewn[a_] = 1  # one side a little under the other: no light comes through
for k in range(60): mv = np.where(sewn[:, None] > 0, mv, j.L @ mv)
j.v = j.v + mv; j.n = normals(j.v, j.f)
for a_, o_ in ((el, er), (er, el)): n_ = np.stack([np.interp(j.rest[a_, 1], j.rest[o_, 1], j.n[o_][:, c]) for c in range(3)], 1); mv[a_] = n_
for a_ in (el, er): j.n[a_] = unit(j.n[a_] + mv[a_])
NV_ = {i: j.n[i].copy() for i in e_}
# ---- the skirts lie on the trousers and go where they go: a little above them everywhere, and hung on the same bones where the two are close
under = Cloth('trousers'); him = seat(b['V0'].astype(float), BW)
def inside_out(c, T, ok, ND=70, cell=2.5, lim=.4):
    out_ = c.v.copy()
    for _ in range(60): out_ = c.L @ out_
    out_ = unit(normals(out_, T)[T].sum(1))
    i = np.arange(ND) + .5; e_ = 1 - 1.25 * i / ND; g = np.pi * (1 + 5 ** .5) * i; s_ = np.sqrt(1 - e_ ** 2); D = np.stack([s_ * np.cos(g), e_, s_ * np.sin(g)], 1); bad = np.zeros(len(c.v)); fn = np.cross(c.v[T[:, 1]] - c.v[T[:, 0]], c.v[T[:, 2]] - c.v[T[:, 0]]); good = ok[T].all(1); O_ = np.r_[c.v, under.v, him]; OT = np.r_[T, under.f + len(c.v), BT + len(c.v) + len(under.v)].astype(np.int32)
    for d in D:
        x = unit(np.cross(d, [.3, .9, .2])); y = np.cross(d, x); q = np.stack([O_ @ x, O_ @ y, -(O_ @ d)], 1); lo = q[:, :2].min(0) - cell; S = np.ceil((q[:, :2].max(0) - lo) / cell).astype(int) + 2; _, id_, _ = raster(np.c_[(q[:, :2] - lo) / cell, q[:, 2]], OT, S[1], S[0]); seen = np.bincount(id_[id_ >= 0].ravel(), minlength=len(OT))[:len(T)]; k = (seen > 0) & good & ((fn @ d) < -.15 * np.linalg.norm(fn, axis=1)) & (out_ @ d > lim); np.add.at(bad, T[k].ravel(), np.repeat(seen[k], 3))
    return bad
near = cKDTree(under.v)
def above(v): d_, i_ = near.query(v, k=3); n_ = unit(under.n[i_].mean(1)); return ((v - under.v[i_].mean(1)) * n_).sum(1), n_, d_[:, 0], i_, unit(1 / (d_ + 1.))
skirts = np.maximum(soft(1010, 950, j.rest[:, 1]), soft(1230, 1130, j.rest[:, 1]) * soft(20, -20, j.rest[:, 2])) * (arm < .3)
for k in range(10):
    h_, n_, d_, _, _ = above(j.v); push = skirts * np.where((d_ < 45) & (h_ > -40), np.clip(5 - h_, 0, 8), 0)
    if k == 0: print('skirts under the trousers', int((push > 5).sum()))
    push = np.maximum(push, j.L @ push); j.v = j.v + n_ * (push * .6)[:, None]
h_, n_, d_, i_, g_ = above(j.v); g_ = g_ / g_.sum(1, keepdims=True); mix_ = skirts * soft(60, 25, d_); W_ = (under.w[i_] * g_[..., None]).sum(1); print('left', int(((h_ < 0) & (d_ < 45) & (skirts > .5)).sum()))
for k in range(25): mix_ = j.L @ mix_; W_ = j.L @ W_
j.w = j.w * (1 - mix_[:, None]) + W_ * mix_[:, None]; j.n = normals(j.v, j.f)
# where a fold has gone through itself the inside of the cloth shows from outside: there it is smoothed until it does not
look_ = (arm < .3) & (j.rest[:, 1] < 1300) & (j.rest[:, 1] > HEM + 70) & (np.abs(j.rest[:, 0]) > 60)
for k in range(9):
    bad = inside_out(j, j.f, look_); print('inside out', int(bad.sum()), end=' ')
    if bad.sum() < 60: break
    m_ = (bad > 2).astype(float)
    for _ in range(2): m_ = np.maximum(m_, .92 * (j.L @ m_ > .02))
    for _ in range(3): m_ = j.L @ m_
    m_[j.edge] = 0
    for _ in range(8): j.v = j.v + (m_ * .7)[:, None] * (j.L @ j.v - j.v)
    j.n = normals(j.v, j.f)
print()
# deep in the folds of his lap too, where "out" cannot be told from the cloth round it: there any inside that shows is wrong
lapf = (arm < .3) & (j.rest[:, 1] < 1160) & (j.rest[:, 1] > HEM + 90) & (np.abs(j.rest[:, 0]) > 75) & (j.rest[:, 2] < 90)
for k in range(14):
    bad = inside_out(j, j.f, lapf, lim=-2.); print('in the lap', int(bad.sum()), end=' ')
    if bad.sum() < 60: break
    m_ = (bad > 1).astype(float)
    for _ in range(3): m_ = np.maximum(m_, .94 * (j.L @ m_ > .02))
    for _ in range(4): m_ = j.L @ m_
    m_[j.edge] = 0
    for _ in range(14): j.v = j.v + (m_ * .8)[:, None] * (j.L @ j.v - j.v)
    for _ in range(3): h_, n_, d_, _, _ = above(j.v); push = np.where((m_ > .02) & (d_ < 45) & (h_ > -40), np.clip(4 - h_, 0, 8), 0); push = np.maximum(push, j.L @ push); j.v = j.v + n_ * (push * .6)[:, None]
    j.n = normals(j.v, j.f)
print()
j.n = normals(j.v, j.f)
# the two sides of the vent hang on the same bones and lie together again after all that
wat_ = lambda e, y_: np.stack([np.interp(y_, j.rest[e, 1], j.w[e][:, c]) for c in range(j.w.shape[1])], 1); nw_, np0 = {}, {}
for n_, a_, o_ in (('l', el, er), ('r', er, el)): nw_[n_] = (wat_(o_, j.rest[a_, 1]) + j.w[a_]) / 2; np0[n_] = (at_(o_, j.rest[a_, 1]) - j.v[a_]) / 2 + (np.array([1.6, 0, 0]) - j.n[a_] * .3 if n_ == 'l' else 0)
mv = np.zeros_like(j.v); mv[el], mv[er] = np0['l'], np0['r']; by_ = soft(70, 10, cKDTree(j.rest[np.r_[el, er]]).query(j.rest)[0])[:, None]; fix_ = np.zeros(len(j.v), bool); fix_[el] = fix_[er] = True
for k in range(40): j.w[el], j.w[er] = nw_['l'], nw_['r']; j.w = j.w * (1 - by_) + (j.L @ j.w) * by_; mv = np.where(fix_[:, None], mv, (j.L @ mv) * .97)
j.w[el], j.w[er] = nw_['l'], nw_['r']; j.v = j.v + mv; j.n = normals(j.v, j.f)
# ---- how far every point is from where the sleeve is set in, millimetres. The sleeve head stands up a little behind that seam
ft = j.f; am_ = arm.copy()
for _ in range(14): am_ = .4 * am_ + .6 * (j.L @ am_)
e_ = np.unique(np.sort(np.r_[ft[:, :2], ft[:, 1:], ft[:, [0, 2]]], 1), axis=0); x_ = (am_[e_[:, 0]] - .5) * (am_[e_[:, 1]] - .5) < 0; e_ = e_[x_]; k_ = ((.5 - am_[e_[:, 0]]) / (am_[e_[:, 1]] - am_[e_[:, 0]]))[:, None]; line = j.rest[e_[:, 0]] * (1 - k_) + j.rest[e_[:, 1]] * k_; dd, i_ = cKDTree(line).query(j.rest, k=3); seamd = np.clip(np.where(dd[:, 0] < 1, 0, dd[:, 0]) * np.sign(am_ - .5), -39, 39)
for _ in range(3): seamd = .5 * seamd + .5 * (j.L @ seamd)
top_ = soft(1395, 1450, j.rest[:, 1]); j.v = j.v + j.n * (top_ * (3.4 * np.exp(-((seamd - 13) / 10) ** 2) - 1.2 * np.exp(-((seamd + 3) / 7) ** 2)))[:, None]
exec(open(__file__.replace('tailor.py', 'shirt.py')).read())
# ---- collar and lapels, one line from button to button round his neck: up the edge of the opening, then where the collar folds over, close to the collar of the shirt
LP = loops(ft); L = max((l for l in LP if j.rest[l][:, 1].max() > 1500), key=len); r = j.rest[L]; ok = (r[:, 1] > max(TOP + 1, r[:, 1].min() + .5)) & (r[:, 2] < 200); k0 = np.where(ok & ~np.roll(ok, 1))[0]; k0 = max(k0, key=lambda k: np.argmin(np.roll(ok, -k)) if not np.roll(ok, -k).all() else len(ok)); L = np.roll(L, -k0); L = L[:np.argmin(ok[(np.arange(len(L)) + k0) % len(L)])]
if j.rest[L[0], 0] < 0: L = L[::-1]  # from his right to his left
# They go on under that: a double-breasted front crosses high, and its lapels roll open down to the upper buttons. So the line starts there, on the front of the other side
EDGE_, ROLL = 80., 1192.; fr = np.where((j.w[ft][:, :, armk].sum(2).max(1) < .6) & (j.rest[ft][:, :, 2].mean(1) < 30))[0]; cz = cKDTree(j.rest[ft[fr]].mean(1)[:, :2]); depth = lambda p: j.rest[ft[fr]].mean(1)[cz.query(p[..., :2])[1], 2]
over_ = lambda y: np.minimum(EDGE_, np.maximum(TOP + 4 - y, 0) / 1.75); ye = np.arange(ROLL, TOP - 3, 5.); EX = np.stack([-gaussian_filter1d(over_(ye), 2, mode='nearest'), ye, 0 * ye], 1); EX[:, 2] = gaussian_filter1d(depth(EX), 2)
r = np.r_[EX, j.rest[L], EX[::-1] * [-1, 1, 1]]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; U = u[-1]; DEEP = float(u[len(EX)]); GORGE = DEEP + 104.; half = np.unique(np.r_[np.arange(0, GORGE - 40, 6.), np.arange(GORGE - 40, GORGE + 24, 1.2), np.arange(GORGE + 24, U / 2, 6.)]); half = half[half < U / 2 - 2]; A = np.r_[half, U / 2, (U - half)[::-1]]; S1 = np.minimum(A, U - A); nn = len(A); fine = np.linspace(0, U, int(U)); ip = lambda q, sig: np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, u, q[:, k]), sig, mode='nearest')) for k in range(q.shape[1])], 1); print('from button to button', U.round())
def about(p): q = p - base; return np.arctan2(q @ rt, q @ fw), q @ ax_
STAND = bd.STAND; fold_at = lambda th: bd.fold_line(np.abs(th))
th_, _ = about(j.v[L]); wide_b = soft(.6, 1.4, np.abs(th_)); hF = fold_at(th_); hh_ = np.minimum((j.v[L] - base) @ ax_, hF - 14); hh_ = hh_ * .5 + .5 * np.clip(hh_, hF - STAND - 8, None); tgt = ring_(th_, outside(th_, hh_) + 3.5, hh_); dv = (tgt - j.v[L]) * wide_b[:, None]; dv = np.stack([gaussian_filter1d(dv[:, k], 3) for k in range(3)], 1); far_ = np.linalg.norm(dv, axis=1); print('neckline off by', np.percentile(far_, [10, 50, 90, 100]).round(1)); dv *= np.minimum(1, 10 / np.maximum(far_, 1e-6))[:, None]
dd, i_ = cKDTree(j.rest[L]).query(j.rest, k=6); ww = 1 / (dd + 2.); ww /= ww.sum(1, keepdims=True); mv = (dv[i_] * ww[..., None]).sum(1) * soft(75, 0, dd[:, 0])[:, None] * soft(.45, .1, arm)[:, None]; j.v = j.v + mv; j.smooth = j.smooth + mv; j.n = normals(j.v, j.f)
body_ok = (j.w[ft][:, :, armk].sum(2).max(1) < .6); front_ok = body_ok & (j.rest[ft][:, :, 2].mean(1) < 30)
tr, ba = j.tri(j.rest, EX, front_ok); (VR, WR), (VL, WL) = j.lay(tr, ba, np.zeros(len(EX))), j.lay(*j.tri(j.rest, EX * [-1, 1, 1], front_ok), 5.5 * soft(0, 30, TOP - EX[:, 1])); rp, vp, wp = ip(r, 9), ip(np.r_[VR, j.v[L], VL[::-1]], 7), ip(np.r_[WR, j.w[L], WL[::-1]], 9); th, _ = about(vp); B = gaussian_filter1d(soft(.50, 1.0, np.abs(th)), 2)[:, None]; hf = fold_at(th); F0 = ring_(th, outside(th, hf) + 4.4, hf); tr, ba = j.tri(j.rest, rp, body_ok); rn = normals(j.rest, ft); rno = unit((rn[tr] * ba[..., None]).sum(1)); vn = unit((j.sn[tr] * ba[..., None]).sum(1)); tang = unit(np.gradient(rp, A, axis=0)); outr = np.cross(tang, rno); outr *= np.sign((outr * (rp - [0, rp[:, 1].mean(), C7[2] - 52])).sum(1).mean()); outr = unit(np.stack([gaussian_filter1d(outr[:, k], 4) for k in range(3)], 1))
F = F0 * B + (vp + vn * 3.2) * (1 - B); F = np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, A, F[:, k]), 9, mode='nearest')) for k in range(3)], 1); NF_ = wp * (1 - .45 * B) + NW[None] * .45 * B; radial = unit(F - base - ax_ * ((F - base) @ ax_)[:, None])
stand = STAND * B[:, 0]; ns = 18; Q = np.linspace(0, 1, ns) ** 1.15
def laid(d, lift): P = rp + outr * d[:, None]; tr, ba = j.tri(j.rest, P, body_ok); V, W = j.lay(tr, ba, lift); return V, W, unit((j.sn[tr] * ba[..., None]).sum(1))
def turned(WIDE):
    """what is folded over: how wide it is at every place along the neck -> sheet, weights, which way is out"""
    reach = np.maximum(WIDE - stand, 1.); P3, W3, n3 = laid(reach, np.full(nn, 3.6)); P2, _, _ = laid(np.maximum(reach - 14, 0) + 0., np.full(nn, 3.6)); up_ = unit(P2 - P3 + n3 * 1e-3); up_ = unit(np.where((reach > 6)[:, None], up_, unit(F - P3))); far = np.linalg.norm(F - P3, axis=1)[:, None]; rows, wr, nr = [], [], []
    for h in np.linspace(0, .93, 6): rows.append((vp - vn * 1.4) * (1 - h) + (F - radial * 1.2) * h); wr.append(wp * (1 - h) + NF_ * h); nr.append(-radial * B - (1 - B) * vn)
    for q in Q:
        bez = F * (1 - q) ** 3 + (F + radial * 7 + ax_ * 2.5) * 3 * q * (1 - q) ** 2 + (P3 + up_ * far * .42) * 3 * q * q * (1 - q) + P3 * q ** 3; a_ = WIDE * q; X, W, n = laid(a_, 3.2 + 3.6 * np.exp(-(a_ / 9) ** 2)); rows.append(bez * B + X * (1 - B)); wr.append((NF_ * (1 - q) + W3 * q) * B + W * (1 - B)); nr.append(unit((radial * (1 - q) + n3 * q) * B + n * (1 - B)))
    V, W, n = np.stack(rows), np.stack(wr), np.stack(nr); even_ = (soft(30, 60, S1))[None, :, None] * np.linspace(0, 1, len(rows) - 6)[:, None, None]
    for k in range(40): V[6:] = V[6:] + .5 * even_ * (np.concatenate([V[6:, :1], (V[6:, :-2] + V[6:, 2:]) / 2, V[6:, -1:]], 1) - V[6:])  # the outer edge runs in one line
    on_ = (soft(.25, .5, np.r_[np.zeros(6), Q])[:, None] * soft(20, 60, S1)[None])[..., None]; V = V * (1 - on_) + np.stack([gaussian_filter(V[..., c], (1.5, 3.5), mode='nearest') for c in range(3)], -1) * on_  # stiffer than the cloth under it
    return V, W, n
# The lapel ends in a point that stands out beyond the collar. Both are cut wider than they end up, and along the same line: from the fold down towards the notch, then straight out
LAPEL = np.interp(S1, [0, 12, 40, 90, DEEP, GORGE - 40, GORGE, GORGE + 30, U / 2], [3, 20, 50, 70, 80, 97, 106, 108, 108]); COLLAR = np.interp(S1, [0, GORGE - 60, GORGE, GORGE + 30, GORGE + 70, U / 2 - 60, U / 2], [70, 70, 68, 61, 54, 49, 48])
def along(a, WIDE, s0, s1, m):
    """the columns from s0 to s1 along the neck, which near the notch run as the seam does"""
    d = np.r_[np.full(6, 0.), Q]; wide_ = WIDE[np.argmin(np.abs(S1 - GORGE))] * d; lean = 30 * np.clip(1 - wide_ / 44, 0, 1) ** 1.2 + 46 * np.clip((wide_ - 50) / 58, 0, 1) ** 1.1; s_ = np.linspace(s0, s1, m) if s1 < U / 2 else np.r_[np.arange(s0, s0 + 30, 1.5), np.arange(s0 + 30, s1, 6.), s1]; k_ = soft(110, 0, np.abs(s_ - GORGE)); at_ = s_[None] + lean[:, None] * k_[None]
    half_ = A <= U / 2 + 1e-6; pick = lambda q, side: np.stack([np.stack([np.interp(at_[i], A[half_], (q[i] if side else q[i, ::-1])[half_, c]) for c in range(q.shape[2])], 1) for i in range(len(q))]); return at_, wide_, pick, d
def clear(V, d, on_, over=None, free=3.6):
    """a fold of the front lifts what lies on it and does not come through"""
    q_, m_ = (j.v, j.sn) if over is None else over; t_ = cKDTree(q_)
    for k in range(3): _, i_ = t_.query(V.reshape(-1, 3), k=3); n_ = unit(m_[i_].mean(1)); h_ = ((V.reshape(-1, 3) - q_[i_].mean(1)) * n_).sum(1); p_ = (np.clip(free - h_, 0, 12) * (h_ > -25)).reshape(V.shape[:2]) * soft(.25, .5, d)[:, None] * on_; V = V + n_.reshape(V.shape) * gaussian_filter(maximum_filter(p_, 5), (1.6, 4), mode='nearest')[..., None]
    return V
def crisp(V, n, d, wide_, on_, notch):
    """cut edges: the outer one and the one at the notch run in one clean line each and meet in a point. What lies under them may lift them, as a whole"""
    def line(P, w, deg, N):
        x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; x = x / x[-1]; k_ = [np.polyfit(x[w > .02], P[w > .02, c], deg, w=w[w > .02]) for c in range(3)]; at_x = lambda x: np.stack([np.polyval(k, x) for k in k_], 1); y_ = x
        if notch: t_ = np.linspace(.8, 1.2, 400); e_ = t_[np.argmin(np.linalg.norm(at_x(t_) - P[-1], axis=1))]; c_ = len(x) - 16; y_ = np.where(x > x[c_], x[c_] + (x - x[c_]) * (e_ - x[c_]) / (1 - x[c_]), x)  # the point lies where the line of the edge comes to, not where the cloth has pulled it
        Q_ = at_x(y_); up_ = -((Q_ - P) * N).sum(1) * (on_ > .02); return Q_ + N * (gaussian_filter1d(maximum_filter1d(np.maximum(up_ - .8, 0), 25), 9, mode='nearest') * .8)[:, None] - P
    ok_ = on_.copy(); m = V.shape[1]
    if notch: ok_[-7:] = 0
    V = V + (line(V[-1], ok_, 2 if notch else 3, n[-1]) * np.minimum(on_, 1)[:, None])[None] * (np.clip((d - .3) / .7, 0, 1) ** 1.4)[:, None, None]
    if not notch: return V
    # the peak is laid anew between its four sides: the seam to the collar, the cut from there to the point, the outer edge, and the lapel it grows out of
    r0, c0 = int(np.searchsorted(wide_, 45)), m - 16; q = V[r0:, c0:]; u = np.linspace(0, 1, q.shape[1])[None, :, None]; w = ((wide_[r0:] - wide_[r0]) / (wide_[-1] - wide_[r0]))[:, None, None]; end = lambda P: np.stack([np.interp(u[0, :, 0], np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))] / np.linalg.norm(np.diff(P, axis=0), axis=1).sum(), P[:, c]) for c in range(3)], 1)[None]
    cut_ = q[:1, -1:] * (1 - w) + q[-1:, -1:] * w; new_ = (1 - w) * q[:1] + w * end(q[-1]) + (1 - u) * q[:, :1] + u * cut_ - ((1 - u) * ((1 - w) * q[0, 0] + w * q[-1, 0]) + u * ((1 - w) * q[0, -1] + w * q[-1, -1])); V = V.copy(); V[r0:, c0:] = new_; return V
def yields(V, n, d, P):
    """how far the cloth under a collar or a lapel gives way to it, which is stiffer: the lapel stays flat and its edge is seen all along"""
    top = V[d > .12].reshape(-1, 3); nt = n[d > .12].reshape(-1, 3); d_, i_ = cKDTree(top).query(P, k=4, distance_upper_bound=40); ok_ = np.isfinite(d_).all(1); i_ = np.where(ok_[:, None], i_, 0); n_ = unit(nt[i_].mean(1)); q_ = P - top[i_].mean(1); h_ = (q_ * n_).sum(1); side_ = np.linalg.norm(q_ - h_[:, None] * n_, axis=1); return n_ * (-np.clip(h_ + 2.6, 0, 24) * ok_ * (h_ < 24) * soft(20, 4, side_))[:, None]
rims = []
def front(right):
    """double-breasted: the left front lies far over the right one, its edge runs on from the fold of the lapel and then straight down"""
    ny = 110; y = np.linspace(LOW - 4, TOP + 1, ny); x = np.linspace(0, 1, 26); e_ = gaussian_filter1d(over_(y), 1.5, mode='nearest'); k_ = soft(LOW - 4, LOW + 40, y); e_ = e_ * k_ - 16 * (1 - k_); P = np.stack([-22 + (e_[:, None] + 22) * x[None], np.repeat(y[:, None], 26, 1), np.zeros((ny, 26))], -1); P[..., 2] = gaussian_filter(depth(P), (1.5, 1.5)); V, W, n = sheet(P, np.repeat((.3 + 3.9 * soft(0, .35, x))[None], ny, 0), where=front_ok); V[:, 3:] = gaussian_filter(V, (1.4, 1.4, 0))[:, 3:]
    V = clear(V.transpose(1, 0, 2), x, np.ones((26, ny)), right, 1.8).transpose(1, 0, 2); rims.append(V[:, -1]); piece('jacket', *skirt(V, W, n, np.stack([P[..., 0] + 600, P[..., 1]], -1), (3,), 2.6)); return V.reshape(-1, 3), n.reshape(-1, 3), len(parts['jacket']) - 1
for WIDE_, s0, s1, m_, sides, lift in ((LAPEL, 0., GORGE, 96, (1, 3), 0.), (COLLAR, GORGE, U / 2, 0, (1, 2), .5)):
    V, W, n = turned(WIDE_); mirror = []
    for side in (1, 0):
        at_, wide_, pick, d = along(None, WIDE_, s0, s1, m_); Vp, Wp, np_ = pick(V, side), pick(W, side), unit(pick(n, side)); ease_ = soft(0, .2, d)[:, None, None]; Wp = Wp * (1 - ease_) + gaussian_filter(Wp, (4, 12, 0), mode='nearest') * ease_ if s1 < U / 2 else Wp; Vp = Vp + np_ * lift * (.5 + .7 * d[:, None, None]); low_ = soft(DEEP + 10, DEEP - 25, at_)[..., None] * (s1 < U / 2)
        if side: Vp = Vp - np_ * low_ * 2.2  # the right one lies flat between the two fronts
        elif s1 < U / 2: VP_, NP_, panel_ = front((mirror[0][0][6:].reshape(-1, 3), mirror[0][2][6:].reshape(-1, 3)))
        Vp = clear(Vp, d, soft(GORGE + 60, GORGE + 10, at_), None if side or s1 == U / 2 else (np.r_[j.v, VP_], np.r_[j.sn, NP_]), 1.4 if side and s1 < U / 2 else 3.6); Vp = crisp(Vp, np_, d, wide_, soft(45, 80, at_[-1]) if s1 < U / 2 else soft(GORGE + 190, GORGE + 120, at_[-1]), -1 if s1 < U / 2 else 0); 
        for _ in range(3): give = yields(Vp, np_, d, j.v); give = np.where(np.linalg.norm(give, axis=1)[:, None] > 0, give, j.L @ give); give = .6 * give + .4 * (j.L @ give); j.v = j.v + give; j.smooth = j.smooth + give
        h_ = np.linalg.norm(yields(Vp, np_, d, j.v), axis=1); print('over the lapel', int((h_ > 2.6).sum()), h_.max().round(1))
        if not side and s1 < U / 2: pl_ = list(parts['jacket'][panel_]); pl_[0] = pl_[0] + yields(Vp, np_, d, pl_[0]); pl_[5] = normals(pl_[0], pl_[1]); pl_[5] = pl_[5] * np.sign((pl_[5] * parts['jacket'][panel_][5]).sum(1))[:, None]; parts['jacket'][panel_] = tuple(pl_)
        uv = np.stack([at_ + 4200, np.r_[np.linspace(-34, -2, 6)[:, None] * np.ones(at_.shape[1]), Q[:, None] * np.stack([np.interp(at_[6 + i], S1[:nn // 2 + 1], WIDE_[:nn // 2 + 1]) for i in range(len(Q))]).mean(0)[None]]], -1); mirror.append((Vp, Wp, np_, uv)); rims.append(Vp[-1, at_[-1] > 14])
    if s1 == U / 2: R_, L_ = mirror; piece('jacket', *skirt(*[np.concatenate([R_[i], L_[i][:, -2::-1]], 1) for i in range(4)], (1, 2, 3), 2.4))
    else:
        for side, (Vp, Wp, np_, uv) in zip((1, 0), mirror): o_ = slice(None) if side else slice(None, None, -1); piece('jacket', *skirt(Vp[:, o_], Wp[:, o_], np_[:, o_], uv[:, o_], (1, 3 if side else 2), 2.4))
# ---- the shirt front stays under the jacket, and ends where nobody can see it
v_, t_x, w_, *more = parts['shirt'][1]; tr, ba = j.tri(j.v, v_, front_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); p_, n_ = g_(j.v), unit(g_(j.n)); deep = cKDTree(j.rest[L]).query(g_(j.rest))[0]; near_ = np.linalg.norm(v_ - p_, axis=1) < 45; push = np.where(near_ & (deep > 1.5), np.clip(((v_ - p_) * n_).sum(1) + 4.5, 0, 40), 0); v_ = v_ - n_ * push[:, None]; print('shirt outside the jacket', int((push > 4.5).sum())); q_ = v_ - base; h_ = q_ @ ax_; a_ = np.arctan2(q_ @ rt, q_ @ fw); r_ = np.hypot(q_ @ rt, q_ @ fw); fr_ = np.abs(a_); leaf = (h_ > hi_(fr_) - long_(fr_) - 9) & (fr_ < 1.6); v_ = v_ - np.where(leaf, np.maximum(0, r_ - outside(a_, h_) + 3.), 0)[:, None] * out_(a_); keep_ = ~((deep > 125) & near_ | leaf & (h_ > hi_(fr_) - 24) | (np.abs(P[..., 0]).ravel() > 48 + .27 * np.maximum(P[..., 1].ravel() - 1120, 0)))[t_x].all(1); m_ = parts['shirt'][0][3][:, 1] > 44; lv, ln = parts['shirt'][0][0][m_], parts['shirt'][0][5][m_]; ln = ln * np.sign((ln * out_(np.arctan2((lv - base) @ rt, (lv - base) @ fw))).sum(1))[:, None]
# ---- the yoke under the collar: it goes down his neck and on over the shoulders, so that there is shirt wherever the collar of the jacket stands off
ya, yh = np.linspace(.55, 2 * np.pi - .55, 96), np.linspace(2, -62, 15); YV = np.stack([ring_(ya, him_r(ya, np.full(96, h)) + 3.6 + 1.3 * soft(-10, -40, h), np.full(96, h)) for h in yh]); cb = BS[sel_]; cw = BW[sel_]; yd, yi = cKDTree(cb).query(YV.reshape(-1, 3), 12); yw = 1 / (yd + 4); YW = (cw[yi] * yw[..., None]).sum(1) / yw.sum(1)[:, None]; yk = soft(0, -30, np.repeat(yh, 96))[:, None]; YW = NW[None] * (1 - yk) + YW * yk
yv, yt = grid(YV)
for k in range(3):  # under the jacket wherever that is, and hung on the same bones there, so that it never comes through
    tr, ba = j.tri(j.v, yv, body_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); p_, n_ = g_(j.v), unit(g_(j.n)); near_ = soft(45, 25, np.linalg.norm(yv - p_, axis=1)); yv = yv - n_ * (near_ * np.clip(((yv - p_) * n_).sum(1) + 4, 0, 45))[:, None]
YW = YW * (1 - near_[:, None]) + g_(j.w) * near_[:, None]; yt = yt[(np.abs(wrap_(np.tile(ya, 15)))[yt] < 2.2).all(1)]; yo = np.tile(out_(ya), (15, 1)) + ax_ * .6; yt = facing(yv, yt, yo); add('shirt', yv, yt, YW, np.stack([np.tile(ya * 66, 15) + 200, np.repeat(-yh, 96) + 420], 1))
dir_ = unit(np.stack([gaussian_filter(nn_[..., k], 4) for k in range(3)], -1)).reshape(-1, 3)
for k in range(3): d_, i_ = cKDTree(lv).query(v_, k=6); p_ = (((v_[:, None] - lv[i_]) * dir_[:, None]).sum(2).max(1) + 3.5) * (d_[:, 0] < 16); p_ = gaussian_filter(maximum_filter(np.clip(p_, 0, 22).reshape(nn_.shape[:2]), 5), 2.2).ravel(); v_ = v_ - dir_ * p_[:, None]
more[1][:, 1] = soft(13, 3, cKDTree(lv).query(v_)[0])  # the shade under the collar
parts['shirt'][1] = (v_, t_x[keep_], w_, *more[:2], normals(v_, t_x))
# ---- the jacket itself, its places in millimetres and its turned edges
sewn = sewn if 'sewn' in globals() else np.zeros(len(j.v)); j.sewn = sewn; j.n = normals(j.v, j.f)
for i, n_ in NV_.items(): j.n[i] = n_
am = arm[ft].mean(1) > .5; side_f = np.where(j.rest[ft][:, :, 0].mean(1) > 0, 1, -1); front_f = (j.rest[ft][:, :, 2].mean(1) < 0); pan = np.where(am, 2 + (side_f > 0), (side_f > 0) & front_f)  # trunk apart at the front, sleeves
NJ = j.n; edgeset = np.zeros(len(j.v), bool); pv = np.full(len(j.v), -1)
for k in np.unique(pan):
    T = ft[pan == k]; u, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); p = j.rest[u]
    if k >= 2: uv = sleeve_uv(p, 'R' if k == 3 else 'L'); uv[:, 0] = np.where(np.abs(uv[:, 0]) > 150, np.abs(uv[:, 0]) * np.sign(np.median(np.sign(uv[:, 0]))) if False else uv[:, 0], uv[:, 0]); wrap = np.ptp(uv[T][:, :, 0], axis=1) > 180; uv = uv + [2000 + 1000 * (k - 2), 0]
    else: uv = cloth_uv(j, 0)[u]; wrap = np.ptp(uv[T][:, :, 0], axis=1) > 500
    if wrap.any():  # points where the round closes are there twice
        T = T.copy(); full = 62 * 2 * np.pi if k >= 2 else 190 * 2 * np.pi; mid_ = 2000 + 1000 * (k - 2) if k >= 2 else 0; Tw = T[wrap]; lowp = np.unique(Tw[uv[Tw][:, :, 0] < mid_]); mp = np.full(len(u), -1); mp[lowp] = len(u) + np.arange(len(lowp)); T[wrap] = np.where((uv[Tw][:, :, 0] < mid_), mp[Tw], Tw); u = np.r_[u, u[lowp]]; uv = np.r_[uv, uv[lowp] + [full, 0]]
    add('jacket', j.v[u], T, j.w[u], uv, np.stack([.5 + seamd[u] / 80, np.zeros(len(u))], 1), NJ[u]); bodies = globals().get('bodies', []) + [parts['jacket'][-1]]
hid_ = np.isin(np.arange(len(j.v)), L[(S1_ := np.minimum(u_ := np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[L], axis=0), axis=1))], u_[-1] - u_)) > 2])  # under the collar and the lapels no edge is needed
for L in LP: V, T, W, N, dk = roll(j, L); T = T[~hid_[np.r_[L, L[:1]]][T // 7].all(1)]; uv = np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[np.r_[L, L[:1]]], axis=0), axis=1))], 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1); add('jacket', V, T, W, uv, np.stack([np.ones(len(V)), dk], 1), N)
# ---- two rows of buttons
def button_at(p, lift, r=9.): p = np.array([[p[0], p[1], 0.]]); p[0, 2] = depth(p)[0]; tr, ba = j.tri(j.rest, p, front_ok); V, W = j.lay(tr, ba, np.array([lift])); n = unit((j.sn[tr] * ba[..., None]).sum(1)); button(V[0], n[0], np.array([0, 1, 0.]), W[0], r)
for x_ in (48, -48):
    for y_ in (1176., 1066.): button_at((x_, y_), 4.8 if x_ > 0 else 4.4 * soft(-22, 0, x_) + 1., 10.4)
# ---- a welt on his left breast. It is laid on the cloth and goes with its folds. The pockets on his hips are lost in the folds of his lap
around_ = np.arctan2(j.rest[:, 0], -(j.rest[:, 2] + 30))
def patch(mid, w_, h_, lift, slant=0., corner=8., k=(30, 12), at_=0., sides=(1, 2, 3), thick=1.8):
    """a piece `w_` wide and `h_` deep, its middle at an angle round the trunk (0 in front) and a height"""
    X = np.linspace(-1, 1, k[0]); Y = np.linspace(0, 1, k[1]); deep = h_ - corner * (1 - np.sqrt(np.clip(1 - np.clip((np.abs(X) * w_ / 2 - (w_ / 2 - corner)) / corner, 0, 1) ** 2, 0, 1))); yy = mid[1] - at_ - Y[:, None] * deep[None] + slant * X[None] * w_ / 2; ring = trunk & (np.abs(j.rest[:, 1] - mid[1]) < 45); rad = np.hypot(j.rest[ring, 0], j.rest[ring, 2] + 30)[np.argsort(np.abs(around_[ring] - mid[0]))[:40]].mean(); a = mid[0] + X[None] * w_ / 2 / rad; tree = cKDTree(np.c_[around_[trunk] * rad, j.rest[trunk, 1]]); _, i = tree.query(np.stack([a * rad + 0 * yy, yy], -1).reshape(-1, 2), k=4); P = j.rest[trunk][i].mean(1).reshape(k[1], k[0], 3); P = np.stack([gaussian_filter(P[..., q], (1.5, 2.5), mode='nearest') for q in range(3)], -1); P[..., 1] = yy; V, W, n = sheet(P, np.repeat((lift[0] + (lift[1] - lift[0]) * soft(0, .5, Y))[:, None], k[0], 1), where=body_ok); one_ = np.stack([X[None] * w_ / 2 + 900 + 0 * yy, -Y[:, None] * deep[None]], -1); piece('jacket', *skirt(V, W, n, one_, sides, thick)); rims.extend([V[-1], V[:, 0], V[:, -1]]); return V, W, n
patch((-.84, 1282), 92, 21, (1.8, 1.8), slant=-.10, corner=.8, k=(20, 6), sides=(0, 2, 3), thick=1.6)
# what lies on the jacket throws a narrow shade on it: without that a lapel of black cloth cannot be told from the front below it
rim_ = np.concatenate([np.stack([np.interp(np.linspace(0, len(q) - 1, len(q) * 4), np.arange(len(q)), q[:, k]) for k in range(3)], 1) for q in rims])
for q in bodies: q[4][:, 1] = soft(12, 2, cKDTree(rim_).query(q[0])[0])
q = parts['jacket'][panel_]; lap_ = np.concatenate([x for x in rims if x is not rims[1]]); q[4][:, 1] = soft(12, 2, cKDTree(lap_).query(q[0])[0]) * (q[3][:, 0] < 600 + 40)
# ---- small buttons along the opening of each sleeve
for s in 'RL':
    to, back_ = hand(s); wl = one('lowerarm01.' + s, 1)[0]
    for z_ in (45., 60., 75.): a_ = np.pi * .93; p, q = back_(round_sleeve(z_, a_, .7)[None])[0], back_(round_sleeve(z_, a_, 5.)[None])[0]; button(p, q - p, back_(round_sleeve(z_ + 5, a_)[None])[0] - p, wl, 6.3)
np.savez_compressed(WORK + 'jacket_marks.npz', opening=j.v[L])
# ======== trousers: the crease is pressed in once they hang
t = Cloth('trousers'); r = t.rest
for s_, m_ in (('R', 1), ('L', -1)):  # a hand's breadth longer below the knee: they end on his boots and show nothing of the leg
    on_ = np.sign(r[:, 0]) * np.sign(at('foot.' + s_)[0] - at('foot.' + ('L' if s_ == 'R' else 'R'))[0]) > 0; dn_ = unit(at('foot.' + s_) - at('lowerleg01.' + s_)); k_ = np.clip((470 - r[:, 1]) / (470 - r[:, 1].min()), 0, 1) * on_; mid_ = at('lowerleg01.' + s_) + dn_ * ((t.v - at('lowerleg01.' + s_)) @ dn_)[:, None]; t.v = t.v + dn_ * (k_ * 64)[:, None]
t.n = normals(t.v, t.f); a_ = np.abs(np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15)) * 95; low = [l for l in loops(t.f) if r[l][:, 1].max() < 700]; low_ends = {'R' if t.v[l][:, 0].mean() > t.v[[q for q in low if q is not l][0]][:, 0].mean() else 'L': l for l in low}; press(t, np.max([np.exp(-(cKDTree(r[l]).query(r)[0] / 40) ** 2) for l in low], 0), 20)
# the hems: cut level, a little longer behind, wide enough to go over the boot all round, with one soft break in front where they rest on it. Life-size millimetres
for s_, m_ in (('R', 1), ('L', -1)):
    f_, k_ = at('foot.' + s_), at('lowerleg01.' + s_); on_ = np.where((np.sign(r[:, 0]) * np.sign(f_[0] - at('foot.' + ('L' if s_ == 'R' else 'R'))[0]) > 0) & (r[:, 1] < 420))[0]; q_, p_ = t.v[on_], r[on_]; mid_ = lambda y: f_ + (k_ - f_) * ((y - f_[1]) / (k_[1] - f_[1]))[:, None]; o_ = q_ - mid_(q_[:, 1]); th_ = np.arctan2(o_[:, 0] * m_, -o_[:, 2]); rr_ = np.hypot(o_[:, 0], o_[:, 2]); up_ = (p_[:, 1] - r[low_ends[s_]][:, 1].mean()); tube = np.stack([np.interp(up_, [0, 110, 220], [(p_[np.abs(up_ - y_) < 12][:, c].min() + p_[np.abs(up_ - y_) < 12][:, c].max()) / 2 for y_ in (0, 110, 220)]) for c in (0, 2)], 1); ph_ = np.arctan2((p_[:, 0] - tube[:, 0]) * np.sign(p_[:, 0]), -(p_[:, 1] * 0 + p_[:, 2] - tube[:, 1])); rim_ = up_ < 6; off_ = np.angle(np.exp(1j * (th_ - ph_))[rim_].mean()); print('trouser leg', s_, 'turned by', np.degrees(off_).round(), 'hem above the ankle', ((q_[rim_, 1] - f_[1]) * bd.K).min().round(), ((q_[rim_, 1] - f_[1]) * bd.K).max().round())
    ph_ = ph_ + np.clip(off_, .0, .26); deg = np.degrees(np.angle(np.exp(1j * ph_))); R_ = np.interp(deg, [-180, -135, -90, -45, 0, 45, 90, 135, 180], [79, 71, 55, 55, 61, 60, 57, 69, 79]); front_ = np.exp(-(deg / 62) ** 2); d_ = up_ * bd.K - 10 * (deg / 60) ** 2 * front_
    R_ = R_ + .05 * up_ + front_ * (3.6 * np.exp(-((d_ - 30) / 17) ** 2) - 3.6 * np.exp(-((d_ - 66) / 17) ** 2)) + 1.3 * np.sin(np.radians(deg) * 3 + .6 + up_ / 40); H_ = (16 + 7 * np.cos(np.radians(deg)) - 3 * np.sin(np.radians(deg))) / bd.K + f_[1] + np.maximum(up_, 0) * .965
    new_ = mid_(H_) + np.stack([np.sin(ph_) * m_, 0 * ph_, -np.cos(ph_)], 1) * (R_ / bd.K)[:, None]; k_ = soft(150, 45, up_)[:, None]; gap_ = np.array([(q_[rim_, 1].mean() - H_[rim_].mean())]); t.v[on_] = (q_ - np.array([0, 1, 0]) * gap_ * soft(330, 60, up_)[:, None]) * (1 - k_) + new_ * k_
t.n = normals(t.v, t.f)
crease = np.exp(-(np.abs(a_ - 298.5) / 7)) + .55 * np.exp(-(a_ / 7)); t.v = t.v + t.n * (crease * 4.2 * soft(690, 520, r[:, 1]))[:, None]; t.n = normals(t.v, t.f)
legm = (r[:, 1] < 880); uvt = np.where((r[:, 1] < 840)[:, None], np.stack([np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15) * 95 + np.sign(r[:, 0]) * 900, r[:, 1]], 1), np.stack([np.arctan2(r[:, 0], r[:, 2] + 20) * 170, r[:, 1]], 1)); T = t.f; hi = r[T][:, :, 1].mean(1) > 840; o = 0
for sel in (hi, ~hi & (r[T][:, :, 0].mean(1) > 0), ~hi & (r[T][:, :, 0].mean(1) <= 0)):
    F_ = T[sel]; u, inv = np.unique(F_, return_inverse=True); F_ = inv.reshape(-1, 3); q = r[u]; hi_ = sel is hi; m = np.sign(q[:, 0].mean()); uv = np.stack([np.arctan2(q[:, 0], q[:, 2] + 20) * 170, q[:, 1]], 1) if F_.shape[0] == hi.sum() else np.stack([np.arctan2((q[:, 0] - m * 95) * m, q[:, 2] + 15) * 95 + 2000 + 500 * m, q[:, 1]], 1); full = (170 if F_.shape[0] == hi.sum() else 95) * 2 * np.pi; mid_ = 0 if F_.shape[0] == hi.sum() else 2000 + 500 * m; wrap = np.ptp(uv[F_][:, :, 0], axis=1) > full / 2
    if wrap.any(): Tw = F_[wrap]; low_ = np.unique(Tw[uv[Tw][:, :, 0] < mid_]); mp = np.full(len(u), -1); mp[low_] = len(u) + np.arange(len(low_)); F_[wrap] = np.where(uv[Tw][:, :, 0] < mid_, mp[Tw], Tw); u = np.r_[u, u[low_]]; uv = np.r_[uv, uv[low_] + [full, 0]]
    add('trousers', t.v[u], F_, t.w[u], uv, None, t.n[u])
for L in loops(T):
    if r[L][:, 1].max() < 700: V, F_, W, N, dk = roll(t, L, 2.2, 9); add('trousers', V, F_, W, np.stack([np.repeat(np.arange(len(L) + 1) * 8., 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1), np.stack([np.zeros(len(V)), dk], 1), N)
# what of the trousers is deep under the jacket is left out: nobody sees it, and in a tight fold it would come through
edge_ = cKDTree(j.v[np.concatenate(loops(j.f))]); in_ = edge_.query(j.v)[0] > 11; jt_ = cKDTree(j.v[in_]); gone = 0
for i_, (V, F_, *rest_) in enumerate(parts['trousers']):
    d_, k_ = jt_.query(V, k=3); q_, n_ = j.v[in_][k_].mean(1), unit(j.sn[in_][k_].mean(1)); r_ = V - q_; up_ = (r_ * n_).sum(1); under_ = (up_ < 7) & (up_ > -40) & (np.linalg.norm(r_ - up_[:, None] * n_, axis=1) < 9); keep_ = ~under_[F_].all(1); gone += int((~keep_).sum()); parts['trousers'][i_] = (V, F_[keep_], *rest_)
print('trousers: triangles left out under the jacket', gone)
out = {}
for k, L in parts.items():
    o = np.cumsum([0] + [len(a[0]) for a in L]); out |= {k + '_v': np.concatenate([a[0] for a in L]).astype('f4'), k + '_t': np.concatenate([a[1] + q for a, q in zip(L, o)]).astype('i4'), k + '_w': np.concatenate([a[2] for a in L]).astype('f4'), k + '_uv': np.concatenate([a[3] for a in L]).astype('f4'), k + '_tag': np.concatenate([a[4] for a in L]).astype('f4'), k + '_n': np.concatenate([a[5] for a in L]).astype('f4')}; print(k, len(out[k + '_v']), len(out[k + '_t']))
np.savez_compressed(WORK + 'clothes.npz', **out)
