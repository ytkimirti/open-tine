"""Those who listen in the jazz club: MakeHuman's CC0 people (base mesh, shapes, clothes and skins) sat down, dressed for 1961 and made light. -> people.npz, and people.png to look at.
MAKEHUMAN=<makehuman/data> MAKEHUMAN_ASSETS=<system assets> python tools/club/people.py <work folder>
Their frame: millimetres, y up from the floor they sit on, the middle of the hips over 0, looking along z, their left at +x."""
import os, sys, json, numpy as np, scipy.sparse as sp, fast_simplification as fs; from PIL import Image; from scipy.spatial import cKDTree; from scipy.interpolate import PchipInterpolator
OUT = sys.argv[1].rstrip('/') + '/'; MH = os.path.expanduser(os.environ['MAKEHUMAN']) + '/'; SYS = os.path.expanduser(os.environ['MAKEHUMAN_ASSETS']) + '/'
CLOTH, LEATHER, METAL, SKIN, HAIR, SILK = 5, 4, 7, 12, 13, 14 # what things are made of, as in src/scene/club.ts
unit = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True)); A = lambda *x: np.array(x, float)
def rot(axis, deg): a = np.radians(deg); x, y, z = unit(A(*axis)); c, s = np.cos(a), np.sin(a); K = A([0, -z, y], [z, 0, -x], [-y, x, 0]); return np.eye(3) + s * K + (1 - c) * K @ K
def between(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); c = a @ b
    if c < -0.9999: return rot(np.cross(a, [1, 0.1, 0]), 180)
    K = A([0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]); return np.eye(3) + K + K @ K / (1 + c)
def frame_(d, n): d = unit(d); n = unit(n - d * (n @ d)); return np.stack([d, n, np.cross(d, n)], 1)
def soft(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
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
def around(T, n): e = np.unique(np.sort(np.r_[T[:, :2], T[:, 1:], T[:, [0, 2]]], 1), axis=0); W = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return sp.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
def normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return unit(N)
def parts(T, n): import scipy.sparse.csgraph as cg; return cg.connected_components(sp.coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (n, n)), directed=False)[1]
BASE, UV, F, FT = obj(MH + '3dobjs/base.obj', 'body'); BT, BU = fan(F), fan(FT); UVAT = np.zeros(len(BASE), int); UVAT[BT.ravel()] = BU.ravel()
SK = json.load(open(MH + 'rigs/default.mhskel')); WT = json.load(open(MH + 'rigs/default_weights.mhw'))['weights']
BONES = [('root', None), ('spine05', 'root'), ('spine04', 'spine05'), ('spine03', 'spine04'), ('spine02', 'spine03'), ('spine01', 'spine02'), ('neck01', 'spine01'), ('neck02', 'neck01'), ('head', 'neck02')]
for s in 'LR':
    BONES += [(f'clavicle.{s}', 'spine01'), (f'upperarm01.{s}', f'clavicle.{s}'), (f'lowerarm01.{s}', f'upperarm01.{s}'), (f'lowerarm02.{s}', f'lowerarm01.{s}'), (f'wrist.{s}', f'lowerarm02.{s}')] + [(f'finger{i}-{j}.{s}', f'finger{i}-{j - 1}.{s}' if j > 1 else f'wrist.{s}') for i in range(1, 6) for j in range(1, 4)]
    BONES += [(f'upperleg01.{s}', 'root'), (f'lowerleg01.{s}', f'upperleg01.{s}'), (f'foot.{s}', f'lowerleg01.{s}')]
NAME = [b for b, _ in BONES]; PAR = [NAME.index(p) if p else -1 for _, p in BONES]; ID = {b: i for i, b in enumerate(NAME)}
def mine(b):
    s = b[-2:] if b[-2:] in ('.L', '.R') else ''; c = b[:-2] if s else b
    if b in ID: return b
    for k, to in (('pelvis', 'root'), ('spec', 'head'), ('breast', 'spine02'), ('shoulder', 'clavicle' + s), ('upperarm', 'upperarm01' + s), ('metacarpal', 'wrist' + s), ('upperleg', 'upperleg01' + s), ('lowerleg', 'lowerleg01' + s), ('foot', 'foot' + s), ('toe', 'foot' + s), ('neck', 'neck02')):
        if c.startswith(k): return to
    return 'head'
W = np.zeros((len(BASE), len(NAME)))
for b, l in WT.items():
    for i, w in l: W[i, ID[mine(b)]] += w
