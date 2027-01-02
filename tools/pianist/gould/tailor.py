"""Everything a tailor adds to the draped cloth: the collar that stands open over the vest, the placket, sleeves gathered where the cuffs begin, ribbed bands on the vest, pleats and creases in the trousers. All in the seated pose. The cuffs themselves go with the hands: src/scene/men/gould-cuffs.ts. -> clothes.npz"""
import os, sys; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import body as bd; from scipy.spatial import cKDTree; import scipy.sparse as sp, scipy.sparse.csgraph; from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter; from scipy.interpolate import RegularGridInterpolator
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; R1, P1 = bd.pose(1.); J = P1.copy(); P1 = P1 - np.einsum('bij,bj->bi', R1, A0); BW = b['W'].astype(float); BF = b['F']; BT = np.r_[BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]; BT = BT[(BT[:, 0] != BT[:, 1]) & (BT[:, 1] != BT[:, 2]) & (BT[:, 0] != BT[:, 2])]
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1); at = lambda n: J[name.index(n)]; one = lambda n, k: np.eye(len(name))[np.full(k, name.index(n))]; K = np.load(WORK + 'cut-shirt.npz'); BUTTON, TAIL, VTOP, VHEM, WAIST = [float(K[k]) for k in ('BUTTON', 'TAIL', 'VTOP', 'VHEM', 'WAIST')]; C7 = A0[name.index('neck01')]
def loops(T):
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = {(a, b_) for a, b_ in e.tolist()}; nx = {a: b_ for a, b_ in k if (b_, a) not in k}; out = []
    while nx:
        s, n = nx.popitem(); L = [s]
        while n != s and n in nx: L.append(n); n = nx.pop(n)
        out.append(np.array(L))
    return out
class Cloth:
    def __init__(s, file):
        d = np.load(WORK + file + '.npz'); s.f = d['f']; s.w = d['w'].astype(float); s.rest = d['rest'] - np.load(WORK + f'cut-{file}.npz')['c0']; s.v = d['v'].astype(float); s.L = around(s.f, len(s.v)); edge = np.unique(np.concatenate(loops(s.f))); m = np.ones(len(s.v)); m[edge] = 0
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
def press(c, m, n, k0=.5, k1=-.515):
    keep_ = np.ones(len(c.v)); keep_[c.edge] = 0; D_ = c.v
    for k in range(n): D_ = D_ + (keep_ * m)[:, None] * (k0 if k % 2 == 0 else k1) * (c.L @ D_ - D_)
    for l_ in loops(c.f):
        q_ = D_[l_]
        for k in range(n): q_ = q_ + m[l_][:, None] * (k0 if k % 2 == 0 else k1) * ((np.roll(q_, 1, 0) + np.roll(q_, -1, 0)) / 2 - q_)
        D_[l_] = q_
    for k in range(6): D_ = D_ + (keep_ * m)[:, None] * (.5 if k % 2 == 0 else -.51) * (c.L @ D_ - D_)
    c.v = D_; c.n = normals(c.v, c.f)

armk = [i for i, n in enumerate(name) if 'upperarm' in n or 'lowerarm' in n]; ax = {s: (A0[name.index('upperarm01.' + s)], A0[name.index('lowerarm01.' + s)], b['wrist0'][0 if s == 'L' else 1]) for s in 'RL'}
t, v, s_ = Cloth('trousers'), Cloth('vest'), Cloth('shirt'); arm = s_.w[:, armk].sum(1)
def over(V, c, k=3):
    """how far places lie above a cloth, which way is up there, how near it is, and the cloth's points"""
    d, i = cKDTree(c.v).query(V, k=k); n = unit(c.n[i].mean(1)); return ((V - c.v[i].mean(1)) * n).sum(1), n, d[:, 0], i
def sleeve_uv(p, s):
    """round the arm (0 at the back of the elbow) and along it from the shoulder"""
    a, e, w = ax[s]; d1, d2 = unit(e - a), unit(w - e); l1 = np.linalg.norm(e - a); t = (p - a) @ d1; far = t > l1; q = np.where(far[:, None], p - e, p - a); d = np.where(far[:, None], d2, d1); al = (q * d).sum(1); rad = q - d * al[:, None]; bk = np.array([0, 0, 1.]); bk = unit(bk - d * (d @ bk)[:, None]); sd = np.cross(d, bk); return np.stack([np.arctan2((rad * sd).sum(1), (rad * bk).sum(1)) * 72, al + np.where(far, l1, 0)], 1)
# the corner of his shoulder is rounded off, all he wears there together: what lies over what stays so
SHOULDERS = []
for s in 'RL':
    m = 1 if s == 'R' else -1; u_ = unit(np.array([m * .72, .70, 0])); q = s_.v[(arm > .15) & (arm < .9) & (s_.v[:, 0] * m > 100)]; S_ = q[np.argsort(q @ u_)[-12:]].mean(0); print('corner of the shoulder', S_.round(), end=' '); SHOULDERS.append(S_ - 22 * u_)
    for c in (v, s_): d = np.linalg.norm((c.v - S_) * [1, 1, .62], axis=1); c.v -= u_ * (26 * np.exp(-(d / 84) ** 2))[:, None]; c.n = normals(c.v, c.f)
print()
# ======== the vest first: everything else makes way for it
h, n_, d_, _ = over(v.v, t); v.v += n_ * (np.clip(8 - h, 0, 14) * (d_ < 45) * (h > -40))[:, None]; v.v += .5 * (v.L @ v.v - v.v) * (1 - np.isin(np.arange(len(v.v)), v.edge))[:, None]; v.n = normals(v.v, v.f)
VE = v.rest[v.edge]; press(v, .8 * soft(40, 8, cKDTree(VE).query(v.rest)[0]), 8)
q_ = np.concatenate([v.rest[l] for l in loops(v.f) if np.abs(v.rest[l][:, 0].mean()) > 100]); press(v, .9 * soft(70, 20, cKDTree(q_).query(v.rest)[0]) * soft(q_[:, 1].min() + 110, q_[:, 1].min() + 60, v.rest[:, 1]), 40, .5, -.42); v.n = normals(v.v, v.f)  # the armhole is round under his arm
# knitting holds to him below the chest: it does not hang down from there like a curtain, where his forearms have to pass
BS = seat(b['V0'].astype(float), BW); trunk = BW[:, armk].sum(1) < .3; SN = normals(BS, BT)[trunk]; ST = BS[trunk]; tb = cKDTree(ST)
def loose(V): d, i = tb.query(V, k=12); w = np.exp(-(d / 22) ** 2) + 1e-9; w /= w.sum(1, keepdims=True); n = unit((SN[i] * w[..., None]).sum(1)); return ((V - (ST[i] * w[..., None]).sum(1)) * n).sum(1), n
ds_, is_ = cKDTree(v.rest).query(s_.rest, k=4); ws_ = 1 / (ds_ + 1.) ** 2; ws_ /= ws_.sum(1, keepdims=True); near_ = soft(40, 12, ds_[:, 0]) * (arm < .5); fr_ = soft(1440, 1340, v.rest[:, 1]) * soft(45, -10, v.rest[:, 2]) * soft(VHEM + 30, VHEM + 120, v.rest[:, 1])
for k in range(4):
    h, n = loose(v.v); D_ = -n * (np.clip(h - 13, 0, 90) * fr_)[:, None]
    for _ in range(50): D_ = .5 * D_ + .5 * (v.L @ D_)
    print('loose', np.percentile(h[fr_ > .9], [5, 50, 90, 100]).round(), end=' '); v.v += D_; s_.v += (D_[is_] * ws_[..., None]).sum(1) * near_[:, None]
