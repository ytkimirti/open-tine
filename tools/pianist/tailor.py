"""Tailor the clothes in the seated pose, in the bind space of the hands."""

import itertools

import numpy as np
from mesh import (
    X,
    Y,
    Z,
    arc,
    lift,
    mix,
    model,
    origin,
    profile,
    sides,
    smooth,
    sphere,
    ss,
    surface,
    tube,
    unit,
    xyz,
)
from numpy import cos, exp, pi, sin


def spine(y):
    stops = [
        (-52, "root"),
        (28, "spine05"),
        (110, "spine04"),
        (206, "spine03"),
        (300, "spine02"),
        (366, "spine01"),
        (431, "neck01"),
    ]
    a = 1
    w = {}
    for (low, k), (high, _) in itertools.pairwise(stops):
        b = smooth(low, high, y)
        w[k] = a - b
        a = b
    w["neck01"] = a
    return w


def fabric(name, p, flip=False, wrap=False, **options):
    """Pattern coordinates follow the cut of each panel, with seam allowance."""
    u = np.linalg.norm(np.diff(p, axis=1), axis=-1).cumsum(axis=1)
    v = np.linalg.norm(np.diff(p, axis=0), axis=-1).cumsum(axis=0)
    uv = np.stack([np.pad(u, ((0, 0), (1, 0))) / 1500, np.pad(v, ((1, 0), (0, 0))) / 1100], axis=2)
    surface(name, p, spine(p[:, :, 1]), flip=flip, wrap=wrap, uv=uv, **options)


# Horizontal cuts through the back, waist, chest and shoulder pads.
def chest(y):
    return profile(
        [
            [-194, 219, 1005, 181],
            [-120, 227, 990, 174],
            [-49, 218, 977, 163],
            [4, 185, 987, 146],
            [55, 183, 992, 148],
            [115, 183, 991, 143],
            [200, 188, 981, 154],
            [267, 195, 952, 166],
            [324, 207, 936, 171],
            [366, 216, 923, 160],
            [389, 206, 908, 147],
            [411, 186, 913, 117],
            [431, 134, 900, 92],
            [448, 76, 886, 64],
            [459, 1, 875, 1],
        ],
        y,
    )


def gap(y):
    return profile(
        [
            [-190, 0.8],
            [-133, 0.69],
            [-64, 0.56],
            [-18, 0.37],
            [29, 0.11],
            [87, 0.016],
            [144, 0.031],
            [239, 0.16],
            [313, 0.32],
            [351, 0.367],
            [386, 0.439],
            [413, 0.542],
            [440, 0.3],
        ],
        y,
    )[0]


def coat(a, y, off=0):
    width, mid, depth = chest(y)
    # Compression of the wool over the hips, and diagonal drag from armhole to chest.
    side = sin(a)
    k = y + 34 * cos(a) + 17 * sin(a * 2)
    folds = (3.1 * cos(k * 0.081) + 1.8 * sin(k * 0.153 + 4 * side) + 3.6 * sin(0.047 * y + 5 * a)) * exp(
        -(((y - 112) / 132) ** 2)
    )
    folds -= 7.8 * exp(-(((k - 66) / 12) ** 2)) * abs(side)
    folds += 4.5 * sin(6 * a + y * 0.027) * smooth(320, 125, y)
    folds += 2.9 * sin(9 * a - y * 0.045) * smooth(356, 222, y) * smooth(-11, 155, y)
    folds += sin(18 * a - y * 0.02) * 1.25
    folds *= 0.76 * smooth(441, 369, y)
    # Shallow seam down each side of the back.
    line = abs(np.arctan2(sin(a), cos(a))) - 2.33 - 0.1 * cos(y * 0.01)
    folds -= 1.7 * exp(-((line / 0.029) ** 2)) * smooth(390, 347, y)
    pad = off + folds
    x = (width + pad) * ss(sin(a), 0.9)
    z = mid - (depth + pad) * ss(cos(a), 0.89)
    # Lay the skirt over the top and side of the thigh.
    drape = smooth(1030, 910, z) * smooth(33, -62, y)
    outer = np.sqrt(np.clip(1 - ((y + 83) / 113) ** 2, 0, 1))
    # Keep the tucked shirt beneath the drape, including the flat side.
    extent = 109 + 111 * outer + off
    x += np.sign(x) * np.maximum(0, extent - abs(x)) * drape
    z -= 73 * drape * smooth(1.43, 0.55, abs(np.arctan2(sin(a), cos(a))))
    # The neckline falls away beneath the folded collar.
    y = y - 42 * smooth(285, 426, y) * smooth(0.47, 1.0, cos(a))
    return xyz(x, y, z)


