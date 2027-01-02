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
p['head'], p['lid'] = H, LD; q = H - NB; th = np.abs(np.arctan2(q[:, 0], q @ NF)); hh = q @ NU; ht, htu = p['headt'], p['headtu']
key = ht.astype('i8').ravel() * len(p['headuv']) + htu.ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(H, p['headt']); k_ = soft(.3, 1.6, np.linalg.norm(LD, axis=1))[:, None]; HN = unit(HN * (1 - k_) + k_ * normals(H + .6 * LD, p['headt']));  # his lids are lit as they are most of the time: on their way down
V, T, W, uv, N, lid, jaw = H[vi], inv.reshape(-1, 3), p['headw'][vi].astype(float), UV[ti], HN[vi], p['lid'][vi] * 1., p['jaw'][vi] * 1. if 'jaw' in p else np.zeros((len(vi), 3))
# ---- his throat and chest in the open collar (neck.py): one skin with his neck, under the shirt a little way in
cv, bt, cw = p['throat'].astype(float), p['throatt'], p['throatw'].astype(float); cn = normals(p['throat0'].astype(float), bt); tr = cKDTree(V); S_ = np.r_[c['shirt_v'], c['vest_v']].astype(float); Sn = np.r_[normals(c['shirt_v'].astype(float), c['shirt_t']), normals(c['vest_v'].astype(float), c['vest_t'])]; A_ = around(bt, len(cv))
import neck; h_ = np.load(WORK + 'head.npz')['v']; q = neck.deep(neck.stand(h_))[vi]; d, i = cKDTree(p['throat0'].astype(float)).query(V, k=6); w = 1 / (d + 1.) ** 2; w /= w.sum(1, keepdims=True); k_ = (soft(.6, .95, q) * soft(25, 12, d[:, 0]))[:, None]; N = unit(N * (1 - k_) + k_ * (cn[i] * w[..., None]).sum(1))  # lit as one skin
P_ = np.r_[V, p['throat0'].astype(float)]; N_ = np.r_[N, cn]; q_ = np.r_[q, neck.deep(np.load(WORK + 'head.npz')['throat0'])]; k_ = (soft(-.55, .1, q_) * soft(2.2, 1.5, q_) * (P_ @ NF > (NB @ NF) - 20))[:, None]; i = cKDTree(P_).query(P_, k=72)[1]
for _ in range(3): N_ = unit(N_ * (1 - k_) + k_ * N_[i].mean(1))  # and without the small creases of skin that was drawn out long, both skins together
N, cn = N_[:len(V)], N_[len(V):]
even_ = np.where((neck.deep(neck.stand(h_))[vi] > .95) & (uv[:, 0] < .79) & (np.abs(h_[vi][:, 0]) < 4) & (h_[vi][:, 2] > 2))[0]; mid = uv[even_[np.argmin(np.abs(uv[even_] - np.median(uv[even_], 0)).sum(1))]]; cu = mid + np.clip((cv[:, :2] - cv[:, :2].mean(0)) * 6e-5, -.006, .006)  # one even colour: no seam to be seen
def pressed(P, D):
    """how far these points have to go in to lie under the shirt, evened out"""
    ds, is_ = cKDTree(S_).query(P, k=4); h = np.where((Sn[is_] * D[:, None]).sum(2) > .25, ((P[:, None] - S_[is_]) * Sn[is_]).sum(2), -99.).max(1); return np.clip(h + 5., 0, 16) * soft(34, 20, ds[:, 0])
for it in range(2):
    push = pressed(cv, cn); m_ = push.copy()
    for k in range(14): m_ = np.maximum(.97 * push, A_ @ m_)
    for k in range(16): m_ = A_ @ m_
    cv = cv - cn * m_[:, None]
