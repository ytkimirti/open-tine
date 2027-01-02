"""Everything a tailor adds to the draped cloth, as ../tailor.py: turned edges, collar and lapels, sleeve ends, buttons, here for a frock coat. Shirt, cravat and waistcoat are in shirt.py. All in the seated pose. -> clothes.npz"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *; import body as bd; from scipy.spatial import cKDTree; import scipy.sparse as sp; from scipy.interpolate import CubicSpline; from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; R1, P1 = bd.pose(1.); J = P1.copy(); P1 = P1 - np.einsum('bij,bj->bi', R1, A0); BW = b['W'].astype(float); BF = b['F']; BT = np.r_[BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]; BT = BT[(BT[:, 0] != BT[:, 1]) & (BT[:, 1] != BT[:, 2]) & (BT[:, 0] != BT[:, 2])]
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1); at = lambda n: J[name.index(n)]; one = lambda n, k: np.eye(len(name))[np.full(k, name.index(n))]
cut_ = np.load(WORK + 'cut.npz'); OFF = cut_['c0']; WAISTC = float(cut_['WAISTC'])
def loops(T):
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = {(a, b_) for a, b_ in e.tolist()}; nx = {a: b_ for a, b_ in k if (b_, a) not in k}; out = []
    while nx:
        s, n = nx.popitem(); L = [s]
        while n != s and n in nx: L.append(n); n = nx.pop(n)
        out.append(np.array(L))
    return out
class Cloth:
    def __init__(s, file):
        d = np.load(WORK + file + '.npz'); s.f = d['f']; s.w = d['w'].astype(float); s.rest = d['rest'] - OFF; s.v = d['v'].astype(float); s.L = around(s.f, len(s.v)); edge = np.unique(np.concatenate(loops(s.f))); m = np.ones(len(s.v)); m[edge] = 0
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
    p, n = c.v[L], c.n[L]; t = unit(calm(np.roll(p, -1, 0) - np.roll(p, 1, 0))); n = unit(calm(calm(n)) if np.ptp(p, 0).max() < 130 else n); out = np.cross(t, n); inn = -out; out *= np.sign((out * (p - (c.L @ c.v)[L])).sum(1).mean());  out = calm(calm(calm(out))); bend = np.degrees(np.arccos(np.clip((unit(p - np.roll(p, 2, 0)) * unit(np.roll(p, -2, 0) - p)).sum(1), -1, 1))); bend = maximum_filter(bend, 7, mode='wrap'); in_ = np.maximum(soft(40, 15, bend), .08)[:, None]; rows = [(0, 0), (.9, -.35), (1.25, -1.3), (.9, -2.25), (0, -thick), (-4, -thick - .2), (-deep, -thick - .6)]; flat_ = 1 - getattr(c, 'sewn', np.zeros(len(c.v)))[L][:, None]; P = np.stack([p + (out * (a * in_ if a < 0 else a) + n * h) * flat_ for a, h in rows], 1)
    for k in (5, 6):  # what is turned under stays under the cloth, however that bends
        d_, i_ = cKDTree(c.v).query(P[:, k], k=5); n_ = unit(c.n[i_].mean(1)); h_ = ((P[:, k] - c.v[i_].mean(1)) * n_).sum(1); P[:, k] -= n_ * np.clip(h_ + thick, 0, 12)[:, None]
    P = np.concatenate([P, P[:1]]); V, T = grid(P); nn = np.concatenate([np.repeat(np.concatenate([n, n[:1]])[:, None], len(rows), 1)]).reshape(-1, 3).copy(); m = len(rows); T = T[:]; 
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
j = Cloth('jacket'); TOP, LOW, HEM = float(cut_['TOP']), float(cut_['LOW']), float(cut_['HEM']); C7 = A0[name.index('neck01')]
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
    m = np.array([1 if s == 'L' else -1, 1, 1.]); w = b['wrist'][0 if s == 'L' else 1] * m; Q = between(ALONG, at('lowerarm01.' + s) * m - w); return lambda p: (p * m - w) @ Q, lambda q: (w + q @ Q.T) * m
def round_sleeve(z, a, more=0.): t = z - OPEN; return np.stack([-1.1 - .164 * (z - 4) + np.cos(a) * (39.5 + .10 * t + more), -5.2 - .082 * (z - 4) + np.sin(a) * (32.8 + .11 * t + more), z], -1)
for s in 'RL':
    to, back_ = hand(s); lo = np.where((j.w[:, name.index('lowerarm01.' + s)] > .5))[0]; q = to(j.v[lo]); lo, q = lo[q[:, 2] < 130], q[q[:, 2] < 130]; on = np.isin(lo, j.edge); turn_ = np.arctan2(q[:, 1] + 5 + .082 * q[:, 2], q[:, 0] + 1 + .164 * q[:, 2]); o_ = np.argsort(turn_[on]); rim = np.interp(turn_, turn_[on][o_], q[on, 2][o_], period=2 * np.pi); q[:, 2] = np.maximum(q[:, 2] + (OPEN - rim) * np.exp(-np.maximum(q[:, 2] - rim, 0) / 30), OPEN + .3); q[on, 2] = OPEN; c_ = round_sleeve(q[:, 2], np.pi / 2) * [1, 0, 1]; c_[:, 1] = -5.2 - .082 * (q[:, 2] - 4)
    a = np.arctan2((q[:, 1] - c_[:, 1]) / 32.8, (q[:, 0] - c_[:, 0]) / 39.5); t = soft(118, 48, q[:, 2])[:, None]; j.v[lo] = back_(q * (1 - t) + round_sleeve(q[:, 2], a) * t)
    for l_ in loops(j.f):
        if not np.isin(l_, lo).all(): continue
        q = to(j.v[l_]); a = np.unwrap(np.arctan2((q[:, 1] + 7.1) / 32.8, (q[:, 0] + 5) / 39.5)); g_ = np.sign(a[-1] - a[0]); a = g_ * np.maximum.accumulate(g_ * a + np.arange(len(a)) * 1e-4); a = np.minimum(g_ * a, g_ * a[0] + 2 * np.pi - .02) * g_; j.v[l_] = back_(round_sleeve(np.full(len(a), OPEN), a))  # no point of the rim behind the one before it
j.n = normals(j.v, j.f)
# ---- free edges ironed: the fronts below the button and the hem
D0 = cKDTree(j.rest[j.edge[(arm[j.edge] < .3) & (j.rest[j.edge, 1] < TOP + 40)]]).query(j.rest)[0]; press(j, soft(46, 8, D0) * (arm < .3), 14); sewn = np.zeros(len(j.v)); NV_ = {}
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
skirts = np.maximum(soft(WAISTC + 15, WAISTC - 35, j.rest[:, 1]), soft(1150, 1060, j.rest[:, 1]) * soft(20, -20, j.rest[:, 2])) * (arm < .3)
for k in range(10):
    h_, n_, d_, _, _ = above(j.v); push = skirts * np.where((d_ < 45) & (h_ > -40), np.clip(5 - h_, 0, 8), 0)
    if k == 0: print('skirts under the trousers', int((push > 5).sum()))
    push = np.maximum(push, j.L @ push); j.v = j.v + n_ * (push * .6)[:, None]
h_, n_, d_, i_, g_ = above(j.v); g_ = g_ / g_.sum(1, keepdims=True); mix_ = skirts * soft(60, 25, d_); W_ = (under.w[i_] * g_[..., None]).sum(1); print('left', int(((h_ < 0) & (d_ < 45) & (skirts > .5)).sum()))
for k in range(25): mix_ = j.L @ mix_; W_ = j.L @ W_
j.w = j.w * (1 - mix_[:, None]) + W_ * mix_[:, None]; j.n = normals(j.v, j.f)
# below the seat the tails hang beside the chair, whatever his thighs do: at the electric pianos his right leg stands further in and would pull them through the legs of the chair
hang_ = (arm < .3) * soft(-120, -215, j.v[:, 1]) * soft(120, 165, np.abs(j.v[:, 0]))
for k in range(12): hang_ = j.L @ hang_
j.w = j.w * (1 - .92 * hang_[:, None]) + one('root', len(j.v)) * .92 * hang_[:, None]
j.v[:, 0] += np.sign(j.v[:, 0]) * 8 * hang_; j.n = normals(j.v, j.f)  # and a finger's breadth of air between them and the wood
# where a fold has gone through itself the inside of the cloth shows from outside: there it is smoothed until it does not
look_ = (arm < .3) & (j.rest[:, 1] < 1250) & (j.rest[:, 1] > WAISTC - 70) & (np.abs(j.rest[:, 0]) > 60)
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
# ---- how far every point is from where the sleeve is set in, millimetres. The sleeve head stands up a little behind that seam
ft = j.f; am_ = arm.copy()
for _ in range(14): am_ = .4 * am_ + .6 * (j.L @ am_)
e_ = np.unique(np.sort(np.r_[ft[:, :2], ft[:, 1:], ft[:, [0, 2]]], 1), axis=0); x_ = (am_[e_[:, 0]] - .5) * (am_[e_[:, 1]] - .5) < 0; e_ = e_[x_]; k_ = ((.5 - am_[e_[:, 0]]) / (am_[e_[:, 1]] - am_[e_[:, 0]]))[:, None]; line = j.rest[e_[:, 0]] * (1 - k_) + j.rest[e_[:, 1]] * k_; dd, i_ = cKDTree(line).query(j.rest, k=3); seamd = np.clip(np.where(dd[:, 0] < 1, 0, dd[:, 0]) * np.sign(am_ - .5), -39, 39)
for _ in range(3): seamd = .5 * seamd + .5 * (j.L @ seamd)
top_ = soft(1300, 1355, j.rest[:, 1]); j.v = j.v + j.n * (top_ * (3.4 * np.exp(-((seamd - 13) / 10) ** 2) - 1.2 * np.exp(-((seamd + 3) / 7) ** 2)))[:, None]
# ---- the skirt: its hem is one even line, and where it goes over the edge of the seat it bends in one curve
r_ = j.rest; body_ = arm < .3; seat_y = float(np.load(WORK + 'jacket.npz')['seat']); m_ = (body_ * np.exp(-((j.v[:, 1] - seat_y + 8) / 34) ** 2) * soft(165, 185, np.abs(j.v[:, 0])))[:, None] * .8
for k in range(26): j.v = j.v + m_ * (j.L @ j.v - j.v)
# beside the chair the cloth had fallen into loops with black slots between them: there each tail is hung anew, from front to back in a few soft folds that open towards the hem
from scipy.sparse.csgraph import connected_components
low_ = body_ & (r_[:, 1] < WAISTC - 24); fl_ = ft[low_[ft].all(1)]; lab_ = connected_components(sp.coo_matrix((np.ones(len(fl_) * 2), (fl_[:, :2].T.ravel(), fl_[:, 1:].T.ravel())), (len(r_),) * 2), directed=False)[1]; mid_x = np.bincount(lab_, r_[:, 0]) / np.bincount(lab_); which_ = np.sign(mid_x[lab_])  # which tail a point belongs to: at the slit its place does not say so
for s in (1, -1):
    tl_ = np.where(low_ & (which_ == s))[0]; p_, v0_ = r_[tl_], j.v[tl_].copy(); a_ = np.arctan2(np.abs(p_[:, 0]), p_[:, 2] - 40); Y_ = np.linspace(HEM, WAISTC - 24, 30); band = lambda f: gaussian_filter1d(np.array([f(np.abs(p_[:, 1] - y) < 14) for y in Y_]), 2., mode='nearest'); by = lambda c: np.interp(p_[:, 1], Y_, c)
    U_ = np.clip((by(band(lambda m: np.percentile(a_[m], 99.5))) - a_) / by(band(lambda m: np.ptp(np.percentile(a_[m], [.5, 99.5])))), 0, 1)  # 0 at the front edge, 1 at the slit behind
    zf, zb = by(band(lambda m: np.percentile(v0_[m, 2], 1))), by(band(lambda m: np.percentile(v0_[m, 2], 99))); xo = by(band(lambda m: np.percentile(np.abs(v0_[m, 0]), 72))); dn = np.clip((seat_y - v0_[:, 1]) / (seat_y + 590), 0, 1); ze, xe = [by(band(lambda m, k=k: np.median(np.abs(v0_[m & (U_ > .94), k])))) for k in (2, 0)]; go_ = soft(.02, .80, dn); zb = ze + (zb - ze) * go_; tuck = (xo + 6 - 34 - xe) * (1 - go_)  # behind, the edge begins where the cloth leaves the seat, and swings out from there
    yq = np.c_[np.ones(len(p_)), p_[:, 1] - HEM]; lo_ = v0_[:, 1] < seat_y; y_t = yq @ np.linalg.lstsq(yq[lo_], v0_[lo_, 1], rcond=None)[0]
    w_ = U_ + .018 * np.sin(6.283 * U_ * 2.3 + s); fd = .62 * np.sin(6.283 * (4.1 * w_ + .12 * s)) + .38 * np.sin(6.283 * (6.7 * w_ + .31 + .2 * s)); x_t = xo + 6 + (5 + 15 * dn) * fd - (34 + tuck) * soft(.80, 1., U_) ** 2 - 10 * soft(.12, 0, U_); z_t = zf + (zb - zf) * (U_ + .012 * np.cos(6.283 * 4.1 * w_)); mk_ = soft(seat_y + 30, seat_y - 105, v0_[:, 1])[:, None]; j.v[tl_] = v0_ * (1 - mk_) + mk_ * np.stack([s * x_t, v0_[:, 1] * .3 + y_t * .7, z_t], 1); print('tail', 'from', zf.min().round(), 'to', zb.max().round(), 'out', xo.min().round(), xo.max().round())
m_ = (low_ * np.exp(-((j.v[:, 1] - seat_y + 30) / 42) ** 2) * .7)[:, None]
for k in range(30): j.v = j.v + m_ * (.5 if k % 2 else -.0) * (j.L @ j.v - j.v)
back_ = np.zeros(len(r_)); aa_ = np.abs(np.arctan2(r_[:, 0], r_[:, 2] - 40)); back_[low_] = soft(1.15, .75, aa_[low_]); m_ = (back_ * np.exp(-((j.v[:, 1] - seat_y + 62) / 58) ** 2))[:, None]  # and behind, where it leaves the seat, it opens instead of turning in under itself
for k in range(90): j.v = j.v + m_ * .8 * (j.L @ j.v - j.v)
tu_ = cKDTree(under.v)  # between waist and seat it lies on him, and does not stand off like a balloon
for k in range(3):
    q_, i_ = tu_.query(j.v, k=6); n_ = unit(under.n[i_].mean(1)); off_ = ((j.v[:, None] - under.v[i_]) * under.n[i_]).sum(2).mean(1); p_ = np.clip(off_ - 9, 0, 45) * low_ * soft(WAISTC - 20, WAISTC - 70, r_[:, 1]) * soft(1.9, 1.3, aa_) * soft(seat_y - 30, seat_y + 25, j.v[:, 1]) * soft(95, 60, q_[:, 0])
    for _ in range(14): p_ = .4 * p_ + .6 * (j.L @ p_)
    j.v = j.v - n_ * [1, .2, 1] * (p_ * .7)[:, None]; print('behind it lies closer by', p_.max().round(1))
m_ = (soft(1.9, 1.3, aa_) * low_ * np.exp(-((j.v[:, 1] - seat_y - 10) / 60) ** 2))[:, None] * .6
for k in range(24): j.v = j.v + m_ * (j.L @ j.v - j.v)
j.n = normals(j.v, j.f)
hem_ = np.where(body_ & (r_[:, 1] < HEM + 4))[0]; ang_ = lambda q: np.arctan2(q[:, 0], q[:, 2] - 40); o_ = np.argsort(ang_(r_[hem_])); hem_ = hem_[o_]; ha = ang_(r_[hem_]); hy = j.v[hem_, 1]
for s in (1, -1):  # each tail for itself: the line its lowest points make, without the single drops
    k_ = np.where(r_[hem_, 0] * s > 0)[0]; A_ = np.linspace(ha[k_].min(), ha[k_].max(), 240); y_ = np.array([np.average(hy[k_], weights=np.exp(-((ha[k_] - a) / .03) ** 2) + 1e-9) for a in A_]); fit_ = np.polyval(np.polyfit(A_, y_, 2), A_); goal = gaussian_filter1d(y_, 34, mode='nearest') * .35 + fit_ * .65; side_ = body_ & (r_[:, 0] * s > 0); down_ = np.clip((WAISTC - 90 - r_[side_, 1]) / (WAISTC - 90 - HEM), 0, 1.02) ** 1.4; a_ = ang_(r_[side_]); move_ = np.interp(a_, A_, goal - y_); own_ = np.interp(a_, A_, y_) ; j.v[side_, 1] += move_ * down_; print('hem evened by', np.abs(goal - y_).max().round(), 'mm, from', goal.min().round(), 'to', goal.max().round())
# ---- short folds in the crook of each arm, and a pull from there towards the armhole
Wa = j.w
for s in 'LR':
    E_, u1, u2 = at('lowerarm01.' + s), unit(at('upperarm01.' + s) - at('lowerarm01.' + s)), None; w_ = np.array([WR for WR in [bd.WRIST[s]]][0]); u2 = unit(w_ - E_); b_ = unit(u1 + u2); ax2 = unit(u2 - u1); la_ = np.cross(ax2, b_); q = j.v - E_; on_ = (arm > .6) & (j.rest[:, 0] * (1 if s == 'R' else -1) > 0); al_, cr_, lt_ = q @ ax2, q @ b_, q @ la_
    f_ = np.exp(-(al_ / 62) ** 2) * soft(-22, 22, cr_) * (3.6 * np.cos(al_ / 27. * 6.283 + .55 * np.sin(lt_ / 17. + 1) + .012 * lt_) + 1.2 * np.cos(al_ / 15.5 * 6.283 + lt_ / 21.)); g_ = np.exp(-((al_ + 120) / 60) ** 2) * soft(-10, 25, cr_) * 2.8 * np.cos((al_ * .55 + lt_ * .9) / 31. * 6.283); j.v = j.v + j.n * ((f_ + g_) * on_)[:, None]
# ---- what the cloth does when he reaches forward and bows: it is pulled from under each arm across the shoulder blades and down to the waist, gives in to short folds above the hips, and winds round the upper arm
ridge = lambda p, q=1.5: np.exp(q * (np.cos(p) - 1)) - .38; r_ = j.rest; hum = lambda a, b_, k: np.sin(a * k + 1.7 * np.sin(b_ * k * .7 + 1.3)); wob = .55 * hum(r_[:, 0], r_[:, 1], .021) + .4 * hum(r_[:, 1], r_[:, 0], .043); fold_ = np.zeros(len(r_)); behind = soft(-30, 40, r_[:, 2])
for s in (1, -1):
    c_ = np.array([s * 158., sh_y := A0[name.index('upperarm01.R')][1] - 92.]); dx_, dy_ = (c_[0] - r_[:, 0]) * s, r_[:, 1] - c_[1]; rho, phi = np.hypot(dx_, dy_), np.arctan2(dy_, dx_); g_ = soft(8, 45, rho) * np.exp(-(rho / (105 + 22 * s)) ** 2 * .8) * soft(1.25, .7, phi) * soft(-1.75, -1.2, phi); fold_ += (arm < .5) * behind * g_ * 25. * ridge(phi * (11.5 + s) + 1.3 * wob + .6 * s)
side_ = soft(38, 105, np.abs(r_[:, 0])); up_y = r_[:, 1] - WAISTC; fold_ += (arm < .3) * side_ * soft(8, 34, up_y) * soft(150, 62, up_y + 16 * wob) * 10. * ridge((up_y - .42 * np.abs(r_[:, 0]) + 9 * wob) / 41. * 6.283)
for s in 'LR':
    a_, e0 = at('upperarm01.' + s), at('lowerarm01.' + s); u_ = unit(e0 - a_); q = j.v - a_; al_ = q @ u_; rd_ = q - al_[:, None] * u_; bk_ = unit(np.array([0, 0, 1.]) - u_ * u_[2]); tu_ = np.arctan2(rd_ @ np.cross(u_, bk_), rd_ @ bk_) * (1 if s == 'R' else -1); on_ = soft(.55, .85, arm) * (r_[:, 0] * (1 if s == 'R' else -1) > 0); fold_ += on_ * soft(55, 95, al_) * soft(262, 205, al_) * (.45 + .55 * soft(-.5, .7, np.cos(tu_ - .6))) * 12. * ridge((al_ + 21 * tu_ + 8 * wob) / 46. * 6.283)
for k in range(2): fold_ = .5 * fold_ + .5 * (j.L @ fold_)
fold_[j.edge] *= .3; j.v = j.v + j.n * fold_[:, None]; j.n = normals(j.v, j.f); print('folds', np.percentile(fold_, [1, 50, 99]).round(1))
# the sleeves of these years lie close to the upper arm: what stands off to the side is drawn in
for s in 'LR':
    a_, e0 = at('upperarm01.' + s), at('lowerarm01.' + s); u_ = unit(e0 - a_); sd = np.array([1. if s == 'R' else -1., 0, 0]); sd = unit(sd - u_ * (sd @ u_)); on_ = soft(.25, .7, arm) * (j.rest[:, 0] * (1 if s == 'R' else -1) > 0); q = j.v - a_; al_ = q @ u_; o_ = q @ sd; lim = np.interp(al_, [-40, 0, 60, 110, 200, 260], [26, 27, 26.5, 26, 26, 26.5]); ex_ = np.maximum(o_ - lim, 0) * .74 * on_ * soft(275, 215, al_)
    for _ in range(8): ex_ = .5 * ex_ + .5 * (j.L @ ex_)
    j.v = j.v - sd * ex_[:, None]; print('sleeve drawn in', ex_.max().round(1))
j.n = normals(j.v, j.f)
exec(open(__file__.replace('tailor.py', 'shirt.py')).read())
# ---- a frock coat is cut close to the waist: its open fronts are brought back until they lie along the waistcoat, out of the way of his forearms
from scipy.interpolate import LinearNDInterpolator as Lin_
vs_ = np.concatenate([parts['velvet'][k][0] for k in (0, 2)]); vs_ = vs_[(vs_[:, 2] < 850)]; near_ = Lin_(vs_[:, :2], vs_[:, 2]); q_ = j.v; zv_ = near_(q_[:, 0], q_[:, 1]); zv_ = np.where(np.isnan(zv_), 800., np.minimum(zv_, 806)); fr_ = (arm < .3) * soft(835, 790, q_[:, 2]) * soft(-45, 40, q_[:, 1]) * soft(330, 250, q_[:, 1]); D_ = np.clip(zv_ - 9 - q_[:, 2], 0, 38) * fr_; hard_ = D_.copy()
for k in range(60): D_ = np.maximum(j.L @ D_, hard_ * (.94 if k < 45 else 0))
print('fronts brought back by', np.percentile(D_[fr_ > .5], [50, 90, 100]).round(1)); j.v = j.v + np.c_[np.zeros((len(D_), 2)), D_]; j.smooth = j.smooth + np.c_[np.zeros((len(D_), 2)), D_]; j.n = normals(j.v, j.f); j.sn = normals(j.smooth, j.f)
# ---- collar and lapels, one line from button to button round his neck: up the edge of the opening, then where the collar folds over, close to the collar of the shirt
LP = loops(ft); L = max((l for l in LP if j.rest[l][:, 1].max() > 1380), key=len); r = j.rest[L]; ok = (r[:, 1] > TOP + 1) & (r[:, 2] < 200); k0 = np.where(ok & ~np.roll(ok, 1))[0]; k0 = max(k0, key=lambda k: np.argmin(np.roll(ok, -k)) if not np.roll(ok, -k).all() else len(ok)); L = np.roll(L, -k0); L = L[:np.argmin(ok[(np.arange(len(L)) + k0) % len(L)])]
if j.rest[L[0], 0] < 0: L = L[::-1]  # from his right to his left
GORGE = 258.; r = j.rest[L]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; U = u[-1]; half = np.unique(np.r_[np.arange(0, GORGE - 30, 6.), np.arange(GORGE - 30, GORGE + 45, 1.5), np.arange(GORGE + 45, U / 2, 6.)]); half = half[half < U / 2 - 2]; A = np.r_[half, U / 2, (U - half)[::-1]]; S1 = np.minimum(A, U - A); nn = len(A); fine = np.linspace(0, U, int(U)); ip = lambda q, sig: np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, u, q[:, k]), sig, mode='nearest')) for k in range(q.shape[1])], 1); print('from button to button', U.round())
def about(p): q = p - base; return np.arctan2(q @ rt, q @ fw), q @ ax_
STAND = bd.STAND; fold_at = lambda th: bd.fold_line(np.abs(th))
th_, _ = about(j.v[L]); wide_b = soft(.6, 1.4, np.abs(th_)); hF = fold_at(th_); hh_ = np.minimum((j.v[L] - base) @ ax_, hF - 14); hh_ = hh_ * .5 + .5 * np.clip(hh_, hF - STAND - 8, None); tgt = ring_(th_, outside(th_, hh_) + 3.5, hh_); dv = (tgt - j.v[L]) * wide_b[:, None]; dv = np.stack([gaussian_filter1d(dv[:, k], 3) for k in range(3)], 1); far_ = np.linalg.norm(dv, axis=1); print('neckline off by', np.percentile(far_, [10, 50, 90, 100]).round(1)); dv *= np.minimum(1, 10 / np.maximum(far_, 1e-6))[:, None]
dd, i_ = cKDTree(j.rest[L]).query(j.rest, k=6); ww = 1 / (dd + 2.); ww /= ww.sum(1, keepdims=True); mv = (dv[i_] * ww[..., None]).sum(1) * soft(75, 0, dd[:, 0])[:, None] * soft(.45, .1, arm)[:, None]; j.v = j.v + mv; j.smooth = j.smooth + mv; j.n = normals(j.v, j.f)
body_ok = (j.w[ft][:, :, armk].sum(2).max(1) < .6); front_ok = body_ok & (j.rest[ft][:, :, 2].mean(1) < 30)
rp, vp, wp = ip(r, 9), ip(j.v[L], 7), ip(j.w[L], 9); th, _ = about(vp); B = gaussian_filter1d(soft(.50, 1.0, np.abs(th)), 2)[:, None]; hf = fold_at(th); F0 = ring_(th, outside(th, hf) + 4.4, hf); tr, ba = j.tri(j.rest, rp, body_ok); rn = normals(j.rest, ft); rno = unit((rn[tr] * ba[..., None]).sum(1)); vn = unit((j.sn[tr] * ba[..., None]).sum(1)); tang = unit(np.gradient(rp, A, axis=0)); outr = np.cross(tang, rno); outr *= np.sign((outr * (rp - [0, rp[:, 1].mean(), C7[2] - 52])).sum(1).mean()); outr = unit(np.stack([gaussian_filter1d(outr[:, k], 4) for k in range(3)], 1))
F = F0 * B + (vp + vn * 3.2) * (1 - B); F = np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, A, F[:, k]), 9, mode='nearest')) for k in range(3)], 1); NF_ = wp * (1 - .45 * B) + NW[None] * .45 * B; radial = unit(F - base - ax_ * ((F - base) @ ax_)[:, None])
WIDE = np.interp(S1, [0, 12, 50, 110, 175, 225, GORGE - 9, GORGE - 7.5, GORGE, GORGE + 1.5, GORGE + 17, GORGE + 24, GORGE + 32, GORGE + 60, U / 2 - 50, U / 2], [.8, 8, 29, 54, 73, 82, 88, 86, 43, 43.5, 64, 69, 69, 61, 55, 55]); stand = STAND * B[:, 0]; ns = 18; Q = np.linspace(0, 1, ns) ** 1.15
def laid(d, lift): P = rp + outr * d[:, None]; tr, ba = j.tri(j.rest, P, body_ok); V, W = j.lay(tr, ba, lift); return V, W, unit((j.sn[tr] * ba[..., None]).sum(1))
reach = np.maximum(WIDE - stand, 1.); P3, W3, n3 = laid(reach, np.full(nn, 3.6)); P2, _, _ = laid(np.maximum(reach - 14, 0) + 0., np.full(nn, 3.6)); up_ = unit(P2 - P3 + n3 * 1e-3); up_ = unit(np.where((reach > 6)[:, None], up_, unit(F - P3))); far = np.linalg.norm(F - P3, axis=1)[:, None]; rows, wr, nr = [], [], []
for h in np.linspace(0, .93, 6): rows.append((vp - vn * 1.4) * (1 - h) + (F - radial * 1.2) * h); wr.append(wp * (1 - h) + NF_ * h); nr.append(-radial * B - (1 - B) * vn)
for q in Q:
    bez = F * (1 - q) ** 3 + (F + radial * 7 + ax_ * 2.5) * 3 * q * (1 - q) ** 2 + (P3 + up_ * far * .42) * 3 * q * q * (1 - q) + P3 * q ** 3; a_ = WIDE * q; X, W, n = laid(a_, 3.2 + 3.6 * np.exp(-(a_ / 9) ** 2)); rows.append(bez * B + X * (1 - B)); wr.append((NF_ * (1 - q) + W3 * q) * B + W * (1 - B)); nr.append(unit((radial * (1 - q) + n3 * q) * B + n * (1 - B)))
V, W, n = np.stack(rows), np.stack(wr), np.stack(nr)
even_ = (soft(16, 30, np.abs(S1 - GORGE - 8)) * soft(30, 60, S1))[None, :, None] * np.linspace(0, 1, len(rows) - 6)[:, None, None]
for k in range(110): V[6:] = V[6:] + .5 * even_ * (np.concatenate([V[6:, :1], (V[6:, :-2] + V[6:, 2:]) / 2, V[6:, -1:]], 1) - V[6:])  # the outer edge runs in one line
# what falls over stays well outside of the band it falls over, or the inside of the collar shows through behind
q_ = V - base; hq = q_ @ ax_; rv = q_ - hq[..., None] * ax_; rq = np.linalg.norm(rv, axis=-1); push = np.zeros_like(rq)
for i in range(nn): o_ = np.argsort(hq[:6, i]); push[6:, i] = np.maximum(0, np.interp(hq[6:, i], hq[:6, i][o_], rq[:6, i][o_]) + 5. * soft(0, 9, hf[i] - hq[6:, i]) - rq[6:, i]) * soft(.15, .6, B[i, 0])
print('collar off its band by', push.max().round(1)); push = np.maximum(push, gaussian_filter(push, (1.5, 3))); V = V + rv / np.maximum(rq, 1e-6)[..., None] * push[..., None]
rims = [V[-1, S1 > 14]]; uv = np.stack([np.repeat((S1 + 4200)[None], len(rows), 0), np.r_[np.linspace(-34, -2, 6)[:, None] * np.ones(nn), Q[:, None] * WIDE[None]]], -1); V, W, n, uv = skirt(V, W, n, uv, (1,), 2.6); v, t_ = grid(V); t_ = facing(v, t_, n.reshape(-1, 3)); tip_ = soft(14, 6, WIDE)[None, :, None]; add('jacket', v, t_, W.reshape(len(v), -1), uv.reshape(-1, 2), np.tile(np.array([1., 0]), (len(v), 1)), unit(normals(v, t_).reshape(V.shape) * (1 - tip_) + n * tip_).reshape(-1, 3))  # where a lapel begins it is a thread: there it faces as the coat does
# ---- the waistcoat lies over the trousers and under the coat, the shirt under the waistcoat: how far each has to give way is worked out on its whole sheets and smoothed, and what is sewn to a sheet goes with it
def give(v, T_v, n_all, ids, gap, far, sign=1):
    """how far the places v have to go along the cloth's normal to lie `gap` under it (or over it, sign -1)"""
    d_, i_ = cKDTree(T_v[ids]).query(v, k=5); i_ = ids[i_]; n_ = unit(n_all[i_].mean(1)); h_ = ((v - T_v[i_].mean(1)) * n_).sum(1); ok_ = (d_[:, 0] < far) & (np.abs(h_) < far); return np.where(ok_, np.clip(h_ * sign + gap, 0, 26), 0), n_ * -sign