def coat_body():
    t, v = np.meshgrid(np.linspace(0, 1, 128), np.linspace(0, 1, 102))
    y = -176 + 635 * v
    a = gap(y) + (2 * pi - 2 * gap(y)) * t
    # Tails fan out behind the seat, opening in a short centre vent.
    y += (
        50 * smooth(1.52, 0.25, np.minimum(a, 2 * pi - a))
        + 10 * cos(3 * a + 0.4)
        + 30 * exp(-(((a - pi) / 0.13) ** 2))
    ) * smooth(0.32, 0, v)
    a = gap(y) + (2 * pi - 2 * gap(y)) * t
    p = coat(a, y)
    fabric("jacket", p, flip=True)
    for line in (p[0], p[:-5, 0], p[:-5, -1]):
        tube("jacket", line, 1.14, spine(line[:, 1, None]), axis=X)
    for s, k in sides:
        # Welt and flap, both cut against the finished coat, wrapping round
        # the waist. Topstitching stays on the outer face through the bend.
        u, v = np.meshgrid(np.linspace(0, 1, 32), np.linspace(0, 1, 13))
        a = s * (0.76 + u * 0.927)
        y = 57 - 12 * u - 54 * v + 6 * v**5 * (2 * u - 1) ** 10
        flap = coat(a, y, 5 + 2 * v + 1.5 * sin(u * pi) + 2 * cos(4 * u) * v)
        fabric("jacket", flap, flip=s < 0)
        edge = np.concatenate([flap[::-1, 0], flap[-1, 1:], flap[-2::-1, -1]])
        # Turn the edge under instead of laying a line across the cloth.
        lining = coat(a, y, -0.9)
        inside = np.concatenate([lining[::-1, 0], lining[-1, 1:], lining[-2::-1, -1]])
        fabric("jacket", np.stack([edge, inside]), flip=s < 0, tone=0.25)
        a = s * (0.745 + u * 0.96)
        welt = coat(a, 65 - 12 * u - v * 8, 3 + 3 * sin(pi * v))
        fabric("jacket", welt, flip=s < 0, tone=0.13)
        # Notched lapels. The crease runs from fastening button to collar.
        v, u = np.meshgrid(np.linspace(0, 1, 30), np.linspace(0, 1, 14), indexing="ij")
        y = 99 + 240 * v + 19 * u * v
        a = s * (gap(y) + 0.46 * u * v**0.78)
        p = coat(a, y, 3 + v * (5 + 6 * sin(u * pi) + 2 * u))
        fabric("jacket", p, flip=s > 0)
        edge = np.concatenate([p[::-1, -1], p[0, -2::-1], p[1:, 0], p[-1, 1:]])
        tube("jacket", edge, 0.89, spine(edge[:, 1, None]), axis=Z)
        # Collar with swept points.
        y = 347 + 72 * v + 14 * u + 1 * u * v
        a = s * (gap(y) + 0.373 * u)
        p = coat(a, y, 4 + 4 * u + 2 * sin(v * pi))
        fabric("jacket", p, flip=s > 0)
        edge = np.concatenate([p[::-1, 0], p[0, 1:], p[1:, -1]])
        tube("jacket", edge, 1.14, spine(edge[:, 1, None]), axis=Z)
    # Button and buttonhole side, and chest welt.
    for y in [39, 102]:
        pos = coat(gap(y) + 0.066, y, 4.6)
        sphere("button", pos, [8, 8, 2.7], spine(float(y)))
    u, v = np.meshgrid(np.linspace(0, 1, 25), np.linspace(0, 1, 6))
    welt = coat(-0.592 - u * 0.68, 238 + 20 * u + 17 * v, 2 + 2.5 * sin(v * pi))
    fabric("jacket", welt)
    tube("jacket", welt[-1], 1.3, spine(welt[-1, :, 1, None]), axis=Y)


