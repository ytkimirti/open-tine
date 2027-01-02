# the modelling itself, run by head.py: every line pushes the skin round one point (centimetres)
from scipy.interpolate import RBFInterpolator
ident = MEAN + np.tensordot(D['x'][:100], M['ids'][:, :n0].astype('f8'), 1); ident = (ident + ident[MIR] * [-1, 1, 1]) / 2; W = around(T, n0); V = (V + V[MIR] * [-1, 1, 1]) / 2
# what the fit added to the plain skull and forehead is replaced by the smoothest shape that says the same: it had left lumps there
d_ = V - ident; ax_ = np.abs(MEAN[:, 0]); earz = (np.hypot((MEAN[:, 1] - .9) / 3.9, (MEAN[:, 2] - .4) / 3.3) < 1.15) & (ax_ > 4.5)
up_ = (MEAN[:, 1] > 5.6) | ((MEAN[:, 2] < 3.5) & (MEAN[:, 1] > -3) & ~earz) | ((ax_ > 5.2) & (MEAN[:, 1] > 1.5) & (MEAN[:, 2] < 8) & ~earz); src_ = np.where(up_)[0]; src_ = src_[::max(1, len(src_) // 420)]
smooth_ = RBFInterpolator(MEAN[src_], d_[src_], smoothing=60., neighbors=None); k_ = np.maximum(soft(5.4, 6.8, MEAN[:, 1]), soft(4.6, 5.6, ax_) * soft(1.2, 2.6, MEAN[:, 1]) * soft(8.5, 7., MEAN[:, 2])); k_ = np.maximum(k_, soft(3.5, 1.5, MEAN[:, 2]) * soft(-4, -2, MEAN[:, 1])); k_ = np.where(earz, k_ * soft(1., 1.15, np.hypot((MEAN[:, 1] - .9) / 3.9, (MEAN[:, 2] - .4) / 3.3)), k_)
d_ = d_ * (1 - k_[:, None]) + smooth_(MEAN) * k_[:, None]; d_ = iron(d_, 160, (0, -3.8, 10.5), (4.2, 3.0, 5), W); V = ident + d_; V = (V + V[MIR] * [-1, 1, 1]) / 2
V = V + ex(browInnerUp=.34, browOuterUp=.10, eyeSquint=.10, mouthFrown=.10)
# brow: a low straight ridge close over deep eyes
brush((2.4, 4.9, 10.0), (2.8, .8, 1.6), (0, .05, .03)); brush((0, 4.5, 11.), (1.2, 1., 1.4), (0, 0, .05))
# nose: long, straight, its tip a little heavy and rounded; wings small and close
brush((1.6, -.35, 11.0), (1.0, .9, 1.2), (-.12, -.06, .02)); brush((0, -.3, 13.1), (1.0, .8, .9), (0, .02, .04)); brush((.62, -.15, 12.5), (.9, .85, 1.0), (.17, -.03, .06)); brush((0, 2.2, 11.9), (.9, 1.9, 1.5), (0, 0, .11)); brush((0, -.1, 13.1), (1.3, 1.5, 1.6), (0, .14, .15)); brush((1.0, -.55, 11.9), (.7, .5, .9), (0, -.04, .02)); brush((.55, .9, 12.3), (.7, 1.6, 1.0), (.05, 0, .02)); brush((0, -1.0, 12.3), (1.6, .8, 1.5), (0, .16, .04)); brush((0, -.5, 12.9), (1.4, 1.3, 1.6), (0, .15, -.02))
brush((0, 1.25, 12.5), (.85, 1.2, 1.3), (0, 0, .12)); brush((0, -1.05, 12.7), (1.1, .65, 1.2), (0, -.17, .20)); brush((.55, -.75, 12.6), (.6, .7, .9), (.08, -.04, .03)); brush((0, -.1, 13.4), (1.0, .7, .7), (0, 0, -.07)); brush((0, -2.3, 12.1), (1.6, .7, 1.4), (0, 0, .09))  # from the profile of 1956: a little convex, the tip round and heavy below
# lips: the upper one thin with a clear bow, the lower one full and pushed forward, a dent under it
brush((0, -2.75, 12.2), (2.2, .55, 1.4), (0, -.02, .12)); brush((.55, -2.55, 12.1), (.55, .35, .9), (0, .06, .05)); brush((0, -4.15, 11.9), (2.0, .8, 1.5), (0, -.20, .30)); brush((0, -3.55, 11.9), (1.7, .45, 1.2), (0, .03, .07)); brush((0, -5.15, 11.2), (1.9, .55, 1.4), (0, 0, -.16)); brush((2.75, -3.45, 10.2), (.8, .6, 1.2), (-.05, -.03, -.04))
# cheeks flat under high bones, the jaw long and firm, the chin square
brush((4.4, -1.6, 8.6), (2.6, 3.0, 3.2), (-.10, 0, -.06)); brush((5.2, 1.0, 8.2), (1.9, 1.2, 2.5), (.08, .02, .08)); brush((1.7, -6.9, 9.8), (1.5, 1.4, 2.2), (.20, -.04, .12)); brush((5.6, -5.0, 4.6), (2.0, 2.0, 2.8), (.12, -.06, 0))
# the scalp above and behind the ears, where the ear was turned out of it
for s_ in (1, -1): V = iron(V, 40, (s_ * 7.1, 5.2, .9), (1.3, 1.0, 2.6), W, .6); V = iron(V, 40, (s_ * 6.5, -.9, -2.9), (1.6, 3.2, 1.5), W, .6)
# the ears lie a little closer to his head than the fit has them: about a centimetre at their edge
e_ = np.hypot((MEAN[:, 1] - .9) / 3.9, (MEAN[:, 2] - .4) / 3.3); far_ = np.abs(V[:, 0]); top_ = far_[e_ < 1.1].max(); k_ = .92 / (top_ - 6.9); V[:, 0] -= np.sign(V[:, 0]) * np.clip(far_ - 6.9, 0, None) * k_ * soft(1.4, 1.12, e_); print('ears', round(float(top_), 2), 'less', round(float(k_), 2))
# and back to the profile photographs of 1959: the forehead steeper, the nose nearer to the lip, narrower and lighter at its tip, the chin lower (centimetres, measured between the root of his nose and his mouth)
V[:, 2] -= (.30 * soft(4.6, 7.6, V[:, 1]) + .10 * np.exp(-((V[:, 1] - 4.9) / .9) ** 2)) * soft(3., 9., V[:, 2])
n_ = soft(10.3, 11.6, V[:, 2]) * soft(-1.75, -1.0, V[:, 1]) * soft(4.4, 2.2, V[:, 1]) * soft(2.6, 1.5, np.abs(V[:, 0])); V[:, 0] *= 1 - .15 * n_
brush((0, -.2, 13.2), (1.9, 2.0, 2.6), (0, .05, -.34)); brush((0, 1.5, 12.4), (1.3, 2.4, 2.2), (0, 0, -.09)); brush((0, -.95, 12.6), (1.3, .8, 1.6), (0, .07, -.04)); brush((.75, .35, 12.2), (.7, 1.3, 1.2), (-.05, 0, -.03))
brush((0, -2.6, 11.9), (2.2, 1.0, 1.8), (0, 0, .06)); brush((0, -4.1, 11.8), (2.0, .8, 1.6), (0, .03, -.06))
V[:, 1] -= .52 * soft(-4.6, -6.8, V[:, 1]) * soft(-10.5, -7.6, V[:, 1]) * soft(4.5, 8.5, V[:, 2])
V = (V + V[MIR] * [-1, 1, 1]) / 2
