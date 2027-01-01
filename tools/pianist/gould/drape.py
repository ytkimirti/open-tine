"""Puts the clothes on him and lets him sit down. A cloth of points held at their distances: at every step it is taken along by the body, falls, is pulled back into its own lengths, and is kept outside of him, of the chair and of itself. The vest is hung over the trousers first, the shirt then has to find its place between him and the vest, and hangs out below it. python drape.py <trousers|vest|shirt> -> <name>.npz"""
import os, sys, time; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import numba as nb; from scipy.spatial import cKDTree; import body as bd
what = sys.argv[1]; b = np.load(WORK + 'body.npz'); c = np.load(WORK + f'cut-{what}.npz'); name = list(b['name']); A0 = b['A0']; SINK, REST, SUB = 80, 70, 8
f = c['f'].astype(np.int64); X0 = c['v'].astype(float); w = c['w'].astype(float); F = b['F']; BT = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; BW = b['W'].astype(float); BV = b['V0']; n = len(X0); OFF = c['c0'].astype(float)
# more points on the body than it has corners
ed = np.unique(np.sort(np.r_[BT[:, :2], BT[:, 1:], BT[:, [0, 2]]], 1), axis=0); ed = ed[ed[:, 0] != ed[:, 1]]; PV = np.r_[BV, (BV[ed[:, 0]] + BV[ed[:, 1]]) / 2, BV[BT].mean(1)]; PW = np.r_[BW, (BW[ed[:, 0]] + BW[ed[:, 1]]) / 2, BW[BT].mean(1)]; Bn = normals(BV, BT[(BT[:, 1] != BT[:, 2])]); PN = unit(np.r_[Bn, Bn[ed[:, 0]] + Bn[ed[:, 1]], Bn[BT].sum(1)])
hand = PW[:, [name.index('lowerarm01.L'), name.index('lowerarm01.R')]].max(1) > .5
for s, W0 in zip('LR', b['wrist0']): e = A0[name.index('lowerarm01.' + s)]; u = unit(W0 - e); hand = hand & ~((PV - W0) @ u < 25) if s == 'L' else hand
keep = np.ones(len(PV), bool); lo = [name.index('lowerarm01.' + s) for s in 'LR']
for s, W0, k in zip('LR', b['wrist0'], lo): e = A0[k]; keep &= ~((PW[:, k] > .5) & ((PV - W0) @ unit(W0 - e) > 20))
if what == 'trousers': keep &= (PV[:, 1] < 1150) & (PV[:, 1] > A0[name.index('foot.R')][1] + 30)  # his feet are in shoes that are not made here
else: keep &= PV[:, 1] > 500
PV, PW, PN = PV[keep], PW[keep], PN[keep]
if what == 'trousers':  # and they fall on his shoes and socks, which the page makes (shoes.ts)
    sh_ = json.load(open(WORK + 'shoes.json')); R1, P1 = bd.pose(1.)
    for s in 'LR':
        o = sh_[s]; p, q = np.array(o['p']).reshape(-1, 3), np.array(o['n']).reshape(-1, 3); i = np.array(o['i']).reshape(-1, 4); leg = (np.array(o['w']).reshape(-1, 4) * (i == 2)).sum(1) > .5; a = sh_['splay'][s] * (1 if s == 'L' else -1); r = rot([0, 1, 0], np.degrees(a)); kf, kl = name.index('foot.' + s), name.index('lowerleg01.' + s); up_ = p[:, 1] > -92
        for m_, k_ in ((~leg & up_, kf), (leg & up_, kl)): x_, y_ = (p[m_] @ r.T, q[m_] @ r.T) if k_ == kf else (p[m_], q[m_]); PV = np.r_[PV, (x_ + P1[kf] - P1[k_]) @ R1[k_] + A0[k_]]; PN = np.r_[PN, unit(y_ @ R1[k_])]; e_ = np.zeros((m_.sum(), len(name))); e_[:, k_] = 1; PW = np.r_[PW, e_]