def shirt():
    a, y = np.meshgrid(np.linspace(-1.3, 1.3, 42), np.linspace(-57, 388, 52))
    p = coat(a, y, -10 + 2.5 * cos(17 * a + sin(y * 0.036)) + 0.9 * sin(y * 0.09 + 6 * a))
    fabric("shirt", p, flip=True)
    # Shirt placket, stud buttons.
    a, y = np.meshgrid(np.linspace(-0.073, 0.073, 7), np.linspace(25, 357, 48))
    fabric("shirt", coat(a, y, -8.4), flip=True)
    for y in [80, 166, 248, 323]:
        sphere("pad", coat(0, y, -6), [5.5, 5.5, 2], spine(float(y)), m=10, n=6)
    # The collar axis points up the bent neck. Sections run from the throat
    # beneath the chin to the nape, the lining turning in against the skin.
    a, v = np.meshgrid(np.arange(88) * 2 * pi / 88, np.linspace(0, 1, 16))

    def band(width, height, depth, y, z):
        return xyz(width * sin(a), y - height * cos(a), z - depth * cos(a))

    p = band(87 - 28 * v, 59 + 4 * v, 62 - 14 * v, 351 + 53 * v, 847 - 40 * v)
    fabric("shirt", p, flip=True, wrap=True)
    inner = xyz(32 * sin(a[-1]), 390 - 62 * cos(a[-1]), 811 - 30 * cos(a[-1]))
    fabric("shirt", np.stack([p[-1], inner], axis=0), flip=True, wrap=True)
    # Stand and roll of the jacket collar. Open at the front for the shirt.
    a = 0.7 + a * (1 - 1.4 / (2 * pi))
    p = band(106 - 39 * v, 68 + 1 * v, 71 - 17 * v, 371 + 26 * v, 855 - 40 * v)
    fabric("jacket", p, flip=True)
    tube("jacket", p[-1], 1.45, spine(p[-1, :, 1, None]), axis=Y)
    lining = band(64 - 10 * v, 61 + 4 * v, 54 - 9 * v, 373 + 19 * v, 841 - 31 * v)
    fabric("jacket", np.stack([p[-1], lining[-1]]), flip=True)
    for i in [0, -1]:
        fabric("jacket", np.stack([p[:, i], lining[:, i]]), flip=i == 0)
    for s, k in sides:
        u, v = np.meshgrid(np.linspace(0, 1, 12), np.linspace(0, 1, 16))
        # Folded points of the shirt.
        x = s * (13 + 55 * u + v * (25 - 32 * u))
        y = 314 + 40 * u - v * (62 + 13 * u)
        z = 770 + 37 * u + v * (12 + 28 * u) - 6 * sin(v * pi)
        p = xyz(x, y, z)
        fabric("shirt", p, flip=s < 0)
        tube("shirt", p[:, 0], 1.12, spine(p[:, 0, 1, None]), axis=Z)
        # Small tied bow, gathered into a knot.
        a, u = np.meshgrid(np.arange(24) * pi / 12, np.linspace(0, 1, 18))
        p = xyz(
            s * (8 + 40 * u),
            282 + (9 + 11 * u) * ss(sin(a), 0.64) + 3 * u,
            770 + 7 * u - (5 + 3 * u) * cos(a) + 3 * cos(4 * a + u) * sin(pi * u),
        )
        fabric("bow", p, wrap=True, flip=s < 0)
        sphere("bow", [s * 47, 285, 777], [2.5, 22, 8], spine(285))
    sphere("bow", [0, 282, 765], [14, 14, 9], spine(282))


