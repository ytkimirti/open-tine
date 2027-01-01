"""His hair: parted on his left, combed across to his right, over the tops of his ears and turning under at the jaw, after the Bisson photograph (turned the right way round), the bust by Dantan and the drawing by Winterhalter. Every lock grows from its root along a field of directions, between the skull and an outer shape, down to where it was cut. Same space as the head (centimetres, x to his left). -> hair.npz"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *; from scipy.spatial import cKDTree, ConvexHull; from scipy.interpolate import RBFInterpolator; import shapely, shapely.geometry as sg, pickle; rng = np.random.default_rng(7); KNOTS = 19
h = np.load(WORK + 'head.npz'); V, T, MEAN = h['v'], h['t'], h['mean']; N = normals(V, T); C = np.array([0, 3.4, 0.]); mean_ = cKDTree(MEAN); here = lambda p: V[mean_.query(np.atleast_2d(p))[1]]
# the skull without ears, as a radius in every direction
r_ = np.linalg.norm(V - C, axis=1); d_ = (V - C) / r_[:, None]; out = np.einsum('ij,ij->i', d_, N); ear = (np.abs(MEAN[:, 0]) > 6.9) & (MEAN[:, 1] < 5.4) & (MEAN[:, 1] > -3.2) & (MEAN[:, 2] < 3.6) & (MEAN[:, 2] > -3.2)
ok = (out > .2) & ~ear & (V[:, 1] > -11); tree = cKDTree(d_[ok]); rok = r_[ok]
def R(d, k=14):
    q, i = tree.query(d, k=k); s = np.maximum(q[:, -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return (rok[i] * w).sum(1) / w.sum(1)
# ---- the outer shape: how far it stands off the skull above, and where it is below the ears (his right is -x)
OVER = [((0, 10.9, 10.8), .55), ((3.2, 10.9, 10.2), .5), ((-3.4, 10.6, 10.0), .65), ((0, 12.6, 8.6), 1.1), ((-3.4, 12.0, 8.0), 1.0), ((2.6, 12.6, 8.0), .9), ((-6.0, 9.2, 7.6), .55), ((4.5, 12.1, 6.0), .5), ((4.7, 12.8, 2.5), .5), ((4.0, 13.0, -1.), .9), ((0, 14.4, 4), .9), ((-3.8, 13.2, 3), 1.0), ((0, 13.6, -2), 1.0), ((-6.6, 9.8, 2), 1.0), ((-5, 11, -3), 1.5), ((0, 10.6, -6.2), 1.5), ((5.0, 10.2, -3), 1.4), ((5.9, 10.7, 4.5), 1.0), ((7.0, 8.0, 2.5), 1.45), ((6.2, 8.2, 7.0), .75), ((0, 6.5, -7.1), 1.7), ((5, 6, -5.6), 1.8), ((-5, 6, -5.6), 1.8), ((-7.2, 6.4, 2.), 1.35), ((7.2, 6, 1.), 1.8)]
AT = [(-7.35, 4.4, 6.9), (-7.45, 1.4, 6.35), (-7.25, -1.2, 5.95), (-7.0, -2.6, 5.3), (-9.0, 3.2, 3.2), (-9.9, .6, 2.5), (-9.75, -1.5, 2.3), (-8.3, -3.6, 1.8), (7.4, 4.6, 6.6), (7.6, 1.6, 6.0), (7.5, -1.2, 5.6), (7.3, -2.8, 4.9), (9.6, 3.4, 2.6), (10.4, .8, 2.1), (10.3, -1.4, 1.8), (8.9, -3.7, 1.2),
      (-8.7, 1.2, -2.8), (-8.2, -2.4, -2.5), (-6.7, -5.2, -1.8), (8.8, 1.2, -3.0), (8.3, -2.6, -2.7), (6.8, -5.3, -2.0), (-4.8, 1.5, -7.5), (4.8, 1.5, -7.5), (0, 1.6, -8.5), (0, -2.2, -7.9), (-4.6, -2.4, -6.8), (4.6, -2.4, -6.9), (0, -5.4, -6.0), (-4.0, -5.6, -5.0), (4.0, -5.6, -5.1)]
a_ = unit(np.array([p for p, _ in OVER], float) - C); q_ = np.array(AT) - C; DK = np.r_[a_, unit(q_)]; RK = np.r_[R(a_) + [t for _, t in OVER], np.linalg.norm(q_, axis=1)]; OUT_ = RBFInterpolator(DK, RK, kernel='thin_plate_spline', smoothing=.002)
fine_ = lambda n: np.stack([np.sin(f := np.arccos(1 - 2 * (np.arange(n) + .5) / n)) * np.cos(g := np.pi * (1 + 5 ** .5) * (np.arange(n) + .5)), np.cos(f), np.sin(f) * np.sin(g)], 1)
GD = fine_(30000); GT = cKDTree(GD); GS = np.maximum(OUT_(GD), R(GD) + .35)
def S(d): q, i = GT.query(d, k=6); w = np.exp(-(q / .016) ** 2) + 1e-9; return (GS[i] * w).sum(1) / w.sum(1)
# ---- where it grows, and what it covers: outlines in a flat picture of the head
TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
HALF = np.array([(0, 10.35, 8.7), (1.3, 10.35, 8.55), (2.4, 10.25, 8.2), (3.6, 10.05, 7.6), (4.75, 9.6, 6.6), (5.35, 8.8, 6.1), (5.3, 7.6, 6.6), (5.35, 6.6, 6.9), (5.6, 5.5, 6.7), (6.0, 4.4, 5.8), (6.25, 3.3, 5.2), (6.4, 1.8, 5.0), (6.4, .6, 4.6), (6.5, .5, 3.6), (6.6, 1.8, 3.2), (6.8, 3.2, 2.95), (7.0, 3.95, 2.2), (7.1, 4.25, 1.1), (7.1, 4.0, -.1), (7.0, 2.9, -.9), (6.85, 1.1, -1.3), (6.6, -.7, -1.6), (6.1, -2.0, -2.0), (5.2, -2.9, -3.2), (3.2, -3.9, -4.6), (0, -4.2, -5.4)])
def outline(P): g = sg.Polygon(flat(unit(P - C))); shapely.prepare(g); return lambda d: np.where(shapely.contains(g, p := shapely.points(flat(d))), 1, -1) * shapely.distance(g.exterior, p)
inside = outline(np.r_[here(HALF), here(HALF[::-1][1:-1] * [-1, 1, 1])])  # cm inside the hairline
EDGE = np.array([(7.0, 6.4, 7.6), (7.35, 4.4, 6.9), (7.45, 1.4, 6.3), (7.35, -.6, 5.8), (7.1, -1.9, 5.2), (8.5, -2.9, 2), (7.7, -4.0, -2), (4.4, -5.0, -6.0), (0, -5.1, -7.2)])
covers = outline(np.r_[here(HALF[:7]), EDGE, EDGE[::-1][1:] * [-1, 1, 1], here(HALF[:7][::-1][:-1] * [-1, 1, 1])])
PART = np.array([(3.9, 10.9, 9.7), (4.15, 11.6, 8.4), (4.3, 12.2, 6.6), (4.3, 12.7, 4.6), (4.15, 13.0, 2.4), (3.8, 13.2, .2), (3.2, 13.1, -1.8)]); PF = sg.LineString(flat(unit(PART - C)))
def part(d):  # distance to the parting, + on top, - on his left side
    x = d[:, 0]; pu = np.interp(d[:, 2], unit(PART - C)[::-1, 2], unit(PART - C)[::-1, 0]); return shapely.distance(PF, shapely.points(flat(d))) * np.where(x < pu, 1, -1)
def side_of(d): return (((part(d) < 0) | (d[:, 2] < -.20)) & (d[:, 0] > .10)).astype(int)
# ---- the way it is combed: at a place, a direction
ACROSS = [((3.4, 11.4, 9.4), (-1, .30, -.10)), ((0, 11.9, 9.3), (-1, .06, -.10)), ((-3.4, 11.2, 9.1), (-1, -.55, -.10)), ((-5.6, 9.2, 8.1), (-.50, -1, -.10)), ((-6.6, 6.4, 7.2), (-.10, -1, -.14)), ((3.9, 12.4, 6.0), (-1, .30, -.30)), ((0, 13.9, 4.5), (-1, .0, -.34)), ((-4.3, 12.4, 4.0), (-1, -.75, -.25)), ((-6.8, 9.2, 3.2), (-.35, -1, -.16)), ((-7.6, 5, 2.6), (0, -1, -.06)),
   ((3.9, 13.2, 1.), (-1, .1, -.65)), ((0, 13.8, -1.8), (-.6, -.2, -1)), ((-4.4, 11.6, -2.8), (-.45, -.9, -.6)), ((3, 12.3, -4), (-.1, -.6, -1)), ((0, 10.4, -6.6), (0, -1, -.45)), ((5, 9, -5), (.15, -1, -.35)), ((-5, 8, -5.5), (-.05, -1, -.2)), ((0, 4, -8), (0, -1, 0)), ((5, 3, -6.6), (0, -1, 0)), ((-5, 3, -6.6), (0, -1, 0)), ((-7.5, 1, 2.6), (0, -1, -.16)), ((-7.5, -2, 2.6), (0, -1, .34)), ((-7.6, 1, -2), (0, -1, 0)), ((7.6, 1, -2), (0, -1, 0)), ((0, -3, -7), (0, -1, .1)), ((7.5, 0, 2.6), (0, -1, 0)), ((7.5, 5, 0), (0, -1, -.1))]
DOWN = [((4.9, 11.0, 7.8), (.80, -.75, -.42)), ((5.0, 11.9, 5.0), (.95, -.70, -.45)), ((4.9, 12.4, 2.), (.9, -.6, -.65)), ((4.4, 12.5, -.8), (.6, -.5, -1)), ((6.0, 9.2, 7.2), (.35, -1, -.42)), ((6.6, 9.4, 3.5), (.4, -1, -.36)), ((6.6, 9.0, -.5), (.25, -1, -.45)), ((6.6, 6.4, 6.6), (.15, -1, -.30)), ((7.4, 5, 3.), (0, -1, -.34)), ((7.5, 1.5, 3.2), (0, -1, -.16)), ((7.5, -1.5, 3.), (0, -1, .42)), ((7.5, -3., 2.), (0, -1, .5)), ((7.4, 5, -2), (0, -1, -.16)), ((7.6, 1, -2), (0, -1, 0)), ((5, 5, -6), (0, -1, 0))]
A = [(unit(np.array([p for p, _ in s], float) - C), unit(np.array([q for _, q in s], float))) for s in (ACROSS, DOWN)]
def comb(d, left):
    o = np.zeros_like(d)
    for k, (P, Q) in enumerate(A): w = np.exp(-((d[:, None] - P[None]) ** 2).sum(-1) / (2 * .23 ** 2)) + 1e-12; g = (w[..., None] * Q[None]).sum(1) / w.sum(1, keepdims=True); m = left == k; o[m] = g[m]
    w = np.exp(-((d[:, None] - A[0][0][None]) ** 2).sum(-1) / (2 * .23 ** 2)) + 1e-12; g = (w[..., None] * A[0][1][None]).sum(1) / w.sum(1, keepdims=True); m = ((left == 1) * soft(-.30, .12, d[:, 2]) + (left == 0))[:, None]; o = o * m + g * (1 - m); return unit(o - (o * d).sum(1, keepdims=True) * d)
def cut(d):
    """how low it was cut, by how far round: a little higher before the ears than at the neck"""
    a = np.arctan2(np.abs(d[:, 0]), -d[:, 2]); return np.interp(a, [0, .7, 1.3, 1.9, 2.4], [-5.3, -5.1, -4.2, -2.9, -2.0])
def swell(d):
    """where in its wave the hair is at a place: counted from the parting, so that locks over each other move together"""
    u = np.abs(part(d)); return u, 6.283 * u / 5.6 + 1.5 * np.sin(2.9 * d[:, 2] + 2.1 * d[:, 1] + .6) + 1.2 * np.sin(4.6 * d[:, 0] - 2.8 * d[:, 2] + 2.)
def grow(d, lay, low, wave, phase, longest=40., curl=1., flick=0., long_=5.4):
    """dense paths from directions d: every quarter of a centimetre a place, until they are cut"""
    left = side_of(d); d = d.copy(); n = len(d); st = .25; P = []; L = np.zeros(n); alive = np.ones(n, bool); s = 0.; g0 = comb(d, left); free = soft(0, 1.8, np.abs(part(d)) + .1)
    while alive.any() and s < longest:
        rs, ro = R(d), S(d); y = (C + d * (rs + .5 * (ro - rs))[:, None])[:, 1]; end = low + cut(d); near = soft(3.4, -.1, y - end) * curl; last = soft(2.6, -.2, y - end); rise = 1 - np.exp(-(s + .03) / (1.7 - .75 * free)); far_, ph = swell(d); w_ = soft(2.5, 10., far_) * soft(0, 2., s); ph = ph + phase; r = rs + (ro - rs) * lay * rise * (1 - .74 * near ** 1.7) + w_ * wave * .62 * np.sin(ph + 1.2) + .34 * np.abs(flick) * last ** 2; p = C + d * r[:, None]; side = np.cross(d, g0); P.append(p + side * (w_ * wave * np.sin(ph) + flick * last ** 2)[:, None]); L[alive] = s; alive &= y > end
        g = comb(d, left); g = unit(.55 * g + .45 * (g0 - (g0 * d).sum(1, keepdims=True) * d)); g0 = g; slow = 1 - .45 * near; d = unit(d + g * (st * slow / r)[:, None]); s += st
    return np.stack(P, 1), L
def knots(P, L, much=1.35):
    """a path as a few places, closer together towards its end"""
    first = np.minimum(1, L / 6)[:, None] * np.array([0, .4, 1.1]); u = np.arange(1, KNOTS - 2) / (KNOTS - 3); u = 1 - (1 - u) ** much; i = np.clip(np.c_[first, first[:, -1:] + (L[:, None] - first[:, -1:]) * u[None]] / .25, 0, P.shape[1] - 1.001); a = np.floor(i).astype(int); f = (i - a)[..., None]; k = np.arange(len(P))[:, None]; return P[k, a] * (1 - f) + P[k, a + 1] * f
G, K = [], []
# roots: evenly over the skull, and more along the parting, where every lock begins
raw = fine_(52000); e = inside(raw); raw = raw[(e > .05) & ((np.abs(part(raw)) > .07 + .05 * np.sin(raw[:, 2] * 40)) | (raw[:, 2] < -.05))]; e = inside(raw); raw = raw[rng.permutation(len(raw))]; e = inside(raw); pp = part(raw); top = raw[:, 1] > .25
use = np.r_[np.where(top)[0][:900], np.where((np.abs(pp) < 1.6) & (raw[:, 2] > -.42))[0][:1500], np.where((e < .9) & top & (raw[:, 2] > .2))[0][:260], np.where(~top)[0][:520], np.where((np.abs(pp) < 4.5) & (raw[:, 2] < .12) & (raw[:, 1] > .45))[0][-650:]]; d = raw[use]; print('locks', len(d))
# tufts: locks that go together and end together
mid = raw[np.r_[np.where(top)[0][1200:1200 + 190], np.where((np.abs(pp) < 2.) & (raw[:, 2] > -.3))[0][1500:1600], np.where(~top)[0][700:760]]]; nt = len(mid); loose = (mid[:, 0] > .3) * 1.; tl, tw, tp = rng.normal(0, .45, nt), rng.uniform(.14, .26, nt) * (1 + .5 * loose), rng.normal(0, .16, nt); tc, tf, tg = np.clip(rng.normal(.85, .35, nt), .1, 1.3) * (1 - .25 * loose), rng.normal(.10, .30, nt) * (1 + .5 * loose), rng.normal(5.8, .25, nt) - .7 * loose; MP, ML = grow(mid, np.full(nt, .93), tl, tw, tp, curl=tc, flick=tf, long_=tg); MK = knots(MP, ML)
same = side_of(d)[:, None] == side_of(mid)[None]; near = ((d[:, None] - mid[None]) ** 2).sum(-1) + np.where(same, 0, 9); t_ = near.argmin(1); from_ = np.abs(part(d)); layer = np.interp(from_, [0, 1., 3., 6., 10., 16.], [1.02, .98, .86, .70, .52, .34]) + rng.uniform(-.07, .05, len(d))
P, L = grow(d, layer, tl[t_] + rng.normal(0, .28, len(d)), tw[t_], tp[t_] + rng.normal(0, .18, len(d)), curl=tc[t_], flick=tf[t_], long_=tg[t_]); P = knots(P, L); u = np.linspace(0, 1, KNOTS)[None, :, None]; c_ = MK[t_]; gap = P - c_; far = np.linalg.norm(gap, axis=2, keepdims=True); pull = rng.uniform(.15, .75, (len(d), 1, 1)) * soft(.25, 1., u) * soft(3.4, 1.2, far); P = P - gap * pull; G.append(P); K.append(np.zeros(len(P), int))
# single hairs that left the shape
m = 150; q = raw[top][rng.permutation(top.sum())[:m]]; P, L = grow(q, rng.uniform(1.02, 1.10, m), rng.normal(.1, .9, m), rng.uniform(.25, .7, m), rng.uniform(0, 6.28, m), curl=.5, flick=rng.normal(0, .6, m)); G.append(knots(P, L)); K.append(np.ones(m, int))
# the hairline is not a line: short fine hairs in front of it, fewer and fewer
fr_ = fine_(150000); ef = inside(fr_); fz = fr_[(ef > -.30) & (ef < 1.1) & (fr_[:, 2] > .12) & (fr_[:, 1] > .18)]; ef = inside(fz); fz = fz[rng.random(len(fz)) < np.clip((ef + .30) / .6, 0, 1) ** 1.7]; fz = fz[rng.permutation(len(fz))][:900]; n_ = len(fz); lon = rng.uniform(1.0, 3.2, n_); lay = rng.uniform(.25, .8, n_); D = fz.copy(); left = side_of(D); H_ = np.zeros((n_, KNOTS, 3)); way = rng.normal(0, .16, n_)
for k in range(KNOTS): f = k / (KNOTS - 1); r0 = R(D); H_[:, k] = C + D * (r0 + (S(D) - r0) * lay * (1 - np.exp(-f * lon / .8)))[:, None]; g = comb(D, left); g = unit(g + np.cross(D, g) * way[:, None] + D * 0); D = unit(D + g * (lon / (KNOTS - 1) / r0)[:, None])
G.append(H_); K.append(np.ones(n_, int))
# brows and lashes grow on the face itself
ix = json.load(open(HERE + '../fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; mean = MEAN; Vl = V - .04 * h['lid'] + .06 * h['down']; Nl = normals(Vl, T)
low_, high = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (Nl[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (Vl[i] * w[..., None]).sum(1), unit((Nl[i] * w[..., None]).sum(1))
mid_ = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1); B_ = []; m = 1000
for s in (1, -1):
    u = rng.beta(1.05, 1.15, m) * 1.06 - .05; w = rng.uniform(-.08, 1.05, m) * (1 - .42 * np.clip(u, 0, 1)) + .16 * np.clip(u, 0, 1); lo, hi = mid_(low_, np.clip(u, 0, 1)), mid_(high, np.clip(u, 0, 1)); p = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, .06 - .46 * np.exp(-((u - .50) / .30) ** 2) + .16 * soft(.66, 1., u), np.zeros(m)] + [0, -.10, 0]; go = unit(np.c_[np.full(m, 1.), .70 * np.clip(1 - u * 2.6, 0, 1) + .10 - .42 * np.clip(u - .6, 0, 1) - .5 * (w - .45), np.zeros(m)] + rng.normal(0, .10, (m, 3))); ln = rng.uniform(.45, .80, m) * (1 - .35 * np.abs(u - .4)); path = np.zeros((m, KNOTS, 3)); up = rng.uniform(.4, 1.1, m) * .6
    for k in range(KNOTS): f = k / (KNOTS - 1); c_, n_ = on_face(p + go * (ln * f)[:, None]); path[:, k] = c_ + n_ * (.01 + .16 * np.sin(f * 2.2) * up)[:, None]
    B_.append(path * [s, 1, 1])
G.append(np.concatenate(B_)); K.append(np.full(2 * m, 2)); rim_ = {1: (362, 398, 384, 385, 386, 387, 388, 466, 263), -1: (133, 173, 157, 158, 159, 160, 161, 246, 33)}
for s in (1, -1):
    c = Vl[np.array([mt.query(MV[ix[k]])[1] for k in rim_[s]])] if False else Vl[cKDTree(mean).query(MV[[ix[k] for k in rim_[s]]])[1]]; m = 90; u = np.linspace(.10, 1, m) + rng.normal(0, .004, m); p = mid_(c, np.clip(u, 0, 1)); fan_ = (u - .45) * 1.1; d = unit(np.c_[s * (fan_ * .8 + .1), np.full(m, -.30), np.full(m, .9)] + rng.normal(0, .07, (m, 3))); ln = rng.uniform(.55, .85, m) * (.7 + .4 * u); f = np.linspace(0, 1, KNOTS)[None, :, None]; G.append(p[:, None] + d[:, None] * f * ln[:, None, None] + np.array([0, .36, .05]) * f ** 2 * ln[:, None, None]); K.append(np.full(m, 3))
# under the locks, hair too deep to tell apart: a closed shape a little inside of them
G, K = np.concatenate(G), np.concatenate(K); u = fine_(15000); cv = covers(u); u = u[cv > .12]; hull = ConvexHull(np.r_[u, [unit(-TOP - [0, .35, 0])]]); F = hull.simplices; F = F[(F < len(u)).all(1)]; long = np.linalg.norm(u[F] - u[np.roll(F, 1, 1)], axis=2).max(1) < .11; F = F[long]; c = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); F = np.where(((c * u[F[:, 0]]).sum(1) > 0)[:, None], F, F[:, ::-1]); used, inv = np.unique(F, return_inverse=True); u = u[used]; F = inv.reshape(-1, 3)
F = F[~((np.abs(part(u)) < .16) & (u[:, 2] > -.02))[F].any(1)]; rs, ro, cv = R(u), S(u), covers(u); CV = C + u * (rs + (ro - rs) * (.66 * soft(-.1, .45, cv)) * (1 - .9 * soft(2.3, .1, np.abs(part(u))) * soft(-.12, .02, u[:, 2])) - .03 * soft(.4, 0, cv))[:, None]; g = comb(u, side_of(u))
np.savez_compressed(WORK + 'hair.npz', locks=G, kind=K, cap=CV, capt=F, comb=g, line=np.where(d_[:, 2] > -.06, np.abs(part(d_)), 9.), hold=inside(d_), centre=C); print('hairs', len(G), 'cap', len(CV), len(F), 'lowest', G[K == 0][..., 1].min().round(1), 'longest', L.max())
