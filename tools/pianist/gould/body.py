"""The body under the clothes: MakeHuman's CC0 mesh as a thin man of 1.80 m with narrow shoulders, sat down the way he sits in the photograph of March 1956: on a seat 38 cm high, his hips against the back of the chair, his back round, his chin a hand's breadth over the keys. -> body.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *
V, _, F, _ = obj(MH + '3dobjs/base.obj', 'body'); sk = json.load(open(MH + 'rigs/default.mhskel')); wt = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
def target(name, k):
    p = MH + 'targets/' + name + '.target'
    for l in open(p):
        if l[0] in '#\n': continue
        i, x, y, z = l.split(); V[int(i)] += k * np.array([float(x), float(y), float(z)])
target('macrodetails/caucasian-male-young', 1.)
for m_, w in (('averagemuscle-averageweight', .34), ('averagemuscle-minweight', .36), ('minmuscle-averageweight', .14), ('minmuscle-minweight', .16)): target('macrodetails/universal-male-young-' + m_, w)
V[:, 0] *= -1; V[:, 2] *= -1; body = np.unique(np.concatenate([np.array(f) for f in F])); V[:, 1] -= V[body, 1].min(); V *= 1800 / V[body, 1].max(); V[:, 2] += 28 * np.exp(-((V[:, 1] - 1335) / 105) ** 2) * soft(10, 70, V[:, 2]) * soft(185, 110, np.abs(V[:, 0]))  # the upper back of one who has always sat like this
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
CLAV = [-2.5, 0., .3]  # shoulders: forward, up, and turned back against the spine
LEAN = dict(root=-12.3, spine05=-6.4, spine04=12.6, spine03=32.8, spine02=39., spine01=30.6, neck01=28.2, neck02=64.7, head=38); HIP = np.array([0, -200., 1052.]); WRIST = {'L': np.array([-172., 90, 642]), 'R': np.array([172., 90, 642])}
def joint(a, b, l1, l2, pole):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def pose(t):
    """turn and place of every bone, standing with his arms out (0) to playing (1)"""
    R = [None] * len(name); P = np.zeros((len(name), 3)); lean = {k: rot([1, 0, 0], -v * t) for k, v in LEAN.items()}; mid = (A0[name.index('upperleg01.L')] + A0[name.index('upperleg01.R')]) / 2; hip = np.array([0, mid[1], mid[2] + 972]) * (1 - t) + HIP * t
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = lean[b]; P[i] = hip + R[i] @ (A0[i] - mid); continue
        q = par[i]; P[i] = P[q] + R[q] @ (A0[i] - A0[q]); s = b[-1]; m = -1 if s == 'L' else 1
        if b in lean: R[i] = lean[b]
        elif b.startswith('clavicle'): R[i] = rot([0, 1, 0], m * CLAV[0] * t) @ rot([0, 0, 1], m * CLAV[1] * t) @ rot([1, 0, 0], CLAV[2] * t) @ R[q]
        elif b.startswith('upperarm'):
            l = name.index('lowerarm01.' + s); l1 = np.linalg.norm(A0[l] - A0[i]); l2 = np.linalg.norm(W0[s] - A0[l]); e = joint(P[i], WRIST[s], l1, l2, np.array([m * .62, -1, .1])); a = R[q] @ (A0[l] - A0[i]); R[i] = slerp(between(a, e - P[i]), t) @ R[q]; ends[s] = e
        elif b.startswith('lowerarm'): a = R[q] @ (W0[s] - A0[i]); R[i] = slerp(between(a, WRIST[s] - ends[s]), t) @ R[q]
        elif b.startswith('upperleg'):
            k = name.index('lowerleg01.' + s); f = name.index('foot.' + s); l1 = np.linalg.norm(A0[k] - A0[i]); l2 = np.linalg.norm(A0[f] - A0[k]); e = joint(P[i], ANKLE[s], l1, l2, KNEE[s]); R[i] = slerp(between(A0[k] - A0[i], e - P[i]), t); knees[s] = e
        elif b.startswith('lowerleg'): f = name.index('foot.' + s); R[i] = slerp(between(A0[f] - A0[i], ANKLE[s] - knees[s]), t)
        elif b.startswith('foot'): R[i] = np.eye(3)
    return np.array(R), P
ends, knees = {}, {}; ANKLE = {'R': np.array([62., -588, 440]), 'L': np.array([-96., -588, 500])}; KNEE = {'R': np.array([.10, 1, -.6]), 'L': np.array([-.14, 1, -.6])}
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
    print('arm', np.linalg.norm(A0[name.index('lowerarm01.R')] - A0[name.index('upperarm01.R')]).round(), np.linalg.norm(W0['R'] - A0[name.index('lowerarm01.R')]).round(), 'top', frames[-1][:, 1].max().round(), 'back', frames[-1][:, 2].max().round())
