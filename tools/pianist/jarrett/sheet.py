"""What the cloth is cut with: the body as a solid, surfaces that lie so and so far off it, and cuts through them."""
from common import *; import numba as nb, pymeshlab; from scipy import ndimage as nd; from skimage.measure import marching_cubes
H = 5.
@nb.njit(cache=True)
def fill(V, T, o, h, n):
    g = np.zeros((n[0], n[1], n[2]), np.uint8)
    for k in range(len(T)):
        a, b, c = V[T[k, 0]], V[T[k, 1]], V[T[k, 2]]; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9: continue
        for i in range(max(0, int(np.ceil((min(a[0], b[0], c[0]) - o[0]) / h))), min(n[0] - 1, int(np.floor((max(a[0], b[0], c[0]) - o[0]) / h))) + 1):
            for j in range(max(0, int(np.ceil((min(a[1], b[1], c[1]) - o[1]) / h))), min(n[1] - 1, int(np.floor((max(a[1], b[1], c[1]) - o[1]) / h))) + 1):
                x = o[0] + i * h; y = o[1] + j * h; u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den; v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den; w = 1 - u - v
                if u < 0 or v < 0 or w < 0: continue
                z = int(np.ceil((u * a[2] + v * b[2] + w * c[2] - o[2]) / h)); z = max(0, z)
                for q in range(z, n[2]): g[i, j, q] ^= 1
    return g
sdf = lambda g: H * (nd.distance_transform_edt(~g) - nd.distance_transform_edt(g) + np.where(g, .5, -.5))
def even(v, f, edge, keep=()):
    ms = pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(v, f)); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(.01)); ms.meshing_remove_connected_component_by_face_number(mincomponentsize=6000); ms.apply_coord_taubin_smoothing(stepsmoothnum=12); ms.meshing_isotropic_explicit_remeshing(iterations=8, targetlen=pymeshlab.PureValue(edge), adaptive=False, checksurfdist=False); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()
def shell(phi, edge, o): v, f, _, _ = marching_cubes(phi, 0, spacing=(H,) * 3); return even(v + o, f, edge)
def snip(v, f, g):
    """cuts along g = 0 and keeps what is above it, the cut being smooth"""
    s = g(v); s = np.where(np.abs(s) < 1e-6, 1e-6, s); new = {}; vs = list(v); out = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in new:
            lo, hi = 0., 1.; sa = s[a]
            for _ in range(18):
                m = (lo + hi) / 2; q = g((v[a] * (1 - m) + v[b] * m)[None])[0]
                if (q > 0) == (sa > 0): lo = m
                else: hi = m
            new[k] = len(vs); vs.append(v[a] * (1 - lo) + v[b] * lo)
        return new[k]
    for t in f:
        p = [s[i] > 0 for i in t]; k = sum(p)
        if k == 3: out.append(t)
        elif k:
            poly = []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                if s[a] > 0: poly.append(a)
                if (s[a] > 0) != (s[b] > 0): poly.append(mid(a, b))
            out += [(poly[0], poly[i], poly[i + 1]) for i in range(1, len(poly) - 1)]
    vs = np.array(vs); out = np.array(out); u, inv = np.unique(out, return_inverse=True); return vs[u], inv.reshape(-1, 3)
def tidy(v, f, edge):
    """even triangles again, borders kept"""
    ms = pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(v, f)); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(edge * .12)); ms.meshing_isotropic_explicit_remeshing(iterations=6, targetlen=pymeshlab.PureValue(edge), adaptive=False, checksurfdist=True, maxsurfdist=pymeshlab.PureValue(2.)); ms.meshing_remove_connected_component_by_face_number(mincomponentsize=2000); ms.meshing_repair_non_manifold_edges(); ms.meshing_repair_non_manifold_vertices(); ms.meshing_remove_unreferenced_vertices(); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()
def bridged(m, r):
    """cloth goes straight over a hollow narrower than r"""
    b_ = nd.find_objects(m.astype(int))[0]; q = np.pad(m[b_], 15); q = H * nd.distance_transform_edt(~q) <= r; q = H * nd.distance_transform_edt(q) > r; o_ = m.copy(); o_[b_] |= q[15:-15, 15:-15, 15:-15]; return o_
