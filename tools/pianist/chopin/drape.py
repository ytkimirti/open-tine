"""Puts the clothes on him and lets him sit down. A cloth of points held at their distances: at every step it is taken along by the body, falls, is pulled back into its own lengths, and is kept outside of him, of the bench and of itself. As ../drape.py, with a chair instead of a bench, and the tails of the coat swung to either side of it as he sits down, as a man does who does not want to sit on them. python drape.py <trousers|jacket> -> <name>.npz"""
import sys, time; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *; import numba as nb; from scipy.spatial import cKDTree; import body as bd
what = sys.argv[1]; b = np.load(WORK + 'body.npz'); c = np.load(WORK + 'cut.npz'); name = list(b['name']); A0 = b['A0']; SINK, REST, SUB = 80, 70, int(os.environ.get('SUB', 8))
f = c[what + '_t'].astype(np.int64); X0 = c[what].astype(float); w = c[what + '_w'].astype(float); F = b['F']; BT = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; BW = b['W'].astype(float); BV = b['V0']; n = len(X0); OFF = c['c0']; WAISTC = float(c['WAISTC'])
# more points on the body than it has corners
ed = np.unique(np.sort(np.r_[BT[:, :2], BT[:, 1:], BT[:, [0, 2]]], 1), axis=0); ed = ed[ed[:, 0] != ed[:, 1]]; PV = np.r_[BV, (BV[ed[:, 0]] + BV[ed[:, 1]]) / 2, BV[BT].mean(1)]; PW = np.r_[BW, (BW[ed[:, 0]] + BW[ed[:, 1]]) / 2, BW[BT].mean(1)]; Bn = normals(BV, BT[(BT[:, 1] != BT[:, 2])]); PN = unit(np.r_[Bn, Bn[ed[:, 0]] + Bn[ed[:, 1]], Bn[BT].sum(1)])
hand = PW[:, [name.index('lowerarm01.L'), name.index('lowerarm01.R')]].max(1) > .5
for s, W0 in zip('LR', b['wrist0']): e = A0[name.index('lowerarm01.' + s)]; u = unit(W0 - e); hand = hand & ~((PV - W0) @ u < 25) if s == 'L' else hand
keep = np.ones(len(PV), bool); lo = [name.index('lowerarm01.' + s) for s in 'LR']
for s, W0, k in zip('LR', b['wrist0'], lo): e = A0[k]; keep &= ~((PW[:, k] > .5) & ((PV - W0) @ unit(W0 - e) > 20))
if what == 'trousers': keep &= PV[:, 1] < 1150
else: keep &= PV[:, 1] > 500
PV, PW, PN = PV[keep], PW[keep], PN[keep]
# springs: every edge, and across every edge for its stiffness
E = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); opp = np.r_[f[:, 2], f[:, 0], f[:, 1]]; key = E[:, 0] * n + E[:, 1]; o_ = np.argsort(key, kind='stable'); key, E, opp = key[o_], E[o_], opp[o_]; same = np.where(key[1:] == key[:-1])[0]; Ed = E[np.r_[True, key[1:] != key[:-1]]]; Bd = np.stack([opp[same], opp[same + 1]], 1)
rng = np.random.default_rng(1); Ed = Ed[rng.permutation(len(Ed))]; Bd = Bd[rng.permutation(len(Bd))]; L0 = np.linalg.norm(X0[Ed[:, 0]] - X0[Ed[:, 1]], axis=1); B0 = np.linalg.norm(X0[Bd[:, 0]] - X0[Bd[:, 1]], axis=1)
@nb.njit(cache=True, fastmath=True)
def pull(x, im, E, L, stiff, press):
    for k in range(len(E)):
        i, j = E[k, 0], E[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9; s = (l - L[k]) / l / w * (stiff if l > L[k] else press); a = s * im[i]; b = s * im[j]
        x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
@nb.njit(cache=True, fastmath=True)
def apart(x, im, P, r):
    for k in range(len(P)):
        i, j = P[k, 0], P[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9
        if l < r: s = (l - r) / l / w * .5; a = s * im[i]; b = s * im[j]; x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
@nb.njit(cache=True, fastmath=True)
def round_(x, im, P, L, stiff):
    for k in range(len(P)):  # wool bends in wide curves: points a hand's thickness apart do not come closer than L
        i, j = P[k, 0], P[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9
        if l < L[k]: s = (l - L[k]) / l / w * stiff; a = s * im[i]; b = s * im[j]; x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
def turns(t): R, P = bd.pose(t); return R, P - np.einsum('bij,bj->bi', R, A0)
def carry(R, P, V, W): return np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R, V) + P)
def carryn(R, N, W): return unit(np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R, N)))
SEAT = float(b['frames'][-1][:, 1][b['frames'][-1][:, 2] > 800].min()) + 9; SEATZ = 918.; DEEP = 196.
half_ = lambda z: 214 - 24 * np.clip((z - SEATZ + DEEP) / (2 * DEEP), 0, 1)  # a seat that is narrower behind
def bench(x, up):
    """pushes out of the chair: on to its seat, or out at the nearest side; nothing hangs in under it"""
    dx = half_(x[:, 2]) + 3 - np.abs(x[:, 0]); dz = DEEP + 3 - np.abs(x[:, 2] - SEATZ); top = SEAT - up + 6 * np.clip(1 - (x[:, 0] / 200) ** 4, 0, 1) * np.clip(1 - ((x[:, 2] - SEATZ) / DEEP) ** 4, 0, 1) + 2.5 - 9 * np.exp(-np.maximum(np.minimum(dx, dz), 0) / 7); dy = top - x[:, 1]; m = np.where((dx > 0) & (dz > 0) & (dy > 0) & (dy < 330))[0]
    if len(m): a = np.stack([np.where(dy[m] < 70, dy[m], 1e3), dx[m], dz[m] * 1.3]); k = a.argmin(0); x[m[k == 0], 1] = top[m[k == 0]]; q = m[k == 1]; x[q, 0] += np.sign(x[q, 0]) * dx[q]; q = m[k == 2]; x[q, 2] += np.sign(x[q, 2] - SEATZ) * dz[q]
    return m
