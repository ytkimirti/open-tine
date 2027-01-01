"""Works out how much light reaches every point and packs the figure for the page. -> static/pianist/"""
from common import *; import json, struct, cv2, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/rachmaninoff') + '/'; K = bd.K; b, p, c, s = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes', 'shoes')]; name = list(b['name']); n = len(name); HB = name.index('head'); one = lambda k: np.eye(n)[np.full(k, HB)]
R1, P1 = bd.pose(1.); P1 = P1 * K; J = P1.copy(); T1 = P1 - np.einsum('bij,bj->bi', R1, b['A0'] * K); RH = R1[HB]; fwd, upw = RH @ [0, 0, -1.], RH @ [0, 1., 0]; SEAT = float(np.load(WORK + 'trousers.npz')['seat']) * K
# from his own measure to life
p, c, s = [{k: a[k] * (K if k in scaled or k.endswith('_v') else 1) for k in a.files} for a, scaled in ((p, ('head', 'lid', 'round', 'eyec', 'eyer', 'locks', 'cap', 'skull')), (c, ()), (s, ('v',)))]
# ---- parts: points, triangles, weights, uv, tag (light is put in later), normals
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, code='mm', extra=None): parts[k] = dict(v=np.asarray(V, float), t=np.asarray(T), w=np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(np.asarray(V, float), np.asarray(T)) if N is None else np.asarray(N, float), code=code, extra=extra or {})
# skin: a point for every pair of place and paint; what is deep in the collar of the shirt is left out
NB, NU, _ = bd.neck_frame(); NB = NB * K; hid = ((p['head'] - NB) @ NU)[p['headt']].max(1) < 6; p['headt'], p['headtu'] = p['headt'][~hid], p['headtu'][~hid]
key = p['headt'].astype('i8').ravel() * len(p['headuv']) + p['headtu'].ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; HN = normals(p['head'].astype(float), p['headt']); part('skin', p['head'][vi], inv.reshape(-1, 3), p['headw'][vi], UV[ti], None, HN[vi], 'unit', dict(lid=p['lid'][vi] * 1.0))
# eyeballs: as large as the lids let them be
E = p['eyec']; lidv = p['head']; ev, et, en, eu = [], [], [], []; rim = lidv[(np.linalg.norm(p['lid'], axis=1) > 2.5)]
for k, e in enumerate(E):
    r0 = 12.4; ctr = e + fwd * 3.0; near = lidv[np.linalg.norm(lidv - ctr, axis=1) < 22]; dd = np.linalg.norm(near - ctr, axis=1); aim = unit(near - ctr) @ fwd; r = min(r0, np.percentile(dd[aim > .55], 1.) - .15); print('eye', k, 'radius', round(r, 2)); d = p['eyed']; look = unit(np.array([0, -.90, -.44])); x = unit(np.cross([0, 0, 1.], look)) if False else np.array([1., 0, 0]); y = np.cross(look, x); D = d @ np.stack([x, y, look]); bul = p['eyer'] / p['eyer'][-1]; V = ctr + D * (r * bul)[:, None]; T = p['eyet']; cr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (cr * (V[T[:, 0]] - ctr)).sum() > 0 else T[:, ::-1]; ev.append(V); et.append(T + k * len(V)); en.append(D); eu.append(np.c_[np.arccos(np.clip(d[:, 2], -1, 1)) * 100, np.full(len(d), k)])
