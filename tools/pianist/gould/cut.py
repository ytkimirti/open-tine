"""Cuts trousers, shirt and vest round the standing body: the surface that lies so and so far off it, without its hollows, opened where a tailor opens it, in even triangles. One or all of them: python cut.py 9 shirt -> cut-<name>.npz"""
import os, sys; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import numba as nb, pymeshlab; from scipy import ndimage as nd; from scipy.spatial import cKDTree, ConvexHull; from skimage.measure import marching_cubes; from matplotlib.path import Path
d = np.load(WORK + 'body.npz'); V = d['frames'][0].astype(float); F = d['F']; T = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; name = list(d['name']); W = d['W']
A0 = d['A0']; at = lambda b: A0[name.index(b)]; EDGE = float(sys.argv[1]) if len(sys.argv) > 1 else 9.; H = 6.; ONLY = sys.argv[2:] or ['trousers', 'vest', 'shirt']
c0 = np.array([0, 0, float(np.load(WORK + 'body.npz')['frames'][0][0, 2] - np.load(WORK + 'body.npz')['V0'][0, 2])]); V0 = V - c0 * [0, 0, 1]  # standing on the spot he sits at; cut where the body was modelled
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
# ---- what the cloth goes round: his body without its hollows, and how far along an arm every place is
C = np.array([0., 0, 0]); jy = Y[0, :, 0]
def bridged(m, r):
    """cloth goes straight over a hollow narrower than r"""
    b_ = nd.find_objects(m.astype(int))[0]; q = np.pad(m[b_], 15); q = H * nd.distance_transform_edt(~q) <= r; q = H * nd.distance_transform_edt(q) > r; o_ = m.copy(); o_[b_] |= q[15:-15, 15:-15, 15:-15]; return o_
g = G.copy()
for j in np.where(jy < at('spine05')[1] + 40)[0]:  # one tube round belly, seat and both legs
    s = g[:, j] & (np.abs(X[:, j]) < 300); p = np.argwhere(s)
    if len(p) > 20: q = p[ConvexHull(p).vertices]; m = Path(q[np.argsort(np.arctan2(*(q - q.mean(0)).T))]).contains_points(np.argwhere(np.ones(s.shape))).reshape(s.shape); g[:, j] |= m
g &= ~((np.abs(X) < 90) & (Y > C7[1] + 90))
arm = np.zeros(X.shape); along = {}; wr = np.zeros(X.shape); el = np.zeros(X.shape)
for s in 'LR': a = sh[s]; e = at('lowerarm01.' + s); w = d['wrist0'][0 if s == 'L' else 1]; m = -1 if s == 'L' else 1; q = ((X - a[0]) * (e - a)[0] + (Y - a[1]) * (e - a)[1] + (Z - a[2]) * (e - a)[2]) / ((e - a) @ (e - a)); k_ = np.clip(q, 0, 2); far = np.sqrt((X - a[0] - k_ * (e - a)[0]) ** 2 + (Y - a[1] - k_ * (e - a)[1]) ** 2 + (Z - a[2] - k_ * (e - a)[2]) ** 2); arm = np.maximum(arm, soft(-.05, .42, q) * (X * m > 0) * soft(125, 90, far)); along[s] = (a, e, w); u = unit(w - e); wr = np.maximum(wr, soft(-60, 240, (X - e[0]) * u[0] + (Y - e[1]) * u[1] + (Z - e[2]) * u[2]) * (X * m > 0))
trunk = g & (arm < .12) & (np.abs(X) < 215) & ~((np.hypot(X, (Z + 40) * .9) < 82) & (Y > C7[1] - 75)); g |= bridged(trunk, 78) & (Y < C7[1] - 40); g0 = g.copy()
for s in 'LR': g |= bridged(g & (arm > .3) & (X * (1 if s == 'R' else -1) > 0), 60) & (arm > .3)
S = nd.gaussian_filter(sdf(g), 3.4); neckc = C7 + [0, 8, -52]; out = {}
import body as bd; _NB, _NU, _NF = bd.neck_frame(); _R, _P = bd.pose(1.); _P = _P - np.einsum('bij,bj->bi', _R, d['A0']); _TR = cKDTree(V0)
def sits(p):
    """where a place on the standing cloth is once he sits"""
    dd, i = _TR.query(p, k=12); w = 1 / (dd + 4) ** 2; w /= w.sum(1, keepdims=True); w = np.einsum('vk,vkb->vb', w, W[i]); return np.einsum('vb,vbi->vi', w, np.einsum('bij,vj->vbi', _R, p) + _P)
