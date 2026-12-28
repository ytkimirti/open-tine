"""Reshape the CC0 head in its own coordinates before posing."""

import os
from pathlib import Path

import numpy as np
from mesh import (
    R,
    X,
    Y,
    Z,
    arc,
    dest,
    lift,
    normals,
    pose,
    rng,
    scene,
    sides,
    smooth,
    sphere,
    ss,
    surface,
    triangles,
    tube,
    unit,
    xyz,
)
from PIL import Image, ImageDraw, ImageFilter

if not os.getenv("MH_DATA") or not os.getenv("MH_SYS"):
    raise SystemExit(
        "Set MH_DATA and MH_SYS to the two MakeHuman directories described in tools/pianist/README.md"
    )
data = Path(os.environ["MH_DATA"])
assets = Path(os.environ["MH_SYS"])


def base():
    vertices, uv, faces = [], [], []
    group = None
    for line in (data / "3dobjs/base.obj").read_text().splitlines():
        if line.startswith("v "):
            vertices.append([float(x) for x in line.split()[1:]])
        elif line.startswith("vt "):
            uv.append([float(x) for x in line.split()[1:]])
        elif line.startswith("g "):
            group = line.split()[1]
        elif group == "body" and line.startswith("f "):
            faces.append([[int(k) - 1 for k in x.split("/")] for x in line.split()[1:]])
    p = np.array(vertices)

    def shape(name, amount):
        d = np.loadtxt(data / f"targets/{name}.target")
        p[d[:, 0].astype(int)] += amount * d[:, 1:]

    for age, scale in [("young", 0.7), ("old", 0.3)]:
        shape(f"macrodetails/caucasian-male-{age}", scale)
        shape(f"macrodetails/universal-male-{age}-averagemuscle-minweight", scale * 0.27)
    for name, strength in {
        "head/head-rectangular": 0.27,
        "head/head-fat-decr": 0.16,
        "chin/chin-width-incr": 0.59,
        "chin/chin-prominent-incr": 0.28,
        "chin/chin-cleft-incr": 0.22,
        "chin/chin-bones-decr": 0.16,
        "nose/nose-curve-convex": 0.08,
        "nose/nose-point-down": 0.08,
        "nose/nose-scale-depth-incr": 0.06,
        "nose/nose-width2-decr": 0.08,
        "mouth/mouth-laugh-lines-in": 0.13,
        "mouth/mouth-angles-down": 0.17,
        "mouth/mouth-upperlip-height-decr": 0.34,
        "mouth/mouth-lowerlip-height-decr": 0.3,
        "eyebrows/eyebrows-angle-up": 0.2,
        "eyebrows/eyebrows-trans-forward": 0.28,
        "forehead/forehead-temple-decr": 0.22,
        "cheek/@-cheek-bones-incr": 0.22,
        "cheek/@-cheek-volume-decr": 0.19,
        "eyes/@-eye-bag-incr": 0.4,
        "eyes/@-eye-height2-decr": 0.15,
        "ears/@-ear-scale-incr": 0.17,
        "ears/@-ear-wing-incr": 0.23,
    }.items():
        for side in "lr" if "@" in name else "l":
            shape(name.replace("@", side), strength)
    f, ft = np.array(faces).transpose(2, 0, 1)
    return p * [100, 100, -100], f[:, ::-1], np.array(uv), ft[:, ::-1]


def refine(v, f, smoothness=1):
    """Catmull-Clark. Keep the UV edges distinct from skin edges."""
    corners = len(v)
    loops = np.stack((f, np.roll(f, -1, axis=1)), axis=-1).reshape(-1, 2)
    edges, index, count = np.unique(np.sort(loops, axis=1), axis=0, return_inverse=True, return_counts=True)
    mid = v[edges].mean(1)
    center = v[f].mean(1)
    avg = np.zeros_like(mid)
    np.add.at(avg, index, np.repeat(center, 4, 0))
    edge = mid + (avg / count[:, None] - mid) * (0.5 * smoothness * (count == 2))[:, None]
    n = np.bincount(f.ravel(), minlength=corners).clip(min=1)[:, None]
    a = np.zeros_like(v)
    np.add.at(a, f.ravel(), np.repeat(center, 4, 0) + 2 * mid[index] - 3 * v[f.ravel()])
    p = v + smoothness * a / (n * n)
    p[edges[count == 1]] = v[edges[count == 1]]
    i = index.reshape(f.shape) + corners
    j = np.broadcast_to(np.arange(len(f))[:, None] + corners + len(edges), f.shape)
    return np.concatenate([p, edge, center]), np.stack([f, i, j, np.roll(i, 1, 1)], axis=-1).reshape(-1, 4)


