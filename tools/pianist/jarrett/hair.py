"""His hair, as in 1975: a ball of small tight curls. Inside is a dark core a finger's breadth under the outside (ball.npz); on it stand some thousand small bent leaves, each with a tuft of curled hairs painted on it (curls.py), so that the outside is as soft as hair and light comes through it. Moustache, brows and lashes are single hairs that go along with the face. Same space as the head (centimetres). -> hair.npz"""
from common import *; import json, pickle, ball, shapely, shapely.geometry as sg; from scipy.spatial import cKDTree, ConvexHull, Delaunay; rng = np.random.default_rng(7)
h = np.load(WORK + 'head.npz'); V, T = h['v'], h['t']; N = normals(V, T); q_ = np.load(WORK + 'ball.npz'); C, COEF = q_['c'], q_['a']
# the skull without ears, as a radius in every direction
r_ = np.linalg.norm(V - C, axis=1); d_ = (V - C) / r_[:, None]; out = np.einsum('ij,ij->i', d_, N); ear = (np.abs(V[:, 0]) > 6.9) & (V[:, 1] < 5.4) & (V[:, 1] > -3.2) & (V[:, 2] < 3.6) & (V[:, 2] > -3.2)
ok = (out > .25) & ~ear & (V[:, 1] > -9.5); tree = cKDTree(d_[ok]); rok = r_[ok]
def R(d, k=14): q, i = tree.query(d, k=k); s = np.maximum(q[:, -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return (rok[i] * w).sum(1) / w.sum(1)
def outside(d): return ball.basis(d) @ COEF * .965  # the edge of his hair on the photographs is where it thins out, not where the last hair ends
# hairline, one half; the other mirrors it. Read off four photographs through their cameras. At the side it runs over the ear, whose lower third shows
HALF = np.array([(0, 9.95, 8.5), (1.5, 9.80, 8.4), (2.9, 9.42, 8.0), (4.1, 8.75, 7.45), (4.95, 7.85, 6.95), (5.5, 6.75, 6.65), (5.85, 5.5, 6.35), (6.05, 4.2, 6.05), (6.1, 3.0, 5.8), (6.1, 2.0, 5.7), (6.25, 1.0, 5.2), (6.35, .35, 4.6), (6.5, .3, 3.6), (6.7, .6, 2.6), (7.2, 1.0, 1.6), (7.3, .9, .4), (7.1, .3, -.8), (6.7, -.7, -1.3), (6.0, -1.9, -1.4), (4.9, -3.0, -2.1), (3.0, -3.9, -3.4), (0, -4.4, -4.4)])
LINE = np.r_[HALF, HALF[::-1][1:-1] * [-1, 1, 1]]; TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
def unflat(p): a = np.linalg.norm(p, axis=-1, keepdims=True); s = p / np.maximum(a, 1e-9); a = a / 9.8; return TOP * np.cos(a) + (E1 * s[..., :1] + E2 * s[..., 1:]) * np.sin(a)
ring_ = flat(unit(LINE - C)); from scipy.interpolate import CubicSpline; u_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[ring_, ring_[:1]], axis=0), axis=1))]; ring_ = CubicSpline(u_, np.r_[ring_, ring_[:1]], bc_type='periodic')(np.linspace(0, u_[-1], 420, endpoint=False)); PL = sg.Polygon(ring_); ring = PL.exterior; shapely.prepare(PL)
def inside(d): p = shapely.points(flat(d)); return np.where(shapely.contains(PL, p), 1, -1) * shapely.distance(ring, p)  # cm inside the hairline
DEEP = 1.05
def core(d, e): x = np.clip((e - .22) / 2.4, 0, 1); full = np.maximum(outside(d) - DEEP - R(d), .25); return R(d) - .06 + full * np.sqrt(1 - (1 - x) ** 2)
# ---- the core
g = .42; b_ = ring_.min(0), ring_.max(0); X = np.stack(np.meshgrid(*[np.arange(b_[0][k], b_[1][k], g) for k in (0, 1)]), -1).reshape(-1, 2) + rng.uniform(-.1, .1, (1, 2)); X[::2] += 0; ins = [PL.buffer(-o, quad_segs=32) for o in (.20, .32, .50, .78)]; rings = [np.array(p.exterior.coords)[:-1] for p in ins]; rings = [np.array([p.exterior.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, 260, endpoint=False)]) for p in ins]; X = X[shapely.contains(ins[-1].buffer(-.25), shapely.points(X))]
P2 = np.concatenate(rings + [X]); D2 = Delaunay(P2).simplices; D2 = D2[shapely.contains(PL.buffer(.02), shapely.points(P2[D2].mean(1)))]; u = unflat(P2); CV = C + u * core(u, np.maximum(inside(u), 0))[:, None]; c = np.cross(u[D2[:, 1]] - u[D2[:, 0]], u[D2[:, 2]] - u[D2[:, 0]]); D2 = np.where(((c * u[D2[:, 0]]).sum(1) > 0)[:, None], D2, D2[:, ::-1]); W_ = around(D2, len(CV)); inner_ = np.arange(len(CV)) >= 520
for _ in range(4): CV = np.where(inner_[:, None], .5 * CV + .5 * (W_ @ CV), CV)
CN = normals(CV, D2)
# ---- the leaves. Each stands on the core, leans its own way, and is bent
def fib(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
def way_out(d, h=.02):
    """along the head towards the nearest hairline: near it no tuft may hang over his forehead, or the line looks sawn"""
    a = unit(np.cross(d, [.3, .5, .81])); b = np.cross(d, a); g = [inside(unit(d + h * v)) - inside(unit(d - h * v)) for v in (a, b)]; return -unit(a * g[0][:, None] + b * g[1][:, None])
def leaves(n, lo, hi, tall, low, lean, big=(.8, 1.15), down=0.):
    """n of them where the hairline is between lo and hi cm away; how tall, how deep they start, how far they lean over (degrees)"""
    d = fib(60000) ; e = inside(d); r = core(d, np.maximum(e, 0)); w = (r / 10) ** 2 * ((e > lo) & (e < hi)); i = rng.choice(len(d), n, replace=False, p=w / w.sum()); d = d[i]; d = unit(d + rng.normal(0, .006, d.shape)); e = inside(d); nr = CN[cKDTree(unit(CV - C)).query(d)[1]]; nr = unit(nr * .6 + d * .6); r = core(d, np.maximum(e, 0))
    a = unit(np.cross(nr, rng.normal(size=(n, 3)))); t = np.radians(rng.uniform(*lean, n))[:, None]; up = unit(nr * np.cos(t) + np.cross(a, nr) * np.sin(t) + np.array([0, -down, 0])); ot = way_out(d); up = unit(up - ot * (np.maximum(0, (up * ot).sum(1)) * np.clip(2.1 - e, 0, 1))[:, None]); side = unit(np.cross(up, rng.normal(size=(n, 3)))); s = rng.uniform(*tall, n); root = C + d * r[:, None] - up * (rng.uniform(*low, n) * s)[:, None]; 
    for _ in range(3): tip = root + up * (s * .93)[:, None] - C; rt = np.linalg.norm(tip, axis=1); go = outside(tip / rt[:, None]) * np.where(e > 1.2, 1, .0) + np.where(e > 1.2, 0, rt); s = np.clip(s + np.clip(go + rng.normal(.02, .07, n) - rt, -.5, .5) * .8 * (e > 1.2), .5, 2.8)  # all of them end at the same outside: no hair stands out like straw
    return root, up, side, np.c_[np.clip(s, .5, 2.0) * rng.uniform(*big, n) * .78 * np.clip(.30 + .5 * e, .3, 1), s], np.clip(e, 0, 9)
L_ = [leaves(5200, 1.0, 99, (1.5, 2.3), (.18, .50), (0, 52)), leaves(2100, .25, 1.6, (.95, 1.6), (.2, .5), (10, 70)), leaves(1500, .10, .65, (.45, .9), (.2, .5), (5, 50))]
LP, LU, LS, LZ, LE = [np.concatenate([a[k] for a in L_]) for k in range(5)]; o = rng.permutation(len(LP)); LP, LU, LS, LZ, LE = LP[o], LU[o], LS[o], LZ[o], LE[o]; TILE = rng.integers(0, 16, len(LP)); BENT = rng.uniform(-.55, .55, len(LP)); print('leaves', len(LP), 'core', len(CV), len(D2))
# ---- moustache, brows, lashes: on the face itself, and where they are when it moves
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); mean = h['mean']; LOOK = .10 * h['lid'] + .30 * h['down']; FACES = [V + LOOK] + [V + LOOK + h[k] for k in ('frown', 'sing', 'wince')] + [V + LOOK + h['lid'] * .9]; FN = [normals(v, T) for v in FACES]; PT = 5
upper = (mean[:, 2] > 8.2) & (np.abs(mean[:, 0]) < 4.6) & (mean[:, 1] < -.6) & (h['sing'][:, 1] > -.75) & (h['sing'][:, 1] < 3) & (mean[:, 1] > -4.9); brow_ = (mean[:, 2] > 5) & (mean[:, 1] > 2.9) & (FN[0][:, 2] > -.2)
def grow(mask, p, go, L, lift, flat2=True, curl=.0, stay=1.):
    """hairs from places p on the plain face, going along `go`; the same in every state of the face"""
    i0 = np.where(mask)[0]; k_ = (slice(None), slice(0, 2)) if flat2 else (slice(None), slice(None)); tr = cKDTree(mean[i0][k_]); o = []
    def at(q): dd, i = tr.query(q[k_], k=4); w = 1 / (dd + .03) ** 2; return i0[i], w / w.sum(1, keepdims=True)
    a, b = at(p), at(p + go * .30); f = np.linspace(0, 1, PT)[None, :, None]
    for v, n in zip(FACES, FN): x = (v[a[0]] * a[1][..., None]).sum(1); y = (v[b[0]] * b[1][..., None]).sum(1); nn = unit((n[a[0]] * a[1][..., None]).sum(1)); g = unit(y - x); g = unit(g - nn * np.maximum(0, (g * nn).sum(1, keepdims=True)) * .5); o.append(x[:, None] - nn[:, None] * .02 + (g[:, None] * f + nn[:, None] * (lift[:, None, None] * np.sin(f * 2.1) * 1.) - nn[:, None] * curl * f ** 2) * L[:, None, None])
    return np.stack(o, 1)  # hairs, states, points, 3
