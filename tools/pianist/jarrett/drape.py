"""Puts shirt or jeans on him and takes him through his poses. A cloth of points held at their distances: at every step it is taken along by the body, falls, is pulled back into its own lengths, and is kept outside of him, of the bench and of itself. First he sits down; from there he goes into every other pose by himself, two at a time. python drape.py <jeans|shirt> -> <name>.npz: its shape in every pose"""
import sys, time; from common import *; import numba as nb; from scipy.spatial import cKDTree; import body as bd
what = sys.argv[1]; b = np.load(WORK + 'body.npz'); c = np.load(WORK + 'cut.npz'); name = list(b['name']); A0 = b['A0']; SUB = 8; OFF = np.array([0, 0, 972.]); KNIT = what == 'shirt'
f = c[what + '_t'].astype(np.int64); X0 = c[what].astype(float); w = c[what + '_w'].astype(float); F = b['F']; BT = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; BW = b['W'].astype(float); BV = b['V0']; n = len(X0); ROOT = name.index('root')
ed = np.unique(np.sort(np.r_[BT[:, :2], BT[:, 1:], BT[:, [0, 2]]], 1), axis=0); ed = ed[ed[:, 0] != ed[:, 1]]; PV = np.r_[BV, (BV[ed[:, 0]] + BV[ed[:, 1]]) / 2, BV[BT].mean(1)]; PW = np.r_[BW, (BW[ed[:, 0]] + BW[ed[:, 1]]) / 2, BW[BT].mean(1)]; Bn = normals(BV, BT[(BT[:, 1] != BT[:, 2])]); PN = unit(np.r_[Bn, Bn[ed[:, 0]] + Bn[ed[:, 1]], Bn[BT].sum(1)])
keep = np.ones(len(PV), bool)
for s, W_0 in zip('LR', b['wrist0']): k = name.index('lowerarm01.' + s); keep &= ~((PW[:, k] > .5) & ((PV - W_0) @ unit(W_0 - A0[k]) > 15))
keep &= (PV[:, 1] > 850) & (PV[:, 1] < 1560) if KNIT else PV[:, 1] < 1120; PV, PW, PN = PV[keep], PW[keep], PN[keep]
if KNIT:  # and the forearms of the scanned hands, which are thicker than his
    for s, t_ in zip('LR', b['scan']): m_ = t_.mean(1, keepdims=True); PV = np.r_[PV, t_.reshape(-1, 3)]; PN = np.r_[PN, unit(t_ - m_).reshape(-1, 3)]; PW = np.r_[PW, np.eye(len(name))[np.full(t_.shape[0] * t_.shape[1], name.index('lowerarm01.' + s))]]
# what holds it: belt, cuffs, collar
y0 = X0[:, 1]; im = np.ones(n); side = np.sign(X0[:, 0]); BELT = float(c['BELT'])
if KNIT:
    im[(y0 < BELT - 2) & (np.abs(X0[:, 0]) < 215)] = 0; wristy = np.zeros(n, bool)
    for s, W_0 in zip('LR', b['wrist0']): wristy |= ((X0 - OFF - W_0) @ unit(W_0 - A0[name.index('lowerarm01.' + s)]) > -34) & (X0[:, 0] * (1 if s == 'R' else -1) > 250)
    im[wristy] = 0; im[((X0 - OFF - c['NB']) @ c['NU'] > -26) & (np.abs(X0[:, 0]) < 110)] = 0; g = soft(BELT + 70, BELT - 4, y0) * (np.abs(X0[:, 0]) < 215)
    STIFF, PRESS, BEND, THICK, WIDE = .97, .5, .10, 4., .12
