# the modelling by hand, run by head.py: every line pushes the skin round one point of the average face (centimetres)
# first the lumps the fit left round the mouth are ironed out: what it added to the plain face is spread wide there
ident = MEAN + np.tensordot(D['x'][:100], M['ids'][:, :n0].astype('f8'), 1); ident = (ident + ident[MIR] * [-1, 1, 1]) / 2
V = ident + iron(V - ident, 160, (0, -3.8, 10.5), (4.6, 3.4, 5)); V = (V + V[MIR] * [-1, 1, 1]) / 2
V = V + ex(browInnerUp=.27, browOuterUp=.10, mouthPucker=.05, mouthSmile=.16, cheekSquint=.06)
# the skull: the mask and the bust stand higher over the forehead than the drawing, and it is round on top
brush((0, 13.2, 3.5), (8.5, 5, 8), (0, .02, .06))
CC = np.array([0, 4., 1.5]); q_ = V - CC; r_ = np.linalg.norm(q_, axis=1); u_ = q_ / r_[:, None]; up_ = np.where(V[:, 1] > 5)[0]; U_ = np.exp((u_[up_] @ u_[up_].T - 1) / .055); round_ = r_.copy(); round_[up_] = (U_ * r_[up_]).sum(1) / U_.sum(1); V = V + (u_ * (round_ - r_)[:, None] + u_ * .02) * soft(8.0, 11.5, V[:, 1])[:, None]
brush((0, 9.5, 8.6), (5, 3.6, 4), (0, 0, .16)); brush((4.6, 9., 6.2), (3, 3.2, 3.6), (.16, .05, .06))
# nose: a high narrow ridge, a little convex, the tip hanging below the wings, the wings small and drawn up
brush((0, 2.35, 11.7), (.75, 1.5, 1.6), (0, .0, .24)); brush((0, .9, 12.6), (.72, 1.2, 1.5), (0, 0, .12)); brush((.95, 1.4, 11.4), (.8, 2.1, 1.5), (-.22, 0, -.16)); brush((1.25, 2.9, 10.3), (.85, 1.3, 1.5), (-.06, 0, -.24))
brush((0, -.35, 13.0), (1.0, .95, 1.4), (0, -.46, .04)); brush((.7, -.05, 12.6), (.75, .9, 1.1), (-.18, -.04, -.02)); brush((1.7, -.35, 10.9), (.95, .9, 1.2), (.0, .10, 0)); brush((1.25, .35, 11.8), (.7, .7, .9), (-.08, 0, -.05)); brush((0, 3.75, 10.9), (1.2, .7, 1.3), (0, 0, -.14))
V = iron(V, 6, (0, 1.6, 12.0), (1.7, 2.6, 2.4), .35)
# his eyes are large for so narrow a face
V = V + sum(ball((m * 3.0, 3.4, 9.2), (2.3, 1.5, 2.2))[:, None] * (V - V[np.argmin(((MEAN - (m * 3.0, 3.4, 9.6)) ** 2).sum(1))]) * [.09, .13, 0] for m in (1, -1))
# the brow: straight over deep-set eyes, but without a frown; the temples a little hollow
brush((3.0, 3.35, 9.3), (2.1, 1.1, 1.8), (0, 0, -.10)); brush((2.9, 4.75, 10.0), (2.8, .95, 1.8), (0, -.06, .24)); brush((1.1, 4.5, 10.7), (1.2, .9, 1.5), (0, -.02, .08)); brush((4.5, 4.7, 8.3), (1.6, 1.1, 2.2), (.05, -.06, .10)); brush((5.8, 5.2, 5.6), (1.8, 2.2, 2.6), (-.12, 0, 0))
brush((3.0, 4.05, 9.6), (2.1, .5, 1.5), (0, .02, .02)); EYEIN = .05
# cheeks: the bone stands out, under it a long hollow, but with the flesh the mask has lost
brush((4.9, 1.0, 8.6), (2.9, 2.2, 3.2), (.12, .03, .07)); V = iron(V, 90, (5.2, -2.2, 7.2), (2.6, 3.6, 3.8), .8); brush((6.2, -.6, 5.6), (1.9, 2.0, 2.6), (-.04, 0, .0)); brush((5.3, -1.6, 7.3), (2.2, 2.4, 2.8), (-.10, 0, -.05)); brush((4.3, -2.7, 8.7), (2.1, 2.3, 2.6), (-.04, 0, -.03)); brush((5.4, -3.2, 7.1), (2.1, 2.1, 3.0), (-.09, 0, -.03)); brush((3.3, -1.3, 9.7), (1.5, 1.8, 1.8), (0, 0, -.03)); brush((2.8, 1.70, 9.8), (1.8, .6, 1.4), (0, 0, .03))
# from the wings of the nose to the corners of the mouth
brush((2.35, -1.6, 10.2), (.60, 1.7, 1.4), (-.02, 0, -.17)); brush((3.0, -.9, 9.9), (.9, 1.5, 1.5), (0, -.06, .10)); brush((3.15, -3.5, 9.9), (.8, .9, 1.3), (0, -.03, -.13)); brush((2.5, -3.75, 10.2), (1.5, .8, 1.8), (.0, -.10, -.06))
# lips: the lower one full, the upper drawn in two bows, the corners quiet
brush((0, -4.2, 11.6), (2.3, .66, 1.6), (0, -.05, .17)); brush((0, -5.0, 11.2), (2.0, .55, 1.4), (0, .03, -.22)); brush((.62, -2.75, 11.6), (1.0, .55, 1.2), (0, .18, .02)); brush((0, -3.05, 11.6), (1.8, .60, 1.4), (0, .15, .02)); brush((1.9, -4.15, 10.9), (1.0, .6, 1.4), (0, .01, -.07)); brush((0, -2.75, 11.8), (.32, .4, 1.2), (0, -.05, -.01))
# chin: small and round, set a little back
brush((0, -6.3, 11.0), (1.5, 1.2, 1.7), (0, 0, .12)); brush((2.9, -6.4, 8.8), (1.9, 1.7, 2.4), (-.10, .08, 0))
# his ears lie close, only the lobes are ever seen
brush((7.9, -1.0, 1.2), (1.8, 2.4, 3.0), (-.30, .05, -.08)); brush((8.2, 1.6, .8), (1.9, 2.6, 3.0), (-.15, 0, 0))
# the jawbone: a soft clear edge from under the ear to the chin, hollow below it, and the throat well back
JAW = np.array([here(*q) for q in ((6.45, -1.9, 1.9), (6.3, -4.0, 2.7), (6.0, -5.1, 4.2), (5.5, -6.0, 5.9), (4.6, -6.8, 7.6), (3.4, -7.4, 9.0), (2.1, -7.7, 9.9))]); JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 40, mode='edge'), np.ones(81) / 81, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = unit(np.c_[JP[:, 0], np.zeros(400), np.zeros(400)]); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2]); JW = soft(0, 70, np.arange(400)) * soft(399, 330, np.arange(400))
for s in (1, -1):
    q = V * [s, 1, 1]; d_, i_ = cKDTree(JP).query(q); r_ = q - JP[i_]; o_, u_ = (r_ * JO[i_]).sum(1), (r_ * JN[i_]).sum(1); on = JW[i_] * (q[:, 0] > .2) * soft(-4, -2, o_)
    edge_ = np.exp(-(u_ / .75) ** 2) * soft(3.5, 1.2, d_); below = soft(.0, 1.6, u_) * soft(5.2, 2.2, u_) * soft(5.5, 2.5, d_)
    V = V + (on * edge_)[:, None] * (JO[i_] * .10 + JN[i_] * .10) * [s, 1, 1] + (on * below)[:, None] * (-JO[i_] * (.42 + .18 * soft(100, 220, i_))[:, None] - JN[i_] * .30) * [s, 1, 1]
