"""Works out how much light reaches every point and packs the figure for the page. -> static/pianist/"""
from common import *; import json, struct, cv2, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/rachmaninoff') + '/'; K = bd.K; b, p, c, s = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes', 'shoes')]; name = list(b['name']); n = len(name); HB = name.index('head'); one = lambda k: np.eye(n)[np.full(k, HB)]
R1, P1 = bd.pose(1.); P1 = P1 * K; J = P1.copy(); T1 = P1 - np.einsum('bij,bj->bi', R1, b['A0'] * K); RH = R1[HB]; fwd, upw = RH @ [0, 0, -1.], RH @ [0, 1., 0]; SEAT = float(np.load(WORK + 'trousers.npz')['seat']) * K
# from his own measure to life
p, c, s = [{k: a[k] * (K if k in scaled or k.endswith('_v') else 1) for k in a.files} for a, scaled in ((p, ('head', 'lid', 'round', 'eyec', 'eyer', 'locks', 'cap', 'skull')), (c, ()), (s, ('v',)))]
# ---- parts: points, triangles, weights, uv, tag (light is put in later), normals
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, code='mm', extra=None): parts[k] = dict(v=np.asarray(V, float), t=np.asarray(T), w=np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(np.asarray(V, float), np.asarray(T)) if N is None else np.asarray(N, float), code=code, extra=extra or {})
# skin: a point for every pair of place and paint; what is deep in the collar of the shirt, or out on his shoulders beside it, is left out
NB, NU, _ = bd.neck_frame(); NB = NB * K; nh = (p['head'] - NB) @ NU; nr = np.linalg.norm(p['head'] - NB - nh[:, None] * NU, axis=1); hid = (nh[p['headt']].max(1) < -14) | ((nh[p['headt']].max(1) < 27) & (nr[p['headt']].max(1) > 84)); p['headt'], p['headtu'] = p['headt'][~hid], p['headtu'][~hid]
key = p['headt'].astype('i8').ravel() * len(p['headuv']) + p['headtu'].ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(p['head'].astype(float), p['headt']); part('skin', p['head'][vi], inv.reshape(-1, 3), p['headw'][vi], UV[ti], None, HN[vi], 'unit', dict(lid=p['lid'][vi] * 1.0))
# eyeballs, and the lids laid on them (lids.py). The two colours of their edges are painted beside his face (skin.py)
import lids; E = p['eyec']; S_ = parts['skin']; look = unit(np.array([0, -.90, -.44])); HV, HL, more, balls = lids.fit(p['head'].astype(float), p['headt'], p['lid'].astype(float), E, fwd, upw, (p['eyed'], p['eyer'] / p['eyer'][-1]), p['eyet'], look, np.array([.9, .77]), np.array([.9, .42]), np.array([.85, .62])); S_['v'] = HV[vi]; S_['n'] = normals(HV, p['headt'])[vi]; S_['extra']['lid'] = HL[vi]
# where his lips meet lies a narrow band, so that there is one clean line and no gorge: seen from the front, where the skin lies deepest between them, and a little before it
q_ = p['ict']; f_ = p['headt'][(np.abs(q_[p['headt']][:, :, 0]).max(1) < 3) & (q_[p['headt']][:, :, 2].min(1) > 8.5)]; z_, t_, _ = raster(np.c_[(q_[:, 0] + 3) * 100, (-q_[:, 1] - 3) * 100, -q_[:, 2]], f_.astype(np.int32), 150, 600); xs_ = np.linspace(-2.45, 2.45, 50); mid_ = np.interp(xs_, [-2.4, -1, 1, 2.4], [-3.88, -3.68, -3.72, -3.94]); lip_ = []
for x_, y_ in zip(xs_, mid_): c_ = -z_[:, int((x_ + 3) * 100)]; yy_ = -3 - np.arange(150) / 100; c_ = np.where((np.abs(yy_ - y_) < .14) & (c_ > 0), c_, 99); lip_.append((x_, yy_[c_.argmin()], c_.min()))
lip_ = np.array(lip_); lip_[:, 1:] = np.stack([np.polyval(np.polyfit(xs_, lip_[:, k], 8), xs_) for k in (1, 2)], 1); lip_[:, 2] += .03 + .09 * soft(2.4, 1.2, np.abs(xs_)); ends_ = soft(2.45, 1.9, np.abs(xs_))[:, None]; near_ = np.where((np.linalg.norm(q_ - [0, -3.7, 10.3], axis=1) < 4))[0]; AF = np.linalg.lstsq(np.c_[q_[near_], np.ones(len(near_))], HV[near_], rcond=None)[0]
m_ = m_lip = len(lip_); v_ = np.c_[np.r_[lip_ + ends_ * [0, .26, 0], lip_ - (.01 + .045 * ends_) * [0, 1, 0]], np.ones(2 * m_)] @ AF; k_ = np.arange(m_ - 1); more.append((v_, np.r_[np.c_[k_, k_ + 1, k_ + m_], np.c_[k_ + 1, k_ + m_ + 1, k_ + m_]], np.tile(fwd, (2 * m_, 1)), np.tile([.9, .92], (2 * m_, 1)), np.zeros((2 * m_, 3)))); lips_ = np.exp(-(((q_[:, 1] - np.interp(q_[:, 0], xs_, lip_[:, 1])) / .22) ** 2)) * (np.abs(q_[:, 0]) < 2.6) * (q_[:, 2] > 9)
for v_, t_, n_, uv_, l_ in more: S_['t'] = np.r_[S_['t'], t_ + len(S_['v'])]; S_['v'], S_['n'], S_['uv'], S_['tag'], S_['w'], S_['extra']['lid'] = [np.r_[x, y] for x, y in zip((S_['v'], S_['n'], S_['uv'], S_['tag'], S_['w'], S_['extra']['lid']), (v_, n_, uv_, np.zeros((len(v_), 2)), one(len(v_)), l_))]
m_ = len(balls[0][0]); part('eyes', np.concatenate([q[0] for q in balls]), np.concatenate([q[1] + k * m_ for k, q in enumerate(balls)]), one(m_ * 2), np.concatenate([np.c_[np.arccos(np.clip(p['eyed'][:, 2], -1, 1)) * 100, np.full(m_, k)] for k in range(2)]), None, np.concatenate([q[2] for q in balls]))
cn = unit(p['cap'] - p['skull']); part('hair', p['cap'], p['capt'], one(len(p['cap'])), np.zeros((len(p['cap']), 2)), None, normals(p['cap'].astype(float), p['capt'])); parts['hair']['tangent'] = p['comb']; parts['hair']['tag'] = np.stack([p['long'] / 20, p['grey']], 1); parts['hair']['uv'] = np.stack([p['edge'] * 10, p['edge'] * 0], 1)
for k in ('jacket', 'trousers', 'shirt', 'tie', 'horn'): part(k, c[k + '_v'], c[k + '_t'], c[k + '_w'], c[k + '_uv'], c[k + '_tag'], c[k + '_n'])
part('shoes', s['v'], s['t'], s['w'], s['uv'], np.stack([s['sock'], np.zeros(len(s['sock']))], 1))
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
big = [(parts[k]['v'], parts[k]['t']) for k in ('skin', 'hair', 'jacket', 'trousers', 'shirt', 'shoes')] + [box(-225, 225, SEAT - 60, SEAT - 3, 870, 1290)]
ND = int(os.environ.get('RAYS', 220))
for k in ('jacket', 'trousers', 'shirt', 'tie', 'horn', 'shoes'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], big, 4., 4.5, ND, 1.5)
# the light is counted in rays and differs a little from point to point: on white linen that looks like stains. Evened out over what lies close and faces the same way
for k, far_ in (('shirt', 15.), ('jacket', 7.), ('trousers', 7.), ('tie', 4.)):
    q = parts[k]; near_ = cKDTree(q['v'])
    for r_ in range(3 if k == 'shirt' else 1):
        d_, i_ = near_.query(q['v'], k=110 if k == 'shirt' else 24, distance_upper_bound=far_); w_ = np.isfinite(d_) * np.exp(-(np.minimum(d_, 99) / far_ * 1.6) ** 2); i_ = np.where(i_ < len(q['v']), i_, 0); w_ = w_ * np.clip((q['n'][i_] * q['n'][:, None]).sum(2) * 2 - .8, 0, 1) + 1e-9
        if k == 'shirt' and not r_: a_ = np.where(w_ > .15, q['ao'][i_], np.nan); a_[:, 0] = q['ao']; q['ao'] = np.nanpercentile(a_, 62, axis=1)
        else: q['ao'] = (q['ao'][i_] * w_).sum(1) / w_.sum(1)
