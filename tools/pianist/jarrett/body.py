"""The body under the clothes: MakeHuman's CC0 mesh as a slim, wiry man of 1.75 m, and the poses his clothes are tried on in: standing, seated as in the picture of 1975 (the pose everything is stored in), diving to the keys, thrown back, hips off the bench, and standing over the keys. Nobody sees it. His frame: millimetres, x to his right, y up, z towards his back. -> body.npz"""
from common import *
V, _, F, _ = obj(MH + '3dobjs/base.obj', 'body'); sk = json.load(open(MH + 'rigs/default.mhskel')); wt = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
def target(name, k):
    for l in open(MH + 'targets/' + name + '.target'):
        if l[0] not in '#\n': i, x, y, z = l.split(); V[int(i)] += k * np.array([float(x), float(y), float(z)])
target('macrodetails/caucasian-male-young', 1.)
for m, w in (('averagemuscle-minweight', .45), ('maxmuscle-minweight', .30), ('averagemuscle-averageweight', .25)): target('macrodetails/universal-male-young-' + m, w)
for n, k in (('hip/hip-scale-horiz-decr', .35), ('torso/torso-vshape-incr', .25), ('neck/neck-scale-vert-incr', .15)): target(n, k)
V[:, 0] *= -1; V[:, 2] *= -1; body = np.unique(np.concatenate([np.array(f) for f in F])); V[:, 1] -= V[body, 1].min(); V *= 1750 / V[body, 1].max()
J = lambda n: V[sk['joints'][n]].mean(0); head = lambda b: J(sk['bones'][b]['head'])
BONES = [('root', None), ('spine05', 'root'), ('spine04', 'spine05'), ('spine03', 'spine04'), ('spine02', 'spine03'), ('spine01', 'spine02'), ('neck01', 'spine01'), ('neck02', 'neck01'), ('head', 'neck02')]
for s in 'LR': BONES += [(f'clavicle.{s}', 'spine01'), (f'upperarm01.{s}', f'clavicle.{s}'), (f'lowerarm01.{s}', f'upperarm01.{s}'), (f'upperleg01.{s}', 'root'), (f'lowerleg01.{s}', f'upperleg01.{s}'), (f'foot.{s}', f'lowerleg01.{s}')]
name = [b for b, _ in BONES]; par = [name.index(p) if p else -1 for _, p in BONES]; A0 = np.array([head(b) for b in name]); W0 = {s: head('wrist.' + s) for s in 'LR'}
def mine(b):
    s = b[-2:] if b[-2:] in ('.L', '.R') else ''; c = b[:-2] if s else b
    if b in name: return b
    for k, to in (('pelvis', 'root'), ('spec', 'head'), ('breast', 'spine02'), ('shoulder', 'clavicle' + s), ('upperarm', 'upperarm01' + s), ('lowerarm', 'lowerarm01' + s), ('wrist', 'lowerarm01' + s), ('metacarpal', 'lowerarm01' + s), ('finger', 'lowerarm01' + s), ('upperleg', 'upperleg01' + s), ('lowerleg', 'lowerleg01' + s), ('foot', 'foot' + s), ('toe', 'foot' + s), ('neck', 'neck02')):
        if c.startswith(k): return to
    return 'head'
W = np.zeros((len(V), len(name)))
for b, l in wt.items():
    k = name.index(mine(b))
    for i, w in l: W[i, k] += w