# springs: every edge, and across every edge for its stiffness
E = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); opp = np.r_[f[:, 2], f[:, 0], f[:, 1]]; key = E[:, 0] * n + E[:, 1]; o_ = np.argsort(key, kind='stable'); key, E, opp = key[o_], E[o_], opp[o_]; same = np.where(key[1:] == key[:-1])[0]; Ed = E[np.r_[True, key[1:] != key[:-1]]]; Bd = np.stack([opp[same], opp[same + 1]], 1)
rng = np.random.default_rng(1); Ed = Ed[rng.permutation(len(Ed))]; Bd = Bd[rng.permutation(len(Bd))]; L0 = np.linalg.norm(X0[Ed[:, 0]] - X0[Ed[:, 1]], axis=1); B0 = np.linalg.norm(X0[Bd[:, 0]] - X0[Bd[:, 1]], axis=1); ARMS = [i for i, b_ in enumerate(name) if 'arm' in b_]; cl_arm = w[:, ARMS].sum(1)
LOW = w[:, [i for i, b_ in enumerate(name) if 'lowerarm' in b_]].sum(1)
def longer(E, L):
    m = X0[E].mean(1); d = np.abs(unit(X0[E[:, 0]] - X0[E[:, 1]])); k = np.ones(len(E))
    if what == 'shirt': k *= 1 + .08 * soft(.5, .9, cl_arm[E].mean(1)) + LOW[E].mean(1) * .05; k *= 1 + .16 * soft(30, -50, m[:, 1] - float(c['VHEM'])) * (1 - d[:, 1] ** 2)  # the forearm of a sleeve is longer than the arm, and the tail is wider than he is: it has been sat on
    if what == 'vest': k *= 1 - .10 * soft(66, 44, m[:, 1] - float(c['VHEM'])) * (1 - d[:, 1] ** 2)
    return L * k
L0, B0 = longer(Ed, L0), longer(Bd, B0)
if what == 'shirt':  # cotton that has been worn all day: here a little wider and there a little tighter than it was cut
    import scipy.sparse as sps; A_ = sps.coo_matrix((np.ones(2 * len(Ed)), (np.r_[Ed[:, 0], Ed[:, 1]], np.r_[Ed[:, 1], Ed[:, 0]])), (n, n)).tocsr(); A_ = sps.diags(1 / np.maximum(1, np.asarray(A_.sum(1)).ravel())) @ A_; q_ = rng.normal(size=n)
    for _ in range(5): q_ = .4 * q_ + .6 * (A_ @ q_)
    q_ = np.clip(q_ / q_.std(), -2, 2); L0 = L0 * (1 + .05 * (1 + q_[Ed].mean(1)))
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
SEAT = float(b['frames'][-1][:, 1][b['frames'][-1][:, 2] > 900].min()) + 10; SEATZ, WIDE, DEEP = 933., 216., 196.
def bench(x, up):
    """pushes out of the cushion of his chair, its top or the nearest side, and keeps in front of the back of it"""
    dx = WIDE - np.abs(x[:, 0]); dz = DEEP - np.abs(x[:, 2] - SEATZ); top = SEAT - up + 5 * np.clip(1 - (x[:, 0] / WIDE) ** 4, 0, 1) * np.clip(1 - ((x[:, 2] - SEATZ) / DEEP) ** 4, 0, 1) + 2.5; dy = top - x[:, 1]; m = np.where((dx > 0) & (dz > 0) & (dy > 0) & (dy < 110))[0]
    if len(m): a = np.stack([dy[m], dx[m], dz[m]]); k = a.argmin(0); x[m[k == 0], 1] = top[m[k == 0]]; q = m[k == 1]; x[q, 0] += np.sign(x[q, 0]) * dx[q]; q = m[k == 2]; x[q, 2] += np.sign(x[q, 2] - SEATZ) * dz[q]
    if up < 1: back = dict(trousers=1105, shirt=1112, vest=1118)[what] + .115 * (x[:, 1] - SEAT) + 45 * soft(SEAT + 165, SEAT + 95, x[:, 1]); q = (np.abs(x[:, 0]) < 205) & (x[:, 2] > back) & (x[:, 2] < back + 60); x[q, 2] = back[q]
    return m