else: im[y0 > BELT - 46] = 0; g = soft(BELT - 105, BELT - 46, y0); STIFF, PRESS, BEND, THICK, WIDE = .98, .7, .38, 5., .5
w = w * (1 - g[:, None]) + np.eye(len(name))[ROOT] * g[:, None]; free = im > 0
# springs: every edge, and across every edge for its stiffness. The knit is cut a little too long, so that it gathers over the belt and in the bend of the arm
E = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); opp = np.r_[f[:, 2], f[:, 0], f[:, 1]]; key = E[:, 0] * n + E[:, 1]; o_ = np.argsort(key, kind='stable'); key, E, opp = key[o_], E[o_], opp[o_]; same = np.where(key[1:] == key[:-1])[0]; Ed = E[np.r_[True, key[1:] != key[:-1]]]; Bd = np.stack([opp[same], opp[same + 1]], 1)
rng = np.random.default_rng(1); Ed = Ed[rng.permutation(len(Ed))]; Bd = Bd[rng.permutation(len(Bd))]; slack = lambda P: np.ones(len(P))
if KNIT:
    uv = c['shirt_uv']; slv = c['sleeve']
    def slack(P): d = np.abs(uv[P[:, 0], 1] - uv[P[:, 1], 1]) / np.maximum(np.linalg.norm(X0[P[:, 0]] - X0[P[:, 1]], axis=1), 1e-6); d = np.clip(d, 0, 1) ** 2; y = uv[P, 1].mean(1); arm_ = slv[P[:, 0]] != 0; return 1 + d * np.where(arm_, .03 + .05 * np.exp(-((y - 262) / 95) ** 2), .05 * soft(BELT + 330, BELT + 120, y))
else:
    # room to sit: the back is cut longer over the seat and behind the thigh and the knee
    def slack(P): m = X0[P].mean(1); d = np.abs(X0[P[:, 0], 1] - X0[P[:, 1], 1]) / np.maximum(np.linalg.norm(X0[P[:, 0]] - X0[P[:, 1]], axis=1), 1e-6); back = soft(-15, 60, m[:, 2] - OFF[2] - float(np.median(X0[:, 2]) - OFF[2])); return 1 + back * soft(430, 560, m[:, 1]) * soft(BELT, BELT - 90, m[:, 1]) * (.17 * np.clip(d, 0, 1) ** 2 + .05)
L0 = np.linalg.norm(X0[Ed[:, 0]] - X0[Ed[:, 1]], axis=1) * slack(Ed); B0 = np.linalg.norm(X0[Bd[:, 0]] - X0[Bd[:, 1]], axis=1) * (.5 + .5 * slack(Bd))
XN = normals(X0, f); far_ = cKDTree(X0).query_pairs(27, output_type='ndarray'); fl = np.linalg.norm(X0[far_[:, 0]] - X0[far_[:, 1]], axis=1); ok_ = (fl > 21) & ((XN[far_[:, 0]] * XN[far_[:, 1]]).sum(1) > .75); far_, fl = far_[ok_].astype(np.int64), fl[ok_]; q_ = rng.permutation(len(far_))[:n * 4]; far_, fl = far_[q_], fl[q_] * .84
@nb.njit(cache=True, fastmath=True)
def pull(x, im, E, L, stiff, press):
    for k in range(len(E)):
        i, j = E[k, 0], E[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9; s = (l - L[k]) / l / w * (stiff if l > L[k] else press); a = s * im[i]; b = s * im[j]
        x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
@nb.njit(cache=True, fastmath=True)
def apart(x, im, P, L, stiff):
    """points that do not come closer than L"""
    for k in range(len(P)):
        i, j = P[k, 0], P[k, 1]; w = im[i] + im[j]
        if w == 0: continue
        d0 = x[i, 0] - x[j, 0]; d1 = x[i, 1] - x[j, 1]; d2 = x[i, 2] - x[j, 2]; l = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-9
        if l < L[k]: s = (l - L[k]) / l / w * stiff; a = s * im[i]; b = s * im[j]; x[i, 0] -= a * d0; x[i, 1] -= a * d1; x[i, 2] -= a * d2; x[j, 0] += b * d0; x[j, 1] += b * d1; x[j, 2] += b * d2
def carryn(R, N, W): return unit(np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R, N)))
SX = bd.carry(bd.turns('sit'), BV, BW); under = (np.abs(SX[:, 0]) < 190) & (SX[:, 2] > 960) & (SX[:, 2] < 1140); SEAT = float(np.percentile(SX[under, 1], .5)) + 13; SEATZ, DEEP = 985., 186.
def bench(x, up):
    """pushes out of the cushion: its top, or the nearest side"""
    dx = 330 - np.abs(x[:, 0]); dz = DEEP - np.abs(x[:, 2] - SEATZ); top = SEAT - up + 5 * np.clip(1 - (x[:, 0] / 330) ** 4, 0, 1) * np.clip(1 - ((x[:, 2] - SEATZ) / DEEP) ** 4, 0, 1) + 2.5; dy = top - x[:, 1]; m = np.where((dx > 0) & (dz > 0) & (dy > 0) & (dy < 110))[0]
    if len(m): a = np.stack([dy[m], dx[m], dz[m]]); k = a.argmin(0); x[m[k == 0], 1] = top[m[k == 0]]; q = m[k == 1]; x[q, 0] += np.sign(x[q, 0]) * dx[q]; q = m[k == 2]; x[q, 2] += np.sign(x[q, 2] - SEATZ) * dz[q]
    return m