def face():
    p, f, uv, ft = base()
    p -= [0, 810, -55]
    # Remove everything below the neck, leaving enough inside the shirt.
    keep = p[f][:, :, 1].max(1) > -148
    p, f = refine(p, f[keep])
    uv, ft = refine(uv, ft[keep], 0)
    x, y, z = p.T
    ax = abs(x)
    front = smooth(-40, -80, z)

    def brush(cx, cy, width, height):
        return front * np.exp(-(((ax - cx) / width) ** 2) - ((y - cy) / height) ** 2)

    # His wide flat temples, hollows below high cheekbones and square chin.
    x *= 1 + 0.044 * brush(51, 25, 33, 66) + 0.119 * brush(45, -56, 30, 51)
    x *= 1 + 0.081 * brush(22, -96, 30, 23)
    x += (
        np.sign(x) * smooth(25, 65, ax) * smooth(28, -37, z) * smooth(-120, -65, y) * smooth(106, 45, y) * 4.3
    )
    z -= 1.9 * brush(42, -20, 17, 14) - 2.4 * brush(48, -45, 15, 21)
    z -= 1.8 * brush(0, -95, 24, 17)
    z += 1.35 * brush(0, -84, 15, 5)
    z += 1.35 * brush(0, -101, 5, 6)
    y -= 1.1 * brush(0, -103, 26, 10)
    # Nasolabial crease, tightening the corners of the mouth.
    line = ax - (18 - 0.65 * (y + 46) - 0.008 * (y + 46) ** 2)
    z += front * 1.14 * np.exp(-(((y + 59) / 17) ** 2) - (line / 2.8) ** 2)
    z -= 1.38 * brush(10, -75, 18, 4)
    z -= 1.5 * brush(5, -66, 11, 5)
    z += 0.83 * brush(17, -48, 5, 4)
    y -= 0.8 * brush(21, -72, 9, 7)
    # A straight high nasal dorsum and prominent tip with a low septum.
    z -= 3.4 * brush(0, -12, 9, 21) + 1.4 * brush(0, -35, 7, 15)
    y += 0.33 * brush(0, -47, 11, 11)
    x *= 1 + 0.131 * brush(7, -42, 7, 10)
    z += 1.8 * brush(0, -43, 10, 12)
    z -= 1.4 * brush(13, -43, 6, 6)
    y += 1.33 * brush(9, -46, 7, 7)
    y -= 1.05 * brush(16, -71, 9, 6)
    y += 0.58 * brush(7, -69, 5, 4)
    x += 0.86 * brush(0, -41, 10, 20)
    # Lowered gaze, furrowed inner brows, lower lid and tear trough.
    y += 0.48 * brush(29, 3, 14, 4) - 1.15 * brush(11, 14, 12, 10)
    y -= 1.38 * brush(30, -5, 13, 4)
    z -= 1.15 * brush(20, 14, 22, 10) + 1.2 * brush(38, -12, 17, 4)
    z += 1.1 * brush(12, -7, 4, 10) + 0.9 * brush(0, 20, 3, 9)
    ear = smooth(62, 78, ax) * smooth(-64, -45, y)
    x *= 1 - 0.028 * ear
    y += 5.8 * ear
    z -= 4 * ear
    # Taper the base of the neck to meet the shirt. The ring of the
    # shirt lies across this axis just below the jaw, higher at the nape.
    throat = smooth(-88, -48, z)
    neck = smooth(-57, -120, y - 0.23 * z) * throat
    x *= 1 - 0.079 * neck
    z -= neck * 6
    # Space for modelling the eyebrows and hair above the skin.
    world = scene(p, triangles(f))
    # Duplicate only where the texture splits.
    idx, remap = np.unique(np.stack([f, ft], -1).reshape(-1, 2), axis=0, return_inverse=True)
    v = idx[:, 0]
    q = p[v]
    # Extend neck to join the shirt as the head swivels.
    h = neck[v]
    vertices = pose(q)
    # Tuck the cut edge well inside the jacket, even on a deep nod.
    vertices += lift(smooth(-97, -148, q[:, 1]) * throat[v]) * [0, -6, 18]
    n = normals(p, triangles(f))[v] @ R.T
    surface(
        "skin",
        vertices,
        {"head": 1 - h, "neck01": h * 0.63, "spine01": h * 0.37},
        faces=remap.reshape(-1, 4),
        norm=n,
        uv=uv[idx[:, 1]],
    )
    # Only UV islands used by the head and neck go in the page texture.
    skin = "middleage_caucasian_male"
    image = Image.open(assets / "skins" / skin / "middleage_lightskinned_male_diffuse.png").convert("RGB")
    mask = Image.new("L", image.size)
    draw = ImageDraw.Draw(mask)
    for poly in uv[ft]:
        draw.polygon(((poly * [1, -1] + [0, 1]) * image.size).ravel().tolist(), 255)
    mask = mask.filter(ImageFilter.MaxFilter(9))
    image = Image.composite(image, Image.new("RGB", image.size, (202, 157, 129)), mask)
    image.save(dest / "face.webp", quality=95)
    return world