def neck(more):
    """round the neck: the line on which the collar is sewn, `more` further down"""
    def f(p):
        g = np.ones(len(p)); m = (p[:, 1] > C7[1] - 190) & (np.abs(p[:, 0]) < 150)
        if m.any(): q = sits(p[m]) - _NB; th = np.abs(np.arctan2(q[:, 0], q @ _NF)); g[m] = np.where(th > .3, np.maximum(-more - q @ _NU - 6 * soft(1.2, .4, th), np.hypot(q[:, 0], q @ _NF) - 92 - more - 24 * soft(1.4, 2.2, th)), 1.)
        return g
    return f
def vee(y0, wide, top, pow_=.95): return lambda p: np.where((p[:, 2] < neckc[2] - 10) & (p[:, 1] > y0 - 1), np.abs(p[:, 0]) - wide * np.clip((p[:, 1] - y0) / (top - y0), 0, 1.4) ** pow_, 1.)
made = {}; BUTTON, TAIL, VTOP, VHEM = C7[1] - 98., crotch + 22., C7[1] - 268., 1008.; WAIST, HEMT = at('spine04')[1] + 12, at('foot.R')[1] + 52
if 'shirt' in ONLY:
    # ---- shirt: full in the sleeves, gathered into the cuffs; open at the throat, its tail long behind and short in front
    off = 9 + 24 * soft(1085, 1010, Y) + 7 * soft(C7[1] - 60, C7[1] - 200, Y) * soft(.0, .2, arm); off = off * (1 - arm) + arm * (18 + 11 * wr); sv, sf = shell(S - off, EDGE)
    def tail(p):
        """it hangs out behind and round the hips. In front it is still under the vest"""
        t = np.arctan2(np.abs(p[:, 0]), p[:, 2] + 8); return 400 * soft(250, 300, np.abs(p[:, 0])) + p[:, 1] - TAIL - 26 - 40 * soft(1.42, 1.12, t) - (VHEM + 120 - TAIL) * soft(1.34, 1.84, t) ** 1.2 - 10 * np.sin(5 * t + 1.)
    def cuffs(p):
        o_ = np.full(len(p), 1e3)
        for s in 'LR': a, e, w = along[s]; u = unit(w - e); t = (p - w) @ u; m = p[:, 0] * (1 if s == 'R' else -1) > 250; o_ = np.where(m, -46. - t, o_)
        return o_
    for g_ in (tail, cuffs, neck(0.), vee(BUTTON, 36, C7[1] - 62)): sv, sf = snip(sv, sf, g_)
    sv, sf = tidy(sv, sf, EDGE)
    made['shirt'] = sv, sf