W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True)
def image(path): return np.asarray(Image.open(path).convert('RGB')).astype(float) / 255
def skin_of(n): p = SYS + 'skins/' + n + '/'; return p + next(f for f in sorted(os.listdir(p)) if f.endswith('.png'))
def look(img, uv): h, w, _ = img.shape; x = np.clip(uv[:, 0] * w, 0, w - 1).astype(int); y = np.clip((1 - uv[:, 1]) * h, 0, h - 1).astype(int); return img[y, x]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); hexa = lambda h: lin(A((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255)
def shape(d):
    """the body standing with its arms out, and where its joints are"""
    V = BASE.copy()
    def add(name, k):
        if not k: return
        for l in open(MH + 'targets/' + name + '.target'):
            if l[0] in '#\n': continue
            i, x, y, z = l.split(); V[int(i)] += k * A(float(x), float(y), float(z))
    sex, old, race = d['sex'], d['old'], d['race']
    for a, w in (('young', 1 - old), ('old', old)):
        add(f'macrodetails/{race}-{sex}-{a}', w); t = d.get('fat', 0); add(f'macrodetails/universal-{sex}-{a}-averagemuscle-averageweight', w * (1 - abs(t))); add(f'macrodetails/universal-{sex}-{a}-averagemuscle-{"max" if t > 0 else "min"}weight', w * abs(t))
    for k, v in d.get('more', {}).items(): add(k, v)
    for s in ('left', 'right'): add(f'expression/units/caucasian/eye-{s}-closure', d.get('lids', .45))
    body = np.unique(BT); V[:, 1] -= V[body, 1].min(); V *= d['tall'] / V[body, 1].max(); return V
def joint(a, b, l1, l2, pole): d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = unit(d); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = unit(pole - d * (pole @ d)); return a + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def pose(V, d):
    J = lambda n: V[SK['joints'][n]].mean(0); A0 = np.array([J(SK['bones'][b]['head']) for b in NAME]); at = lambda b: A0[ID[b]]; R = [None] * len(NAME); P = np.zeros((len(NAME), 3)); mid = (at('upperleg01.L') + at('upperleg01.R')) / 2; el, kn = {}, {}
    lean = dict(zip(NAME[:9], d['lean'])); turn = dict(zip(NAME[:9], d.get('turn', [0] * 9))); tilt = dict(zip(NAME[:9], d.get('tilt', [0] * 9)))
    for i, (b, p) in enumerate(BONES):
        if p is None: R[i] = rot([0, 1, 0], turn[b]) @ rot([0, 0, 1], tilt[b]) @ rot([1, 0, 0], lean[b]); P[i] = A(*d['hip']) + R[i] @ (A0[i] - mid); continue
        q = PAR[i]; P[i] = P[q] + R[q] @ (A0[i] - A0[q]); s = b[-1]; m = 1 if s == 'L' else -1
        if b in lean: R[i] = rot([0, 1, 0], turn[b]) @ rot([0, 0, 1], tilt[b]) @ rot([1, 0, 0], lean[b]); continue
        if b.startswith('clavicle'): R[i] = rot([0, 0, 1], m * d.get('shrug', {}).get(s, -4)) @ R[q]
        elif b.startswith('upperarm'):
            w, pole = A(*d['wrist'][s][0]), A(*d['wrist'][s][1]); l1 = np.linalg.norm(at('lowerarm01.' + s) - A0[i]); l2 = np.linalg.norm(at('wrist.' + s) - at('lowerarm01.' + s)); e = joint(P[i], w, l1, l2, pole); el[s] = (e, w); a = R[q] @ (at('lowerarm01.' + s) - A0[i]); R[i] = between(a, e - P[i]) @ R[q]
        elif b.startswith('lowerarm01'): a = R[q] @ (at('wrist.' + s) - A0[i]); R[i] = between(a, el[s][1] - el[s][0]) @ R[q]
        elif b.startswith(('lowerarm02', 'wrist')):
            tip = at('finger3-1.' + s) - at('wrist.' + s); n0 = np.cross(at('finger2-1.' + s) - at('wrist.' + s), at('finger5-1.' + s) - at('wrist.' + s)) * (1 if s == 'L' else -1); n0 = n0 if n0[1] < 0 else -n0; dir_, palm = d['wrist'][s][2], d['wrist'][s][3]; H = frame_(A(*dir_), A(*palm)) @ frame_(tip, n0).T
            if b.startswith('wrist'): R[i] = H
            else: # half of the twist is in the forearm
                ax = unit(el[s][1] - el[s][0]); D = H @ R[q].T; x = unit(np.cross(ax, [0, 1, .1])); y = D @ x; y = unit(y - ax * (y @ ax)); R[i] = rot(ax, .5 * np.degrees(np.arctan2(np.cross(x, y) @ ax, x @ y))) @ R[q]
        elif b.startswith('finger'):
            f, j = int(b[6]), int(b[8]); h = ID['wrist.' + s]; w = at('wrist.' + s); n0 = np.cross(at('finger2-1.' + s) - w, at('finger5-1.' + s) - w); n0 = n0 if n0[1] < 0 else -n0; nx = at(f'finger{f}-{min(3, j + 1)}.{s}') if j < 3 else 2 * A0[i] - at(f'finger{f}-2.{s}'); ax = np.cross(nx - A0[i], n0); c = d.get('curl', {}).get(s, 22) * (.45 if f == 1 else 1 + .12 * (f - 3)); c = c[f - 1] if isinstance(c, np.ndarray) else c; R[i] = R[q] @ rot(ax, c)
        elif b.startswith('upperleg'): a = A(*d['ankle'][s][0]); l1 = np.linalg.norm(at('lowerleg01.' + s) - A0[i]); l2 = np.linalg.norm(at('foot.' + s) - at('lowerleg01.' + s)); e = joint(P[i], a, l1, l2, A(*d['ankle'][s][1])); kn[s] = e; R[i] = between(at('lowerleg01.' + s) - A0[i], e - P[i])
        elif b.startswith('lowerleg'): R[i] = between(at('foot.' + s) - A0[i], A(*d['ankle'][s][0]) - kn[s])
        elif b.startswith('foot'): R[i] = rot([0, 1, 0], d['ankle'][s][2]) @ rot([1, 0, 0], d['ankle'][s][3] if len(d['ankle'][s]) > 3 else 0)
    return np.array(R), P, A0
def worn(name, V, d):
    """a piece of clothing laid over the body, with the body's weights; and what of the body it hides"""
    path = SYS + name; P, S, hide, on = [], {}, [], ''
    for l in open(path + '.mhclo'):
        p = l.split()
        if not p or p[0] == '#': continue
        if p[0].endswith('_scale'): S[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] in ('verts', 'delete_verts'): on = p[0]
        elif on == 'verts' and p[0].lstrip('-').isdigit(): P.append([float(x) for x in p] if len(p) > 1 else [int(p[0])] * 3 + [1, 0, 0, 0, 0, 0])
        elif on == 'delete_verts':
            t = l.replace('-', ' - ').split(); k = 0
            while k < len(t):
                if k + 2 < len(t) and t[k + 1] == '-': hide += range(int(t[k]), int(t[k + 2]) + 1); k += 3
                else: hide.append(int(t[k])); k += 1
    P = np.array(P); I = P[:, :3].astype(int); k = np.array([abs(V[S[a][0], i] - V[S[a][1], i]) / S[a][2] for i, a in enumerate('xyz')]); X = (V[I] * P[:, 3:6, None]).sum(1) + P[:, 6:9] * k; w = (W[I] * P[:, 3:6, None]).sum(1); w = np.maximum(w, 0); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    f = next(x for x in os.listdir(os.path.dirname(path)) if x.endswith('.obj')); _, vt, f, ft = obj(os.path.dirname(path) + '/' + f); T, TU = fan(f), fan(ft); u = np.zeros((len(X), 2)); u[T.ravel()] = vt[TU.ravel()]; return X, T, u, w, hide
def finer(V, T, more, keep=None):
    """every triangle in four, rounded"""
    n = len(V); H = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1).reshape(-1, 2), 1); K, inv, cnt = np.unique(H, axis=0, return_inverse=True, return_counts=True); I = inv.reshape(-1, 3) + n; op = np.stack([T[:, 2], T[:, 0], T[:, 1]], 1).ravel(); m = len(K); O = sp.coo_matrix((np.ones(len(op)), (inv.ravel(), op)), (m, n)).tocsr(); e = cnt == 2; i = np.arange(m)
    S2 = sp.coo_matrix((np.r_[np.where(e, .375, .5), np.where(e, .375, .5)], (np.r_[i, i], K.T.ravel())), (m, n)).tocsr() + sp.diags(np.where(e, .125, 0)) @ O; edge = np.zeros(n, bool); edge[K[~e].ravel()] = True; b = np.where(edge, 0, .375); S = sp.vstack([sp.diags(1 - b) + sp.diags(b) @ around(T, n), S2]).tocsr()
    return S @ V, np.r_[np.c_[T[:, 0], I[:, 0], I[:, 2]], np.c_[I[:, 0], T[:, 1], I[:, 1]], np.c_[I[:, 2], I[:, 1], T[:, 2]], I], [S @ x for x in more]
