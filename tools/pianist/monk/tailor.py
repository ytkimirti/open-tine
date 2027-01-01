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
    p, n = c.v[L], c.n[L]; t = unit(calm(np.roll(p, -1, 0) - np.roll(p, 1, 0))); n = unit(calm(calm(n)) if np.ptp(p, 0).max() < 130 else n); out = np.cross(t, n); inn = -out; out *= np.sign((out * (p - (c.L @ c.v)[L])).sum(1).mean());  out = calm(calm(calm(out))); bend = np.degrees(np.arccos(np.clip((unit(p - np.roll(p, 2, 0)) * unit(np.roll(p, -2, 0) - p)).sum(1), -1, 1))); bend = maximum_filter(bend, 7, mode='wrap'); in_ = np.maximum(soft(40, 15, bend), .08)[:, None]; rows = [(0, 0), (.9, -.35), (1.25, -1.3), (.9, -2.25), (0, -thick), (-4, -thick - .2), (-deep, -thick - .6)]; flat_ = 1 - getattr(c, 'sewn', np.zeros(len(c.v)))[L][:, None]; P = np.stack([p + (out * (a * in_ if a < 0 else a) + n * h) * flat_ for a, h in rows], 1); P = np.concatenate([P, P[:1]]); V, T = grid(P); nn = np.concatenate([np.repeat(np.concatenate([n, n[:1]])[:, None], len(rows), 1)]).reshape(-1, 3).copy(); m = len(rows); T = T[:]; 
    s = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); first = np.arange(len(T)) % (m - 1) == 0; T = T if (s[first] * (nn[T[first][:, 0]] + 0 * nn[T[first][:, 0]])).sum() + (s[first] * np.repeat(np.concatenate([out, out[:1]])[:, None], m, 1).reshape(-1, 3)[T[first][:, 0]]).sum() > 0 else T[:, ::-1]
    N = normals(V, T).reshape(-1, m, 3); N[-1] = N[0] = unit(N[0] + N[-1]); N[:, 0] = np.concatenate([n, n[:1]]); W = np.repeat(np.concatenate([c.w[L], c.w[L[:1]]])[:, None], m, 1).reshape(-1, c.w.shape[1]); return V, T, W, N.reshape(-1, 3), np.tile(np.array([0, 0, 0, 0, 0, .5, 1.]), len(L) + 1)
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
ALONG = unit(np.array([-.164, -.082, 1.])); OPEN = 27.5
def hand(s):
    """from him to the frame of a hand, and back; the right hand is the left one mirrored"""
    m = np.array([1 if s == 'L' else -1, 1, 1.]); w = b['wrist'][0 if s == 'L' else 1] * m; Q = between(ALONG, at('lowerarm01.' + s) * m - w); return lambda p: (p * m - w) @ Q * bd.GROW, lambda q: (w + q @ Q.T / bd.GROW) * m  # the hand is as large as it is; the rest of him grows in pack.py
def round_sleeve(z, a, more=0.): t = z - OPEN; return np.stack([-1.1 - .164 * (z - 4) + np.cos(a) * (39.5 + .10 * t + more), -5.2 - .082 * (z - 4) + np.sin(a) * (32.8 + .11 * t + more), z], -1)
for s in 'RL':
    to, back_ = hand(s); lo = np.where((j.w[:, name.index('lowerarm01.' + s)] > .5))[0]; q = to(j.v[lo]); lo, q = lo[q[:, 2] < 130], q[q[:, 2] < 130]; on = np.isin(lo, j.edge); turn_ = np.arctan2(q[:, 1] + 5 + .082 * q[:, 2], q[:, 0] + 1 + .164 * q[:, 2]); o_ = np.argsort(turn_[on]); rim = np.interp(turn_, turn_[on][o_], q[on, 2][o_], period=2 * np.pi); q[:, 2] = np.maximum(q[:, 2] + (OPEN - rim) * np.exp(-np.maximum(q[:, 2] - rim, 0) / 30), OPEN + .3); q[on, 2] = OPEN; c_ = round_sleeve(q[:, 2], np.pi / 2) * [1, 0, 1]; c_[:, 1] = -5.2 - .082 * (q[:, 2] - 4)
    a = np.arctan2((q[:, 1] - c_[:, 1]) / 32.8, (q[:, 0] - c_[:, 0]) / 39.5); t = soft(118, 48, q[:, 2])[:, None]; j.v[lo] = back_(q * (1 - t) + round_sleeve(q[:, 2], a) * t)
    for l_ in loops(j.f):
        if not np.isin(l_, lo).all(): continue
        q = to(j.v[l_]); a = np.unwrap(np.arctan2((q[:, 1] + 7.1) / 32.8, (q[:, 0] + 5) / 39.5)); g_ = np.sign(a[-1] - a[0]); a = g_ * np.maximum.accumulate(g_ * a + np.arange(len(a)) * 1e-4); a = np.minimum(g_ * a, g_ * a[0] + 2 * np.pi - .02) * g_; j.v[l_] = back_(round_sleeve(np.full(len(a), OPEN), a))  # no point of the rim behind the one before it
j.n = normals(j.v, j.f)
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
# sitting down folds the closed fronts in between belly and lap, so deep that only two black slits are seen beside the button: wool as heavy as this breaks there in one wide hollow
m_ = soft(-10, -45, j.rest[:, 2]) * soft(1025, 1062, j.rest[:, 1]) * soft(1185, 1150, j.rest[:, 1]) * soft(215, 165, np.abs(j.rest[:, 0])) * (arm < .3); rim = np.zeros(len(j.v), bool); rim[j.edge] = 1; LE = loops(j.f)
for k in range(110):
    q_ = j.L @ j.v
    for l_ in LE: q_[l_] = (np.roll(j.v[l_], 1, 0) + np.roll(j.v[l_], -1, 0)) / 2
    j.v = j.v + (m_ * .8)[:, None] * (q_ - j.v)
