"""Works out how much light reaches every point and packs the figure for the page. -> static/pianist/gould/"""
import os, sys; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import json, cv2, pickle, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/gould') + '/'; b, p, c = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes')]; name = list(b['name']); n = len(name); HB = name.index('head'); one = lambda k: np.eye(n)[np.full(k, HB)]
R1, P1 = bd.pose(1.); J = P1.copy(); T1 = P1 - np.einsum('bij,bj->bi', R1, b['A0']); RH = R1[HB]; fwd, upw = RH @ [0, 0, -1.], RH @ [0, 1., 0]; SEAT = float(np.load(WORK + 'trousers.npz')['seat']); ND = int(os.environ.get('RAYS', 220))
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, code='mm', extra=None): parts[k] = dict(v=np.asarray(V, float), t=np.asarray(T), w=np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(np.asarray(V, float), np.asarray(T)) if N is None else np.asarray(N, float), code=code, extra=extra or {})
# ---- skin: a point for every pair of place and paint. His neck ends in the collar; below the throat, where the shirt stands open, his chest goes on
NB, NU, NF = bd.neck_frame(); H = p['head'].astype(float); q = H - NB; th = np.abs(np.arctan2(q[:, 0], q @ NF)); hh = q @ NU; hid = (hh + 200 * (th < .9))[p['headt']].max(1) < 4; ht, htu = p['headt'][~hid], p['headtu'][~hid]
key = ht.astype('i8').ravel() * len(p['headuv']) + htu.ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(H, p['headt']); V, T, W, uv, N, lid, jaw = H[vi], inv.reshape(-1, 3), p['headw'][vi].astype(float), UV[ti], HN[vi], p['lid'][vi] * 1., p['jaw'][vi] * 1. if 'jaw' in p else np.zeros((len(vi), 3))
BF = b['F']; BT = np.r_[BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]; BV = b['frames'][-1].astype(float); q = BV - NB; near = (np.abs(BV[:, 0]) < 95) & (np.hypot(q[:, 0], q @ NF) < 190) & ((q @ NF) > 5) & ((q @ NU) < 62) & ((q @ NU) > -150) & (b['W'][:, [i for i, k in enumerate(name) if 'arm' in k]].sum(1) < .2); bt = BT[near[BT].all(1)]; ub, inv = np.unique(bt, return_inverse=True); cv = BV[ub]; cn = normals(BV, BT[BT[:, 1] != BT[:, 2]])[ub]; low = (hh[vi] < 45) & (th[vi] < 1.2); tr = cKDTree(V[low]); d, i = tr.query(cv, k=6); nn = ((cv[:, None] - V[low][i]) * N[low][i]).sum(2).mean(1); cv = cv - cn * (np.where(d[:, 0] < 22, np.clip(nn + 3., 0, 14), 1.5))[:, None]; w = 1 / (d + 4.); w /= w.sum(1, keepdims=True); cu = (uv[low][i] * w[..., None]).sum(1); m0 = np.median(uv[low & (hh[vi] < 30)], 0); k_ = soft(5, 50, d[:, 0])[:, None]; cu = cu * (1 - k_) + (m0 + (cv[:, [0, 1]] - cv[:, [0, 1]].mean(0)) * [2e-4, 2e-4]) * k_; bt = inv.reshape(-1, 3) + len(V); print('throat', len(cv))
bald = p['hold'][vi]; T = T[(bald[T].max(1) < 1.5) | (bald[T].min(1) < 1.1)]; mv_, mt_ = p['mouth'].astype(float), p['moutht']; k0 = len(V) + len(cv)  # no scalp under the hair; teeth and tongue go with the skin, with their own places in its picture
def lash(o):
    """a dark edge on every lid and the lashes in it, part of his skin so that they go with the lids. They lie on a black patch of its picture"""
    from scipy.interpolate import CubicSpline; cor = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; MI = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near = cKDTree(p['mean']); rg = np.random.default_rng(7); R_ = R1[HB]; out_, up_ = fwd, np.cross(np.cross(fwd, upw), fwd); up_ /= np.linalg.norm(up_); vs, ts, ls, ns = [], [], [], []; n = 0
    for idx, upper in (((362, 398, 384, 385, 386, 387, 388, 466, 263), 1), ((133, 173, 157, 158, 159, 160, 161, 246, 33), 1), ((362, 382, 381, 380, 374, 373, 390, 249, 263), 0), ((133, 155, 154, 153, 145, 144, 163, 7, 33), 0)):
        k = near.query(MI[[cor[a] for a in idx]])[1]; c, l = p['head'][k].astype(float), p['lid'][k].astype(float); u0 = np.linspace(0, 1, len(k)); C_, L_ = CubicSpline(u0, c), CubicSpline(u0, l); side = unit(c[-1] - c[0]); many = 64 if upper else 34
        u = np.linspace(.05, .99, 26); a, da = C_(u), L_(u); w = (1.0 if upper else .35) * np.sin(np.pi * np.clip(.12 + .88 * u, 0, 1))[:, None] ** .5; b = a + out_ * (.9 if upper else .5) * w + up_ * (.15 if upper else -.1) * w; vs += [a + out_ * .15, b]; ls += [da, da * 1.08]; ns += [np.tile(up_ * .5 + out_, (26, 1))] * 2; i = np.arange(25) + n; ts.append(np.r_[np.c_[i, i + 1, i + 26], np.c_[i + 1, i + 27, i + 26], np.c_[i + 1, i, i + 26], np.c_[i + 27, i + 1, i + 26]]); n += 52
        for u in np.clip(np.linspace(.10, .99, many) + rg.normal(0, .006, many), .06, .995):
            a, da = C_(u), L_(u); L = (5.0 + 3.2 * u if upper else 2.6 + 1.2 * u) * rg.uniform(.75, 1.1); d = unit(out_ * 1. + side * (.95 * (u - .42)) + up_ * (-.30 if upper else -.55) + rg.normal(0, .08, 3)); f = np.array([0, .35, .7, 1.])[:, None]; q = a + d * f * L + up_ * (.50 if upper else -.1) * f ** 2 * L; across = unit(np.cross(d, up_)); w = (.20 if upper else .12) * (1 - .88 * f); vs += [q - across * w, q + across * w]; ls += [da * (1 + .22 * f)] * 2; ns += [np.tile(up_ + .6 * out_, (4, 1))] * 2; i = np.arange(3) + n; ts.append(np.r_[np.c_[i, i + 1, i + 4], np.c_[i + 1, i + 5, i + 4], np.c_[i + 1, i, i + 4], np.c_[i + 5, i + 1, i + 4]]); n += 8
    v_, t_, l_, n_ = np.concatenate(vs), np.concatenate(ts), np.concatenate(ls), unit(np.concatenate(ns)); m = len(o['v']); return v_, t_ + m, l_, n_
