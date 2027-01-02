"""His hair: cropped to a few millimetres, lying forward from the crown, grey at the sides. What is kept is the skin it grows on, with the way it lies, how long and how grey it is at every place; the page sets the single hairs on it. Brows are hairs of four points (the lashes: lids.py). Same space as the head (centimetres). -> hair.npz"""
from common import *; from scipy.spatial import cKDTree; rng = np.random.default_rng(7); import shapely, shapely.geometry as sg
h = np.load(WORK + 'head.npz'); V, T = h['v'], h['t']; N = normals(V, T); C = np.array([0, 3.5, .5])
# hairline, his left half; the right one mirrors it. Read off three photographs through the cameras found for them
HALF = np.array([(0, 11.35, 7.2), (.7, 11.33, 7.1), (1.3, 11.4, 6.8), (2.3, 11.45, 6.1), (3.3, 11.45, 4.95), (4.2, 11.1, 4.0), (5.1, 10.35, 3.7), (5.75, 9.2, 3.9), (6.15, 7.75, 4.15), (6.45, 6.2, 4.15), (6.6, 4.7, 4.15), (6.65, 3.5, 4.2), (6.7, 2.4, 4.15), (6.75, 1.35, 3.9), (6.8, .95, 3.3), (6.9, 1.5, 2.6), (7.05, 2.2, 1.7), (7.2, 2.6, .7), (7.2, 2.5, -.7), (7.0, 1.8, -1.8), (6.7, .8, -2.2), (6.35, -.5, -2.25), (6.0, -1.9, -2.2), (5.6, -3.8, -2.3), (4.5, -6.2, -3.0), (2.4, -7.2, -4.0), (0, -7.4, -4.5)])
LINE = np.r_[HALF, HALF[::-1][1:-1] * [-1, 1, 1]]; TOP = unit(np.array([0, .75, -.66])); E1 = np.array([1., 0, 0]); E2 = np.cross(TOP, E1)
def flat(d): a = np.arccos(np.clip(d @ TOP, -1, 1)); s = np.stack([d @ E1, d @ E2], -1); return s / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9) * a[..., None] * 9.8
PL = sg.Polygon(flat(unit(LINE - C))); ring = PL.exterior; shapely.prepare(PL)
def inside(d): p = shapely.points(flat(d)); return np.where(shapely.contains(PL, p), 1, -1) * shapely.distance(ring, p)  # cm inside the hairline
d_ = unit(V - C); hold = inside(d_); ear = np.zeros(len(V))
for s_ in (1, -1):  # an ear is what stands off the side of his head, and the side is as bent as it is round the ear
    X = V * [s_, 1, 1]; r_ = np.hypot(X[:, 1] - 1.2, X[:, 2]); ring_ = (X[:, 0] > 4.5) & (r_ > 4.3) & (r_ < 6.5); A = np.stack([np.ones(len(X)), X[:, 1], X[:, 2], X[:, 1] ** 2, X[:, 2] ** 2, X[:, 1] * X[:, 2]], 1); off = X[:, 0] - A @ np.linalg.lstsq(A[ring_], X[ring_, 0], rcond=None)[0]; ear = np.maximum(ear, soft(.5, .75, off) * (r_ < 4.6) * (X[:, 0] > 5) * soft(3.75, 3.5, X[:, 1]))
hold = hold + .45 * soft(7.5, 9.5, V[:, 1]) * soft(2., 5., V[:, 2])  # towards the forehead his hairs stand so far apart that the line seems further back than it is
# a hairline wanders a little
hold = hold + .20 * sum(np.sin(V @ rng.normal(0, f_, 3) + rng.uniform(0, 6)) for f_ in (1.1, 1.7, 2.4, 3.1)) * soft(2.5, .6, np.abs(hold)) * .5
hold = np.minimum(hold, np.where(ear > 0, .25 - .75 * ear, 99))
# from the crown, a little to the left behind, it lies away on all sides: forward on the top, down at the sides and behind
def comb(X, n):
    g = X - np.array([.9, 13.6, -4.2]); g = unit(g - (g * n).sum(1, keepdims=True) * n); w = np.array([.9, 13.6, -4.2]); r = np.linalg.norm(X - w, axis=1)[:, None]; swirl = np.cross(n, g) * np.exp(-(r / 3.) ** 2) * 1.1; down = np.array([0, -1., .22]); side = soft(3.5, 6., np.abs(X[:, 0]))[:, None] * soft(9.5, 6.5, X[:, 1])[:, None]; g = unit(g + swirl) * (1 - .75 * side) + down * .75 * side; edge = soft(9.2, 10.6, X[:, 1]) * soft(3., 5.5, X[:, 2]); g = g + np.array([0, -.15, .35]) * edge[:, None]; return unit(g - (g * n).sum(1, keepdims=True) * n)
