"""Works out how much light reaches every point and packs the figure for the page. He is made at 1.80 m and grows to his 1.91 m here. -> static/pianist/monk/"""
from common import *; import json, struct, cv2, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/monk') + '/'; G = bd.GROW; b, p, c = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes')]; name = list(b['name']); n = len(name); HB = name.index('head'); one = lambda k: np.eye(n)[np.full(k, HB)]
R1, P1 = bd.pose(1.); J = P1.copy(); T1 = P1 - np.einsum('bij,bj->bi', R1, b['A0']); RH = R1[HB]; fwd, upw = RH @ [0, 0, -1.], RH @ [0, 1., 0]; SEAT = float(np.load(WORK + 'trousers.npz')['seat'])
# ---- parts: points, triangles, weights, uv, tag (light is put in later), normals
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, code='mm', extra=None): parts[k] = dict(v=np.asarray(V, float), t=np.asarray(T), w=np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(np.asarray(V, float), np.asarray(T)) if N is None else np.asarray(N, float), code=code, extra=extra or {})
# skin: a point for every pair of place and paint; what is deep in the collar of the shirt is left out
NB, NU, _ = bd.neck_frame(); hid = ((p['head'] - NB) @ NU)[p['headt']].max(1) < 6; p = dict(p); p['headt'], p['headtu'] = p['headt'][~hid], p['headtu'][~hid]
key = p['headt'].astype('i8').ravel() * len(p['headuv']) + p['headtu'].ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(p['head'].astype(float), p['headt']); part('skin', p['head'][vi], inv.reshape(-1, 3), p['headw'][vi], UV[ti], None, HN[vi], 'unit', dict(lid=p['lid'][vi], jaw=p['sing'][vi]))
# eyeballs: as large as the lids let them be
E = p['eyec']; lidv = p['head']; ev, et, en, eu = [], [], [], []; rim = lidv[(np.linalg.norm(p['lid'], axis=1) > 2.5)]
for k, e in enumerate(E):
    r0 = 12.4; ctr = e + fwd * 3.0; near = lidv[np.linalg.norm(lidv - ctr, axis=1) < 22]; dd = np.linalg.norm(near - ctr, axis=1); aim = unit(near - ctr) @ fwd; r = min(r0, np.percentile(dd[aim > .55], 1.) - .15); print('eye', k, 'radius', round(r, 2)); d = p['eyed']; look = unit(np.array([0, -.90, -.44])); x = unit(np.cross([0, 0, 1.], look)) if False else np.array([1., 0, 0]); y = np.cross(look, x); D = d @ np.stack([x, y, look]); bul = p['eyer'] / p['eyer'][-1]; V = ctr + D * (r * bul)[:, None]; T = p['eyet']; cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (cr * (V[T[:, 0]] - ctr)).sum() > 0 else T[:, ::-1]; ev.append(V); et.append(T + k * len(V)); en.append(D); eu.append(np.c_[np.arccos(np.clip(d[:, 2], -1, 1)) * 100, np.full(len(d), k)])
part('eyes', np.concatenate(ev), np.concatenate(et), one(len(ev[0]) * 2), np.concatenate(eu), None, np.concatenate(en))
cn = unit(p['cap'] - p['skull']); part('hair', p['cap'], p['capt'], one(len(p['cap'])), np.zeros((len(p['cap']), 2)), None, normals(p['cap'].astype(float), p['capt'])); parts['hair']['tangent'] = p['comb']
part('hat', p['hat'], p['hatt'], one(len(p['hat'])), p['hatuv'], p['hattag'], p['hatn'])
for k in ('jacket', 'trousers', 'shirt', 'tie', 'horn'): part(k, c[k + '_v'], c[k + '_t'], c[k + '_w'], c[k + '_uv'], c[k + '_tag'], c[k + '_n'])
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
big = [(parts[k]['v'], parts[k]['t']) for k in ('skin', 'hair', 'hat', 'jacket', 'trousers', 'shirt')] + [box(-318 / G, 318 / G, SEAT - 110, SEAT - 3, 792 / G, 1160 / G)]
ND = int(os.environ.get('RAYS', 220))
for k in ('jacket', 'trousers', 'shirt', 'tie', 'horn'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], big, 4., 4.5, ND, 1.5)
# a fold of black wool is seen by the shade beside it more than by its light: hollows too shallow for the rays above are darkened a little by how hollow they are
for k in ('jacket', 'trousers'):
    q_ = parts[k]; _, i_, back_ = np.unique(np.round(q_['v'], 2), axis=0, return_index=True, return_inverse=True); T_ = back_.ravel()[q_['t']]; T_ = T_[(T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2])]; L_ = around(T_, len(i_)); v_, n_ = q_['v'][i_], q_['n'][i_]; far_ = v_
    for _ in range(6): far_ = L_ @ far_
    hol = np.clip(((far_ - v_) * n_).sum(1), -4, 4)
    for _ in range(2): hol = .5 * hol + .5 * (L_ @ hol)
    q_['ao'] = np.clip(q_['ao'] * (1 - .24 * hol)[back_.ravel()], 0, 1)