XN = normals(X0, f); far_ = cKDTree(X0).query_pairs(36 if what == 'jacket' else 34, output_type='ndarray'); fl = np.linalg.norm(X0[far_[:, 0]] - X0[far_[:, 1]], axis=1); ok_ = (fl > (28 if what == 'jacket' else 26)) & ((XN[far_[:, 0]] * XN[far_[:, 1]]).sum(1) > .75); far_, fl = far_[ok_].astype(np.int64), fl[ok_]; q_ = rng.permutation(len(far_))[:n * 5]; far_, fl = far_[q_], fl[q_] * .86
y0 = X0[:, 1]; im = np.ones(n); hold = np.zeros(n); side = np.sign(X0[:, 0])
if what == 'trousers': im[y0 > c['WAIST'] - 26] = 0; STIFF, PRESS, BEND, THICK = .98, .6, .3, 5.
else:
    cl0 = w[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1)
    for s, W0 in zip('LR', b['wrist0']): u = unit(W0 - A0[name.index('lowerarm01.' + s)]); im[((X0 - OFF - W0) @ u > -47) & (X0[:, 0] * (1 if s == 'R' else -1) > 250) & (y0 > 900) & (cl0 > .5)] = 0
    C7 = A0[name.index('neck01')]; im[(y0 > C7[1] - 82 + 24 * soft(-60, -10, X0[:, 2] - 972)) & (np.abs(X0[:, 0]) < 106)] = 0;  # canvas and collar hold it in shape round the neck
    STIFF, PRESS, BEND, THICK = .98, .7, .4, np.where(w[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1) > .5, 5., 11.)
    tr = np.load(WORK + 'trousers.npz'); TF = tr['frames']; TT = tr['f']; tn = np.array([normals(v, TT) for v in TF])
