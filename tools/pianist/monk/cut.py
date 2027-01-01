"""Cuts jacket and trousers round the standing body: the surface that lies so and so far off it, without its hollows, opened where a tailor opens it, in even triangles. -> cut.npz"""
import sys; from common import *; import numba as nb, pymeshlab; from scipy import ndimage as nd; from scipy.spatial import cKDTree, ConvexHull; from skimage.measure import marching_cubes; from matplotlib.path import Path
d = np.load(WORK + 'body.npz'); V = d['frames'][0].astype(float); F = d['F']; T = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; name = list(d['name']); W = d['W']
A0 = d['A0']; at = lambda b: A0[name.index(b)]; EDGE = float(sys.argv[1]) if len(sys.argv) > 1 else 9.; H = 6.
c0 = np.array([0, 0, 972.]); V0 = V - c0 * [0, 0, 1]  # standing on the spot he sits at; cut where the body was modelled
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
o = V0.min(0) - 70 + np.array([.123, .217, .331]); n = np.ceil((V0.max(0) + 70 - o) / H).astype(int); G = nd.binary_closing(fill(V0, T.astype(np.int64), o, H, n).astype(bool), iterations=2); X, Y, Z = np.meshgrid(*[o[k] + H * np.arange(n[k]) for k in range(3)], indexing='ij')
sdf = lambda g: H * (nd.distance_transform_edt(~g) - nd.distance_transform_edt(g) + np.where(g, .5, -.5))
crotch = V0[(np.abs(V0[:, 0]) < 12) & (V0[:, 1] > 600) & (V0[:, 1] < 1000), 1].min(); C7 = at('neck01'); sh = {s: at('upperarm01.' + s) for s in 'LR'}; print('crotch', crotch.round(), 'c7', C7.round(), 'shoulder', sh['R'].round())
def even(v, f, edge, keep=()):
    ms = pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(v, f)); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(.01)); ms.meshing_remove_connected_component_by_face_number(mincomponentsize=9000); ms.apply_coord_taubin_smoothing(stepsmoothnum=12); ms.meshing_isotropic_explicit_remeshing(iterations=8, targetlen=pymeshlab.PureValue(edge), adaptive=False, checksurfdist=False); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()
def shell(phi, edge): v, f, _, _ = marching_cubes(phi, 0, spacing=(H,) * 3); return even(v + o, f, edge)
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
# ---- jacket
g = G.copy(); jy = Y[0, :, 0]
for j in np.where(jy < at('spine04')[1])[0]:  # one tube round belly, seat and both legs
    s = g[:, j] & (np.abs(X[:, j]) < 300); p = np.argwhere(s)
    if len(p) > 20: q = p[ConvexHull(p).vertices]; m = Path(q[np.argsort(np.arctan2(*(q - q.mean(0)).T))]).contains_points(np.argwhere(np.ones(s.shape))).reshape(s.shape); g[:, j] |= m
g &= ~((np.abs(X) < 90) & (Y > C7[1] + 90))
arm = np.zeros(X.shape); along = {}
for s in 'LR': a = sh[s]; e = at('lowerarm01.' + s); w = d['wrist0'][0 if s == 'L' else 1]; m = -1 if s == 'L' else 1; q = ((X - a[0]) * (e - a)[0] + (Y - a[1]) * (e - a)[1] + (Z - a[2]) * (e - a)[2]) / ((e - a) @ (e - a)); k_ = np.clip(q, 0, 2); far = np.sqrt((X - a[0] - k_ * (e - a)[0]) ** 2 + (Y - a[1] - k_ * (e - a)[1]) ** 2 + (Z - a[2] - k_ * (e - a)[2]) ** 2); arm = np.maximum(arm, soft(.05, .45, q) * (X * m > 0) * soft(125, 90, far)); along[s] = (a, e, w)
def bridged(m, r):
    """cloth goes straight over a hollow narrower than r"""
    b_ = nd.find_objects(m.astype(int))[0]; q = np.pad(m[b_], 15); q = H * nd.distance_transform_edt(~q) <= r; q = H * nd.distance_transform_edt(q) > r; o_ = m.copy(); o_[b_] |= q[15:-15, 15:-15, 15:-15]; return o_
trunk = g & (arm < .12) & (np.abs(X) < 215) & ~((np.hypot(X, (Z + 40) * .9) < 82) & (Y > C7[1] - 75)); g |= bridged(trunk, 78) & (Y < C7[1] - 40)
for s in 'LR': g |= bridged(g & (arm > .3) & (X * (1 if s == 'R' else -1) > 0), 60) & (arm > .3)
S = nd.gaussian_filter(sdf(g), 3.4)
off = 15 - 7 * soft(1435, 1490, Y) * soft(155, 105, np.abs(X)) + 10 * np.exp(-((Y - 1105) / 95) ** 2) * soft(-60, 40, Z) + 2 * soft(900, 780, Y) + 9 * np.exp(-((np.abs(X) - 176) / 30) ** 2) * soft(C7[1] - 100, C7[1] - 55, Y); wr = np.zeros(X.shape)
for s in 'LR': a, e, w = along[s]; u = unit(w - e); wr = np.maximum(wr, soft(20, 240, (X - e[0]) * u[0] + (Y - e[1]) * u[1] + (Z - e[2]) * u[2]) * (X * (1 if s == 'R' else -1) > 0))
off = off * (1 - arm) + arm * (14.5 - 6.5 * wr); jv, jf = shell(S - off, EDGE)
HEM = 826.; TOP = 1212.; LOW = 1128.; neckc = C7 + [0, 8, -52]
def body_cut(p):
    """the hem; below the button the two fronts curve away from each other"""
    a = p[:, 1] - HEM - np.maximum(40 * soft(-50, 60, p[:, 2]), 26 * soft(105, 165, np.abs(p[:, 0]))); far = np.clip((LOW - p[:, 1]) / (LOW - HEM), 0, 1.2); b = np.where((p[:, 2] < -20) & (p[:, 1] < LOW), np.abs(p[:, 0]) - 2.5 - 40 * far ** 2, 1e3); k = 46.; h = np.clip(k - np.abs(a - b), 0, None) / k; return np.minimum(a, b) - h * h * k / 4
