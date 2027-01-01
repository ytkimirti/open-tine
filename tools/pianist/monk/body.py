"""The body under the clothes: MakeHuman's CC0 mesh as a tall heavy man of 48, sat down as in Copenhagen in 1966: upright, the back a little round, the head level. Everything is made at 1.80 m, where the patterns of the clothes were drawn, and grows to his 1.91 m when it is packed (GROW). Nobody sees it; the clothes are laid over it. -> body.npz"""
GROW = 1.91 / 1.80
import re, gzip; from common import *
V, _, F, _ = obj(MH + '3dobjs/base.obj', 'body'); sk = json.load(open(MH + 'rigs/default.mhskel')); wt = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
def target(name, k):
    p = MH + 'targets/' + name + '.target'
    for l in open(p):
        if l[0] in '#\n': continue
        i, x, y, z = l.split(); V[int(i)] += k * np.array([float(x), float(y), float(z)])
for a, w in (('young', .45), ('old', .55)):
    target(f'macrodetails/african-male-{a}', w); target(f'macrodetails/universal-male-{a}-averagemuscle-averageweight', w * .18); target(f'macrodetails/universal-male-{a}-averagemuscle-maxweight', w * 1.5); target(f'macrodetails/universal-male-{a}-maxmuscle-averageweight', w * .45)
for n_, w in (('measure/measure-shoulder-dist-decr', .8), ('measure/measure-neck-circ-incr', .7), ('measure/measure-bust-circ-incr', .55), ('measure/measure-underbust-circ-incr', .6), ('measure/measure-waist-circ-incr', 1.3), ('measure/measure-hips-circ-incr', .6), ('measure/measure-upperarm-circ-incr', .3), ('stomach/stomach-pregnant-incr', .42)): target(n_, w)
V[:, 0] *= -1; V[:, 2] *= -1; body = np.unique(np.concatenate([np.array(f) for f in F])); V[:, 1] -= V[body, 1].min(); V *= 1800 / V[body, 1].max()
J = lambda n: V[sk['joints'][n]].mean(0); head = lambda b: J(sk['bones'][b]['head'])
BONES = [('root', None), ('spine05', 'root'), ('spine04', 'spine05'), ('spine03', 'spine04'), ('spine02', 'spine03'), ('spine01', 'spine02'), ('neck01', 'spine01'), ('neck02', 'neck01'), ('head', 'neck02')]
for s in 'LR': BONES += [(f'clavicle.{s}', 'spine01'), (f'upperarm01.{s}', f'clavicle.{s}'), (f'lowerarm01.{s}', f'upperarm01.{s}'), (f'upperleg01.{s}', 'root'), (f'lowerleg01.{s}', f'upperleg01.{s}'), (f'foot.{s}', f'lowerleg01.{s}')]
name = [b for b, _ in BONES]; par = [name.index(p) if p else -1 for _, p in BONES]; A0 = np.array([head(b) for b in name]); A0[name.index('head')] += [0, -42., 0.]; A0[name.index('neck02')] += [0, -18., 0.];  # a short heavy neck: the beard hangs below the line of his shoulders
W0 = {s: head('wrist.' + s) for s in 'LR'}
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
# How he sits. Degrees each piece of the spine leans forward, against standing.
LEAN = dict(root=-17, spine05=-9, spine04=-2, spine03=6, spine02=12, spine01=17, neck01=21, neck02=19, head=11); HIP = np.array([0, -112., 1016.]) / GROW; WRIST = {'L': np.array([-172., 90, 642]) / GROW, 'R': np.array([172., 90, 642]) / GROW}
def joint(a, b, l1, l2, pole):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def pose(t):
    """turn and place of every bone, standing with his arms out (0) to playing (1)"""
    R = [None] * len(name); P = np.zeros((len(name), 3)); lean = {k: rot([1, 0, 0], -v * t) for k, v in LEAN.items()}; mid = (A0[name.index('upperleg01.L')] + A0[name.index('upperleg01.R')]) / 2; hip = np.array([0, mid[1], mid[2] + 972]) * (1 - t) + HIP * t
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = lean[b]; P[i] = hip + R[i] @ (A0[i] - mid); continue
        q = par[i]; P[i] = P[q] + R[q] @ (A0[i] - A0[q]); s = b[-1]; m = -1 if s == 'L' else 1
        if b in lean: R[i] = lean[b]
        elif b.startswith('clavicle'): R[i] = rot([0, 1, 0], m * 16 * t) @ rot([0, 0, 1], m * -6.4 * t) @ R[q]
        elif b.startswith('upperarm'):
            l = name.index('lowerarm01.' + s); l1 = np.linalg.norm(A0[l] - A0[i]); l2 = np.linalg.norm(W0[s] - A0[l]); e = joint(P[i], WRIST[s], l1, l2, np.array([m * .16, -1, .1])); a = R[q] @ (A0[l] - A0[i]); R[i] = slerp(between(a, e - P[i]), t) @ R[q]; ends[s] = e
        elif b.startswith('lowerarm'): a = R[q] @ (W0[s] - A0[i]); R[i] = slerp(between(a, WRIST[s] - ends[s]), t) @ R[q]
        elif b.startswith('upperleg'):
            k = name.index('lowerleg01.' + s); f = name.index('foot.' + s); l1 = np.linalg.norm(A0[k] - A0[i]); l2 = np.linalg.norm(A0[f] - A0[k]); e = joint(P[i], ANKLE[s], l1, l2, KNEE[s]); R[i] = slerp(between(A0[k] - A0[i], e - P[i]), t); knees[s] = e
        elif b.startswith('lowerleg'): f = name.index('foot.' + s); R[i] = slerp(between(A0[f] - A0[i], ANKLE[s] - knees[s]), t)
        elif b.startswith('foot'): R[i] = np.eye(3)
    return np.array(R), P
