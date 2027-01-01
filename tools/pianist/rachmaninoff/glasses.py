"""His glasses as in 1961 to 1965: dark above, clear below, a silver pin at every corner, straight dark temples. In the head's own frame here: centimetres, x to his left, y up, z forwards. -> glasses.npz"""
from common import *; import shapely.geometry as sg, shapely.ops as so, mapbox_earcut as ec
# One lens as it is seen from in front, millimetres from its middle, for his left eye (x away from the nose): flat above, its widest high up at the outside, round below
def lens(n=96):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(a), np.sin(a); w = np.where(c > 0, 20.6, 20.0); h = np.where(s > 0, 15.8, 17.4); p = np.where(s > 0, 2.75, 2.12); r = (np.abs(c / w) ** p + np.abs(s / h) ** p) ** (-1 / p); x, y = r * c, r * s
    return np.stack([x + .06 * y * (c > -.2), y + .035 * x * (s > 0)], 1)
GAP = 19.8; CX = GAP / 2 + 20.  # between the lenses, and from the middle to the middle of one
WRAP = 330.  # the front is bent round his face with this radius
def ring(p, n): L = sg.LinearRing(p); return np.array([L.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, n, endpoint=False)])
L = lens(); hole = sg.Polygon(L + [CX, 0]); rim = hole.buffer(2.8, quad_segs=24)
top = sg.box(-90, 0, 90, 60); rim = rim.union(hole.buffer(4.2, quad_segs=24).intersection(sg.box(0, 6, 90, 60)).buffer(-.8).buffer(.8))
end = sg.Polygon([(CX + 12, 19.0), (CX + 28.4, 17.4), (CX + 29.2, 15.8), (CX + 28.4, 9.2), (CX + 25.4, 6.8), (CX + 18, 5)]).buffer(1.2)
bridge = sg.Polygon([(-1, 11.2), (GAP / 2 + 5, 13.0), (GAP / 2 + 3, 1), (GAP / 2 + .6, -1), (GAP / 2 - 2.0, 2.5), (GAP / 2 - 4.0, 5.4), (4, 6.4), (-1, 6.8)])
half = so.unary_union([rim, end, bridge]).buffer(2.2).buffer(-3.6).buffer(1.4); half = half.difference(sg.box(-9, -60, 0, 60)); half = half.difference(hole)
front = so.unary_union([half, sg.LineString([(0, 7.), (0, 11.)]).buffer(.05), __import__('shapely.affinity', fromlist=['x']).scale(half, -1, 1, origin=(0, 0))]).buffer(.05); front = front if front.geom_type == 'Polygon' else max(front.geoms, key=lambda g: g.area)
def slab(poly, half_t, bevel=.9, n=260, nh=120):
    """a plate with rounded edges: points (x, y, depth) and triangles"""
    loops = [ring(np.array(poly.exterior.coords)[:-1], n)] + [ring(np.array(h.coords)[:-1], nh) for h in poly.interiors]; V, N, T, tops = [], [], [], ([], []); o = 0
    for k, p in enumerate(loops):
        A = .5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); p = p if (A > 0) == (k == 0) else p[::-1]; t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)); out = np.stack([t[:, 1], -t[:, 0]], 1); m = len(p); rows = [(bevel, half_t), (bevel * .29, half_t - bevel * .29), (0, half_t - bevel), (0, -half_t + bevel), (bevel * .29, -half_t + bevel * .29), (bevel, -half_t)]
        for (d, z), u in zip(rows, (0, 45, 80, 100, 135, 180)): V.append(np.c_[p - out * d, np.full(m, z)]); N.append(np.c_[out * np.sin(np.radians(u)), np.full(m, np.cos(np.radians(u)))])
        for r in range(len(rows) - 1):
            i = np.arange(m); j = (i + 1) % m; a, b = o + r * m, o + (r + 1) * m; T += [np.c_[a + i, b + i, a + j], np.c_[a + j, b + i, b + j]]
        tops[0].append(np.arange(m) + o); tops[1].append(np.arange(m) + o + 5 * m); o += 6 * m
    V, N = np.concatenate(V), np.concatenate(N)
    for side, q in enumerate(tops):
        pts = V[np.concatenate(q), :2]; ends = np.cumsum([len(a) for a in q]).astype(np.uint32); tri = ec.triangulate_float64(pts, ends).reshape(-1, 3); g = np.concatenate(q)[tri]; c = np.cross(V[g[:, 1]] - V[g[:, 0]], V[g[:, 2]] - V[g[:, 0]])[:, 2]; g = np.where(((c > 0) == (side == 0))[:, None], g, g[:, ::-1]); T.append(g)
    return V, N, np.concatenate(T)