j.n = normals(j.v, j.f)
q_ = j.v.copy()
for k in range(14): q_ += .6 * (~rim)[:, None] * (j.L @ q_ - q_)
q_ += j.n * np.maximum(0, ((j.v - q_) * j.n).sum(1))[:, None] * .6; k_ = np.clip(m_ * 4, 0, 1)[:, None]; j.smooth = j.smooth * (1 - k_) + q_ * k_; j.sn = normals(j.smooth, j.f)
# ---- the skirts lie on the trousers and go where they go: a little above them everywhere, and hung on the same bones where the two are close
under = Cloth('trousers'); him = seat(b['V0'].astype(float), BW)
def inside_out(c, T, ok, ND=70, cell=2.5):
    out_ = c.v.copy()
    for _ in range(60): out_ = c.L @ out_
    out_ = unit(normals(out_, T)[T].sum(1))
    i = np.arange(ND) + .5; e_ = 1 - 1.25 * i / ND; g = np.pi * (1 + 5 ** .5) * i; s_ = np.sqrt(1 - e_ ** 2); D = np.stack([s_ * np.cos(g), e_, s_ * np.sin(g)], 1); bad = np.zeros(len(c.v)); fn = np.cross(c.v[T[:, 1]] - c.v[T[:, 0]], c.v[T[:, 2]] - c.v[T[:, 0]]); good = ok[T].all(1); O_ = np.r_[c.v, under.v, him]; OT = np.r_[T, under.f + len(c.v), BT + len(c.v) + len(under.v)].astype(np.int32)
    for d in D:
        x = unit(np.cross(d, [.3, .9, .2])); y = np.cross(d, x); q = np.stack([O_ @ x, O_ @ y, -(O_ @ d)], 1); lo = q[:, :2].min(0) - cell; S = np.ceil((q[:, :2].max(0) - lo) / cell).astype(int) + 2; _, id_, _ = raster(np.c_[(q[:, :2] - lo) / cell, q[:, 2]], OT, S[1], S[0]); seen = np.bincount(id_[id_ >= 0].ravel(), minlength=len(OT))[:len(T)]; k = (seen > 0) & good & ((fn @ d) < -.15 * np.linalg.norm(fn, axis=1)) & (out_ @ d > .4); np.add.at(bad, T[k].ravel(), np.repeat(seen[k], 3))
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
for c_, wide_ in (((186, -2, 893), 30), ((178, 6, 872), 30)):  # where the crease of the waist runs out on his right hip the cloth crumples into itself: opened by hand
    m_ = np.exp(-(np.linalg.norm(j.v - c_, axis=1) / wide_) ** 2) * (arm < .3); m_[j.edge] = 0
    for _ in range(45): j.v = j.v + (m_ * .8)[:, None] * (j.L @ j.v - j.v)
j.n = normals(j.v, j.f)
# ---- how far every point is from where the sleeve is set in, millimetres. The sleeve head stands up a little behind that seam
ft = j.f; am_ = arm.copy()
for _ in range(14): am_ = .4 * am_ + .6 * (j.L @ am_)
e_ = np.unique(np.sort(np.r_[ft[:, :2], ft[:, 1:], ft[:, [0, 2]]], 1), axis=0); x_ = (am_[e_[:, 0]] - .5) * (am_[e_[:, 1]] - .5) < 0; e_ = e_[x_]; k_ = ((.5 - am_[e_[:, 0]]) / (am_[e_[:, 1]] - am_[e_[:, 0]]))[:, None]; line = j.rest[e_[:, 0]] * (1 - k_) + j.rest[e_[:, 1]] * k_; dd, i_ = cKDTree(line).query(j.rest, k=3); seamd = np.clip(np.where(dd[:, 0] < 1, 0, dd[:, 0]) * np.sign(am_ - .5), -39, 39)
for _ in range(3): seamd = .5 * seamd + .5 * (j.L @ seamd)
top_ = soft(1395, 1450, j.rest[:, 1]); j.v = j.v + j.n * (top_ * (3.4 * np.exp(-((seamd - 13) / 10) ** 2) - 1.2 * np.exp(-((seamd + 3) / 7) ** 2)))[:, None]
# his sleeves are cut narrow: closer round the upper arm than the cloth fell by itself
_, JP_ = bd.pose(1.)
for s_ in 'LR':
    a_, e_ = JP_[name.index('upperarm01.' + s_)], JP_[name.index('lowerarm01.' + s_)]; u_ = e_ - a_; lg_ = np.linalg.norm(u_); u_ = u_ / lg_; q_ = j.v - a_; t_ = q_ @ u_ / lg_; rad_ = q_ - (q_ @ u_)[:, None] * u_; m_ = arm * (j.rest[:, 0] * (1 if s_ == 'R' else -1) > 0); k_ = .06 * soft(.30, .75, m_) * soft(1.15, .70, t_) * soft(.35, .02, j.w[:, name.index('lowerarm01.' + s_)]); j.v = j.v - rad_ * k_[:, None] 
