"""His hair as it was at the recording in March 1956: thick, wavy, uncombed; parted on his left, long on top and fallen forward over the forehead, short at the sides and tight at the nape. It grows in clumps of locks that share one path: each starts along the comb, is pulled down the way things fall while he sits bent over the keys, waves, and curls at its end. Same space as the head (centimetres, x to his left, y up, z forwards). -> hair.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; from scipy.spatial import cKDTree, ConvexHull; import shapely, shapely.geometry as sg, json, pickle; rng = np.random.default_rng(5); K_ = 13
h = np.load(WORK + 'head.npz'); V, T = h['v'], h['t']; N = normals(V, T); C = np.array([0, 3.5, .5])
# the skull without ears, as a radius in every direction
r_ = np.linalg.norm(V - C, axis=1); d_ = (V - C) / r_[:, None]; out = np.einsum('ij,ij->i', d_, N); mean = h['mean']; ear = (np.hypot((mean[:, 1] - .9) / 3.6, (mean[:, 2] - .2) / 2.9) < 1.02) & (np.abs(mean[:, 0]) > 5.5)
ok = (out > .25) & ~ear & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]; q_, i_ = tree.query(d_, k=14); pin0 = ear & (r_ > (rok[i_] * np.exp(-(q_ / (np.maximum(q_[:, -1:], .02) * .6)) ** 2)).sum(1) / np.exp(-(q_ / (np.maximum(q_[:, -1:], .02) * .6)) ** 2).sum(1) + .55); ok = (out > .25) & ~pin0 & (V[:, 1] > -8.5); tree = cKDTree(d_[ok]); rok = r_[ok]; EARS = V[ear]; print('ears', EARS.min(0).round(1), EARS.max(0).round(1))
def R(d, k=14): q, i = tree.query(d, k=k); s = np.maximum(q[..., -1:], .02) * .6; w = np.exp(-(q / s) ** 2) + 1e-9; return np.maximum((rok[i] * w).sum(-1) / w.sum(-1), rok[i[..., :3]].mean(-1) - .02)
# hairline, his left half; the right one mirrors it
HALF = np.array([(0, 9.95, 8.9), (1.3, 9.95, 8.75), (2.4, 9.75, 8.4), (3.5, 9.35, 7.8), (4.4, 8.8, 7.1), (5.05, 8.1, 6.7), (5.4, 7.3, 6.7), (5.5, 6.5, 6.75), (5.65, 5.7, 6.6), (5.95, 4.9, 6.0), (6.3, 4.0, 5.3), (6.5, 2.9, 4.9), (6.6, 1.9, 4.7), (6.7, 1.0, 4.4), (6.75, .8, 3.7), (6.8, 2.0, 3.2), (6.85, 3.3, 2.7), (6.9, 4.25, 1.7), (7.0, 4.5, .4), (7.0, 4.0, -.75), (6.95, 2.7, -1.35), (6.85, 1.2, -1.8), (6.7, -.6, -2.1), (6.4, -2.2, -2.6), (5.9, -3.7, -3.3), (4.9, -4.9, -4.1), (3.0, -5.5, -4.9), (0, -5.7, -5.4)])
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
    """how high the hair stands over the skull, cm: as high on both sides of the parting, thin round the ears and down the nape"""
    y, z, x = d[:, 1], d[:, 2], np.abs(d[:, 0]); e = inside(d); pt = part(d); t = .74 + 2.35 * soft(.45, .85, y) * soft(-.75, -.1, z) + 4.0 * soft(-.10, -.75, z) * soft(-.45, .25, y) * (1 - .62 * soft(.25, .75, x)) * .90; t = t * (1 - .5 * np.exp(-((y - .68) / .20) ** 2) * soft(.40, .68, x)); t = t * (1 - .5 * soft(0., -.6, y)) * (1 - .35 * soft(.5, .85, x) * soft(.80, .35, y))
    # from the parting it rises slowly, flatter on his left: a valley with a fine line at its bottom, and nothing like a cleft
    near = soft(-.95, -.45, z); t = t * (1 - near * np.where(pt > 0, .74 * soft(3.0, 0, pt), .74 * soft(4.2, 0, -pt) ** .7)); wid = 1.5 + 3.6 * soft(.68, .38, y) * soft(.30, .62, x) + 1.5 * soft(.1, -.2, y); return t * (.10 + .90 * soft(-.1, wid, e))
DOWN = unit(np.array([0, -1., .82]))  # where down is for a head bent like his
TUCK = .55
def grow(root, length, lay, top, wave, curl, phase, turn, tuck=1., pull=None, fall=1., crest=.20):
    """paths of K_ points. wave, curl: how far it swings to the sides along its way and at the end, cm. tuck: how far its end goes in under its neighbours"""
    n = len(root); d = root.copy(); r0 = R(d); p = C + d * r0[:, None]; g = comb(d, top); S = 6; st = length / ((K_ - 1) * S); P = np.zeros((n, K_, 3)); P[:, 0] = p; v = unit(g * .8 + d * (.95 * lay[:, None] * np.where(top, 1, .5)[:, None] + .12)); s = np.zeros(n); tuck = np.broadcast_to(tuck, n)
    for k in range(1, K_):
        for _ in range(S):
            s = s + st; f = s / length; q = p - C; rr = np.linalg.norm(q, axis=1); d = q / rr[:, None]; e = inside(d); on = soft(-1.2, .6, e); g = comb(d, top)
            turn_ = np.cross(d, v); a = phase + 2 * np.pi * s / turn; side = np.cos(a) * (wave * soft(0, .35, f) + curl * soft(.55, 1., f)) * 2 * np.pi / turn; up = np.sin(a) * (.55 * wave * soft(0, .35, f) + .8 * curl * soft(.55, 1., f)) * 2 * np.pi / turn
            w = v + g * (.13 * on)[:, None] + DOWN * (.040 * fall * np.minimum(1, s / 3.) * np.where(top, 1, .5))[:, None]; w = w if pull is None else w + pull * .06; w = unit(w); v = w; go = unit(v + turn_ * side[:, None] + d * up[:, None]); p = p + go * st[:, None]
            # it lies on the head, and not higher than hair stands there; towards its end it goes in under what lies round it
            q = p - C; rr = np.linalg.norm(q, axis=1); d = q / rr[:, None]; base = R(d, 8); hi = high(d); dive = tuck * soft(.45, 1., f); lo = base + .04 + lay * hi * np.minimum(1, s / 1.6) * .80 * (1 - TUCK * dive) + crest * (1 + np.sin(a)) * soft(.5, 3., s) * soft(.3, 1.6, hi) * (1 - .6 * dive); mx = lo + .10 + .16 * hi + 2.4 * soft(.3, -2.5, e) * np.where(top, 1, .1) * (1 - tuck); near = e > -.3; nr = np.clip(rr, np.where(near, lo, base + .10), np.maximum(mx, lo + .02)); nr = rr + (nr - rr) * .5; p = C + d * nr[:, None]; out_ = (v * d).sum(1); v = unit(v - d * (out_ * np.where((nr < rr - 1e-3) & (out_ > 0) | (nr > rr + 1e-3) & (out_ < 0), .35, 0))[:, None])
        P[:, k] = p
    return P
def again(P, cut):
    """the same paths, ended after `cut` of their length"""
    x = np.linspace(0, 1, P.shape[1])[None] * cut[:, None] * (P.shape[1] - 1); i = np.minimum(x.astype(int), P.shape[1] - 2); f = (x - i)[..., None]; return np.take_along_axis(P, i[..., None], 1) * (1 - f) + np.take_along_axis(P, i[..., None] + 1, 1) * f
def fib(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
def slow(p, a, b): return np.sin(p[:, 0] * .42 + a) + np.sin(p[:, 1] * .35 + b) + .6 * np.sin(p[:, 0] * .8 - p[:, 1] * .7 + a * 2)
# which way a wave has run where a hair begins: from the parting over to his right, and down the sides and the back. So the waves of neighbours are in step
def phase(d, top, turn): return 2 * np.pi * np.where(top, np.abs(part(d)) * 1.15 + .35 * (d[:, 2] - .2) * 9, (1.3 - d[:, 1]) * 9.8) / turn + .8 * slow(flat(d), 1., .4)
def stop(P, e0, rand, top):
    """where a hair is cut: round the ears and down to the nape, or so far over the forehead"""
    q = P.reshape(-1, 3); z, ax = q[:, 2], np.abs(q[:, 0]); low = np.interp(z, [-9, -6.5, -4, -2.2, -.9, 2., 3., 5.5, 6.5], [-3.6, -2.6, .4, 2.6, 4.7, 4.8, 4.5, 4.4, 5.0]).reshape(P.shape[:2]); bad = (P[..., 1] < low + rand[:, None]) & ((z < 5.8).reshape(P.shape[:2])); e = inside(unit(q - C)).reshape(P.shape[:2]); bad |= e < -e0[:, None]; bad[:, :3] = False; return np.where(bad.any(1), np.maximum(bad.argmax(1), 2), K_ - 1) / (K_ - 1)
G, KD = [], []
def coat(d, length, wave, curl, turn, lay=(.55, 1.), close=(.1, .7), size=.8, over=(0., .6), rand=(-.3, 1.2), tuck=1., top=None, loose=.05, crest=.20, pull=None, fall=1., mess=.10):
    """hair by hair along the comb. Hairs that begin near each other are a lock: they keep together, more towards their ends, it is round, lies a little higher or lower than the next and ends in its own place"""
    n = len(d); t = is_top(d) if top is None else np.broadcast_to(top, n); fx = flat(d); c = spaced_i(d, size); m = len(c); away, o = cKDTree(fx[c]).query(fx); of = lambda v, by: v[o] + rng.normal(0, by, n); L = length * rng.uniform(.88, 1.12, n) if not isinstance(length, tuple) else of(rng.uniform(*length, m), .5)
    la = np.clip(of(rng.uniform(*lay, m), .05) + .14 * (1 - 2 * np.minimum(1, away / size) ** 2) - .5 * (rng.random(n) < .45) * rng.random(n), .12, 1.15); ph = phase(d, t, turn) + of(rng.normal(0, .35, m), .12); P = grow(d, np.maximum(L, 1.), la, t, of(rng.uniform(.75, 1.3, m), .05) * wave, of(rng.uniform(.4, 1.6, m), .1) * curl, ph, of(rng.uniform(.92, 1.08, m), .01) * turn, tuck, pull, fall, crest)
    P = again(P, np.maximum(stop(P, of(rng.uniform(*over, m), .22), of(rng.uniform(*rand, m), .22), t), .2) * (1 - .30 * rng.random(n) ** 1.6)); long_ = np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1)
    k = rng.uniform(*close, m)[o]; f = np.linspace(0, 1, K_)[None, :, None]; lead = np.zeros((m, K_, 3)); cnt = np.bincount(o, minlength=m).astype(float); aside = np.cumsum(rng.normal(0, mess, (m, K_, 3)), 1)
    for j in range(3): lead[..., j] = np.stack([np.bincount(o, P[:, i, j], m) for i in range(K_)], 1) / cnt[:, None]
    Q = P + (lead[o] - P) * (k[:, None, None] * soft(.0, .9, f)) + aside[o] * soft(0, .5, f); q = Q - C; rr = np.linalg.norm(q, axis=2); b = R((q / rr[..., None]).reshape(-1, 3), 8).reshape(rr.shape) + .03; Q = C + q / rr[..., None] * np.maximum(rr, b)[..., None] + np.cumsum(rng.normal(0, loose, (n, K_, 3)), 1) * .35 * f; ok_ = long_ > .5; G.append(Q[ok_]); KD.append(np.zeros(ok_.sum(), int)); return Q
def spaced_i(d, r):
    keep = []; t = np.zeros(len(d), bool); x = flat(d); tr_ = cKDTree(x)
    for i in range(len(d)):
        if not t[i]: keep.append(i); t[tr_.query_ball_point(x[i], r)] = True
    return np.array(keep)
def take(d, n): return d[rng.permutation(len(d))[:n]]
raw = fib(90000); e = inside(raw); raw, e = raw[e > .03], e[e > .03]; o_ = rng.permutation(len(raw)); raw, e = raw[o_], e[o_]; topr = is_top(raw); y, z = raw[:, 1], raw[:, 2]; low = (y < .30) & ~topr; M_ = int(os.environ.get('HAIRS', 14000)); pr_ = np.abs(part(raw))
# the top: from the parting over to his right, long enough to reach the edge of it, where it ends at different places; its front half falls over his forehead in locks that curl
ahead = topr & (z > .12); d = take(raw[topr & ~ahead & (e > .1)], int(M_ * .20)); coat(d, (10., 15.), .62, .6, 5.8, (.55, 1.), (.25, .7), 1.0, (-.6, 1.6), (.2, 2.4), .7, crest=.26)
d = take(raw[ahead & (e > .1)], int(M_ * .25)); coat(d, (10., 14.5), .60, 1.0, 5.4, (.55, 1.), (.35, .8), 1.05, (.9, 4.3), (.2, 2.6), .12, crest=.26, fall=1.15)
d = take(raw[topr & (pr_ < 1.0)], int(M_ * .05)); coat(d, (11., 15.), .6, .7, 5.8, (.9, 1.05), (.2, .6), .9, (.2, 3.0), (.2, 2.4), .4, crest=.26)
# the other side of the parting: back and down over the ear
left = ~topr & ~low & (raw[:, 0] > .15) & (z > -.45); d = take(raw[left], int(M_ * .11)); coat(d, (6., 9.5), .48, .45, 5.6, (.5, 1.), (.2, .7), .9, tuck=.9, crest=.20)
# whorl, back and his right side under the top hair
rest = ~topr & ~low & ~left; d = take(raw[rest], int(M_ * .20)); coat(d, (5.5, 9.), .48, .5, 5.6, (.5, 1.), (.2, .7), .9, tuck=.9, crest=.20)
whorl = (y > .35) & (z < -.38) & (z > -.92); d = take(raw[whorl], int(M_ * .06)); coat(d, (6.5, 9.5), .5, .5, 5.6, (.85, 1.1), (.1, .6), .8, tuck=.8, top=False)
# lower down it is cut shorter and shorter
d = take(raw[low & (e > 1.1)], int(M_ * .15)); coat(d, np.minimum(6.5, .9 + 1.05 * inside(d)), .26, .22, 5.2, (.5, 1.), (.1, .5), .7, tuck=1., crest=.10, mess=.05)
# ---- the locks that fell out of it, each of its own shape: where it begins, how long, to which side it is drawn, how it curls, how many hairs
for at_, L, pull, wave, curl, turn, m, wide, ph in (((3.7, 10.2, 6.5), 10.5, (.55, -.5, .1), .25, 1.25, 4.6, 70, .42, 2.6), ((4.2, 9.5, 6.6), 8.5, (.5, -.6, -.1), .25, .8, 4.8, 45, .35, 1.2), ((2.7, 10.6, 7.1), 9.0, (.10, -.6, .1), .30, .95, 5.0, 60, .45, .3), ((1.2, 10.7, 7.9), 7.6, (-.25, -.5, .1), .35, .85, 5.2, 60, .5, 3.4),
                                                ((-.5, 10.6, 8.1), 7.8, (-.35, -.5, .1), .35, .8, 5.4, 70, .55, 1.9), ((-2.1, 10.3, 7.8), 7.2, (-.35, -.5, 0), .35, .75, 5.0, 60, .5, .2), ((-3.5, 9.7, 7.2), 6.8, (-.3, -.6, -.1), .30, .75, 4.8, 55, .45, 4.1), ((-4.6, 9.0, 6.6), 6.0, (-.2, -.7, -.3), .30, .6, 4.8, 45, .4, 2.4), ((.4, 11.3, 6.6), 10.5, (-.1, -.5, .2), .35, 1.0, 5.2, 50, .5, .9)):
    m = int(m * M_ / 14000 * 1.25); c = unit(np.array(at_) - C); d = unit(c + rng.normal(0, wide * .055, (m, 3))); o = np.ones(m); P = grow(d, L * rng.uniform(.9, 1.05, m), rng.uniform(.7, 1., m), np.ones(m, bool), o * wave, o * curl, o * ph + rng.normal(0, .15, m), o * turn, 0., np.array(pull), 1.25); mid_ = P.mean(0); f = np.linspace(0, 1, K_)[None, :, None]; P = P + (mid_ - P) * (soft(.05, .95, f) * rng.uniform(.62, .88, m)[:, None, None]); P = again(P, 1 - .35 * rng.random(m) ** 2.2); G.append(P + np.cumsum(rng.normal(0, .035, P.shape), 1) * .4 * f); KD.append(np.zeros(m, int))
# single hairs that stand off all of it
m = 900; c = take(raw[(topr | (y > .35)) & (e > 1.)], m); t = is_top(c); L = rng.uniform(5, 12, m); P = grow(c, L, rng.uniform(.95, 1.25, m), t, rng.uniform(.2, .7, m), rng.uniform(.2, 1.1, m), phase(c, t, 6.) + rng.normal(0, .9, m), rng.uniform(4, 7, m), .2); P = again(P, stop(P, rng.uniform(0, 3, m), rng.uniform(.6, 2, m), t)); G.append(P + unit(P - C) * np.linspace(0, 1, K_)[None, :, None] * (.1 + .9 * rng.random(m)[:, None, None] ** 2) + np.cumsum(rng.normal(0, .06, P.shape), 1) * .4); KD.append(np.ones(m, int)); nh = sum(len(g) for g in G)
# short hairs where it begins: thin at the hairline, before the ears, round them and down the nape, where they get longer the higher they grow
fr_ = fib(300000); ef = inside(fr_); lowz = fr_[:, 1] < .26; far = np.where(lowz, 3.4, 1.1); m_ = (ef > -.35) & (ef < far); fz, ef, lowz = fr_[m_], ef[m_], lowz[m_]; keep = rng.random(len(fz)) < np.where(lowz, np.clip((ef + .35) / 2.0, 0, 1) ** 1.3, .25 * np.clip((ef + .35) / .6, 0, 1)); fz, ef, lowz = fz[keep], ef[keep], lowz[keep]; o_ = rng.permutation(len(fz))[:int(os.environ.get('SHORT', 10000))]; fz, ef, lowz = fz[o_], ef[o_], lowz[o_]; n_ = len(fz); ln = np.where(lowz, .28 + .42 * np.clip(ef, 0, 3.4) + rng.uniform(0, .25, n_), rng.uniform(.9, 2.6, n_))
def short(d, L, lay):
    P = np.zeros((len(d), K_, 3)); w0 = comb(d, is_top(d)) + rng.normal(0, .18, (len(d), 3))
    for k in range(K_): b = R(d, 8); P[:, k] = C + d * (b + lay * (1 - np.exp(-(k + .3) / 3.)))[:, None]; g = unit(w0 - (w0 * d).sum(1, keepdims=True) * d); d = unit(d + g * (L / (K_ - 1) / b)[:, None])
    return P
G.append(short(fz, ln, (.03 + .10 * rng.random(n_)) * (1 + .5 * np.clip(ef, 0, 3)))); KD.append(np.ones(n_, int)); print('short', n_)
# brows and lashes grow on the face itself
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; import person_look; LK = person_look.LOOK; Vl = V + LK['lid'] * h['lid'] + LK['down'] * h['down']; Nl = normals(Vl, T)
low_b, high_b = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (Nl[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (Vl[i] * w[..., None]).sum(1), unit((Nl[i] * w[..., None]).sum(1))
B_ = []; mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1); nb_ = 1150
for s in (1, -1):  # straight and low, thick from the nose on, thin at the end
    m = nb_; u = rng.beta(1.0, 1.15, m) * 1.10 - .03; w = rng.uniform(-.42, 1.02, m) * (.82 + .36 * np.clip(u, 0, 1) - .75 * np.clip(u - .72, 0, 1)) + .10 * np.clip(u, 0, 1); lo, hi = mid(low_b, np.clip(u, 0, 1)), mid(high_b, np.clip(u, 0, 1)); p = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, np.zeros((m, 2))] + [0, -.16, 0]; go = unit(np.c_[np.full(m, 1.), .75 * np.clip(1 - u * 2.6, 0, 1) + .16 - .5 * np.clip(u - .55, 0, 1) - .55 * (w - .5), np.zeros(m)] + rng.normal(0, .13, (m, 3))); L = rng.uniform(.50, .92, m) * (1 - .35 * np.abs(u - .4)); path = np.zeros((m, K_, 3))
    for k in range(K_): c_, n_ = on_face(p + go * (L * k / (K_ - 1))[:, None]); f = k / (K_ - 1); path[:, k] = c_ + n_ * (.01 + .17 * np.sin(f * 2.2) * rng.uniform(.4, 1.1, m) * .7)[:, None]
    B_.append(path * [s, 1, 1])
G.append(np.concatenate(B_)); KD.append(np.full(2 * nb_, 2))
G, KD = np.concatenate(G), np.concatenate(KD)
# a lock ends before it would lie on an ear or hang in front of one
pin = np.where(ear)[0]; pin = pin[r_[pin] > R(d_[pin]) + .30]; EARS = V[pin]; te = cKDTree(EARS); en = N[pin]; hd_ = np.where(KD == 0)[0]; q = G[hd_]; dd, i = te.query(q.reshape(-1, 3)); near = ((q.reshape(-1, 3) - EARS[i]) * en[i]).sum(1); ax = np.abs(q[..., 0]); bad = ((dd < .22) & (near < .15)).reshape(q.shape[:2]); first = np.where(bad.any(1), bad.argmax(1), K_); print('cut at the ears', (first < K_).sum()); f = np.arange(K_)[None] * (np.minimum(first, K_ - 1) / (K_ - 1))[:, None]; i0 = np.minimum(f.astype(int), K_ - 2); fr = (f - i0)[..., None]
G[hd_] = np.take_along_axis(q, i0[..., None], 1) * (1 - fr) + np.take_along_axis(q, i0[..., None] + 1, 1) * fr; keep = np.ones(len(G), bool); keep[hd_[first < 4]] = False; G, KD = G[keep], KD[keep]
# a dark cap under the locks
u = fib(9000); u = u[inside(u) > np.where(u[:, 1] < .30, 2.2, np.where(u[:, 2] > .1, .9, .15))]; hull = ConvexHull(np.r_[u, [unit(-TOP)]]); F = hull.simplices; F = F[(F < len(u)).all(1)]; F = F[np.linalg.norm(u[F] - u[np.roll(F, 1, 1)], axis=2).max(1) < .13]; ctr = unit(u[F].mean(1)); F = F[inside(ctr) > np.where(ctr[:, 1] < .30, 2.1, np.where(ctr[:, 2] > .1, .8, .08))]; c = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); F = np.where(((c * u[F[:, 0]]).sum(1) > 0)[:, None], F, F[:, ::-1])
CV = C + u * (R(u) + high(u) * .17 * soft(.1, 1.5, np.abs(part(u)) + 3 * soft(-.45, -.7, u[:, 2])) * soft(0, .5, np.linalg.norm(u - unit(np.array([2., 12.6, -4.]) - C), axis=1) * 2) - .05)[:, None]
np.savez_compressed(WORK + 'hair.npz', locks=G, kind=KD, cap=CV, capt=F, comb=comb(u, is_top(u)), hold=inside(d_), bare=inside(d_) - 1.45 * soft(.36, .24, d_[:, 1]), centre=C); print('locks', [int((KD == k).sum()) for k in range(4)], 'cap', len(CV), len(F), 'longest', np.linalg.norm(np.diff(G[KD == 0], axis=1), axis=2).sum(1).max().round(1))
