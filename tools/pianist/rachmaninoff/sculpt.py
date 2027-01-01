# the modelling itself, run by head.py (centimetres)
def stroke(m, V, N):
    """how far a fold along a line moves the skin: a valley, and on one side of it the skin lies higher and runs out slowly"""
    deep, wide, bulge, far = [x / 10 for x in m[2:6]]; side = m[6]; q = curve(V0, m); q = np.stack([np.convolve(np.pad(q[:, i], 4, mode='edge'), np.ones(9) / 9, 'valid') for i in range(3)], 1); u = np.linspace(0, 1, 200); q = np.stack([np.interp(u, np.linspace(0, 1, len(q)), q[:, i]) for i in range(3)], 1)
    d, i = cKDTree(q).query(V, distance_upper_bound=2.5); on = np.isfinite(d); i = np.where(on, i, 0); tan = unit(np.gradient(q, axis=0))[i]; r = V - q[i]; r = r - (r * N).sum(1, keepdims=True) * N; s = (r * np.cross(tan, N)).sum(1) * side; past = np.abs((r * tan).sum(1)) * ((i == 0) | (i == 199))
    e = np.where(on, soft(-.02, .32, u[i]) * soft(1.02, .68, u[i]) * np.exp(-(past / .15) ** 2), 0); a = np.linalg.norm(r, axis=1); hill = np.where(s > 0, (1 - np.exp(-(s / (wide * .9)) ** 2)) * np.exp(-(s / max(far * 1.15, .01)) ** 2), 0) if far else 0
    return e * (-deep * np.exp(-(a / wide) ** 2) + bulge * hill * 1.35)
# nose: long, a slight hook, the tip broad and hanging, straight broad bridge
brush((0, 1.9, 12.3), (1.1, 1.5, 1.6), (0, 0, .10)); brush((0, -.35, 12.9), (1.3, 1.0, 1.5), (0, -.03, .05)); brush((.75, -.1, 12.3), (.7, .8, 1.0), (.05, -.02, .03))
# hollow temples, hollow cheeks under high bones
brush((6.2, 5.6, 5.6), (1.8, 2.4, 2.6), (-.18, 0, -.06)); brush((4.7, -1.9, 8.4), (2.2, 2.4, 2.8), (-.24, 0, -.16)); brush((5.0, 1.2, 8.6), (1.9, 1.2, 2.6), (.10, .02, .12))
# eyes and mouth are drawn to where the plate has them
import json; ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/fit/corr.json'))['idx']
for view, want, r in lines.PULL:
    who = {k: np.argmin(((m0 - MEAN[ix[k]]) ** 2).sum(1)) for k in want}; pv = lift._X[lift._f.NI + lift._f.N.index(view) * lift._f.NV:][:lift._f.NV]; C_ = np.stack([m0[i] for i in who.values()]); G = np.exp(-((m0[:, None] - C_[None]) ** 2).sum(2) / (2 * (r * .5) ** 2)) ; GG = G[list(who.values())]
    for step in range(3):
        P_ = V[list(who.values())]; U_, _ = lift._f.cam(pv, P_); d_ = np.array(list(want.values())) - U_; J_ = np.stack([(lift._f.cam(pv, P_ + 1e-3 * np.eye(3)[k])[0] - U_) / 1e-3 for k in range(3)], 2); mv = np.stack([np.linalg.pinv(j) @ q for j, q in zip(J_, d_)])
        if step == 0: print('off by, px', {k: tuple(q.round(0).astype(int).tolist()) for k, q in zip(want, d_)})
        V = V + G @ np.linalg.solve(GG + .05 * np.eye(len(GG)), mv)
# deep-set at the inner corner, the outer corner of the eye hangs, the bridge of the nose is broad
brush((1.75, 3.75, 9.0), (1.0, 1.1, 1.6), (-.02, 0, -.26)); brush((.75, 2.6, 11.0), (.7, 1.6, 1.2), (.07, 0, .02))
# lips: the lower one full, the upper one with a clear bow, drawn down at the corners
brush((0, -4.15, 11.6), (2.6, .75, 1.5), (0, 0, .10)); brush((.65, -2.95, 11.8), (1.3, .5, 1.1), (0, 0, .06))
brush((4.5, 3.3, 7.9), (1.2, 1.0, 1.7), (0, 0, -.24))
brush((0, -3.6, 11.5), (3.0, 1.9, 2.6), (0, 0, -.30)); brush((0, -.95, 12.2), (1.3, .8, 1.5), (0, .10, 0))
# a tall crown
V = V + np.array([0, .32, 0]) * soft(7., 13., m0[:, 1])[:, None]
# the lid of the eye is full and lies over the lashes
brush((3.2, 4.15, 9.2), (1.7, .55, 1.4), (0, -.10, .12))
N_ = normals(V, T); go = sum(stroke(m, V, N_) for m in BROAD)
for _ in range(3): go = go + .5 * (W @ go - go)
V = V + N_ * go[:, None]
JAW = np.array([(6.45, -1.9, 1.7), (6.3, -4.3, 2.5), (6.1, -5.15, 4.1), (5.6, -6.0, 5.9), (4.75, -6.85, 7.6), (3.5, -7.45, 9.1), (2.2, -7.6, 10.0)]); JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 30, mode='edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1)
near_ = cKDTree(m0); JP = V[near_.query(JP)[1]]; JP = np.stack([np.convolve(np.pad(JP[:, k], 40, mode='edge'), np.ones(81) / 81, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = unit(np.c_[JP[:, 0] * .16, np.zeros(400), np.zeros(400)]); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2])