G, K = [], []
for s in (1, -1):
    m = 2100; u = rng.beta(1.0, 1.0, m); line = np.array([(.34, -2.04), (.8, -2.06), (1.35, -2.14), (1.95, -2.32), (2.45, -2.58), (2.85, -2.86), (3.12, -3.10)]); half = np.array([.62, .76, .78, .78, .72, .58, .36]); U = np.linspace(0, 1, 7); c_ = np.c_[np.interp(u, U, line[:, 0]), np.interp(u, U, line[:, 1])]; w = rng.triangular(-1.12, .1, 1.06, m); c_[:, 1] += w * np.interp(u, U, half) + .24; c_[:, 0] += .25 * w * np.interp(u, U, half) * (u > .4)
    ang = np.radians(np.interp(u, [0, .25, .6, 1], [84, 64, 42, 40]) + rng.normal(0, 19, m) + 10 * w); go = np.c_[np.cos(ang), -np.sin(ang)]; G.append(grow(upper, c_ * [s, 1], go * [s, 1], rng.gamma(9, .07, m).clip(.25, 1.0) * np.interp(u, [0, .15, .8, 1], [.8, 1, .95, .7]) * (1 - .25 * np.abs(w)), rng.uniform(.12, .40, m), curl=.24)); K.append(np.full(m, 0))