if 'vest' in ONLY:
    # ---- vest: fine knitting, close at the shoulders, a deep V, a ribbed hem at the waist
    Sv = nd.gaussian_filter(sdf(g0), 3.4); off = 13 + 7 * soft(1250, 1120, Y) + 8 * soft(1060, 1010, Y) + 3 * soft(C7[1] - 90, C7[1] - 190, Y) + 7 * soft(1180, 1300, Y) * soft(20, 90, Z) * soft(C7[1] - 40, C7[1] - 110, Y); vv, vf = shell(Sv - off, EDGE)
    def holes(p):
        """the armholes: round the shoulder, a finger's breadth inside of where the sleeve is sewn in"""
        o_ = np.full(len(p), 1e3)
        for s in 'LR': a = sh[s]; m = 1 if s == 'R' else -1; x, y, z = p[:, 0] * m, p[:, 1] - a[1], p[:, 2] - a[2]; edge = 158 + 4 * soft(-20, 40, y) + 20 * soft(-40, -175, y) ** 1.4 - 9 * soft(0, -60, z) * soft(-150, -60, y); u_ = edge - x; v_ = np.minimum(-(y + 135), 235 - x); k = 26 + 34 * soft(-60, -110, y); h_ = np.clip(k - np.abs(u_ - v_), 0, None) / k; o_ = np.minimum(o_, np.where(p[:, 0] * m > 0, np.maximum(u_, v_) + h_ * h_ * k / 4, 1e3))
        return o_
    for g_ in (lambda p: p[:, 1] - VHEM, holes, neck(13.), vee(VTOP, 78, C7[1] - 78, .9)): vv, vf = snip(vv, vf, g_)
    vv, vf = tidy(vv, vf, EDGE)
    made['vest'] = vv, vf
if 'trousers' in ONLY:
    # ---- trousers: high in the waist, wide in the thigh, narrower at the hem
    g = G & (Y < at('spine04')[1] + 75) & (np.abs(X) < 330)
    low = jy < 205; g[:, low] = g[:, [int(np.argmax(~low))]]  # straight down from the ankle, not round his heels
    for m in (1, -1): g |= bridged(g & (X * m > 0) & (Y < crotch - 10), 82) & (X * m > 0)
    g |= bridged(g & (Y > crotch - 20), 60) & (Y > crotch + 10); S = nd.gaussian_filter(sdf(g), 2.6); foot = at('foot.R')
    off = 10 + 13 * soft(WAIST - 30, 900, Y) * soft(60, -60, Z) + 9 * soft(1000, 860, Y) + 13 * soft(620, 420, Y); phi = nd.gaussian_filter(S - off, .8); phi = np.where(Y < crotch - 5, np.maximum(phi, (3.2 - np.abs(X))), phi); tv, tf = shell(phi, EDGE)
    tv, tf = snip(tv, tf, lambda p: WAIST - p[:, 1]); tv, tf = snip(tv, tf, lambda p: p[:, 1] - HEMT + .07 * (p[:, 2] - foot[2])); tv, tf = tidy(tv, tf, EDGE)
    made['trousers'] = tv, tf
def plug(v, f):
    """small holes that the remeshing leaves in a sleeve are closed; its end is not"""
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]; k = {(a, b_) for a, b_ in e.tolist()}; nx = {a: b_ for a, b_ in k if (b_, a) not in k}; L = []
    while nx:
        s, n_ = nx.popitem(); l = [s]
        while n_ != s and n_ in nx: l.append(n_); n_ = nx.pop(n_)
        L.append(l)
    for l in L:
        m = v[l].mean(0); far = max(abs(v[q][:, 0].mean()) for q in L if v[q][:, 0].mean() * m[0] > 0) if abs(m[0]) > 300 else 0
        if len(l) < 30 and abs(m[0]) < far - 1 or len(l) < 9: f = np.r_[f, [(l[(i + 1) % len(l)], l[i], len(v)) for i in range(len(l))]]; v = np.r_[v, m[None]]; print('closed a hole of', len(l))
    return v, f
# ---- how each point goes along with the body before the cloth hangs by itself
for k in ONLY:
    v, f = plug(*made[k])
    dd, i = _TR.query(v, k=12); w = 1 / (dd + 4) ** 2; w /= w.sum(1, keepdims=True); w = np.einsum('vk,vkb->vb', w, W[i]).astype('f4'); np.savez_compressed(WORK + f'cut-{k}.npz', v=v + c0, f=f, w=w, c0=c0, **{q: globals()[q] for q in ('WAIST', 'HEMT', 'BUTTON', 'TAIL', 'VTOP', 'VHEM')}); print(k, len(v), len(f), v.min(0).round(), v.max(0).round())