def sleeves():
    for s, k in sides:
        up, lo = "upperarm01." + k, "lowerarm01." + k
        shoulder, elbow, wrist = origin(up), origin(lo), np.array(model["wrist"][k])
        fore = unit(wrist - elbow)
        # Sections orthogonal to the arm, turning continuously through the elbow.
        rings = [
            [-76, 1, 1],
            [-69, 27, 36],
            [-50, 45, 56],
            [-23, 69, 76],
            [16, 77, 80],
            [64, 68, 73],
            [150, 62, 70],
            [222, 57, 65],
            [251, 57, 61],
            [277, 57, 61],
            [300, 58, 60],
            [343, 58, 59],
            [404, 53, 51],
            [466, 47, 44],
            [511, 41, 35],
            [527, 40.5, 33.5],
            [531, 40, 33],
            [533, 39.6, 32.7],
            [534, 37, 30],
            [519, 36, 29],
            [496, 37, 30],
        ]
        t = np.concatenate([np.linspace(-76, 511, 119), [516, 522, 527, 531, 533, 534, 519, 496]])[:, None]
        w, h = profile(rings[:-2], t)
        w[-2:], h[-2:] = [[36], [37]], [[29], [30]]
        # The crease at the inner elbow is shallower than the one over the point.
        d = unit(elbow - shoulder)
        f = smooth(216, 353, t)
        c0 = elbow + lift(t - 281) * d
        c1 = elbow + lift(t - 281) * fore
        c = c0 * (1 - lift(f)) + c1 * lift(f)
        rot = unit((1 - lift(f)) * d + lift(f) * fore)
        j = unit(np.cross(rot, X))
        i = np.cross(j, rot)
        # Match the elliptical shirt cuff on the tracked forearm.
        a = np.arange(52) * 2 * pi / 52
        outer = cos(a) * s
        folds = (3.3 * sin(7 * a + 0.027 * t) + 1.7 * cos(4 * a - 0.052 * t)) * smooth(-8, 90, t)
        folds += exp(-(((t - 207) / 130) ** 2)) * (
            4 * sin(0.108 * t + 3.1 * sin(a + 0.5) + s * 0.6) + 2.7 * sin(0.183 * t - 2.7 * cos(a - 0.3))
        )
        folds += exp(-(((t - 300) / 92) ** 2)) * 3.1 * cos(t * 0.136 + 5 * sin(a))
        folds += 4.2 * cos(t * 0.048 + 2.5 * sin(a + 0.7)) * exp(-(((t - 405) / 88) ** 2))
        for loc, slant, wide, size in [
            (103, -18, 8, 4.3),
            (167, 30, 7, 5.5),
            (227, 18, 8, 7.3),
            (260, -22, 7, 8),
            (311, 31, 9, 5),
            (370, -21, 9, 4),
            (413, 19, 10, 5),
        ]:
            k0 = (t - loc - slant * sin(a) - 6 * cos(2 * a)) / wide
            folds += size * (0.6 * exp(-((k0 - 1.6) ** 2)) - exp(-(k0**2))) * (0.71 + 0.29 * outer)
        folds *= 0.65 * smooth(-31, 32, t) * smooth(505, 441, t)
        p = c + lift((w + folds) * cos(a)) * i + lift((h + folds) * sin(a)) * j
        # The wrist is 278 mm from the elbow. Finish at 28 mm above it.
        p += lift(smooth(432, 526, t)) * fore * (np.linalg.norm(wrist - elbow) - 281)
        p += lift(smooth(427, 523, t)) * j * 3
        # Set the sleeve head into a complete armhole on the chest surface.
        # The top follows the shoulder seam and the lower point tucks under
        # the arm. Both pieces share spine weights at the seam.
        seam_y = 329 + 84 * outer
        seam = coat(
            s * (pi / 2 + 0.63 * sin(a) + 0.11 * outer), seam_y, -1.1 - 9 * smooth(0.28, -0.73, outer)
        )
        ring = np.searchsorted(t[:, 0], 165)
        join = p[ring]
        blend = lift((t[:ring] - t[0]) / (t[ring] - t[0]))
        q = 1 - blend
        rise = xyz(s * (25 + 23 * outer), -12 + 7 * outer, sin(a) * (11 - 4 * outer))
        turn = xyz(s * 5, 55 + 19 * outer, 7 * sin(a))
        cap = (
            q**3 * seam
            + 3 * q**2 * blend * (seam + rise)
            + 3 * q * blend**2 * (join + turn)
            + blend**3 * join
        )
        # Continue the diagonal creases down to the elbow.
        wave = pi * blend[:, :, 0]
        offset = sin(wave) ** 2 * (
            2.5 * sin(5 * wave + 2.5 * sin(a) + 0.6 * s) + 2 * sin(8 * wave - 3 * sin(a))
        )
        cap += lift(offset) * xyz(cos(a), 0, sin(a))
        p[:ring] = cap
        # Turn in the lining and darken the inside, without another material.
        tone = np.zeros_like(t)
        tone[-2:] = 1
        amount = smooth(-42, 144, t)
        w1 = smooth(225, 338, t)
        w2 = smooth(-68, 145, t)
        w = {b: q * (1 - w2) for b, q in spine(seam[:, 1]).items()}
        w.update({lo: w1, up: w2 - w1})
        uv = xyz(a / (2 * pi) * 0.31, (t + 80) / 1100, 0)[:, :, :2]
        surface("sleeves", p, w, uv=uv, detail=amount, tone=tone)