parts = []  # (points and normals mm, triangles, kind 0 frame 1 metal 2 lens, place on the flat front)
turn = lambda N, V: np.c_[N[:, 0] * np.cos(V[:, 0] / WRAP) + N[:, 2] * np.sin(V[:, 0] / WRAP), N[:, 1], N[:, 2] * np.cos(V[:, 0] / WRAP) - N[:, 0] * np.sin(V[:, 0] / WRAP)]
bend = lambda V: np.c_[WRAP * np.sin(V[:, 0] / WRAP) + V[:, 2] * np.sin(V[:, 0] / WRAP), V[:, 1], V[:, 2] * np.cos(V[:, 0] / WRAP) - WRAP * (1 - np.cos(V[:, 0] / WRAP))]
V, N, T = slab(front, 2.1); parts.append((bend(V), turn(N, V), T, np.zeros(len(V)), V[:, :2]))
for s in (1, -1):  # lenses, a little domed, seated in the rim
    p = np.array(sg.Polygon(L).buffer(.45).exterior.coords)[:-1]; p = ring(p, 64); R = [p * k for k in (1, .8, .55, .28)]; P = np.concatenate(R + [np.zeros((1, 2))]); z = 1.35 * (1 - (np.hypot(P[:, 0], P[:, 1]) / 24) ** 2); T = []
    for r in range(3): i = np.arange(64); j = (i + 1) % 64; T += [np.c_[r * 64 + i, r * 64 + j, (r + 1) * 64 + i], np.c_[r * 64 + j, (r + 1) * 64 + j, (r + 1) * 64 + i]]
    i = np.arange(64); T.append(np.c_[192 + i, 192 + (i + 1) % 64, np.full(64, 256)]); T = np.concatenate(T); W = np.c_[(P[:, 0] + CX) * s, P[:, 1], z - .2]; T = T if s > 0 else T[:, ::-1]; N = unit(np.c_[W[:, 0] - CX * s, W[:, 1], np.full(len(W), 213.)]); parts.append((bend(W), turn(N, W), T, np.full(len(W), 2), W[:, :2]))
    # the pins: a dash with a point on it, set into the corner
    q = sg.LineString([(0, 0), (5.4, 0)]).buffer(.95, quad_segs=6).union(sg.Polygon([(-1.2, 0), (0, 1.35), (1.2, 0), (0, -1.35)])); v, n, t = slab(q, .45, .25, 48); v = v + [CX + 21.2, 13.6, 2.2]; v[:, 0] *= s; n[:, 0] *= s; t = t if s > 0 else t[:, ::-1]; parts.append((bend(v), turn(n, v), t, np.ones(len(v)), v[:, :2]))
np.savez_compressed(WORK + 'glasses.npz', v=np.concatenate([p[0] for p in parts]) / 10, n=np.concatenate([p[1] for p in parts]), t=np.concatenate([p[2] + o for p, o in zip(parts, np.cumsum([0] + [len(p[0]) for p in parts]))]), kind=np.concatenate([p[3] for p in parts]), at=np.concatenate([p[4] for p in parts]), hinge=bend(np.array([[CX + 27.6, 13.2, -1.5]]))[0] / 10, cx=CX / 10)
print('wide', V[:, 0].max() * 2, 'tall', np.ptp(V[:, 1]).round(1), 'points', sum(len(p[0]) for p in parts))
