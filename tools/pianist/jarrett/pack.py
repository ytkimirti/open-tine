"""Works out how much light reaches every point, turns the other poses of his clothes into shapes the page can blend, and packs him. -> static/pianist/jarrett/"""
from common import *; import json, cv2, body as bd; from scipy.spatial import cKDTree
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/pianist/jarrett') + '/'; b, p, c = [np.load(WORK + n + '.npz') for n in ('body', 'person', 'clothes')]; name = list(b['name']); n = len(name); HB = name.index('head'); RT = {q: bd.turns(q) for q in bd.POSES}; RS, TS = RT['sit']; J = bd.pose('sit')[1]; RH = RS[HB]; SEAT = float(np.load(WORK + 'jeans.npz')['seat']); fwd = RH @ [0, 0, -1.]; STEP = .04
parts = {}
def part(k, V, T, W, uv, tag=None, N=None, unit_=False, shapes=None): V = np.asarray(V, float); T = np.asarray(T); parts[k] = dict(v=V, t=T, w=None if W is None else np.asarray(W, float), uv=np.asarray(uv, float), tag=np.zeros((len(V), 2)) if tag is None else np.asarray(tag, float), n=normals(V, T) if N is None else np.asarray(N, float), unit=unit_, shapes=shapes or {})
# ---- skin: a point for every pair of place and paint; the chest hangs on with a field of its own
key = p['headt'].astype('i8').ravel() * len(p['headuv']) + p['headtu'].ravel(); u, inv = np.unique(key, return_inverse=True); vi, ti = u // len(p['headuv']), u % len(p['headuv']); UV = np.load(WORK + 'skin.npz')['uv']; H = p['head'].astype(float); HN = normals(H, p['headt']); ch = p['chest'].astype(float); CN = normals(ch, p['chestt']); pad = lambda a: np.r_[a, np.zeros((len(ch), 3))]
part('skin', np.r_[H[vi], ch], np.r_[inv.reshape(-1, 3), p['chestt'] + len(vi)], np.r_[p['headw'][vi], p['chestw']], np.r_[UV[ti], p['chestuv']], None, np.r_[HN[vi], CN], True, {k: (pad(p[k][vi]), pad((normals(H + p[k], p['headt']) - HN)[vi])) for k in ('frown', 'sing', 'wince')}); parts['skin']['lid'] = pad(p['lid'][vi])
part('eyes', p['eyes'], p['eyest'], None, p['eyesuv'], None, p['eyesn'])
MN = normals(p['mouth'].astype(float), p['moutht']); part('mouth', p['mouth'], p['moutht'], None, np.zeros((len(p['mouth']), 2)), np.stack([p['mouthk'] / 2., np.zeros(len(p['mouthk']))], 1), MN, False, {k: (p['m' + k], normals(p['mouth'] + p['m' + k], p['moutht']) - MN) for k in ('sing', 'wince')})
part('hair', p['core'], p['coret'], None, np.zeros((len(p['core']), 2)), None, p['coren'])
# ---- clothes. What hangs differently in another pose is told as it would lie before the bones carry it there
def four(W): W = W / W.sum(1, keepdims=True); k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); r = 255 - q.sum(1); q[:, 0] += r; k = np.where(q == 0, 0, k); return k.astype(np.uint8), q.astype(np.uint8)
def unbent(W, q, V, N): k, w = four(W); A = RT[q][0] @ RS.transpose(0, 2, 1); t = RT[q][1] - np.einsum('bij,bj->bi', A, TS); w = w / 255.; M = np.einsum('vk,vkij->vij', w, A[k]); d = np.einsum('vk,vkj->vj', w, t[k]); I = np.linalg.inv(M); return np.einsum('vij,vj->vi', I, V - d), unit(np.einsum('vji,vj->vi', M, N))
for k in ('shirt', 'collar', 'studs', 'jeans', 'belt', 'buckle'):
    V, N, W = c[k + '_v_sit'], c[k + '_n_sit'], c[k + '_w'].astype(float); sh = {}
    for q in ('dive', 'back', 'rise', 'stand'):
        if f'{k}_v_{q}' in c.files: v_, n_ = unbent(W, q, c[f'{k}_v_{q}'], c[f'{k}_n_{q}']); sh[q] = (v_ - V, n_ - N); print(k, q, 'moves at most', np.abs(v_ - V).max().round(1), '99%', np.percentile(np.linalg.norm(v_ - V, axis=1), 99).round(1))
    part(k, V, c[k + '_t'], W, c[k + '_uv'], c[k + '_tag'], N, False, sh)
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
g = lambda *k: [(parts[x]['v'], parts[x]['t']) for x in k]; big = g('skin', 'hair', 'shirt', 'collar', 'jeans', 'belt') + [box(-318, 318, SEAT - 110, SEAT - 3, 800, 1170)]; ND = int(os.environ.get('RAYS', 220))
for k in ('shirt', 'collar', 'studs', 'jeans', 'belt', 'buckle'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], big, 4., 4.5, ND, 1.5)
parts['jeans']['up'] = sky(c['jeans_v_stand'], c['jeans_n_stand'], [(c['jeans_v_stand'], c['jeans_t']), box(-318, 318, SEAT - 110, SEAT - 3, 800, 1170)], 4., 4.5, ND, 1.5)  # and on the jeans when he stands
jt = parts['shirt']['t']; near = g('skin', 'hair', 'collar') + [(parts['shirt']['v'], jt[(parts['shirt']['v'][jt][:, :, 1].max(1) > 120)])]
# his lids mostly show when they are shut, and the page turns no normals for them: they are lit as they lie then
k_ = parts['skin']; go_ = np.linalg.norm(k_['lid'], axis=1); m_ = len(vi); shut_ = np.zeros((m_, 3)); shut_[:] = normals(H + p['lid'], p['headt'])[vi]; on_ = np.clip(go_[:m_] / 4, 0, 1)[:, None] * .8; k_['n'] = np.asarray(k_['n'], float).copy(); k_['n'][:m_] = unit(k_['n'][:m_] * (1 - on_) + shut_ * on_)
for k in ('skin', 'hair', 'eyes', 'mouth'): parts[k]['ao'] = sky(parts[k]['v'], parts[k]['n'], near, 1.6, 2.2, ND, .8)
parts['skin']['ao'] = parts['skin']['ao'] ** .62  # light skin lights itself: under his jaw and hair it is never as dark as the sky above it says
parts['skin']['ao'] = np.maximum(parts['skin']['ao'], .74 * np.clip(go_ / 4, 0, 1))
tip = p['leaf'] + p['up'] * p['size'][:, 1:] * .6; leaflit = sky(tip, unit(tip - p['skull']), near, 2.5, 6., max(60, ND // 2), 1.)
mid = p['hairs'][:, 0, 2]; hn = HN[cKDTree(H).query(mid)[1]]; hairlit = sky(mid, hn, near, 2., 5., max(60, ND // 3), 1.)
# ---- write
blob = bytearray(); js = []
def put(a, al=4):
    while len(blob) % al: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
i2 = lambda a: np.clip(np.round(a / STEP), -32767, 32767).astype('<i2'); i1 = lambda a, s=127.: np.clip(np.round(a * s), -127, 127).astype(np.int8); u1 = lambda a, s=255.: np.clip(np.round(a * s), 0, 255).astype(np.uint8)
for k, a in parts.items():
    used, inv = np.unique(a['t'], return_inverse=True); T = inv.reshape(-1, 3); m = len(used); uv = a['uv'][used]; uv = np.clip(uv * 65535, 0, 65535) if a['unit'] else np.clip((uv + 1000) * 10, 0, 65535); j = dict(name=k, verts=m, index=T.size, pos=put(i2(a['v'][used])), nor=put(i1(unit(a['n'][used]))), uv=put(np.round(uv).astype('<u2')), tag=put(np.c_[u1(a['ao'][used]), u1(a['tag'][used])])); j['ix'] = put(T.astype('<u2' if m < 65536 else '<u4'))
    if a['w'] is None: j['on'] = 'head'
    else: bi, bw = four(a['w'][used]); j['bone'] = put(bi); j['weight'] = put(bw)
    if 'up' in a: j['up'] = put(u1(a['up'][used]))
    if 'lid' in a: j['lid'] = put(i1(a['lid'][used], 10))
    if a['shapes']: j['shapes'] = {q: dict(pos=put(i2(dv[used])), nor=put(i1(dn[used], 63.))) for q, (dv, dn) in a['shapes'].items()}
    js.append(j); print(k, m, T.size // 3, 'light', a['ao'].mean().round(2))
m = len(p['leaf']); leaf = np.zeros(m, dtype=[('at', '<i2', 3), ('up', 'i1', 3), ('side', 'i1', 3), ('size', 'u1', 2), ('tile', 'u1'), ('bent', 'i1'), ('edge', 'u1'), ('lit', 'u1')]); leaf['at'] = i2(p['leaf']); leaf['up'] = i1(p['up']); leaf['side'] = i1(p['side']); leaf['size'] = u1(p['size'], 8.); leaf['tile'] = p['tile']; leaf['bent'] = i1(p['bent'], 100); leaf['edge'] = u1(p['edge'], 4.); leaf['lit'] = u1(leaflit)
hs = p['hairs']; hairs = dict(count=[int((p['kind'] == k).sum()) for k in range(5)], points=hs.shape[2], states=['frown', 'sing', 'wince', 'lid'], pos=put(i2(hs[:, 0])), to=put(i1(hs[:, 1:] - hs[:, :1], 8.)), lit=put(u1(hairlit))); print('hairs move', np.abs(hs[:, 1:] - hs[:, :1]).max().round(1))
r3 = lambda a: [round(float(x), 3) for x in np.asarray(a).ravel()]; W1 = b['wrist']; lips = (p['ict'][:, 2] > 10.5) & (np.abs(p['mean'][:, 0]) < 1) & (np.abs(p['mean'][:, 1] + 3.3) < .5)
man = dict(step=STEP, seat=round(SEAT, 2), bench=985, bones=[dict(name=str(nm), parent=int(bd.par[i]), at=r3(J[i])) for i, nm in enumerate(name)], wrist=dict(L=r3(W1[0]), R=r3(W1[1])), knee=dict(L=r3(bd.POSES['sit']['k'][0]), R=r3(bd.POSES['sit']['k'][1])), mouth=r3(H[lips].mean(0)), face=r3(fwd), skull=r3(p['skull']), eyes=[r3(e) for e in p['eyec']], parts=js, leaves=dict(count=m, size=leaf.itemsize, pos=put(leaf)), whiskers=hairs)
os.makedirs(OUT, exist_ok=True); open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob); print('man.bin', len(blob))
q = [cv2.IMWRITE_WEBP_QUALITY]; cv2.imwrite(OUT + 'face.webp', cv2.imread(WORK + 'face.png'), q + [84]); cv2.imwrite(OUT + 'relief.webp', cv2.imread(WORK + 'face_n.png'), q + [86]); cv2.imwrite(OUT + 'shine.webp', cv2.imread(WORK + 'face_r.png'), q + [80]); cv2.imwrite(OUT + 'curls.webp', cv2.imread(WORK + 'curls.png'), q + [88]); print({f: os.path.getsize(OUT + f) for f in sorted(os.listdir(OUT))})
# ---- how far each pose is from the seated one, as the page turns his bones, and how his limbs are bent in each: for src/scene/men/jarrett.ts
LEAN = bd.LEANS; rel = {}
an = lambda a, b_: float(np.degrees(np.arccos(np.clip(unit(a) @ unit(b_), -1, 1)))); I = name.index; f2 = lambda a: [round(float(x), 2) for x in a]
for q in bd.POSES:
    d = bd.POSES[q]['lean'] - bd.POSES['sit']['lean']; P_ = bd.pose(q)[1]; w_ = bd.POSES[q]['w']; rel[q] = dict(shift=f2(P_[0] - J[0]), nod=f2(np.r_[-d[0], -(d[1:] - d[:-1])]), clav=f2(bd.POSES[q]['c'] - bd.POSES['sit']['c']), foot=f2(bd.POSES[q]['a'][0]), knee=[f2(x) for x in bd.POSES[q]['k']], elbow=round(np.mean([an(P_[I('lowerarm01.' + s)] - P_[I('upperarm01.' + s)], w_[k] - P_[I('lowerarm01.' + s)]) for k, s in enumerate('LR')]), 1), spine=round(float(bd.POSES[q]['lean'][5] - bd.POSES[q]['lean'][0]), 1))
ts = os.path.normpath(OUT + '../../../src/scene/men/jarrett-body.ts')
open(ts, 'w').write("// Written by tools/pianist/jarrett/pack.py: his bones as they lie in his file, and how far the poses his clothes were tried on in are from the seated one. `nod` goes from the hips up to the head, in degrees, each against the bone below.\nexport const SPINE = " + json.dumps(list(LEAN)).replace('"', "'") + ";\nexport const AT: Record<string, [number, number, number]> = { " + ', '.join(f"'{nm}': {json.dumps(f2(J[i]))}" for i, nm in enumerate(name)) + " };\nexport const WRIST = { L: " + json.dumps(f2(W1[0])) + ", R: " + json.dumps(f2(W1[1])) + " };\n/** The middle of his skull. */\nexport const SKULL: [number, number, number] = " + json.dumps(f2(p['skull'])) + ";\nexport type Shape = { shift: number[]; nod: number[]; clav: number[]; foot: number[]; knee: number[][]; elbow: number; spine: number };\nexport const POSES: Record<'" + "' | '".join(rel) + "', Shape> = {\n" + ''.join(f"  {q}: {{ " + ', '.join(f"{k}: {json.dumps(v)}" for k, v in o.items()) + " },\n" for q, o in rel.items()) + "};\n")