XN = normals(X0, f); far_ = cKDTree(X0).query_pairs(34 if what == 'vest' else 30, output_type='ndarray'); fl = np.linalg.norm(X0[far_[:, 0]] - X0[far_[:, 1]], axis=1); ok_ = (fl > (27 if what == 'vest' else 24)) & ((XN[far_[:, 0]] * XN[far_[:, 1]]).sum(1) > .75); far_, fl = far_[ok_].astype(np.int64), fl[ok_]; q_ = rng.permutation(len(far_))[:n * 5]; far_, fl = far_[q_], fl[q_] * .86
y0 = X0[:, 1]; im = np.ones(n); hold = np.zeros(n); side = np.sign(X0[:, 0])
FR = np.load(WORK + 'trousers.npz') if what != 'trousers' else None
if what == 'trousers': im[y0 > c['WAIST'] - 26] = 0; STIFF, PRESS, BEND, THICK = .98, .6, .3, 5.
else:
    neck_ = np.where((y0 > A0[name.index('neck01')][1] - 120) & (np.abs(X0[:, 0]) < 125))[0]; rim = np.unique(np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), axis=0, return_counts=True); rim = np.unique(rim[0][rim[1] == 1]); rim_n = rim[np.isin(rim, neck_)]; near_ = cKDTree(X0[rim_n]).query(X0)[0]
    TF, TT = FR['frames'], FR['f']; tn = np.array([normals(v, TT) for v in TF])
    if what == 'vest': im[(near_ < 26) & (X0[:, 2] - OFF[2] > -75)] = 0; STIFF, PRESS, BEND, THICK, OVER = .96, .6, .42, 11., 9.  # room for a shirt below it
    else:
        im[(near_ < 24) & (X0[:, 2] - OFF[2] > -75)] = 0; STIFF, PRESS, BEND, THICK, OVER = .98, .7, .06, 4., 4.
        for s, W0 in zip('LR', b['wrist0']): u = unit(W0 - A0[name.index('lowerarm01.' + s)]); im[((X0 - OFF - W0) @ u > -58) & (X0[:, 0] * (1 if s == 'R' else -1) > 250)] = 0
        ve = np.load(WORK + 'vest.npz'); VF, VT = ve['frames'], ve['f']; vn = np.array([normals(v, VT) for v in VF]); e_ = np.sort(np.r_[VT[:, [0, 1]], VT[:, [1, 2]], VT[:, [2, 0]]], 1); e_, k_ = np.unique(e_, axis=0, return_counts=True); vedge = np.zeros(len(ve['rest']), bool); vedge[np.unique(e_[k_ == 1])] = True; dd, i = cKDTree(ve['rest']).query(X0); below = (dd < 21) & ~vedge[i] & (cl_arm < .6)  # what of the shirt the vest covers
free = im > 0; Er, Lr = Ed[::-1].copy(), L0[::-1].copy(); x = X0.copy(); v = np.zeros_like(x); R, P = turns(0.); base = X0 - OFF; last = carry(R, P, base, w); print('off at the start', np.abs(last - X0).max().round(2)); x = last.copy(); G = 7000.; dt = 1 / 30 / SUB; T0 = time.time(); keepf = [(0, x.copy())]; r = np.median(L0) * .8; pairs = np.zeros((0, 2), np.int64); down = np.array([0, -G * dt * dt, 0])
arms = PW[:, ARMS].sum(1)
# which part of him a point of cloth may touch: a sleeve only its arm, the trunk of the shirt not the arms
groups = [((side >= 0), PV[:, 0] > -30), ((side < 0), PV[:, 0] < 30)] if what == 'trousers' else [(cl_arm < 9, arms < .65)] if what == 'vest' else [((cl_arm > .55) & (side > 0), (arms > .35) & (PV[:, 0] > 0)), ((cl_arm > .55) & (side < 0), (arms > .35) & (PV[:, 0] < 0)), (cl_arm <= .55, arms < .65)]; groups = [(np.where(a)[0], np.where(q)[0]) for a, q in groups]
total = (SINK + REST) * SUB
def frame(A, k):
    """another garment as it lay at that moment"""
    fi = min(len(A) - 1.001, np.interp(k, FR['ks'], np.arange(len(A)))); i0 = int(fi); return A[i0] * (1 - fi + i0) + A[i0 + 1] * (fi - i0), i0
def off(V, N, x, reach):
    """how far above a cloth points lie, which way is up there, and whether they are close to it at all"""
    dd, i = cKDTree(V).query(x, k=3, workers=4); n = unit(N[i].mean(1)); return ((x - V[i].mean(1)) * n).sum(1), n, dd[:, 0] < reach