W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True)
LEANS = ('root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'head'); FLOOR = -588.
MID = (A0[name.index('upperleg01.L')] + A0[name.index('upperleg01.R')]) / 2
def P_(lean, hip, wl=(-172., 90, 642), wr=(172., 90, 642), al=(-112., FLOOR, 640), ar=(70., FLOOR, 478), kl=(-.34, 1, -.6), kr=(.24, 1, -.6), elbow=(.42, -1, .1), clav=(14, -3)): return dict(lean=np.array(lean, float), hip=np.array(hip, float), w=np.array([wl, wr], float), a=np.array([al, ar], float), k=np.array([kl, kr], float), e=np.array(elbow, float), c=np.array(clav, float))
# how far each piece of the spine leans forward, degrees, against standing; where the middle of the hips is
POSES = dict(
    sit=P_((-14, -11, -6, 0, 9, 19, 28, 22, 2), (0, -112, 1046)),
    dive=P_((2, 10, 20, 32, 46, 62, 80, 86, 78), (0, -112, 1040), wl=(-196., 70, 566), wr=(196., 70, 566), elbow=(.8, -.7, .35)),
    back=P_((-26, -28, -29, -29, -26, -18, -10, -22, -50), (0, -114, 985), elbow=(.3, -1, .1), clav=(22, 0)),
    rise=P_((-13, -8, -2, 6, 16, 29, 45, 52, 44), (0, -10, 904), al=(-118., FLOOR, 690), kl=(-.24, .5, -1), kr=(.38, .5, -1), elbow=(.6, -1, .5)),
    stand=P_((-14, -9, -3, 5, 15, 27, 44, 56, 52), (0, 104, 912), al=(-120., FLOOR, 770), ar=(74., FLOOR, 520), kl=(-.2, .2, -1), kr=(.38, .2, -1), elbow=(.5, -1, .5)))
def joint(a, b, l1, l2, pole):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def between_poses(a, b, t): return {k: POSES[a][k] * (1 - t) + POSES[b][k] * t for k in POSES[a]}
def pose(q, t=1.):
    """turn and place of every bone. t: from standing with the arms out (0) to q (1)"""
    if isinstance(q, str): q = POSES[q]
    R = [None] * len(name); P = np.zeros((len(name), 3)); lean = {k: rot([1, 0, 0], -v * t) for k, v in zip(LEANS, q['lean'])}; hip = np.array([0, MID[1], MID[2] + 972]) * (1 - t) + q['hip'] * t; ends, knees = {}, {}
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = lean[b]; P[i] = hip + R[i] @ (A0[i] - MID); continue
        g = par[i]; P[i] = P[g] + R[g] @ (A0[i] - A0[g]); s = b[-1]; n = 0 if s == 'L' else 1; m = -1 if s == 'L' else 1
        if b in lean: R[i] = lean[b]
        elif b.startswith('clavicle'): R[i] = rot([0, 1, 0], m * q['c'][0] * t) @ rot([0, 0, 1], m * q['c'][1] * t) @ R[g]
        elif b.startswith('upperarm'): l = name.index('lowerarm01.' + s); e = joint(P[i], q['w'][n], np.linalg.norm(A0[l] - A0[i]), np.linalg.norm(W0[s] - A0[l]), q['e'] * [m, 1, 1]); R[i] = slerp(between(R[g] @ (A0[l] - A0[i]), e - P[i]), t) @ R[g]; ends[s] = e
        elif b.startswith('lowerarm'): a = R[g] @ (W0[s] - A0[i]); R[i] = slerp(between(a, q['w'][n] - ends[s]), t) @ R[g]
        elif b.startswith('upperleg'): k = name.index('lowerleg01.' + s); f = name.index('foot.' + s); e = joint(P[i], q['a'][n], np.linalg.norm(A0[k] - A0[i]), np.linalg.norm(A0[f] - A0[k]), q['k'][n]); R[i] = slerp(between(R[g] @ (A0[k] - A0[i]), e - P[i]), t) @ R[g]; knees[s] = e
        elif b.startswith('lowerleg'): f = name.index('foot.' + s); R[i] = slerp(between(R[g] @ (A0[f] - A0[i]), q['a'][n] - knees[s]), t) @ R[g]
        elif b.startswith('foot'): R[i] = np.eye(3)
    return np.array(R), P
GROUND = FLOOR - 108 + 4
def shoes(RT, out=3.):
    """points and normals of his shoes when he stands or sits like this, a little wider than they are; the left ones first, and how many those are"""
    d = json.load(open(WORK + 'shoes.json')); P, N = [], []
    for s, a in (('L', 10), ('R', -5)):
        k = name.index('foot.' + s); at = RT[0][k] @ A0[k] + RT[1][k]; c, n = np.cos(np.radians(a)), np.sin(np.radians(a)); M = np.array([[c, 0, n], [0, 1, 0], [-n, 0, c]]); q, m = np.array(d[s]['p']) @ M.T, np.array(d[s]['n']) @ M.T; k_ = (m[:, 1] > -.3) & (q[:, 1] < 4); q, m = q[k_], m[k_]; low = (q[:, 1] < -48) & (np.abs(m[:, 1]) < .6); side = unit(m[low] * [1, 0, 1]); q = np.r_[q] if not low.any() else np.concatenate([q] + [q[low] - [0, d_, 0] for d_ in (20, 40, 60, 85, 110)]); m = np.concatenate([m] + [side] * 5) if low.any() else m; P.append(at + q + m * out); N.append(m)  # without their soles, and going on downwards
    return np.concatenate(P), np.concatenate(N), len(P[0])
def turns(q, t=1.): R, P = pose(q, t); return R, P - np.einsum('bij,bj->bi', R, A0)
def carry(RT, X, w): return np.einsum('vb,vbi->vi', w, np.einsum('bij,vj->vbi', RT[0], X) + RT[1])
def scanned():
    """the forearm of the scanned hands, as far as it goes into his sleeves: a tube round each, standing, ring after ring from the wrist up"""
    d = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../static/hands') + '/'; n = json.load(open(d + 'hand.json'))['verts']; X = np.frombuffer(open(d + 'hand.bin', 'rb').read(), '<i2', n * 3).reshape(-1, 3) * .008; ARM = unit(np.array([-.164, -.082, 1.])); RT = turns('sit'); out = []
    e1 = unit(np.cross([0, 1., 0], ARM)); e2 = np.cross(ARM, e1); t = X @ ARM; a = np.arctan2(X @ e2, X @ e1); r = np.hypot(X @ e1, X @ e2); A = np.linspace(-np.pi, np.pi, 40, endpoint=False); Z = np.arange(-14, 62, 4.); R_ = np.array([[np.max(r[(np.abs(t - z) < 5) & (np.abs((a - q + np.pi) % (2 * np.pi) - np.pi) < .16)], initial=0) for q in A] for z in Z]); R_ = np.maximum(R_, 20)
    for s, m in (('L', 1), ('R', -1)):
        k = name.index('lowerarm01.' + s); w = POSES['sit']['w'][0 if s == 'L' else 1]; e = pose('sit')[1][k]; P = (ARM * Z[:, None, None]) + (e1 * np.cos(A)[:, None] + e2 * np.sin(A)[:, None]) * R_[..., None]; d_ = unit((e - w) * [m, 1, 1]); P = (P @ between(ARM, d_).T) * [m, 1, 1] + w; out.append((P - RT[1][k]) @ RT[0][k])
    return np.stack(out)
if __name__ == '__main__':
    used = np.zeros(len(V), bool); used[body] = 1; re_ = np.cumsum(used) - 1; f4 = np.array([[re_[i] for i in f] if len(f) == 4 else [re_[f[0]], re_[f[1]], re_[f[2]], re_[f[2]]] for f in F]); R, P = pose('sit')
    np.savez_compressed(WORK + 'body.npz', V0=V[used], F=f4, W=W[used].astype('f4'), name=name, par=par, A0=A0, R=R, P=P, wrist0=np.stack([W0['L'], W0['R']]), wrist=POSES['sit']['w'], scan=scanned())
    eye = J(sk['bones']['eye.L']['head']) if 'eye.L' in sk['bones'] else None; print('eye', eye, 'hip-knee-ankle', *(np.linalg.norm(A0[name.index(a)] - A0[name.index(b)]).round() for a, b in (('upperleg01.R', 'lowerleg01.R'), ('lowerleg01.R', 'foot.R'), ('upperarm01.R', 'lowerarm01.R'))), np.linalg.norm(W0['R'] - A0[name.index('lowerarm01.R')]).round(), 'ankle height', A0[name.index('foot.R')].round())
    for q in POSES:
        RT = turns(q); _, P = pose(q); X = carry(RT, V[used], W[used]); d = lambda a: P[name.index(a)].round().astype(int).tolist(); w = POSES[q]['w'][1]; print(q, 'shoulder', d('upperarm01.R'), 'head', d('head'), 'reach', np.linalg.norm(w - P[name.index('upperarm01.R')]).round(), 'knee', d('lowerleg01.R'), 'leg', np.linalg.norm(POSES[q]['a'][1] - P[name.index('upperleg01.R')]).round(), np.linalg.norm(POSES[q]['a'][0] - P[name.index('upperleg01.L')]).round())