ends, knees = {}, {}; ANKLE = {'R': np.array([62., -588, 470]) / GROW, 'L': np.array([-100., -588, 590]) / GROW}; KNEE = {'R': np.array([.42, 1, -.6]), 'L': np.array([-.46, 1, -.6])}
def skin(t):
    R, P = pose(t); M = np.einsum('bij,vj->vbi', R, V) + (P - np.einsum('bij,bj->bi', R, A0)); return np.einsum('vb,vbi->vi', W, M)
def neck_frame():
    """a spot in the middle of his neck where the collar of the shirt goes round it, which way is up along the neck, and which way is front. Seated"""
    at = lambda n: pose(1.)[1][name.index(n)]; up = unit(unit(at('head') + np.array([0, 30., 0]) - at('neck01')) + np.array([0, .30, 0])); fw = unit(np.array([0, 0, -1.]) - up * (up @ np.array([0, 0, -1.]))); return at('spine01') * .28 + at('neck01') * .72 + np.array([0, 4., 0]) + fw * 27 + up * 21, up, fw
def collar_top(front):
    """how high the collar of the shirt stands, by how far round from the front, radians"""
    return 24 + 14 * soft(.3, 2.3, front) + 6 * np.exp(-((front - 1.5) / .6) ** 2)
_RA, _RR = np.radians([-180, -135, -90, -45, 0, 45, 90, 135, 180]), np.array([62., 66, 68, 62, 56, 62, 68, 66, 62])
def neck_ring(a):
    """how thick his neck is inside the collar, all round from the front"""
    return np.interp((np.asarray(a) + np.pi) % (2 * np.pi) - np.pi, _RA, _RR)
SHOW, STAND = 12., 30.
def fold_line(front):
    """where the collar of the jacket folds over: a narrow band of white shows above it"""
    return collar_top(front) - SHOW - 26 * soft(1.0, .5, front)
if __name__ == '__main__':
    used = np.zeros(len(V), bool); used[body] = 1; re_ = np.cumsum(used) - 1; f4 = np.array([[re_[i] for i in f] if len(f) == 4 else [re_[f[0]], re_[f[1]], re_[f[2]], re_[f[2]]] for f in F]); R, P = pose(1.)
    N = 24; frames = np.stack([skin(k / N)[used] for k in range(N + 1)]).astype('f4'); np.savez_compressed(WORK + 'body.npz', V0=V[used], F=f4, W=W[used].astype('f4'), frames=frames, name=name, par=par, A0=A0, R=R, P=P, wrist0=np.stack([W0['L'], W0['R']]), wrist=np.stack([WRIST['L'], WRIST['R']]))
    for b in ('upperleg01.R', 'lowerleg01.R', 'foot.R', 'spine01', 'neck01', 'neck02', 'head', 'upperarm01.R', 'lowerarm01.R'): print(b, P[name.index(b)].round())
    print('arm', np.linalg.norm(A0[name.index('lowerarm01.R')] - A0[name.index('upperarm01.R')]).round(), np.linalg.norm(W0['R'] - A0[name.index('lowerarm01.R')]).round(), 'top', frames[-1][:, 1].max().round(), 'back', frames[-1][:, 2].max().round())
