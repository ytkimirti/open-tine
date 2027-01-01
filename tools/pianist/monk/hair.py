"""His hair and beard: close tight curls that show below the hat, a thick moustache, short growth on the cheeks, and the long ragged goatee. Every lock is one curl of ten points. Same space as the head (centimetres). -> hair.npz"""
from common import *; from scipy.spatial import cKDTree, ConvexHull; import json, pickle, shapely, shapely.geometry as sg; rng = np.random.default_rng(11)
h = np.load(WORK + 'head.npz'); V, T, mean = h['v'] + .05 * h['lid'] + .34 * h['down'], h['t'], h['mean']; N = normals(V, T); hat = np.load(WORK + 'hat.npz'); C = np.array([0, 3.5, .5]); NP = 10
def inhat(p):
    """how deep a place is inside the hat (cm), below its rim counted as outside"""
    q = (p - hat['at']) @ hat['ax'].T; a = np.mod(np.arctan2(q[..., 0], q[..., 2]), 2 * np.pi); r = np.interp(a, np.r_[hat['ph'], 2 * np.pi], np.r_[hat['r0'], hat['r0'][0]]); return np.where(q[..., 1] > -.15, 1., -1.) * np.where(np.hypot(q[..., 0], q[..., 2]) < r + 4.2, 1, -1), r - np.hypot(q[..., 0], q[..., 2]), q[..., 1]
# ---- places on the skin, evenly strewn
A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) / 2
def strew(per, keep):
    """places on the skin, `per` in a square centimetre, where keep(mean place) says how likely"""
    n = int(A.sum() * per); t = rng.choice(len(T), n, p=A / A.sum()); b = rng.dirichlet((1, 1, 1), n); g = lambda a: (a[T[t]] * b[..., None]).sum(1); m = g(mean); k = rng.random(n) < keep(m, g(V)); return g(V)[k], unit(g(N)[k]), m[k], g(h['sing'])[k]
across = lambda n: unit(np.cross(n, np.where(np.abs(n[:, 1:2]) < .8, [[0, 1., 0]], [[1., 0, 0]])))
def curl(p, n, go, L, rad, turns, stand, drop=0., tip=.8):
    """a curl from p: its axis starts along the normal and bends to `go`; L long, rad how wide it winds, turns how often, stand how far it stands off before it bends"""
    m = len(p); s = np.linspace(0, 1, NP)[None, :, None]; L, rad, turns, stand = [np.broadcast_to(np.asarray(a, float), (m,))[:, None, None] for a in (L, rad, turns, stand)]; ax = p[:, None] + n[:, None] * stand * (1 - np.exp(-s * L / np.maximum(stand, .05))) + go[:, None] * np.maximum(0, s * L - .4 * stand * (1 - np.exp(-s * 4))) + np.array([0, -1., 0]) * drop * s ** 2 * L
    d = unit(np.gradient(ax, axis=1)); e1 = unit(np.cross(d, across(n)[:, None])); e2 = np.cross(d, e1); f = rng.uniform(0, 2 * np.pi, (m, 1, 1)) + 2 * np.pi * turns * s * rng.choice([-1, 1], (m, 1, 1)); w = rad * np.minimum(1, s * L / .12) * (1 - (1 - tip) * s); off = (e1 * np.cos(f) + e2 * np.sin(f)) * w; return ax + off - off[:, :1]