press(v, .9 * soft(0, .5, v.L @ (v.L @ fr_)), 60); press(s_, .9 * soft(0, .5, (fr_[is_] * ws_).sum(1) * near_), 60); h, n_, d_, _ = over(v.v, t); v.v += n_ * (np.clip(8 - h, 0, 14) * (d_ < 45) * (h > -40))[:, None]; v.n = normals(v.v, v.f); s_.n = normals(s_.v, s_.f); print()
# ======== sleeves: gathered into the cuff in small folds. The cuff is a band round the wrist in the frame of the hand
ALONG = unit(np.array([-.164, -.082, 1.])); CUFF = 64.
def hand(s):
    """from him to the frame of a hand, and back; the right hand is the left one mirrored"""
    m = np.array([1 if s == 'L' else -1, 1, 1.]); w = b['wrist'][0 if s == 'L' else 1] * m; Q = between(ALONG, at('lowerarm01.' + s) * m - w); return lambda p: (p * m - w) @ Q, lambda q: (w + q @ Q.T) * m
dw_ = lambda s: np.abs(hand(s)[0](s_.v)[:, 2] - CUFF)
# ---- where a fold has gone through itself the inside of the cloth shows from outside: there it is smoothed until it does not
def inside_out(c, ok, ND=60, cell=3.):
    o = c.v.copy()
    for _ in range(60): o = c.L @ o
    o = unit(normals(o, c.f)[c.f].sum(1)); i = np.arange(ND) + .5; e_ = 1 - 2 * i / ND; g = np.pi * (1 + 5 ** .5) * i; q = np.sqrt(1 - e_ ** 2); D = np.stack([q * np.cos(g), e_, q * np.sin(g)], 1); bad = np.zeros(len(c.v)); fn = np.cross(c.v[c.f[:, 1]] - c.v[c.f[:, 0]], c.v[c.f[:, 2]] - c.v[c.f[:, 0]]); good = ok[c.f].all(1)
    for d in D:
        x = unit(np.cross(d, [.3, .9, .2])); y = np.cross(d, x); q = np.stack([c.v @ x, c.v @ y, -(c.v @ d)], 1); lo = q[:, :2].min(0) - cell; S = np.ceil((q[:, :2].max(0) - lo) / cell).astype(int) + 2; _, id_, _ = raster(np.c_[(q[:, :2] - lo) / cell, q[:, 2]], c.f.astype(np.int32), S[1], S[0]); seen = np.bincount(id_[id_ >= 0].ravel(), minlength=len(c.f)); k = (seen > 0) & good & ((fn @ d) < -.15 * np.linalg.norm(fn, axis=1)) & (o @ d > .15); np.add.at(bad, c.f[k].ravel(), np.repeat(seen[k], 3))
    return bad
for k in range(10):
    bad = inside_out(v, v.rest[:, 2] < 60); print('vest inside out', int(bad.sum()), end=' ')
    if bad.sum() < 4: break
    m_ = (bad > 1).astype(float)
    for _ in range(4): m_ = np.maximum(m_, .92 * (v.L @ m_ > .02))
    for _ in range(4): m_ = v.L @ m_
    m_[v.edge] = 0; o_ = v.v.copy()
    for _ in range(14): v.v = v.v + (m_ * .7)[:, None] * (v.L @ v.v - v.v)
    s_.v += ((v.v - o_)[is_] * ws_[..., None]).sum(1) * near_[:, None]; v.n = normals(v.v, v.f)
s_.n = normals(s_.v, s_.f)
for s in 'RL':  # cloth that slipped through the arm while he bent it goes back to its own side of it
    a, e, w = ax[s]; ea, ee, ew = at('upperarm01.' + s), at('lowerarm01.' + s), b['wrist'][0 if s == 'L' else 1]; r0 = s_.rest; l1, l2 = np.linalg.norm(e - a), np.linalg.norm(w - e); far = ((r0 - e) @ unit(unit(e - a) + unit(w - e))) > 0; d1 = np.where(far[:, None], unit(w - e), unit(e - a)); o0 = np.where(far[:, None], e, a); q = r0 - o0; al = (q * d1).sum(1); rad = unit(q - d1 * al[:, None]); D1, O1 = np.where(far[:, None], unit(ew - ee), unit(ee - ea)), np.where(far[:, None], ee, ea); ix_ = [name.index(k + s) for k in ('upperarm01.', 'lowerarm01.')]; R_ = R1[ix_]; rad = np.where(far[:, None], rad @ R_[1].T, rad @ R_[0].T); rad = unit(rad - D1 * (rad * D1).sum(1)[:, None]); m = (arm > .93) & (r0[:, 0] * (1 if s == 'R' else -1) > 0) & (hand(s)[0](s_.v)[:, 2] > CUFF + 55)
    for k in range(6): q = s_.v - O1; al = (q * D1).sum(1); off = q - D1 * al[:, None]; h = (off * rad).sum(1); back = np.clip(16 - h, 0, 34) * (m & (h < 8)); back = np.maximum(back, .85 * (s_.L @ back)); s_.v += rad * back[:, None] * .7
s_.n = normals(s_.v, s_.f); dw = np.minimum(*[np.abs(hand(s)[0](s_.v)[:, 2] - CUFF) for s in 'RL']); look_ = (arm > .5) & (dw > 45)
for k in range(6):
    bad = inside_out(s_, look_); print('inside out', int(bad.sum()), end=' ')
    if bad.sum() < 4: break
    m_ = (bad > 5).astype(float)
    for _ in range(3): m_ = np.maximum(m_, .92 * (s_.L @ m_ > .02))
    for _ in range(3): m_ = s_.L @ m_
    m_[s_.edge] = 0
    for _ in range(10): s_.v = s_.v + (m_ * .7)[:, None] * (s_.L @ s_.v - s_.v)
    s_.n = normals(s_.v, s_.f)
