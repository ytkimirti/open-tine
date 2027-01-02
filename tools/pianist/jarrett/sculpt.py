# the modelling itself, run by head.py: every line pushes the skin round one point (centimetres)
# first what the fit left uneven round the mouth, under the moustache where the photographs say little, is spread wide
W = around(T, n0); d_ = iron(V - MEAN, 160, (0, -3.6, 10.5), (4.4, 3.0, 5), W); V = MEAN + d_; V = (V + V[MIR] * [-1, 1, 1]) / 2
# the jawbone, from under the ear to the chin: where it runs, which way is out and which way is down (skin.py darkens below it)
JAW = np.array([(6.45, -1.9, 1.7), (6.3, -4.3, 2.5), (6.1, -5.15, 4.1), (5.6, -6.0, 5.9), (4.75, -6.85, 7.6), (3.5, -7.45, 9.1), (2.2, -7.6, 10.0)]); JAW = V[cKDTree(MEAN).query(JAW)[1]]; JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 30, mode='edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = np.tile([1., 0, 0], (400, 1)); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2])
# seen through the cameras of the photographs: his eyes are longer and lower than this face's, their outer corners hang a little, and the skin above folds down to the lashes; his mouth is a little wider and never sulks
for s_ in (1, -1):
    q_ = (MEAN - np.array([s_ * 3.03, 3.45, 9.2])) * [s_, 1, 1]; near_ = np.clip(1 - ((q_ / [2.5, 1.5, 2.4]) ** 2).sum(1), 0, 1) ** .8 * (q_[:, 2] > -2.4); lat_ = np.clip(q_[:, 0], -1.3, 1.6) / 1.3; rim_w = np.clip(1 - ((q_ / [2.2, 1.35, 2.2]) ** 2).sum(1), 0, 1) ** .7; shut_ = np.where(q_[:, 1] > 0, .0, .08) * np.clip(q_[:, 1], -.6, .6) / .6
    V = V + near_[:, None] * np.stack([s_ * np.where(lat_ > 0, .22, .05) * lat_, -.11 * np.clip(lat_, 0, 1.2) ** 2, -.10 * np.clip(lat_, 0, 1.2) ** 2], 1) + rim_w[:, None] * np.stack([0 * lat_, -shut_, .28 * np.abs(shut_)], 1)
brush((3.7, 4.55, 9.2), (1.7, .65, 1.6), (.02, -.20, .07)); brush((2.5, 4.5, 9.5), (1.0, .5, 1.4), (0, -.08, .03))
V = V + .13 * ex(eyeSquint=1.) + .19 * ex(mouthSmile=1.) + .05 * ex(mouthDimple=1.)
# the corners of his mouth lie level with its middle or above it; the lower lip is the fuller one
brush((2.55, -3.35, 9.4), (1.3, .95, 1.8), (.02, .12, 0)); brush((0, -4.15, 11.2), (1.7, .62, 1.6), (0, -.05, .14)); brush((3.9, -6.6, 7.9), (1.9, 1.7, 2.4), (-.14, .02, 0))
# high cheekbones over hollow cheeks, and a fold from the wing of the nose past the corner of the mouth
brush((4.9, -1.2, 8.1), (1.7, 2.1, 2.4), (-.29, 0, -.08)); brush((4.7, 1.55, 8.5), (1.5, .9, 1.8), (.09, .05, .05))
def crease_(pts, deep, wide, lip):
    global V
    p = np.array(pts); q = np.stack([np.interp(np.linspace(0, len(p) - 1, 60), np.arange(len(p)), p[:, k]) for k in (0, 1)], 1); X = np.c_[np.abs(MEAN[:, 0]), MEAN[:, 1]]; d, i = cKDTree(q).query(X); t = unit(np.gradient(q, axis=0))[i]; s = (X - q[i]) @ np.array([1., 0]) ; ends = np.clip(i / 14, 0, 1) * np.clip((59 - i) / 14, 0, 1) * (MEAN[:, 2] > 6); N = normals(V, T); V = V + N * (ends * (-deep * np.exp(-(d / wide) ** 2) + lip * np.exp(-((d - wide * 1.9) / (wide * 1.1)) ** 2) * (s > 0)))[:, None]
crease_([(1.85, .1), (2.3, -.75), (2.8, -1.6), (3.15, -2.4), (3.35, -3.1)], .11, .28, .08)
# the nose a little shorter; a straight bridge with flat sides, then a tip of its own, almost square
brush((0, -.45, 12.3), (2.3, 1.45, 3.2), (0, .21, -.03)); brush((.55, 2.2, 10.95), (.42, 1.9, .9), (.10, 0, .07)); brush((1.05, 2.0, 10.3), (.45, 1.8, .9), (-.05, 0, -.07)); brush((.5, .15, 12.75), (.45, .55, .7), (.09, .02, .05)); brush((0, 1.05, 12.3), (1.0, .42, .9), (0, 0, -.06))
# the tip hangs a little, so that from the front little is seen of his nostrils
brush((0, .1, 13.0), (1.15, .95, 1.6), (0, -.15, .03))
# in profile (MAIN): the chin stands behind the lips, the brows stand over the root of the nose, the tip is square, the lower lip full
brush((0, -7.3, 9.9), (2.8, 2.0, 2.8), (0, .03, -.52)); brush((1.3, 4.95, 10.0), (2.3, .75, 1.7), (0, 0, .17)); brush((0, .5, 13.0), (1.0, .95, 1.5), (0, -.24, .10)); brush((0, 2.3, 11.6), (.75, 1.5, 1.4), (0, 0, .12)); brush((0, -3.2, 11.3), (1.9, 1.5, 1.6), (0, 0, .13)); brush((0, -4.05, 11.3), (1.6, .55, 1.4), (0, -.03, .15)); brush((0, -2.4, 11.4), (1.7, .7, 1.4), (0, 0, -.10))
# seen beside the other men he was a mask with a beak: the brow stands out over the root of the nose, his eyes lie deeper, the bridge has its hump, and the tip is heavy and round and hangs, with a broad underside
brush((2.3, 4.65, 9.9), (2.2, 1.35, 1.9), (0, -.03, .15)); brush((0, 4.7, 10.2), (1.6, 1.6, 1.5), (0, 0, .07)); brush((3.9, 4.55, 8.9), (1.7, 1.1, 1.6), (.03, -.05, .11)); brush((0, 3.55, 10.5), (1.2, 1.2, 1.2), (0, 0, -.11)); brush((1.55, 3.75, 9.5), (.75, .7, 1.0), (0, 0, -.16))
brush((0, 2.2, 11.5), (.9, 1.6, 1.3), (0, 0, .13)); brush((0, .9, 12.3), (1.0, .95, 1.1), (0, .05, .12)); brush((0, -.35, 13.1), (.9, .65, .8), (0, 0, -.13)); brush((0, -.80, 12.5), (1.0, .75, 1.0), (0, -.17, .30)); brush((.62, -.35, 12.5), (.65, .75, .9), (.13, -.03, .05)); brush((1.35, -.25, 11.2), (.7, .8, 1.0), (.09, -.04, .04))
brush((0, 7.9, 9.4), (5.0, 2.9, 2.6), (0, 0, .30)); brush((4.6, 1.4, 8.6), (1.7, 1.0, 1.8), (.10, 0, .10)); brush((4.6, -1.9, 8.0), (1.6, 1.8, 2.2), (-.12, 0, -.06))
V = iron(V, 7, (0, -.35, 12.7), (1.7, 1.5, 1.9), W, .5); brush((0, -.35, 13.0), (1.1, 1.0, 1.1), (0, 0, .07))