at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; low_, high = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
for s in (1, -1):
    m = 1250; u = .03 + .97 * rng.beta(1.0, 1.55, m); cu = np.clip(u, 0, 1); w = rng.triangular(-.28, .40, 1.12, m) * (1 - .60 * cu) + .30 * cu; p = mid(low_, cu) * (1 - w[:, None]) + mid(high, cu) * w[:, None] + np.c_[(u - cu) * 5, np.zeros((m, 2))] + [0, -.04, 0] + np.c_[np.zeros(m),  -.16 - .20 * np.sin(np.pi * np.clip(u, 0, 1)) + .14 * np.clip(1 - u * 2.2, 0, 1), np.zeros(m)]; go = unit(np.c_[np.full(m, 1.), .8 * np.clip(1 - u * 2.5, 0, 1) + .10 - .35 * np.clip(u - .5, 0, 1) - .5 * (w - .5), np.zeros(m)] + rng.normal(0, .17, (m, 3)) * [1, 1, 0]); G.append(grow(brow_, p * [s, 1, 1], go * [s, 1, 1], rng.uniform(.28, .62, m) * (1 - .35 * np.abs(u - .4)), rng.uniform(.08, .26, m), False)); K.append(np.full(m, 1))
rim_ = {1: (362, 398, 384, 385, 386, 387, 388, 466, 263), -1: (133, 173, 157, 158, 159, 160, 161, 246, 33)}
for s in (1, -1):
    r_ix = cKDTree(mean).query(MV[[ix[k] for k in rim_[s]]])[1]; m = 230; u = np.linspace(.06, 1, m) + rng.normal(0, .004, m); cu = np.clip(u, 0, 1); fan_ = (u - .45) * 1.1; rn = rng.normal(0, .07, (m, 3)); L = rng.uniform(.5, .8, m) * (.7 + .4 * u); f = np.linspace(0, 1, PT)[None, :, None]; o = []
    for v, drop in zip(FACES, (0, .1, .1, .1, .75)): p = mid(v[r_ix], cu) + ([0, 0, .12] if drop > .5 else [0, 0, 0]); d = unit(np.c_[s * (fan_ * .8 + .1), np.full(m, -.42 - drop), np.full(m, .9)] + rn); o.append(p[:, None] + d[:, None] * f * L[:, None, None] + np.array([0, .34, .05]) * f ** 2 * L[:, None, None])
    G.append(np.stack(o, 1)); K.append(np.full(m, 2))