def trousers():
    sphere("trousers", [0, -71, 983], [187, 105, 135], "root", m=48, n=21)
    for s, k in sides:
        up, lo, shoe = "upperleg01." + k, "lowerleg01." + k, "foot." + k
        A, B, C = map(origin, [up, lo, shoe])
        a = np.arange(52) * 2 * pi / 52
        t = np.concatenate([np.linspace(-86, 774, 130), [778, 780, 780.7, 779.6, 769, 755]])[:, None]
        # Turn the cloth over a bent knee and keep fullness at the side seams.
        d = unit(B - A)
        e = unit(C - B)
        f = smooth(292, 490, t)
        p = B + lift(t - 398) * (lift(1 - f) * d + lift(f) * e)
        g = unit(lift(1 - f) * d + lift(f) * e)
        v = unit(np.cross(g, X))
        u = np.cross(v, g)
        w, h = profile(
            [
                [-86, 9, 10],
                [-58, 75, 69],
                [-15, 98, 93],
                [55, 95, 101],
                [146, 91, 92],
                [237, 82, 84],
                [305, 74, 78],
                [372, 72, 72],
                [410, 71, 71],
                [483, 69, 67],
                [577, 67, 72],
                [693, 67, 71],
                [748, 69, 70],
                [780, 72, 71],
            ],
            t,
        )
        w[-3:] -= 3
        h[-3:] -= 3
        out = s * cos(a)
        r = (sin(a * 5 + t * 0.011) + 0.65 * cos(7 * a + 0.021 * t)) * 2.35
        r += (
            smooth(275, 376, t)
            * smooth(538, 442, t)
            * (4.3 * sin(6 * a - t * 0.078) + 3.6 * cos(a * 3 + sin(a) * 2.1 + t * 0.15))
        )
        # Tension lines radiate from the inside of the raised knee.
        for along, bias, dip in [
            (150, 43, 7),
            (212, -42, 6),
            (275, -58, 10),
            (324, 48, 9),
            (363, -31, 10),
            (410, 39, 9),
            (472, 34, 6),
            (715, -16, 3),
        ]:
            j = (t - along + bias * sin(a) + 13 * sin(2 * a)) / 10
            r += 0.58 * dip * (0.59 * exp(-(((j - 1.6) / 1.4) ** 2)) - exp(-j * j)) * (0.8 + 0.35 * out)
        r += 5.8 * exp(-((cos(a) / 0.169) ** 2)) * smooth(490, 570, t)
        r -= 1.9 * exp(-((sin(a) / 0.078) ** 2))
        r *= smooth(-72, 5, t)
        p = p + lift(cos(a) * (w + r)) * u + lift(sin(a) * (h + r)) * v
        p[:, :, 1] = np.maximum(
            p[:, :, 1], -175 - 5 * smooth(882, 750, p[:, :, 2]) - 400 * smooth(330, 535, t)
        )
        p[:, :, 1] += smooth(708, 776, t) * (10 * sin(a + s * 0.3) + 4 * cos(2 * a))
        uv = xyz(a * 0.056, (t + 93) / 1100, 0)[:, :, :2]
        knee = smooth(301, 484, t)
        root = smooth(175, -76, t) * 0.65
        ww = {"root": root, up: 1 - knee - root, lo: knee}
        surface("trousers", p, ww, uv=uv, tone=smooth(775, 780, t) * 0.2)
        # A ribbed sock. It follows the shin until just above the heel.
        a = np.arange(42) * 2 * pi / 42
        h = np.linspace(-31, 226, 25)[:, None]
        r = 37 + 3 * cos(h * 0.27) * exp(-(((h - 58) / 36) ** 2)) + 10 * smooth(60, 200, h)
        p = C - lift(h) * e + xyz(r * sin(a), 0, 1.12 * r * cos(a))
        surface("socks", p, mix(shoe, lo, smooth(0, 83, h)), uv=xyz(a / (2 * pi), h / 276, 0)[:, :, :2])
        oxford(s, shoe, C)


