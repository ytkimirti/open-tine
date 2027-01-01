"""The body under his clothes: MakeHuman's CC0 mesh as a slight man of 1.70 m with narrow sloping shoulders, sat upright on a chair as Goetzenberger drew him: back straight, head level, upper arms hanging, elbows as high as the white keys. Nobody sees it; the clothes are laid over it. -> body.npz"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *
TALL = 1700.
V, _, F, _ = obj(MH + '3dobjs/base.obj', 'body'); sk = json.load(open(MH + 'rigs/default.mhskel')); wt = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
def target(name, k):
    for l in open(MH + 'targets/' + name + '.target'):
        if l[0] in '#\n': continue
        i, x, y, z = l.split(); V[int(i)] += k * np.array([float(x), float(y), float(z)])
for a, w in (('young', .7), ('old', .3)):
    target(f'macrodetails/caucasian-male-{a}', w); target(f'macrodetails/universal-male-{a}-minmuscle-averageweight', w * .35); target(f'macrodetails/universal-male-{a}-minmuscle-minweight', w * .25); target(f'macrodetails/universal-male-{a}-averagemuscle-minweight', w * .4)
for t, k in (('measure/measure-shoulder-dist-decr', .55), ('torso/torso-vshape-decr', .35), ('neck/neck-scale-vert-incr', .25)): target(t, k)
V[:, 0] *= -1; V[:, 2] *= -1; body = np.unique(np.concatenate([np.array(f) for f in F])); V[:, 1] -= V[body, 1].min(); V *= TALL / V[body, 1].max()
J = lambda n: V[sk['joints'][n]].mean(0); head = lambda b: J(sk['bones'][b]['head'])
BONES = [('root', None), ('spine05', 'root'), ('spine04', 'spine05'), ('spine03', 'spine04'), ('spine02', 'spine03'), ('spine01', 'spine02'), ('neck01', 'spine01'), ('neck02', 'neck01'), ('head', 'neck02')]
for s in 'LR': BONES += [(f'clavicle.{s}', 'spine01'), (f'upperarm01.{s}', f'clavicle.{s}'), (f'lowerarm01.{s}', f'upperarm01.{s}'), (f'upperleg01.{s}', 'root'), (f'lowerleg01.{s}', f'upperleg01.{s}'), (f'foot.{s}', f'lowerleg01.{s}')]
name = [b for b, _ in BONES]; par = [name.index(p) if p else -1 for _, p in BONES]; A0 = np.array([head(b) for b in name]); W0 = {s: head('wrist.' + s) for s in 'LR'}
# whose weights go to whom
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
# sloping shoulders: the outer end of the collarbone hangs lower
for s, m in (('L', -1), ('R', 1)):
    x = np.clip((V[:, 0] * m - 35) / (abs(A0[name.index('upperarm01.' + s)][0]) - 35), 0, 1.6) * (V[:, 1] > 1100) * (V[:, 0] * m > 0); arm_ = W[:, [name.index('upperarm01.' + s), name.index('lowerarm01.' + s)]].sum(1); drop = 15 * np.minimum(x, 1) * soft(1150, 1330, V[:, 1]); drop = np.maximum(drop, 15 * arm_); V[:, 1] -= drop
# he weighed under 100 pounds: a narrow chest, hardly a belly, the waist drawn in by the coat of these years
trunk_ = np.clip(1 - 1.3 * W[:, [name.index(b + s) for b in ('upperarm01.', 'lowerarm01.', 'upperleg01.', 'lowerleg01.') for s in 'LR']].sum(1), 0, 1); mid_z = A0[name.index('spine03')][2] - 30; lev = [800, 900, 1020, 1110, 1230, 1330, 1400]
V[:, 0] *= 1 - trunk_ * (1 - np.interp(V[:, 1], lev, [1, .95, .84, .875, .93, .98, 1])); V[:, 2] = mid_z + (V[:, 2] - mid_z) * (1 - trunk_ * (1 - np.interp(V[:, 1], lev, [1, .95, .86, .88, .92, .97, 1])))
# thin arms: the sleeves of these years are narrow, and lie close from the shoulder to the wrist
A_ = {b: head(b) for b in name}
for s in 'LR':
    for n_, a, e, k in (('upperarm01.', A_['upperarm01.' + s], A_['lowerarm01.' + s], .84), ('lowerarm01.', A_['lowerarm01.' + s], head('wrist.' + s), .90)): i = name.index(n_ + s); u_ = unit(e - a); q = V - a; q = q - (q @ u_)[:, None] * u_; V -= q * (W[:, i] * (1 - k))[:, None]
A0 = np.array([head(b) for b in name]); W0 = {s: head('wrist.' + s) for s in 'LR'}
# How he sits. Degrees each piece of the spine leans forward, against standing.
LEAN = dict(root=-7, spine05=-2, spine04=3, spine03=6, spine02=8, spine01=9, neck01=5, neck02=2, head=3); HIP = np.array([0, -104., 926.]); WRIST = {'L': np.array([-172., 90, 642]), 'R': np.array([172., 90, 642])}
def joint(a, b, l1, l2, pole):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def pose(t):
    """turn and place of every bone, standing with his arms out (0) to playing (1)"""
    R = [None] * len(name); P = np.zeros((len(name), 3)); lean = {k: rot([1, 0, 0], -v * t) for k, v in LEAN.items()}; mid = (A0[name.index('upperleg01.L')] + A0[name.index('upperleg01.R')]) / 2; hip = np.array([0, mid[1], mid[2] + HIP[2]]) * (1 - t) + HIP * t
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = lean[b]; P[i] = hip + R[i] @ (A0[i] - mid); continue
        q = par[i]; P[i] = P[q] + R[q] @ (A0[i] - A0[q]); s = b[-1]; m = -1 if s == 'L' else 1
        if b in lean: R[i] = lean[b]
        elif b.startswith('clavicle'): R[i] = rot([0, 1, 0], m * 7 * t) @ rot([0, 0, 1], m * -3 * t) @ R[q]
        elif b.startswith('upperarm'):
            l = name.index('lowerarm01.' + s); l1 = np.linalg.norm(A0[l] - A0[i]); l2 = np.linalg.norm(W0[s] - A0[l]); e = joint(P[i], WRIST[s], l1, l2, np.array([m * .30, -1, .1])); a = R[q] @ (A0[l] - A0[i]); R[i] = slerp(between(a, e - P[i]), t) @ R[q]; ends[s] = e
        elif b.startswith('lowerarm'): a = R[q] @ (W0[s] - A0[i]); R[i] = slerp(between(a, WRIST[s] - ends[s]), t) @ R[q]
        elif b.startswith('upperleg'):
            k = name.index('lowerleg01.' + s); f = name.index('foot.' + s); l1 = np.linalg.norm(A0[k] - A0[i]); l2 = np.linalg.norm(A0[f] - A0[k]); e = joint(P[i], ANKLE[s], l1, l2, KNEE[s]); R[i] = slerp(between(A0[k] - A0[i], e - P[i]), t); knees[s] = e
        elif b.startswith('lowerleg'): f = name.index('foot.' + s); R[i] = slerp(between(A0[f] - A0[i], ANKLE[s] - knees[s]), t)
        elif b.startswith('foot'): R[i] = np.eye(3)
    return np.array(R), P
ends, knees = {}, {}; ANKLE = {'R': np.array([62., -588, 470]), 'L': np.array([-98., -588, 590])}; KNEE = {'R': np.array([.16, 1, -.6]), 'L': np.array([-.20, 1, -.6])}
def skin(t):
    R, P = pose(t); M = np.einsum('bij,vj->vbi', R, V) + (P - np.einsum('bij,bj->bi', R, A0)); return np.einsum('vb,vbi->vi', W, M)
def neck_frame():
    """a spot in the middle of his neck where the cravat goes round it, which way is up along the neck, and which way is front. Seated"""
    at = lambda n: pose(1.)[1][name.index(n)]; up = unit(unit(at('head') - at('neck01')) + np.array([0, .30, 0])); fw = unit(np.array([0, 0, -1.]) - up * (up @ np.array([0, 0, -1.]))); return at('neck01') * .55 + at('neck02') * .45, up, fw
def collar_top(front):
    """how high the collar of the shirt and the cravat round it stand at the back and the sides, by how far round from the front, radians"""
    return 20 + 8 * soft(.3, 2.3, front)
SHOW, STAND = 20., 34.
def fold_line(front):
    """where the collar of the coat folds over: the cravat shows above it"""
    return collar_top(front) - SHOW - 26 * soft(1.0, .5, front)
if __name__ == '__main__':
    used = np.zeros(len(V), bool); used[body] = 1; re_ = np.cumsum(used) - 1; f4 = np.array([[re_[i] for i in f] if len(f) == 4 else [re_[f[0]], re_[f[1]], re_[f[2]], re_[f[2]]] for f in F]); R, P = pose(1.)
    N = 24; frames = np.stack([skin(k / N)[used] for k in range(N + 1)]).astype('f4'); np.savez_compressed(WORK + 'body.npz', V0=V[used], F=f4, W=W[used].astype('f4'), frames=frames, name=name, par=par, A0=A0, R=R, P=P, wrist0=np.stack([W0['L'], W0['R']]), wrist=np.stack([WRIST['L'], WRIST['R']]))
    for b in ('upperleg01.R', 'lowerleg01.R', 'foot.R', 'spine01', 'neck01', 'neck02', 'head', 'upperarm01.R', 'lowerarm01.R'): print(b, P[name.index(b)].round(), 'standing', A0[name.index(b)].round())
    print('arm', np.linalg.norm(A0[name.index('lowerarm01.R')] - A0[name.index('upperarm01.R')]).round(), np.linalg.norm(W0['R'] - A0[name.index('lowerarm01.R')]).round(), 'top', frames[-1][:, 1].max().round(), 'back', frames[-1][:, 2].max().round(), 'seat', frames[-1][frames[-1][:, 2] > 850, 1].min().round()); print(neck_frame())
