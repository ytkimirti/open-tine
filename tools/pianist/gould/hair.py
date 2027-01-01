"""His hair as it was at the recording in March 1956: thick, wavy, uncombed; parted on his left, long on top and fallen forward over the forehead, short at the sides and tight at the nape. It grows in clumps of locks that share one path: each starts along the comb, is pulled down the way things fall while he sits bent over the keys, waves, and curls at its end. Same space as the head (centimetres, x to his left, y up, z forwards). -> hair.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; from scipy.spatial import cKDTree, ConvexHull; import shapely, shapely.geometry as sg, json, pickle; rng = np.random.default_rng(5); K_ = 13
h = np.load(WORK + 'head.npz'); V, T = h['v'], h['t']; N = normals(V, T); C = np.array([0, 3.5, .5])
# the skull without ears, as a radius in every direction
r_ = np.linalg.norm(V - C, axis=1); d_ = (V - C) / r_[:, None]; out = np.einsum('ij,ij->i', d_, N); mean = h['mean']; ear = (np.hypot((mean[:, 1] - .9) / 3.6, (mean[:, 2] - .2) / 2.9) < 1.02) & (np.abs(mean[:, 0]) > 5.5)
ok = (out > .25) & ~ear & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]; q_, i_ = tree.query(d_, k=14); pin0 = ear & (r_ > (rok[i_] * np.exp(-(q_ / (np.maximum(q_[:, -1:], .02) * .6)) ** 2)).sum(1) / np.exp(-(q_ / (np.maximum(q_[:, -1:], .02) * .6)) ** 2).sum(1) + .55); ok = (out > .25) & ~pin0 & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]; EARS = V[ear]; print('ears', EARS.min(0).round(1), EARS.max(0).round(1))
def R(d, k=14): q, i = tree.query(d, k=k); s = np.maximum(q[..., -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return np.maximum((rok[i] * w).sum(-1) / w.sum(-1), rok[i[..., :3]].mean(-1) - .02)
# hairline, his left half; the right one mirrors it
HALF = np.array([(0, 9.95, 8.9), (1.3, 9.95, 8.75), (2.4, 9.75, 8.4), (3.5, 9.35, 7.8), (4.4, 8.8, 7.1), (5.05, 8.1, 6.7), (5.4, 7.3, 6.7), (5.5, 6.5, 6.75), (5.65, 5.7, 6.6), (5.95, 4.9, 6.0), (6.3, 4.0, 5.2), (6.5, 2.9, 4.7), (6.6, 2.0, 4.5), (6.65, 1.7, 3.8), (6.7, 2.4, 3.3), (6.8, 3.3, 2.9), (6.9, 4.1, 1.8), (7.0, 4.35, .4), (7.0, 3.9, -.6), (6.9, 2.6, -1.1), (6.8, 1.2, -1.5), (6.6, -.6, -1.9), (6.2, -2.3, -2.7), (5.4, -3.7, -3.6), (3.6, -5.0, -4.7), (0, -5.5, -5.4)])
LINE = np.r_[HALF, HALF[::-1][1:-1] * [-1, 1, 1]]; TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
PL = sg.Polygon(flat(unit(LINE - C))).buffer(0); ring = PL.exterior; shapely.prepare(PL)
def inside(d): p = shapely.points(flat(d)); return np.where(shapely.contains(PL, p), 1, -1) * shapely.distance(ring, p)  # cm inside the hairline
PART = np.array([(4.3, 9.0, 7.0), (4.5, 9.8, 5.8), (4.5, 10.7, 4.2), (4.4, 11.5, 2.2), (4.1, 12.2, 0), (3.5, 12.6, -2.2), (2.5, 12.6, -4.)]); PF = sg.LineString(flat(unit(PART - C))); pd_ = unit(PART - C)
def part(d): p = flat(d); pu = np.interp(d[:, 2], pd_[::-1, 2], pd_[::-1, 0]); return shapely.distance(PF, shapely.points(p)) * np.where(d[:, 0] < pu, 1, -1)  # + on top, - on his left side
# the way it lies: at a place, a direction
TOPS = [((0, 13.4, -2.5), (-.55, 0, .9)), ((-2.2, 13.4, 1.5), (-.85, 0, .75)), ((2.8, 13., 1.5), (-.75, .1, .8)), ((3.9, 11.6, 3), (-.75, .35, .7)), ((-3, 11.4, 6), (-.85, -.2, .65)), ((0, 11.8, 6.5), (-.62, -.1, .8)), ((3.4, 10.8, 6.), (-.05, .1, 1)), ((-5.2, 11, 2), (-.55, -.75, .35)), ((-5.4, 10, -2), (-.35, -.9, -.1)), ((-4, 11.5, -5), (-.5, -.7, -.35)), ((0, 12, -6), (-.3, -.7, -.7)), ((3, 12, -5), (.1, -.7, -.6))]
SIDES = [((6.9, 5.4, .8), (.05, -1, -.30)), ((-6.9, 5.4, .8), (-.05, -1, -.30)), ((6.9, 4.9, -1.2), (.02, -1, -.35)), ((-6.9, 4.9, -1.2), (-.02, -1, -.35)), ((5.6, 9.6, 3.5), (.30, -.5, -.85)), ((5.6, 10.3, 0), (.35, -.8, -.5)), ((5.8, 7.6, 5.6), (.15, -.12, -1)), ((6.6, 6.4, 2), (0, -.45, -.9)), ((6.5, 7, -3), (-.05, -.85, -.5)), ((5.6, 2.5, -5), (-.15, -1, -.3)), ((6.3, 3.5, 4.8), (0, -1, -.25)), ((-5.8, 8.6, 4.6), (-.2, -.75, -.35)), ((-5.8, 7.2, 5.9), (-.15, -.55, -.75)), ((-6.6, 6.4, 2), (0, -.8, -.55)), ((-6.5, 7, -3), (.05, -.9, -.4)), ((-5.6, 2.5, -5), (.15, -1, -.3)), ((-6.3, 3.5, 4.8), (0, -1, -.25)), ((0, 8, -8.5), (.1, -1, 0)), ((0, 3, -8), (0, -1, .1)), ((0, -2, -6.5), (0, -1, .1)), ((3.5, 9.5, -7), (.1, -1, -.2)), ((-3.5, 9.5, -7), (-.1, -1, -.2))]
AT, WAY = [np.array([x[k] for x in TOPS + SIDES], float) for k in (0, 1)]; AD = unit(AT - C); WAY = unit(WAY); nt = len(TOPS)
def comb(d, top):
    """direction in the surface; the parting divides what is asked"""
    w = np.exp(-((d[:, None] - AD[None]) ** 2).sum(-1) / (2 * .22 ** 2)) + 1e-12; w = w * np.where(np.arange(len(AT))[None] < nt, np.where(top[:, None], 1, .02), np.where(top[:, None], .25, 1)); g = (w[..., None] * WAY[None]).sum(1); return unit(g - (g * d).sum(1, keepdims=True) * d)
is_top = lambda d: (part(d) > 0) & (d[:, 1] > .60) & (d[:, 2] > -.62)
def high(d):
    """how high the hair stands over the skull, cm"""
    y, z, x = d[:, 1], d[:, 2], np.abs(d[:, 0]); e = inside(d); t = .74 + 2.75 * soft(.45, .85, y) * soft(-.75, -.1, z) + 4.1 * soft(-.10, -.75, z) * soft(-.45, .25, y); t = t * (1 - .62 * soft(-.05, -.6, y)); p = np.abs(part(d)); t = t * (1 - soft(-.9, -.3, z) * (.45 * soft(1.1, 0, p))); return t * (.14 + .86 * soft(-.1, np.where(y > .5, 1.6, 2.6), e))
DOWN = unit(np.array([0, -1., .82]))  # where down is for a head bent like his
def grow(root, length, lay, top, wave, curl, phase, turn, stiff=1.):
    """paths of K_ points. wave, curl: how far it swings to the sides along its way and at the end, cm"""
    n = len(root); d = root.copy(); r0 = R(d); p = C + d * r0[:, None]; g = comb(d, top); S = 6; st = length / ((K_ - 1) * S); P = np.zeros((n, K_, 3)); P[:, 0] = p; v = unit(g * .8 + d * (.95 * lay[:, None] * np.where(top, 1, .5)[:, None] + .12)); s = np.zeros(n); H_ = high(d)
    for k in range(1, K_):
        for _ in range(S):
            s = s + st; f = s / length; q = p - C; rr = np.linalg.norm(q, axis=1); d = q / rr[:, None]; e = inside(d); on = soft(-1.2, .6, e); g = comb(d, top); th = np.arctan2(0, 1)
            turn_ = np.cross(d, v); a = phase + 2 * np.pi * s / turn; side = np.cos(a) * (wave * soft(0, .35, f) + curl * soft(.55, 1., f)) * 2 * np.pi / turn; up = np.sin(a) * (.5 * wave * soft(0, .35, f) + curl * soft(.55, 1., f)) * 2 * np.pi / turn
            w = unit(v * 1. + g * (.13 * on * stiff)[:, None] + DOWN * (.040 * np.minimum(1, s / 3.) * np.where(top, 1, .5))[:, None]); v = w; go = unit(v + turn_ * side[:, None] + d * up[:, None]); p = p + go * st[:, None]
            # it lies on the head, and not higher than hair stands there
            q = p - C; rr = np.linalg.norm(q, axis=1); d = q / rr[:, None]; base = R(d, 8); hi = high(d); pf = 1 - np.where(top, .30, .62) * soft(.38, 1., f); lo = base + .05 + lay * hi * np.minimum(1, s / 1.6) * .62 * pf; mx = base + .12 + hi * (1.15 * lay + .25) * pf + 2.2 * soft(.3, -2.5, inside(d)) * np.where(top, 1, .15); nr = np.clip(rr, lo * np.where(inside(d) > -.3, 1, 0) + (base + .10) * np.where(inside(d) > -.3, 0, 1), np.maximum(mx, lo + .02)); nr = rr + (nr - rr) * .5; p = C + d * nr[:, None]; out_ = (v * d).sum(1); v = unit(v - d * (out_ * np.where((nr < rr - 1e-3) & (out_ > 0) | (nr > rr + 1e-3) & (out_ < 0), .35, 0))[:, None])
        P[:, k] = p
    return P
def fib(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
front_ = unit(np.array([-1.5, 10., 8.8]) - C); arc = lambda d: np.arccos(np.clip(d @ front_, -1, 1)) * 10.5;
G, KD = [], []
def clumps(centres, many, wide, length, wave, curl, turn, top, lay=(.25, 1.), close=.72, kind=0, single=None):
    """`many` locks round each centre run along one path and come together towards its end"""
    n = len(centres); L = rng.uniform(*length, n) if isinstance(length, tuple) else length * rng.uniform(.85, 1.15, n); la = rng.uniform(*lay, n); pick_ = lambda v: rng.uniform(.8, 1.2, n) * v; fx = flat(centres); tp = top(centres) if callable(top) else np.full(n, top); ph = -2 * np.pi * np.where(tp, arc(centres), centres[:, 1] * 9.6) / turn + .9 * np.sin(fx[:, 0] * .42 + 1.) + .9 * np.sin(fx[:, 1] * .35 + .4) + rng.normal(0, .18, n); tr = rng.uniform(.95, 1.06, n) * turn
    P = grow(centres, L, la, top(centres) if callable(top) else np.full(n, top), pick_(wave), pick_(curl), ph, tr)
    f = np.linspace(0, 1, K_)[None, :, None]; side = unit(np.cross(unit(centres), unit(P[:, 3] - P[:, 0]))); dn = unit(centres)
    for m in range(many):
        o = (rng.uniform(-1, 1, n) * wide)[:, None, None]; along_ = (rng.uniform(-1, 1, n) * wide)[:, None, None]; rise = rng.normal(0, .10, n)[:, None, None]; d = unit(P - C); tang = unit(np.gradient(P, axis=1)); sd = unit(np.cross(d, tang)); cut = rng.uniform(.72, 1., n)[:, None, None]; fq = f * cut
        idx = fq[..., 0] * (K_ - 1); i0 = np.minimum(idx.astype(int), K_ - 2); fr = (idx - i0)[..., None]; Q = np.take_along_axis(P, i0[..., None], 1) * (1 - fr) + np.take_along_axis(P, i0[..., None] + 1, 1) * fr; sd = np.take_along_axis(sd, i0[..., None], 1); dd = np.take_along_axis(d, i0[..., None], 1); tg = np.take_along_axis(tang, i0[..., None], 1)
        Q = Q + sd * o * (1 - close * soft(.05, .8, f)) + tg * along_ * (1 - f) * .6 + dd * rise * (1 + 1.5 * f) + sd * .06 * np.sin(f * 9 + rng.uniform(0, 6.3, n)[:, None, None]) * f
        q = Q - C; rr = np.linalg.norm(q, axis=2); b = R((q / rr[..., None]).reshape(-1, 3), 8).reshape(rr.shape) + .04; Q = C + q / rr[..., None] * np.maximum(rr, b)[..., None]; G.append(Q); KD.append(np.full(n, kind))
def take(d, n): return d[rng.permutation(len(d))[:n]]
def spaced(d, r):
    """places no closer than r cm to each other"""
    keep = []; t = np.zeros(len(d), bool); tr_ = cKDTree(d * 9.8)
    for i in range(len(d)):
        if not t[i]: keep.append(i); t[tr_.query_ball_point(d[i] * 9.8, r)] = True
    return d[keep]
raw = fib(30000); e = inside(raw); raw, e = raw[e > .03], e[e > .03]; o_ = rng.permutation(len(raw)); raw, e = raw[o_], e[o_]; topr = is_top(raw); y, z = raw[:, 1], raw[:, 2]; low = (y < .30) & ~topr; nape = (z < 0) & (y < .02)
burn_ = lambda d: (np.abs(d[:, 0]) > .5) & (d[:, 1] < .14) & (d[:, 2] > .2); pr_ = part(raw)
c = spaced(raw[topr & (e > .25)], .84); print('top clumps', len(c)); clumps(c, 12, .55, np.clip(arc(c) + rng.uniform(1.6, 4.8, len(c)), 7.5, 13.), .55, .60, 7.0, True, (.5, 1.), .74)
c = spaced(raw[topr & (e < 1.7) & (z > .2)], .66); print('front', len(c)); clumps(c, 5, .30, (6., 9.), .40, .85, 6.0, True, (.6, 1.))
# the locks that fell out of it: a curl over the brow on his left, one in the middle, some on his right
c = unit(np.array([(3.4, 10.4, 6.6), (2.9, 10.9, 6.2), (3.9, 9.9, 6.9), (1.1, 11.2, 6.9), (-.6, 11.1, 7.1), (-2.4, 10.7, 6.9), (-3.9, 9.9, 6.6)]) - C); clumps(np.repeat(c, 2, 0) + rng.normal(0, .02, (14, 3)), 4, .18, (9., 12.), .30, 1.15, 4.2, True, (.75, 1.), .85)
# uncombed: locks across the others, and some that cover the parting and the whorl
c = take(raw[topr & (e > 1.)], 26); c = unit(c + rng.normal(0, .06, c.shape)); clumps(c, 4, .30, (4.5, 8.), .65, .85, 4.2, True, (.9, 1.1), .8)
near_ = raw[(np.abs(pr_) < .8) & (y > .5) & (z > -.75)]; c = spaced(near_, .42); print('parting', len(c)); clumps(c, 4, .36, (6.0, 9.), .42, .35, 7.0, lambda d: part(d) > 0, (.5, 1.), .66)
crown = raw[(y > .45) & (z < -.35) & (z > -.95)]; c = spaced(crown, .62); print('crown', len(c)); clumps(c, 7, .42, (6.0, 9.), .42, .35, 7.0, lambda d: d[:, 2] > -.55, (.5, 1.), .66)
mid_ = ~topr & ~low & ~((y > .45) & (z < -.35)); c = spaced(raw[mid_ & (e > .2)], .66); print('sides and back', len(c)); clumps(c, 9, .46, 5.6 + 2.4 * soft(.1, .8, c[:, 1]), .38, .30, 6.0, False, (.5, 1.), .72)
c = spaced(raw[low & ~nape & (e > .3) & ~burn_(raw)], .52); clumps(c, 7, .36, 2.8 + 2.6 * soft(.4, 2.6, inside(c)) * soft(-.15, .2, c[:, 1]), .20, .12, 6.0, False, (.35, 1.), .6); print('low', len(c))
c = spaced(raw[nape & (e > 1.3)], .52); clumps(c, 7, .38, 2.0 + 3.0 * soft(1., 4.5, inside(c)), .16, .12, 6., False, (.3, 1.), .6); print('nape', len(c))
nh = sum(len(g) for g in G)
# fine short hairs where it begins: thin at the hairline, down the nape and before the ears
fr_ = fib(260000); ef = inside(fr_); m_ = (ef > -.30) & (ef < np.where((fr_[:, 1] < .12) & (fr_[:, 2] < 0), 2.6, 1.5)); fz = fr_[m_]; ef = ef[m_]; low_ = (fz[:, 1] < .25); fz = fz[rng.random(len(fz)) < np.clip((ef + .30) / .55, 0, 1) ** 1.6 * np.where(low_, 1., .28)]; fz = take(fz, 9000); ln = np.where(fz[:, 1] < .25, rng.uniform(.5, 1.15, len(fz)), rng.uniform(.9, 2.6, len(fz))); n_ = len(fz)
def short(d, L, lay):
    P = np.zeros((len(d), K_, 3)); w0 = comb(d, is_top(d)) + rng.normal(0, .16, (len(d), 3))
    for k in range(K_): b = R(d, 8); P[:, k] = C + d * (b + lay * (1 - np.exp(-(k + .3) / 3.)))[:, None]; g = unit(w0 - (w0 * d).sum(1, keepdims=True) * d); d = unit(d + g * (L / (K_ - 1) / b)[:, None])
    return P
G.append(short(fz, ln, rng.uniform(.03, .20, n_))); KD.append(np.ones(n_, int))
# single hairs that stand off all of it
c = take(raw[topr & (e > 2.)], 420); P = grow(c, np.minimum(rng.uniform(5, 10, 420), arc(c) + 1.), rng.uniform(.9, 1.35, 420), np.ones(420, bool), rng.uniform(.1, .5, 420), rng.uniform(.2, .9, 420), rng.uniform(0, 6.3, 420), rng.uniform(3, 6, 420), .6); G.append(P + unit(P - C) * np.linspace(0, .5, K_)[None, :, None]); KD.append(np.ones(420, int))
# brows and lashes grow on the face itself
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; import person_look; LK = person_look.LOOK; Vl = V + LK['lid'] * h['lid'] + LK['down'] * h['down']; Nl = normals(Vl, T)
low_b, high_b = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (Nl[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (Vl[i] * w[..., None]).sum(1), unit((Nl[i] * w[..., None]).sum(1))
B_ = []; mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1); nb_ = 680
for s in (1, -1):  # straight and low, thick from the nose on, thin at the end
    m = nb_; u = rng.beta(1.0, 1.15, m) * 1.10 - .03; w = rng.uniform(0, 1, m) * (1 - .55 * np.clip(u, 0, 1)) + .18 * np.clip(u, 0, 1); lo, hi = mid(low_b, np.clip(u, 0, 1)), mid(high_b, np.clip(u, 0, 1)); p = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, np.zeros((m, 2))] + [0, -.16, 0]; go = unit(np.c_[np.full(m, 1.), .75 * np.clip(1 - u * 2.6, 0, 1) + .16 - .5 * np.clip(u - .55, 0, 1) - .55 * (w - .5), np.zeros(m)] + rng.normal(0, .13, (m, 3))); L = rng.uniform(.50, .92, m) * (1 - .35 * np.abs(u - .4)); path = np.zeros((m, K_, 3))
    for k in range(K_): c_, n_ = on_face(p + go * (L * k / (K_ - 1))[:, None]); f = k / (K_ - 1); path[:, k] = c_ + n_ * (.01 + .17 * np.sin(f * 2.2) * rng.uniform(.4, 1.1, m) * .7)[:, None]
    B_.append(path * [s, 1, 1])
G.append(np.concatenate(B_)); KD.append(np.full(2 * nb_, 2)); rim_ = {1: (362, 398, 384, 385, 386, 387, 388, 466, 263), -1: (133, 173, 157, 158, 159, 160, 161, 246, 33)}
for s in (1, -1):
    c = Vl[np.array([ix[k] for k in rim_[s]])]; m = 110; u = np.linspace(.08, 1, m) + rng.normal(0, .004, m); p = mid(c, np.clip(u, 0, 1)); fan_ = (u - .45) * 1.1; d = unit(np.c_[s * (fan_ * .8 + .1), np.full(m, -.55), np.full(m, .9)] + rng.normal(0, .07, (m, 3))); L = rng.uniform(.6, .95, m) * (.7 + .4 * u); f = np.linspace(0, 1, K_)[None, :, None]; G.append(p[:, None] + d[:, None] * f * L[:, None, None] + np.array([0, .30, .05]) * f ** 2 * L[:, None, None]); KD.append(np.full(m, 3))
G, KD = np.concatenate(G), np.concatenate(KD)
# a lock ends before it would lie on an ear or hang in front of one
pin = np.where(ear)[0]; pin = pin[r_[pin] > R(d_[pin]) + .30]; EARS = V[pin]; te = cKDTree(EARS); en = N[pin]; hd_ = np.where(KD == 0)[0]; q = G[hd_]; dd, i = te.query(q.reshape(-1, 3)); near = ((q.reshape(-1, 3) - EARS[i]) * en[i]).sum(1); ax = np.abs(q[..., 0]); bad = ((dd < .22) & (near < .15)).reshape(q.shape[:2]) | ((ax > 6.2) & (q[..., 1] < 3.1) & (q[..., 2] > -1.1)) | ((ax > 5.9) & (q[..., 1] < 3.9) & (q[..., 2] > 3)); first = np.where(bad.any(1), bad.argmax(1), K_); print('cut at the ears', (first < K_).sum()); f = np.arange(K_)[None] * (np.minimum(first, K_ - 1) / (K_ - 1))[:, None]; i0 = np.minimum(f.astype(int), K_ - 2); fr = (f - i0)[..., None]
G[hd_] = np.take_along_axis(q, i0[..., None], 1) * (1 - fr) + np.take_along_axis(q, i0[..., None] + 1, 1) * fr; keep = np.ones(len(G), bool); keep[hd_[first < 4]] = False; G, KD = G[keep], KD[keep]
# a dark cap under the locks
u = fib(9000); u = u[inside(u) > np.where((u[:, 2] > .1) | (u[:, 1] < .1), .9, .15)]; hull = ConvexHull(np.r_[u, [unit(-TOP)]]); F = hull.simplices; F = F[(F < len(u)).all(1)]; F = F[np.linalg.norm(u[F] - u[np.roll(F, 1, 1)], axis=2).max(1) < .13]; ctr = unit(u[F].mean(1)); F = F[inside(ctr) > np.where((ctr[:, 2] > .1) | (ctr[:, 1] < .1), .8, .08)]; c = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); F = np.where(((c * u[F[:, 0]]).sum(1) > 0)[:, None], F, F[:, ::-1])
CV = C + u * (R(u) + high(u) * .17 * soft(.1, 1.5, np.abs(part(u)) + 3 * soft(-.45, -.7, u[:, 2])) * soft(0, .5, np.linalg.norm(u - unit(np.array([2., 12.6, -4.]) - C), axis=1) * 2) - .05)[:, None]
np.savez_compressed(WORK + 'hair.npz', locks=G, kind=KD, cap=CV, capt=F, comb=comb(u, is_top(u)), hold=inside(d_), centre=C); print('locks', [int((KD == k).sum()) for k in range(4)], 'cap', len(CV), len(F), 'longest', np.linalg.norm(np.diff(G[KD == 0], axis=1), axis=2).sum(1).max().round(1))