print()
mid_ = lambda z: np.stack([-1.1 - .164 * (z - 4), -3.4 - .082 * (z - 4)], -1); CR = np.array([38.2, 31.8])
for s in 'RL':
    to, back_ = hand(s); q = to(s_.v); on = (s_.w[:, name.index('lowerarm01.' + s)] > .5) & (q[:, 2] < 175); lo = np.where(on)[0]; q = q[lo]; c_ = mid_(q[:, 2]); r = q[:, :2] - c_; a = np.arctan2(r[:, 1] / CR[1], r[:, 0] / CR[0]); rim = np.isin(lo, s_.edge); o_ = np.argsort(a[rim]); zr = np.interp(a, a[rim][o_], q[rim, 2][o_], period=2 * np.pi)
    z = CUFF - 6 + np.maximum(q[:, 2] - zr, 0) * (1 + 0 * zr); z = np.where(q[:, 2] > 150, q[:, 2], z + (q[:, 2] - z) * soft(0, 110, q[:, 2] - zr)); k = soft(CUFF, CUFF + 46, z); ring = np.stack([np.cos(a), np.sin(a)], 1) * CR; full = np.hypot(r[:, 0], r[:, 1]); wide = np.hypot(ring[:, 0], ring[:, 1]); gather = np.exp(-((z - CUFF - 15) / 17) ** 2) * (1.9 * np.sin(a * 13 + .6 * np.sin(3 * a)) + 1.1 * np.sin(a * 21 + 2 + np.sin(a * 2))); puff = wide + 9 * soft(CUFF - 2, CUFF + 20, z); rad = np.maximum(puff * (1 - k) + full * k, wide * (.985 if 1 else 0)) + gather; q2 = np.c_[mid_(z) + np.stack([np.cos(a), np.sin(a)], 1) * 0 + (ring / wide[:, None]) * rad[:, None], z]
    s_.v[lo] = back_(q2)
s_.n = normals(s_.v, s_.f)
# ---- what of the shirt lies under the vest stays there; the tail hangs over the trousers, and both go where those go
hole = cKDTree(v.rest[[i for l in loops(v.f) if np.abs(v.rest[l][:, 0].mean()) > 100 for i in l]]).query(s_.rest)[0]; dr, ir = cKDTree(v.rest).query(s_.rest); ved = np.zeros(len(v.v), bool); ved[v.edge] = True
def under():
    """which of it the vest covers now, and how far it is from the edges of the vest"""
    d, i = cKDTree(v.v).query(s_.v); h = ((s_.v - v.v[i]) * v.n[i]).sum(1); de = cKDTree(v.v[v.edge]).query(s_.v)[0]; return (d < 45) & ~ved[i] & (np.where(hole < 75, h < 34, h < -1) | (dr < 20) & ~ved[ir] & (arm < .6)), de  # what comes out of the armhole does so at its edge and not through the knitting
def lines(pick):
    """points along edges of the vest, close together, and which way is in from each"""
    P, I, N = [], [], []
    for l in loops(v.f):
        if not pick(v.rest[l]): continue
        q = v.v[l]; q = .5 * q + .25 * (np.roll(q, 1, 0) + np.roll(q, -1, 0)); tg = unit(np.roll(q, -1, 0) - np.roll(q, 1, 0)); n = unit(v.n[l]); inn = np.cross(n, tg); inn *= np.sign((inn * ((v.L @ (v.L @ v.v))[l] - q)).sum(1).mean())
        for a_ in np.arange(0, 1, .2): P.append(q * (1 - a_) + np.roll(q, -1, 0) * a_); I.append(unit(inn * (1 - a_) + np.roll(inn, -1, 0) * a_)); N.append(unit(n * (1 - a_) + np.roll(n, -1, 0) * a_))
    return np.concatenate(P), np.concatenate(I), np.concatenate(N)
def emerge():
    P, I, N = lines(lambda r: np.abs(r[:, 0].mean()) > 100); d, i = cKDTree(P).query(s_.v, k=6); w = 1 / (d + 1.) ** 2; w /= w.sum(1, keepdims=True); mean = lambda a: (a[i] * w[..., None]).sum(1); q = s_.v - mean(P); s = (q * unit(mean(I))).sum(1); n = unit(mean(N)); h = (q * n).sum(1); m = (d[:, 0] < 42) & (s > -14) & (s < 30) & (h < 40) & (h > -8) & (hole < 90); p_ = np.clip(h - (-2.8 + 1.1 * np.maximum(0, 3 - s)), 0, 40) * m; q_ = p_.copy()
    for _ in range(5): q_ = .4 * q_ + .6 * (s_.L @ q_)
    s_.v -= n * np.maximum(p_, q_ * (d[:, 0] < 60))[:, None]
def order():
    emerge()
    below, de = under(); h, n_, d_, _ = over(s_.v, v); s_.v -= n_ * (np.clip(h + 2.6, 0, 30) * below * (d_ < 60))[:, None]
    m = ~below & (d_ < 26) & (h < 4) & (h > -26) & (de < 60) & (arm > .3) & (de > 16); s_.v += n_ * (np.clip(4 - h, 0, 8) * m)[:, None]
    h, n_, d_, _ = over(s_.v, t); m = (d_ < 45) & (h > -40) & (arm < .3) & (s_.rest[:, 1] < WAIST + 15) & ((n_ * s_.n).sum(1) > 0); s_.v += n_ * (np.clip(3.4 - h, 0, 10) * m)[:, None]
TOP_ = np.zeros(len(s_.v))
for q_ in SHOULDERS: TOP_ = np.maximum(TOP_, np.exp(-(np.linalg.norm(s_.v - q_, axis=1) / 80) ** 2) * soft(.12, .4, arm))
for k in range(5): order(); s_.v += .35 * (s_.L @ s_.v - s_.v) * ((1 - np.isin(np.arange(len(s_.v)), s_.edge)) * (1 - soft(.3, .6, arm)) * soft(VHEM - 40, VHEM + 30, s_.rest[:, 1]))[:, None]; s_.n = normals(s_.v, s_.f)
for k in range(90): s_.v += .5 * (s_.L @ s_.v - s_.v) * TOP_[:, None]  # one soft slope where the sleeve comes out of the vest
order(); s_.n = normals(s_.v, s_.f); press(s_, .9 * soft(75, 35, hole) * soft(.75, .5, arm) * soft(C7[1] - 90, C7[1] - 150, s_.rest[:, 1]), 16); order(); s_.n = normals(s_.v, s_.f); below, _ = under()
def tuck(c, o, far, gap):
    """what of `c` lies under `o` stays there"""
    oe = np.zeros(len(o.v), bool); oe[o.edge] = True
    for k in range(4): d, i = cKDTree(o.v).query(c.v, k=3); n_ = unit(o.n[i].mean(1)); h = ((c.v - o.v[i].mean(1)) * n_).sum(1); push = np.where((d[:, 0] < far) & ((n_ * c.n).sum(1) > .2) & ~oe[i[:, 0]] & (h > -gap - 25), np.clip(h + gap, 0, 12), 0); push = np.maximum(push, .9 * (c.L @ push)); c.v = c.v - n_ * push[:, None]; c.n = normals(c.v, c.f)
for c, low in ((v, VHEM + 130), (s_, WAIST + 10)):
    h, n_, d_, i_ = over(c.v, t); m = soft(low + 40, low - 40, c.rest[:, 1]) * soft(70, 25, d_) * ((c.w[:, armk].sum(1)) < .3); W_ = t.w[i_].mean(1)
    for k in range(25): m = c.L @ m; W_ = c.L @ W_
    c.w = c.w * (1 - m[:, None]) + W_ * m[:, None]
