"""The body under the clothes: MakeHuman's CC0 mesh as a lean man, sat down the way he sits in MAIN: deep on the chair, the back bowed from the shoulders, the knees wide apart in front of a piano they do not fit under. He is 1.95 m tall. All clothes are cut and hung in a measure of his own in which he is 1.80 m, K times smaller than life, so that the patterns of an ordinary man fit him; pack.py makes him as large as he was. Nobody sees it; the clothes are laid over it (cloth.py). -> body.npz"""
import re, gzip; from common import *
V, _, F, _ = obj(MH + '3dobjs/base.obj', 'body'); sk = json.load(open(MH + 'rigs/default.mhskel')); wt = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
def target(name, k):
    p = MH + 'targets/' + name + '.target'
    for l in open(p):
        if l[0] in '#\n': continue
        i, x, y, z = l.split(); V[int(i)] += k * np.array([float(x), float(y), float(z)])
K = 1950 / 1800
for a, w in (('young', .62), ('old', .38)):
    target(f'macrodetails/caucasian-male-{a}', w); target(f'macrodetails/universal-male-{a}-averagemuscle-averageweight', w * .6); target(f'macrodetails/universal-male-{a}-averagemuscle-minweight', w * .4)
V[:, 0] *= -1; V[:, 2] *= -1; body = np.unique(np.concatenate([np.array(f) for f in F])); V[:, 1] -= V[body, 1].min(); V *= 1800 / V[body, 1].max()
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
# How he sits. Degrees each piece of the spine leans forward, against standing.
LEAN = dict(root=-17, spine05=-10, spine04=-3, spine03=7, spine02=20, spine01=36, neck01=47, neck02=42, head=35); HIP = np.array([0, -134., 1006.]) / K; WRIST = {'L': np.array([-172., 90, 642]) / K, 'R': np.array([172., 90, 642]) / K}
def joint(a, b, l1, l2, pole):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def pose(t):
    """turn and place of every bone, standing with his arms out (0) to playing (1)"""
    R = [None] * len(name); P = np.zeros((len(name), 3)); lean = {k: rot([1, 0, 0], -v * t) for k, v in LEAN.items()}; mid = (A0[name.index('upperleg01.L')] + A0[name.index('upperleg01.R')]) / 2; hip = np.array([0, mid[1], mid[2] + 972]) * (1 - t) + HIP * t
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = lean[b]; P[i] = hip + R[i] @ (A0[i] - mid); continue
        q = par[i]; P[i] = P[q] + R[q] @ (A0[i] - A0[q]); s = b[-1]; m = -1 if s == 'L' else 1
        if b in lean: R[i] = lean[b]
        elif b.startswith('clavicle'): R[i] = rot([0, 1, 0], m * 16 * t) @ rot([0, 0, 1], m * -3 * t) @ R[q]
        elif b.startswith('upperarm'):
            l = name.index('lowerarm01.' + s); l1 = np.linalg.norm(A0[l] - A0[i]); l2 = np.linalg.norm(W0[s] - A0[l]); e = joint(P[i], WRIST[s], l1, l2, np.array([m * .38, -1, .1])); a = R[q] @ (A0[l] - A0[i]); R[i] = slerp(between(a, e - P[i]), t) @ R[q]; ends[s] = e
        elif b.startswith('lowerarm'): a = R[q] @ (W0[s] - A0[i]); R[i] = slerp(between(a, WRIST[s] - ends[s]), t) @ R[q]
        elif b.startswith('upperleg'):
            k = name.index('lowerleg01.' + s); f = name.index('foot.' + s); l1 = np.linalg.norm(A0[k] - A0[i]); l2 = np.linalg.norm(A0[f] - A0[k]); e = joint(P[i], ANKLE[s], l1, l2, KNEE[s]); R[i] = slerp(between(A0[k] - A0[i], e - P[i]), t); knees[s] = e
        elif b.startswith('lowerleg'): f = name.index('foot.' + s); R[i] = slerp(between(A0[f] - A0[i], ANKLE[s] - knees[s]), t)
        elif b.startswith('foot'): R[i] = np.eye(3)
    return np.array(R), P
ends, knees = {}, {}; ANKLE = {'R': np.array([70., -588, 470]) / K, 'L': np.array([-130., -588, 590]) / K}; KNEE = {'R': np.array([.62, 1, -.6]), 'L': np.array([-.62, 1, -.6])}
def skin(t):
    R, P = pose(t); M = np.einsum('bij,vj->vbi', R, V) + (P - np.einsum('bij,bj->bi', R, A0)); return np.einsum('vb,vbi->vi', W, M)
def neck_frame():
    """a spot in the middle of his neck where the collar of the shirt goes round it, which way is up along the neck, and which way is front. Seated"""
    at = lambda n: pose(1.)[1][name.index(n)]; up = unit(unit(at('head') - at('neck01')) + np.array([0, .30, 0])); fw = unit(np.array([0, -1., 0]) - up * (up @ np.array([0, -1., 0]))); return at('spine01') * .28 + at('neck01') * .72 + np.array([0, 4., 0]) + fw * 27 + up * 21, up, fw
def collar_top(front):
    """how high the collar of the shirt stands, by how far round from the front, radians"""
    return 24 + 14 * soft(.3, 2.3, front) + 6 * np.exp(-((front - 1.5) / .6) ** 2)
SHOW, STAND = 15., 30.
def fold_line(front):
    """where the collar of the jacket folds over: a narrow band of white shows above it"""
    return collar_top(front) - SHOW - 26 * soft(1.0, .5, front)
if __name__ == '__main__':
    used = np.zeros(len(V), bool); used[body] = 1; re_ = np.cumsum(used) - 1; f4 = np.array([[re_[i] for i in f] if len(f) == 4 else [re_[f[0]], re_[f[1]], re_[f[2]], re_[f[2]]] for f in F]); R, P = pose(1.)
    N = 24; frames = np.stack([skin(k / N)[used] for k in range(N + 1)]).astype('f4'); np.savez_compressed(WORK + 'body.npz', V0=V[used], F=f4, W=W[used].astype('f4'), frames=frames, name=name, par=par, A0=A0, R=R, P=P, wrist0=np.stack([W0['L'], W0['R']]), wrist=np.stack([WRIST['L'], WRIST['R']]))
    for b in ('upperleg01.R', 'lowerleg01.R', 'foot.R', 'spine01', 'neck01', 'neck02', 'head', 'upperarm01.R', 'lowerarm01.R'): print(b, P[name.index(b)].round())
    for b in ('root', 'spine01', 'neck01', 'head', 'upperarm01.R', 'lowerarm01.R', 'lowerleg01.R', 'lowerleg01.L'): print('life size', b, (P[name.index(b)] * K).round())
    print('arm', np.linalg.norm(A0[name.index('lowerarm01.R')] - A0[name.index('upperarm01.R')]).round(), np.linalg.norm(W0['R'] - A0[name.index('lowerarm01.R')]).round(), 'top', frames[-1][:, 1].max().round(), 'back', frames[-1][:, 2].max().round())