# where his hair begins: short fine hairs, fewer and fewer towards the forehead; and single ones that stand off the ball
def curly(root, way, long, turn, n_=PT):
    """hairs that bend round in a small curl"""
    side = unit(np.cross(way, rng.normal(size=way.shape))); t = np.linspace(0, 1, n_)[None, :, None]; a = turn[:, None, None] * t; r = (long / turn)[:, None, None]; return root[:, None] + r * (np.sin(a) * way[:, None] + (1 - np.cos(a)) * side[:, None])
d = fib(120000); e = inside(d); ok_ = (e > -.75) & (e < .5) & ((C + d * R(d)[:, None])[:, 1] > -2); w_ = np.exp(-((e - .12) / np.where(e < .12, .42, .35)) ** 2) * ok_ * np.where((C + d * R(d)[:, None])[:, 2] > 5, 3., 1.); i = rng.choice(len(d), 3600, replace=False, p=w_ / w_.sum()); d = unit(d[i] + rng.normal(0, .004, (3600, 3))); in_ = unit(np.array([0, 2.0, -6.]) - (C + d * R(d)[:, None]) * [1, 1, 1]); tan = unit(in_ - d * (in_ * d).sum(1, keepdims=True)); way = unit(tan * .55 + d * rng.uniform(.5, 1.2, (3600, 1)) + rng.normal(0, .45, (3600, 3))); H3 = curly(C + d * (R(d) - .02)[:, None], way, rng.uniform(.25, .62, 3600), rng.uniform(1.8, 4.4, 3600)); G.append(np.repeat(H3[:, None], len(FACES), 1)); K.append(np.full(3600, 3))
d = fib(60000); d = d[inside(d) > 1.0]; d = d[rng.choice(len(d), 1700, replace=False)]; way = unit(d + rng.normal(0, .5, d.shape)); H4 = curly(C + d * (outside(d) - rng.uniform(.15, .55, len(d)))[:, None], way, rng.uniform(.6, 1.35, len(d)), rng.uniform(2.0, 4.6, len(d))); G.append(np.repeat(H4[:, None], len(FACES), 1)); K.append(np.full(len(d), 4))
G, K = np.concatenate(G), np.concatenate(K); np.savez_compressed(WORK + 'hair.npz', hold=inside(d_), centre=C, core=CV, coret=D2, coren=CN, leaf=LP, up=LU, side=LS, size=LZ, tile=TILE, bent=BENT, edge=LE, hairs=G, kind=K, look=LOOK); print('hairs', len(G))
