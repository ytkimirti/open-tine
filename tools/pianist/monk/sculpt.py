# the modelling itself, run by head.py: every line pushes the skin round one point (centimetres)
# first the lumps the fit left round the mouth are ironed out: what it added to the plain face is spread wide there
ident = MEAN + np.tensordot(D['x'][:100], M['ids'][:, :n0].astype('f8'), 1); ident = (ident + ident[MIR] * [-1, 1, 1]) / 2; W = around(T, n0)
d_ = iron(V - ident, 200, (0, -3.8, 10.5), (4.6, 3.4, 5), W); V = ident + d_; V = (V + V[MIR] * [-1, 1, 1]) / 2
V = V + ex(browOuterUp=.06, eyeWide=.06, mouthPucker=.10, mouthSmile=.10, mouthRollLower=-.10, jawOpen=.035)
# nose: a broad round tip, wide wings, a bridge that is not narrow
brush((0, .30, 12.6), (1.35, 1.1, 1.6), (0, -.07, .12)); brush((.95, .25, 12.1), (.95, .95, 1.2), (.17, -.02, .09)); brush((1.85, -.15, 10.9), (1.05, 1.0, 1.4), (.20, .0, .12)); brush((.75, 2.2, 11.3), (.9, 1.5, 1.3), (.06, 0, -.03)); brush((0, 1.9, 11.9), (.9, 1.5, 1.3), (0, 0, .05))
V = iron(V, 40, (0, 2.0, 11.4), (1.7, 2.2, 2.6), W, .75); V = iron(V, 16, (0, .3, 12.6), (1.7, 1.5, 2.0), W, .7); brush((0, .12, 12.7), (1.25, 1.15, 1.7), (0, -.06, .42)); brush((0, -.45, 12.6), (1.3, .95, 1.6), (0, -.26, .24)); brush((0, -.95, 11.9), (1.1, .5, 1.0), (0, -.10, .05)); V = iron(V, 5, (0, -.1, 13.0), (1.3, 1.2, 1.6), W, .7)  # the bridge runs over into the cheeks without an edge, and the tip is round and comes forward
brush((1.42, 1.0, 11.5), (.85, .95, 1.3), (-.24, .05, -.12)); brush((1.08, .15, 12.1), (.42, .9, 1.0), (-.02, 0, -.16)); brush((1.72, -.15, 11.0), (.75, .72, 1.1), (.13, -.03, .15)); V = iron(V, 3, (0, .2, 12.0), (2.4, 1.7, 2.4), W, .6)  # the ball of the tip stands free of the two round wings
brush((0, 1.7, 12.0), (.85, 2.1, 1.5), (0, 0, .17)); brush((1.0, 1.9, 11.5), (.55, 1.7, 1.3), (-.03, 0, -.13)); V = iron(V, 6, (0, 1.7, 11.8), (1.5, 2.0, 2.2), W, .6)  # one rounded bridge, not a flat one between two edges
brush((0, -2.55, 11.9), (1.5, .6, 1.3), (0, .12, .10))
# lips: both full, the lower one rolled out, the upper with a clear edge
brush((.9, -2.75, 11.8), (1.7, .55, 1.3), (0, .05, .13)); brush((0, -4.15, 11.7), (2.3, .80, 1.5), (0, -.17, .15)); brush((0, -5.35, 11.0), (1.9, .6, 1.3), (0, -.05, -.10)); brush((2.4, -3.45, 10.2), (1.1, .7, 1.3), (0, .13, .03)); brush((1.95, -4.05, 10.9), (.75, .55, 1.1), (-.03, .09, -.15))
# a heavy man: full cheeks, wide jaw, flesh under the chin, a thick neck
brush((4.5, -.4, 9.0), (2.5, 2.4, 2.8), (.10, -.03, .16)); brush((5.6, -3.4, 5.2), (3.6, 4.6, 6.0), (.62, -.08, .12), 1.4); brush((2.6, -6.6, 8.6), (2.4, 1.6, 2.6), (.30, -.12, .05)); brush((0, -8.7, 6.2), (4.6, 2.8, 4.2), (0, -.45, .35))
brush((5.2, -11, .5), (4.6, 7.0, 6.0), (1.15, 0, .35), 1.5); brush((0, -11, -5.5), (5.6, 6.5, 3.8), (0, 0, -.7)); brush((0, -11.5, 4.5), (4.6, 5.0, 4.0), (0, 0, .5))
# the brow: a heavy ridge over each eye and between them, and the crease that is always there
brush((2.3, 4.45, 10.3), (2.6, 1.0, 1.7), (0, .06, .22)); brush((0, 4.65, 10.8), (1.3, 1.0, 1.3), (0, 0, .12)); brush((.42, 4.5, 10.9), (.34, .95, 1.1), (.06, 0, .09)); brush((0, 4.5, 11.0), (.24, .9, 1.1), (0, 0, -.13))
# lids: heavy above, a soft bag below
brush((3.1, 4.05, 9.7), (1.7, .55, 1.3), (0, .0, .09)); brush((3.0, 3.72, 9.6), (1.25, .5, 1.1), (0, .07, .02)); brush((3.0, 2.15, 9.9), (1.6, .55, 1.3), (0, -.02, .10))
# small ears that lie close to his head
e_ = (soft(6.75, 7.5, np.abs(MEAN[:, 0])) * soft(6.6, 5.6, MEAN[:, 1]) * soft(-4.2, -3.0, MEAN[:, 1]) * soft(4.6, 3.6, MEAN[:, 2]) * soft(-4.6, -3.4, MEAN[:, 2]))[:, None]; e0 = np.c_[np.sign(V[:, 0]) * 6.95, np.full(len(V), -.1), np.full(len(V), .9)]; V = V + e_ * (V - e0) * (np.array([.58, .80, .84]) - 1)
# the line of his jaw, for the shade below it (skin.py)
JAW = np.array([(6.9, -1.9, 1.7), (6.9, -4.2, 2.6), (6.6, -5.2, 4.1), (6.0, -6.2, 5.9), (4.9, -7.1, 7.5), (3.4, -7.7, 8.8), (1.8, -7.9, 9.5)]); JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 30, mode='edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = unit(np.c_[np.ones(400), np.zeros(400), np.zeros(400)]); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2])
np.save(WORK + 'sculpted.npy', V)
# the two halves of the model are sewn together, and the face made finer
pr = cKDTree(MEAN).query_pairs(1e-4, output_type='ndarray'); to = np.arange(n0)
for a, b in np.sort(pr, 1): to[max(to[a], to[b])] = min(to[a], to[b])
T = to[to[T]]; used, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); V = V[used]; LID = ex(eyeBlink=1.)[used]; SING = ex(jawOpen=1., mouthFunnel=.35)[used]; DOWN = ex(eyeLookDown=1.)[used]; ROUND = ex(mouthPucker=1.)[used]; MEAN0 = MEAN[used]
good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, TU, FACE = T[good], TU[good], FACE[good]
c = MEAN0[T].mean(1); keep = FACE & (c[:, 1] > -8.6) & ((c[:, 2] > 4.5) | (np.abs(c[:, 0]) > 7) | ((np.abs(c[:, 0]) > 3) & (c[:, 1] < -1) & (c[:, 2] > .5))) & (c[:, 1] < 7.5)
V, T, TU, UV, FACE, (LID, DOWN, ROUND, MEAN0, SING) = split(V, T, TU, M['vt'].astype('f8'), FACE, keep, [LID, DOWN, ROUND, MEAN0, SING]); print('head points', len(V), 'triangles', len(T))
np.savez_compressed(WORK + 'head.npz', v=V, t=T, tu=TU, uv=UV, face=FACE, lid=LID, down=DOWN, round=ROUND, sing=SING, mean=MEAN0, x=D['x'], eye=EYE, eyer=EYER, jaw=np.stack([JP, JO, JN]))
