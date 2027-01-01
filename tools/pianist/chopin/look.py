"""A quick look at the head in clay: python look.py <out.jpg> [yaw,...] [x y cm px]"""
import sys; sys.path[:0] = [__file__.rsplit('/', 1)[0] + '/..', __file__.rsplit('/', 1)[0] + '/../fit']; from common import *; import cv2; from ras import render
h = np.load(WORK + 'head.npz'); LOOK = dict(lid=.06, down=.14); V = h['v'] + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; T = h['t']; yaws = [float(a) for a in sys.argv[2].split(',')] if len(sys.argv) > 2 else [0, 40, 90, -90]; cx, cy, cm, S = [float(a) for a in sys.argv[3:7]] if len(sys.argv) > 6 else (0, 1.5, 30, 620); S = int(S)
# eyeballs so that the lids can be judged
bv, bt, o = [V], [T], len(V)
for c in h['eye']:
    a, b = np.meshgrid(np.linspace(0, np.pi, 24), np.linspace(0, 2 * np.pi, 40, endpoint=False), indexing='ij'); q = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3) * 1.2 + c; i = (np.arange(23)[:, None] * 40 + np.arange(40)).ravel(); j = (np.arange(23)[:, None] * 40 + (np.arange(40) + 1) % 40).ravel(); t = np.r_[np.c_[i, j, i + 40], np.c_[j, j + 40, i + 40]]; bv.append(q); bt.append(t + o); o += len(q)
V2, T2 = np.concatenate(bv), np.concatenate(bt); col = np.full((len(V2), 3), .78); col[len(V):] = .95; col[len(V):][np.linalg.norm(V2[len(V):] - np.repeat(h['eye'], 960, 0) - [0, -.1, 1.15], axis=1) < .62] = .12; ims = []
for y in yaws:
    a = np.radians(y); R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); C = (V2 - [0, cy, 3]) @ R.T; q = S / cm * 130 / (130 - C[:, 2]); ims.append(render(np.c_[S / 2 + (C[:, 0] - cx) * q, S / 2 - C[:, 1] * q, -C[:, 2]], C, T2, S, S, L=(-.55, .6, .6), col=col, amb=.16)[0])
cv2.imwrite(sys.argv[1], np.hstack(ims))
if len(sys.argv) > 7:  # with hair: every lock a narrow strip
    q = np.load(WORK + 'hair.npz'); G, K = q['locks'], q['kind']; C0 = q['centre']; rng = np.random.default_rng(1); Vs, Ts, Cs, o = [V2, q['cap']], [T2, q['capt'] + len(V2)], [col, np.full((len(q['cap']), 3), .12)], len(V2) + len(q['cap'])
    for k, w in ((0, .10), (1, .02), (2, .018), (3, .012)):
        P = G[K == k]; n, m = P.shape[:2]; t = unit(np.gradient(P, axis=1)); ou = unit(P - C0); s = unit(np.cross(t, ou)) * w; X = np.stack([P - s, P + s], 2).reshape(-1, 3); i = (np.arange(n)[:, None] * m + np.arange(m - 1)).ravel() * 2; f = np.r_[np.c_[i, i + 1, i + 2], np.c_[i + 1, i + 3, i + 2]]; Vs.append(X); Ts.append(f + o); Cs.append(np.repeat(np.repeat(rng.uniform(.20, .42, n), m * 2)[:, None], 3, 1) * [.62, .82, 1.1]); o += len(X)
    V3, T3, C3 = np.concatenate(Vs), np.concatenate(Ts), np.concatenate(Cs); ims = []
    for y in yaws:
        a = np.radians(y); Rm = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); pt = np.radians(float(sys.argv[8]) if len(sys.argv) > 8 else 0); Rm = np.array([[1, 0, 0], [0, np.cos(pt), -np.sin(pt)], [0, np.sin(pt), np.cos(pt)]]) @ Rm; C = (V3 - [0, cy, 3]) @ Rm.T; z = S / cm * 130 / (130 - C[:, 2]); im = render(np.c_[S + (C[:, 0] - cx) * z * 2, S - C[:, 1] * z * 2, -C[:, 2]], C, T3, S * 2, S * 2, L=(-.5, .7, .55), col=C3, amb=.3)[0]; ims.append(cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    cv2.imwrite(sys.argv[1], np.hstack(ims))