def sphere(n):
    t = (1 + 5 ** .5) / 2; V = unit(A([-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1])); T = np.array([[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
    for _ in range(n): e = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1).reshape(-1, 2), 1); K, inv = np.unique(e, axis=0, return_inverse=True); I = inv.reshape(-1, 3) + len(V); V = np.r_[V, unit(V[K[:, 0]] + V[K[:, 1]])]; T = np.r_[np.c_[T[:, 0], I[:, 0], I[:, 2]], np.c_[I[:, 0], T[:, 1], I[:, 1]], np.c_[I[:, 2], I[:, 1], T[:, 2]], I]
    return V, T
BALL = sphere(5)
def noise(p, seed):
    """smooth, about -1 to 1"""
    r = np.random.RandomState(seed); o = np.zeros(len(p))
    for _ in range(7): k = unit(r.normal(size=3)); o += np.sin(p @ k * (1.2 + r.rand() * 1.4) + r.rand() * 9) / 2.6
    return o
def hair(V, d):
    """hair as one soft thing over the head, combed: how far it stands off, by where on the head. Standing pose, moves with the head"""
    import trimesh; h = d['hair']; body = np.unique(BT); L, Rr = V[SK['joints']['head____head']].mean(0), None; ears = V[body]; top = V[body, 1].max(); face = V[SK['joints']['head____tail']].mean(0); c = A(0, top - 118, L[2] + 6); D, T = BALL; mesh = trimesh.Trimesh(V, BT[np.isin(BT, np.where(V[:, 1] > top - 330)[0]).all(1)], process=False)
    hit, ray, _ = mesh.ray.intersects_location(np.tile(c, (len(D), 1)), D, multiple_hits=True); r = np.zeros(len(D)); np.maximum.at(r, ray, np.linalg.norm(hit - c, axis=1)); r[r == 0] = 100; r = np.minimum(r, 175); G = around(T, len(D)); r2 = r.copy()
    for _ in range(14): r2 = .5 * r2 + .5 * (G @ r2)
    az = np.degrees(np.arctan2(np.abs(D[:, 0]), D[:, 2])); up = np.degrees(np.arcsin(D[:, 1])); line = PchipInterpolator([0, 22, 38, 52, 68, 80, 92, 104, 120, 180], h['line'])(az) + 2.2 * noise(D * 9, 8); s = up - line; body_ = soft(0, h.get('fade', 14), s); q = D * 1
    crown = soft(10, 80, up); back = soft(80, 150, az) * (1 - crown * .5); front = soft(60, 0, az) * soft(20, 60, up); thick = h['thick'] + h.get('crown', 0) * crown + h.get('back', 0) * back + h.get('front', 0) * front; part = h.get('part'); wave = noise(np.c_[D[:, 0] * h.get('grain', 9), D[:, 1] * 3, D[:, 2] * 3], 3)
    if part is not None: thick = thick * (1 - .7 * np.exp(-((D[:, 0] - part) / .05) ** 2) * soft(20, 50, up) * soft(120, 60, az))
    R = r2 * (1 - soft(6, -4, s) * .1) + (thick + wave * h.get('rough', 2)) * body_ - 5 * (1 - soft(0, 5, s))
    if 'bell' in h: # it hangs down round the head
        a, b, cc, low = h['bell']; e = 1 / np.sqrt((D[:, 0] / a) ** 2 + (D[:, 1] / b) ** 2 + (D[:, 2] / cc) ** 2); y = e * D[:, 1]; R = R + np.maximum(0, e * (1 + .012 * wave) - R) * soft(0, 16, s)
    keep = (s[T] > -3).all(1); X = c + D * R[:, None]; T = T[keep]
    if 'bun' in h: b = h['bun']; B, BT_ = sphere(4); B = B * (1 + .05 * np.sin(np.degrees(np.arctan2(B[:, 0], B[:, 1]))[:, None] / 14)) * A(*b[3:6]) + c + A(*b[:3]); T = np.r_[T, BT_ + len(X)]; X = np.r_[X, B]
    used = np.unique(T); re = -np.ones(len(X), int); re[used] = np.arange(len(used)); return X[used], re[T], used
def person(d):
    V = shape(d); R, P, A0 = pose(V, d); P1 = P - np.einsum('bij,bj->bi', R, A0); lbs = lambda X, w: np.einsum('vb,vbi->vi', w, np.einsum('bij,vj->vbi', R, X) + P1); out = []; hidden = np.zeros(len(V), bool)
    def add(X, T, col, kind, much, N=None):
        """lighter, with its normals and colours from before"""
        T = T[(np.linalg.norm(np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]), axis=1) > 1e-6)]; used = np.unique(T); re = -np.ones(len(X), int); re[used] = np.arange(len(used)); X, T, col = X[used], re[T], col[used]; N = normals(X, T); kind = np.broadcast_to(np.asarray(kind), (len(re),))[used]; x, t = fs.simplify(X.astype('f4'), T.astype('i4'), target_count=max(12, int(much)), agg=7) if much < len(T) else (X, T); _, k = cKDTree(X).query(x, 3); w = 1 / (np.linalg.norm(X[k] - x[:, None], axis=2) + .3); w /= w.sum(1, keepdims=True); n = unit((N[k] * w[:, :, None]).sum(1)); out.append((x, n, (col[k] * w[:, :, None]).sum(1), kind[k[:, 0]], t))
    fine = d.get('fine', 1) * float(os.environ.get('FINE', .5))
    for piece in d['wear']:
        X, T, u, w, hide = worn(piece[0], V, d); hidden[[h for h in hide if h < len(V)]] = True; img = image(SYS + piece[1]); c = lin(look(img, u)); lum = c @ A(.3, .6, .1); lab = parts(T, len(X)); ways = piece[2]; col = np.zeros((len(X), 3)); kind = np.zeros(len(X), int)
        if piece[0].startswith('clothes/shoes'): # shoes are stiff, and the sock is drawn in
            for s in 'LR': m = (X[:, 0] > 0) == (s == 'L'); up = soft(20, 95, X[:, 1] - A0[ID['foot.' + s], 1] + 40); w[m] = 0; w[m, ID['foot.' + s]] = 1 - up[m]; w[m, ID['lowerleg01.' + s]] = up[m]
        Y = lbs(X, w); G = around(T, len(X)); bend = 1 - (w ** 2).sum(1); q = (soft(.2, .6, bend) * .6)[:, None]
        for _ in range(4): Y = Y * (1 - q) + (G @ Y) * q
        for g in np.unique(lab):
            m = lab == g; base, k = ways(dict(y=X[m, 1].mean() / d['tall'], lum=lum[m].mean(), n=m.sum(), lo=X[m, 1].min() / d['tall'], hi=X[m, 1].max() / d['tall'], x=abs(X[m, 0]).max(), z=X[m, 2].mean()), lum[m], X[m] / d['tall']); col[m] = base; kind[m] = k
        add(Y, T, col, kind, piece[3] * fine)
    # skin, with what is painted on it; of the body only what no cloth covers
    c = lin(look(image(skin_of(d['skin'])), UV[UVAT])) * .72 * A(*d.get('tone', (1, 1, 1))); Vn = V[:, 1] / d['tall']; hid = hidden.copy()
    if d.get('pumps'): f = Vn < .045; c[f] = hexa(d['pumps']); hid &= ~(Vn < .30)
    if d.get('stockings'): f = (Vn < .30) & (Vn >= .045); c[f] = c[f] * .45 + hexa(0x2a1c18) * .3; hid &= ~(Vn < .30)
    if d.get('beard'): pass
    keep = ~hid[BT].all(1); T = BT[keep]; free = np.maximum(np.maximum(soft(.852, .868, Vn), np.any([W[:, i] * NAME[i].startswith(('wrist', 'finger')) for i in range(len(NAME))], 0) * 1.), soft(.30, .27, Vn)); Y = lbs(V - normals(V, BT) * (9 * (1 - free))[:, None], W); head = W[:, ID['head']] > .5; kind = np.where((Vn < .045) & bool(d.get('pumps')), LEATHER, SKIN); hd = head[T].any(1); Yh, Th, (ch,) = finer(Y, T[hd], [c]); add(Yh, Th, ch, SKIN, 2600 * fine)
    hands = Vn < 0; hands = np.zeros(len(V), bool)
    for i, b in enumerate(NAME): hands |= (W[:, i] > .5) & b.startswith(('wrist', 'finger'))
    hh = hands[T].any(1) & ~hd; add(Y, T[hh], c, SKIN, 1500 * fine); r_ = ~hh & ~hd
    if r_.any(): add(Y, T[r_], c, kind, min(1600 * fine, r_.sum()))
    X, T, u, w, _ = worn('eyes/low-poly/low-poly', V, d); add(lbs(X, w), T, lin(look(image(SYS + 'eyes/materials/brown_eye.png'), u)) * .7, SILK, 1e9)
    X, T, _ = hair(V, d); hb = lambda X: (R[ID['head']] @ X.T).T + P1[ID['head']]; tint = hexa(d['hair']['hue']); n = noise(X / 9, 5); add(hb(X), T, tint * (1 + .25 * n[:, None]), HAIR, 2000 * fine)
    if d.get('glasses'): # round the eyes, two rims, a bridge and the sides
        e = [V[SK['joints'][f'eye.{s}____head']].mean(0) if f'eye.{s}____head' in SK['joints'] else None for s in 'LR']; X, T = [], []
        def tube(pts, r, shut):
            pts = np.array(pts); n = len(pts); k = 6; b = len(X) and sum(map(len, X)); t = unit(np.roll(pts, -1, 0) - np.roll(pts, 1, 0)); t = t if shut else unit(np.gradient(pts, axis=0)); a = unit(np.cross(t, [0, .1, 1])); o = np.cross(t, a); X.append(np.concatenate([[p + r * (np.cos(f) * a_ + np.sin(f) * o_) for f in np.arange(k) / k * 6.2832] for p, a_, o_ in zip(pts, a, o)]))
            for i in range(n if shut else n - 1):
                for j in range(k): q, w_, x, y = b + i * k + j, b + i * k + (j + 1) % k, b + (i + 1) % n * k + j, b + (i + 1) % n * k + (j + 1) % k; T.extend([[q, x, w_], [w_, x, y]])
        for p, m in zip(e, (1, -1)):
            z = p[2] + 23; tube([p * [1, 1, 0] + [m * 2 + 23 * np.cos(a) * (abs(np.cos(a)) + 1e-9) ** -.25, -2 + 17 * np.sin(a) * (abs(np.sin(a)) + 1e-9) ** -.25, z - 4 * abs(np.cos(a)) * (np.cos(a) * m > 0)] for a in np.arange(22) / 22 * 6.2832], 2.6, True); tube([[p[0] + m * 25, p[1] + 5, z - 5], [m * 74, p[1] + 5, p[2] - 5], [m * 79, p[1] + 1, p[2] - 72]], 2.2, False)
        tube([[e[0][0] - 22, e[0][1] + 3, e[0][2] + 24], [0, e[0][1] + 6, e[0][2] + 27], [e[1][0] + 22, e[1][1] + 3, e[1][2] + 24]], 2.2, False); X = np.concatenate(X); T = np.array(T); add(hb(X), T, np.tile(hexa(0x140c08), (len(X), 1)), LEATHER, 1e9)
    v, n, c, k, t, o = [], [], [], [], [], 0
    for x, nn, cc, kk, tt in out: v.append(x); n.append(nn); c.append(cc); k.append(kk); t.append(tt + o); o += len(x)
    v = np.concatenate(v); top = d.get('seat', 455); low = (v[:, 1] < top) & (v[:, 1] > top - 160) & (v[:, 2] < 270) & (d['hip'][1] < 940); v[low, 1] = top + (v[low, 1] - top) * .03 # what he sits on presses him flat
    if d['hip'][1] < 700 and max(d['wrist'][s][0][1] for s in 'LR') > 800 and d['wrist']['L'][0][2] > 330: low = (v[:, 1] > 690) & (v[:, 1] < 752) & (v[:, 2] > 250); v[low, 1] = 752 + (v[low, 1] - 752) * .04 # and so does the table with his sleeves
    tips = {s: (P[ID[f'finger2-3.{s}']] + P[ID[f'finger3-3.{s}']]) / 2 + R[ID[f'finger3-3.{s}']] @ A(0, 0, 0) for s in 'LR'}; return dict(v=v, n=np.concatenate(n), c=np.clip(np.concatenate(c), 0, 1), k=np.concatenate(k), t=np.concatenate(t), tips=np.stack([tips['L'], tips['R']]), face=P[ID['head']])
