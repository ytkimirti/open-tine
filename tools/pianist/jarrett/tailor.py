"""What a tailor adds to the draped cloth: turned edges, the soft collar, the front with its snaps, pockets, belt, loops and buckle. Every piece is placed on the pattern and lies on the cloth in all of his poses alike. -> clothes.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree; from scipy.ndimage import gaussian_filter1d
b = np.load(WORK + 'body.npz'); cut = np.load(WORK + 'cut.npz'); per = np.load(WORK + 'person.npz'); name = list(b['name']); NB_ = len(name); OFF = np.array([0, 0, 972.]); BELT, HEM, CROTCH, OPEN = [float(cut[k]) for k in ('BELT', 'HEM', 'crotch', 'OPEN')]; C7, NB, NU = cut['C7'], cut['NB'], cut['NU']; one = lambda n, k: np.eye(NB_)[np.full(k, name.index(n))]
POSES = dict(shirt=('sit', 'dive', 'back'), jeans=('sit', 'rise', 'stand')); RT = {q: bd.turns(q) for q in bd.POSES}
def loops(T):
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = {(a, b_) for a, b_ in e.tolist()}; nx = {a: b_ for a, b_ in k if (b_, a) not in k}; out = []
    while nx:
        s, n = nx.popitem(); L = [s]
        while n != s and n in nx: L.append(n); n = nx.pop(n)
        out.append(np.array(L))
    return out
class Cloth:
    def __init__(s, k):
        d = np.load(WORK + k + '-folds.npz'); s.q = [q for q in POSES[k] if q in d.files]; s.f = d['f']; s.w = d['w'].astype(float); s.rest = d['rest'] - OFF; s.uv = cut[k + '_uv']; s.L = around(s.f, len(s.rest)); edge = np.unique(np.concatenate(loops(s.f))); m = np.ones(len(s.rest)); m[edge] = 0; m = m[:, None]; s.v, s.n, s.sm, s.sn = {}, {}, {}, {}
        for q in s.q:
            v = d[q].astype(float)
            for r in range(3): v += m * (.5 if r % 2 == 0 else -.52) * (s.L @ v - v)  # takes the jitter of the points out, not the folds
            for r in range(4):  # where the cloth has doubled back on itself (under the arm, in the elbow) it is let out until it lies open
                p = v.copy()
                for _ in range(50): p += .6 * m * (s.L @ p - p)
                t = s.f; tn = unit(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])); over = (tn * normals(p, t)[t].mean(1)).sum(1) < (.15 if k == 'shirt' else -.1); g = np.zeros(len(v)); g[np.unique(t[over])] = 1; print(k, q, 'doubled', int(over.sum()), end='; ')
                for _ in range(3): g = np.maximum(g, s.L @ g * 1.15)
                g = np.clip(g, 0, 1)[:, None] * m
                for _ in range(24): v += .6 * g * (s.L @ v - v)
            p = v.copy()
            for _ in range(10): p += .6 * m * (s.L @ p - p)
            s.v[q], s.n[q] = v, normals(v, s.f); p += s.n[q] * np.maximum(0, ((v - p) * s.n[q]).sum(1))[:, None] * .7; s.sm[q], s.sn[q] = p, normals(p, s.f)
        s.w = s.L @ s.w
    def find(s, at, P, ok):
        """the triangle under each place P of a flat map of the cloth (`at`, two numbers a point), and where in it"""
        T = s.f[ok[s.f].all(1)]; A = at[T]; _, i = cKDTree(A.mean(1)).query(P, k=min(16, len(T))); best = np.full(len(P), 1e18); tr = np.zeros((len(P), 3), int); ba = np.zeros((len(P), 3))
        for j in range(i.shape[1]):
            t = i[:, j]; a, e1, e2 = A[t, 0], A[t, 1] - A[t, 0], A[t, 2] - A[t, 0]; r = P - a; D = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; D = np.where(np.abs(D) < 1e-9, 1e-9, D); x = (r[:, 0] * e2[:, 1] - r[:, 1] * e2[:, 0]) / D; y = (e1[:, 0] * r[:, 1] - e1[:, 1] * r[:, 0]) / D; B = np.stack([1 - x - y, x, y], 1); bad = np.maximum(0, -B).sum(1); m = bad < best - 1e-9; best[m] = bad[m]; tr[m] = T[t[m]]; C = np.clip(B, -.6, 1.6); ba[m] = (C / C.sum(1, keepdims=True))[m]
        return tr, ba
    def lay(s, tr, ba, h):
        g = lambda a: (a[tr] * ba[..., None]).sum(1); o = {}
        for q in s.q: n = unit(g(s.sn[q])); p = g(s.sm[q]); up = np.maximum(((g(s.v[q]) - p) * n).sum(1), 0); o[q] = p + n * (h + up)[:, None]
        return o, g(s.w)
def grid(a, c): i = (np.arange(a - 1)[:, None] * c + np.arange(c - 1)).ravel(); return np.r_[np.c_[i, i + 1, i + c], np.c_[i + 1, i + c + 1, i + c]]
parts = {}
def add(kind, V, T, W, uv, tag=None, n=None, N=None):
    """V: for every pose. n: roughly the way it faces"""
    q0 = next(iter(V)); v = V[q0]; cr = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); T = T if n is None or (cr * n[T[:, 0]]).sum() > 0 else T[:, ::-1]; parts.setdefault(kind, []).append((V, T, W, uv, np.zeros((len(v), 2)) if tag is None else np.broadcast_to(np.asarray(tag, float), (len(v), 2)), N or {k: normals(x, T) for k, x in V.items()}))
def patch(c, at, ok, G, H, uv, kind, tag=(0, 0), rim=1.2, sides='lrtb'):
    """a piece of cloth on the cloth: places (a, c, 2) on the map and heights; its borders go round and under"""
    for s in sides:
        f = {'t': lambda a: a, 'b': lambda a: a[::-1], 'l': lambda a: a.swapaxes(0, 1), 'r': lambda a: a.swapaxes(0, 1)[::-1]}[s]; g = {'t': lambda a: a, 'b': lambda a: a[::-1], 'l': lambda a: a.swapaxes(0, 1), 'r': lambda a: a[::-1].swapaxes(0, 1)}[s]
        def ext(a, k): a = f(a); d = a[0] - a[1]; L = np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-6); e = {0: [a[0] + d / L * rim * .55, a[0] + d / L * rim * .8], 1: [a[0] * 0 - .9, a[0] - .45 * (a[0] + .9)], 2: [a[0] + d / L * rim * .55, a[0] + d / L * rim * .4]}[k]; return g(np.concatenate([np.stack(e), a]))
        H_ = ext(H[..., None], 1)[..., 0]; G = ext(G, 0); uv = ext(uv, 2); H = H_
    a, k = G.shape[:2]; tr, ba = c.find(at, G.reshape(-1, 2), ok); V, W = c.lay(tr, ba, H.ravel()); T = grid(a, k); add(kind, V, T, W, uv.reshape(-1, 2), tag, unit((c.sn[c.q[0]][tr] * ba[..., None]).sum(1)))
def hem(c, L, kind, uv, deep=14., thick=2.6, tag=(0, 0)):
    """a turned edge: the cloth goes round and a little way back inside"""
    V, N = {}, {}; rows = [(0, 0), (.8, -.35), (1.1, -1.3), (.8, -thick + .35), (-1, -thick), (-deep * .5, -thick - .3), (-deep, -thick - .8)]; calm = lambda o: unit(o + np.roll(o, 1, 0) + np.roll(o, -1, 0)); close = lambda a: np.concatenate([a, a[:1]])
    for q in c.q:
        p, n = c.v[q][L], calm(calm(c.n[q][L])); t = unit(calm(np.roll(p, -1, 0) - np.roll(p, 1, 0))); out = np.cross(t, n); out *= np.sign((out * (p - (c.L @ c.v[q])[L])).sum(1).mean()); out = calm(calm(out)); V[q] = close(np.stack([p + out * a + n * h for a, h in rows], 1)).reshape(-1, 3)
    m = len(rows); T = grid(len(L) + 1, m); W = close(np.repeat(c.w[L][:, None], m, 1)).reshape(-1, NB_); n0 = close(np.stack([c.n[c.q[0]][L]] * m, 1)).reshape(-1, 3).copy(); first = np.arange(len(T)) % (m - 1) == 0; v = V[c.q[0]]; cr = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); T = T if (cr[first] * n0[T[first, 0]]).sum() > 0 else T[:, ::-1]
    for q in c.q: n = normals(V[q], T).reshape(-1, m, 3); n[0] = n[-1] = unit(n[0] + n[-1]); n[:, 0] = close(c.n[q][L]); N[q] = n.reshape(-1, 3)
    u = close(np.stack([uv[L] + np.array([0, .0]) for _ in rows], 1)).reshape(-1, 2); add(kind, V, T, W, u, np.tile(np.array([[0, 0]] * 4 + [[0, .6], [0, .9], [0, 1.]]), (len(L) + 1, 1)) + np.array(tag), None, N)
def part_uv(T, uv, tag, cls, at):
    """where two maps meet, every triangle is given wholly to one of them"""
    T = T.copy(); k = cls[T].sum(1); mixed = (k > 0) & (k < 3); more = [np.arange(len(uv))]; nu = [uv]; n = len(uv); trees = {v: (cKDTree(at[cls == v]), np.where(cls == v)[0]) for v in (False, True)}
    for v in (False, True):
        m = mixed & ((k >= 2) == v); bad = np.unique(T[m][cls[T[m]] != v]); tr, ids = trees[v]; to = {x: n + i for i, x in enumerate(bad)}; n += len(bad); more.append(bad); nu.append(uv[ids[tr.query(at[bad])[1]]]); q = T[m]; T[m] = np.where(cls[q] != v, np.vectorize(lambda x: to.get(x, x))(q), q)
    more = np.concatenate(more); return T, np.concatenate(nu), tag[more], more
def stud(c, at, ok, P, kind, r, prof, lift=1.6, code=0.):
    a = np.linspace(0, 2 * np.pi, 20, endpoint=False); R_ = np.stack([np.stack([np.cos(a) * k * r, np.sin(a) * k * r, np.full(20, h)], 1) for k, h in prof]); R_ = np.concatenate([R_, R_[:, :1]], 1); S = R_.reshape(-1, 3); T = grid(*R_.shape[:2])  # turned the way the cloth under it faces
    for p in P:
        tr, ba = c.find(at, np.array([p], float), ok); V, W = c.lay(tr, ba, np.array([lift])); o = {}
        for q in c.q: n = unit((c.sn[q][tr[0]] * ba[0][:, None]).sum(0)); x = unit(np.cross([0, 1., .01], n)); o[q] = V[q][0] + S @ np.stack([x, np.cross(n, x), n])
        n = unit((c.sn[c.q[0]][tr[0]] * ba[0][:, None]).sum(0)); add(kind, o, T, np.repeat(W, len(S), 0), np.c_[np.hypot(S[:, 0], S[:, 1]), np.full(len(S), code)], None, unit(S @ np.stack([x * 0 + unit(np.cross([0, 1., .01], n)), np.cross(n, unit(np.cross([0, 1., .01], n))), n]) + n * 2))
# ======== the shirt
c = Cloth('shirt'); r = c.rest; slv = cut['sleeve']; front = (slv == 0) & (r[:, 2] < C7[2] + 20) & (np.abs(r[:, 0]) < 175); fxy = r[:, :2]; suv = c.uv.copy(); tk_ = slv == 0; suv[tk_, 0] = np.sign(suv[tk_, 0]) * np.minimum(np.abs(suv[tk_, 0]), cut['shirt_c'][tk_] / 2 - np.abs(suv[tk_, 0])); suv[~tk_, 0] = np.abs(suv[~tk_, 0]) + 2000  # both sides alike, so that nothing jumps
# on the outside of the elbow the two halves of the arm are measured from the same place: there the height goes on evenly instead of standing still, or the knit would have no way up
el_ = {m: np.linalg.norm(b['A0'][name.index('lowerarm01.' + s_)] - b['A0'][name.index('upperarm01.' + s_)]) for s_, m in (('L', -1), ('R', 1))}; loose = np.zeros(len(r), bool)
for m, l_ in el_.items(): loose |= (slv == m) & (np.abs(suv[:, 1] - l_) < 38)
for _ in range(400): suv[loose, 1] = (c.L @ suv[:, 1])[loose]
# the neck of his head is a skin of its own, wide at the shoulders: the shirt lies over that too, in every pose
S0 = np.r_[per['head0'], per['chest0']].astype(float); SW_ = np.r_[per['headw'], per['chestw']].astype(float); ST_ = np.r_[per['headt'], per['chestt'] + len(per['head0'])].astype(np.int64); up_ = np.where((slv == 0) & (r[:, 1] > C7[1] - 190))[0]
for q in c.q:
    SV = bd.carry(RT[q], S0, SW_); SN = normals(SV, ST_); ts = cKDTree(SV)
    for _ in range(4): d, i = ts.query(c.v[q][up_], k=4); g = ((c.v[q][up_] - SV[i].mean(1)) * unit(SN[i].mean(1))).sum(1); hit = (d[:, 0] < 24) & (g < 4.5) & (g > -22); p_ = np.zeros((len(r), 3)); p_[up_[hit]] = unit(SN[i].mean(1))[hit] * (4.5 - g[hit])[:, None]; p_ = np.where(np.linalg.norm(p_, axis=1)[:, None] > 0, .6 * p_ + .4 * (c.L @ p_), c.L @ p_); c.v[q] = c.v[q] + p_; c.sm[q] = c.sm[q] + c.L @ p_; print(q, 'over his neck', int(hit.sum()), end='; ')
    c.n[q] = normals(c.v[q], c.f); c.sn[q] = normals(c.sm[q], c.f)
arm_d = np.full(len(r), 60.)
for s_, m in (('L', -1), ('R', 1)): a_ = b['A0'][name.index('upperarm01.' + s_)]; u_ = unit(np.array([m * 1., -.10, 0])); q_ = r - (a_ + [-m * 16, 0, 0]); near_ = (np.abs(r[:, 1] - a_[1] + 40) < 130) & (r[:, 0] * m > 60); arm_d = np.where(near_, q_ @ u_ + 9 * np.exp(-((r[:, 1] - a_[1] + 50) / 45) ** 2), arm_d); low_ = near_ & (slv == 0) & (r[:, 1] < a_[1] - 72); arm_d = np.where(low_, -np.hypot(np.minimum(arm_d, 0), a_[1] - 72 - r[:, 1]), arm_d)  # the seam of the sleeve closes under the arm and does not run down his side
# the shirt ends where the collar is sewn on
AX0, AX_ = cut['NB'] + [0, -14, 6], unit(np.array([0, 1, -.30])); E2_ = np.cross(AX_, [1., 0, 0]); q_ = r - AX0; rho_ = np.hypot(q_[:, 0], q_ @ E2_); COLLAR = np.radians(24); nape_ = lambda a: soft(.1, .95, np.clip((np.pi - np.abs(np.pi - a) - COLLAR) / (np.pi - COLLAR), 0, 1)); sewn_ = lambda a: -12 - 20 * (1 - nape_(a)) ** 1.5 + 2 * nape_(a); round_ = lambda q: (np.abs(np.arctan2(q[:, 0], (q @ E2_) * np.sign(E2_[2]) * -1)), np.hypot(q[:, 0], q @ E2_), q @ AX_); pn_ = np.load(WORK + 'person.npz'); an_, rn_, zn_ = round_(np.r_[pn_['head0'], pn_['chest0']] - AX0); ok_ = (np.abs(zn_ - sewn_(an_)) < 7) & (rn_ < 125); ab_ = np.linspace(0, np.pi, 19); med_ = np.array([np.median(rn_[k_]) if (k_ := ok_ & (np.abs(an_ - a) < .16)).any() else np.nan for a in ab_]); med_ = np.interp(ab_, ab_[~np.isnan(med_)], med_[~np.isnan(med_)]); neck_ = gaussian_filter1d(med_, 1., mode='nearest'); a_s, _, z_s = round_(q_); rho_, a_s, z_s = rho_, a_s, z_s
low = r[:, 1] < BELT - 16; trunk_low = low & (slv == 0) & (np.abs(r[:, 0]) < 215); T = c.f[~trunk_low[c.f].any(1)]; arm = np.zeros((len(r), 2)); arm[:, 0] = np.clip(.5 + arm_d / 120, 0, 1); T, suv, arm, more_ = part_uv(T, suv, arm, slv != 0, r); shirt_more = more_; parts['shirt'] = [({q: c.v[q][more_] for q in c.q}, T, c.w[more_], suv, arm, {q: c.n[q][more_] for q in c.q})]; suv = suv[:len(r)]
for L in loops(c.f):
    if len(L) > 15 and np.abs(r[L, 0]).min() > 200: hem(c, L[::-1], 'shirt', suv, 10, 2.0, (1., 0))
vw = lambda y: 40 * np.clip((y - OPEN) / (C7[1] - 75 - OPEN), 0, 1.3) ** .85  # half the opening, as it was cut
TOPY = C7[1] - 62; ys = np.r_[np.linspace(OPEN + 3, TOPY, 30)]; off_ = np.array([-.6, .6, 3, 8, 14, 20, 24.5, 26]); hh = np.array([1.5, 1.9, 1.9, 1.8, 1.8, 1.9, 1.9, 1.7])
for m in (1, -1): G = np.stack([np.stack([m * (vw(ys) + o), ys], 1) for o in off_], 1); patch(c, fxy, front, G, np.tile(hh + (.9 if m > 0 else 0), (len(ys), 1)), np.stack([np.stack([4000 + np.full(len(ys), o), ys], 1) for o in off_], 1), 'shirt', (1., 0), 1.2, 'lrtb')
ys = np.linspace(BELT - 10, OPEN + 16, 46); xs = np.array([-13, -12, -9, -4, 4, 9, 12, 13.]); G = np.stack([np.stack([np.full(len(ys), x + 1.), ys], 1) for x in xs], 1); patch(c, fxy, front, G, np.full(G.shape[:2], 2.6), np.stack([np.stack([4000 + np.full(len(ys), x + 13), ys], 1) for x in xs], 1), 'shirt', (1., 0), 1.3, 'lrt')
PEARL = [(0, 2.0), (.55, 1.9), (.70, 1.5), (.74, 1.25), (.80, 1.75), (.92, 1.7), (1, 1.0), (1.02, -.3)]; stud(c, fxy, front, [(1, OPEN - 4), (1, OPEN - 84), (1, OPEN - 164), (-vw(OPEN + 76) - 13, OPEN + 76)], 'studs', 5.6, PEARL, 2.6)
for m in (1, -1):  # breast pockets with a pointed flap
    X0, Y0 = m * 88, OPEN + 6; a = np.linspace(-1, 1, 21); d = np.linspace(0, 1, 15); A, D = np.meshgrid(a, d, indexing='xy'); Gx = X0 + A * 50; Gy = Y0 - D * (104 + 7 * (1 - np.abs(A))); gape = 1.3 + 2.2 * np.exp(-(D / .12) ** 2) * (1 - A ** 2); patch(c, fxy, front, np.stack([Gx, Gy], -1), gape, np.stack([4300 + A * 50, 200 - D * (104 + 7 * (1 - np.abs(A)))], -1), 'shirt', (1., 0), 1.3); d = np.linspace(0, 1, 8); A, D = np.meshgrid(a, d, indexing='xy'); long = 34 + 15 * (1 - np.abs(A)) ** 1.15; patch(c, fxy, front, np.stack([X0 + A * 52, Y0 + 9 - D * long], -1), 3.0 + 1.6 * D * (1 - A ** 2), np.stack([4500 + A * 52, 200 - D * long], -1), 'shirt', (1., 0), 1.4); stud(c, fxy, front, [(X0, Y0 + 9 - 38)], 'studs', 5.6, PEARL, 4.2)
# ---- the collar: a soft one of the same knit, cut in one. It stands close round the neck, turns over, and falls to two points
s0 = per['head0']; hw = per['headw'].astype(float); ax0 = NB + [0, -14, 6]; AX = unit(np.array([0, 1, -.30])); E1 = np.array([1., 0, 0]); E2 = np.cross(AX, E1); loc = lambda p: np.stack([(p - ax0) @ E1, -((p - ax0) @ E2), (p - ax0) @ AX], -1); pts = np.r_[loc(s0), loc(per['chest0'])]; pw = np.r_[hw, per['chestw']]; rr_ = np.hypot(pts[:, 0], pts[:, 1]); ang = np.arctan2(pts[:, 0], -pts[:, 1])
if np.median(pts[pts[:, 2] > 60][:, 1]) < -60: pass
back_sign = np.sign(loc(ax0 + np.array([0, 0, 100.]))[1]); ang = np.arctan2(pts[:, 0], -pts[:, 1] * back_sign)  # 0 in front, pi at the nape
near = (pts[:, 2] > -60) & (pts[:, 2] < 90) & (rr_ < 125); ta = cKDTree(np.c_[np.cos(ang[near]) * 60, np.sin(ang[near]) * 60, pts[near, 2]])
def neck_r(a, z): d, i = ta.query(np.c_[np.cos(a) * 60, np.sin(a) * 60, z], k=8); w = np.exp(-(d / 7) ** 2) + 1e-9; w /= w.sum(1, keepdims=True); return (rr_[near][i] * w).sum(1), np.einsum('vk,vkb->vb', w, pw[near][i])
M_ = 97; a1 = COLLAR; A_ = np.linspace(a1, 2 * np.pi - a1, M_); fr = np.minimum(A_ - a1, 2 * np.pi - a1 - A_) / (np.pi - a1); nape = soft(.1, .95, fr); sewn = -12 - 20 * (1 - nape) ** 1.5 + 2 * nape; STAND = 4 + 30 * soft(0, .36, fr) + 20 * nape; FALL = 46 + 16 * nape + 30 * np.exp(-(fr / .11) ** 1.3)
shirt_tree = cKDTree(r); sn_rest = normals(r, c.f); rows = []; lens = []; R0 = []; nst, nf = 7, 12
for k in range(nst + 3 + nf):
    if k < nst: f = k / (nst - 1); z = sewn + STAND * f; rad, _ = neck_r(A_, z); rad = rad + 3.6 - 1.2 * nape + 2.5 * (1 - f); l = STAND * f
    elif k < nst + 3: t = (k - nst + 1) / 3 * np.pi * .9; z = sewn + STAND + 2.6 * np.sin(t); rad, _ = neck_r(A_, sewn + STAND); rad = rad + 3.6 - 1.2 * nape + 2.4 * (1 - np.cos(t)); l = STAND + 2 * t
    else: f = (k - nst - 2) / nf; z = sewn + STAND - FALL * f * .96; rad, _ = neck_r(A_, np.maximum(z, sewn - 4)); rad = np.minimum(rad, neck_r(A_, sewn + STAND)[0] + 30) + 7.9 - 1.2 * nape + 6 * f ** 1.6 + 3 * f * (1 - nape); l = STAND + 6 + FALL * f
    rad = gaussian_filter1d(rad, 2.2, mode='nearest'); spread = np.where(k >= nst + 2, (k - nst - 2) / nf, 0); a_ = A_ + np.sign(np.pi - A_) * np.radians(13.) * np.clip(spread, 0, 1) * np.exp(-(fr / .12) ** 2); p = ax0 + E1 * (np.sin(a_) * rad)[:, None] + E2 * (back_sign * np.cos(a_) * rad)[:, None] + AX * z[:, None]; rows.append(p); lens.append(np.broadcast_to(l, M_).copy())
CP = np.stack(rows, 1); CL = np.stack(lens, 1)
lift_ = 2.8 + 4.2 * np.exp(-(fr / .16) ** 2)[:, None].repeat(CP.shape[1], 1); lift_[:, -2] -= 1.2; lift_[:, -1] = -1.0 + 4.4 * np.exp(-(fr / .16) ** 2); lift_ = lift_.ravel()  # in front it lies on the placket; its edge is turned down onto the shirt, or one would look in under it
for _ in range(3):  # the fall lies on the shirt, the stand outside of the neck
    P = CP.reshape(-1, 3); d, i = shirt_tree.query(P, k=6); h = ((P - r[i].mean(1)) * unit(sn_rest[i].mean(1))).sum(1); o = (np.arange(len(P)) % CP.shape[1]) >= nst + 2; fall_ = np.clip(((np.arange(len(P)) % CP.shape[1]) - nst - 2) / nf, 0, 1); push = np.where(o & (d[:, 0] < 60), np.clip(lift_ - h, 0, 30) - np.clip(h - lift_ - .6, 0, 30) * .9 * soft(.35, 1., fall_), 0).reshape(CP.shape[:2]); own_ = gaussian_filter1d(push, 1.5, axis=0, mode='nearest')[:, -2:]; push = gaussian_filter1d(gaussian_filter1d(push, 1.5, axis=0, mode='nearest'), 1., axis=1, mode='nearest'); push[:, -2:] = own_; CP = CP + unit(sn_rest[i].mean(1)).reshape(CP.shape) * push[..., None]
P = CP.reshape(-1, 3); _, wn = neck_r(*[np.broadcast_to(x, CP.shape[:2]).ravel() for x in (A_[:, None], np.clip((CP - ax0) @ AX, -50, 80))]) if False else neck_r(np.repeat(A_, CP.shape[1]), ((CP - ax0) @ AX).ravel()); d, i = shirt_tree.query(P, k=10); ws = c.w[i].mean(1); kk = np.clip((((CP - ax0) @ AX) - sewn[:, None]) / 45, 0, 1).ravel()[:, None] * .82 * (1 - np.clip((np.arange(len(P)) % CP.shape[1] - nst - 2) / nf, 0, 1)[:, None]) ** 1.3; CW = ws * (1 - kk) + wn * kk
CW = CW.reshape(CP.shape[:2] + (NB_,)); CW = gaussian_filter1d(gaussian_filter1d(CW, 3, axis=0, mode='nearest'), 2, axis=1, mode='nearest').reshape(-1, NB_); CT = grid(*CP.shape[:2]); n_ = normals(P, CT); mid = CP[:, 2] - ax0; n_ = -n_ if (n_.reshape(CP.shape)[:, 2] * mid).sum() > 0 else n_; outward = np.where((np.arange(len(P)) % CP.shape[1] >= nst + 1)[:, None], 1, -1) * unit(P - ax0 - AX * ((P - ax0) @ AX)[:, None]); CUV = np.stack([4600 + (A_[:, None] - np.pi) * 62 + 0 * CL, CL + 0], -1).reshape(-1, 2)
# and the shirt ends under it: what stands inside of the stand, and no more than the fall covers, is cut away
def ring_(k): ra, rr, _ = round_(CP[:, k] - AX0); o = np.argsort(ra); return lambda q: np.interp(q, ra[o], gaussian_filter1d(rr[o], 2))
in_ = np.maximum(ring_(0)(a_s), ring_(nst - 1)(a_s)) + 1; above = (slv == 0) & (rho_ < np.minimum(in_, ring_(CP.shape[1] - 1)(a_s) - 20)) & (z_s > sewn_(a_s) + 9); print('cut away under the collar', int(above.sum())); p0 = parts['shirt'][0]; parts['shirt'][0] = (p0[0], p0[1][~above[shirt_more[p0[1]]].any(1)], *p0[2:])
def lies(q):
    """the collar in another pose: carried along, and its fall laid on the shirt again as the shirt lies there"""
    C = bd.carry(RT[q], P, CW).reshape(CP.shape); v, n_ = c.v[q], c.n[q]; kept = np.where((slv == 0) | (r[:, 1] > C7[1] - 120))[0]; tr_ = cKDTree(v[kept]); sm = lambda a: gaussian_filter1d(gaussian_filter1d(a, 2., axis=0, mode='nearest'), 1., axis=1, mode='nearest'); o = np.arange(CP.shape[1]) >= nst + 2; f_ = np.clip((np.arange(CP.shape[1]) - nst - 2) / nf, 0, 1)
    for _ in range(5): d, i = tr_.query(C.reshape(-1, 3), k=6); i = kept[i]; nn = unit(n_[i].mean(1)); h = ((C.reshape(-1, 3) - v[i].mean(1)) * nn).sum(1).reshape(CP.shape[:2]); far = d[:, 0].reshape(CP.shape[:2]) < 60; l_ = lift_.reshape(CP.shape[:2]); push = np.where(o & far, np.clip(l_ - h, 0, 30) - np.clip(h - l_ - .6, 0, 30) * .9 * soft(.25, .9, f_), 0); push_ = sm(push); push_[:, -2:] = gaussian_filter1d(push, 2., axis=0, mode='nearest')[:, -2:]; C = C + nn.reshape(CP.shape) * push_[..., None]
    return C.reshape(-1, 3)
LAID = {q: lies(q) for q in c.q}; print('collar laid again by', {q: np.percentile(np.linalg.norm(LAID[q] - bd.carry(RT[q], P, CW), axis=1), [50, 98]).round(1).tolist() for q in c.q})
add('collar', LAID, CT, CW, np.c_[5000 + fr[:, None].repeat(CP.shape[1], 1).ravel() * 190, CUV[:, 1]], np.c_[(FALL + STAND + 6 - CL.T).T.ravel() / 255, np.tile(.5 * (np.arange(CP.shape[1]) < nst), M_)], outward)
# ======== the jeans
c = Cloth('jeans'); r = c.rest; juv = c.uv.copy(); leg = np.where(r[:, 0] >= 0, 1, -1); T = c.f[(r[c.f][:, :, 1].max(1) < BELT - 4)]; jc = cut['jeans_c']; an = b['A0'][name.index('foot.R')]; edge_ = r[:, 1] - HEM - .16 * (an[2] - r[:, 2]); code = np.zeros((len(r), 2)); code[:, 0] = np.clip(.5 + np.where((edge_ < 40) & (np.abs(edge_ - 11) < np.abs(jc / 2 - np.abs(juv[:, 0]))), edge_ - 11, jc / 2 - np.abs(juv[:, 0])) / 120, 0, 1); JUV = juv + [500, 0]
x_ = juv[T][:, :, 0]; over = np.ptp(x_, axis=1) > jc[T].mean(1) * .5; bad = np.unique(T[over][x_[over] < 0]); to = np.arange(len(r)); to[bad] = len(r) + np.arange(len(bad)); T = T.copy(); T[over] = np.where(x_[over] < 0, to[T[over]], T[over]); more_ = np.r_[np.arange(len(r)), bad]; JUV2 = np.r_[JUV, JUV[bad] + np.c_[jc[bad], 0 * jc[bad]]]; parts['jeans'] = [({q: c.v[q][more_] for q in c.q}, T, c.w[more_], JUV2, np.r_[code, np.c_[np.clip(.5 + (jc[bad] / 2 - np.abs(juv[bad, 0] + jc[bad])) / 120, 0, 1), 0 * bad]], {q: c.n[q][more_] for q in c.q})]
for L in loops(c.f):
    if r[L, 1].mean() < HEM + 60: hem(c, L[::-1], 'jeans', JUV, 7, 1.8, (1., 0))
for m in (1, -1):
    ok = (leg == m) & (r[:, 1] > CROTCH - 160) & (np.abs(c.uv[:, 0]) < 290); rt = (1., 0)
    a = np.linspace(-1, 1, 23); d = np.linspace(0, 1, 23); A, D = np.meshgrid(a, d, indexing='xy'); lx = A * (60 - 6 * D); ly = -D * (132 + 20 * (1 - np.abs(A))); t_ = np.radians(-1.); Gx = 118 + lx * np.cos(t_) - ly * np.sin(t_); Gy = 916 + lx * np.sin(t_) + ly * np.cos(t_); patch(c, c.uv, ok, np.stack([Gx, Gy], -1), 1.7 + 1.5 * np.exp(-(D / .10) ** 2) * (1 - A ** 2), np.stack([2500 + lx, 400 + ly], -1), 'jeans', rt, 1.5)
    u = np.linspace(0, 1, 30); w_ = np.array([-1.2, 1, 4, 7, 9.]); cx = -(104 - 104 * u ** 1.15); cy = BELT - 40 - 78 * np.sin(u * np.pi / 2) ** 1.35; t = np.stack([np.gradient(cx), np.gradient(cy)], 1); t = unit(t); nn = np.stack([t[:, 1], -t[:, 0]], 1); nn *= -np.sign(nn[len(nn) // 2, 0] * 1 + nn[len(nn) // 2, 1] * 1); G = np.stack([np.stack([cx, cy], 1) - nn * o for o in w_], 1); patch(c, c.uv, ok, G, np.tile(1.0 + 1.5 * np.sin(u * np.pi)[:, None] * np.array([1.2, 1, .5, .1, 0]), 1), np.stack([np.stack([3000 + o + 0 * u, u * 150], 1) for o in w_], 1), 'jeans', rt, 1.4)
# ---- belt: pulled tight round shirt and jeans, held by the hips alone
from scipy.spatial import ConvexHull
K = 180; an = np.linspace(-np.pi, np.pi, K, endpoint=False); cen = np.array([0, float(cut['HIP'][2])]); WIDE = 42.; y1 = BELT + 1; y0 = y1 - WIDE; sh = Cloth('shirt'); allp = np.r_[r[(r[:, 1] > y0 - 4) & (r[:, 1] < y1 + 4)], sh.rest[(np.abs(sh.rest[:, 1] - (y0 + y1) / 2) < 22) & (np.abs(sh.rest[:, 0]) < 215) & (cut['sleeve'] == 0) & (sh.rest[:, 1] > BELT - 16)]]; ring = {}
for y in (y0, y1):
    q = allp[np.abs(allp[:, 1] - y) < 16][:, [0, 2]]; H_ = q[ConvexHull(q).vertices]; H_ = np.r_[H_, H_[:1]]; rad = np.zeros(K)
    for k, a in enumerate(an):
        d = np.array([np.sin(a), np.cos(a)])
        for p, p2 in zip(H_[:-1] - cen, H_[1:] - cen):
            e = p2 - p; D_ = d[0] * -e[1] + d[1] * e[0]
            if abs(D_) < 1e-9: continue
            t = (p[0] * -e[1] + p[1] * e[0]) / D_; u_ = (d[0] * p[1] - d[1] * p[0]) / D_
            if t > 0 and -1e-6 <= u_ <= 1 + 1e-6: rad[k] = max(rad[k], t)
    ring[y] = gaussian_filter1d(rad, 2., mode='wrap')
def around_(a, f, h):
    """a place on the belt: way round, share of its height from below, height over what it holds"""
    k = (np.asarray(a) + np.pi) / (2 * np.pi) * K; R_ = lambda y: np.interp(k % K, np.arange(K + 1), np.r_[ring[y], ring[y][:1]]); q = R_(y0) * (1 - f) + R_(y1) * f + h; return np.stack([np.sin(a) * q, y0 + WIDE * np.asarray(f) + 0 * q, cen[1] + np.cos(a) * q], -1)
def root(P, T, kind, uv, n=None, tag=None): W = one('root', len(P)); add(kind, {q: bd.carry(RT[q], P, W) for q in ('sit',)}, T, W, uv, tag, None if n is None else n @ RT['sit'][0][name.index('root')].T)
a = np.r_[an, an[:1] + 2 * np.pi]; prof = [(.0, .6), (.01, 2.6), (.05, 4.3), (.3, 4.7), (.7, 4.7), (.95, 4.3), (.99, 2.6), (1., .6)]; P = np.stack([around_(a, np.full(K + 1, f), h) for f, h in prof], 1); radial = unit(P - [0, 0, 0] - np.stack([0 * P[..., 0], P[..., 1], 0 * P[..., 2] + cen[1]], -1)); arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 3], axis=0), axis=1))]; root(P.reshape(-1, 3), grid(K + 1, len(prof)), 'belt', np.stack([np.repeat(arc[:, None], len(prof), 1), np.tile([f * WIDE for f, _ in prof], (K + 1, 1))], -1).reshape(-1, 2), radial.reshape(-1, 3))
# the end of the strap, past the buckle, towards his left side
a = np.linspace(np.pi + .02, np.pi + .62, 24) ; f5 = np.array([0, .03, .5, .97, 1]); tip = np.clip((a[-1] - a) / .10, 0, 1)[:, None]; F_ = .5 + (f5 - .5) * np.sqrt(1 - (1 - tip) ** 2 * .98); P = np.stack([around_(a, F_[:, k], np.array([4.9, 7.6, 8.2, 7.6, 4.9])[k]) for k in range(5)], 1); root(P.reshape(-1, 3), grid(24, 5), 'belt', np.stack([np.repeat(2000 + np.linspace(0, 100, 24)[:, None], 5, 1), F_ * WIDE], -1).reshape(-1, 2), (P - np.stack([0 * P[..., 0], P[..., 1], 0 * P[..., 2] + cen[1]], -1)).reshape(-1, 3))
def tube(C, rad, kind, code, closed=True, flat=1., n=10):
    """a round bar along the line C"""
    t = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if closed else unit(np.gradient(C, axis=0)); o = unit(C.mean(0) * [1, 0, 1] - [0, 0, cen[1]]); e = unit(np.cross(t, o)); g = np.cross(e, t); w = np.linspace(0, 2 * np.pi, n + 1); P = C[:, None] + (e[:, None] * np.cos(w)[None, :, None] + g[:, None] * np.sin(w)[None, :, None] * flat) * rad; N = P - C[:, None]
    if closed: P, N = np.concatenate([P, P[:1]]), np.concatenate([N, N[:1]])
    root(P.reshape(-1, 3), grid(P.shape[0], n + 1), kind, np.full((P.shape[0] * (n + 1), 2), code), N.reshape(-1, 3))
w = np.linspace(0, 2 * np.pi, 48, endpoint=False); sq = (np.abs(np.cos(w)) ** 3.2 + np.abs(np.sin(w)) ** 3.2) ** (-1 / 3.2); bw = .255; C = around_(-np.pi + np.cos(w) * sq * bw, .5 + np.sin(w) * sq * .70, 8.5); tube(C, 2.9, 'buckle', 20., flat=.75); a = np.linspace(-bw * .92, bw * 1.02, 14); C = around_(-np.pi + a, np.full(14, .5), 8.6 + 2.4 * np.sin(np.linspace(0, np.pi, 14))); tube(C, 2.1, 'buckle', 20., False)
# loops sewn to the jeans over the belt
for a0 in (np.pi - .62, np.pi + .78 - 2 * np.pi + .0, np.pi / 2 + .18, -np.pi / 2 - .18, np.pi / 4 - .05, -np.pi / 4 + .05, 0.):
    f = np.array([-.20, -.19, -.16, -.06, 0., .3, .7, 1.0, 1.05, 1.06, 1.05]); h = np.array([-1., 1.2, 1.8, 2.8, 5.0, 5.9, 5.9, 5.2, 3.4, 1.3, -1.]); x = np.array([-7.2, -7, -5.5, 0, 5.5, 7, 7.2]); dh = np.array([-1.6, -.5, 0, .25, 0, -.5, -1.6]); R0_ = np.interp((a0 + np.pi) / (2 * np.pi) * K, np.arange(K), ring[y0]); P = np.stack([around_(np.full(len(f), a0 + x_ / R0_), f, h + d_) for x_, d_ in zip(x, dh)], 1); root(P.reshape(-1, 3), grid(len(f), 7), 'jeans', np.stack([np.tile(3500 + x, (len(f), 1)), np.repeat(f[:, None] * WIDE + 100, 7, 1)], -1).reshape(-1, 2), np.repeat(unit(np.array([np.sin(a0), 0, np.cos(a0)]))[None], len(f) * 7, 0), (1., 0))
out = {}
for k, l in parts.items():
    o = np.cumsum([0] + [len(x[2]) for x in l]); qs = POSES.get(k, POSES['shirt'] if k in ('collar', 'studs') else ('sit',)); qs = [q for q in qs if q == 'sit' or any(q in x[0] for x in l)]; out[k + '_t'] = np.concatenate([x[1] + i for x, i in zip(l, o)]); out[k + '_w'] = np.concatenate([x[2] for x in l]); out[k + '_uv'] = np.concatenate([x[3] for x in l]); out[k + '_tag'] = np.concatenate([x[4] for x in l])
    for q in qs: g = lambda x, j: x[j][q] if q in x[j] else (bd.carry(RT[q], *[(np.einsum('vji,vj->vi', np.einsum('vb,bij->vij', x[2], RT['sit'][0]), x[j]['sit'] - x[2] @ RT['sit'][1]) if j == 0 else 0), x[2]]) if j == 0 else np.einsum('vij,vj->vi', np.einsum('vb,bij->vij', x[2], RT[q][0] @ RT['sit'][0].transpose(0, 2, 1)), x[j]['sit'])); out[k + '_v_' + q] = np.concatenate([g(x, 0) for x in l]); out[k + '_n_' + q] = np.concatenate([g(x, 5) for x in l])
    print(k, len(out[k + '_w']), len(out[k + '_t']), qs)
np.savez_compressed(WORK + 'clothes.npz', BELT=BELT, **out)