part('eyes', np.concatenate(ev), np.concatenate(et), one(len(ev[0]) * 2), np.concatenate(eu), None, np.concatenate(en))
cn = unit(p['cap'] - p['skull']); part('hair', p['cap'], p['capt'], one(len(p['cap'])), np.zeros((len(p['cap']), 2)), None, normals(p['cap'].astype(float), p['capt'])); parts['hair']['tangent'] = p['comb']; parts['hair']['tag'] = np.stack([p['long'] / 12.75, p['grey']], 1); parts['hair']['uv'] = np.stack([p['edge'] * 10, p['edge'] * 0], 1)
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
near = [(parts[k]['v'], parts[k]['t']) for k in ('skin', 'hair', 'shirt', 'tie')] + [(parts['jacket']['v'], parts['jacket']['t'])]; top = parts['jacket']['v'][:, 1].max()
jt = parts['jacket']['t']; jk = jt[(parts['jacket']['v'][jt][:, :, 2].min(1) < 900) & (parts['jacket']['v'][jt][:, :, 1].max(1) > 120)]; near[-1] = (parts['jacket']['v'], jk)
near[1] = near[0]
for k in ('skin', 'hair', 'eyes'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near, 1.6, 2.2, ND, .8)
L = p['locks']; KIND = p['kind']; sel = np.argsort(KIND, kind='stable'); L, KIND = L[sel], KIND[sel]; o = unit(L - p['skull']); la = sky(L.reshape(-1, 3), o.reshape(-1, 3), [near[0], (parts['hair']['v'], parts['hair']['t']), near[-1]], 2., 7., max(60, ND // 3), 1.).reshape(L.shape[:2]); hd = np.linalg.norm(L - p['skull'], axis=2); ct = cKDTree(unit(p['cap'] - p['skull'])); base = np.linalg.norm(p['cap'] - p['skull'], axis=1)[ct.query(o.reshape(-1, 3))[1]].reshape(L.shape[:2]); deep = np.clip((hd - base + 1.5) / 5.5, 0, 1); lit = np.where(KIND[:, None] < 1, la * (.35 + .65 * deep), np.where(KIND[:, None] == 1, .8, .9))
# ---- mouth and cigarette
ict = p['ict']; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']; mean = p['mean']; mv = np.load(WORK + 'head.npz')['mean']; import pickle; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v']; near_ = cKDTree(mv); lipv = lambda *q: p['head'][near_.query(MV[[ix[a] for a in q]])[1]].mean(0); groove = lipv(81, 178, 80, 88); side = np.array([1., 0, 0]); mouth = groove + fwd * 5.5 + side * 0; along = unit(side * .44 + fwd * .87 - upw * .20); tip = mouth + along * 65; print('mouth', mouth.round(1), 'face', fwd.round(3), 'along', along.round(3), 'eyes', E.mean(0).round())
# ---- how far every place round his head is from it, for the smoke
A = np.array([-150., 1650, -230]); step = 15.; size = np.array([21, 26, 26]); g = np.stack(np.meshgrid(*[A[k] + step * np.arange(size[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3); q = g @ RH.T + T1[HB]; SV = np.r_[p['head'], p['cap'] + 7. * normals(p['cap'].astype(float), p['capt'])].astype(float); ST = np.r_[p['headt'], p['capt'] + len(p['head'])].astype(np.int32)
# a place is outside of him if it can be seen from somewhere; how far it is, is counted from what can be seen of him
out_, seen_ = np.zeros(len(q), bool), np.zeros(len(ST), bool)
for k in range(80):
    e_ = 1 - 1.3 * (k + .5) / 80; a_ = np.pi * (1 + 5 ** .5) * (k + .5); dr = RH @ np.array([np.cos(a_) * np.sqrt(1 - e_ * e_), e_, np.sin(a_) * np.sqrt(1 - e_ * e_)]); x_ = unit(np.cross(dr, [.3, .9, .2])); M_ = np.stack([x_, np.cross(dr, x_), -dr], 1); P_, Q_ = SV @ M_, q @ M_; lo = P_[:, :2].min(0) - 4; S_ = np.ceil((P_[:, :2].max(0) - lo) / 2).astype(int) + 3; dep, id_, _ = raster(np.c_[(P_[:, :2] - lo) / 2, P_[:, 2]], ST, S_[1], S_[0]); seen_[id_[id_ >= 0]] = True
    c_ = np.floor((Q_[:, :2] - lo) / 2).astype(int); in_ = (c_ >= 0).all(1) & (c_ < S_).all(1); c_ = np.clip(c_, 0, S_ - 1); out_ |= ~in_ | (id_[c_[:, 1], c_[:, 0]] < 0) | (Q_[:, 2] < dep[c_[:, 1], c_[:, 0]] - .5)
d = cKDTree(SV[np.unique(ST[seen_])]).query(q)[0]; from scipy.ndimage import gaussian_filter; air = np.clip(np.round(gaussian_filter((np.where(out_, 1, -1) * d).reshape(size), .6).ravel() * 2), -127, 127).astype(np.int8); into = np.c_[RH.T, -RH.T @ T1[HB]]
# ---- write
STEP = .04; blob = bytearray(); js = []
def put(a, al=4):
    while len(blob) % al: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def four(W): W = W / W.sum(1, keepdims=True); k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); r = 255 - q.sum(1); q[:, 0] += r; k = np.where(q == 0, 0, k); return k.astype(np.uint8), q.astype(np.uint8)
for k, a in parts.items():
    used, inv = np.unique(a['t'], return_inverse=True); T = inv.reshape(-1, 3); m = len(used); bi, bw = four(a['w'][used]); uv = a['uv'][used]; uv = np.clip(uv * 65535, 0, 65535) if a['code'] == 'unit' else np.clip((uv + 1000) * 10, 0, 65535); tag = np.c_[np.clip(a['ao'][used], 0, 1), np.clip(a['tag'][used], 0, 1)]; j = dict(name=k, verts=m, index=T.size, pos=put(np.round(a['v'][used] / STEP).astype('<i2')), nor=put(np.round(unit(a['n'][used]) * 127).astype(np.int8)), uv=put(np.round(uv).astype('<u2')), tag=put(np.round(tag * 255).astype(np.uint8)), bone=put(bi), weight=put(bw), ix=put(T.astype('<u2' if m < 65536 else '<u4')))
    if 'lid' in a['extra']: j['lid'] = put(np.clip(np.round(a['extra']['lid'][used] / .1), -127, 127).astype(np.int8))
    if 'tangent' in a: j['tan'] = put(np.round(unit(a['tangent'][used]) * 127).astype(np.int8))
    js.append(j); print(k, m, T.size // 3)
locks = dict(count=[int((KIND == k).sum()) for k in range(4)], points=L.shape[1], pos=put(np.round(L / STEP).astype('<i2')), lit=put(np.round(np.clip(lit, 0, 1) * 255).astype(np.uint8)))
r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).ravel()]; W1 = b['wrist'] * K
man = dict(step=STEP, seat=round(SEAT, 2), bench=1076, bones=[dict(name=str(nm), parent=int(bd.par[i]), at=r3(J[i])) for i, nm in enumerate(name)], wrist=dict(L=r3(W1[0]), R=r3(W1[1])), knee=dict(L=[-.35, 1, -.6], R=[.18, 1, -.6]), tip=r3(tip), mouth=r3(mouth), along=r3(along), face=r3(fwd), skull=r3(p['skull']), eyes=[r3(e) for e in E], locks=locks, air=dict(at=r3(A), step=step, size=[int(x) for x in size], data=put(air), into=r3(into)), parts=js)
os.makedirs(OUT, exist_ok=True); open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob); print('man.bin', len(blob))
q = [cv2.IMWRITE_WEBP_QUALITY]; fa = cv2.imread(WORK + 'face.png'); cv2.imwrite(OUT + 'face.webp', fa, q + [82]); cv2.imwrite(OUT + 'relief.webp', cv2.imread(WORK + 'face_n.png'), q + [86]); cv2.imwrite(OUT + 'shine.webp', cv2.imread(WORK + 'face_r.png'), q + [80])
for f in ('suit.webp', 'shoes.webp'):
    if os.path.exists(OUT + f): os.remove(OUT + f)
print({f: os.path.getsize(OUT + f) for f in os.listdir(OUT)})