# What they wear. Each says for a piece of the cloth what colour it is and what it is made of.
def suit(hue, tie, shirt=0xd9d2c4):
    def f(p, lum, x): c = np.where(lum[:, None] > .42, hexa(shirt), hexa(hue) * np.clip(lum / .035, .55, 1.5)[:, None]); return (np.tile(hexa(tie), (len(lum), 1)), SILK) if p['n'] < 900 and p['z'] > 60 and p['y'] > .6 and lum.mean() < .4 and p['x'] < 70 else (c, CLOTH)
    return f
def two(top, low, at=.56, sheen=CLOTH): return lambda p, lum, x: (hexa(top if p['y'] > at else low) * np.clip(lum / max(1e-3, np.median(lum)), .8, 1.25)[:, None], sheen if p['y'] > at else CLOTH)
plain = lambda hue, k: lambda p, lum, x: (np.tile(hexa(hue), (len(lum), 1)), k)
shoes = ('clothes/shoes03/shoes03', 'clothes/shoes03/shoes03_diffuse.png', lambda p, lum, x: (np.where(((x[:, 1] > .062))[:, None], hexa(0x0c0b0d), hexa(0x120c0a)), np.where(x[:, 1] > .062, CLOTH, LEATHER)), 1100)
SUIT = ('clothes/male_elegantsuit01/male_elegantsuit01', 'clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png'); KNIT = ('clothes/male_casualsuit02/male_casualsuit02', 'clothes/male_casualsuit02/male_casualsuit02_diffuse.png'); LADY = ('clothes/female_elegantsuit01/female_elegantsuit01', 'clothes/female_elegantsuit01/female_elegantsuit01_diffuse.png'); SHIRT = ('clothes/male_casualsuit03/male_casualsuit03', 'clothes/male_casualsuit03/male_casualsuit03_diffuse.png')
MAN = [47, 48, 50, 38, 12, -10, 6, 4, -26, -36]; HIGH_ = [52, 56, 58, 44, 14, -10, 6, 4, -26, -36]; LADY_ = [44, 44, 40, 28, 4, -14, -28, -34, -38, -40]
SHORT = dict(line=MAN, thick=11, crown=7, front=6, back=0, hue=0x120c08, part=.42, rough=1.6); SIT = [-14, -10, -4, 2, 6, 8]
seat = 545; feet = lambda z=430, w=95, o=8, dz=0: {'L': ((w, 92, z), (.10, 1, .4), o), 'R': ((-w, 92, z + dz), (-.10, 1, .4), -o)}
# On a table in front of him, 610 from his hips, 745 high, 330 round, his arms may lie; everything else stays on his own side of it.
PEOPLE = {
 # a man in a dark suit, forearms on the table, hands together
 'suit': dict(sex='male', old=.35, race='caucasian', tall=1795, fat=.1, lids=.35, skin='middleage_caucasian_male', wear=[(*SUIT, suit(0x23232b, 0x3a0d12), 5200), shoes], hair=SHORT, glasses=True,
   hip=(0, seat, 0), lean=[-6, 2, 8, 14, 18, 20, 14, 8, 2], ankle=feet(225, 110, 12), wrist={'L': ((62, 826, 392), (.75, -.5, -.2), (-.72, -.12, .66), (-.25, -.95, -.2)), 'R': ((-70, 824, 372), (-.75, -.5, -.2), (.74, -.1, .62), (.2, -.95, -.2))}, curl={'L': 24, 'R': 30}),
 # one who leans back with his arms folded
 'folded': dict(sex='male', old=.7, race='caucasian', tall=1760, fat=.45, lids=.75, skin='old_caucasian_male', wear=[(*SUIT, suit(0x3a2f26, 0x101a2a), 5200), shoes], hair=dict(SHORT, line=HIGH_, hue=0x5a5048, crown=2, front=1, thick=9),
   hip=(0, seat - 4, 40), lean=[-24, -20, -16, -12, -9, -6, 2, 5, 8], ankle=feet(395, 130, 14), wrist={'L': ((-88, 838, 232), (.8, -.6, .2), (-.86, .28, -.1), (-.1, -.2, -1)), 'R': ((92, 805, 252), (-.8, -.6, .2), (.9, .2, -.14), (.1, -.3, -1))}, curl={'L': 14, 'R': 34}),
 # his cheek on his fist, the other arm along the table: a young one in a dark sweater
 'fist': dict(sex='male', old=0, race='caucasian', tall=1810, fat=-.35, lids=.6, skin='young_caucasian_male', wear=[(*KNIT, two(0x15161a, 0x1d1a1a), 4200), shoes], hair=dict(SHORT, hue=0x24160c, crown=12, front=14, thick=13, rough=3, part=None),
   hip=(0, seat, 0), lean=[-4, 8, 16, 22, 26, 28, 20, 12, 6], tilt=[0, 0, 1, 2, 3, 4, 8, 12, 15], ankle=feet(200, 120, 10, 40), wrist={'R': ((-96, 988, 338), (-.5, -1, .3), (.28, .8, -.35), (.55, -.2, -.8)), 'L': ((-20, 823, 402), (.8, -.45, -.2), (-.95, -.06, .3), (-.1, -1, -.1))}, curl={'R': 62, 'L': 20}),
 # one with a cigarette, elbow on the table
 'smoker': dict(sex='male', old=.25, race='african', tall=1830, fat=0, lids=.45, skin='middleage_african_male', wear=[(*SUIT, suit(0x1a2030, 0x0c0c0e), 5200), shoes], hair=dict(SHORT, line=HIGH_, hue=0x0a0808, thick=8, crown=3, front=2, part=None, rough=1),
   hip=(0, seat, 0), lean=[-6, 0, 5, 10, 14, 16, 8, 3, -1], turn=[0, 0, 0, 2, 4, 5, 6, 8, 9], ankle=feet(240, 120, 14, -40), wrist={'L': ((168, 985, 352), (.35, -1, .2), (-.32, .86, .22), (-.75, -.35, .2)), 'R': ((-30, 823, 384), (-.8, -.45, -.2), (.95, -.06, .24), (.1, -1, -.1))}, curl={'L': 26, 'R': 26}),
 # she sits up, hands in her lap, her hair put up
 'lap': dict(sex='female', old=.2, race='caucasian', tall=1670, fat=-.1, lids=.4, skin='young_caucasian_female', wear=[(*LADY, two(0x5a1420, 0x5a1420, .56, SILK), 3600)], pumps=0x0c0a0a, stockings=True, hair=dict(line=LADY_, thick=20, crown=26, back=20, front=14, hue=0x1a0e08, rough=2, fade=20, bun=(0, 34, -112, 62, 52, 48)),
   hip=(0, seat - 8, 10), lean=[-8, -3, 0, 2, 4, 5, 3, 0, -2], ankle={'L': ((-40, 78, 372), (-.05, 1, .3), -4), 'R': ((-128, 78, 352), (.05, 1, .3), -8)}, wrist={'L': ((58, 668, 236), (.7, -.7, -.3), (-.78, -.22, .5), (-.1, -.96, -.1)), 'R': ((-62, 690, 214), (-.7, -.7, -.3), (.86, -.2, .36), (0, -.96, -.1))}, curl={'L': 16, 'R': 20}),
 # her chin in her hand
 'chin': dict(sex='female', old=.1, race='caucasian', tall=1690, fat=-.2, lids=.5, skin='young_caucasian_female2', wear=[(*LADY, two(0x20242c, 0x3a2a20), 3600)], pumps=0x100c0a, stockings=True, hair=dict(line=[46, 44, 38, 20, -8, -28, -38, -42, -44, -44], thick=16, crown=16, back=12, front=10, hue=0x4a2a14, rough=2.5, fade=16, bell=(103, 122, 118, -60)),
   hip=(0, seat - 8, 0), lean=[-4, 6, 14, 20, 24, 26, 12, 2, -4], tilt=[0, 0, 0, 1, 2, 2, 5, 7, 9], turn=[0, 0, 0, 0, 2, 3, 5, 6, 7], ankle={'L': ((96, 78, 230), (.05, 1, .3), 5), 'R': ((14, 78, 250), (0, 1, .3), 2)}, wrist={'R': ((-66, 930, 338), (-.45, -1, .3), (.3, .75, -.45), (.2, .35, -.8)), 'L': ((-8, 821, 388), (.8, -.5, -.2), (-.94, -.08, .3), (-.1, -1, -.1))}, curl={'R': 48, 'L': 18}),
 # a black dress, bare arms, leaning towards whoever is beside her
 'dress': dict(sex='female', old=.45, race='african', tall=1650, fat=.15, lids=.55, skin='middleage_african_female', wear=[(*LADY, two(0x0e0e12, 0x0e0e12, .56, SILK), 3600)], pumps=0x0a0808, stockings=True, hair=dict(line=LADY_, thick=26, crown=24, back=22, front=18, hue=0x0b0807, rough=2.6, fade=22),
   hip=(0, seat - 8, 10), lean=[-12, -8, -4, 0, 4, 6, 5, 3, 2], tilt=[0, 1, 2, 3, 4, 5, 7, 9, 10], ankle={'L': ((120, 78, 330), (.02, 1, .3), 8), 'R': ((36, 78, 352), (0, 1, .3), 4)}, wrist={'L': ((128, 702, 250), (.8, -.6, -.2), (-.3, -.3, .9), (-.2, -.95, -.2)), 'R': ((-20, 706, 246), (-.7, -.7, -.3), (.85, -.12, .42), (0, -.96, -.1))}, curl={'L': 14, 'R': 22}),
 # on a stool at the bar, turned to the stage, his heels on the ring
 'stool': dict(sex='male', old=.5, race='caucasian', tall=1780, fat=.3, lids=.5, skin='middleage_caucasian_male', wear=[(*SUIT, suit(0x2c2c2e, 0x4a3a18), 4600), shoes], hair=dict(SHORT, hue=0x1c130d), fine=.8, seat=782,
   hip=(0, 870, 0), lean=[-10, -4, 2, 8, 14, 17, 14, 8, 4], ankle={'L': ((150, 440, 250), (.2, .8, .9), 16, 14), 'R': ((-150, 440, 250), (-.2, .8, .9), -16, 14)}, wrist={'L': ((70, 1010, 262), (.8, -.5, -.2), (-.6, -.3, .75), (-.4, -.85, -.2)), 'R': ((-58, 1022, 250), (-.8, -.5, -.2), (.8, -.24, .5), (.1, -.95, -.2))}, curl={'L': 30, 'R': 26}),
 # behind the bar, on his feet, in shirt and apron, both hands on the counter
 'barman': dict(sex='male', old=.3, race='caucasian', tall=1800, fat=.05, lids=.3, skin='middleage_caucasian_male', wear=[(*SHIRT, two(0xd8d0c0, 0x111114, .56), 4200), shoes], hair=dict(SHORT, hue=0x100b08), fine=.8,
   hip=(0, 955, 0), lean=[2, 6, 10, 13, 15, 16, 12, 9, 6], ankle={'L': ((130, 92, -10), (.05, 0, 1), 12), 'R': ((-130, 92, 30), (-.05, 0, 1), -12)}, wrist={'L': ((250, 1130, 300), (.8, -.2, -.6), (.1, -.35, .9), (-.1, -1, -.3)), 'R': ((-250, 1130, 310), (-.8, -.2, -.6), (-.1, -.35, .9), (.1, -1, -.3))}, curl={'L': 12, 'R': 12}),
}
def snap(P, to, W_=420, H_=560):
    """four views of each, shaded plainly"""
    import numba
    @numba.njit(cache=True)
    def fill(X, T, S, z, o):
        for k in range(len(T)):
            a, b, c = X[T[k, 0]], X[T[k, 1]], X[T[k, 2]]; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-9: continue
            for y in range(max(0, int(min(a[1], b[1], c[1]))), min(z.shape[0] - 1, int(max(a[1], b[1], c[1])) + 1) + 1):
                for x in range(max(0, int(min(a[0], b[0], c[0]))), min(z.shape[1] - 1, int(max(a[0], b[0], c[0])) + 1) + 1):
                    u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den; v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den; w = 1 - u - v
                    if u < -1e-3 or v < -1e-3 or w < -1e-3: continue
                    q = u * a[2] + v * b[2] + w * c[2]
                    if q > z[y, x]: z[y, x] = q; o[y, x] = u * S[T[k, 0]] + v * S[T[k, 1]] + w * S[T[k, 2]]
    rows = []
    for n, p in P.items():
        row = []
        for a, zoom, cy in ((25, .36, 700), (115, .36, 700), (205, .36, 700), (20, 1.5, None)):
            M = rot([0, 1, 0], -a) if True else 0; X = p['v'] @ M.T; N = p['n'] @ M.T; mid = p['face'] @ M.T if cy is None else A(0, cy, 60); c = p['c'] ** .8; L = unit(A(-.5, .6, .7)); s = c * (.25 + 1.2 * np.clip(N @ L, 0, 1) + .5 * np.clip(N @ unit(A(.9, .2, -.4)), 0, 1))[:, None]; S = np.stack([(X[:, 0] - mid[0]) * zoom + W_ / 2, H_ / 2 - (X[:, 1] - mid[1] - (60 if cy is None else 0)) * zoom, X[:, 2]], 1); z = np.full((H_, W_), -1e9); o = np.full((H_, W_, 3), .13); fill(S, p['t'], s, z, o); row.append(np.clip(o, 0, 1) ** (1 / 2.2))
        rows.append(np.concatenate(row, 1))
    Image.fromarray((np.concatenate(rows, 0) * 255).astype('u1')).save(to)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); only = sys.argv[2].split(',') if len(sys.argv) > 2 else list(PEOPLE); done = {}
    for n in only: done[n] = p = person(PEOPLE[n]); p['v'][:, 1] = np.maximum(p['v'][:, 1], 0); print(n, len(p['v']), len(p['t']), 'top', p['v'][:, 1].max().round(), 'from', p['v'].min(0).round(), 'to', p['v'].max(0).round(), 'tips', p['tips'].round().tolist(), flush=True)
    snap(done, OUT + 'people.png')
    if len(only) == len(PEOPLE): np.savez_compressed(OUT + 'people.npz', **{f'{n}_{k}': v for n, p in done.items() for k, v in p.items()})