j.n = normals(j.v, j.f)
# folds the cloth was too even for, each laid by hand where wool breaks on a seated man whose arms reach forward: fanned out of the bend of the elbow, drawn from the armhole round the upper arm, pulled flat from one shoulder blade towards the other, and pushed together above the seat. One side of a fold is steep and has the deeper hollow, and no two are alike
wrinkle = np.zeros(len(j.v))
def fold(q, on, pts, high, wide, turn=None):
    """a ridge along a line of places on the cloth (mm), running out at both ends. `turn`: where the first of the two starts again"""
    pts = np.array(pts, float); c_ = CubicSpline(np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))], pts); s_ = np.linspace(0, c_.x[-1], 60); l_ = c_(s_); t_ = unit(np.gradient(l_, axis=0)); k_ = np.where(on)[0]; d = q[k_][:, None] - l_[None]
    if turn: d[..., 0] = (d[..., 0] + turn / 2) % turn - turn / 2
    i_ = (d ** 2).sum(2).argmin(1); d = d[np.arange(len(k_)), i_]; a_ = d[:, 0] * t_[i_, 1] - d[:, 1] * t_[i_, 0]; b_ = (d * t_[i_]).sum(1); u_ = i_ / 59.; w = wide * (.75 + .45 * u_); g = lambda m, r: np.exp(-((a_ / w - m) / r) ** 2); wrinkle[k_] += on[k_] * high * soft(0, .22, u_) ** .7 * soft(1, .5, u_) * np.exp(-(b_ / wide) ** 2) * (g(0, 1) - .68 * g(1.5, .9) - .28 * g(-1.8, 1.2))
ELBOW = [([(-2.95, -12), (-2.3, -26), (-1.5, -50), (-.7, -84)], 4.6, 11), ([(-2.95, 8), (-2.2, 5), (-1.4, -2), (-.5, -16)], 5.0, 11), ([(-3.2, 26), (-2.4, 31), (-1.6, 44), (-.9, 64)], 4.2, 11), ([(-3.4, -36), (-2.7, -62), (-2.0, -100), (-1.5, -138)], 3.8, 13), ([(-3.0, 50), (-2.3, 72), (-1.6, 98)], 2.8, 12), ([(3.0, -12), (2.2, -26), (1.4, -46)], 4, 11), ([(3.0, 14), (2.1, 18), (1.2, 16)], 4, 11),
    ([(-2.7, -222), (-2.0, -180), (-1.4, -134), (-.9, -94)], 3.6, 15), ([(-1.9, -236), (-1.3, -196), (-.7, -158), (-.1, -124)], 3.8, 15), ([(-.9, -240), (-.4, -210), (.2, -180)], 3.2, 13), ([(-.3, -95), (-.9, -66), (-1.5, -30)], 2.6, 13), ([(-2.7, 112), (-1.8, 120), (-.9, 136)], 1.9, 13), ([(-.4, 92), (-1.2, 84), (-2.0, 78)], 2.2, 12)]
for s_ in 'LR':
    sg = 1 if s_ == 'R' else -1; m_ = soft(.55, .9, arm) * (j.rest[:, 0] * sg > 0) * soft(185, 150, sleeve_uv(j.rest, s_)[:, 1] - np.linalg.norm(ax[s_][1] - ax[s_][0])); q_ = sleeve_uv(j.rest, s_) * [sg, 1] - [0, np.linalg.norm(ax[s_][1] - ax[s_][0])]; r_ = np.random.default_rng(5 if s_ == 'R' else 8)
    for p_, h_, w_ in ELBOW: fold(q_, m_, [(a_ * 62 + r_.normal(0, 5), b_ + r_.normal(0, 5)) for a_, b_ in p_], h_ * r_.uniform(.75, 1.), w_ + 1, 62 * 2 * np.pi)