sh = soft(40, 8, dr)[:, None] * (arm < .6)[:, None] * below[:, None]; sh = s_.L @ sh; s_.w = s_.w * (1 - sh) + v.w[ir] * sh
# ======== the collar: how thick he is all round along his neck, his skin alone and with what he has on
hd = np.load(WORK + 'person.npz'); HV, HT = np.r_[hd['head'], hd['throat']].astype(float), np.r_[hd['headt'], hd['throatt'] + len(hd['head'])]; base, ax_, fw = bd.neck_frame(); rt = np.array([1., 0, 0]); NW = one('neck01', 1)[0] * .5 + one('spine01', 1)[0] * .5
def profile(P, N, sharp=0.):
    q = P - base; hh, th, rr = q @ ax_, np.arctan2(q @ rt, q @ fw), np.hypot(q @ rt, q @ fw); ok = (np.abs(hh) < 120) & (rr < 190) & (((N @ rt) * np.sin(th) + (N @ fw) * np.cos(th)) > .05); hh, th, rr = hh[ok], th[ok], rr[ok]; GR = np.zeros((73, len(GH)))
    for i, a in enumerate(GA):
        dt = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi)
        for k, h in enumerate(GH): w = np.exp(-((hh - h) / 7) ** 2 - (dt / .17) ** 2) + 1e-12; m = (w * rr).sum() / w.sum(); w = w * np.exp(np.clip((rr - m) * sharp, -20, 6)); GR[i, k] = (w * rr).sum() / w.sum()
    GR = gaussian_filter(GR[:-1], (1., 1.), mode=('wrap', 'nearest')); GR = np.r_[GR, GR[:1]]; G_ = RegularGridInterpolator((GA, GH), GR, bounds_error=False, fill_value=None)
    def f(a, h): a, h = np.broadcast_arrays(wrap_(a), np.clip(h, GH[0], GH[-1])); return G_(np.stack([a, h], -1))
    return f
GA, GH = np.linspace(-np.pi, np.pi, 73), np.linspace(-95, 80, 76); wrap_ = lambda a: (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi; tr_ = arm < .35; sel_ = BW[:, armk].sum(1) < .4
HN_ = normals(HV, HT); skin_r = profile(HV, HN_)
GAP = .40; long_ = lambda fr: 46 + 8 * soft(2.6, 1.5, fr) + 21 * np.clip((1.25 - fr) / .85, 0, 1) ** 1.6
hi_ = lambda fr: 40 + 7 * soft(2.6, 1.6, fr) + 11 * soft(1.4, .5, fr); R0 = np.minimum(skin_r(GA, hi_(np.abs(GA)) - 3), 74); R0 = np.array([np.average(R0, weights=np.exp(-(wrap_(GA - a) / .25) ** 2)) for a in GA]) + 3.4; neck_ring = lambda a: np.interp(wrap_(a), GA, R0) + 4 * np.exp(-(wrap_(a) / .8) ** 2); print('neck', R0[::9].round()); stand_ = lambda a, h: np.maximum(neck_ring(a), skin_r(a, h) + 2.6)
ring_ = lambda a, r, h: base + rt * (np.sin(a) * r)[..., None] + fw * (np.cos(a) * r)[..., None] + ax_ * np.asarray(h)[..., None]; out_ = lambda a: rt * np.sin(a)[..., None] + fw * np.cos(a)[..., None]
def outside(a, h): fr = np.abs(wrap_(a)); return np.maximum(neck_ring(a) + 5.0 + .12 * np.maximum(hi_(fr) - h, 0), him_r(a, h) + 5.4)
# the neckline of the shirt goes to where the band of the collar stands
q = s_.v - base; h_ = q @ ax_; a_ = np.arctan2(q @ rt, q @ fw); r_ = np.hypot(q @ rt, q @ fw); E_ = s_.edge[(s_.rest[s_.edge, 1] > BUTTON + 30) & (np.abs(s_.rest[s_.edge, 0]) < 130)]; side = soft(GAP - .12, GAP + .2, np.abs(a_[E_])); hb = hi_(np.abs(a_[E_])) - 19; goal = ring_(a_[E_], stand_(a_[E_], hb) + 1.5, hb); dv = (goal - s_.v[E_]) * side[:, None]; print('neckline off by', np.percentile(np.linalg.norm(dv, axis=1), [10, 50, 90, 100]).round()); dd, i_ = cKDTree(s_.rest[E_]).query(s_.rest, k=5); ww = 1 / (dd + 2.) ** 2; ww /= ww.sum(1, keepdims=True); s_.v += (dv[i_] * ww[..., None]).sum(1) * (soft(90, 0, dd[:, 0]) * soft(.4, .1, arm))[:, None]; order(); s_.n = normals(s_.v, s_.f)
E2 = v.edge[(v.rest[v.edge, 1] > C7[1] - 130) & (np.abs(v.rest[v.edge, 0]) < 125)]; q = v.v[E2] - base; a_ = np.arctan2(q @ rt, q @ fw); side = soft(.62, 1.15, np.abs(a_)); hb = hi_(np.abs(a_)) - 29; goal = ring_(a_, stand_(a_, hb) + 5., hb); dv = (goal - v.v[E2]) * side[:, None]; print('vest off by', np.percentile(np.linalg.norm(dv, axis=1), [10, 50, 90, 100]).round())
for c, tr_ in ((v, np.ones(len(v.v))), (s_, soft(.4, .1, arm) * soft(0, 30, cKDTree(s_.rest[E_]).query(s_.rest)[0]))): dd, i_ = cKDTree(v.rest[E2]).query(c.rest, k=5); ww = 1 / (dd + 2.) ** 2; ww /= ww.sum(1, keepdims=True); c.v += (dv[i_] * ww[..., None]).sum(1) * (soft(125, 0, dd[:, 0]) * tr_)[:, None]; c.n = normals(c.v, c.f)
order(); s_.n = normals(s_.v, s_.f); below, _ = under(); TOP_ = np.zeros(len(s_.v))  # one soft slope from the edge of the vest over the shoulder into the sleeve
for q_ in SHOULDERS: TOP_ = np.maximum(TOP_, soft(1.35, .75, np.linalg.norm(s_.v - q_, axis=1) / 100))
TOP_ *= soft(5, 14, hole) * (arm > .12) * ~below
for k in range(220): s_.v += .5 * (s_.L @ s_.v - s_.v) * TOP_[:, None]
wide_ = np.zeros(len(s_.v))  # and its front corner too, more lightly
for q_ in SHOULDERS: wide_ = np.maximum(wide_, soft(1.35, .8, np.linalg.norm(s_.v - q_, axis=1) / 125) * soft(q_[1] - 80, q_[1] - 30, s_.v[:, 1]))
wide_ *= soft(1, 8, hole) * (arm > .08) * ~below
for k in range(60): s_.v += .5 * (s_.L @ s_.v - s_.v) * wide_[:, None]
s_.n = normals(s_.v, s_.f); tr_ = arm < .35; him_r = profile(np.r_[HV, s_.v[tr_], v.v], np.r_[HN_, s_.n[tr_], v.n], .35)
a = np.r_[np.linspace(GAP, 1.1, 30)[:-1], np.linspace(1.1, 2 * np.pi - 1.1, 54), np.linspace(2 * np.pi - 1.1, 2 * np.pi - GAP, 30)[1:]]; na = len(a); Rn = neck_ring(a); fr = np.minimum(a, 2 * np.pi - a); hi = hi_(fr); rows, nr, NI = [], [], 13  # NI: rings before the leaf begins
in_ = soft(GAP + .12, GAP + .45, fr); deep_ = 30 - 24 * soft(GAP + .30, GAP + .05, fr)
for u_, dn in ((1., 7.), (.45, 4.)): h = hi - deep_ - dn * in_; rows.append(ring_(a, stand_(a, hi - deep_) * (1 - u_ * in_) + (skin_r(a, h) - 4) * u_ * in_, h)); nr.append(unit(out_(a) * .3 - ax_))  # and lies against his neck down there, so that no light falls into the shirt
for u_ in np.linspace(0, 1, 7): h = hi - (30 - 24 * soft(GAP + .30, GAP + .05, fr)) * (1 - u_); rows.append(ring_(a, stand_(a, h) * (1 - u_ ** 4) + Rn * u_ ** 4, h)); nr.append(out_(a))
for g in (.2, .4, .6, .8): rows.append(ring_(a, Rn + 2.5 * (1 - np.cos(g * np.pi)), hi + 3.0 * np.sin(g * np.pi))); nr.append(unit(out_(a) * -np.cos(g * np.pi) + ax_ * np.sin(g * np.pi)))
sg_ = np.where(a < np.pi, 1, -1); ss = np.linspace(0, 1, 20); HS = np.arange(0, 130, 1.5)  # the leaf: so many millimetres along what it lies on, over the slope of his shoulders
def leaf(a, hi, long):
    h = hi - HS; r = np.maximum(outside(np.full(len(HS), a), h), neck_ring(a) + 5.); r = gaussian_filter1d(np.maximum.accumulate(r), 2.5, mode='nearest'); u = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(h)))]; return np.interp(ss * long, u, r), np.interp(ss * long, u, h)