import body as bd; _NB, _NU, _NF = bd.neck_frame(); _R, _P = bd.pose(1.); _P = _P - np.einsum('bij,bj->bi', _R, d['A0']); _TR = cKDTree(V0)
def sits(p):
    """where a place on the standing jacket is once he sits"""
    dd, i = _TR.query(p, k=12); w = 1 / (dd + 4) ** 2; w /= w.sum(1, keepdims=True); w = np.einsum('vk,vkb->vb', w, W[i]); return np.einsum('vb,vbi->vi', w, np.einsum('bij,vj->vbi', _R, p) + _P)
def neck(p):
    """round the neck, so low that a collar standing on it folds over where it should when he sits"""
    g = np.ones(len(p)); m = (p[:, 1] > C7[1] - 190) & (np.abs(p[:, 0]) < 150)
    if m.any(): q = sits(p[m]) - _NB; th = np.abs(np.arctan2(q[:, 0], q @ _NF)); g[m] = np.where(th > .3, np.maximum(bd.fold_line(th) - bd.STAND * soft(.6, 1.3, th) - 6 - q @ _NU, np.hypot(q[:, 0], q @ _NF) - 97 - 24 * soft(1.4, 2.2, th)), 1.)
    return g
def vee(p): # the opening down to the first button
    w = np.interp((p[:, 1] - TOP) / (C7[1] - 75 - TOP), [0, .15, .35, .6, .85, 1., 1.4], [0, 19, 29, 34, 39, 54, 78]); return np.where((p[:, 2] < neckc[2] - 10) & (p[:, 1] > TOP - 1), np.abs(p[:, 0]) - w, 1.)
def cuffs(p):
    o_ = np.full(len(p), 1e3)
    for s in 'LR': a, e, w = along[s]; u = unit(w - e); t = (p - w) @ u; m = p[:, 0] * (1 if s == 'R' else -1) > 250; o_ = np.where(m, -27.5 - t, o_)
    return o_
for g_ in (body_cut, cuffs, neck, vee): jv, jf = snip(jv, jf, g_)
# the front stays open below the last button, and the back has a vent: the two halves are parted by a hair there, elsewhere sewn together again
front = lambda p: (p[:, 2] < -20) & (p[:, 1] < TOP + 4); VENT = 950.; back = lambda p: p[:, 2] > 20
av, af = snip(jv, jf, lambda p: p[:, 0]); bv, bf = snip(jv, jf, lambda p: -p[:, 0]); mid_ = lambda p: np.abs(p[:, 0]) < .02
bv[mid_(bv) & ((front(bv) & (bv[:, 1] < LOW)) | (back(bv) & (bv[:, 1] < VENT))), 0] -= 3.; jv = np.r_[av, bv]; jf = np.r_[af, bf + len(av)]; jv, jf = tidy(jv, jf, EDGE)
# ---- trousers
g = G & (Y < at('spine05')[1] + 95) & (np.abs(X) < 330)
for m in (1, -1): g |= bridged(g & (X * m > 0) & (Y < crotch - 10), 82) & (X * m > 0)
g |= bridged(g & (Y > crotch - 20), 60) & (Y > crotch + 10); S = nd.gaussian_filter(sdf(g), 2.6); leg = soft(crotch + 5, crotch - 45, Y); kn = at('lowerleg01.R')[1]
off = 10 + 4 * soft(1000, 860, Y) + 4 * soft(420, 120, Y); phi = nd.gaussian_filter(S - off, .8)
phi = np.where(Y < crotch - 5, np.maximum(phi, (3.2 - np.abs(X))), phi); tv, tf = shell(phi, EDGE); WAIST = at('spine05')[1] + 40; HEMT = at('foot.R')[1] + 86
tv, tf = snip(tv, tf, lambda p: WAIST - p[:, 1]); tv, tf = snip(tv, tf, lambda p: p[:, 1] - HEMT - .22 * (p[:, 2] - at('foot.R')[2]) * -1); tv, tf = tidy(tv, tf, EDGE)
# ---- how each point goes along with the body before the cloth hangs by itself
tree = cKDTree(V0); out = {}
for k, v, f in (('jacket', jv, jf), ('trousers', tv, tf)):
    dd, i = tree.query(v, k=12); w = 1 / (dd + 4) ** 2; w /= w.sum(1, keepdims=True); out[k + '_w'] = np.einsum('vk,vkb->vb', w, W[i]).astype('f4'); out[k] = v + [0, 0, 972.]; out[k + '_t'] = f; print(k, len(v), len(f))
np.savez_compressed(WORK + 'cut.npz', c0=c0, HEM=HEM, TOP=TOP, LOW=LOW, WAIST=WAIST, HEMT=HEMT, **out)