def eyes(world):
    def on_skin(x, y):
        start = xyz(x, y, -150).astype("f")
        return world.run(start, np.tile(Z.astype("f"), (len(start), 1)), query="DISTANCE") - 150

    for s, k in sides:
        # The exposed sclera curves back under the eyelid.
        u, v = np.meshgrid(np.linspace(-1, 1, 39), np.linspace(-1, 1, 19))
        dx = u * 18
        h = v * 8.6
        depth = -87.53 + 0.039 * dx**2 + 0.052 * h**2 + 0.174 * dx
        surface(
            "eyes",
            pose(xyz(s * (30.5 + dx), h - 2.2, depth)),
            "head",
            wrap=False,
            flip=s == 1,
            uv=xyz(0.5 + dx / 40, 0.5 + (h + 0.56) / 40, 0)[:, :, :2],
        )
        # Brush-like eyebrows following the brow ridge. Taper hairs at both ends.
        count = 490
        t = np.linspace(0, 1, 5)[None, :]
        u = rng.random((count, 1))
        x = 8 + u * 42 + t * (3 + u * 4)
        width = (0.6 + 0.4 * np.sin(u * np.pi)) * rng.normal(0, 1.94, (count, 1))
        y = (
            10.55
            + 5.9 * np.sin((x - 8) / 49 * np.pi * 0.85)
            - 0.003 * (x - 27) ** 2
            + width
            + t * (1.9 - 2.7 * u)
        )
        z = on_skin((s * x).ravel(), y.ravel()).reshape(x.shape)
        z -= 0.1 + np.sin(t * np.pi) * rng.uniform(0.18, 0.72, (count, 1))
        p = xyz(s * x, y, z)
        d = lift(np.sin(t * np.pi) ** 0.55 * 0.177 + 0.03) * Y
        line = np.stack([p - d, p + d], axis=2)
        f = np.arange(count)[:, None, None] * 10 + np.array(
            [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6], [6, 7, 9, 8]]
        )
        surface(
            "brows",
            pose(line),
            "head",
            faces=f.reshape(-1, 4),
            flip=s < 0,
            norm=np.broadcast_to(-R @ Z, line.shape),
            tone=rng.random((count, 1, 1)),
        )