sw = sg_ * .22 * np.exp(-((fr - GAP) / .40) ** 2); RH_ = np.array([[leaf(a[i] + sw[i] * s, hi[i], long_(fr[i])) for s in (0., 1.)] for i in range(na)])
k_ = soft(1.4, .9, fr)[:, None, None, None]; RH_ = RH_ * (1 - k_) + k_ * gaussian_filter1d(RH_, 3.5, axis=0, mode='nearest')  # its points are one piece each
for k, s in enumerate(ss): rk, hk = (RH_[:, 0, :, k] * (1 - s) + RH_[:, 1, :, k] * s).T; aa = a + sw * s ** 1.2; rows.append(ring_(aa, rk + (1.2 * np.sin(np.pi * s) + 1. * s * np.sin(5 * fr + 1)) * soft(.2, .9, fr) + 2. * np.exp(-((fr - GAP) / .25) ** 2) * s * s, hk)); nr.append(out_(aa))
V, n = np.stack(rows), np.stack(nr); m_ = np.zeros(V.shape[:2]); m_[NI + 1:, 1:-1] = 1
for k in range(8): Q_ = V.copy(); Q_[1:-1, 1:-1] = (V[:-2, 1:-1] + V[2:, 1:-1] + V[1:-1, :-2] + V[1:-1, 2:]) / 4; Q_[-1, 1:-1] = (V[-1, :-2] + V[-1, 2:]) / 2 * .5 + V[-1, 1:-1] * .5; Q_[NI + 3:, [1, 2, 3, 4, 5, -6, -5, -4, -3, -2]] = V[NI + 3:, [1, 2, 3, 4, 5, -6, -5, -4, -3, -2]]; V = V + .5 * m_[..., None] * (Q_ - V)
d, i = cKDTree(v.v).query(V.reshape(-1, 3), k=12); VW = gaussian_filter((v.w[i] * (1 / (d + 6.) / (1 / (d + 6.)).sum(1, keepdims=True))[..., None]).sum(1).reshape(V.shape[:2] + (-1,)), (2.5, 4, 0), mode='nearest'); lie = (np.r_[np.zeros(NI), np.linspace(0, 1, 20)])[:, None] * np.ones(na)[None] * .96; W = NW * (1 - lie[..., None]) + VW * lie[..., None]; W = np.clip(W - np.sort(W, -1)[..., -5:-4], 0, None); W /= W.sum(-1, keepdims=True); uv = np.stack([np.repeat((a * 66 + 4200)[None], len(rows), 0), np.r_[np.linspace(-24, -1, NI)[:, None] * np.ones(na), np.linspace(0, 1, 20)[:, None] * long_(fr)[None]]], -1); COLLAR = V, W, n, uv; LEAF = V[NI:].reshape(-1, 3)
EV = s_.edge[(s_.rest[s_.edge, 1] > BUTTON - 6) & (np.abs(s_.rest[s_.edge, 0]) < 130)]; DV = cKDTree(s_.rest[EV]).query(s_.rest)[0]; press(s_, .9 * soft(34, 6, DV) * (s_.rest[:, 1] > BUTTON - 40) * (s_.rest[:, 2] < 0), 16)
m = soft(75, 40, np.hypot(s_.rest[:, 0], s_.rest[:, 1] - BUTTON)) * (s_.rest[:, 2] < 0); h, n = loose(s_.v); D_ = -n * (np.clip(h - 9, -6, 60) * m)[:, None]
for _ in range(12): D_ = .5 * D_ + .5 * (s_.L @ D_)
print('opening stood off', np.percentile(h[m > .9], [0, 50, 100]).round()); s_.v += D_; press(s_, .9 * m, 30)
for L in loops(s_.f):
    r = s_.rest[L]; on = (r[:, 1] > BUTTON - 8) & (np.abs(r[:, 0]) < 130) & (r[:, 2] < 20)
    if on.sum() < 12: continue
    q = s_.v[L]; o_ = q.copy(); sm = soft(0, 14, cKDTree(r[~on]).query(r)[0]) if (~on).any() else np.ones(len(L)); ya = soft(C7[1] + 20, C7[1] - 40, r[:, 1]); w_ = (sm * ya * on)[:, None]
    for _ in range(50): q = q + .5 * w_ * ((np.roll(q, 1, 0) + np.roll(q, -1, 0)) / 2 - q)
    d, i = cKDTree(r[on]).query(s_.rest, k=4); ww = 1 / (d + 1.) ** 2; ww /= ww.sum(1, keepdims=True); mv = ((q - o_)[on][i] * ww[..., None]).sum(1) * (soft(60, 0, d[:, 0]) * (arm < .3))[:, None]; s_.v += mv; kd = soft(48, 26, d[:, 0]) * (arm < .3) * (1 - np.isin(np.arange(len(s_.v)), s_.edge)); s_.v = [x_ := s_.v] and [x_ := x_ + .5 * (s_.L @ x_ - x_) * kd[:, None] for _ in range(40)][-1]; print('opening straightened', np.linalg.norm(q - o_, axis=1).max().round(1))
