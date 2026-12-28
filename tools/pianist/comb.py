"""A hairline on the surface of the skull and comb strokes running back from it."""

import numpy as np
from mesh import (
    arc,
    lift,
    pose,
    profile,
    rng,
    sides,
    smooth,
    surface,
    unit,
    xyz,
)
from numpy import cos, exp, pi, sin
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree


def style(world):
    # Longitude from the centre of the forehead. Sample the cranium in that
    # direction to follow the temples exactly, omitting the pinna of each ear.
    origin = np.array([0, 5, 0])

    def angles(v):
        x, y, z = np.moveaxis(v - origin, -1, 0)
        return np.arctan2(x, -z), np.arctan2(y, np.hypot(x, z))

    def vector(a, b):
        return xyz(sin(a) * cos(b), sin(b), -cos(a) * cos(b))

    u, v = np.meshgrid(np.linspace(-pi, pi, 321), np.linspace(-1.3, pi / 2, 120))
    rays = vector(u, v).reshape(-1, 3)
    r = world.run(
        np.broadcast_to(origin, rays.shape).astype("f"), rays.astype("f"), query="DISTANCE"
    ).reshape(u.shape)
    r = np.minimum(r, 130)
    ear = smooth(1.11, 1.42, abs(u)) * smooth(2.17, 1.85, abs(u)) * smooth(0.4, 0.1, v)
    r = np.minimum(r, 125 - 54 * ear)
    r = gaussian_filter(r, (1.2, 1.55))

    def radius(a, b):
        return map_coordinates(
            r,
            [(b + 1.3) * (r.shape[0] - 1) / (pi / 2 + 1.3), (a + pi) * (r.shape[1] - 1) / (2 * pi)],
            order=1,
            mode="nearest",
        )

    def edge(a):
        return (
            profile(
                [
                    [0, 0.616],
                    [0.25, 0.624],
                    [0.44, 0.613],
                    [0.62, 0.589],
                    [0.75, 0.464],
                    [0.88, 0.337],
                    [1.01, 0.285],
                    [1.08, 0.055],
                    [1.12, -0.274],
                    [1.26, -0.329],
                    [1.355, -0.253],
                    [1.389, -0.064],
                    [1.52, 0.122],
                    [1.69, 0.157],
                    [1.94, -0.13],
                    [2.09, -0.42],
                    [2.28, -0.515],
                    [2.57, -0.61],
                    [pi, -0.697],
                ],
                abs(a),
            )[0]
            + 0.024 * sin(6 * a) * smooth(1.3, 0.4, abs(a))
            - 0.048 * exp(-(((a + 0.5) / 0.24) ** 2))
        )

    def anchor(a):
        return vector(a, edge(a)) * lift(radius(a, edge(a))) + origin

    seam = arc(
        [
            anchor(np.array([-0.64]))[0],
            [-48, 78, -45],
            [-48, 90, -18],
            [-45, 88, 14],
            [-39, 82, 42],
            [-26, 67, 65],
        ],
        150,
    )
    parting = cKDTree(unit(seam - origin))

    def cap(a, b):
        d = vector(a, b)
        dist = parting.query(d.reshape(-1, 3))[0].reshape(a.shape) * 87
        height = (b - edge(a)) * 87
        deep = (
            2
            + 7 * smooth(-0.23, 0.54, b)
            + 8.7 * smooth(0.28, 0.92, b) * smooth(0.15, 0.83, -d[..., 2] + 0.32)
        )
        deep += 2.9 * exp(-(((a - 0.25) / 0.8) ** 2) - ((b - 0.97) / 0.42) ** 2)
        deep *= smooth(-1.5, 17, height) ** 0.62
        deep *= 1 - 0.47 * exp(-(((abs(a) - 1.21) / 0.26) ** 2) - ((b - 0.03) / 0.3) ** 2)
        deep *= 1 - 0.79 * exp(-((dist / 4.7) ** 2))
        deep += 0.97 * smooth(0, 7, height)
        deep += 0.43 * sin(14 * a + 2 * b) * cos(b) + 0.5 * sin(26 * b - 5 * a) * cos(b)
        return origin + lift(radius(a, b) + deep) * d, height

    a, b = np.meshgrid(np.linspace(-pi, pi, 156, endpoint=False), np.linspace(0, 1, 65))
    b = (edge(a) - 0.018) * (1 - b) + pi / 2 * b
    p, h = cap(a, b)
    scalp = parting.query(vector(a, b).reshape(-1, 3))[0].reshape(a.shape) * 87
    chart = np.stack([(a + pi) / (2 * pi), (b + 1.3) / 3], axis=-1)
    surface(
        "hair", pose(p), "head", flip=True, detail=(h + 10) / 63.75, uv=chart, tone=exp(-((scalp / 2) ** 2))
    )
    # A family of guide strokes on each side. The forehead goes up and over
    # to the player's right. The temples go behind the ears and fan out.
    guides = [
        [
            [-47, 74, -59],
            [-40, 89, -32],
            [-29, 102, 2],
            [-16, 88, 47],
            [-7, 63, 76],
            [3, 23, 99],
            [5, -26, 90],
            [7, -52, 75],
        ],
        [
            [-27, 72, -75],
            [-13, 95, -56],
            [6, 108, -22],
            [18, 102, 15],
            [28, 77, 59],
            [29, 40, 86],
            [23, -11, 94],
            [18, -48, 75],
        ],
        [
            [8, 72, -83],
            [28, 89, -56],
            [44, 85, -25],
            [52, 76, 15],
            [53, 57, 51],
            [48, 26, 71],
            [41, -10, 79],
            [32, -43, 67],
        ],
        [
            [36, 67, -67],
            [49, 73, -48],
            [59, 71, -20],
            [64, 59, 12],
            [64, 45, 43],
            [59, 22, 61],
            [54, -7, 65],
            [44, -37, 60],
        ],
        [
            [50, 52, -59],
            [60, 54, -38],
            [67, 52, -15],
            [69, 43, 9],
            [69, 32, 31],
            [64, 16, 48],
            [58, -6, 57],
            [51, -30, 54],
        ],
        [
            [58, 34, -52],
            [63, 36, -32],
            [69, 32, -14],
            [71, 27, 9],
            [71, 21, 28],
            [66, 8, 42],
            [61, -9, 48],
            [56, -29, 46],
        ],
        [
            [64, 18, -41],
            [66, 20, -28],
            [70, 20, -12],
            [72, 19, 6],
            [72, 14, 24],
            [67, 6, 36],
            [63, -6, 43],
            [58, -22, 43],
        ],
        [
            [66, 0, -34],
            [67, 6, -25],
            [70, 12, -10],
            [71, 15, 7],
            [72, 11, 22],
            [67, 5, 31],
            [64, -1, 38],
            [60, -15, 41],
        ],
    ]
    other = [
        [
            [-47, 71, -62],
            [-54, 73, -39],
            [-58, 75, -14],
            [-56, 76, 12],
            [-49, 68, 42],
            [-37, 45, 74],
            [-23, 0, 90],
            [-11, -51, 76],
        ],
        [
            [-54, 59, -56],
            [-58, 62, -41],
            [-63, 63, -17],
            [-64, 61, 11],
            [-61, 49, 43],
            [-54, 29, 69],
            [-44, -8, 75],
            [-32, -43, 65],
        ],
    ] + [(np.array(g) * [-1, 1, 1]).tolist() for g in guides[4:]]
    paths = []
    for controls, starts, total in [
        (guides, [-0.62, -0.34, 0.08, 0.51, 0.73, 0.96, 1.06, 1.095], 990),
        (other, [-0.66, -0.75, -0.86, -1, -1.06, -1.095], 453),
    ]:
        u = rng.uniform(0, len(controls) - 1, total)
        a = np.interp(u, np.arange(len(starts)), starts)
        line = CubicSpline(np.arange(len(controls)), controls, axis=0)(u)
        line[:, 0] = anchor(a)
        paths.append(line)
    # Shorter hairs on the two sideburns, and over the rear crown.
    for s, k in sides:
        a = rng.uniform(1.096, 1.36, 211) * s
        b = edge(a) + rng.uniform(0, 0.35, len(a))
        t = np.linspace(0, 1, 8)
        ang = lift(a) + lift(s * rng.uniform(0.03, 0.16, len(a))) * t
        paths.append(vector(ang, lift(b) + lift(rng.uniform(0.13, 0.41, len(a))) * t) * 70 + origin)
    a = rng.uniform(-pi, pi, 465)
    bb = np.where(abs(a) > 1.65, rng.uniform(0.14, 1.52, len(a)), rng.uniform(0.88, 1.51, len(a)))
    t = np.linspace(0, 1, 8)
    d = vector(a, bb)
    h = vector(np.sign(a) * (pi - (pi - abs(a)) * 0.63), np.maximum(edge(a) + 0.11, bb - 1.08))
    paths.append(origin + 95 * (d[:, None, :] * (1 - lift(t)) + h[:, None, :] * lift(t)))
    # Short fine hairs break the line above the ears and at the nape.
    wisps = 432
    angle = rng.uniform(-pi, pi, wisps)
    angular = lift(angle) + np.sign(lift(angle)) * 0.065 * t + lift(rng.normal(0, 0.038, wisps)) * t
    b0 = edge(angle) + rng.uniform(-0.048, 0.043, wisps)
    b1 = lift(b0) + lift(rng.uniform(0.09, 0.27, wisps)) * t
    paths.append(origin + vector(angular, b1) * 86)
    paths = np.concatenate(paths)
    count = len(paths)
    n = 21
    t = np.linspace(0, 1, n)
    # Vary lengths, direction, flyaways and tightness of each stroke.
    end = rng.uniform(0.6, 1.0, (count, 1))
    start = rng.uniform(-0.022, 0.03, (count, 1))
    t0 = start + (end - start) * t
    at = np.arange(count)[:, None]
    line = np.stack(
        [map_coordinates(c.T, [at + 0 * t, t0 * 7], order=3, mode="nearest") for c in paths.T], axis=-1
    )
    line += rng.normal(0, 0.56, (count, 1, 3)) + rng.normal(0, 0.75, (count, 1, 3)) * lift(sin(t * 4.2))
    a, b = angles(line)
    p, h = cap(a, b)
    out = unit(p - origin)
    stray = rng.random((count, 1)) ** 12
    at_temple = smooth(1.05, 1.12, abs(a)) * smooth(1.48, 1.35, abs(a)) * smooth(0.33, -0.16, b)
    length = 1.12 + stray * 1.72 + rng.normal(0, 0.49, (count, 1))
    offset = length * (0.6 + 0.6 * sin(t * pi)) + sin(11 * t + lift(rng.random(count) * 9)) * 0.33
    offset -= smooth(1.6, 0.7, abs(a)) * 1.65 * lift(np.arange(count) >= count - 465 - wisps)
    offset -= smooth(0.13, 0, t) * 1.3 + smooth(0.8, 1, t) * 1.1 + smooth(0, -5, h) * 3
    offset *= 1 - 0.38 * at_temple
    offset[-wisps:] = 0.46 + 0.47 * sin(t * pi)
    p += lift(offset) * out
    width = rng.uniform(0.28, 0.92, count) * (1 - 0.69 * stray[:, 0])
    width[-wisps:] = rng.uniform(0.09, 0.28, wisps)
    lit = np.round(255 * (0.45 + 0.53 * smooth(-3, 6, h)) * (1 - 0.43 * at_temple))
    how = np.stack(
        [
            rng.uniform(145, 255, count),
            width * 100,
            np.clip(np.linalg.norm(np.diff(p, axis=1), axis=2).sum(1) * 1.8, 1, 255),
            np.clip(103 + 50 * sin(paths[:, 0, 0] * 0.63) + rng.normal(0, 31, count), 0, 255),
        ],
        axis=1,
    )
    return pose(p), lit, how
