"""What all steps share: where things are kept, and a few tools for meshes. His frame: millimetres, x to his right, y up, z towards his back; the keys end at z = 554 and lie at y = 50."""
import os, json, numpy as np
WORK = os.path.expanduser(os.environ.get('WORK', '~/storage/bill-evans-evans-a/work')) + '/'
MH = os.path.expanduser(os.environ.get('MAKEHUMAN', '~/storage/evans/mhsrc/makehuman/data')) + '/'
SYS = os.path.expanduser(os.environ.get('MAKEHUMAN_ASSETS', '~/storage/evans/mh/sys')) + '/'
ICT = os.path.expanduser(os.environ.get('ICT', '~/storage/bill-evans-evans-a/ict/FaceXModel')) + '/'
unit = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def rot(axis, deg):
    a = np.radians(deg); x, y, z = unit(np.array(axis, float)); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def between(a, b):
    """the shortest turn from a to b"""
    a, b = unit(np.array(a, float)), unit(np.array(b, float)); v = np.cross(a, b); c = a @ b
    if c < -0.9999: return rot(np.cross(a, [1, 0.1, 0]), 180)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def slerp(R, t):
    """part of a turn"""
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6: return np.eye(3)
    return rot([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]], np.degrees(a) * t)
def normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return unit(N)
def fan(faces): return np.array([(f[0], f[i], f[i + 1]) for f in faces for i in range(1, len(f) - 1)], np.int32)
def obj(path, group=None):
    v, vt, f, ft, g = [], [], [], [], None
    for l in open(path):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else None
        elif p[0] == 'f' and (group is None or g == group): t = [x.split('/') for x in p[1:]]; f.append([int(x[0]) - 1 for x in t]); ft.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in t])
    return np.array(v), np.array(vt), f, ft
def soft(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
