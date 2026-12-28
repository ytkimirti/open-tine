"""Small surface modelling helpers. Units are mm, Y up, pianist facing -Z."""

import json
import os
from pathlib import Path

import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from numpy import cos, pi, sin
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial.transform import Rotation

dest = Path(__file__).resolve().parents[2] / "static/pianist"
dest.mkdir(parents=True, exist_ok=True)
step = 0.04
identity = np.eye(3)
X, Y, Z = identity
sides = [(-1, "L"), (1, "R")]
bones, ids, parts = [], {}, {}
model = {"step": step, "seat": -176, "bones": bones, "wrist": {}, "knee": {}, "parts": []}
rng = np.random.default_rng(625)


def unit(p):
    return p / np.maximum(1e-10, np.linalg.norm(p, axis=-1, keepdims=True))


def smooth(a, b, t):
    v = np.clip((t - a) / (b - a), 0, 1)
    return v * v * (3 - 2 * v)


def lift(a):
    return np.asarray(a)[..., None]


def xyz(x, y, z):
    return np.stack(np.broadcast_arrays(x, y, z), axis=-1)


def ss(x, k):
    return np.sign(x) * abs(x) ** k


def arc(p, n, loop=False):
    p = np.asarray(p)
    if loop:
        p = np.concatenate([p, p[:1]])
    return CubicSpline(np.linspace(0, 1, len(p)), p, bc_type="periodic" if loop else "not-a-knot")(
        np.linspace(0, 1, n, endpoint=not loop)
    )


def profile(rows, t):
    a = np.asarray(rows)
    return np.moveaxis(PchipInterpolator(a[:, 0], a[:, 1:])(np.clip(t, a[0, 0], a[-1, 0])), -1, 0)


def add_bone(name, p, base=None):
    ids[name] = len(bones)
    bones.append({"name": name, "parent": ids[base] if base else -1, "at": list(p)})


def origin(name):
    return np.array(bones[ids[name]]["at"], float)


def mix(first, second, t):
    return {first: 1 - t, second: t}


def grid(n, m, wrap=True, rows=False):
    v = np.arange(n * m).reshape(n, m)
    a = v if rows else v[:-1]
    b = np.roll(v, -1, axis=0)[: len(a)]
    i = np.stack([a, np.roll(a, -1, axis=1), np.roll(b, -1, axis=1), b], axis=-1)
    return (i if wrap else i[:, :-1]).reshape(-1, 4)


def triangles(f):
    return f[:, [0, 1, 2, 2, 3, 0]].reshape(-1, 3) if f.shape[1] == 4 else f


def normals(p, f):
    tri = p[f]
    c = unit(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]))
    return unit(np.stack([np.bincount(f.ravel(), np.repeat(a, 3), minlength=len(p)) for a in c.T], -1))


def surface(
    name, points, w, *, faces=None, wrap=True, rows=False, flip=False, uv=None, detail=0, tone=0, norm=None
):
    p = np.asarray(points)
    shape = p.shape[:-1]
    if faces is None:
        faces = grid(*shape, wrap, rows)
    f = triangles(np.asarray(faces))
    if flip:
        f = f[:, ::-1]
    p = p.reshape(-1, 3)
    if norm is None:
        norm = normals(p, f)
    if uv is None:
        uv = p[:, [0, 1]] / [1500, 1100] + 0.5

    def attr(a):
        return np.broadcast_to(a, shape).ravel()

    tags = xyz(1.0, attr(detail), attr(tone))
    weights = np.zeros((len(p), len(bones)))
    if isinstance(w, str):
        w = {w: 1}
    for b, a in w.items():
        weights[:, ids[b]] = attr(a)
    links = np.argsort(-weights, axis=1, kind="stable")[:, :4]
    strength = np.take_along_axis(weights, links, axis=1)
    strength = np.rint(strength / strength.sum(1, keepdims=True) * 255)
    strength[:, 0] += 255 - strength.sum(1)
    parts.setdefault(name, []).append(
        (p, norm.reshape(-1, 3), np.asarray(uv).reshape(-1, 2), tags, links, strength, f)
    )


def tube(name, line, r, w, *, n=8, loop=False, axis=(1, 0, 0), flat=1, **opts):
    line = np.asarray(line)
    tang = unit(np.roll(line, -1, axis=0) - np.roll(line, 1, axis=0) if loop else np.gradient(line, axis=0))
    b = unit(np.cross(tang, axis))
    a = np.cross(b, tang)
    t = np.arange(n) * 2 * pi / n
    p = line[:, None, :] + np.asarray(r).reshape(-1, 1, 1) * (
        a[:, None, :] * lift(cos(t)) + flat * b[:, None, :] * lift(sin(t))
    )
    surface(name, p, w, rows=loop, **opts)


def sphere(name, c, r, w, m=20, n=12, rot=identity, **opts):
    a = np.arange(m) * 2 * pi / m
    b = np.linspace(-pi / 2, pi / 2, n)[:, None]
    p = xyz(sin(a) * cos(b), sin(b), cos(a) * cos(b)) * r
    surface(name, p @ rot.T + c, w, **opts)


# Resting position and pitch. The face is sculpted about the ear line.
R = Rotation.from_euler("x", -38, degrees=True).as_matrix()


def pose(p):
    return np.asarray(p) @ R.T + origin("head")