down_ = np.clip((WAISTC - 10 - y0) / (WAISTC - 575), 0, 1) * (what == 'jacket') * (np.abs(X0[:, 0]) < 430); phi_ = np.arctan2(np.abs(X0[:, 0]), -(X0[:, 2] - OFF[2])); tside = np.where(side == 0, 1, side)
def part_(x, t, now_hip):
    """what his hands do: below the seat of his trousers the tails are held apart, further and further, until the chair is between them"""
    w_ = soft(.12, .58, t) * (half_(x[:, 2]) + 9); need = w_ * soft(-45, -125, x[:, 1] - now_hip) * soft(WAISTC - 10, WAISTC - 60, y0) * soft(SEATZ + DEEP + 30, SEATZ + DEEP + 5, x[:, 2]) * soft(SEATZ - DEEP - 10, SEATZ - DEEP + 15, x[:, 2]) * (cl_arm < .5); gap = need - x[:, 0] * tside; m = gap > 0; x[m, 0] += tside[m] * np.minimum(gap[m], 5.)
cl_arm = w[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1); free = im > 0; Er, Lr = Ed[::-1].copy(), L0[::-1].copy(); x = X0.copy(); v = np.zeros_like(x); R, P = turns(0.); base = X0 - OFF; last = carry(R, P, base, w); print('off at the start', np.abs(last - X0).max().round(2)); x = last.copy(); G = 7000.; dt = 1 / 30 / SUB; T0 = time.time(); keepf = []; r = np.median(L0) * .8; pairs = np.zeros((0, 2), np.int64); down = np.array([0, -G * dt * dt, 0])
arms = PW[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1); cl_arm = w[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1)
# which part of him a point of cloth may touch: a sleeve only its arm, the trunk of the jacket not the arms
groups = [((side >= 0), PV[:, 0] > -30), ((side < 0), PV[:, 0] < 30)] if what == 'trousers' else [((cl_arm > .55) & (side > 0), (arms > .35) & (PV[:, 0] > 0)), ((cl_arm > .55) & (side < 0), (arms > .35) & (PV[:, 0] < 0)), (cl_arm <= .55, arms < .65)]; groups = [(np.where(a)[0], np.where(q)[0]) for a, q in groups]
total = (SINK + REST) * SUB
SL, TK = np.where(cl_arm > .55)[0], np.where(cl_arm < .45)[0]
def beside(x):
    """the sleeves lie on the outside of the trunk and do not go through it"""
    n_ = normals(x, f); dd, i = cKDTree(x[TK]).query(x[SL], k=3, workers=4, distance_upper_bound=45); m = np.isfinite(dd).all(1); a, q = SL[m], TK[i[m]]; nn = unit(n_[q].mean(1)); h = ((x[a] - x[q].mean(1)) * nn).sum(1); hit = (h < 5) & (h > -34) & (np.linalg.norm(X0[a] - X0[q[:, 0]], axis=1) > 55); a, q, nn, h = a[hit], q[hit], nn[hit], h[hit]
    if not len(a): return
    p = nn * np.minimum(5 - h, 6)[:, None]; x[a] += p * .5 * free[a][:, None]; d = np.zeros_like(x); c_ = np.zeros(len(x))
    for j in range(3): np.add.at(d, q[:, j], p); np.add.at(c_, q[:, j], 1)
    g = (c_ > 0) & free; x[g] -= .5 * d[g] / c_[g][:, None]