arms = PW[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1); cl_arm = w[:, [i for i, b_ in enumerate(name) if 'arm' in b_]].sum(1)
# which part of him a point of cloth may touch: a sleeve only its arm, the trunk not the arms, a leg only itself
groups = [((cl_arm > .5) & (side > 0), (arms > .3) & (PV[:, 0] > 0)), ((cl_arm > .5) & (side < 0), (arms > .3) & (PV[:, 0] < 0)), (cl_arm <= .5, arms < .7)] if KNIT else [((side >= 0), PV[:, 0] > -30), ((side < 0), PV[:, 0] < 30)]; groups = [(np.where(a)[0], np.where(q)[0]) for a, q in groups]
if not KNIT: _, sn_, nl_ = bd.shoes(bd.turns('sit')); m_ = len(PV); groups = [(groups[0][0], np.r_[groups[0][1], np.arange(m_ + nl_, m_ + len(sn_))]), (groups[1][0], np.r_[groups[1][1], np.arange(m_, m_ + nl_)])]  # and his shoes
SL, TK = np.where(cl_arm > .55)[0], np.where(cl_arm < .45)[0]
from scipy.spatial import ConvexHull
q_ = X0[np.abs(y0 - (BELT - 4 if KNIT else BELT - 44)) < 9][:, [0, 2]]; q_ = q_[np.abs(q_[:, 0]) < 215]; q_ = q_[ConvexHull(q_).vertices]; mid_ = q_.mean(0); aq = np.arctan2(*(q_ - mid_).T); o_ = np.argsort(aq); aq, rq = np.r_[aq[o_] - 2 * np.pi, aq[o_], aq[o_] + 2 * np.pi], np.tile(np.hypot(*(q_ - mid_).T)[o_], 3)
def strap(x, RT):
    """the belt: the shirt lies on its upper edge and does not hang over it, the jeans begin at its lower one"""
    R, t = RT[0][ROOT], RT[1][ROOT]; l = (x - t) @ R + OFF; d = l[:, [0, 2]] - mid_; out = np.hypot(d[:, 0], d[:, 1]) - np.interp(np.arctan2(d[:, 0], d[:, 1]), aq, rq)
    if KNIT: h = BELT + 2 - l[:, 1]; m = free & (h > 0) & (h < 60) & (out < 26) & (cl_arm < .5)
    else: h = BELT - 46 - l[:, 1]; m = free & (h < 0) & (h > -70) & (out < 13)
    x[m] += np.outer(h[m] * .7, R[:, 1])
def beside(x):
    """the sleeves lie on the outside of the trunk and do not go through it"""
    n_ = normals(x, f); dd, i = cKDTree(x[TK]).query(x[SL], k=3, distance_upper_bound=40); m = np.isfinite(dd).all(1); a, q = SL[m], TK[i[m]]
    if not len(a): return
    nn = unit(n_[q].mean(1)); h = ((x[a] - x[q].mean(1)) * nn).sum(1); hit = (h < 4) & (h > -30) & (np.linalg.norm(X0[a] - X0[q[:, 0]], axis=1) > 55); a, q, nn, h = a[hit], q[hit], nn[hit], h[hit]
    if len(a): x[a] += nn * np.minimum(4 - h, 5)[:, None] * .6 * free[a][:, None]