def oxford(s, bone, ankle):
    # Leather last, height profile measured relative to ankle and the floor.
    a = np.arange(44) * 2 * pi / 44
    shape = [
        [-206, 0.2, -69, -69],
        [-201, 24, -72, -56],
        [-188, 41, -73, -46],
        [-158, 51, -75, -40],
        [-124, 53, -76, -35],
        [-95, 49, -75, -26],
        [-64, 43, -69, -5],
        [-40, 42, -61, 14],
        [-15, 41, -59, 18],
        [17, 39, -60, 14],
        [45, 36, -61, 20],
        [56, 30, -61, 18],
        [65, 1, -57, 8],
    ]
    z = np.linspace(-206, 65, 57)[:, None]
    width, base, high = profile(shape, z)
    y = (high + base) * 0.5 + ss(sin(a), 0.71) * (high - base) * 0.5
    x = ss(cos(a), 0.79) * width
    y += 2.2 * sin(z * 0.32 + cos(a)) * exp(-(((z + 106) / 19) ** 2)) * smooth(-27, -10, y)
    p = ankle + xyz(x, y, z)
    surface("shoes", p, bone)
    # Layered leather sole and a stacked heel, with a projecting welt.
    for back in [False, True]:
        z = np.linspace(-35 if back else -206, 65, 48)[:, None]
        w, base, _ = profile(shape, z)
        if back:
            w *= smooth(-36, -26, z) ** 0.23
        levels = np.array([0, 0.09, 0.24, 0.8, 0.93, 1])[:, None]
        z = z[:, 0]
        w = w[:, 0]
        upper = base[:, 0] + 4
        low = -84 if back else upper - 12
        if not back:
            low = np.maximum(low, -84)
        p = xyz(
            (w + [[-1], [1], [2.5], [3], [2], [-1]]) * np.ones_like(levels), upper + (low - upper) * levels, z
        )
        p = np.concatenate([p, p[::-1] * [-1, 1, 1]], axis=0).transpose(1, 0, 2)
        surface("shoes", p + ankle, bone, flip=True, tone=0.9 if back else 0.64)
        surface("shoes", p[:, [0, -1]] + ankle, bone, wrap=False, tone=1)
        surface("shoes", p[:, [5, 6]] + ankle, bone, wrap=False, flip=True, tone=1)
    for z in np.linspace(-70, -30, 5):
        _, _, h = profile(shape, z)
        line = arc(
            [[-21, h - 3, z - 1], [-12, h + 2, z + 3], [0, h + 3, z], [12, h + 2, z - 3], [21, h - 3, z + 2]],
            10,
        )
        tube("shoes", ankle + line, 1.5, bone, n=7, axis=Y, tone=1)
