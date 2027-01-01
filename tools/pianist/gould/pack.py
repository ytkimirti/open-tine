"""Works out how much light reaches every point and packs the figure for the page. -> static/pianist/gould/"""
import os, sys; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import json, cv2, pickle, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/gould') + '/'; b, p, c = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes')]; name = list(b['name']); n = len(name); HB = name.index('head'); one = lambda k: np.eye(n)[np.full(k, HB)]
R1, P1 = bd.pose(1.); J = P1.copy(); T1 = P1 - np.einsum('bij,bj->bi', R1, b['A0']); RH = R1[HB]; fwd, upw = RH @ [0, 0, -1.], RH @ [0, 1., 0]; SEAT = float(np.load(WORK + 'trousers.npz')['seat']); ND = int(os.environ.get('RAYS', 220))
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, code='mm', extra=None): parts[k] = dict(v=np.asarray(V, float), t=np.asarray(T), w=np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(np.asarray(V, float), np.asarray(T)) if N is None else np.asarray(N, float), code=code, extra=extra or {})
# ---- skin: a point for every pair of place and paint. His neck ends in the collar; below the throat, where the shirt stands open, his chest goes on
NB, NU, NF = bd.neck_frame(); p = {k: p[k] for k in p}; H = p['head'].astype(float)
# ---- his eyeballs, of the size they have in a man of his, and the lids kept outside them wherever they are on their way down: one straight line for each point, so it has to start and end a little proud
LIDS = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; LIDS = [[LIDS[a] for a in q] for q in ((362, 398, 384, 385, 386, 387, 388, 466, 263), (133, 173, 157, 158, 159, 160, 161, 246, 33), (362, 382, 381, 380, 374, 373, 390, 249, 263), (133, 155, 154, 153, 145, 144, 163, 7, 33))]
LIDS = [cKDTree(p['mean']).query(pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'][q])[1] for q in LIDS]; LD = p['lid'].astype(float); BALL = []; RB = 11.6
for e in p['eyec']:
    k_ = [q for q in LIDS if (H[q].mean(0) - e)[0] ** 2 < 300]; rim_ = np.concatenate([H[q[1:-1]] + .12 * LD[q[1:-1]] for q in k_]); t_ = next(t for t in np.arange(6, -12, -.1) if np.percentile(np.linalg.norm(rim_ - e - fwd * t, axis=1), 12) >= RB + .35); ctr = e + fwd * t_; BALL.append(ctr)
    for it in range(60):
        most = 0
        for u_ in (.12, .25, .4, .55, .7, .85, 1.):
            g = H + u_ * LD - ctr; d_ = np.linalg.norm(g, axis=1); m_ = (d_ < RB + .4) & (g @ fwd > .15 * d_) & (d_ > 2); f_ = (RB + .4 - d_[m_])[:, None] * g[m_] / d_[m_][:, None]; most = max(most, float((RB + .4 - d_[m_]).max()) if m_.any() else 0); H[m_] += f_ / (1 + 3 * u_ * u_); LD[m_] += 3 * u_ * f_ / (1 + 3 * u_ * u_)
    print('ball', ctr.round(1), 'set back', round(float(-t_), 1), 'left inside', round(most, 2))
p['head'], p['lid'] = H, LD; q = H - NB; th = np.abs(np.arctan2(q[:, 0], q @ NF)); hh = q @ NU; hid = (hh + 200 * (th < .9))[p['headt']].max(1) < 4; ht, htu = p['headt'][~hid], p['headtu'][~hid]
key = ht.astype('i8').ravel() * len(p['headuv']) + htu.ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(H, p['headt']); V, T, W, uv, N, lid, jaw = H[vi], inv.reshape(-1, 3), p['headw'][vi].astype(float), UV[ti], HN[vi], p['lid'][vi] * 1., p['jaw'][vi] * 1. if 'jaw' in p else np.zeros((len(vi), 3))
def lies_under(P, D, tri):
    """whether a cloth lies over these points: a line along their normals meets one of its triangles"""
    tri = tri[np.linalg.norm(tri.mean(1) - P.mean(0), axis=1) < 260]; a, e1, e2 = tri[:, 0], tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; hit = np.zeros(len(P), bool)
    for i in range(len(P)):
        h = np.cross(D[i], e2); det = (e1 * h).sum(1); det = np.where(np.abs(det) < 1e-9, 1e-9, det); r = P[i] - a; u = (r * h).sum(1) / det; q = np.cross(r, e1); v_ = q @ D[i] / det; far = (e2 * q).sum(1) / det; hit[i] = ((u >= 0) & (v_ >= 0) & (u + v_ <= 1) & (far > -14) & (far < 32)).any()
    return hit
BF = b['F']; BT = np.r_[BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]; BV = b['frames'][-1].astype(float); q = BV - NB; near = (np.abs(BV[:, 0]) < 95) & (np.hypot(q[:, 0], q @ NF) < 190) & ((q @ NF) > 5) & ((q @ NU) < 40) & ((q @ NU) > -150) & (b['W'][:, [i for i, k in enumerate(name) if 'arm' in k]].sum(1) < .2); bt = BT[near[BT].all(1)]; ub, inv = np.unique(bt, return_inverse=True); cv = BV[ub]; cn = normals(BV, BT[BT[:, 1] != BT[:, 2]])[ub]; low = (hh[vi] < 45) & (th[vi] < 1.2); tr = cKDTree(V[low]); d, i = tr.query(cv, k=6); nn = ((cv[:, None] - V[low][i]) * N[low][i]).sum(2).mean(1); k_ = soft(52, 26, d[:, 0]); cv = cv - cn * (np.clip(nn + 3., -18, 14) * k_ + 1.5 * (1 - k_))[:, None]; S_ = c['shirt_v'].astype(float); St = c['shirt_t']; Sn = normals(S_, St); e_ = np.sort(np.r_[St[:, :2], St[:, 1:], St[:, [0, 2]]], 1); e_, k_ = np.unique(e_, axis=0, return_counts=True); rim = S_[np.unique(e_[k_ == 1])]; rim = rim[np.linalg.norm(rim - NB, axis=1) < 200]; ds, is_ = cKDTree(S_).query(cv); und = lies_under(cv, cn, S_[St]); cv = cv - cn * (np.clip(((cv - S_[is_]) * Sn[is_]).sum(1) + 8., 0, 20) * (ds < 26) * und)[:, None]; w = 1 / (d + 4.); w /= w.sum(1, keepdims=True); cu = (uv[low][i] * w[..., None]).sum(1); m0 = np.median(uv[low & (hh[vi] < 30)], 0); k_ = soft(5, 50, d[:, 0])[:, None]; cu = cu * (1 - k_) + (m0 + (cv[:, [0, 1]] - cv[:, [0, 1]].mean(0)) * [2e-4, 2e-4]) * k_; k_ = soft(26, 8, d[:, 0])[:, None]; cn = unit(cn * (1 - k_) + k_ * (N[low][i] * w[..., None]).sum(1)); e_ = np.sort(np.r_[p['headt'][:, :2], p['headt'][:, 1:], p['headt'][:, [0, 2]]], 1); e_, k_ = np.unique(e_, axis=0, return_counts=True); e_ = np.unique(e_[k_ == 1]); e_ = e_[(hh[e_] < 30) & (th[e_] < 1.5)]; sink = soft(15, 3, cKDTree(H[e_]).query(V)[0]) * (hh[vi] < 60) * (th[vi] < 1.5); V = V - N * (7. * sink)[:, None]; ds, is_ = cKDTree(S_).query(V); dr_ = cKDTree(rim).query(V)[0]; V = V - N * (np.clip(((V - S_[is_]) * Sn[is_]).sum(1) + 7., 0, 14) * (ds < 16) * soft(3, 7, dr_ - ds) * (hh[vi] < 35) * (th[vi] < 1.5))[:, None]; kb = (soft(45, 10, cKDTree(H[e_]).query(V)[0]) * (hh[vi] < 75) * (th[vi] < 1.5))[:, None]; W = W * (1 - kb) + kb * b['W'][ub][cKDTree(cv).query(V, k=5)[1]].mean(1); print('neck sinks', int((sink > 0).sum())); bt = inv.reshape(-1, 3); mid = cv[bt].mean(1); bt = bt[~(und[bt].all(1) & lies_under(mid, unit(cn[bt].mean(1)), S_[St]) & (cKDTree(cv[~und]).query(mid)[0] > 34))] + len(V); print('throat', len(cv))
bald = p['hold'][vi]; T = T[(bald[T].max(1) < 1.5) | (bald[T].min(1) < 1.1)]; mv_, mt_ = p['mouth'].astype(float), p['moutht']; k0 = len(V) + len(cv)  # no scalp under the hair; teeth and tongue go with the skin, with their own places in its picture
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
tooth = connected_components(coo_matrix((np.ones(mt_.size), (mt_.ravel(), np.roll(mt_, 1, 1).ravel())), shape=(len(mv_),) * 2))[1]; side_ = np.bincount(tooth, np.abs(mv_[:, 0])) / np.bincount(tooth); mt_ = mt_[~((p['mouthkind'][mt_[:, 0]] == 0) & (side_[tooth[mt_[:, 0]]] > 21))]  # his back teeth are never seen, they only came through the hollow at the corners
# the inside of lips and cheeks: the same skin turned round, a little under it and dark, or one looks out of his mouth on the other side. Not the wings of his nose, they are too thin for it
tm_ = mv_[p['mouthkind'] == 0].mean(0); hv_ = p['head'].astype(float); hn_ = normals(hv_, p['headt']); by_ = (np.abs(np.abs(hv_[:, 0] - tm_[0]) - 34) < 26) & (np.abs(hv_[:, 1] - tm_[1]) < 32) & (hv_[:, 2] < tm_[2] + 60) & ~((np.abs(hv_[:, 0] - tm_[0]) < 30) & ((hv_ - tm_) @ upw > 15)); ht_ = p['headt'][by_[p['headt']].all(1)]; hi_ = np.unique(ht_)
_, to_ = np.unique(np.c_[np.floor(hv_[hi_] / 2.6), hn_[hi_] > 0], axis=0, return_inverse=True); to_ = to_.ravel(); k_ = np.bincount(to_); few_ = lambda a: np.stack([np.bincount(to_, a[:, c]) for c in range(3)], 1) / k_[:, None]; at_ = np.full(len(hv_), -1); at_[hi_] = to_; lt2 = at_[ht_][:, ::-1]; lt2 = lt2[(lt2[:, 0] != lt2[:, 1]) & (lt2[:, 1] != lt2[:, 2]) & (lt2[:, 0] != lt2[:, 2])]
p = dict(p); mt_ = np.r_[mt_, lt2 + len(mv_)]; mv_ = np.r_[mv_, few_(hv_[hi_] - 2.5 * hn_[hi_])]; p['mouthuv'] = np.r_[p['mouthuv'], np.tile([.90, .53], (len(k_), 1))]; p['mouthjaw'] = np.r_[p['mouthjaw'], few_(p['jaw'][hi_].astype(float))]; p['mouthkind'] = np.r_[p['mouthkind'], np.full(len(k_), 3)]; print('lining', len(k_), len(lt2))
def lash():
    """a dark edge on every lid and the lashes in it, part of his skin so that they go with the lids. They lie on a black patch of its picture"""
    from scipy.interpolate import CubicSpline; cor = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MI = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near = cKDTree(p['mean']); out_, up_ = fwd, np.cross(np.cross(fwd, upw), fwd); up_ /= np.linalg.norm(up_); vs, ts, ls, ns = [], [], [], []; n = 0; rims = []
    for idx, upper in (((362, 398, 384, 385, 386, 387, 388, 466, 263), 1), ((133, 173, 157, 158, 159, 160, 161, 246, 33), 1), ((362, 382, 381, 380, 374, 373, 390, 249, 263), 0), ((133, 155, 154, 153, 145, 144, 163, 7, 33), 0)):
        k = near.query(MI[[cor[a] for a in idx]])[1]; c, l = p['head'][k].astype(float), p['lid'][k].astype(float); u0 = np.linspace(0, 1, len(k)); C_, L_ = CubicSpline(u0, c), CubicSpline(u0, l); even = lambda y: (lambda q: lambda u: np.stack([np.polyval(q[:, k], u) for k in range(3)], 1))(np.polyfit(u0, y, 3)); CE, LE = even(c), even(l); rims.append((C_, L_)); side = unit(c[-1] - c[0])
        if not upper: continue  # below they are too fair to be seen from a chair's distance
        # one thin even fringe: single lashes are finer than a dot of the picture and would look like a row of dots
        u = np.linspace(.04, .95, 30); a, da = CE(u), LE(u); w = np.clip(np.minimum(u / .2, (.955 - u) / .25), 0, 1)[:, None] ** .7; far = (1.7 + 1.5 * u)[:, None] * w; way = unit(out_ + side * (.8 * (u - .42))[:, None] - up_ * .22)
        for h_, f in enumerate((0, .4, .75, 1.)): vs.append(a + out_ * .12 + way * far * f + up_ * (.16 * (1 - f) + .42 * f * f * far * .5)); ls.append(da * (1 + .2 * f)); ns.append(np.tile(up_ + .6 * out_, (30, 1)))
        vs.append(a + out_ * .12 - up_ * .10 * w); ls.append(da); ns.append(np.tile(out_, (30, 1))); i = np.arange(29)
        for p_, q_ in ((4, 0), (0, 1), (1, 2), (2, 3)): x, y = n + p_ * 30 + i, n + q_ * 30 + i; q = np.r_[np.c_[x, x + 1, y], np.c_[x + 1, y + 1, y]]; ts += [q, q[:, ::-1]]
        n += 150
    # what the eye lies in, from the edge of the lids back to behind it: without it one looks past the eye and through his head
    dark = n; u = np.linspace(0, 1, 20)
    for a, b in ((0, 2), (1, 3)):
        c = np.r_[rims[a][0](u), rims[b][0](u[-2:0:-1])]; l = np.r_[rims[a][1](u), rims[b][1](u[-2:0:-1])]; m = len(c); mid = c.mean(0)
        for s, back in ((-.10, 1.8), (.02, 2.8), (.12, 6.), (.45, 10.), (1., 12.)): vs.append(c + (mid - c) * s - out_ * back); ls.append(l * max(0, 1 - back / 6)); ns.append(unit(mid - c) * .5 + out_)
        i = np.arange(m); j = (i + 1) % m
        for k in range(4): o = n + k * m; q = np.r_[np.c_[o + i, o + j, o + j + m], np.c_[o + i, o + j + m, o + i + m]]; ts += [q, q[:, ::-1]]
        n += 5 * m
    # and behind the fold over the open lid, which one looks into from below
    fold = n; u = np.linspace(.0, 1, 20); i = np.arange(19)
    for C_, L_ in rims[:2]:
        for h_ in (-2., 3., 7., 11.): vs.append(C_(u) + up_ * h_ - out_ * (5. + .15 * h_)); ls.append(0 * L_(u)); ns.append(np.tile(out_, (20, 1)))
        for k in range(3): x, y = n + k * 20 + i, n + k * 20 + 20 + i; q = np.r_[np.c_[x, x + 1, y], np.c_[x + 1, y + 1, y]]; ts += [q, q[:, ::-1]]
        n += 80
    return np.concatenate(vs), np.concatenate(ts), np.concatenate(ls), unit(np.concatenate(ns)), np.where(np.arange(n)[:, None] < dark, [.90, .53], np.where(np.arange(n)[:, None] < fold, [.906, .95], [.90, .73]))
lv_, lt_, ll_, ln_, lu_ = lash(); k1 = k0 + len(mv_)
part('skin', np.r_[V, cv, mv_, lv_], np.r_[T, bt, mt_ + k0, lt_ + k1], np.r_[W, b['W'][ub], one(len(mv_) + len(lv_))], np.r_[uv, cu, p['mouthuv'], lu_], None, np.r_[N, cn, normals(mv_, mt_), ln_], 'unit', dict(lid=np.r_[lid, 0 * cv, 0 * mv_, ll_], jaw=np.r_[jaw, 0 * cv, p['mouthjaw'] * 1., 0 * lv_])); INSIDE = slice(k0, k1)
# ---- eyeballs: as large as the lids let them be
print('bulge', (p['eyer'] / p['eyer'][-1]).min().round(3), (p['eyer'] / p['eyer'][-1]).max().round(3)); E = p['eyec']; ev, et, en, eu = [], [], [], []
for k, e in enumerate(E):
    ctr, r = BALL[k], RB; d = p['eyed']; look = unit(np.array([0, -.90, -.44])); x = np.array([1., 0, 0]); D = d @ np.stack([x, np.cross(look, x), look]); V = ctr + D * (r * (1 + .25 * (p['eyer'] / p['eyer'][-1] - 1)))[:, None]; T = p['eyet']; cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (cr * (V[T[:, 0]] - ctr)).sum() > 0 else T[:, ::-1]; ev.append(V); et.append(T + k * len(V)); en.append(D); eu.append(np.c_[np.arccos(np.clip(d[:, 2], -1, 1)) * 100, np.full(len(d), k)])
part('eyes', np.concatenate(ev), np.concatenate(et), one(len(ev[0]) * 2), np.concatenate(eu), None, np.concatenate(en))
part('hair', p['cap'], p['capt'], one(len(p['cap'])), np.zeros((len(p['cap']), 2)), None, normals(p['cap'].astype(float), p['capt'])); parts['hair']['tangent'] = p['comb']
CLOTH = ('trousers', 'shirt', 'vest', 'horn')
for k in CLOTH: part(k, c[k + '_v'], c[k + '_t'], c[k + '_w'], c[k + '_uv'], c[k + '_tag'], c[k + '_n'])
# ---- light: seen from all round, how much of the sky above each point is free
def sky(points, nrm, occ, cell, bias, ND=220, lift=1.):
    i = np.arange(ND) + .5; f = np.arccos(1 - 2 * i / ND); g = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1); V = np.concatenate([o[0] for o in occ]); T = np.concatenate([o[1] + k for o, k in zip(occ, np.cumsum([0] + [len(o[0]) for o in occ]))]).astype(np.int32); got = np.zeros(len(points)); all_ = np.zeros(len(points)); P = points + nrm * lift
    for d in D:
        x = unit(np.cross(d, [.3, .9, .2])); y = np.cross(d, x); q = np.stack([V @ x, V @ y, -(V @ d)], 1); lo = q[:, :2].min(0) - cell; S = np.ceil((q[:, :2].max(0) - lo) / cell).astype(int) + 2; z, _, _ = raster(np.c_[(q[:, :2] - lo) / cell, q[:, 2]], T, S[1], S[0]); c_ = np.maximum(0, nrm @ d); w = np.stack([(P @ x - lo[0]) / cell, (P @ y - lo[1]) / cell], 1); a = np.clip(np.floor(w).astype(int), 0, S - 2); fr = w - a; dep = -(P @ d); v = 0
        for ox in (0, 1):
            for oy in (0, 1): v = v + (dep < z[np.clip(a[:, 1] + oy, 0, S[1] - 1), np.clip(a[:, 0] + ox, 0, S[0] - 1)] + bias) * np.where(ox, fr[:, 0], 1 - fr[:, 0]) * np.where(oy, fr[:, 1], 1 - fr[:, 1])
        got += v * c_ * (.7 + .3 * (d[1] > 0)); all_ += c_ * (.7 + .3 * (d[1] > 0))
    return got / np.maximum(all_, 1e-9)
def box(x0, x1, y0, y1, z0, z1): v = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float); t = np.array([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]); return v, t
of = lambda k: (parts[k]['v'], parts[k]['t']); big = [of(k) for k in ('skin', 'hair', 'trousers', 'shirt', 'vest')] + [box(-216, 216, SEAT - 60, SEAT - 3, 737, 1129)]
for k in CLOTH: parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], big, 4., 4.5, ND, 1.5)
# what of the shirt is under the vest at the armholes is seen when he moves: not black there
for k in ('shirt', 'sleeves'):
    if k in parts: parts[k]['ao'] = np.maximum(parts[k]['ao'], .6)