q_ = cloth_uv(j, 0); m_ = soft(.55, .25, arm) * (j.rest[:, 2] > -30)
for p_, h_, w_ in (([(-224, 1372), (-150, 1352), (-60, 1348), (10, 1358)], 1.8, 16), ([(228, 1338), (150, 1312), (60, 1304), (-20, 1310)], 2.2, 17), ([(-230, 1306), (-160, 1268), (-80, 1246), (-20, 1242)], 2.3, 16), ([(226, 1282), (165, 1244), (100, 1222)], 2.0, 15), ([(-226, 1262), (-180, 1216), (-140, 1180)], 1.9, 15), ([(-264, 1098), (-160, 1068), (-60, 1066), (30, 1076)], 2.9, 16), ([(252, 1050), (140, 1040), (40, 1022), (-50, 1024)], 3.1, 16), ([(-190, 1030), (-110, 1002), (-20, 996)], 2.3, 15), ([(222, 1000), (140, 986), (70, 984)], 2.0, 14), ([(262, 1126), (190, 1100), (110, 1096)], 2.3, 15), ([(-112, 1235), (-100, 1180), (-112, 1120)], 2.0, 20), ([(92, 1225), (112, 1170), (104, 1118)], 1.8, 20)): fold(q_, m_, p_, h_ * (1.8 if p_[0][1] > 1250 else 1.45), w_)
q_ = j.rest[:, :2]; m_ = soft(.55, .25, arm) * (j.rest[:, 2] < -20)
for p_, h_, w_ in (([(-14, TOP - 8), (-62, TOP + 10), (-118, TOP + 40), (-160, TOP + 78)], 2.6, 13), ([(16, TOP - 8), (66, TOP + 4), (122, TOP + 26), (162, TOP + 58)], 2.8, 13), ([(14, TOP - 22), (72, TOP - 34), (132, TOP - 30)], 2.6, 13), ([(-14, TOP - 24), (-76, TOP - 38), (-142, TOP - 32)], 2.4, 13)): fold(q_, m_, p_, h_, w_)
wrinkle[j.edge] = 0; wrinkle = .7 * wrinkle + .3 * (j.L @ wrinkle); j.v = j.v + j.n * wrinkle[:, None]; j.n = normals(j.v, j.f)
# a light pad on each shoulder: it runs out straight to where the sleeve is set in, and ends there in a corner
xr_ = np.abs(j.rest[:, 0]); pad_ = 8 * soft(125, 178, xr_) * soft(226, 186, xr_) * soft(1400, 1450, j.rest[:, 1]) * soft(-.1, .6, j.n[:, 1]); pad_[j.edge] = 0
for _ in range(3): pad_ = .5 * pad_ + .5 * (j.L @ pad_)
j.v = j.v + pad_[:, None] * np.stack([np.sign(j.rest[:, 0]) * .45, np.ones(len(pad_)), np.zeros(len(pad_))], 1); j.n = normals(j.v, j.f)
exec(open(__file__.replace('tailor.py', 'shirt.py')).read())
# ---- collar and lapels, one line from button to button round his neck: up the edge of the opening, then where the collar folds over, close to the collar of the shirt
LP = loops(ft); L = max((l for l in LP if j.rest[l][:, 1].max() > 1500), key=len); r = j.rest[L]; ok = (r[:, 1] > max(TOP, r[:, 1].min()) + 1) & (r[:, 2] < 200); k0 = np.where(ok & ~np.roll(ok, 1))[0]; k0 = max(k0, key=lambda k: np.argmin(np.roll(ok, -k)) if not np.roll(ok, -k).all() else len(ok)); L = np.roll(L, -k0); L = L[:np.argmin(ok[(np.arange(len(L)) + k0) % len(L)])]
if j.rest[L[0], 0] < 0: L = L[::-1]  # from his right to his left
r = j.rest[L]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; U = u[-1]; half = np.unique(np.r_[np.arange(0, 270, 6.), np.arange(270, 345, 1.5), np.arange(345, U / 2, 6.)]); half = half[half < U / 2 - 2]; A = np.r_[half, U / 2, (U - half)[::-1]]; S1 = np.minimum(A, U - A); nn = len(A); fine = np.linspace(0, U, int(U)); ip = lambda q, sig: np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, u, q[:, k]), sig, mode='nearest')) for k in range(q.shape[1])], 1); print('from button to button', U.round())
def about(p): q = p - base; return np.arctan2(q @ rt, q @ fw), q @ ax_
STAND = bd.STAND; fold_at = lambda th: bd.fold_line(np.abs(th))
th_, _ = about(j.v[L]); wide_b = soft(.6, 1.4, np.abs(th_)); hF = fold_at(th_); hh_ = np.minimum((j.v[L] - base) @ ax_, hF - 14); hh_ = hh_ * .5 + .5 * np.clip(hh_, hF - STAND - 8, None); tgt = ring_(th_, outside(th_, hh_) + 3.5, hh_); dv = (tgt - j.v[L]) * wide_b[:, None]; dv = np.stack([gaussian_filter1d(dv[:, k], 3) for k in range(3)], 1); far_ = np.linalg.norm(dv, axis=1); print('neckline off by', np.percentile(far_, [10, 50, 90, 100]).round(1)); dv *= np.minimum(1, 10 / np.maximum(far_, 1e-6))[:, None]
dd, i_ = cKDTree(j.rest[L]).query(j.rest, k=6); ww = 1 / (dd + 2.); ww /= ww.sum(1, keepdims=True); mv = (dv[i_] * ww[..., None]).sum(1) * soft(75, 0, dd[:, 0])[:, None] * soft(.45, .1, arm)[:, None]; j.v = j.v + mv; j.smooth = j.smooth + mv; j.n = normals(j.v, j.f)
body_ok = (j.w[ft][:, :, armk].sum(2).max(1) < .6); front_ok = body_ok & (j.rest[ft][:, :, 2].mean(1) < 30)
rp, vp, wp = ip(r, 9), ip(j.v[L], 7), ip(j.w[L], 9); th, _ = about(vp); B = gaussian_filter1d(soft(.50, 1.0, np.abs(th)), 2)[:, None]; hf = fold_at(th); F0 = ring_(th, outside(th, hf) + 4.4, hf); tr, ba = j.tri(j.rest, rp, body_ok); rn = normals(j.rest, ft); rno = unit((rn[tr] * ba[..., None]).sum(1)); vn = unit((j.sn[tr] * ba[..., None]).sum(1)); tang = unit(np.gradient(rp, A, axis=0)); outr = np.cross(tang, rno); outr *= np.sign((outr * (rp - [0, rp[:, 1].mean(), C7[2] - 52])).sum(1).mean()); outr = unit(np.stack([gaussian_filter1d(outr[:, k], 4) for k in range(3)], 1))
F = F0 * B + (vp + vn * 3.2) * (1 - B); F = np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, A, F[:, k]), 9, mode='nearest')) for k in range(3)], 1); NF_ = wp * (1 - .45 * B) + NW[None] * .45 * B; radial = unit(F - base - ax_ * ((F - base) @ ax_)[:, None])
GORGE = 300.; WIDE = np.interp(S1, [0, 12, 50, 120, 200, 260, GORGE - 9, GORGE - 7.5, GORGE, GORGE + 1.5, GORGE + 17, GORGE + 21, GORGE + 27, GORGE + 60, U / 2 - 60, U / 2], [.8, 6, 19, 36.5, 50, 58.5, 63.5, 62, 38, 38.5, 50, 52, 52, 49, 47, 47]); stand = STAND * B[:, 0]; ns = 18; Q = np.linspace(0, 1, ns) ** 1.15
def laid(d, lift): P = rp + outr * d[:, None]; tr, ba = j.tri(j.rest, P, body_ok); V, W = j.lay(tr, ba, lift); return V, W, unit((j.sn[tr] * ba[..., None]).sum(1))
reach = np.maximum(WIDE - stand, 1.); P3, W3, n3 = laid(reach, np.full(nn, 3.6)); P2, _, _ = laid(np.maximum(reach - 14, 0) + 0., np.full(nn, 3.6)); up_ = unit(P2 - P3 + n3 * 1e-3); up_ = unit(np.where((reach > 6)[:, None], up_, unit(F - P3))); far = np.linalg.norm(F - P3, axis=1)[:, None]; rows, wr, nr = [], [], []
for h in np.linspace(0, .93, 6): rows.append((vp - vn * 1.4) * (1 - h) + (F - radial * 1.2) * h); wr.append(wp * (1 - h) + NF_ * h); nr.append(-radial * B - (1 - B) * vn)
for q in Q:
    bez = F * (1 - q) ** 3 + (F + radial * 7 + ax_ * 2.5) * 3 * q * (1 - q) ** 2 + (P3 + up_ * far * .42) * 3 * q * q * (1 - q) + P3 * q ** 3; a_ = WIDE * q; X, W, n = laid(a_, 3.2 + 3.6 * np.exp(-(a_ / 9) ** 2)); rows.append(bez * B + X * (1 - B)); wr.append((NF_ * (1 - q) + W3 * q) * B + W * (1 - B)); nr.append(unit((radial * (1 - q) + n3 * q) * B + n * (1 - B)))
