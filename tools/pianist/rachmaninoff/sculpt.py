# the modelling itself, run by head.py: every line pushes the skin round one point (centimetres)
# first the lumps the fit left round the mouth are ironed out: what it added to the plain face is spread wide there
ident = MEAN + np.tensordot(D['x'][:100], M['ids'][:, :n0].astype('f8'), 1); ident = (ident + ident[MIR] * [-1, 1, 1]) / 2; W = around(T, n0)
d_ = iron(V - ident, 220, (0, -3.8, 10.5), (4.6, 3.4, 5), W); V = ident + d_; V = (V + V[MIR] * [-1, 1, 1]) / 2
V = V + ex(browDown=.35, eyeSquint=.15)
# nose: wings lower and closer, the tip a little longer and hanging, smaller nostrils
brush((1.45, -.55, 11.1), (1.1, .9, 1.3), (-.06, -.22, 0)); brush((0, -.55, 12.9), (1.2, 1.0, 1.4), (0, -.16, .06)); brush((0, 1.6, 12.2), (.9, 1.6, 1.4), (0, 0, .07)); brush((1.05, -.35, 11.9), (.75, .55, 1.0), (0, -.34, .02))
brush((.62, .15, 12.6), (.8, 1.0, 1.1), (-.10, 0, .02)); brush((0, -.05, 13.2), (.62, .7, .8), (0, -.05, .10)); brush((1.25, .25, 12.0), (.7, .7, .9), (-.07, 0, -.03))  # its tip narrow
# cheeks hollow under the bone, the jaw muscle
brush((4.4, -1.6, 8.6), (2.4, 2.6, 2.8), (-.34, 0, -.22)); brush((5.0, 1.1, 8.6), (2., 1.3, 2.6), (.10, .02, .14)); brush((5.9, -4.2, 4.6), (2.0, 2.4, 2.8), (.32, 0, 0))
# the jawbone: a clear edge from its corner under the ear to the chin, hollow below it, and the throat well back
JAW = np.array([(6.45, -1.9, 1.7), (6.3, -4.3, 2.5), (6.1, -5.15, 4.1), (5.6, -6.0, 5.9), (4.75, -6.85, 7.6), (3.5, -7.45, 9.1), (2.2, -7.6, 10.0)]); JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 30, mode='edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = unit(np.c_[JP[:, 0] * .16, np.zeros(400), np.zeros(400)] + [0, 0, 0]); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2]); JW = soft(0, 70, np.arange(400)) * soft(399, 330, np.arange(400))
for s in (1, -1):
    q = V * [s, 1, 1]; d_, i_ = cKDTree(JP).query(q); r_ = q - JP[i_]; o_, u_ = (r_ * JO[i_]).sum(1), (r_ * JN[i_]).sum(1); on = JW[i_] * (q[:, 0] > .2) * soft(-4, -2, o_)
    edge_ = np.exp(-(u_ / .75) ** 2) * soft(3.5, 1.2, d_); below = soft(.0, 1.6, u_) * soft(5.2, 2.2, u_) * soft(5.5, 2.5, d_)
    V = V + (on * edge_)[:, None] * (JO[i_] * .16 + JN[i_] * .20) * [s, 1, 1] + (on * below)[:, None] * (-JO[i_] * (.70 + .25 * soft(100, 220, i_))[:, None] - JN[i_] * .50) * [s, 1, 1]
d_ = np.minimum(cKDTree(JP).query(V)[0], cKDTree(JP * [-1, 1, 1]).query(V)[0]); m_ = (.55 * soft(2.6, .6, d_))[:, None]
for _ in range(5): V = V + m_ * (W @ V - V)
brush((0, -9.6, 6.0), (4.2, 4.4, 4.0), (0, .35, -.95)); brush((0, -8.3, 8.2), (3.4, 1.6, 2.6), (0, .35, 0))
# chin broad and square, no ball
brush((1.9, -6.8, 9.6), (1.6, 1.5, 2.2), (.28, -.05, .22)); brush((0, -6.2, 11.0), (1.3, 1.2, 1.5), (0, 0, -.18)); brush((3.6, -6.2, 7.8), (2.2, 1.6, 2.6), (.22, -.1, .1))
# lips: a full lower one, the upper a little forward, the corners not hanging
brush((0, -4.35, 11.6), (2.6, .7, 1.6), (0, .04, -.04)); brush((.7, -2.95, 11.6), (1.5, .5, 1.2), (0, .02, .09)); brush((2.9, -3.55, 10.0), (.8, .7, 1.2), (0, .08, 0))
# brow bone lower and heavier, eyes deeper
brush((2.6, 4.75, 10.2), (2.6, .9, 1.6), (0, -.12, .16)); brush((0, 4.6, 11.), (1.2, 1., 1.4), (0, 0, .06))
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; LID = ex(eyeBlink=1.)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; MEAN0 = MEAN[used]
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0) = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, [LID, DOWN, ROUND, MEAN0]); print('head points', len(V), 'triangles', len(T))
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, down=DOWN, round=ROUND, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER, jaw=np.stack([JP, JO, JN]))