for k in range(1, total + 1):
    t = min(1., k / (SINK * SUB)); t = t * t * (3 - 2 * t) if t < 1 else 1.; moving = k <= SINK * SUB
    if moving:
        R, P = turns(t); now = carry(R, P, base, w); go = now - last; last = now
        if k % 2 == 0: BP = carry(R, P, PV, PW); BN = carryn(R, PN, PW); trees = [cKDTree(BP[q]) for _, q in groups]
    else: go = 0
    old = x.copy(); x = x + go; x[free] += v[free] * dt * .985 + down; x[~free] = now[~free]; start = x - v * dt - down if False else old + go
    pull(x, im, Bd, B0, BEND, BEND); round_(x, im, far_, fl, float(os.environ.get('ROUND', .52)) if what == 'jacket' else .4)
    for _ in range(7): pull(x, im, Ed, L0, STIFF, PRESS); pull(x, im, Er, Lr, STIFF, PRESS)
    if what == 'jacket':
        if k % 5 == 1: pairs = cKDTree(x).query_pairs(r * 1.25, output_type='ndarray'); pairs = pairs[np.linalg.norm(X0[pairs[:, 0]] - X0[pairs[:, 1]], axis=1) > r * 1.6].astype(np.int64)
        apart(x, im, pairs, r)
    if what == 'jacket' and k < (SINK + 6) * SUB: part_(x, t, P[0][1] + (R[0] @ A0[0])[1])
    if k % 2 == 0:
        for (a, q), tree in zip(groups, trees):
            if not len(a): continue
            dd, i = tree.query(x[a], k=3, workers=4); nn = unit(BN[q][i].mean(1)); h = ((x[a] - BP[q][i].mean(1)) * nn).sum(1); TH = THICK if what == 'trousers' else THICK[a]; hit = (h < TH) & free[a]; j = a[hit]; x[j] += nn[hit] * ((TH if what == 'trousers' else TH[hit]) - h[hit])[:, None]; s = x[j] - start[j]; s -= nn[hit] * (s * nn[hit]).sum(1, keepdims=True); x[j] -= s * .35
        if what == 'jacket' and k > SINK * SUB * .25: beside(x)
        if what == 'jacket':
            fi = min(len(TF) - 1.001, t * (tr['ts'].searchsorted(1.) if False else 1) * 0 + np.interp(k, tr['ks'], np.arange(len(TF)))); i0 = int(fi); tv = TF[i0] * (1 - fi + i0) + TF[min(i0 + 1, len(TF) - 1)] * (fi - i0); tN = tn[i0]; low = np.where((x[:, 1] < tv[:, 1].max() + 25) & (cl_arm < .5) & free)[0]
            if len(low): dd, i = cKDTree(tv).query(x[low], k=3, workers=4); nn = unit(tN[i].mean(1)); h = ((x[low] - tv[i].mean(1)) * nn).sum(1); hit = (h < 4) & (h > -45) & (dd[:, 0] < 60); j = low[hit]; x[j] += nn[hit] * (4 - h[hit])[:, None] * .8; lie = (t > .9) & (h > 4) & (h < 60) & (dd[:, 0] < 75) & (x[low, 2] < 900) & (np.abs(x[low, 0]) > 30); j = low[lie]; x[j] -= nn[lie] * np.minimum(.5, .06 * (h[lie] - 4))[:, None]  # wool lies on wool
    on = bench(x, 700 * (1 - soft(.62, .95, t)))
    if len(on): x[on, 0] -= .5 * (x[on, 0] - start[on, 0]); x[on, 2] -= .5 * (x[on, 2] - start[on, 2])
    v = (x - start) / dt; sp = np.linalg.norm(v, axis=1); v *= np.minimum(1, 900 / np.maximum(sp, 1e-9))[:, None]
    if not moving: v *= .994
    if k % 60 == 0 or k == total: keepf.append((k, x.copy()))
    if k % 320 == 0: print(k, round(time.time() - T0), 's', 'stretch', np.percentile(np.linalg.norm(x[Ed[:, 0]] - x[Ed[:, 1]], axis=1) / L0, [2, 50, 98]).round(2), 'speed', np.percentile(sp, 95).round(), flush=True)
np.savez_compressed(WORK + what + '.npz', v=x, f=f, frames=np.array([a for _, a in keepf]), ks=np.array([a for a, _ in keepf]), rest=X0, w=w, seat=SEAT)