def head_(k):
    """of what he has on, only what is round his head"""
    v, t = of(k); return v, t[(v[t][:, :, 2].min(1) < 900) & (v[t][:, :, 1].max(1) > 120)]
near_ = [of('skin'), of('hair'), head_('shirt'), head_('vest')]
for k in ('skin', 'hair', 'eyes', 'mouth'):
    if k in parts: parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near_, 1.6, 2.2, ND, .8)
parts['skin']['ao'][k1:][lu_[:, 0] > .903] = .5; ins = parts['skin']['ao'][INSIDE]; parts['skin']['ao'][INSIDE] = np.choose(p['mouthkind'], [.72 + .28 * ins, .45 + .55 * ins, .45 + .55 * ins, .10 + .4 * ins])
L = p['locks']; K = p['kind']; sel = np.argsort(K, kind='stable'); L, K = L[sel], K[sel]; o = unit(L - p['skull']); la = sky(L.reshape(-1, 3), o.reshape(-1, 3), [near_[0], near_[1], near_[2]], 2., 7., max(40, ND // 3), 1.).reshape(L.shape[:2]); hd = np.linalg.norm(L - p['skull'], axis=2); ct = cKDTree(unit(p['cap'] - p['skull'])); far_, near_c = ct.query(o.reshape(-1, 3)); base = np.linalg.norm(p['cap'] - p['skull'], axis=1)[near_c].reshape(L.shape[:2]); deep = np.maximum(np.clip((hd - base + 1.5) / 7.5, 0, 1), np.clip((far_.reshape(L.shape[:2]) - .05) / .12, 0, 1)); lit = np.where(K[:, None] < 1, .30 + .70 * la * (.55 + .45 * deep), np.where(K[:, None] == 1, .8, .9)); lit = np.maximum(lit, .66 * np.load(WORK + 'hair.npz')['edge'][sel])
# over the whole head the same light: what is darker than all that lies within 3 cm is a gap between locks and stays dark, and no whole side does
hs_ = K == 0; q_ = L[hs_].reshape(-1, 3); v_ = lit[hs_].reshape(-1); few = np.arange(0, len(q_), 23); mean_ = v_[few][cKDTree(q_[few]).query(q_, k=260)[1]].mean(1); ahead_ = np.clip((o[hs_].reshape(-1, 3)[:, 2] + .6) / 1.3, 0, 1); lit[hs_] = np.clip(.72 * (v_ / mean_) ** (.22 + .68 * ahead_) * (.86 + .34 * ahead_), .2, 1).reshape(-1, L.shape[1])
# ---- his mouth, for the page to know where it is
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; mv = np.load(WORK + 'head.npz')['mean']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; tree = cKDTree(mv); mouth = p['head'][tree.query(MV[[ix[a] for a in (81, 178, 80, 88)]])[1]].mean(0) + fwd * 5.5
# ---- write
STEP = .04; blob = bytearray(); js = []
def put(a, al=4):
    while len(blob) % al: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def four(W): W = W / W.sum(1, keepdims=True); k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); r = 255 - q.sum(1); q[:, 0] += r; k = np.where(q == 0, 0, k); return k.astype(np.uint8), q.astype(np.uint8)
for k, a in parts.items():
    used, inv = np.unique(a['t'], return_inverse=True); T = inv.reshape(-1, 3); m = len(used); bi, bw = four(a['w'][used]); uv = a['uv'][used]; uv = np.clip(uv * 65535, 0, 65535) if a['code'] == 'unit' else np.clip((uv + 1000) * 10, 0, 65535); tag = np.c_[np.clip(a['ao'][used], 0, 1), np.clip(a['tag'][used], 0, 1)]; j = dict(name=k, verts=m, index=T.size, pos=put(np.round(a['v'][used] / STEP).astype('<i2')), nor=put(np.round(unit(a['n'][used]) * 127).astype(np.int8)), uv=put(np.round(uv).astype('<u2')), tag=put(np.round(tag * 255).astype(np.uint8)), bone=put(bi), weight=put(bw), ix=put(T.astype('<u2' if m < 65536 else '<u4')))
    for e, s in (('lid', .1), ('jaw', .25)):
        if e in a['extra'] and np.abs(a['extra'][e]).max() > 0: j[e] = put(np.clip(np.round(a['extra'][e][used] / s), -127, 127).astype(np.int8))
    if 'tangent' in a: j['tan'] = put(np.round(unit(a['tangent'][used]) * 127).astype(np.int8))
    js.append(j); print(k, m, T.size // 3)
locks = dict(count=[int((K == k).sum()) for k in range(4)], points=L.shape[1], pos=put(np.round(L / STEP).astype('<i2')), lit=put(np.round(np.clip(lit, 0, 1) * 255).astype(np.uint8)))
r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).ravel()]; W1 = b['wrist']
man = dict(step=STEP, seat=round(SEAT, 2), bench=933, bones=[dict(name=str(nm), parent=int(bd.par[i]), at=r3(J[i])) for i, nm in enumerate(name)], wrist=dict(L=r3(W1[0]), R=r3(W1[1])), knee={s: r3(bd.KNEE[s]) for s in 'LR'}, mouth=r3(mouth), face=r3(fwd), skull=r3(p['skull']), eyes=[r3(e) for e in E], locks=locks, parts=js)
os.makedirs(OUT, exist_ok=True); open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob)
q = [cv2.IMWRITE_WEBP_QUALITY]; cv2.imwrite(OUT + 'face.webp', cv2.imread(WORK + 'face.png'), q + [84]); cv2.imwrite(OUT + 'relief.webp', cv2.imread(WORK + 'face_n.png'), q + [86]); cv2.imwrite(OUT + 'shine.webp', cv2.imread(WORK + 'face_r.png'), q + [80]); print({f: os.path.getsize(OUT + f) for f in os.listdir(OUT)})