def shove(kind, which, T_v, n_all, ids, gap, far=40, sign=1, rounds=3):
    """the first sheet of `which` decides, the others go with it"""
    q0 = parts[kind][which[0]]
    for _ in range(rounds):
        q0 = parts[kind][which[0]]; p_, n_ = give(q0[0], T_v, n_all, ids, gap, far, sign); g_ = around(q0[1], len(q0[0])); hard = p_.copy()
        for k in range(14): p_ = np.maximum(.96 * (g_ @ p_), hard * .9 if k < 9 else 0)
        D_ = n_ * p_[:, None]
        for k in range(6): D_ = g_ @ D_
        t_ = cKDTree(q0[0]); new = {}
        for w_ in which:
            q = parts[kind][w_]; dd, i_ = t_.query(q[0], k=4); ww = 1 / (dd + .5); ww /= ww.sum(1, keepdims=True); v = q[0] + (D_[i_] * ww[..., None]).sum(1); new[w_] = (v, *q[1:5], normals(v, q[1]))
        for w_, q in new.items(): parts[kind][w_] = q
    return round(float(hard.max()), 1)
NJ_ = normals(j.v, ft); idc = np.unique(ft[front_ok]); idt = 0
for w_ in ((0, 1), (2, 3)):
    print('waistcoat under the coat', shove('velvet', w_, j.v, NJ_, idc, 3.2))
