"""His hair: slicked back from a high square hairline, parted on his left, longish at the neck. Locks are combed over the skull along a field of directions read off the portraits. Same space as the head (centimetres). -> hair.npz"""
from common import *; from scipy.spatial import cKDTree; rng = np.random.default_rng(7)
h = np.load(WORK + 'head.npz'); V, T = h['v'], h['t']; N = normals(V, T); C = np.array([0, 3.5, .5])
# the skull without ears, as a radius in every direction
r_ = np.linalg.norm((V - C) / 1, axis=1); d_ = (V - C) / r_[:, None]; out = np.einsum('ij,ij->i', d_, N); ear = (np.abs(V[:, 0]) > 6.9) & (V[:, 1] < 5.4) & (V[:, 1] > -3.2) & (V[:, 2] < 3.6) & (V[:, 2] > -3.2)
ok = (out > .25) & ~ear & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]
def R(d, k=14):
    q, i = tree.query(d, k=k); s = np.maximum(q[:, -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return (rok[i] * w).sum(1) / w.sum(1)
# hairline, his left half; the right one mirrors it. Read off four photographs through the cameras found for them
HALF = np.array([(0, 10.3, 8.7), (1.3, 10.25, 8.55), (2.4, 10.0, 8.25), (3.5, 9.5, 7.7), (4.45, 8.95, 6.9), (5.05, 8.55, 6.3), (5.2, 7.85, 6.65), (5.15, 6.95, 7.15), (5.2, 6.05, 7.4), (5.5, 5.2, 7.1), (6.0, 4.4, 6.0), (6.25, 3.5, 5.45), (6.4, 1.8, 5.35), (6.4, 0., 5.15), (6.4, -.4, 4.9), (6.4, -.55, 3.7), (6.5, .3, 3.3), (6.6, 1.8, 3.2), (6.8, 3.2, 2.95), (7.0, 3.95, 2.2), (7.1, 4.25, 1.1), (7.1, 4.0, -.1), (7.0, 2.9, -.9), (6.85, 1.1, -1.3), (6.6, -.7, -1.6), (6.1, -2.0, -2.0), (5.2, -2.9, -3.2), (3.2, -3.9, -4.6), (0, -4.2, -5.4)])
LINE = np.r_[HALF, HALF[::-1][1:-1] * [-1, 1, 1]]; TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
import shapely, shapely.geometry as sg; PL = sg.Polygon(flat(unit(LINE - C))); ring = PL.exterior; shapely.prepare(PL)
def inside(d): p = shapely.points(flat(d)); return np.where(shapely.contains(PL, p), 1, -1) * shapely.distance(ring, p)  # cm inside the hairline
PART = np.array([(5.1, 8.75, 6.55), (5.25, 9.35, 5.7), (5.3, 9.9, 4.6), (5.35, 10.5, 3.2), (5.5, 10.85, 1.6), (5.6, 10.95, .2), (5.5, 11., -1.2)]); PF = sg.LineString(flat(unit(PART - C)))
def part(d):  # distance to the parting, + on top, - on his left side
    p = flat(d); x = d[:, 0] * 9.8; pu = np.interp(d[:, 2], unit(PART - C)[::-1, 2], unit(PART - C)[::-1, 0]); return shapely.distance(PF, shapely.points(p)) * np.where(d[:, 0] < pu, 1, -1)
# the way it is combed: at a place, a direction
COMB = dict(top=[((4.8, 9.8, 5.3), (-1, .35, -.5)), ((5, 10.8, 2), (-1, .3, -.75)), ((2.5, 10.8, 7), (-.75, .2, -.8)), ((0, 11.1, 7.6), (-.5, .2, -1)), ((-2.5, 10.8, 7), (-.35, .1, -1)), ((-4.6, 9.8, 5.6), (-.3, -.2, -1)), ((0, 13.4, 1), (-.62, 0, -1)), ((-4, 12, 1), (-.6, -.35, -1)), ((3, 13, -2), (-.45, 0, -1)), ((0, 13, -4), (-.25, -.3, -1)),
    ((-6, 9, 2), (-.15, -.45, -1)), ((0, 10, -8), (0, -1, -.5)), ((4, 10, -5), (0, -.6, -1)), ((-4, 9.5, -6), (.1, -.7, -.8))],
  side=[((-5.4, 6.5, 6.8), (-.1, .05, -1)), ((-5.6, 8, 5.6), (-.1, .0, -1)), ((-6.4, 5, 4.4), (-.1, -.25, -1)), ((-6.8, 6, 1), (0, -.4, -1)), ((-6.6, 5, -3), (.15, -.7, -1)), ((-5.6, 1.5, -5), (.25, -1, -.5)), ((-6.4, 1.5, -2.6), (0, -1, -.45)), ((-3, 4, -8), (.1, -1, -.2)), ((0, 4, -8.6), (0, -1, 0)), ((0, -1, -7), (0, -1, .15)), ((-4, -2, -5), (.1, -1, -.1)),
    ((5.4, 6.5, 6.8), (.1, .28, -1)), ((5.4, 8.6, 5.6), (.15, .12, -1)), ((5.8, 9.8, 2.5), (.2, -.1, -1)), ((6.4, 5, 4.4), (.1, -.1, -1)), ((6.8, 6, 1), (0, -.3, -1)), ((6.4, 8.5, -1), (0, -.35, -1)), ((6.6, 5, -3), (-.15, -.65, -1)), ((5.6, 1.5, -5), (-.25, -1, -.5)), ((6.4, 1.5, -2.6), (0, -1, -.45)), ((3, 4, -8), (-.1, -1, -.2)), ((4, -2, -5), (-.1, -1, -.1))])
A = [(unit(np.array([p for p, _ in s], float) - C), unit(np.array([q for _, q in s], float))) for s in (COMB['top'] + COMB['side'][:11] + COMB['side'][16:], COMB['side'])]
def comb(d, left):  # unit direction in the surface
    o = np.zeros_like(d)
    for k, (P, Q) in enumerate(A): w = np.exp(-((d[:, None] - P[None]) ** 2).sum(-1) / (2 * .24 ** 2)) + 1e-12; g = (w[..., None] * Q[None]).sum(1) / w.sum(1, keepdims=True); m = left == k; o[m] = g[m]
    burn_ = (np.abs(d[:, 0]) > .5) & (d[:, 1] < .06) & (d[:, 2] > .2); o[burn_] = [0, -1, -.06]; return unit(o - (o * d).sum(1, keepdims=True) * d)
def thick(d, left):  # how high the hair stands over the skull, cm
    e = inside(d); y, z, x = d[:, 1], d[:, 2], np.abs(d[:, 0]); t = .62 + .75 * soft(.35, .85, y) + .80 * soft(.2, .7, z) * soft(.40, .68, y); t = np.where(y < .35, .62 + .25 * soft(.3, -.35, y) * soft(0, -.5, z), t); p = part(d); near = soft(-1.6, -.3, z)
    t = t * (1 - near * (1 - (.30 + .70 * soft(0, 2.6, np.abs(p))))); burn_ = soft(.55, .75, x) * soft(.14, .02, y) * soft(.2, .3, z); t = t * (1 - burn_) + .16 * burn_; return t * (.10 + .90 * soft(-.1, np.where(z > .15, 3.3 - 1.7 * soft(.40, .62, y), 2.3), e)) * np.where(z < -.2, .5 + .5 * soft(-1, 1, e), 1)
def side_of(d): return ((part(d) < 0) & (d[:, 2] > -.18) & (d[:, 0] > .2) | (d[:, 1] < .62)).astype(int)
def fib(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
def grow(d, n, length, lay, lift=1., kink=.02):
    """locks from directions d: n points each"""
    left = side_of(d); d = d.copy(); st = length / (n - 1); P = np.zeros((len(d), n, 3)); s = 0; dead = np.zeros(len(d), bool); was = np.zeros(len(d), bool); wob = rng.normal(0, kink, len(d)); low = rng.uniform(-3.4, -1.9, len(d)); g0 = comb(d, left)
    for k in range(n):
        h_ = thick(d, left) * lay * (1 - np.exp(-(s + .02) / (.75 * lift))); P[:, k] = C + d * (R(d) + h_)[:, None]; sub = 3
        if k:  # a lock ends at the hairline, or a finger's breadth below it at the neck
            e = inside(d); was |= e > .05; gone = was & (e < np.where((d[:, 2] < -.12) & (d[:, 1] < -.05), low, np.where((np.abs(d[:, 0]) > .5) & (d[:, 1] < .1), -.4, -.12))); P[gone, k] = P[gone, k - 1] + (P[gone, k - 1] - P[gone, k - 2] if k > 1 else 0) * .02; dead |= gone; P[dead, k] = P[dead, k - 1] * .98 + P[dead, k] * .02 if False else np.where(dead[dead][:, None], P[dead, k - 1], P[dead, k])
        for _ in range(sub): g = comb(d, left); g = unit(.75 * g + .25 * g0); g0 = g; g = unit(g + np.cross(d, g) * wob[:, None]); d = unit(d + g * (st / sub / (R(d) + h_))[:, None])
        s = s + st
    return P
raw = fib(26000); e = inside(raw); m_ = (e > .02) & ((raw[:, 2] < .1) | (rng.random(len(raw)) < np.clip(e / 1.3, .10, 1))); raw, e = raw[m_], e[m_];  # thin where it begins, over a finger's breadth
pick = rng.permutation(len(raw)); raw, e = raw[pick], e[pick]; print('roots', len(raw))
burn = (np.abs(raw[:, 0]) > .5) & (raw[:, 1] < .06) & (raw[:, 2] > .2); top = ~burn; nape = (raw[:, 2] < 0) & (raw[:, 1] < -.1)
G, K = [], []
def add(d, n, length, lay, kind, kink=.02): G.append(grow(d, 10, length, lay, 1., kink)); K.append(np.full(len(d), kind))
d = raw[top & ~nape][:1500]; add(d, 10, rng.uniform(6.5, 12.5, len(d)) * (1 - .35 * (np.abs(d[:, 0]) > .55)), rng.uniform(.55, 1.04, len(d)), 0)
edge = raw[top & ~nape & (e < .55) & (raw[:, 2] > .1)][:160]; add(edge, 10, rng.uniform(4, 9, len(edge)), rng.uniform(.6, 1.05, len(edge)), 0)
pp = part(raw); near = top & (raw[:, 2] > -.35) & (raw[:, 1] > .5); d = raw[near & (pp > 0) & (pp < 2.6)]; d = np.r_[d, raw[near & (pp > 0) & (pp < 1.1)]][:640]; add(d, 10, rng.uniform(6, 11.5, len(d)), rng.uniform(.6, 1.05, len(d)), 0)  # where it is parted every lock begins
d = raw[near & (pp < 0) & (pp > -1.6)][:170]; add(d, 10, rng.uniform(6, 11, len(d)), rng.uniform(.6, 1.05, len(d)), 0)
d = raw[nape][:760]; add(d, 10, rng.uniform(4., 7.5, len(d)), rng.uniform(.5, 1.05, len(d)), 0)
# the hairline is not a line: short fine hairs in front of it, fewer and fewer
fr_ = fib(150000); ef = inside(fr_); fz = fr_[(ef > -.32) & (ef < 1.4) & (fr_[:, 2] > .12) & (fr_[:, 1] > .10)]; ef = inside(fz); fz = fz[rng.random(len(fz)) < np.clip((ef + .32) / .5, 0, 1) ** 1.6]; fz = fz[rng.permutation(len(fz))][:1500]; add(fz, 10, rng.uniform(.9, 2.6, len(fz)), rng.uniform(.25, .7, len(fz)), 1, .07)
# brows and lashes grow on the face itself
import json, pickle; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; mean = h['mean']; Vl = V + .10 * h['lid'] + .45 * h['down']; Nl = normals(Vl, T)
low_, high = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (Nl[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (Vl[i] * w[..., None]).sum(1), unit((Nl[i] * w[..., None]).sum(1))
B_ = []; mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
for s in (1, -1):
    m = 620; u = rng.beta(1.05, 1.25, m) * 1.04 - .05; w = rng.uniform(0, 1, m) * (1 - .45 * np.clip(u, 0, 1)) + .16 * np.clip(u, 0, 1); lo, hi = mid(low_, np.clip(u, 0, 1)), mid(high, np.clip(u, 0, 1)); p = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, np.zeros((m, 2))] + [0, -.06, 0]; go = unit(np.c_[np.full(m, 1.), .95 * np.clip(1 - u * 2.3, 0, 1) + .20 - .5 * np.clip(u - .55, 0, 1) - .55 * (w - .5), np.zeros(m)] + rng.normal(0, .12, (m, 3))); L = rng.uniform(.50, .88, m) * (1 - .35 * np.abs(u - .4)); path = np.zeros((m, 10, 3))
    for k in range(10): c_, n_ = on_face(p + go * (L * k / 9)[:, None]); f = k / 9; path[:, k] = c_ + n_ * (.01 + .16 * np.sin(f * 2.2) * rng.uniform(.4, 1.1, m) * .7)[:, None]
    B_.append(path * [s, 1, 1] if s > 0 else path * [-1, 1, 1])
G.append(np.concatenate(B_)); K.append(np.full(1240, 2))
rim_ = {1: (362, 398, 384, 385, 386, 387, 388, 466, 263), -1: (133, 173, 157, 158, 159, 160, 161, 246, 33)}
for s in (1, -1):
    r_ix = np.array([ix[k] for k in rim_[s]]); c = Vl[r_ix]; m = 95; u = np.linspace(.10, 1, m) + rng.normal(0, .004, m); p = mid(c, np.clip(u, 0, 1)); fan_ = (u - .45) * 1.1; d = unit(np.c_[s * (fan_ * .8 + .1), np.full(m, -.42), np.full(m, .9)] + rng.normal(0, .07, (m, 3))); L = rng.uniform(.55, .85, m) * (.7 + .4 * u); f = np.linspace(0, 1, 10)[None, :, None]; G.append(p[:, None] + d[:, None] * f * L[:, None, None] + np.array([0, .34, .05]) * f ** 2 * L[:, None, None]); K.append(np.full(m, 3))
G, K = np.concatenate(G), np.concatenate(K); near_ear = (np.abs(G[..., 0]) > 6.3) & (G[..., 1] < 3.7) & (G[..., 1] > -2.2) & (G[..., 2] < 3.1) & (G[..., 2] > -.9); dG = unit(G - C); low_lock = ((np.abs(dG[..., 0]) > .5) & (dG[..., 1] < .03) & (dG[..., 2] > .2)).any(1) & (K == 0); keep = (K > 1) | ~(near_ear.any(1) | low_lock); print('in the ear', (~keep).sum()); G, K = G[keep], K[keep]
# sideburns: from under the hair at the temple down along the ear, thick above, thinner towards every edge; short hairs of their own, combed down and a little back
fr_ = fib(420000); q = C + fr_ * R(fr_)[:, None]; y_, z_ = q[:, 1], q[:, 2]; m_ = (np.abs(q[:, 0]) > 5.2) & (y_ > -1.1) & (y_ < 5.0) & (z_ > 1.2) & (z_ < 6.2); fr_, y_, z_ = fr_[m_], y_[m_], z_[m_]
front = np.interp(y_, [-1, 0, 1.5, 3, 4.2, 5], [4.35, 4.6, 4.85, 5.05, 5.5, 6.1]) + .10 * np.sin(y_ * 5.1) ; back = np.interp(y_, [-1, 0, 1.5, 2.6, 3.4, 4.2], [2.95, 2.55, 2.3, 2.1, 1.75, 1.3]); full_ = soft(-.15, 1.0, front - z_) * soft(-.12, .45, z_ - back) * soft(-.75, .75, y_ + .25 * np.sin(z_ * 4.)); w_ = rng.random(len(fr_)) < full_ ** 1.25
fb = fr_[w_]; fb = fb[rng.permutation(len(fb))][:5200]; print('sideburns', w_.sum()); n_ = len(fb); long_ = rng.uniform(.45, 1.05, n_) * (.55 + .45 * soft(-.6, 1.6, (C + fb * R(fb)[:, None])[:, 1])); lay_ = rng.uniform(.03, .15, n_); way = np.c_[np.zeros(n_), np.full(n_, -1.), np.full(n_, -.22)] + rng.normal(0, .13, (n_, 3)); d = fb.copy(); P = np.zeros((n_, 10, 3))
for k in range(10):
    P[:, k] = C + d * (R(d) + lay_ * (1 - np.exp(-(k + .3) / 2.2)))[:, None]; g = unit(way - (way * d).sum(1, keepdims=True) * d); d = unit(d + g * (long_ / 9 / R(d))[:, None])
G = np.concatenate([G, P]); K = np.concatenate([K, np.ones(n_, K.dtype)])
# a dark cap under the locks
u = fib(9000); u = u[~((np.abs(u[:, 0]) > .5) & (u[:, 1] < .10) & (u[:, 2] > .15))]; u = u[inside(u) > np.where((u[:, 2] > .1) | (u[:, 1] < 0), .85, .12)]; from scipy.spatial import ConvexHull; hull = ConvexHull(np.r_[u, [unit(-TOP)]]); F = hull.simplices; F = F[(F < len(u)).all(1)]; long = np.linalg.norm(u[F] - u[np.roll(F, 1, 1)], axis=2).max(1) < .13; F = F[long]; ctr = u[F].mean(1); F = F[inside(unit(ctr)) > np.where((unit(ctr)[:, 2] > .1) | (unit(ctr)[:, 1] < 0), .75, .05)]; c = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); F = np.where(((c * u[F[:, 0]]).sum(1) > 0)[:, None], F, F[:, ::-1])
CV = C + u * (R(u) + thick(u, side_of(u)) * .62 - .05)[:, None]; g = comb(u, side_of(u))
np.savez_compressed(WORK + 'hair.npz', locks=G, kind=K, cap=CV, capt=F, comb=g, hold=inside(d_), centre=C); print('locks', len(G), 'cap', len(CV), len(F))