V, W, n = np.stack(rows), np.stack(wr), np.stack(nr)
even_ = (soft(16, 30, np.abs(S1 - GORGE - 8)) * soft(30, 60, S1))[None, :, None] * np.linspace(0, 1, len(rows) - 6)[:, None, None]
for k in range(40): V[6:] = V[6:] + .5 * even_ * (np.concatenate([V[6:, :1], (V[6:, :-2] + V[6:, 2:]) / 2, V[6:, -1:]], 1) - V[6:])  # the outer edge runs in one line
for k in range(2):  # and lies on the shoulders, not in them
    lo_ = V[12:].reshape(-1, 3); tr, ba = j.tri(j.v, lo_, body_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); up_ = np.clip(3.4 - ((lo_ - g_(j.v)) * unit(g_(j.n))).sum(1), 0, 14).reshape(len(V) - 12, nn) * soft(40, 90, S1); up_ = gaussian_filter(maximum_filter(up_, (3, 5)), (1.5, 3)); V[12:] += unit(g_(j.n)).reshape(len(V) - 12, nn, 3) * (up_ * np.linspace(.2, 1, len(V) - 12)[:, None])[..., None]; print('collar lifted', up_.max().round(1))
for k in range(4):  # nor does its edge stand off them like a flap
    lo_ = V[10:].reshape(-1, 3); tr, ba = j.tri(j.v, lo_, body_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); n_ = unit(g_(j.n)); off_ = np.clip(((lo_ - g_(j.v)) * n_).sum(1) - 3.6, 0, 16).reshape(len(V) - 10, nn) * soft(230, 300, S1) * np.linspace(0, 1, len(V) - 10)[:, None] ** .7; print('collar off the shoulders', off_[-1].max().round(1)); V[10:] -= n_.reshape(len(V) - 10, nn, 3) * gaussian_filter(off_, (1, 3))[..., None]
for k in range(3):  # the leaf stays outside the part that stands inside it
    a0, e_ = V[0], V[5] - V[0]; l_ = np.linalg.norm(e_, axis=1)[:, None]; e_ = e_ / l_; m_ = radial + n3; m_ = unit(m_ - e_ * (m_ * e_).sum(1)[:, None]); q_ = V[7:] - a0; t_ = (q_ * e_).sum(2) / l_[:, 0]; off_ = np.clip(4. - (q_ * m_).sum(2), 0, 12) * soft(-.15, .1, t_) * soft(1.08, .97, t_) * B[:, 0]; print('collar outside its stand', off_.max().round(1)); V[7:] += m_ * gaussian_filter(maximum_filter(off_, (3, 5)), (1, 2))[..., None]
rims = [V[-1, S1 > 14]]; uv = np.stack([np.repeat((S1 + 4200)[None], len(rows), 0), np.r_[np.linspace(-34, -2, 6)[:, None] * np.ones(nn), Q[:, None] * WIDE[None]]], -1); piece('jacket', *skirt(V, W, n, uv, (1,), 2.6))
# ---- the shirt front stays under the jacket, and ends where nobody can see it
v_, t_x, w_, *more = parts['shirt'][1]; tr, ba = j.tri(j.v, v_, front_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); p_, n_ = g_(j.v), unit(g_(j.n)); deep = cKDTree(j.rest[L]).query(g_(j.rest))[0]; near_ = np.linalg.norm(v_ - p_, axis=1) < 45; push = np.where(near_ & (deep > 1.5), np.clip(((v_ - p_) * n_).sum(1) + 4.5 + 2 * soft(75, 45, np.abs(P[..., 0]).ravel()), 0, 40), 0); v_ = v_ - n_ * push[:, None]; print('shirt outside the jacket', int((push > 4.5).sum())); q_ = v_ - base; h_ = q_ @ ax_; a_ = np.arctan2(q_ @ rt, q_ @ fw); r_ = np.hypot(q_ @ rt, q_ @ fw); fr_ = np.abs(a_); leaf = (h_ > hi_(fr_) - long_(fr_) - 9) & (fr_ < 1.6); v_ = v_ - np.where(leaf, np.maximum(0, r_ - outside(a_, h_) + 3.), 0)[:, None] * out_(a_); keep_ = ~((deep > 125) & near_ | leaf & (h_ > hi_(fr_) - 24) | (P[..., 1].ravel() < TOP - 30) | (np.abs(P[..., 0]).ravel() > 48 + .27 * np.maximum(P[..., 1].ravel() - 1120, 0)))[t_x].all(1); m_ = parts['shirt'][0][3][:, 1] > 44; lv, ln = parts['shirt'][0][0][m_], parts['shirt'][0][5][m_]; ln = ln * np.sign((ln * out_(np.arctan2((lv - base) @ rt, (lv - base) @ fw))).sum(1))[:, None]
dir_ = unit(np.stack([gaussian_filter(nn_[..., k], 4) for k in range(3)], -1)).reshape(-1, 3)
for k in range(3): d_, i_ = cKDTree(lv).query(v_, k=6); p_ = (((v_[:, None] - lv[i_]) * dir_[:, None]).sum(2).max(1) + 3.5) * (d_[:, 0] < 16); p_ = gaussian_filter(maximum_filter(np.clip(p_, 0, 22).reshape(nn_.shape[:2]), 5), 2.2).ravel(); v_ = v_ - dir_ * p_[:, None]
# the two sides of the collar lie on the front of the shirt, and under the jacket
k_v, k_t, k_w, *k_m = parts['shirt'][0]; kL = around(k_t, len(k_v)); q_ = k_v - base; h_ = q_ @ ax_; fr_ = np.abs(np.arctan2(q_ @ rt, q_ @ fw)); fall = soft(44, 56, k_m[0][:, 1]) * soft(1.5, 1.2, fr_) * soft(10, 22, hi_(fr_) - h_); fn_ = normals(v_, t_x)
fn_ = fn_ * np.sign((fn_ * dir_).sum(1))[:, None]; ft_ = cKDTree(v_)
def eased(p, N=kL):
    for _ in range(10): p = np.maximum(p, .9 * (N @ p))
    for _ in range(12): p = .5 * p + .5 * (N @ p)
    return p