def rig():
    parent = None
    for b, y, z in [
        ("root", -76, 1004),
        ("spine05", -13, 1010),
        ("spine04", 83, 1006),
        ("spine03", 175, 988),
        ("spine02", 270, 952),
        ("spine01", 358, 901),
        ("neck01", 402, 833),
        ("neck02", 435, 783),
        ("head", 475, 742),
    ]:
        add_bone(b, [0, y, z], parent)
        parent = b
    for s, k in sides:
        add_bone("clavicle." + k, [s * 48, 362, 856], "spine01")
        add_bone("upperarm01." + k, [s * 165, 390, 932], "clavicle." + k)
        add_bone("lowerarm01." + k, [s * 203, 133, 911], "upperarm01." + k)
        model["wrist"][k] = [s * 140, 86, 644]
        add_bone("upperleg01." + k, [s * 96, -82, 988], "root")
        add_bone("lowerleg01." + k, [s * 119, -121, 602], "upperleg01." + k)
        add_bone("foot." + k, [s * 112, -595, 450 if s > 0 else 650], "lowerleg01." + k)
        model["knee"][k] = [s * 0.085, 0.74, -0.87]
    model["mouth"] = pose([12, -71, -99])
    model["along"] = R @ unit(np.array([0.47, -0.15, -1.0]))
    model["face"] = R @ (-Z)
    model["skull"] = pose([0, 8, -2])
    model["tip"] = model["mouth"] + model["along"] * 66


def combine(pieces):
    a = list(zip(*pieces))
    ix = np.cumsum([0] + [len(p) for p in a[0]])
    return [np.concatenate(v) for v in a[:-1]] + [np.concatenate([f + x for x, f in zip(ix, a[-1])])]


def scene(p, f):
    world = EmbreeScene()
    TriangleMesh(world, np.ascontiguousarray(p, np.float32), np.ascontiguousarray(f, np.int32))
    return world


def bake(objects, rays):
    p, _, _, _, _, _, f = combine(
        [v for k, v in objects.items() if k not in ("lens", "eyes", "cigarette", "brows")]
    )
    world = scene(p, f)
    # Cosine-weighted visibility. The reach is deliberately short on moving limbs.
    for name, (p, n, _, tag, _, _, f) in objects.items():
        if name in ("lens", "cigarette", "brows", "silver"):
            continue
        length = 47 if name in ("skin", "hair", "eyes", "horn") else 110
        start = (p + n * 0.24).astype("f")
        shade = np.zeros(len(p))
        for i in range(rays):
            y = (i + 0.5) * 2 / rays - 1
            r = np.sqrt(1 - y * y)
            d = np.array([cos(i * 2.39996) * r, y, sin(i * 2.39996) * r])
            direction = unit(n + d).astype("f")
            dist = world.run(start, direction, dists=np.full(len(p), length, dtype="f"), query="DISTANCE")
            shade += np.maximum(0, 1 - dist / length) ** 1.4
        ao = shade / max(1, rays)
        at = f.ravel()
        for _ in range(2):
            s = np.bincount(at, np.repeat(ao[f].mean(axis=1), 3), minlength=len(p))
            ao = 0.52 * ao + 0.48 * s / np.maximum(1, np.bincount(at, minlength=len(p)))
        tag[:, 0] = np.maximum(0.055, 1 - 1.08 * ao)


def smoke_field(skin, hair, glasses):
    from scipy.spatial import cKDTree

    # In head space. A point inside the cranium faces back into the surface.
    a = np.array([-108, -155, -200])
    size = [45, 62, 66]
    p, n, _, _, _, _, _ = combine([skin, hair])
    q = np.indices(size).reshape(3, -1).T * 5 + a
    d, i = cKDTree(p).query(pose(q))
    d[((pose(q) - p[i]) * n[i]).sum(1) < 0] *= -1
    d = np.minimum(d, cKDTree(glasses[0]).query(pose(q))[0])
    model["air"] = {
        "step": 5,
        "size": size,
        "at": a,
        "into": np.column_stack([R.T, -R.T @ origin("head")]).ravel(),
    }
    return np.clip(np.round(d * 2), -127, 127).astype("i1")


def write(locks):
    pieces = {k: combine(v) for k, v in parts.items()}
    bake(pieces, int(os.environ.get("RAYS", "64")))
    buf = bytearray()

    def put(v, dtype="u1"):
        buf.extend(bytes(-len(buf) % 4))
        start = len(buf)
        buf.extend(np.ascontiguousarray(v, dtype=dtype).tobytes())
        return start

    for name, (p, n, uv, tag, b, w, f) in pieces.items():
        print(name, len(p), len(f))
        assert len(p) < 65536 and np.max(np.abs(p / step)) < 32767 and len(uv) == len(p)
        assert np.isfinite(p).all() and np.isfinite(n).all()
        model["parts"].append(
            {
                "name": name,
                "verts": len(p),
                "index": f.size,
                "pos": put(np.rint(p / step), "i2"),
                "nor": put(np.rint(n * 127), "i1"),
                "uv": put(np.rint(np.clip(uv, 0, 1) * 65535), "u2"),
                "tag": put(np.rint(np.clip(tag, 0, 1) * 255)),
                "bone": put(b),
                "weight": put(w),
                "ix": put(f, "u2"),
            }
        )
    strands, lit, how = locks
    model["locks"] = {
        "count": len(strands),
        "points": strands.shape[1],
        "pos": put(np.rint(strands / step), "i2"),
        "lit": put(lit),
        "how": put(how),
    }
    air = smoke_field(pieces["skin"], pieces["hair"], pieces["horn"])
    model["air"]["data"] = put(air, "i1")
    (dest / "man.bin").write_bytes(buf)
    (dest / "man.json").write_text(
        json.dumps(model, default=lambda a: a.tolist(), separators=(",", ":")) + "\n"
    )
    print(len(buf), "bytes")