for k in range(1, total + 1):
    t = min(1., k / (SINK * SUB)); t = t * t * (3 - 2 * t) if t < 1 else 1.; moving = k <= SINK * SUB
    if moving:
        R, P = turns(t); now = carry(R, P, base, w); go = now - last; last = now
        if k % 2 == 0: BP = carry(R, P, PV, PW); BN = carryn(R, PN, PW); trees = [cKDTree(BP[q]) for _, q in groups]
    else: go = 0
    old = x.copy(); x = x + go; x[free] += v[free] * dt * .985 + down; x[~free] = now[~free]; start = x - v * dt - down if False else old + go
    pull(x, im, Bd, B0, BEND, BEND); round_(x, im, far_, fl, .05 if what == 'shirt' else .42)
    for _ in range(12 if what == 'trousers' else 7): pull(x, im, Ed, L0, STIFF, PRESS); pull(x, im, Er, Lr, STIFF, PRESS)
    if what != 'trousers':
        if k % 5 == 1: pairs = cKDTree(x).query_pairs(r * 1.25, output_type='ndarray'); pairs = pairs[np.linalg.norm(X0[pairs[:, 0]] - X0[pairs[:, 1]], axis=1) > r * 1.6].astype(np.int64)
        apart(x, im, pairs, r)
    if k % 2 == 0:
        for (a, q), tree in zip(groups, trees):
            if not len(a): continue
            dd, i = tree.query(x[a], k=3, workers=4); nn = unit(BN[q][i].mean(1)); h = ((x[a] - BP[q][i].mean(1)) * nn).sum(1); hit = (h < THICK) & free[a]; j = a[hit]; x[j] += nn[hit] * (THICK - h[hit])[:, None]; s = x[j] - start[j]; s -= nn[hit] * (s * nn[hit]).sum(1, keepdims=True); x[j] -= s * .35
        if what != 'trousers':
            tv, i0 = frame(TF, k); low = np.where((x[:, 1] < tv[:, 1].max() + 25) & (cl_arm < .5) & free)[0]
            if len(low): h, nn, near = off(tv, tn[i0], x[low], 60); hit = (h < OVER) & (h > -45) & near; j = low[hit]; x[j] += nn[hit] * (OVER - h[hit])[:, None] * .8; s = x[j] - start[j]; s -= nn[hit] * (s * nn[hit]).sum(1, keepdims=True); x[j] -= s * .25
        if what == 'shirt':
            tv, i0 = frame(VF, k); j = np.where(below & free)[0]; h, nn, near = off(tv, vn[i0], x[j], 90); hit = (h > -3.5) & near; x[j[hit]] -= nn[hit] * (h[hit] + 3.5)[:, None] * .8
            j = np.where(~below & free & (cl_arm < .35) & (X0[:, 1] > float(c['VHEM']) + 60))[0]; dd, i = cKDTree(tv).query(x[j], workers=4); nn = vn[i0][i]; h = ((x[j] - tv[i]) * nn).sum(1); hit = (h > -3.5) & (dd < 60) & ~vedge[i]; x[j[hit]] -= nn[hit] * np.minimum(h[hit] + 3.5, 9)[:, None] * .7  # a shoulder that comes forward stays under the edge of the armhole
            j = np.where(~below & free & (cl_arm > .35))[0]; h, nn, near = off(tv, vn[i0], x[j], 40); hit = (h < 5) & (h > -34) & near; x[j[hit]] += nn[hit] * np.minimum(5 - h[hit], 7)[:, None] * .7  # sleeves and what stands out of the armhole lie on the vest
    on = bench(x, 700 * (1 - soft(.62, .95, t)))
    if len(on): x[on, 0] -= .5 * (x[on, 0] - start[on, 0]); x[on, 2] -= .5 * (x[on, 2] - start[on, 2])
    v = (x - start) / dt; sp = np.linalg.norm(v, axis=1); v *= np.minimum(1, 900 / np.maximum(sp, 1e-9))[:, None]
    if not moving: v *= .994
    if k % 60 == 0 or k == total: keepf.append((k, x.copy()))
    if k % 320 == 0: print(k, round(time.time() - T0), 's', 'stretch', np.percentile(np.linalg.norm(x[Ed[:, 0]] - x[Ed[:, 1]], axis=1) / L0, [2, 50, 98]).round(2), 'speed', np.percentile(sp, 95).round(), flush=True)
np.savez_compressed(WORK + what + '.npz', v=x, f=f, frames=np.array([a for _, a in keepf]), ks=np.array([a for a, _ in keepf]), rest=X0, w=w, seat=SEAT)