on = (hold[T] > -.9).any(1) & (V[T][:, :, 1].min(1) > -9.2); u, inv = np.unique(T[on], return_inverse=True); CV, CT, CN = V[u], inv.reshape(-1, 3), N[u]; e = hold[u]; x, y, z = np.abs(CV[:, 0]), CV[:, 1], CV[:, 2]
long = 5.2 + 6.0 * soft(5.5, 11.5, y) + 1.0 * soft(9.5, 11., y) * soft(1., 5., z); long *= .45 + .55 * soft(-.8, 1.8, e); long = np.where(y < 1, np.minimum(long, 3.6 - 1.7 * soft(-1.5, -5., y)), long)  # millimetres
grey = np.clip(.08 + .66 * soft(10.2, 5.0, y) * (.30 + .70 * soft(-3., 2.5, z)) + .30 * soft(1.5, 4.5, z) * soft(10.8, 8.5, y), 0, .92)  # how many of them are grey: most at his temples
np.seterr(all='ignore')
# brows grow on the face itself
import json, pickle; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); at = lambda *i: MV[[ix[k] for k in i]] * [np.sign(MV[ix[i[0]], 0]), 1, 1]; mean = h['mean']; LOOK = dict(lid=.44, down=.0); Vl = V + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; Nl = normals(Vl, T); M = 4; G, K = [], []
low_, high = (at(55, 65, 52, 53, 46) + at(285, 295, 282, 283, 276)) / 2, (at(107, 66, 105, 63, 70) + at(336, 296, 334, 293, 300)) / 2; fr = np.where((mean[:, 2] > 5) & (Nl[:, 2] > -.2))[0]; mt = cKDTree(mean[fr])
def on_face(P): dd, i = mt.query(P, k=4); w = 1 / (dd + .02) ** 2; w /= w.sum(1, keepdims=True); i = fr[i]; return (Vl[i] * w[..., None]).sum(1), unit((Nl[i] * w[..., None]).sum(1))
mid = lambda c, u: np.stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
for s in (1, -1):  # fullest over the inner half, thin and short towards the temple
    m = 2300; u = rng.beta(1.32, 1.5, m) * 1.10 - .08; w = np.clip(rng.normal(.48, .27, m) + rng.normal(0, .16, m) * soft(.25, 0, u), -.2, 1.2) * (1 - .25 * np.clip(u, 0, 1)) + .10 * np.clip(u, 0, 1); lo, hi = mid(low_, np.clip(u, 0, 1)), mid(high, np.clip(u, 0, 1)); p = lo * (1 - w[:, None]) + hi * w[:, None] + np.c_[(u - np.clip(u, 0, 1)) * 5, np.zeros((m, 2))] + [0, -.10, 0]; go = unit(np.c_[np.full(m, 1.), .85 * np.clip(1 - u * 2.6, 0, 1) + .12 - .45 * np.clip(u - .5, 0, 1) - .6 * (w - .45), np.zeros(m)] + rng.normal(0, .22, (m, 3))); L = rng.uniform(.40, .90, m) * (1 - .30 * np.abs(u - .35)) * (.55 + .45 * soft(-.05, .22, u)); path = np.zeros((m, M, 3))
    for k in range(M): f = k / (M - 1); c_, n_ = on_face(p + go * (L * f)[:, None]); path[:, k] = c_ + n_ * (.008 + .13 * np.sin(f * 2.2) * rng.uniform(.4, 1.1, m) * .8)[:, None]
    G.append(path * [1, 1, 1] if s > 0 else path * [1, 1, 1]); K.append(np.full(m, 2))
    if s < 0: p2 = p * [-1, 1, 1]; g2 = go * [-1, 1, 1]; G.pop(); path = np.stack([(lambda cn: cn[0] + cn[1] * (.008 + .10 * np.sin(k / (M - 1) * 2.2)))(on_face(p2 + g2 * (L * k / (M - 1))[:, None])) for k in range(M)], 1); G.append(path)
G, K = np.concatenate(G), np.concatenate(K); np.savez_compressed(WORK + 'hair.npz', locks=G, kind=K, cap=CV + CN * .01, capt=CT, comb=comb(CV, CN), long=long, grey=grey, edge=e, greyv=np.clip(.08 + .66 * soft(10.2, 5.0, V[:, 1]) * (.30 + .70 * soft(-3., 2.5, V[:, 2])) + .30 * soft(1.5, 4.5, V[:, 2]) * soft(10.8, 8.5, V[:, 1]), 0, .92), hold=hold, centre=C); print('scalp', len(CV), len(CT), 'hairs of brows', len(G))