# the cloth in his armpits opens when he reaches out: the dark of its folds must not come along into the light
q_ = parts['jacket']; sd_ = (q_['tag'][:, 0] - .5) * 80; q_['ao'] = np.maximum(q_['ao'], .46 * np.exp(-(sd_ / 30) ** 2) * (q_['tag'][:, 0] > .01) * (q_['v'][:, 1] < 420)); q_['ao'] = np.maximum(q_['ao'], .44 * soft(95, 130, np.abs(q_['v'][:, 0])) * soft(60, 130, q_['v'][:, 1]) * soft(790, 830, q_['v'][:, 2]))
near = [(parts[k]['v'], parts[k]['t']) for k in ('skin', 'hair', 'hat', 'shirt', 'tie')] + [(parts['jacket']['v'], parts['jacket']['t'])]; top = parts['jacket']['v'][:, 1].max()
jt = parts['jacket']['t']; jk = jt[(parts['jacket']['v'][jt][:, :, 2].min(1) < 900) & (parts['jacket']['v'][jt][:, :, 1].max(1) > 120)]; near[-1] = (parts['jacket']['v'], jk)
for k in ('skin', 'hair', 'eyes', 'hat'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near, 1.6, 2.2, ND, .8)
L = p['locks']; K = p['kind']; ct = np.concatenate([c['shirt_v'], c['jacket_v']]); dc = cKDTree(ct[ct[:, 1] > L[..., 1].min() - 20]).query(L.reshape(-1, 3), distance_upper_bound=20.)[0].reshape(L.shape[:2]).min(1); stray = (K > 0) & (K < 3) & (np.abs(L[:, -1, 0] - p['skull'][0]) > 24) & (dc < np.where(K == 2, 20., 9.)); print('hairs off the collar', stray.sum()); ok_ = np.where(~stray)[0]; sel = ok_[np.argsort(K[ok_], kind='stable')]; L, K = L[sel], K[sel]; o = unit(L - p['skull']); la = sky(L.reshape(-1, 3), o.reshape(-1, 3), [near[0], near[1], near[2], near[-1]], 2., 7., max(60, ND // 3), 1.).reshape(L.shape[:2]); deep = np.linspace(.45, 1, L.shape[1])[None]; JW = p['jaw'][sel] @ np.diag([-1, 1, -1]) @ RH.T; lit = np.where(K[:, None] < 3, la * deep, .9)
# ---- mouth
ict = p['ict']; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../fit/corr.json'))['idx']; mean = p['mean']; mv = np.load(WORK + 'head.npz')['mean']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near_ = cKDTree(mv); lipv = lambda *q: p['head'][near_.query(MV[[ix[a] for a in q]])[1]].mean(0); groove = lipv(81, 178, 80, 88); side = np.array([1., 0, 0]); mouth = groove + fwd * 5.5 + side * 0; along = unit(side * .44 + fwd * .87 - upw * .20); tip = mouth + along * 65; print('mouth', mouth.round(1), 'face', fwd.round(3), 'along', along.round(3), 'eyes', E.mean(0).round())
# ---- what is behind his lips: the open edge of his mouth drawn inwards to a dark hollow that goes along with the jaw, or one would look through his head when he sings
q_ = np.unique(np.round(p['head'].astype(float), 3), axis=0, return_inverse=True)[1].ravel(); Tk = q_[p['headt']]; e_ = np.r_[Tk[:, :2], Tk[:, 1:], Tk[:, [2, 0]]]; u_, c_ = np.unique(np.sort(e_, 1), axis=0, return_counts=True); rep = np.zeros(q_.max() + 1, int); rep[q_] = np.arange(len(q_)); open_ = u_[c_ == 1]; open_ = open_[np.linalg.norm(p['head'][rep[open_[:, 0]]] - groove, axis=1) < 32]; nb = {}
for a, b_ in open_: nb.setdefault(a, []).append(b_); nb.setdefault(b_, []).append(a)
ring_ = [open_[0, 0]]; was = -1
while True:
    nx = [k for k in nb[ring_[-1]] if k != was]; was = ring_[-1]
    if not nx or nx[0] == ring_[0]: break
    ring_.append(nx[0])
E_ = rep[np.array(ring_)]; M0, J0 = p['head'][E_].astype(float), p['sing'][E_].astype(float); mid_ = M0.mean(0); across = (M0 - mid_) @ side; high = (M0 - mid_) @ upw; lower = (J0 @ upw) < .4 * (J0 @ upw).min() + .6 * np.median(J0 @ upw) if False else high < np.interp(across, *[np.array(z) for z in zip(*[(x_, high[np.abs(across - x_) < 4].mean()) for x_ in np.linspace(-21, 21, 15)])]); mv_, mj_, ma_ = [], [], []
for back, narrow, more in ((0, 1, 0), (3, 1.0, 1.5), (8, .97, 4), (16, .90, 7), (26, .72, 8), (33, .40, 6), (36, .02, 0)): mv_.append(mid_ + side * (across * narrow)[:, None] + upw * (high * (narrow if narrow < .5 else 1) + np.where(lower, -more, more) * np.sqrt(np.clip(1 - (across / 24) ** 2, 0, 1)))[:, None] + fwd * ((M0 - mid_) @ fwd)[:, None] - fwd * back); mj_.append(J0 * (1 if narrow > .5 else narrow)); ma_.append(np.full(len(E_), max(.05, .8 - back / 30)))
m_ = len(E_); i_ = (np.arange(6)[:, None] * m_ + np.arange(m_)).ravel(); k_ = (np.arange(6)[:, None] * m_ + (np.arange(m_) + 1) % m_).ravel(); hv = np.concatenate(mv_); part('mouth', hv, np.r_[np.c_[i_, k_, i_ + m_], np.c_[k_, k_ + m_, i_ + m_]], one(len(hv)), np.zeros((len(hv), 2)), None, unit(mid_ - fwd * 16 - hv + fwd * 1e-3), 'mm', dict(jaw=np.concatenate(mj_))); parts['mouth']['ao'] = np.concatenate(ma_); print('mouth', m_)
# ---- write
STEP = .04; blob = bytearray(); js = []
def put(a, al=4):
    while len(blob) % al: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def four(W): W = W / W.sum(1, keepdims=True); k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); r = 255 - q.sum(1); q[:, 0] += r; k = np.where(q == 0, 0, k); return k.astype(np.uint8), q.astype(np.uint8)
for k, a in parts.items():
    used, inv = np.unique(a['t'], return_inverse=True); T = inv.reshape(-1, 3); m = len(used); bi, bw = four(a['w'][used]); head = k in ('hair', 'eyes', 'hat', 'mouth'); uv = a['uv'][used]; uv = np.clip(uv * 65535, 0, 65535) if a['code'] == 'unit' else np.clip((uv + 1000) * 10, 0, 65535); tag = np.c_[np.clip(a['ao'][used], 0, 1), np.clip(a['tag'][used], 0, 1)]; j = dict(name=k, verts=m, index=T.size, pos=put(np.round(a['v'][used] * G / STEP).astype('<i2')), nor=put(np.round(unit(a['n'][used]) * 127).astype(np.int8)), uv=put(np.round(uv).astype('<u2')), tag=put(np.round(tag * 255).astype(np.uint8)), **({} if head else dict(bone=put(bi), weight=put(bw))), ix=put(T.astype('<u2' if m < 65536 else '<u4')))
    if 'lid' in a['extra']: j['lid'] = put(np.clip(np.round(a['extra']['lid'][used] * G / .1), -127, 127).astype(np.int8))
    if 'jaw' in a['extra']: j['jaw'] = put(np.clip(np.round(a['extra']['jaw'][used] * G / .25), -127, 127).astype(np.int8))
    if 'tangent' in a: j['tan'] = put(np.round(unit(a['tangent'][used]) * 127).astype(np.int8))
    if k == 'mouth': j['on'] = 'head'
    js.append(j); print(k, m, T.size // 3)
locks = dict(count=[int((K == k).sum()) for k in range(5)], points=L.shape[1], pos=put(np.round(L * G / STEP).astype('<i2')), lit=put(np.round(np.clip(lit, 0, 1) * 255).astype(np.uint8)))
r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).ravel()]; W1 = b['wrist']
man = dict(step=STEP, seat=round(SEAT * G + 5, 2), bench=976, bones=[dict(name=str(nm), parent=int(bd.par[i]), at=r3(J[i] * G)) for i, nm in enumerate(name)], wrist=dict(L=r3(W1[0] * G), R=r3(W1[1] * G)), knee=dict(L=[-.46, 1, -.6], R=[.42, 1, -.6]), mouth=r3(mouth * G), face=r3(fwd), skull=r3(p['skull'] * G), eyes=[r3(e * G) for e in E], locks=locks, parts=js)
os.makedirs(OUT, exist_ok=True); open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob); print('man.bin', len(blob))
q = [cv2.IMWRITE_WEBP_QUALITY]; fa = cv2.imread(WORK + 'face.png'); cv2.imwrite(OUT + 'face.webp', fa, q + [82]); cv2.imwrite(OUT + 'relief.webp', cv2.imread(WORK + 'face_n.png'), q + [86]); cv2.imwrite(OUT + 'shine.webp', cv2.imread(WORK + 'face_r.png'), q + [80])
for f in ('suit.webp', 'shoes.webp'):
    if os.path.exists(OUT + f): os.remove(OUT + f)
print({f: os.path.getsize(OUT + f) for f in os.listdir(OUT)})