for k in range(3):
    d_, i_ = ft_.query(k_v, k=4); n_ = unit(dir_[i_].mean(1)); up = np.where(d_[:, 0] < 40, np.clip(2.6 - ((k_v - v_[i_].mean(1)) * n_).sum(1), 0, 30), 0) * fall; k_v = k_v + n_ * eased(up)[:, None]
    tr, ba = j.tri(j.v, k_v, front_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); p_, n_ = g_(j.v), unit(g_(j.n)); deep = cKDTree(j.rest[L]).query(g_(j.rest))[0]; push = np.where((np.linalg.norm(k_v - p_, axis=1) < 40) & (deep > .5), np.clip(((k_v - p_) * n_).sum(1) + 1.6, 0, 30), 0) * fall; k_v = k_v - n_ * eased(push)[:, None]; print('collar under the shirt', int((up > 2.6).sum()), 'outside the jacket', int((push > 1.6).sum()))
d_, i_ = ft_.query(k_v, k=12); g_ = 1 / (d_ + 4); g_ /= g_.sum(1, keepdims=True); share = (soft(4, 46, hi_(fr_) - h_) * soft(40, 52, k_m[0][:, 1]) * soft(1.7, 1.0, fr_))[:, None]; k_w = k_w * (1 - share) + (w_[i_] * g_[..., None]).sum(1) * share  # its points go with his chest, not with his neck
k_n = normals(k_v, k_t); k_n = k_n * np.sign((k_n * k_m[2]).sum(1))[:, None]; parts['shirt'][0] = (k_v, k_t, k_w, *k_m[:2], np.where(fall[:, None] > .05, k_n, k_m[2])); lv = k_v[k_m[0][:, 1] > 44]
more[1][:, 1] = .7 * soft(11, 3, cKDTree(lv).query(v_)[0])  # the shade under the collar
# the blade of the tie goes under the fronts where they close, between them and the shirt, and ends there
b_v, b_t, *b_m = parts['tie'][1]; bL = around(b_t, len(b_v))
for k in range(3): tr, ba = j.tri(j.v, b_v, front_ok); g_ = lambda q: (q[tr] * ba[..., None]).sum(1); p_, n_ = g_(j.v), unit(g_(j.n)); deep = cKDTree(j.rest[L]).query(g_(j.rest))[0]; push = np.where((np.linalg.norm(b_v - p_, axis=1) < 45) & (deep > 1), np.clip(((b_v - p_) * n_).sum(1) + 2.8, 0, 40), 0); b_v = b_v - n_ * eased(push, bL)[:, None]; print('tie outside the jacket', int((push > 2.8).sum()))
d_, i_ = cKDTree(b_v).query(v_, k=4); p_ = np.clip(((v_ - b_v[i_].mean(1)) * dir_).sum(1) + 4.2, 0, 30) * soft(20, 9, d_[:, 0]); v_ = v_ - dir_ * gaussian_filter(maximum_filter(p_.reshape(nn_.shape[:2]), 3), 1.3).ravel()[:, None]
parts['tie'][1] = (b_v, b_t[(g_(j.rest)[:, 1] > TOP - 28)[b_t].all(1)], *b_m[:-1], normals(b_v, b_t))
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
hid_ = np.isin(np.arange(len(j.v)), L[(S1_ := np.minimum(u_ := np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[L], axis=0), axis=1))], u_[-1] - u_)) > 25])  # under the collar and the lapels no edge is needed
# where hem and front meet in a point there is no room for a seam allowance: it came out as two dark tabs
for L in LP: V, T, W, N, dk = roll(j, L); T = T[~hid_[np.r_[L, L[:1]]][T // 7].all(1)]; LL = np.r_[L, L[:1]]; T = T[~((T.min(1) % 7 >= 4) & ((j.rest[LL, 2] < -20) & (np.abs(j.rest[LL, 0]) < 90) & (j.rest[LL, 1] < LOW + 9))[T // 7].any(1))]; uv = np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[np.r_[L, L[:1]]], axis=0), axis=1))], 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1); add('jacket', V, T, W, uv, np.stack([np.ones(len(V)), dk], 1), N)
# ---- the left front lies over the right one where it is buttoned; one button closed, the other left open
fr = np.where(front_ok)[0]; cz = cKDTree(j.rest[ft[fr]].mean(1)[:, :2]); depth = lambda p: j.rest[ft[fr]].mean(1)[cz.query(p[..., :2])[1], 2]
ny = 60; y = np.linspace(LOW - 74, TOP + 4, ny); x = np.linspace(0, 1, 12); s_ = soft(LOW - 64, LOW - 4, y); e_ = (-26 + 43 * soft(TOP + 12, TOP - 2, y) ** .5) * s_ - (3.5 + 40 * ((LOW - y) / (LOW - HEM)).clip(0, 1) ** 2) * (1 - s_); P = np.stack([-28 + (e_[:, None] + 28) * x[None], np.repeat(y[:, None], 12, 1), np.zeros((ny, 12))], -1); P[..., 2] = depth(P); V, W, n = sheet(P, .3 + (.5 + 2.3 * s_)[:, None] * x[None], where=front_ok)  # it runs out into the edge of the left front below, so that one line leads from the lapel to the hem
V[:, 6:] = np.stack([gaussian_filter1d(V[:, 6:, q], 1.5, axis=0, mode='nearest') for q in range(3)], -1); piece('jacket', *skirt(V, W, n, np.stack([P[..., 0] + 600, P[..., 1]], -1), (3,)))
def button_at(p, lift, r=9.): p = np.array([[p[0], p[1], 0.]]); p[0, 2] = depth(p)[0]; tr, ba = j.tri(j.rest, p, front_ok); V, W = j.lay(tr, ba, np.array([lift])); n = unit((j.sn[tr] * ba[..., None]).sum(1)); button(V[0], n[0], np.array([0, 1, 0.]), W[0], r)
button_at((2, TOP - 13), 3.6); button_at((22, TOP - 113), .8)
# ---- pockets: a slim flap on each hip out of a narrow welt, and a welt on his left breast. They are laid on the cloth and go with its folds
around_ = np.arctan2(j.rest[:, 0], -(j.rest[:, 2] + 30))
def patch(mid, w_, h_, lift, slant=0., corner=8., k=(30, 12), at_=0., sides=(1, 2, 3), thick=1.8):
    """a piece `w_` wide and `h_` deep, its middle at an angle round the trunk (0 in front) and a height"""
    X = np.linspace(-1, 1, k[0]); Y = np.linspace(0, 1, k[1]); deep = h_ - corner * (1 - np.sqrt(np.clip(1 - np.clip((np.abs(X) * w_ / 2 - (w_ / 2 - corner)) / corner, 0, 1) ** 2, 0, 1))); yy = mid[1] - at_ - Y[:, None] * deep[None] + slant * X[None] * w_ / 2; ring = trunk & (np.abs(j.rest[:, 1] - mid[1]) < 45); rad = np.hypot(j.rest[ring, 0], j.rest[ring, 2] + 30)[np.argsort(np.abs(around_[ring] - mid[0]))[:40]].mean(); a = mid[0] + X[None] * w_ / 2 / rad; tree = cKDTree(np.c_[around_[trunk] * rad, j.rest[trunk, 1]]); _, i = tree.query(np.stack([a * rad + 0 * yy, yy], -1).reshape(-1, 2), k=4); P = j.rest[trunk][i].mean(1).reshape(k[1], k[0], 3); P = np.stack([gaussian_filter(P[..., q], (1.5, 2.5), mode='nearest') for q in range(3)], -1); P[..., 1] = yy; V, W, n = sheet(P, np.repeat((lift[0] + (lift[1] - lift[0]) * soft(0, .5, Y))[:, None], k[0], 1), where=body_ok); one_ = np.stack([X[None] * w_ / 2 + 900 + 0 * yy, -Y[:, None] * deep[None]], -1); piece('jacket', *skirt(V, W, n, one_, sides, thick)); rims.extend([V[-1], V[:, 0], V[:, -1]]); return V, W, n
for m in (1, -1): patch((m * 1.06, 1000), 124, 36, (.8, 1.9), slant=-m * .05, thick=1.4)
patch((-.72, 1330), 92, 21, (1.8, 1.8), slant=-.10, corner=.8, k=(20, 6), sides=(0, 2, 3), thick=1.6)
# what lies on the jacket throws a narrow shade on it: without that a lapel of black cloth cannot be told from the front below it
rim_ = np.concatenate([np.stack([np.interp(np.linspace(0, len(q) - 1, len(q) * 4), np.arange(len(q)), q[:, k]) for k in range(3)], 1) for q in rims])
for q in bodies: q[4][:, 1] = soft(12, 2, cKDTree(rim_).query(q[0])[0])
# ---- small buttons along the opening of each sleeve
for s in 'RL':
    to, back_ = hand(s); wl = one('lowerarm01.' + s, 1)[0]
    for z_ in (44., 58., 72.): a_ = np.pi * .93; p, q = back_(round_sleeve(z_, a_, .7)[None])[0], back_(round_sleeve(z_, a_, 5.)[None])[0]; button(p, q - p, back_(round_sleeve(z_ + 5, a_)[None])[0] - p, wl, 6.8)
np.savez_compressed(WORK + 'jacket_marks.npz', opening=j.v[L])
# ======== trousers: the crease is pressed in once they hang
t = Cloth('trousers'); r = t.rest; a_ = np.abs(np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15)) * 95; low = [l for l in loops(t.f) if r[l][:, 1].max() < 700]; press(t, np.max([np.exp(-(cKDTree(r[l]).query(r)[0] / 40) ** 2) for l in low], 0), 20)
# his socks (src/scene/shoe.ts, points round the ankle) stay inside the legs
so = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/socks.json')); room = np.zeros((len(t.v), 3))
for s_ in 'LR':
    S_ = np.array(so[s_]) / bd.GROW + at('foot.' + s_); top_y = S_[:, 1].max(); k_ = np.where((t.rest[:, 0] * (1 if s_ == 'R' else -1) > 0) & (t.v[:, 1] < top_y + 90))[0]
    for i in k_:
        y_ = np.clip(t.v[i, 1], S_[:, 1].min() + 2, top_y - 2); ring = S_[np.abs(S_[:, 1] - y_) < 12]; c_ = ring.mean(0); d = (t.v[i] - c_)[[0, 2]]; l_ = np.hypot(*d) + 1e-9; e = d / l_; far_ = ((ring - c_)[:, [0, 2]] @ e).max() + 7.5; room[i, [0, 2]] = e * max(0, far_ - l_) * soft(top_y + 90, top_y + 15, t.v[i, 1])
print('trousers off the socks', np.linalg.norm(room, axis=1).max().round(1))
for _ in range(6): q_ = t.L @ room; room = np.where((np.linalg.norm(q_, axis=1) > np.linalg.norm(room, axis=1))[:, None], q_, room)
t.v = t.v + room; t.n = normals(t.v, t.f)
# their waistband stays under the jacket
for k in range(3): d_, i_ = cKDTree(j.v).query(t.v, k=4); n_ = unit(j.n[i_].mean(1)); push = np.where((d_[:, 0] < 30) & (r[:, 1] > 925), np.clip(((t.v - j.v[i_].mean(1)) * n_).sum(1) + 3.5, 0, 20), 0); print('waistband outside the jacket', int((push > 3.5).sum())); push = np.maximum(push, .5 * (t.L @ push) + .5 * push); t.v = t.v - n_ * push[:, None]
t.n = normals(t.v, t.f)
crease = np.exp(-(np.abs(a_ - 298.5) / 7)) + .55 * np.exp(-(a_ / 7)); t.v = t.v + t.n * (crease * 4.2 * soft(690, 520, r[:, 1]))[:, None]; t.n = normals(t.v, t.f)
legm = (r[:, 1] < 880); uvt = np.where((r[:, 1] < 840)[:, None], np.stack([np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15) * 95 + np.sign(r[:, 0]) * 900, r[:, 1]], 1), np.stack([np.arctan2(r[:, 0], r[:, 2] + 20) * 170, r[:, 1]], 1)); T = t.f; hi = r[T][:, :, 1].mean(1) > 840; o = 0
for sel in (hi, ~hi & (r[T][:, :, 0].mean(1) > 0), ~hi & (r[T][:, :, 0].mean(1) <= 0)):
    F_ = T[sel]; u, inv = np.unique(F_, return_inverse=True); F_ = inv.reshape(-1, 3); q = r[u]; hi_ = sel is hi; m = np.sign(q[:, 0].mean()); uv = np.stack([np.arctan2(q[:, 0], q[:, 2] + 20) * 170, q[:, 1]], 1) if F_.shape[0] == hi.sum() else np.stack([np.arctan2((q[:, 0] - m * 95) * m, q[:, 2] + 15) * 95 + 2000 + 500 * m, q[:, 1]], 1); full = (170 if F_.shape[0] == hi.sum() else 95) * 2 * np.pi; mid_ = 0 if F_.shape[0] == hi.sum() else 2000 + 500 * m; wrap = np.ptp(uv[F_][:, :, 0], axis=1) > full / 2
    if wrap.any(): Tw = F_[wrap]; low_ = np.unique(Tw[uv[Tw][:, :, 0] < mid_]); mp = np.full(len(u), -1); mp[low_] = len(u) + np.arange(len(low_)); F_[wrap] = np.where(uv[Tw][:, :, 0] < mid_, mp[Tw], Tw); u = np.r_[u, u[low_]]; uv = np.r_[uv, uv[low_] + [full, 0]]
    add('trousers', t.v[u], F_, t.w[u], uv, None, t.n[u])
