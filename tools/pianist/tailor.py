"""Everything a tailor adds to the draped cloth: turned edges, lapels, collar, cuffs, pockets, buttons; the shirt, its collar and the bow tie. All in the seated pose. -> clothes.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree; import scipy.sparse as sp; from scipy.interpolate import CubicSpline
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
def roll(c, L, thick=2.6, deep=16.):
    """a turned edge: the cloth goes round and a little way back inside"""
    p, n = c.v[L], c.n[L]; t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)); out = np.cross(t, n); inn = -out; out *= np.sign((out * (p - (c.L @ c.v)[L])).sum(1).mean()); out = unit(out + .7 * np.roll(out, 1, 0) + .7 * np.roll(out, -1, 0)); rows = [(0, 0), (.9, -.35), (1.25, -1.3), (.9, -2.25), (0, -thick), (-4, -thick - .2), (-deep, -thick - .6)]; flat_ = 1 - getattr(c, 'sewn', np.zeros(len(c.v)))[L][:, None]; P = np.stack([p + (out * a + n * h) * flat_ for a, h in rows], 1); P = np.concatenate([P, P[:1]]); V, T = grid(P); nn = np.concatenate([np.repeat(np.concatenate([n, n[:1]])[:, None], len(rows), 1)]).reshape(-1, 3).copy(); m = len(rows); T = T[:]; 
    s = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); first = np.arange(len(T)) % (m - 1) == 0; T = T if (s[first] * (nn[T[first][:, 0]] + 0 * nn[T[first][:, 0]])).sum() + (s[first] * np.repeat(np.concatenate([out, out[:1]])[:, None], m, 1).reshape(-1, 3)[T[first][:, 0]]).sum() > 0 else T[:, ::-1]
    N = normals(V, T).reshape(-1, m, 3); N[-1] = N[0] = unit(N[0] + N[-1]); N[:, 0] = np.concatenate([n, n[:1]]); W = np.repeat(np.concatenate([c.w[L], c.w[L[:1]]])[:, None], m, 1).reshape(-1, c.w.shape[1]); return V, T, W, N.reshape(-1, 3), np.tile(np.array([0, 0, 0, 0, 0, .5, 1.]), len(L) + 1)
def cloth_uv(c, arms):
    """places on the cloth in millimetres: round the trunk from the middle of the back, or round and along a sleeve"""
    r = c.rest; x = np.arctan2(r[:, 0], r[:, 2] + 40) * 190; return np.stack([x, r[:, 1]], 1)
# ======== jacket
j = Cloth('jacket'); cut_ = np.load(WORK + 'cut.npz'); TOP, LOW, HEM = float(cut_['TOP']), float(cut_['LOW']), float(cut_['HEM']); C7 = A0[name.index('neck01')]
armk = [i for i, n in enumerate(name) if 'upperarm' in n or 'lowerarm' in n]; arm = j.w[:, armk].sum(1); s_ = np.sign(j.rest[:, 0]); trunk = arm < .5
ax = {}
for s, m in (('R', 1), ('L', -1)): i = name.index('upperarm01.' + s); k = name.index('lowerarm01.' + s); ax[s] = (A0[i], A0[k], b['wrist0'][0 if s == 'L' else 1])
def sleeve_uv(p, s):  # round the arm (0 at the back of the elbow) and along it from the shoulder
    a, e, w = ax[s]; d1, d2 = unit(e - a), unit(w - e); l1 = np.linalg.norm(e - a); t = (p - a) @ d1; far = t > l1; q = np.where(far[:, None], p - e, p - a); d = np.where(far[:, None], d2, d1); al = (q * d).sum(1); rad = q - d * al[:, None]; bk = np.array([0, 0, 1.]); bk = unit(bk - d * (d @ bk)[:, None]); sd = np.cross(d, bk); return np.stack([np.arctan2((rad * sd).sum(1), (rad * bk).sum(1)) * 62, al + np.where(far, l1, 0)], 1)
from scipy.ndimage import gaussian_filter, maximum_filter
CUFF = {}
for s in 'RL':  # a cuff is round at the hand and as wide as the sleeve further up; the sleeve is drawn in under it
    e, w0 = at('lowerarm01.' + s), b['wrist'][0 if s == 'L' else 1]; d = unit(w0 - e); bk = np.array([0, -1., 0]); bk = unit(bk - d * (d @ bk)); sd = np.cross(d, bk); lo = np.where(j.w[:, name.index('lowerarm01.' + s)] > .5)[0]; p = j.v[lo] - w0; zz = -(p @ d); th = np.arctan2(p @ sd, p @ bk); rr = np.hypot(p @ sd, p @ bk); A = np.linspace(-np.pi, np.pi, 57); Z = np.r_[26.2, 27.5, 32, np.linspace(40, 112, 10)]; Rg = np.zeros((len(Z), 57))
    for i_, z_ in enumerate(Z):
        for k_, a__ in enumerate(A): dt = np.abs((th - a__ + np.pi) % (2 * np.pi) - np.pi); w_ = np.exp(-((zz - max(z_, 29)) / 9) ** 2 - (dt / .3) ** 2) + 1e-9; Rg[i_, k_] = (w_ * rr).sum() / w_.sum()
    Rg = gaussian_filter(Rg[:, :-1], (1., 1.5), mode=('nearest', 'wrap')); Rg = np.c_[Rg, Rg[:, :1]]; t_ = soft(20, 118, Z)[:, None]; R_ = 45.5 * (1 - t_) + t_ * np.clip(Rg + 3.5, 46, 60); R_[0] -= 2.4; CUFF[s] = (w0, d, bk, sd, A, Z, R_); print('cuff', s, Rg.mean(1).round()[[0, 6, 12]], R_.mean(1).round()[[1, 6, 12]])
    m_ = zz < 125; lim = np.array([np.interp(z_, Z, R_[:, k_]) for z_, k_ in zip(zz, np.argmin(np.abs(th[:, None] - A[None]), 1))]) - 3.4; cut_r = np.where(m_, lim * soft(125, 100, zz) + 200 * (1 - soft(125, 100, zz)), 1e3); k_ = np.minimum(1, cut_r / np.maximum(rr, 1)); q = p + d * zz[:, None]; j.v[lo] = w0 - d * zz[:, None] + q * k_[:, None]
# the skirts of the jacket: small folds ironed out, edges too; where the two fronts meet on his lap the left one lies over the right
def press(c, m, n, k0=.5, k1=-.515):
    keep_ = np.ones(len(c.v)); keep_[c.edge] = 0; D_ = c.v
    for k in range(n): D_ = D_ + (keep_ * m)[:, None] * (k0 if k % 2 == 0 else k1) * (c.L @ D_ - D_)
    for l_ in loops(c.f):
        q_ = D_[l_]
        for k in range(n): q_ = q_ + m[l_][:, None] * (k0 if k % 2 == 0 else k1) * ((np.roll(q_, 1, 0) + np.roll(q_, -1, 0)) / 2 - q_)
        D_[l_] = q_
    for k in range(6): D_ = D_ + (keep_ * m)[:, None] * (.5 if k % 2 == 0 else -.51) * (c.L @ D_ - D_)
    c.v = D_; c.n = normals(c.v, c.f)
press(j, soft(1040, 960, j.rest[:, 1]) * (arm < .3) * np.maximum(.35, soft(110, 40, np.abs(j.rest[:, 0]))), 90)
e_ = j.edge[(j.rest[j.edge, 2] > 20) & (np.abs(j.rest[j.edge, 0]) < 9) & (j.rest[j.edge, 1] > HEM + 3) & (j.rest[j.edge, 1] < 960)]; el, er = e_[j.rest[e_, 0] < 0], e_[j.rest[e_, 0] >= 0]; el, er = el[np.argsort(j.rest[el, 1])], er[np.argsort(j.rest[er, 1])]; sewn = np.zeros(len(j.v)); mv = np.zeros((len(j.v), 3)); print('vent', len(el), len(er))
at_ = lambda e, y_: np.stack([np.interp(y_, j.rest[e, 1], j.v[e][:, c]) for c in range(3)], 1)
for a_, o_ in ((el, er), (er, el)): mv[a_] = (at_(o_, j.rest[a_, 1]) - j.v[a_]) / 2 + (np.array([1.6, 0, 0]) - j.n[a_] * .3 if a_ is el else 0); sewn[a_] = 1  # one side a little under the other: no light comes through
for k in range(60): mv = np.where(sewn[:, None] > 0, mv, j.L @ mv)
j.v = j.v + mv; j.n = normals(j.v, j.f)
for a_, o_ in ((el, er), (er, el)): n_ = np.stack([np.interp(j.rest[a_, 1], j.rest[o_, 1], j.n[o_][:, c]) for c in range(3)], 1); mv[a_] = n_
for a_ in (el, er): j.n[a_] = unit(j.n[a_] + mv[a_])
NV_ = {i: j.n[i].copy() for i in e_}
# where a fold has gone through itself the inside of the cloth shows from outside; counted by looking from all round
under = Cloth('trousers'); him = seat(b['V0'].astype(float), BW)
def inside_out(c, T, ok, ND=70, cell=2.5):
    i = np.arange(ND) + .5; e_ = 1 - 1.25 * i / ND; g = np.pi * (1 + 5 ** .5) * i; s_ = np.sqrt(1 - e_ ** 2); D = np.stack([s_ * np.cos(g), e_, s_ * np.sin(g)], 1); bad = np.zeros(len(c.v)); fn = np.cross(c.v[T[:, 1]] - c.v[T[:, 0]], c.v[T[:, 2]] - c.v[T[:, 0]]); good = ok[T].all(1); O_ = np.r_[c.v, under.v, him]; OT = np.r_[T, under.f + len(c.v), BT + len(c.v) + len(under.v)].astype(np.int32)
    for d in D:
        x = unit(np.cross(d, [.3, .9, .2])); y = np.cross(d, x); q = np.stack([O_ @ x, O_ @ y, -(O_ @ d)], 1); lo = q[:, :2].min(0) - cell; S = np.ceil((q[:, :2].max(0) - lo) / cell).astype(int) + 2; _, id_, _ = raster(np.c_[(q[:, :2] - lo) / cell, q[:, 2]], OT, S[1], S[0]); seen = np.bincount(id_[id_ >= 0].ravel(), minlength=len(OT))[:len(T)]; k = (seen > 0) & good & ((fn @ d) < -.15 * np.linalg.norm(fn, axis=1)); np.add.at(bad, T[k].ravel(), np.repeat(seen[k], 3))
    return bad
belly = (arm < .3) & (j.rest[:, 1] < 1170) & (j.rest[:, 1] > HEM + 25) & (np.abs(j.rest[:, 0]) > 75)
near = cKDTree(under.v)
def above(v): d_, i_ = near.query(v, k=3); n_ = unit(under.n[i_].mean(1)); return ((v - under.v[i_].mean(1)) * n_).sum(1), n_, d_[:, 0], i_, unit(1 / (d_ + 1.))
pl = np.where((arm < .3) & (j.rest[:, 1] < 1060))[0]; print('inside out', int(inside_out(j, j.f, belly).sum()))
for k in range(60):  # in a pleat of the skirt what is nearer to the hem lies further out
    q = cKDTree(j.v[pl]).query_pairs(17, output_type='ndarray'); q = pl[q]; q = q[(np.linalg.norm(j.rest[q[:, 0]] - j.rest[q[:, 1]], axis=1) > 34) & (np.abs(j.rest[q[:, 0], 1] - j.rest[q[:, 1], 1]) > 22) & ((j.rest[q[:, 0], 0] > 0) == (j.rest[q[:, 1], 0] > 0))]; lo_ = j.rest[q[:, 0], 1] < j.rest[q[:, 1], 1]; o_, i_ = np.where(lo_, q[:, 0], q[:, 1]), np.where(lo_, q[:, 1], q[:, 0])
    hh, nt, _, _, _ = above(j.v); g_ = (j.n[o_] * nt[o_]).sum(1) > .35; o_, i_ = o_[g_], i_[g_]; e_ = j.v[i_] - j.v[o_]; h_ = (e_ * j.n[o_]).sum(1); lat = np.linalg.norm(e_ - h_[:, None] * j.n[o_], axis=1); v_ = np.clip(3.5 + h_, 0, 9) * soft(12, 6, lat)
    if k % 20 == 0: print('pleats crossing', int((v_ > 3.5).sum()))
    out_, in_ = np.zeros(len(j.v)), np.zeros(len(j.v)); np.maximum.at(out_, o_, v_); np.maximum.at(in_, i_, v_); room = np.clip((hh - 3) / 6, 0, 1); d_ = (nt * (.35 * out_ - .35 * in_ * room)[:, None]) * (arm < .3)[:, None]
    for _ in range(3): d_ = .4 * d_ + .6 * (j.L @ d_)
    j.v = j.v + d_; j.n = normals(j.v, j.f)
press(j, soft(120, 70, np.abs(j.rest[:, 0])) * soft(960, 1000, j.rest[:, 1]) * soft(1300, 1215, j.rest[:, 1]) * soft(0, -30, j.rest[:, 2]) * (arm < .3), 260, .6, -.605)
# between the legs the two fronts lie closed, one sheet loose and even over the trousers: below the button their edges are one line, the hem another
slit = j.edge[(np.abs(j.rest[j.edge, 0]) < 6) & (j.rest[j.edge, 2] < 0) & (j.rest[j.edge, 1] < LOW + 1)]; hem_ = j.edge[(j.rest[j.edge, 2] < 0) & (j.rest[j.edge, 1] < HEM + 2)]; hem_ = hem_[np.argsort(j.rest[hem_, 0])]; slit = slit[~np.isin(slit, hem_)]; fl, fr_ = slit[j.rest[slit, 0] < -1.5], slit[j.rest[slit, 0] >= -1.5]; fl, fr_ = fl[np.argsort(j.rest[fl, 1])], fr_[np.argsort(j.rest[fr_, 1])]; print('fronts', len(fl), len(fr_), 'hem', len(hem_))
mid_ = soft(125, 80, np.abs(j.rest[:, 0])) * soft(1085, 1045, j.rest[:, 1]) * soft(0, -30, j.rest[:, 2]) * (arm < .3); D_ = j.v.copy(); on_ = lambda a_, o_, Q: np.stack([np.interp(j.rest[a_, 1], j.rest[o_, 1], Q[o_][:, c]) for c in range(3)], 1)
for k in range(600):
    Q = j.L @ D_; Q2 = Q.copy(); Q2[fl] = (Q[fl] + on_(fl, fr_, Q)) / 2; Q2[fr_] = (Q[fr_] + on_(fr_, fl, Q)) / 2; Q2[hem_[2:-2]] = (D_[hem_[:-4]] + D_[hem_[1:-3]] + D_[hem_[3:-1]] + D_[hem_[4:]]) / 4; D_ = D_ + mid_[:, None] * .9 * (Q2 - D_)
    if k % 6 == 5: h_, n_, d_, _, _ = above(D_); D_ = D_ + n_ * (mid_ * np.where((d_ < 60) & (h_ > -45), np.clip(6 - h_, 0, 12), 0))[:, None]
j.v = D_; j.n = normals(j.v, j.f); sewn[slit] = 1; sewn[hem_[np.abs(j.rest[hem_, 0]) < 9]] = 1
NF_ = {}
for a_, o_ in ((fl, fr_), (fr_, fl)): NF_ |= dict(zip(a_.tolist(), unit(j.n[a_] + on_(a_, o_, j.n))))
NV_ |= NF_; print('inside out', int(inside_out(j, j.f, belly).sum()))
# the skirts lie on the trousers and go where they go: a little above them everywhere, and hung on the same bones where the two are close
skirts = np.maximum(soft(1010, 950, j.rest[:, 1]), soft(1230, 1130, j.rest[:, 1]) * soft(20, -20, j.rest[:, 2])) * (arm < .3)
for k in range(10):
    h_, n_, d_, _, _ = above(j.v); push = skirts * np.where((d_ < 45) & (h_ > -40), np.clip(5 - h_, 0, 8), 0)
    if k == 0: print('skirts under the trousers', int((push > 5).sum()))
    push = np.maximum(push, j.L @ push); j.v = j.v + n_ * (push * .6)[:, None]
h_, n_, d_, i_, g_ = above(j.v); g_ = g_ / g_.sum(1, keepdims=True); print('left', int(((h_ < 0) & (d_ < 45) & (skirts > .5)).sum())); mix_ = skirts * soft(60, 25, d_); W_ = (under.w[i_] * g_[..., None]).sum(1)
for k in range(25): mix_ = j.L @ mix_; W_ = j.L @ W_
j.w = j.w * (1 - mix_[:, None]) + W_ * mix_[:, None]
j.n = normals(j.v, j.f); j.sewn = sewn
for i, n_ in NV_.items(): j.n[i] = n_
ft = j.f; am = arm[ft].mean(1) > .5; side_f = np.where(j.rest[ft][:, :, 0].mean(1) > 0, 1, -1); front_f = (j.rest[ft][:, :, 2].mean(1) < 0); pan = np.where(am, 2 + (side_f > 0), (side_f > 0) & front_f)  # trunk apart at the front, sleeves
NJ = j.n; edgeset = np.zeros(len(j.v), bool); pv = np.full(len(j.v), -1)
g_ = arm[ft]; e1, e2 = j.rest[ft[:, 1]] - j.rest[ft[:, 0]], j.rest[ft[:, 2]] - j.rest[ft[:, 0]]; nf = np.cross(e1, e2); A2 = (nf ** 2).sum(1, keepdims=True) + 1e-9; gr = (np.cross(nf, e2) * -(g_[:, 1:2] - g_[:, :1]) + np.cross(nf, e1) * (g_[:, 2:] - g_[:, :1])) / A2; gv = np.zeros((len(j.v), 3)); cnt = np.zeros(len(j.v))
for q in range(3): np.add.at(gv, ft[:, q], gr); np.add.at(cnt, ft[:, q], 1)
gv = gv / cnt[:, None]; gv = j.L @ (j.L @ gv); seamd = np.clip((arm - .5) / np.maximum(np.linalg.norm(gv, axis=1), 1e-3), -39, 39)  # how far from where the sleeve is set in, millimetres
for _ in range(6): seamd = .4 * seamd + .6 * (j.L @ seamd)
for k in np.unique(pan):
    T = ft[pan == k]; u, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); p = j.rest[u]
    if k >= 2: uv = sleeve_uv(p, 'R' if k == 3 else 'L'); uv[:, 0] = np.where(np.abs(uv[:, 0]) > 150, np.abs(uv[:, 0]) * np.sign(np.median(np.sign(uv[:, 0]))) if False else uv[:, 0], uv[:, 0]); wrap = np.ptp(uv[T][:, :, 0], axis=1) > 180; uv = uv + [2000 + 1000 * (k - 2), 0]
    else: uv = cloth_uv(j, 0)[u]; wrap = np.ptp(uv[T][:, :, 0], axis=1) > 500
    if wrap.any():  # points where the round closes are there twice
        T = T.copy(); full = 62 * 2 * np.pi if k >= 2 else 190 * 2 * np.pi; mid_ = 2000 + 1000 * (k - 2) if k >= 2 else 0; Tw = T[wrap]; lowp = np.unique(Tw[uv[Tw][:, :, 0] < mid_]); mp = np.full(len(u), -1); mp[lowp] = len(u) + np.arange(len(lowp)); T[wrap] = np.where((uv[Tw][:, :, 0] < mid_), mp[Tw], Tw); u = np.r_[u, u[lowp]]; uv = np.r_[uv, uv[lowp] + [full, 0]]
    add('jacket', j.v[u], T, j.w[u], uv, np.stack([.5 + seamd[u] / 80, np.zeros(len(u))], 1), NJ[u])
LP = loops(ft); neckL = max((L for L in LP if j.rest[L][:, 1].max() > 1500), key=len); body_ok = (j.w[ft][:, :, armk].sum(2).max(1) < .6)
for L in LP: V, T, W, N, dk = roll(j, L); uv = np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(j.rest[np.r_[L, L[:1]]], axis=0), axis=1))], 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1); add('jacket', V, T, W, uv, np.stack([np.ones(len(V)), dk], 1), N)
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
front_ok = body_ok & (j.rest[ft][:, :, 2].mean(1) < 30)
# ---- lapels: from the button up to the notch, along the edge of the opening
edge = j.rest[neckL]; VT = C7[1] - 78
def rolled(y, m):  # the edge of the opening at a height, on one side
    e = edge[(edge[:, 0] * m > 0) & (edge[:, 2] < 10)]; o = np.argsort(e[:, 1]); return np.stack([np.interp(y, e[o, 1], e[o, k]) for k in range(3)], 1)
marks = {}
for m in (1, -1):
    ny, ns = 44, 15; t = np.linspace(0, 1, ny); y = TOP - 4 + (VT + 26 - TOP + 4) * t; E = rolled(y, m); wide = 90 * np.interp(t, [0, .12, .4, .74, .86, 1], [.02, .20, .66, 1., .70, .62]) ; s = np.linspace(0, 1, ns); P = E[:, None] + np.array([m, 0, 0]) * (wide[:, None] * s[None])[..., None]; P[..., 1] += (8 * s[None] * soft(.6, .8, t)[:, None]) - 26 * soft(.80, 1, t)[:, None] * s[None]; Hh = 2.8 + 4.6 * np.exp(-((s * wide[:, None]) / 11) ** 2) * soft(0, .12, t)[:, None]; V, W, n = sheet(P, Hh, where=front_ok)
    e3 = j.tri(j.rest, E, front_ok); V0, W0 = j.lay(*e3, np.zeros(ny)); inn = unit(V[:, 0] - V[:, 2]); r = np.stack([V0 + inn * .5 - n[:, 0] * 1.5, V0 + inn * 2.6 + n[:, 0] * .8, V0 + inn * 2.6 + n[:, 0] * 4.], 1); V = np.concatenate([r, V], 1); W = np.concatenate([np.repeat(W0[:, None], 3, 1), W], 1); n = np.concatenate([np.repeat(n[:, :1], 3, 1), n], 1); uv = np.stack([np.repeat((np.r_[[-6, -3, -1], s * 90])[None], ny, 0) * m + 4200, np.repeat(y[:, None], ns + 3, 1)], -1); piece('jacket', *skirt(V, W, n, uv, (1, 3)))
    marks[m] = (P[int(ny * .86), int(ns * .72)], E[-6])
# ---- collar: stands up round the neck, falls over on to the shoulders, ends in two long points
L = neckL; o = j.rest[L]; ok = o[:, 1] > VT + 2; k0 = np.where(ok & ~np.roll(ok, 1))[0][0]; L = np.roll(L, -k0); L = L[j.rest[L][:, 1] > VT + 2]; r = j.rest[L]
if r[0, 0] < 0: L = L[::-1]; r = r[::-1]
u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; nn = 96; a = np.linspace(0, u[-1], nn); sm = lambda q: np.stack([np.convolve(np.pad(np.interp(a, u, q[:, k]), 6, mode='edge'), np.ones(13) / 13, 'valid') for k in range(q.shape[1])], 1)
rp, vp, wp = sm(r), sm(j.v[L]), sm(j.w[L]); tang = unit(np.gradient(rp, axis=0)); tr, ba = j.tri(j.rest, rp, body_ok); rn = normals(j.rest, ft); rno = unit((rn[tr] * ba[..., None]).sum(1)); outr = np.cross(tang, rno); outr *= np.sign((outr * (rp - [0, rp[:, 1].mean(), C7[2] - 52])).sum(1)).mean(); outr = unit(outr); vn = unit((j.sn[tr] * ba[..., None]).sum(1)); f_ = np.abs(a / a[-1] * 2 - 1)  # 0 at the nape, 1 at the ends
axis = unit(at('head') - at('spine01')); stand = 30 * (1 - .75 * soft(.45, 1., f_)); vt = unit(np.gradient(vp, axis=0)); outv = np.cross(vt, vn); c0 = vp.mean(0); outv *= np.sign((outv * (vp - c0)).sum(1).mean()); lean = unit(axis * (.92 - .5 * soft(.4, 1, f_))[:, None] + vn * (.25 + .5 * soft(.4, 1, f_))[:, None] - outv * .12)
fall = 60 + 46 * soft(.5, .96, f_); ns = 14; S_ = np.linspace(0, 1, ns); rows, wr, nr = [], [], []
for h in np.linspace(0, 1, 6): rows.append(vp - vn * 1.5 + lean * (stand * h)[:, None] + outv * (-1.2 * h)); wr.append(wp); nr.append(-outv)
top = vp + lean * stand[:, None]
for g in (.35, .8): rows.append(top + lean * (3.0 * np.sin(g * np.pi))[None] + outv * (3.2 * (1 - np.cos(g * np.pi)))); wr.append(wp); nr.append(lean)
skew = np.sign(a / a[-1] * 2 - 1) * 40 * soft(.6, 1, f_) ** 1.5
for i, q in enumerate(S_):
    d = fall * q; P = rp + outr * d[:, None] + tang * (skew * q ** 1.2)[:, None]; tr, ba = j.tri(j.rest, P, body_ok); bul = stand * (1 - q) ** 2.2 * .86 + 4.2; X, Wq = j.lay(tr, ba, bul * 0 + 4.2 + 3 * (1 - q)); Xn = unit((j.sn[tr] * ba[..., None]).sum(1)); free_ = top + outv * (6.4 + d[:, None] * .55) - lean * (d * .75 + 1)[:, None]; mix = soft(.0, .62, q); rows.append(free_ * (1 - mix) + X * mix); wr.append(wp * (1 - mix) + Wq * mix); nr.append(unit(outv * (1 - mix) + Xn * mix))
V, W, n = np.stack(rows), np.stack(wr), np.stack(nr); uv = np.stack([np.repeat(a[None], len(rows), 0) + 4400, np.repeat(np.r_[np.linspace(-34, -4, 6), -3, -1, S_ * 60][:, None], nn, 1)], -1); piece('jacket', *skirt(V, W, n, uv, (1, 2, 3)))
# ---- the left front lies over the right one as far as it is buttoned
y = np.linspace(LOW - 8, TOP + 2, 30); x = np.linspace(-34, 19, 12); P = np.stack([np.repeat(x[None], 30, 0), np.repeat(y[:, None], 12, 1), np.full((30, 12), -200.)], -1); fr = np.where(front_ok)[0]; cz = cKDTree(j.rest[ft[fr]].mean(1)[:, :2]); P[..., 2] = j.rest[ft[fr]].mean(1)[cz.query(P[..., :2])[1], 2]; Hh = np.repeat(np.interp(x, [-34, 0, 19], [.2, 1.6, 2.6])[None], 30, 0); V, W, n = sheet(P, Hh, where=front_ok); piece('jacket', *skirt(V, W, n, np.stack([P[..., 0] + 600, P[..., 1]], -1), (0, 3)))
# ---- buttons
def button(p, n, up, w, r=10.5, kind='horn'):
    n = unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x); prof = [(0, 1.7), (.30, 1.7), (.62, 1.8), (.74, 2.5), (.88, 2.75), (.98, 2.2), (1, 1.2), (.86, .1)]; a = np.linspace(0, 2 * np.pi, 28, endpoint=False); R_ = np.stack([np.stack([np.cos(a) * q * r, np.sin(a) * q * r, np.full(28, h)], 1) for q, h in prof]); R_ = np.concatenate([R_, R_[:, :1]], 1); V, T = grid(R_); V3 = p + V @ np.stack([x, y, n]); T = facing(V3, T, unit(V3 - p + n * 2)); add(kind, V3, T, np.repeat(w[None], len(V3), 0), V[:, :2])
def button_at(rest, where, lift, r=10.5): tr, ba = j.tri(j.rest, np.array([rest], float), where); V, W = j.lay(tr, ba, np.array([lift])); n = unit((j.sn[tr] * ba[..., None]).sum(1)); button(V[0], n[0], np.array([0, 1, 0.]), W[0], r)
for y_ in (TOP - 12, (TOP + LOW) / 2 - 2, LOW + 10): z_ = j.rest[ft[fr]].mean(1)[cz.query([[4, y_]])[1][0], 2]; button_at((4, y_, z_), front_ok, 2.6)
# ---- pockets with flaps on the hips
SEAT = float(np.load(WORK + 'jacket.npz')['seat'])
for m in (1, -1):
    want = np.array([m * 190, SEAT + 170, 1004.]); cand = trunk & (s_ == m) & (j.sn[:, 0] * m > .5); i = np.where(cand)[0][np.argmin(np.linalg.norm((j.smooth[cand] - want) * [.3, 1, 1], axis=1))]; p0 = j.smooth[i]; q = j.smooth.copy()
    for _ in range(40): q += .6 * (j.L @ q - q)
    nq = normals(q, ft); n0 = unit(nq[i]); x = unit(np.cross([0, 1, 0], n0)) * m; x = x * np.sign(x[2] + 1e-9) * -1; x = unit(x + np.array([0, .06, 0])); y_ = unit(np.cross(n0, x)); y_ *= np.sign(y_[1]); X = np.linspace(-69, 69, 30); Yy = np.linspace(4, -58, 14); G = q[i] + X[None, :, None] * x + Yy[:, None, None] * y_; ok = body_ok & (j.rest[ft][:, :, 0].mean(1) * m > 60); T = ft[ok]; c = q[T].mean(1); tr, ba = j.tri(q, G.reshape(-1, 3), ok); g = lambda a_: (a_[tr] * ba[..., None]).sum(1); n = unit(g(nq)); base = g(q); up = ((g(j.v) - base) * n).sum(1).reshape(14, 30); up = np.maximum(gaussian_filter(maximum_filter(up, 5), 1.6), up + .5); drop = np.linspace(0, 1, 14)[:, None]; H_ = up + 1.4 + 1.8 * soft(0, .2, drop); corner = np.clip((np.abs(X)[None] - 55) / 14, 0, 1) * np.clip((drop - .72) / .28, 0, 1); V = (base + n * H_.reshape(-1, 1)).reshape(14, 30, 3) + y_ * (corner ** 2 * 11)[..., None]; W = g(j.w).reshape(14, 30, -1); n3 = n.reshape(14, 30, 3); uv = np.stack([np.repeat(X[None], 14, 0) + 700, np.repeat(Yy[:, None], 30, 1)], -1); piece('jacket', *skirt(V, W, n3, uv, (0, 1, 2, 3), 1.8)); button((V[9, 14] + V[9, 15]) / 2 + n3[9, 14] * .6, n3[9, 14], y_, W[9, 14], 9.5)
# ---- cuffs turned back, a button on each
for s, m in (('R', 1), ('L', -1)):
    w0, d, bk, sd, A, Z, rr_ = CUFF[s]; ca, sa = np.cos(A), np.sin(A); V = w0 - d * (Z[:, None] + 7 * ca[None] * np.linspace(0, 1, len(Z))[:, None] ** 2)[..., None] + bk * (rr_ * ca)[..., None] + sd * (rr_ * sa)[..., None]; n = np.repeat((bk * ca[:, None] + sd * sa[:, None])[None], len(Z), 0); W = np.repeat(np.repeat(one('lowerarm01.' + s, 1)[None], 57, 1), len(Z), 0); uv = np.stack([np.repeat((A * 44)[None], len(Z), 0) + 800, np.repeat(Z[:, None], 57, 1)], -1); q = skirt(V, W, n, uv, (1,), 2.4); v, t = grid(q[0]); t = facing(v, t, q[2].reshape(-1, 3)); N = normals(v, t).reshape(q[0].shape); N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1]); add('jacket', v, t, q[1].reshape(len(v), -1), q[3].reshape(-1, 2), np.tile([1., 0], (len(v), 1)), N.reshape(-1, 3))
    k_ = int(np.argmin(np.abs(A - (.55 * m)))); button(V[9, k_] + n[9, k_] * .8, N[9, k_], d, W[9, k_], 9.5)
np.savez_compressed(WORK + 'jacket_marks.npz', opening=j.v[neckL])
exec(open(__file__.replace('tailor.py', 'shirt.py')).read())
# ======== trousers
t = Cloth('trousers'); r = t.rest
# pressed: below the knee the small folds are ironed out and a crease runs down the front and the back
m_ = soft(560, 400, r[:, 1])[:, None]; keep_ = np.ones(len(r)); keep_[t.edge] = 0; D_ = t.v
for k in range(150): D_ = D_ + keep_[:, None] * m_ * (.5 if k % 2 == 0 else -.515) * (t.L @ D_ - D_)
for l_ in loops(t.f):  # the hem follows
    if r[l_][:, 1].max() < 700:
        q_ = D_[l_]
        for k in range(150): q_ = q_ + (.5 if k % 2 == 0 else -.515) * ((np.roll(q_, 1, 0) + np.roll(q_, -1, 0)) / 2 - q_)
        D_[l_] = q_
for k in range(6): D_ = D_ + keep_[:, None] * m_ * (.5 if k % 2 == 0 else -.51) * (t.L @ D_ - D_)
t.v = D_; t.n = normals(t.v, t.f); sh = np.load(WORK + 'shoes.npz'); YT = 400.; fx = {}
def round_mean(a, x, at, wide):  # a value round the leg, evened out
    w = np.exp(-(((at[:, None] - a[None] + np.pi) % (2 * np.pi) - np.pi) / wide) ** 2) + 1e-12; return (w[..., None] * x[None]).sum(1) / w.sum(1, keepdims=True)
for m in (1, -1):
    # below the calf the legs fall straight, from where the cloth hangs to a hem that clears the heel and lies on the shoe in front
    X_ = sh['v'][(sh['v'][:, 0] > 0) == (m > 0)]; S_ = sh['v'][((sh['v'][:, 0] > 0) == (m > 0)) & sh['sock']]; c_ = S_[S_[:, 1] < np.percentile(S_[:, 1], 60)].mean(0); y0 = X_[:, 1].min()
    o_ = X_.min(0); top_ = np.full(tuple(((X_.max(0) - o_)[[0, 2]] / 5).astype(int) + 1), -1e3); np.maximum.at(top_, tuple(((X_ - o_)[:, [0, 2]] / 5).astype(int).T), X_[:, 1]); top_ = maximum_filter(top_, 5)
    leg = ((r[:, 0] > 0) == (m > 0)) & (r[:, 1] < YT + 90); cx, cz_ = r[leg & (r[:, 1] < YT)][:, [0, 2]].mean(0); phi_ = np.arctan2(r[:, 0] - cx, r[:, 2] - cz_); A_ = np.linspace(-np.pi, np.pi, 73)
    ring = lambda y_: round_mean(phi_[g_i], t.v[g_i], A_, .22) if (g_i := np.where(leg & (np.abs(r[:, 1] - y_) < 11))[0]).size else None
    P0, Pu = ring(YT), ring(YT + 70); T0 = unit(P0 - Pu); L_ = np.where(leg & np.isin(np.arange(len(r)), t.edge))[0]; hy = round_mean(phi_[L_], r[L_][:, 1:2], A_, .1)[:, 0]
    dx, dz = np.sin(A_), np.cos(A_); foot_ = unit((X_[X_[:, 2] < np.percentile(X_[:, 2], 10)].mean(0) - c_) * [1, 0, 1]); side_ = np.array([-foot_[2], 0, foot_[0]]); side_ *= np.sign(side_[0]); bk_ = ((c_ - X_) @ foot_).max() + 9; rr = X_[((X_ - c_) @ foot_) < 30]; sw = np.abs((rr - c_) @ side_).max() + 8; fw_ = 92.; mid_ = (fw_ - bk_) / 2; P1 = c_ + foot_ * mid_ + side_ * (dx * max(60, sw))[:, None] - foot_ * (dz * (fw_ + bk_) / 2)[:, None]; fr_ = ((1 - dz) / 2); print('heel', bk_.round(), 'side', sw.round())
    y_ = y0 + 24 + 34 * fr_ ** 1.5; i_ = ((P1 - o_)[:, [0, 2]] / 5).astype(int); inn = (i_ >= 0).all(1) & (i_ < top_.shape).all(1); lift = np.zeros(73); lift[inn] = np.clip(top_[tuple(i_[inn].T)] + 7 - y_[inn], 0, 90) * soft(.40, .62, fr_[inn]); lift = np.maximum(gaussian_filter(maximum_filter(lift[:-1], 5, mode='wrap'), 3, mode='wrap'), 0); P1[:, 1] = y_ + np.r_[lift, lift[0]]; print('hem round', np.linalg.norm(np.diff(P1, axis=0), axis=1).sum().round(), 'was', np.linalg.norm(np.diff(t.v[loops(t.f)[0]], axis=0), axis=1).sum().round(), 'lifted', lift.max().round())
    lo_ = np.where(leg & (r[:, 1] < YT + 40))[0]; ip = lambda F: np.stack([np.interp(phi_[lo_], A_, F[:, k]) for k in range(F.shape[1])], 1); u_ = ((YT - r[lo_, 1]) / (YT - np.interp(phi_[lo_], A_, hy)))[:, None]; uc = np.clip(u_, 0, 1.); a0, a1, t0 = ip(P0), ip(P1), ip(T0); ln = np.linalg.norm(a1 - a0, axis=1, keepdims=True); m0 = t0 * ln * .8; m1 = (a1 - a0) * .95
    H = a0 * (2 * uc ** 3 - 3 * uc ** 2 + 1) + m0 * (uc ** 3 - 2 * uc ** 2 + uc) + a1 * (3 * uc ** 2 - 2 * uc ** 3) + m1 * (uc ** 3 - uc ** 2); mix_ = soft(YT + 5, YT - 45, r[lo_, 1])[:, None]; t.v[lo_] = t.v[lo_] * (1 - mix_) + H * mix_
    wf = (.55 * soft(.45, 1, uc[:, 0]) * soft(.35, .9, np.interp(phi_[lo_], A_, fr_)))[:, None]; t.w[lo_] = t.w[lo_] * (1 - wf) + wf * np.eye(len(name))[np.full(len(lo_), name.index('foot.' + ('R' if m > 0 else 'L')))]
for k in range(8): t.v = t.v + ((r[:, 1] < YT + 80) & (r[:, 1] > YT - 90) & (keep_ > 0))[:, None] * .5 * (t.L @ t.v - t.v)
t.n = normals(t.v, t.f); a_ = np.abs(np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15)) * 95; press = np.exp(-(np.abs(a_ - 298.5) / 9)) + .6 * np.exp(-(a_ / 9)); t.v = t.v + t.n * (press * 4.5 * soft(640, 480, r[:, 1]))[:, None]
t.n = normals(t.v, t.f)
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
np.savez_compressed(WORK + 'clothes.npz', **out)
