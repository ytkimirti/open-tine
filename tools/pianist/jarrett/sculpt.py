# the modelling itself, run by head.py: every line pushes the skin round one point (centimetres)
# first what the fit left uneven round the mouth, under the moustache where the photographs say little, is spread wide
W = around(T, n0); d_ = iron(V - MEAN, 160, (0, -3.6, 10.5), (4.4, 3.0, 5), W); V = MEAN + d_; V = (V + V[MIR] * [-1, 1, 1]) / 2
# the jawbone, from under the ear to the chin: where it runs, which way is out and which way is down (skin.py darkens below it)
JAW = np.array([(6.45, -1.9, 1.7), (6.3, -4.3, 2.5), (6.1, -5.15, 4.1), (5.6, -6.0, 5.9), (4.75, -6.85, 7.6), (3.5, -7.45, 9.1), (2.2, -7.6, 10.0)]); JAW = V[cKDTree(MEAN).query(JAW)[1]]; JT = np.linspace(0, len(JAW) - 1, 400); JP = np.stack([np.interp(JT, np.arange(len(JAW)), JAW[:, k]) for k in range(3)], 1); JP = np.stack([np.convolve(np.pad(JP[:, k], 30, mode='edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1); JD = unit(np.gradient(JP, axis=0)); JO = np.tile([1., 0, 0], (400, 1)); JO = unit(JO - (JO * JD).sum(1, keepdims=True) * JD); JN = np.cross(JD, JO); JN *= -np.sign(JN[:, 1:2])
# seen through the cameras of the photographs: his eyes are longer and lower than this face's, their outer corners hang a little, and the skin above folds down to the lashes; his mouth is a little wider and never sulks
for s_ in (1, -1):
    q_ = (MEAN - np.array([s_ * 3.03, 3.45, 9.2])) * [s_, 1, 1]; near_ = np.clip(1 - ((q_ / [2.5, 1.5, 2.4]) ** 2).sum(1), 0, 1) ** .8 * (q_[:, 2] > -2.4); lat_ = np.clip(q_[:, 0], -1.3, 1.6) / 1.3; rim_w = np.clip(1 - ((q_ / [2.1, .95, 2.2]) ** 2).sum(1), 0, 1) ** .7
    V = V + near_[:, None] * np.stack([s_ * np.where(lat_ > 0, .40, .10) * lat_, -.19 * np.clip(lat_, 0, 1.2) ** 2, -.10 * np.clip(lat_, 0, 1.2) ** 2], 1) + rim_w[:, None] * np.stack([0 * lat_, -.10 * np.clip(q_[:, 1], -.6, .6) / .6, 0 * lat_], 1)
brush((3.7, 4.55, 9.2), (1.7, .65, 1.6), (.02, -.20, .07)); brush((2.5, 4.5, 9.5), (1.0, .5, 1.4), (0, -.08, .03))
V = V + .12 * ex(eyeSquint=1.) + .16 * ex(mouthSmile=1.)