for L in loops(T):
    if r[L][:, 1].max() < 700: V, F_, W, N, dk = roll(t, L, 2.2, 9); add('trousers', V, F_, W, np.stack([np.repeat(np.arange(len(L) + 1) * 8., 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1), np.stack([np.zeros(len(V)), dk], 1), N)
out = {}
for k, L in parts.items():
    o = np.cumsum([0] + [len(a[0]) for a in L]); out |= {k + '_v': np.concatenate([a[0] for a in L]).astype('f4'), k + '_t': np.concatenate([a[1] + q for a, q in zip(L, o)]).astype('i4'), k + '_w': np.concatenate([a[2] for a in L]).astype('f4'), k + '_uv': np.concatenate([a[3] for a in L]).astype('f4'), k + '_tag': np.concatenate([a[4] for a in L]).astype('f4'), k + '_n': np.concatenate([a[5] for a in L]).astype('f4')}; print(k, len(out[k + '_v']), len(out[k + '_t']))
# he sits on the bench (src/scene/seats.ts) and not above it: what is within a finger of its leather is pressed down to it, and a little into it: he rocks
for k in ('jacket', 'trousers'):
    p = out[k + '_v'] * bd.GROW; x_, z_ = p[:, 0] / 280, (p[:, 2] - 976) / 175; h_ = p[:, 1] - float(np.load(WORK + 'trousers.npz')['seat']) * bd.GROW - 3 - 9 * (1 - x_ ** 2) * (1 - z_ ** 2) + 7 * np.exp(-((x_ * 280) ** 2 + (z_ * 175) ** 2) / 26000); m_ = soft(0, .08, np.minimum(1 - np.abs(x_), 1 - np.abs(z_))); print(k, 'over the bench', np.percentile(h_[(m_ > .5) & (h_ < 15)], [5, 50]).round(1)); out[k + '_v'][:, 1] -= (h_ + 2.6) * m_ * soft(24, 8, h_) * (h_ > -2.6) / bd.GROW
    if k == 'jacket':  # its back is clear of the leather, for he rocks backwards
        h_ = h_ - (h_ + 2.6) * m_ * soft(24, 8, h_) * (h_ > -2.6); up_ = np.clip(2. - h_, 0, 14) * m_ * soft(.2, .6, z_) * (h_ > -40); print('back of the jacket lifted off the bench', up_.max().round(1)); out[k + '_v'][:, 1] += up_ / bd.GROW
np.savez_compressed(WORK + 'clothes.npz', **out)