def frames():
    """Dark browline acetate around a thin pale lower wire, with inset glass."""
    outline = [
        [8, -5],
        [11, 2],
        [21, 6.6],
        [38, 7.3],
        [51, 5.1],
        [57, 0],
        [56.3, -11],
        [52.5, -21.2],
        [45, -26.4],
        [33, -27.8],
        [21, -25.3],
        [12.8, -18.4],
        [9, -11],
    ]
    x, y = arc(outline, 88, True).T

    # Pantoscopic tilt and a gentle wrap around the face.
    def depth(x, y):
        return -106.9 + 0.00232 * x * x + 0.031 * y

    for s, k in sides:
        path = xyz(s * x, y, depth(x, y))
        # Continuous wire. The brow thickens towards the hinges.
        t = np.arange(12) * np.pi / 6
        normal = unit(np.cross(np.roll(path, -1, 0) - np.roll(path, 1, 0), -s * Z))
        r = 1.28 + smooth(-9, 2, y) * 1.55
        v = (
            path[:, None, :]
            + lift((0.65 + np.cos(t)) * lift(r)) * normal[:, None, :]
            + lift(lift(r + 0.57) * np.sin(t)) * Z
        )
        surface("horn", pose(v), "head", rows=True, flip=s < 0, detail=smooth(1, -9, y)[:, None])
        u = np.linspace(0.001, 1, 6)[:, None]
        lx = 33 + (x - 33) * u
        ly = -11 + (y + 11) * u
        surface(
            "lens", pose(xyz(s * lx, ly, depth(lx, ly) - 1.5 * (1 - u * u))), "head", flip=s > 0, detail=u
        )
        # Riveted hinge end pieces and tapered temples curling behind the ears.
        points = [
            [s * a, b, c]
            for a, b, c in [
                (48, 6, -101),
                (54, 5.6, -100.5),
                (62, 5.5, -99),
                (67, 5.3, -96),
                (70, 5.3, -89),
                (73, 5.4, -72),
                (76, 6, -50),
                (78, 8.8, -24),
                (77, 11.6, -8),
                (75.5, 12.2, 2),
                (72, 8, 10),
                (67, 2, 17),
                (66, -7, 22),
                (65, -17, 22),
                (64, -19, 21),
            ]
        ]
        curve = arc(points, 72)
        a = np.linspace(0, len(points) - 1, len(curve))
        width = np.interp(
            a, [0, 1.7, 3, 4, 6, 9, 12, 13, 14], [1, 2.55, 3.8, 2.3, 1.8, 1.62, 2.15, 2.45, 0.14]
        )
        high = np.interp(
            a, [0, 1, 2.5, 3.3, 4, 6, 9, 11, 13, 14], [1.5, 4.4, 4.35, 3.8, 3.4, 2.78, 1.9, 1.8, 2.9, 0.18]
        )
        tangent = unit(np.gradient(curve, axis=0))
        side = unit(np.cross(Y, tangent))
        up = np.cross(tangent, side)
        t = np.arange(16) * np.pi / 8
        p = (
            curve[:, None, :]
            + lift(ss(np.cos(t), 0.43) * lift(width)) * side[:, None, :]
            + lift(ss(np.sin(t), 0.43) * lift(high)) * up[:, None, :]
        )
        surface("horn", pose(p), "head")
        sphere("silver", pose([s * 62.6, 5.5, -101.67]), [2.45, 0.65, 0.49], "head", rot=R)
        sphere("silver", pose([s * 72.2, 5.35, -89]), [0.5, 0.65, 2.1], "head", rot=R)
        # Small translucent pads rest against the two sides of the nose.
        sphere("pad", pose([s * 8.25, -10.1, -97.4]), [1.88, 5.4, 2.7], "head", rot=R)
        tube(
            "silver",
            pose(arc([[s * 10, -4, -106], [s * 8, -5, -104], [s * 8, -9, -98]], 10)),
            0.8,
            "head",
            axis=X,
        )
    bridge = arc([[-10, -4, -106], [-7, -1.7, -107.6], [0, -1, -108], [7, -1.7, -107.6], [10, -4, -106]], 27)
    tube("silver", pose(bridge), 1.22, "head", axis=R @ Y, n=12)