# ---- the hair of his head: where it begins. His left half; the right one mirrors it
HALF = np.array([(0, 9.6, 9.2), (1.6, 9.7, 8.9), (3.0, 9.6, 8.1), (4.3, 9.0, 6.9), (5.0, 8.2, 6.5), (5.4, 7.2, 6.5), (5.7, 6.2, 6.4), (5.95, 5.2, 6.1), (6.15, 4.2, 5.75), (6.35, 3.0, 5.4), (6.5, 1.6, 5.1), (6.6, .2, 4.8), (6.65, -1.0, 4.4), (6.6, -1.2, 3.2), (6.6, .3, 2.95), (6.7, 1.8, 2.95), (6.9, 3.2, 2.8), (7.0, 3.95, 2.2), (7.1, 4.25, 1.1), (7.1, 4.0, -.1), (7.0, 2.9, -.9), (6.85, 1.1, -1.3), (6.6, -.9, -1.7), (6.1, -2.4, -2.3), (5.2, -3.4, -3.5), (3.2, -4.5, -4.9), (0, -4.9, -5.7)])
LINE = np.r_[HALF, HALF[::-1][1:-1] * [-1, 1, 1]]; TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
PL = sg.Polygon(flat(unit(LINE - C))); ring = PL.exterior; shapely.prepare(PL)
def inside(d): p = shapely.points(flat(d)); return np.where(shapely.contains(PL, p), 1, -1) * shapely.distance(ring, p)
earq = lambda p: (np.abs(p[:, 0]) > 7.0) & (p[:, 1] < 5.2) & (p[:, 1] > -3.2) & (p[:, 2] < 3.4) & (p[:, 2] > -2.6) & (np.abs(p[:, 0]) > 7.0 + .0 * p[:, 1])
def below(p): s, d, y = inhat(p); return y < .9
pad = lambda e, z: soft(-.12, np.where(z > 3, .55, .9), e)
p, n, m, j = strew(34, lambda m, v: np.where(below(v) & ~earq(v), pad(inside(unit(v - C)), v[:, 2]), 0)); G, K, J = [], [], []
def add(P, kind, jaw=None): G.append(P.astype('f4')); K.append(np.full(len(P), kind)); J.append(np.zeros((len(P), 3)) if jaw is None else jaw)
def thick(p): e = inside(unit(p - C)); return (.34 + .75 * soft(3.5, -2.5, p[:, 2]) + .15 * soft(-3.5, -1, p[:, 1]) * soft(2, -3, p[:, 2])) * (.22 + .78 * soft(-.1, 1.5, e))
t_ = thick(p); go = unit(rng.normal(0, 1, p.shape) + n * .55 + [0, -.25, 0]); P = curl(p - n * .05, n, go, t_ * rng.uniform(.9, 1.9, len(p)) + .15, rng.uniform(.07, .15, len(p)), rng.uniform(.9, 1.9, len(p)), t_ * rng.uniform(.5, 1.02, len(p)))
s_, d_, y_ = inhat(P); bad = ((y_ > -.22) & (d_ > -4.4)).any(1) | ((np.abs(P[..., 0]) > 6.75) & (P[..., 1] < 4.9) & (P[..., 1] > -2.4) & (P[..., 2] < 2.9) & (P[..., 2] > -1.3)).any(1); P = P[~bad]; add(P, 0); print('curls on his head', len(P))
# ---- the beard. Places are those of the plain face, so that lips and nose are always in the same spot
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); lip = sg.Polygon([MV[ix[i]][:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]).buffer(0); shapely.prepare(lip)
offlip = lambda m: np.where(m[:, 2] > 7, shapely.distance(lip, shapely.points(m[:, :2])), 9.)
tash = lambda m: soft(.05, .22, offlip(m)) * soft(-1.15, -1.55, m[:, 1] + .09 * np.abs(m[:, 0])) * soft(-5.2, -3.9, m[:, 1]) * np.where(m[:, 1] > -3.0, soft(3.5, 2.6, np.abs(m[:, 0])), soft(2.45, 2.75, np.abs(m[:, 0])) * soft(3.9, 3.3, np.abs(m[:, 0]))) * (.35 + .65 * soft(.06, .35, np.abs(m[:, 0]))) * (m[:, 2] > 7.5)
patch = lambda m: soft(.12, .30, offlip(m)) * soft(1.15, .55, np.abs(m[:, 0])) * soft(-4.5, -4.8, m[:, 1]) * soft(-6.6, -6.0, m[:, 1]) * (m[:, 2] > 8)
chin = lambda m: soft(3.7, 2.4, np.abs(m[:, 0]) + .25 * soft(8.5, 5, m[:, 2]) * 2) * soft(-5.75, -6.5, m[:, 1] + .10 * np.abs(m[:, 0])) * soft(-9.6, -8.8, m[:, 1]) * (m[:, 2] > 4.6)
def cheek(m):
    x, y, z = np.abs(m[:, 0]), m[:, 1], m[:, 2]; up = np.interp(z, [1.5, 3, 4.5, 6, 7.5, 9, 10], [1.2, .6, -1.3, -2.5, -3.5, -4.3, -5.0]); return soft(.25, -1.0, y - up) * soft(2.9, 3.7, x) * soft(-10.2, -8.6, y) * soft(1.2, 2.4, z) * soft(.25, .5, offlip(m))
wild = lambda m, a: rng.normal(0, a, m.shape)
p, n, m, j = strew(75, lambda m, v: tash(m)); sx = np.sign(m[:, 0]); go = unit(np.c_[sx * (.45 + .25 * np.abs(m[:, 0])), np.full(len(m), -1.), np.full(len(m), .30)] + wild(m, .30)); add(curl(p - n * .03, n, go, rng.uniform(.55, 1.25, len(p)), rng.uniform(.03, .10, len(p)), rng.uniform(.5, 1.3, len(p)), rng.uniform(.14, .38, len(p)), .15), 1, j * soft(-3.0, -4.2, m[:, 1])[:, None]); print('moustache', len(p))
p, n, m, j = strew(60, lambda m, v: patch(m) * .9); add(curl(p - n * .03, n, unit(np.array([0, -1., .35]) + wild(m, .35)), rng.uniform(.5, 1.3, len(p)), rng.uniform(.04, .10, len(p)), rng.uniform(.6, 1.4, len(p)), rng.uniform(.1, .3, len(p)), .1), 1, j); print('under the lip', len(p))
p, n, m, j = strew(42, lambda m, v: cheek(m) * (1 - chin(m)) * (.55 + .45 * np.sin(v[:, 1] * 3.1 + 2 * v[:, 2]) * np.sin(v[:, 2] * 2.3))); lo = soft(-3.5, -7.5, m[:, 1]); go = unit(np.array([0, -1., .10]) + n * .25 + wild(m, .55)); add(curl(p - n * .03, n, go, rng.uniform(.22, .60, len(p)) * (1 + .9 * lo), rng.uniform(.03, .09, len(p)), rng.uniform(.5, 1.5, len(p)), rng.uniform(.05, .22, len(p)) * (1 + .7 * lo)), 1, j); print('cheeks', len(p))
# the goatee: some hundred tufts of unlike length that hang down from the chin and a little forwards, each of curly hairs that wander away from it
p, n, m, j = strew(95, lambda m, v: chin(m)); k = 120; c = rng.choice(len(p), k, replace=False); own = cKDTree(p[c]).query(p)[1]; x0 = np.abs(p[:, 0]); mid = soft(3.0, .4, x0) * soft(-9.4, -7.6, m[:, 1] - .0 * m[:, 2]) * soft(4.8, 7.2, m[:, 2]); tuft = rng.uniform(.55, 1.18, k)[own]; L = (1.1 + 4.9 * mid ** 1.1) * tuft * rng.uniform(.55, 1.05, len(p)); tip = np.stack([p[:, 0] * .30 + rng.normal(0, .42, k)[own], np.zeros(len(p)), 9.6 + rng.normal(0, .45, k)[own] + .10 * (p[:, 2] - 8)], 1)
go = unit(np.stack([(tip[:, 0] - p[:, 0]) / np.maximum(L, 2.6), np.full(len(p), -1.), np.clip((tip[:, 2] - p[:, 2]) / np.maximum(L, 2.2), -.35, 1.1)], 1) + wild(m, .13)); P = curl(p - n * .03, n, go, L, rng.uniform(.08, .24, len(p)) * soft(0, 3.5, L + 1), L * rng.uniform(.28, .5, len(p)), rng.uniform(.10, .45, len(p)), .05, 1.25); grey = rng.random(len(p)) < .075 + .05 * (L > 3); add(P[~grey], 1, j[~grey]); add(P[grey], 2, j[grey]); print('goatee', len(p), 'grey', grey.sum(), 'lowest', P[..., 1].min().round(1))
# ---- brows and lashes grow on the face itself
at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]
low_, high = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (N[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (V[i] * w[..., None]).sum(1), unit((N[i] * w[..., None]).sum(1))
mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
for s in (1, -1):
    m = 560; u = rng.beta(1.05, 1.25, m) * 1.03 - .03; w = rng.uniform(0, 1, m) * (1 - .35 * np.clip(u, 0, 1)) + .14 * np.clip(u, 0, 1); lo, hi = mid(low_, np.clip(u, 0, 1)), mid(high, np.clip(u, 0, 1)); q = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, np.zeros((m, 2))] + [0, -.05, 0]; g = unit(np.c_[np.full(m, 1.), .75 * np.clip(1 - u * 2.3, 0, 1) + .12 - .45 * np.clip(u - .55, 0, 1) - .5 * (w - .5), np.zeros(m)] + rng.normal(0, .2, (m, 3))); L = rng.uniform(.28, .58, m); path = np.zeros((m, NP, 3))
    for k in range(NP): c_, n_ = on_face(q + g * (L * k / 9)[:, None]); f = k / 9; path[:, k] = c_ + n_ * (.01 + .12 * np.sin(f * 2.2) * rng.uniform(.4, 1.1, m) * .7)[:, None]
    add(path if s > 0 else path * [-1, 1, 1], 3)
rim_ = {1: (362, 398, 384, 385, 386, 387, 388, 466, 263), -1: (133, 173, 157, 158, 159, 160, 161, 246, 33)}; hm = cKDTree(mean)
for s in (1, -1): c = V[hm.query(MV[[ix[k] for k in rim_[s]]])[1]]; m = 80; u = np.linspace(.10, 1, m) + rng.normal(0, .004, m); q = mid(c, np.clip(u, 0, 1)); d = unit(np.c_[s * ((u - .45) * .88 + .1), np.full(m, -.42), np.full(m, .9)] + rng.normal(0, .09, (m, 3))); L = rng.uniform(.38, .62, m) * (.7 + .4 * u); f = np.linspace(0, 1, NP)[None, :, None]; add(q[:, None] + d[:, None] * f * L[:, None, None] + np.array([0, .42, .05]) * f ** 2 * L[:, None, None], 4)
# ---- a dark cap under the curls
def fib(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
r_ = np.linalg.norm(V - C, axis=1); d_ = (V - C) / r_[:, None]; ok = (np.einsum('ij,ij->i', d_, N) > .25) & ~earq(V) & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]
def R(d, k=14): q, i = tree.query(d, k=k); s = np.maximum(q[:, -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return (rok[i] * w).sum(1) / w.sum(1)
u = fib(9000); e = inside(u); q = C + u * R(u)[:, None]; u = u[(e > .55) & below(q) & ~((np.abs(u[:, 0]) > .5) & (u[:, 1] < .10) & (u[:, 2] > .15)) | (e > .55) & (inhat(q)[2] > .5) & (inhat(q)[2] < 1.6)]; F = ConvexHull(np.r_[u, [[0, 0, 0.]]] * 1.0).simplices if False else ConvexHull(u).simplices; F = F[np.linalg.norm(u[F] - u[np.roll(F, 1, 1)], axis=2).max(1) < .11]; c = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); F = np.where(((c * u[F[:, 0]]).sum(1) > 0)[:, None], F, F[:, ::-1]); q = C + u * R(u)[:, None]; CV = q + u * (thick(q) * .45)[:, None]
G, K, J = np.concatenate(G), np.concatenate(K), np.concatenate(J); np.savez_compressed(WORK + 'hair.npz', locks=G, kind=K, jaw=J, cap=CV, capt=F, comb=np.tile([0, -1., 0], (len(CV), 1)), hold=inside(d_), centre=C); print('locks', len(G), np.bincount(K), 'cap', len(CV), len(F))