def go(x, a, b_, move, rest, first=False, log=''):
    """from one pose to another: `move` steps of a 30th of a second on the way, `rest` to hang. first: a is standing with the arms out"""
    dt = 1 / 30 / SUB; down = np.array([0, -7000. * dt * dt, 0]); x = x.copy(); v = np.zeros_like(x); base = X0 - OFF; r = np.median(L0) * .78; pairs = np.zeros((0, 2), np.int64); T0 = time.time(); at = lambda t: bd.turns(b_, t) if first else bd.turns(bd.between_poses(a, b_, t)); last = bd.carry(at(0.), base, w); Er, Lr = Ed[::-1].copy(), L0[::-1].copy(); now = last; seat = a in ('sit', 'dive', 'back') and b_ in ('sit', 'dive', 'back') or first
    for k in range(1, (move + rest) * SUB + 1):
        t = min(1., k / (move * SUB)); t = t * t * (3 - 2 * t); moving = k <= move * SUB
        if moving:
            RT = at(t); now = bd.carry(RT, base, w); step = now - last; last = now
            if k % 2 == 0 or k == 1:
                BP = bd.carry(RT, PV, PW); BN = carryn(RT[0], PN, PW)
                if not KNIT: sp_, sn_, _ = bd.shoes(RT); BP, BN = np.r_[BP, sp_], np.r_[BN, sn_]
                trees = [cKDTree(BP[q]) for _, q in groups]
        else: step = 0
        old = x + step; x = old.copy(); x[free] += v[free] * dt * .985 + down; x[~free] = now[~free]; pull(x, im, Bd, B0, BEND, BEND); apart(x, im, far_, fl, WIDE)
        for _ in range(8 if KNIT else 9): pull(x, im, Ed, L0, STIFF, PRESS); pull(x, im, Er, Lr, STIFF, PRESS)
        if k % 5 == 1: pairs = cKDTree(x).query_pairs(r * 1.3, output_type='ndarray'); pairs = pairs[np.linalg.norm(X0[pairs[:, 0]] - X0[pairs[:, 1]], axis=1) > r * 1.7].astype(np.int64); pl = np.full(len(pairs), r)
        apart(x, im, pairs, pl, .5)
        if k % 2 == 0:
            for (a_, q), tree in zip(groups, trees):
                dd, i = tree.query(x[a_], k=3); nn = unit(BN[q][i].mean(1)); h = ((x[a_] - BP[q][i].mean(1)) * nn).sum(1); hit = (h < THICK) & (h > -45) & free[a_]; hit &= ~(seat & (BP[q][i[:, 0], 1] < SEAT + 6) & (BP[q][i[:, 0], 1] > SEAT - 60) & (np.abs(BP[q][i[:, 0], 2] - SEATZ) < DEEP + 8)); j = a_[hit]; x[j] += nn[hit] * (THICK - h[hit])[:, None]; s = x[j] - old[j]; s -= nn[hit] * (s * nn[hit]).sum(1, keepdims=True); x[j] -= s * (.30 if KNIT else .35)
            strap(x, RT)
            if KNIT: beside(x)
        if not KNIT: lo = x[:, 1] < bd.GROUND; x[lo, 1] = bd.GROUND; x[lo] -= .6 * (x[lo] - old[lo]) * [1, 0, 1]  # the floor
        if seat:
            on = bench(x, 700 * (1 - soft(.62, .95, t)) if first else 0.)
            if len(on): x[on] -= .5 * (x[on] - old[on]) * [1, 0, 1]
        v = (x - old) / dt; sp = np.linalg.norm(v, axis=1); v *= np.minimum(1, 900 / np.maximum(sp, 1e-9))[:, None]
        if not moving: v *= .992
    print(what, log or b_, round(time.time() - T0), 's stretch', np.percentile(np.linalg.norm(x[Ed[:, 0]] - x[Ed[:, 1]], axis=1) / L0, [2, 50, 98]).round(2), 'speed', np.percentile(sp, 95).round(), flush=True); return x
def other(q): return q, go(SIT, 'sit', q, 34, 44)
if __name__ == '__main__':
    import multiprocessing as mp; quick = os.environ.get('QUICK'); start = bd.carry(bd.turns('sit', 0.), X0 - OFF, w); print('off at the start', np.abs(start - X0).max().round(2)); ONLY = os.environ.get('ONLY'); out = dict(np.load(WORK + what + '.npz')) if ONLY else {}; SIT = out['sit'] if ONLY else go(X0, 'sit', 'sit', 60, 30 if quick else 60, True, 'sits down'); out = {**{k: out[k] for k in out if k in bd.POSES}, 'sit': SIT}  # ONLY=dive,back: these again, from the seat he has
    if not quick:
        with mp.get_context('fork').Pool(2) as p: out.update(p.map(other, ONLY.split(',') if ONLY else ['dive', 'back'] if KNIT else ['rise', 'stand']))
    np.savez_compressed(WORK + what + '.npz', f=f, rest=X0, w=w, seat=SEAT, **out)