press(s_, .9 * m * (1 - soft(6, 0, DV)), 20); s_.n = normals(s_.v, s_.f)
# the vest's edge over the top of his shoulders lies on the sleeve and does not stand up in a point
rim_a = np.array([i for l in loops(v.f) if np.abs(v.rest[l][:, 0].mean()) > 100 for i in l]); da_ = cKDTree(v.rest[rim_a]).query(v.rest)[0]; top_ = np.zeros(len(v.v))
for q_ in SHOULDERS: top_ = np.maximum(top_, soft(1.5, .8, np.linalg.norm(v.v - q_, axis=1) / 100))
top_ *= soft(45, 12, da_)
v.v -= rt * (np.sign((v.v - base) @ rt) * 15 * top_ * soft(70, 0, da_))[:, None]  # and ends a little short of his arm
for k in range(6):
    if k < 2: v.v += .5 * (v.L @ v.v - v.v) * top_[:, None]
    d, i = cKDTree(s_.v).query(v.v, k=6); ww = 1 / (d + 2.); ww /= ww.sum(1, keepdims=True); nn = unit((s_.n[i] * ww[..., None]).sum(1)); up_ = ((v.v - (s_.v[i] * ww[..., None]).sum(1)) * nn).sum(1); D_ = -nn * ((up_ - 1.4 - .05 * da_) * top_)[:, None]
    if k in (0, 5): print('vest over the shoulders', np.percentile(up_[top_ > .5], [5, 50, 95]).round(1), end=' ')
    for _ in range(3): D_ = .5 * D_ + .5 * (v.L @ D_)
    v.v += D_
v.n = normals(v.v, v.f)
d, i = cKDTree(s_.v).query(v.v, k=12); ww = 1 / (d + 4.); ww /= ww.sum(1, keepdims=True); tw_ = .85 * top_
for _ in range(4): tw_ = v.L @ tw_
tw_ = np.maximum(tw_, soft(34, 10, da_) * soft(.15, .5, top_))
v.w = v.w * (1 - tw_[:, None]) + (s_.w[i] * ww[..., None]).sum(1) * tw_[:, None]  # and goes where the sleeve under it goes
# ======== bands: a strip along an edge of a cloth, laid on it, its ribs across
def strip(c, L, rows, lift, step=4., smooth=5., closed=True):
    """`rows`: how far inwards from the edge; `lift`: how high over the cloth"""
    r = c.rest[L]; r = np.r_[r, r[:1]] if closed else r; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; fine = np.linspace(0, u[-1], int(u[-1]) + 1); mode = 'wrap' if closed else 'nearest'; m = int(u[-1] / step); A = np.linspace(0, u[-1], m + 1); ip = lambda q, sg: np.stack([np.interp(A, fine, gaussian_filter1d(np.interp(fine, u, (np.r_[q, q[:1]] if closed else q)[:, k]), sg, mode=mode)) for k in range(q.shape[1])], 1)
    rp = ip(c.rest[L], smooth); rn0 = normals(c.rest, c.f); nr = unit(ip(rn0[L], 8)); tg = np.gradient(rp, A, axis=0)
    if closed: tg[0] = tg[-1] = (rp[1] - rp[-2]) / 2
    inn = unit(np.cross(unit(tg), nr)); body = ip((c.L @ (c.L @ c.rest))[L], smooth); inn *= np.sign((inn * (body - rp)).sum()); P = np.stack([rp + inn * d for d in rows]); tr, ba = c_tri(c, P.reshape(-1, 3)); V, W = c.lay(tr, ba, np.repeat(np.array(lift, float), m + 1)); n = unit((c.n[tr] * ba[..., None]).sum(1)); sh = (len(rows), m + 1); uv = np.stack(np.broadcast_arrays(A[None] * (round(u[-1] / 4.8) * 4.8 / u[-1] if closed else 1), np.array(rows, float)[:, None]), -1); return V.reshape(*sh, 3), W.reshape(*sh, -1), n.reshape(*sh, 3), uv, P