near = [(parts[k]['v'], parts[k]['t']) for k in ('skin', 'hair', 'shirt', 'tie')] + [(parts['jacket']['v'], parts['jacket']['t'])]; top = parts['jacket']['v'][:, 1].max()
jt = parts['jacket']['t']; jk = jt[(parts['jacket']['v'][jt][:, :, 2].min(1) < 900) & (parts['jacket']['v'][jt][:, :, 1].max(1) > 120)]; near[-1] = (parts['jacket']['v'], jk)
near[1] = near[0]
for k in ('skin', 'hair', 'eyes'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near, 1.6, 2.2, ND, .8)
parts['eyes']['ao'] = parts['eyes']['ao'] ** .7
# down his neck into the collar it gets dark evenly
k_ = len(vi); a_ = np.bincount(vi, parts['skin']['ao'][:k_], len(p['head'])) / np.maximum(np.bincount(vi, minlength=len(p['head'])), 1); W_ = around(p['headt'], len(a_)); low_ = soft(-8.5, -11., p['mean'][:, 1]) * .9
for _ in range(60): a_ = a_ + low_ * (W_ @ a_ - a_)
parts['skin']['ao'][:k_] = np.maximum(a_[vi], np.maximum(.10 * low_[vi], .42 * lips_[vi])); parts['skin']['ao'][-2 * m_lip:] = .5
L = p['locks']; KIND = p['kind']; sel = np.argsort(KIND, kind='stable'); L, KIND = L[sel], KIND[sel]; o = unit(L - p['skull']); la = sky(L.reshape(-1, 3), o.reshape(-1, 3), [near[0], (parts['hair']['v'], parts['hair']['t']), near[-1]], 2., 7., max(60, ND // 3), 1.).reshape(L.shape[:2]); hd = np.linalg.norm(L - p['skull'], axis=2); ct = cKDTree(unit(p['cap'] - p['skull'])); base = np.linalg.norm(p['cap'] - p['skull'], axis=1)[ct.query(o.reshape(-1, 3))[1]].reshape(L.shape[:2]); deep = np.clip((hd - base + 1.5) / 5.5, 0, 1); lit = np.where(KIND[:, None] < 1, la * (.35 + .65 * deep), np.where(KIND[:, None] == 1, .8, .9))
# ---- mouth
ict = p['ict']; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; mean = p['mean']; mv = np.load(WORK + 'head.npz')['mean']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near_ = cKDTree(mv); lipv = lambda *q: p['head'][near_.query(MV[[ix[a] for a in q]])[1]].mean(0); groove = lipv(81, 178, 80, 88); side = np.array([1., 0, 0]); mouth = groove + fwd * 5.5 + side * 0; print('mouth', mouth.round(1), 'face', fwd.round(3), 'eyes', E.mean(0).round())
# ---- write
STEP = .04; blob = bytearray(); js = []
def put(a, al=4):
    while len(blob) % al: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def four(W): W = W / W.sum(1, keepdims=True); k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); r = 255 - q.sum(1); q[:, 0] += r; k = np.where(q == 0, 0, k); return k.astype(np.uint8), q.astype(np.uint8)
for k, a in parts.items():
    if k == 'shoes': continue  # only there for the shade they give
    used, inv = np.unique(a['t'], return_inverse=True); T = inv.reshape(-1, 3); m = len(used); bi, bw = four(a['w'][used]); uv = a['uv'][used]; uv = np.clip(uv * 65535, 0, 65535) if a['code'] == 'unit' else np.clip((uv + 1000) * 10, 0, 65535); tag = np.c_[np.clip(a['ao'][used], 0, 1), np.clip(a['tag'][used], 0, 1)]; j = dict(name=k, verts=m, index=T.size, pos=put(np.round(a['v'][used] / STEP).astype('<i2')), nor=put(np.round(unit(a['n'][used]) * 127).astype(np.int8)), uv=put(np.round(uv).astype('<u2')), tag=put(np.round(tag * 255).astype(np.uint8)), bone=put(bi), weight=put(bw), ix=put(T.astype('<u2' if m < 65536 else '<u4')))
    if 'lid' in a['extra']: j['lid'] = put(np.clip(np.round(a['extra']['lid'][used] / .1), -127, 127).astype(np.int8))
    if 'tangent' in a: j['tan'] = put(np.round(unit(a['tangent'][used]) * 127).astype(np.int8))
    js.append(j); print(k, m, T.size // 3)
locks = dict(count=[int((KIND == k).sum()) for k in range(4)], points=L.shape[1], pos=put(np.round(L / STEP).astype('<i2')), lit=put(np.round(np.clip(lit, 0, 1) * 255).astype(np.uint8)))
r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).ravel()]; W1 = b['wrist'] * K
man = dict(step=STEP, seat=round(SEAT, 2), bench=1076, bones=[dict(name=str(nm), parent=int(bd.par[i]), at=r3(J[i])) for i, nm in enumerate(name)], wrist=dict(L=r3(W1[0]), R=r3(W1[1])), knee=dict(L=[-.62, 1, -.6], R=[.68, 1, -.6]), mouth=r3(mouth), face=r3(fwd), skull=r3(p['skull']), eyes=[r3(e) for e in E], locks=locks, parts=js)
os.makedirs(OUT, exist_ok=True); open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob); print('man.bin', len(blob))
q = [cv2.IMWRITE_WEBP_QUALITY]; fa = cv2.imread(WORK + 'face.png'); cv2.imwrite(OUT + 'face.webp', fa, q + [82]); cv2.imwrite(OUT + 'relief.webp', cv2.imread(WORK + 'face_n.png'), q + [86]); cv2.imwrite(OUT + 'shine.webp', cv2.imread(WORK + 'face_r.png'), q + [80])
for f in ('suit.webp', 'shoes.webp'):
    if os.path.exists(OUT + f): os.remove(OUT + f)
print({f: os.path.getsize(OUT + f) for f in os.listdir(OUT)})