d, i = cKDTree(p['throat'].astype(float)).query(V, k=5); w = 1 / (d + 1.) ** 2; w /= w.sum(1, keepdims=True); V = V + ((cv - p['throat'])[i] * w[..., None]).sum(1) * soft(48, 2, d[:, 0])[:, None]; print('throat', len(cv), 'pressed in', round(float(np.linalg.norm(cv - p['throat'], axis=1).max()), 1))
bald = p['hold'][vi]; T = T[(bald[T].max(1) < 1.5) | (bald[T].min(1) < 1.1)]; mv_, mt_ = p['mouth'].astype(float), p['moutht']; k0 = len(V) + len(cv)  # no scalp under the hair; the inside of his mouth goes with the skin, with its own place in its picture
def lash():
    """a dark edge on every lid and the lashes in it, part of his skin so that they go with the lids. They lie on a black patch of its picture"""
    from scipy.interpolate import CubicSpline; cor = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MI = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near = cKDTree(p['mean']); out_, up_ = fwd, np.cross(np.cross(fwd, upw), fwd); up_ /= np.linalg.norm(up_); vs, ts, ls, ns = [], [], [], []; n = 0; rims = []
    e_ = np.r_[p['headt'][:, :2], p['headt'][:, 1:], p['headt'][:, [2, 0]]]; one_ = {tuple(q) for q in e_.tolist()}; nx = {a: b_ for a, b_ in one_ if (b_, a) not in one_}; EYES_ = []
    while nx:
        s_, m_ = nx.popitem(); q = [s_]
        while m_ != s_ and m_ in nx: q.append(m_); m_ = nx.pop(m_)
        if min(np.linalg.norm(p['head'][q].mean(0) - e) for e in p['eyec']) < 22: EYES_.append(np.array(q))
    for idx, upper in (((362, 398, 384, 385, 386, 387, 388, 466, 263), 1), ((133, 173, 157, 158, 159, 160, 161, 246, 33), 1), ((362, 382, 381, 380, 374, 373, 390, 249, 263), 0), ((133, 155, 154, 153, 145, 144, 163, 7, 33), 0)):
        k = near.query(MI[[cor[a] for a in idx]])[1]; c0 = p['head'][k].astype(float); e_ = min(EYES_, key=lambda q: np.linalg.norm(p['head'][q].mean(0) - c0.mean(0))); ends = [int(np.argmin(np.linalg.norm(p['head'][e_] - c0[j], axis=1))) for j in (0, -1)]; way_ = [np.r_[e_[ends[0]:], e_[:ends[0]]], np.r_[e_[ends[0]::-1], e_[:ends[0]:-1]]]; way_ = [q[:int(np.where(q == e_[ends[1]])[0][0]) + 1] for q in way_]; way_.sort(key=lambda q: -((p['head'][q].astype(float) + .4 * p['lid'][q]) @ up_).mean()); k = way_[0 if upper else 1]  # the very edge of the lid, all its points
        c, l = p['head'][k].astype(float), p['lid'][k].astype(float); u0 = np.linspace(0, 1, len(k)); C_, L_ = CubicSpline(u0, c), CubicSpline(u0, l); even = lambda y: (lambda q: lambda u: np.stack([np.polyval(q[:, k], u) for k in range(3)], 1))(np.polyfit(u0, y, 5)); CE, LE = even(c), even(l); rims.append((C_, L_)); side = unit(c[-1] - c[0])
        if not upper: continue  # below they are too fair to be seen from a chair's distance
        # one thin even fringe: single lashes are finer than a dot of the picture and would look like a row of dots
        u = np.linspace(.06, .90, 30); a, da = CE(u), LE(u); w = np.clip(np.minimum(u / .2, (.905 - u) / .25), 0, 1)[:, None] ** .7; far = (.8 + .8 * u)[:, None] * w; way = unit(out_ + side * (.8 * (u - .42))[:, None] - up_ * .22)
        for h_, f in enumerate((0, .4, .75, 1.)): vs.append(a + out_ * .5 + way * far * f + up_ * (.16 * (1 - f) + .42 * f * f * far * .5)); ls.append(da * (1 + .2 * f)); ns.append(np.tile(up_ + .6 * out_, (30, 1)))
        vs.append(a + out_ * .5 - up_ * .10 * w); ls.append(da); ns.append(np.tile(out_, (30, 1))); i = np.arange(29)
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
    return np.concatenate(vs), np.concatenate(ts), np.concatenate(ls), unit(np.concatenate(ns)), np.where(np.arange(n)[:, None] < dark, [.90, .53], np.where(np.arange(n)[:, None] < fold, [.906, .80], [.90, .73]))
lv_, lt_, ll_, ln_, lu_ = lash(); k1 = k0 + len(mv_)
part('skin', np.r_[V, cv, mv_, lv_], np.r_[T, bt + len(V), mt_ + k0, lt_ + k1], np.r_[W, cw, one(len(mv_) + len(lv_))], np.r_[uv, cu, p['mouthuv'], lu_], None, np.r_[N, cn, normals(mv_, mt_), ln_], 'unit', dict(lid=np.r_[lid, 0 * cv, 0 * mv_, ll_], jaw=np.r_[jaw, 0 * cv, p['mouthjaw'] * 1., 0 * lv_])); q = np.r_[neck.stand(h_)[vi], np.load(WORK + 'head.npz')['throat0']]; parts['skin']['tag'][:k0, 0] = soft(1524, 1484, q[:, 1]) * soft(2.6, 2.0, np.abs(neck.polar(q)[0])); parts['skin']['tag'][:k0, 1] = soft(-.5, .15, neck.deep(q)) * (q[:, 2] > neck.stand(np.array([0, 0, 9.5]))[2]); parts['skin']['tag'][k0:k1, 0] = .9; INSIDE = slice(k0, k1)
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
parts['skin']['ao'][k1:][lu_[:, 0] > .903] = .5; lids_ = np.linalg.norm(parts['skin']['extra']['lid'][:len(vi)], axis=1); parts['skin']['ao'][:len(vi)] = np.maximum(parts['skin']['ao'][:len(vi)], .66 * soft(.4, 2., lids_)); parts['skin']['ao'][INSIDE] = .95 - .35 * p['mouthkind']; parts['skin']['ao'][:k0] = np.maximum(parts['skin']['ao'][:k0], .36); k_ = parts['skin']['tag'][:k0, 0]; parts['skin']['ao'][:k0] = parts['skin']['ao'][:k0] * (1 - k_) + .78 * k_  # never black, in the collar or in his mouth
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