part('skin', np.r_[V, cv, mv_], np.r_[T, bt, mt_ + k0], np.r_[W, b['W'][ub], one(len(mv_))], np.r_[uv, cu, p['mouthuv']], None, np.r_[N, cn, normals(mv_, mt_)], 'unit', dict(lid=np.r_[lid, 0 * cv, 0 * mv_], jaw=np.r_[jaw, 0 * cv, p['mouthjaw'] * 1.])); INSIDE = k0
lash(parts['skin'])
# ---- eyeballs: as large as the lids let them be
E = p['eyec']; ev, et, en, eu = [], [], [], []
for k, e in enumerate(E):
    ctr = e + fwd * 3.3; near_ = H[np.linalg.norm(H - ctr, axis=1) < 25]; dd = np.linalg.norm(near_ - ctr, axis=1); aim = unit(near_ - ctr) @ fwd; r = min(13.9, np.percentile(dd[aim > .55], 1.) - .15); print('eye', k, 'radius', round(r, 2)); d = p['eyed']; look = unit(np.array([0, -.90, -.44])); x = np.array([1., 0, 0]); D = d @ np.stack([x, np.cross(look, x), look]); V = ctr + D * (r * p['eyer'] / p['eyer'][-1])[:, None]; T = p['eyet']; cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (cr * (V[T[:, 0]] - ctr)).sum() > 0 else T[:, ::-1]; ev.append(V); et.append(T + k * len(V)); en.append(D); eu.append(np.c_[np.arccos(np.clip(d[:, 2], -1, 1)) * 100, np.full(len(d), k)])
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
def head_(k):
    """of what he has on, only what is round his head"""
    v, t = of(k); return v, t[(v[t][:, :, 2].min(1) < 900) & (v[t][:, :, 1].max(1) > 120)]
near_ = [of('skin'), of('hair'), head_('shirt'), head_('vest')]
for k in ('skin', 'hair', 'eyes', 'mouth'):
    if k in parts: parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near_, 1.6, 2.2, ND, .8)
ins = parts['skin']['ao'][INSIDE:]; parts['skin']['ao'][INSIDE:] = np.where(p['mouthkind'] == 3, .10 + .4 * ins, .34 + .66 * ins)
L = p['locks']; K = p['kind']; sel = np.argsort(K, kind='stable'); L, K = L[sel], K[sel]; o = unit(L - p['skull']); la = sky(L.reshape(-1, 3), o.reshape(-1, 3), [near_[0], near_[1], near_[2]], 2., 7., max(40, ND // 3), 1.).reshape(L.shape[:2]); hd = np.linalg.norm(L - p['skull'], axis=2); ct = cKDTree(unit(p['cap'] - p['skull'])); far_, near_c = ct.query(o.reshape(-1, 3)); base = np.linalg.norm(p['cap'] - p['skull'], axis=1)[near_c].reshape(L.shape[:2]); deep = np.maximum(np.clip((hd - base + 1.5) / 7.5, 0, 1), np.clip((far_.reshape(L.shape[:2]) - .05) / .12, 0, 1)); lit = np.where(K[:, None] < 1, la * (.35 + .65 * deep), np.where(K[:, None] == 1, .8, .9))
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