d_ = np.minimum(cKDTree(JP).query(V)[0], cKDTree(JP * [-1, 1, 1]).query(V)[0]); m_ = (.55 * soft(2.6, .6, d_))[:, None]
for _ in range(6): V = V + m_ * (W @ V - V)

V = iron(V, 40, (5.0, -2.5, 7.7), (2.5, 2.9, 3.4), .7)  # the hollow goes over into the jaw without a step
m_ = (.9 * ball((4.4, -2.6, 8.4), (2.8, 4.2, 4.4), .5) * soft(2.2, 2.9, np.abs(MEAN[:, 0])) + .9 * ball((-4.4, -2.6, 8.4), (2.8, 4.2, 4.4), .5) * soft(2.2, 2.9, np.abs(MEAN[:, 0])))[:, None]  # and the cheek turns from front to side in one round, not in an edge
for _ in range(5000): D_ = W @ V - V; V = V - .45 * m_ * (W @ D_ - D_)  # bends as little as it can, and leaves the places round it as they were
brush((5.0, -1.9, 7.8), (2.5, 2.7, 3.2), (-.13, 0, -.06))
# the line between the lips is a bow, not a slot: the upper lip hangs a little in the middle and the lower one gives way
brush((0, -3.55, 11.6), (2.8, .85, 2.0), (0, -.25, 0)); brush((0, -3.70, 11.7), (.9, .6, 1.3), (0, -.05, .01)); brush((0, -4.45, 11.5), (2.0, .70, 1.6), (0, .03, .12)); brush((0, -3.75, 11.6), (2.4, .38, 1.5), (0, .035, 0)); brush((2.55, -3.75, 10.3), (.9, .6, 1.4), (.02, .10, 0)); brush((0, -5.1, 11.2), (2.2, .6, 1.6), (0, .03, -.14))
V = V * [1, 1, 1] - np.sign(V[:, :1]) * [1, 0, 0] * (.22 * soft(8.5, 11.5, V[:, 1]) * soft(1, 4, np.abs(V[:, 0])))[:, None]  # narrower above the temples
brush((0, -4.05, 11.6), (2.4, .55, 1.7), (0, .16, .02)); brush((0, -3.45, 11.6), (2.4, .42, 1.6), (0, -.07, 0))
V[:, 1] += .17 * np.clip(1 - (MEAN[:, 0] / 2.1) ** 2, 0, 1) * soft(-5.0, -3.9, MEAN[:, 1]) * (MEAN[:, 1] < -3.355) * (MEAN[:, 2] > 9)  # and they meet: only the lower one goes up
np.save(WORK + 'sculpted.npy', V)