VV = np.concatenate([q[0] for q in parts['velvet']]); VO = np.cumsum([0] + [len(q[0]) for q in parts['velvet']]); VF = np.concatenate([q[1] + o for q, o in zip(parts['velvet'], VO)]); main_ = np.r_[np.arange(VO[0], VO[1]), np.arange(VO[2], VO[3])]
print('shirt under the waistcoat', shove('shirt', (SHIRTF,), VV, normals(VV, VF), main_, 3.6, 22))
# ---- the jacket itself, its places in millimetres and its turned edges
j.sewn = sewn; j.n = normals(j.v, j.f)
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
for L in LP: V, T, W, N, dk = roll(j, L); T = T[~hid_[np.r_[L, L[:1]]][T // 7].all(1)]; uv = np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[np.r_[L, L[:1]]], axis=0), axis=1))], 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1); add('jacket', V, T, W, uv, np.stack([np.ones(len(V)), dk], 1), N)
# ---- the fronts hang open: a row of covered buttons near his left edge, two behind where the tails begin
fr = np.where(front_ok)[0]; cz = cKDTree(j.rest[ft[fr]].mean(1)[:, :2]); depth = lambda p: j.rest[ft[fr]].mean(1)[cz.query(p[..., :2])[1], 2]
from scipy.interpolate import interp1d
def button_at(p, lift, r=9., ok=None): p = np.array([p], float); tr, ba = j.tri(j.rest, p, front_ok if ok is None else ok); V, W = j.lay(tr, ba, np.array([lift])); n = unit((j.sn[tr] * ba[..., None]).sum(1)); button(V[0], n[0], np.array([0, 1, 0.]), W[0], r)
e2 = lambda y_: np.interp(y_, [WAISTC, 1120, 1250], [90, 90, 92])
for y_ in (TOP - 8, TOP - 46): 
    for s in (1,): x_ = s * (e2(y_) + 17); button_at((x_, y_, depth(np.array([[x_, y_, 0.]]))[0]), .9, 9.5)
bk = body_ok & (j.rest[ft][:, :, 2].mean(1) > 30); cb = cKDTree(j.rest[ft[bk]].mean(1)[:, :2]); deptb = lambda p: j.rest[ft[bk]].mean(1)[cb.query(p[..., :2])[1], 2]
for s in (1, -1): x_, y_ = s * 42., WAISTC - 4.; button_at((x_, y_, deptb(np.array([[x_, y_, 0.]]))[0]), .9, 9.5, bk)
# what lies on the jacket throws a narrow shade on it: without that a lapel of black cloth cannot be told from the front below it
rim_ = np.concatenate([np.stack([np.interp(np.linspace(0, len(q) - 1, len(q) * 4), np.arange(len(q)), q[:, k]) for k in range(3)], 1) for q in rims])
for q in bodies: q[4][:, 1] = soft(12, 2, cKDTree(rim_).query(q[0])[0])
# ---- the cuff of each sleeve: a band of the same cloth, sewn on
for s in 'RL':
    to, back_ = hand(s); al_ = np.linspace(0, 2 * np.pi, 65); zz = np.r_[OPEN - .4, np.linspace(OPEN + .2, OPEN + 62, 10)]; V = np.stack([back_(round_sleeve(np.full(65, z_), al_, 1.0 + .5 * np.exp(-((z_ - OPEN - 60) / 5) ** 2))) for z_ in zz]); c_ = V.mean(1, keepdims=True); n = unit(V - c_); W = np.broadcast_to(one('lowerarm01.' + s, 1)[0], V.shape[:2] + (len(name),)).copy(); uv = np.stack([np.broadcast_to(al_ * 37, V.shape[:2]), np.broadcast_to((zz + 3600)[:, None], V.shape[:2])], -1); V2, W2, n2, uv2 = skirt(V, W, n, uv, (0, 1), 2.2)
    inn = back_(round_sleeve(np.full(65, OPEN + 14.), al_, -2.6))[None]; V2, W2, n2, uv2 = np.r_[inn, V2], np.r_[W2[:1], W2], np.r_[n2[:1], n2], np.r_[uv2[:1] - [0, 9], uv2]; v, t_ = grid(V2); t_ = facing(v, t_, n2.reshape(-1, 3)); N_ = normals(v, t_).reshape(V2.shape); N_[:, 0] = N_[:, -1] = unit(N_[:, 0] + N_[:, -1]); tg = np.tile(np.array([1., 0]), (len(v), 1)); tg[:65, 1] = 1; add('jacket', v, t_, W2.reshape(len(v), -1), uv2.reshape(-1, 2), tg, N_.reshape(-1, 3))
# ---- small buttons along the opening of each sleeve
for s in 'RL':
    to, back_ = hand(s); wl = one('lowerarm01.' + s, 1)[0]
    for z_ in (46., 62.): a_ = np.pi * .93; p, q = back_(round_sleeve(z_, a_, 1.6)[None])[0], back_(round_sleeve(z_, a_, 5.)[None])[0]; button(p, q - p, back_(round_sleeve(z_ + 5, a_)[None])[0] - p, wl, 6.4)
np.savez_compressed(WORK + 'jacket_marks.npz', opening=j.v[L])
# ======== trousers: the crease is pressed in once they hang
t = Cloth('trousers'); r = t.rest; lap_ = soft(835, 875, r[:, 1]) * soft(15, -15, r[:, 2]) * soft(140, 100, np.abs(r[:, 0]))
for k in range(90): t.v = t.v + (.6 * lap_)[:, None] * (t.L @ t.v - t.v)  # in front, where he bends, the cloth had folded through itself
t.n = normals(t.v, t.f); idl = np.where((r[:, 1] > 840) & (r[:, 1] < 925) & (r[:, 2] < 20) & (np.abs(r[:, 0]) < 150))[0]
for w_ in ((0, 1), (2, 3)): print('waistcoat over the trousers', shove('velvet', w_, t.v, t.n, idl, 3., 32, -1, 4))
# the buttons of the waistcoat
q = parts['velvet'][2]
for i_ in WBUT: button(q[0][i_] + q[5][i_] * .4, q[5][i_], np.array([0, 1, 0.]), q[2][i_], 6.2)
VV = np.concatenate([q[0] for q in parts['velvet']]); VN = normals(VV, VF); band_ = soft(902, 926, r[:, 1]) * soft(30, 0, r[:, 2])
for k in range(4):  # their band is under the waistcoat
    p_, n_ = give(t.v, VV, VN, main_, 2.4, 45); t.v = t.v + n_ * (p_ * band_)[:, None]
hip_ = soft(850, 890, r[:, 1]); idj = np.unique(ft[body_ok])
for k in range(6):  # and his hips stay inside the coat, whatever fold it makes there
    p_, n_ = give(t.v, j.v, NJ, idj, 3.5, 45); p_ = p_ * hip_
    if k == 0: print('hips under the coat', p_.max().round(1))
    for _ in range(6): p_ = np.maximum(.95 * (t.L @ p_), p_ * .8)
    t.v = t.v + n_ * p_[:, None]
t.n = normals(t.v, t.f); a_ = np.abs(np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15)) * 95; low = [l for l in loops(t.f) if r[l][:, 1].max() < 600]; press(t, np.max([np.exp(-(cKDTree(r[l]).query(r)[0] / 40) ** 2) for l in low], 0), 20)
legm = (r[:, 1] < 880); uvt = np.where((r[:, 1] < 800)[:, None], np.stack([np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15) * 95 + np.sign(r[:, 0]) * 900, r[:, 1]], 1), np.stack([np.arctan2(r[:, 0], r[:, 2] + 20) * 170, r[:, 1]], 1)); T = t.f; hi = r[T][:, :, 1].mean(1) > 800; o = 0
for sel in (hi, ~hi & (r[T][:, :, 0].mean(1) > 0), ~hi & (r[T][:, :, 0].mean(1) <= 0)):
    F_ = T[sel]; u, inv = np.unique(F_, return_inverse=True); F_ = inv.reshape(-1, 3); q = r[u]; hi_ = sel is hi; m = np.sign(q[:, 0].mean()); uv = np.stack([np.arctan2(q[:, 0], q[:, 2] + 20) * 170, q[:, 1]], 1) if F_.shape[0] == hi.sum() else np.stack([np.arctan2((q[:, 0] - m * 95) * m, q[:, 2] + 15) * 95 + 2000 + 500 * m, q[:, 1]], 1); full = (170 if F_.shape[0] == hi.sum() else 95) * 2 * np.pi; mid_ = 0 if F_.shape[0] == hi.sum() else 2000 + 500 * m; wrap = np.ptp(uv[F_][:, :, 0], axis=1) > full / 2
    if wrap.any(): Tw = F_[wrap]; low_ = np.unique(Tw[uv[Tw][:, :, 0] < mid_]); mp = np.full(len(u), -1); mp[low_] = len(u) + np.arange(len(low_)); F_[wrap] = np.where(uv[Tw][:, :, 0] < mid_, mp[Tw], Tw); u = np.r_[u, u[low_]]; uv = np.r_[uv, uv[low_] + [full, 0]]
    add('trousers', t.v[u], F_, t.w[u], uv, None, t.n[u])
for L in loops(T):
    if r[L][:, 1].max() < 600: V, F_, W, N, dk = roll(t, L, 2.2, 9); add('trousers', V, F_, W, np.stack([np.repeat(np.arange(len(L) + 1) * 8., 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1), np.stack([np.zeros(len(V)), dk], 1), N)
out = {}
for k, L in parts.items():
    o = np.cumsum([0] + [len(a[0]) for a in L]); out |= {k + '_v': np.concatenate([a[0] for a in L]).astype('f4'), k + '_t': np.concatenate([a[1] + q for a, q in zip(L, o)]).astype('i4'), k + '_w': np.concatenate([a[2] for a in L]).astype('f4'), k + '_uv': np.concatenate([a[3] for a in L]).astype('f4'), k + '_tag': np.concatenate([a[4] for a in L]).astype('f4'), k + '_n': np.concatenate([a[5] for a in L]).astype('f4')}; print(k, len(out[k + '_v']), len(out[k + '_t']))
np.savez_compressed(WORK + 'clothes.npz', **out)