def c_tri(c, P): return Cloth.tri(c, c.rest, P)
v.smooth, v.sn = v.v.copy(), v.n; s_.smooth, s_.sn = s_.v.copy(), s_.n; LV = loops(v.f); print('edges of the vest', [(len(l), v.rest[l].mean(0).round().tolist()) for l in LV]); ROW = [-1.5, 0, 2.5, 6, 10, 14, 17, 19]; LIFT = [-.2, 1.1, 1.9, 2.1, 2.1, 1.9, 1.1, .1]; k_ = 2000
for L in LV:
    if v.rest[L][:, 1].mean() < VHEM + 30: V, T_, W, N, dk = roll(v, L, 2.6, 12); rs = np.r_[v.rest[L], v.rest[L[:1]]]; add('vest', V, T_, W, np.stack([np.repeat(np.arctan2(rs[:, 0], rs[:, 2] + 40) * 190, 7), VHEM - np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1), np.stack([np.zeros(len(V)), dk], 1), N); continue
    V, W, n, uv, _ = strip(v, L, ROW, LIFT); V[:, -1] = V[:, 0]; piece('vest', *skirt(V, W, n, uv + [k_, 0], (0,), 2.4)); k_ += 900
uvv = np.stack([np.arctan2(v.rest[:, 0], v.rest[:, 2] + 40) * 190, v.rest[:, 1]], 1)
# the leaf of the collar lies on the knitting and its bands, and lifts where they are thicker
V, W, n, uv = COLLAR; bp = np.concatenate([a_[0] for a_ in parts['vest']]); bn = np.concatenate([a_[5] for a_ in parts['vest']]); k_ = (bn * v.n[cKDTree(v.v).query(bp)[1]]).sum(1) > .5; bn, bp = np.r_[bn[k_], v.n], np.r_[bp[k_], v.v]; k_ = (arm < .2) & (s_.rest[:, 2] < 0) & (s_.rest[:, 1] > BUTTON - 160) & (cKDTree(v.v).query(s_.v)[0] > 9); bn, bp = np.r_[bn, s_.n[k_]], np.r_[bp, s_.v[k_]]; bt = cKDTree(bp)
for k in range(9):
    d, i = bt.query(V[NI:].reshape(-1, 3), k=5); u_ = unit(bn[i].sum(1)); h = ((V[NI:].reshape(-1, 3)[:, None] - bp[i]) * u_[:, None]).sum(2).min(1); up = (np.clip(2.6 + .8 * np.tile(soft(.9, 1.3, fr), len(V) - NI) - h, 0, 14) * (d[:, 0] < 16)).reshape(V[NI:].shape[:2]); low_ = np.clip(h - 4., 0, 9).reshape(up.shape) * (d[:, 0] < 40).reshape(up.shape) * soft(1.0, 1.4, fr) * soft(4, 11, np.arange(len(V) - NI))[:, None] * (up == 0); up = gaussian_filter(maximum_filter(np.minimum(up, 5), 7, mode='nearest'), (2.5, 3.), mode='nearest'); V[NI:] += u_.reshape(V[NI:].shape) * (up * soft(0, 3, np.arange(len(V) - NI))[:, None] - .6 * gaussian_filter(low_, (2., 4.), mode='nearest') * (k < 7))[..., None]; print('lifted', up.max().round(1), end=' ')
fr_ = soft(1.3, .8, fr); st_ = cKDTree(s_.v)  # its tips lie clear of the shirt below them, each lifted as one
for k in range(4):
    d, i = st_.query(V[NI:].reshape(-1, 3), k=6); u_ = unit(s_.n[i].sum(1)); h = ((V[NI:].reshape(-1, 3)[:, None] - s_.v[i]) * u_[:, None]).sum(2).min(1); up = (np.clip(4.5 - h, 0, 14) * (d[:, 0] < 20)).reshape(V[NI:].shape[:2]) * fr_; up = gaussian_filter(maximum_filter(up, (9, 11), mode='nearest'), (3., 3.5), mode='nearest') * soft(3, 9, np.arange(len(V) - NI))[:, None]; V[NI:] += u_.reshape(V[NI:].shape) * up[..., None]; print('tips', up[:, :na // 2].max().round(1), up[:, na // 2:].max().round(1), end=' ')
print(); piece('shirt', *skirt(V, W, n, uv, (1, 2, 3), 1.8), tag=(.5, 0)); LEAF = V[NI:].reshape(-1, 3)
def closed(uv, T, full, mid):
    """points where the round closes are there twice"""
    wrap = np.ptp(uv[T][:, :, 0], axis=1) > full / 2; n = len(uv); u = np.arange(n); T = T.copy()
    if wrap.any(): Tw = T[wrap]; low = np.unique(Tw[uv[Tw][:, :, 0] < mid]); mp = np.full(n, -1); mp[low] = n + np.arange(len(low)); T[wrap] = np.where(uv[Tw][:, :, 0] < mid, mp[Tw], Tw); u = np.r_[u, low]; uv = np.r_[uv, uv[low] + [full, 0]]
    return u, uv, T
bd_ = cKDTree(np.r_[V[-1], V[NI:, 0], V[NI:, -1]]); lf_ = cKDTree(LEAF)
ln_ = unit(np.cross(np.gradient(V, axis=1), np.gradient(V, axis=0)))[NI:].reshape(-1, 3); ln_ *= np.sign((ln_ * v.n[cKDTree(v.v).query(LEAF)[1]]).sum(1))[:, None]
def hid_(p): d, i = lf_.query(p); return i, soft(4, 13, bd_.query(p)[0]) * soft(26, 16, d) * soft(.85, 1.15, fr[i % na])
def down(p, gap=6.): i, f = hid_(p); return p - ln_[i] * (np.clip(((p - LEAF[i]) * ln_[i]).sum(1) + gap, 0, 18) * f)[:, None]
LW = W[NI:].reshape(-1, W.shape[-1])
def follow(p, w): i, f = hid_(p); return w * (1 - f[:, None]) + LW[i] * f[:, None]  # what the fall hides moves with it
for a_ in parts['vest']: a_[2][:] = follow(a_[0], a_[2]); a_[0][:] = down(a_[0])
v.w = follow(v.v, v.w); k_ = (arm < .6)[:, None]; s_.w = np.where(k_, follow(s_.v, s_.w), s_.w); d, i = cKDTree(v.v).query(s_.v); s_.v = np.where(((d < 30) & (arm < .6))[:, None], down(s_.v, 10.), s_.v); s_.n = normals(s_.v, s_.f); v.v = down(v.v); rim_ = LEAF[::1]; u, uv, T = closed(uvv, v.f, 380 * np.pi, 0); sh_ = soft(13, 3, cKDTree(rim_).query(v.v)[0]); add('vest', v.v[u], T, v.w[u], uv, np.stack([np.zeros(len(u)), sh_[u]], 1), v.n[u])
# ======== the shirt: sleeves and trunk apart, without what nobody can see
ft = s_.f; am_ = arm.copy()
for _ in range(14): am_ = .4 * am_ + .6 * (s_.L @ am_)
e_ = np.unique(np.sort(np.r_[ft[:, :2], ft[:, 1:], ft[:, [0, 2]]], 1), axis=0); x_ = (am_[e_[:, 0]] - .5) * (am_[e_[:, 1]] - .5) < 0; e_ = e_[x_]; k_ = ((.5 - am_[e_[:, 0]]) / (am_[e_[:, 1]] - am_[e_[:, 0]]))[:, None]; line = s_.rest[e_[:, 0]] * (1 - k_) + s_.rest[e_[:, 1]] * k_; dd = cKDTree(line).query(s_.rest)[0]; seamd = np.clip(dd * np.sign(am_ - .5), -39, 39)
# what of the shirt lies on his trousers, or in them, goes with the same bones
PIT = max(v.rest[l][:, 1].max() for l in loops(v.f) if np.abs(v.rest[l][:, 0].mean()) > 100)  # the top of the armhole
bl_ = under()[0] * 1.; kv = np.maximum(bl_, soft(12, 4, hole)); pit = soft(-100, -145, s_.rest[:, 1] - PIT)
for _ in range(10): kv = s_.L @ kv
kv = np.maximum(kv, soft(60, 22, hole) * pit)  # below his arm the sleeve stays with the band
for _ in range(6): kv = s_.L @ kv
d, i = cKDTree(v.v).query(s_.v, k=8); w_ = 1 / (d + 5.); w_ /= w_.sum(1, keepdims=True); kv = (kv * soft(60, 30, d[:, 0]) * np.maximum(soft(.85, .5, arm), pit * soft(1., .9, arm)))[:, None]; s_.w = s_.w * (1 - kv) + kv * (v.w[i] * w_[..., None]).sum(1)
ub_ = 1. - bl_
for _ in range(150): s_.w = s_.w + .5 * (s_.L @ s_.w - s_.w) * TOP_[:, None]
for _ in range(6): ub_ = s_.L @ ub_
d, i = cKDTree(t.v).query(s_.v, k=8); k_ = (np.maximum(soft(90, 45, d[:, 0]) * soft(WAIST + 110, WAIST + 40, s_.rest[:, 1]) * (.35 + .65 * ub_), soft(30, 10, d[:, 0]) * ub_ * np.maximum(soft(-60, 0, s_.rest[:, 2]), (.2 + .8 * soft(WAIST + 130, WAIST + 70, s_.rest[:, 1])))) * (arm < .25))[:, None]; w_ = 1 / (d + 5.); w_ /= w_.sum(1, keepdims=True); s_.w = s_.w * (1 - k_) + k_ * (t.w[i] * w_[..., None]).sum(1); print('with the trousers', int((k_ > .5).sum()))
below, de = under(); RIMD = cKDTree(v.rest[v.edge]).query(s_.rest)[0] + 16 * soft(-60, -110, s_.rest[:, 2]); gone = (below & (RIMD > 50) & (hole > 60)).astype(float)  # what lies well under the vest is left out, or it comes through where he folds
for k in range(10): gone = s_.L @ gone
q_ = s_.v - base; nk = (np.abs(np.arctan2(q_ @ rt, q_ @ fw)) > 1.0) & (arm < .12) & (s_.rest[:, 1] > C7[1] - 150) & (cKDTree(v.rest[v.edge][np.abs(v.rest[v.edge, 0]) > 140]).query(s_.rest)[0] > 30); front_ = (s_.rest[:, 1] < VTOP - 50) & (np.arctan2(np.abs(s_.rest[:, 0]), s_.rest[:, 2] + 8) > 1.72) & (arm < .25) & (hole > 120); gone = (((gone > .6) & below & (RIMD > 42) & (hole > 55)) | nk | front_)[ft].all(1); pairs = np.r_[ft[:, :2], ft[:, 1:], ft[:, [0, 2]]]
for want in (True, False):  # islands smaller than a hand are not holes, and not patches either
    who = np.zeros(len(s_.v), bool); who[ft[gone == want].ravel()] = True; sel = np.tile(gone == want, 3); gr = sp.coo_matrix((np.ones(sel.sum()), pairs[sel].T), (len(s_.v),) * 2); _, lab = sp.csgraph.connected_components(gr, False); cnt = np.bincount(lab[ft[gone == want][:, 0]], minlength=lab.max() + 1); small = (gone == want) & (cnt[lab[ft[:, 0]]] < 400); print('islands', int(small.sum()), end=' '); gone = gone ^ small
q = s_.v - base; a_ = np.abs(np.arctan2(q @ rt, q @ fw)); shade = soft(12, 3, cKDTree(rim_).query(s_.v)[0]); tagS = np.stack([.5 + seamd / 80, shade * .8], 1); am = arm[ft].mean(1) > .5; sideR = s_.rest[ft][:, :, 0].mean(1) > 0
for k, m in enumerate((~am, am & ~sideR, am & sideR)):
    T = ft[m & ~gone]; i_, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); p = s_.rest[i_]
    if k == 0: u, uv, T = closed(np.stack([np.arctan2(p[:, 0], p[:, 2] + 40) * 190, p[:, 1]], 1), T, 380 * np.pi, 0)
    else: u, uv, T = closed(sleeve_uv(p, 'LR'[k - 1]) + [1000 + 1000 * k, 0], T, 144 * np.pi, 1000 + 1000 * k)
    i_ = i_[u]; add('shirt', s_.v[i_], T, s_.w[i_], uv, tagS[i_], s_.n[i_])
for L in loops(ft):
    r = s_.rest[L]
    if np.abs(r[:, 0]).min() > 250 or r[:, 1].mean() > BUTTON + 40 and r[:, 1].min() > BUTTON + 30: continue
    V, T, W, N, dk = roll(s_, L, 1.4, 3.); T = T[~np.r_[front_[L], front_[L[:1]]][T // 7].any(1)]; uu = np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(s_.rest[np.r_[L, L[:1]]], axis=0), axis=1))], 7) % 900; add('shirt', V, T, W, np.stack([uu + 4650, np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1) + 20], 1), np.stack([np.zeros(len(V)) + .5, dk * .6], 1), N)
# the placket down the front, and its buttons
fr_ok = (s_.rest[ft][:, :, 2].mean(1) < 10) & (arm[ft].max(1) < .3); fz = cKDTree(s_.rest[ft[fr_ok]].mean(1)[:, :2]); deep = lambda p: s_.rest[ft[fr_ok]].mean(1)[fz.query(p)[1], 2]
def on_front(P, lift): P = np.c_[P, gaussian_filter1d(deep(P), 1) if len(P) > 1 else deep(P)]; tr, ba = s_.tri(s_.rest, P, fr_ok); V, W = s_.lay(tr, ba, lift); return V, W, unit((s_.sn[tr] * ba[..., None]).sum(1))
ny = 60; y = np.linspace(BUTTON + 12, VTOP - 60, ny); x = np.linspace(-15, 15, 9); P = np.stack(np.meshgrid(x, y), -1); V, W, n = on_front(P.reshape(-1, 2), np.full(9 * ny, 1.4)); V = V.reshape(ny, 9, 3); V = np.stack([gaussian_filter(V[..., k], (1.2, .8), mode='nearest') for k in range(3)], -1); piece('shirt', *skirt(V, W.reshape(ny, 9, -1), n.reshape(ny, 9, 3), P + [4450, -BUTTON], (0, 2, 3), 1.3), tag=(.5, 0))
for yb in (BUTTON - 2, BUTTON - 88): V, W, n = on_front(np.array([[1., yb]]), np.array([2.])); button(V[0], n[0], np.array([0, 1, 0.]), W[0], 5.4)
# ======== trousers: two pleats on each side let out of the waist, the crease starts from the inner one
r = t.rest; a_ = np.abs(np.arctan2(r[:, 0] - np.sign(r[:, 0]) * 95, r[:, 2] + 15)) * 95; low = [l for l in loops(t.f) if r[l][:, 1].max() < 700]; press(t, np.max([np.exp(-(cKDTree(r[l]).query(r)[0] / 40) ** 2) for l in low], 0), 20)
crease = np.exp(-(np.abs(a_ - 298.5) / 7)) + .5 * np.exp(-(a_ / 7)); t.v = t.v + t.n * (crease * 3.6 * soft(820, 640, r[:, 1]))[:, None]; front = soft(10, -40, r[:, 2]); up = soft(860, 930, r[:, 1]) * soft(1000, 960, r[:, 1]) * front
for x0, much in ((88, 5.), (128, 4.)): d = np.abs(r[:, 0]) - x0 - .10 * (WAIST - r[:, 1]); t.v += t.n * (much * up * np.where(d > 0, np.exp(-d / 11), np.exp(d / 2.5)))[:, None]
t.v += t.n * (6. * soft(360, 280, r[:, 1]))[:, None]  # room for the socks
t.n = normals(t.v, t.f); tuck(t, s_, 40, 3.); T = t.f
T = t.f; hi = r[T][:, :, 1].mean(1) > 840
for k, sel in enumerate((hi, ~hi & (r[T][:, :, 0].mean(1) <= 0), ~hi & (r[T][:, :, 0].mean(1) > 0))):
    i_, inv = np.unique(T[sel], return_inverse=True); q = r[i_]; m = 2 * k - 3; u, uv, F_ = closed(np.stack([np.arctan2(q[:, 0], q[:, 2] + 20) * 170, q[:, 1]], 1) if k == 0 else np.stack([np.arctan2((q[:, 0] - m * 95) * m, q[:, 2] + 15) * 95 + 2000 + 500 * m, q[:, 1]], 1), inv.reshape(-1, 3), (170 if k == 0 else 95) * 2 * np.pi, 0 if k == 0 else 2000 + 500 * m); i_ = i_[u]; add('trousers', t.v[i_], F_, t.w[i_], uv, None, t.n[i_])
for L in low: V, F_, W, N, dk = roll(t, L, 2.2, 9); add('trousers', V, F_, W, np.stack([np.repeat(np.arange(len(L) + 1) * 8., 7), np.tile([0, 1, 2, 3, 4, 6, 9.], len(L) + 1)], 1), np.stack([np.zeros(len(V)), dk], 1), N)
out = {}
for k, L in parts.items():
    o = np.cumsum([0] + [len(a[0]) for a in L]); out |= {k + '_v': np.concatenate([a[0] for a in L]).astype('f4'), k + '_t': np.concatenate([a[1] + q for a, q in zip(L, o)]).astype('i4'), k + '_w': np.concatenate([a[2] for a in L]).astype('f4'), k + '_uv': np.concatenate([a[3] for a in L]).astype('f4'), k + '_tag': np.concatenate([a[4] for a in L]).astype('f4'), k + '_n': np.concatenate([a[5] for a in L]).astype('f4')}; print(k, len(out[k + '_v']), len(out[k + '_t']))
np.savez_compressed(WORK + 'clothes.npz', **out)
