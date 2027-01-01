"""Sixteen tufts of tightly curled hair as they look from the side, each 15.6 x 20 mm, for the leaves of hair.py. Every hair is a screw line that widens and wanders, drawn from back to front. Red: how far in front it lies; green: how much of the spot is covered; blue: which way the hair runs. -> curls.png"""
from common import *; import cv2
S, SS = 256, 4; out = np.zeros((S * 4, S * 4, 3), np.uint8); W_, H_ = 15.6, 20.
for tile in range(16):
    rng = np.random.default_rng(100 + tile); segs = []
    for k in range(int(rng.integers(38, 46))):  # a ringlet: a few hairs that turn together
        long_ = rng.uniform(3.5, 10.); n = int(long_ * 16); s = np.linspace(0, 1, n); y0 = 15.5 * rng.beta(.9, 1.5) - 1.5; lean = rng.normal(0, .55 + .5 * (y0 > 7)); deep = rng.normal(0, .9); x0 = rng.normal(0, 3.4) * (1 - .25 * (y0 > 9)); over = rng.normal(0, .9); z0 = rng.normal(0, 2.6)
        way = np.stack([np.sin(lean + over * s), np.cos(lean + over * s) * np.cos(deep), np.sin(deep) * np.ones(n)], 1); ax = np.array([x0, y0, z0]) + np.cumsum(way, 0) / 16; t = unit(way.mean(0)); a = unit(np.cross(t, [.2, .1, 1.])); b = np.cross(t, a); R0 = rng.choice([.5, .8, 1.15, 1.6], p=[.2, .35, .3, .15]) * rng.uniform(.85, 1.15); turns = long_ / rng.uniform(1.5, 2.9); hand = rng.choice([-1, 1]); ph0 = rng.uniform(0, 6.28); wob = rng.uniform(0, 6)
        for c in range(int(rng.integers(2, 6))):
            rad = R0 * (.7 + .5 * s) * rng.uniform(.82, 1.2) * (1 + .15 * np.sin(s * 9 + rng.uniform(0, 6))); ph = ph0 + rng.normal(0, .35) + s * turns * rng.uniform(.95, 1.05) * 2 * np.pi * hand + .7 * np.sin(s * 5 + wob); P = ax + rng.normal(0, .22, 3) + (a * np.cos(ph)[:, None] + b * np.sin(ph)[:, None]) * rad[:, None]
            q = np.c_[(P[:, 0] / W_ + .5) * S * SS, (1 - P[:, 1] / H_) * S * SS, P[:, 2]]; ang = np.arctan2(-(q[1:, 1] - q[:-1, 1]), q[1:, 0] - q[:-1, 0]) % np.pi; wide = rng.uniform(.08, .125); m = int(n * rng.uniform(.7, 1))
            for i in range(m - 1): segs.append((q[i, 2], q[i], q[i + 1], ang[i], wide * (1 - .5 * (i / m) ** 3)))
    segs.sort(key=lambda g: g[0]); im = np.zeros((S * SS, S * SS, 3), np.float32); pad = 3 * SS
    for z, p, q, a, w in segs: cv2.line(im, (int(p[0] * 8), int(p[1] * 8)), (int(q[0] * 8), int(q[1] * 8)), (a / np.pi, 1., float(np.clip(.5 + z / 9, .08, 1))), max(1, int(round(w / W_ * S * SS))), cv2.LINE_AA, 3)
    im[:, :pad] = im[:, -pad:] = im[:pad] = 0; cov = cv2.resize(im[..., 1], (S, S), interpolation=cv2.INTER_AREA); m = np.maximum(cov, .004)[..., None]; t = cv2.resize(im * im[..., 1:2], (S, S), interpolation=cv2.INTER_AREA) / m; t[..., 1] = cov
    # where there is no hair the colour of the nearest goes on, so that smaller pictures of it stay clean
    from scipy import ndimage as nd; i = nd.distance_transform_edt(cov < .15, return_distances=False, return_indices=True); t[..., 0], t[..., 2] = t[..., 0][tuple(i)], t[..., 2][tuple(i)]; y, x = divmod(tile, 4); out[y * S:(y + 1) * S, x * S:(x + 1) * S] = np.clip(t * 255 + .5, 0, 255).astype('u1')
cv2.imwrite(WORK + 'curls.png', out); print('covered', round(float((out[..., 1] > 110).mean()), 3))
