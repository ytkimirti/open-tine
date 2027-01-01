"""His eyes: the lids are laid on the eyeball, open and closing, with the thickness of their edge and with lashes that go with them. Life size, millimetres, the frame of the page.
Each eye has a frame of its own: a goes outwards to his temple, b up and c forwards in his face. The ball is round where the iris is and runs out flatter to both corners, so that wide lids lie on it everywhere."""
from common import *; from scipy.interpolate import PchipInterpolator as curve_; from scipy.sparse.csgraph import dijkstra; import collections
R, DEEP = 14., 2.7; IN, OUT = -14.3, 18.6; B_IN, B_OUT = -.6, -4.3
ball_ = lambda a: np.sqrt(R * R - a * a)
rho = curve_([-22, -17, IN, -10.8, -7.5, -6, -4, -2, 0, 2, 4, 6, 7.5, 11, 15, OUT, 23], [5.2, 7.3, 8.7, 10.4, *ball_(np.array([-7.5, -6, -4, -2, 0, 2, 4, 6, 7.5])), 9.5, 7.2, 5.1, 3.0])
axis = lambda a: np.where(a < 0, B_IN * (a / IN) ** 2, B_OUT * (a / OUT) ** 2)
# how high the edges of the lids stand at a place between the corners (0 the inner, 1 the outer): open, and half closed, when he looks at the keys
bump = lambda s, p, q: np.clip(s, 0, 1) ** p * np.clip(1 - s, 0, 1) ** q / ((p / (p + q)) ** p * (q / (p + q)) ** q)
base = lambda s: B_IN + (B_OUT - B_IN) * s
UPPER = [lambda s: base(s) + 5.5 * bump(s, .50, .80), lambda s: base(s) + 1.5 * bump(s, .55, .75)]; LOWER = [lambda s: base(s) - 2.9 * bump(s, .75, .60), lambda s: base(s) - 3.2 * bump(s, .75, .60)]
def on(a, b, off):
    """a point over the ball, `off` millimetres out of it"""
    r = rho(a) + off; y = np.clip((b - axis(a)) / r, -.98, .98); return np.stack([a, axis(a) + r * y, DEEP + r * np.sqrt(1 - y * y)], -1)
def loops(T):
    """the open edges of the mesh, each in order"""
    E = np.sort(np.r_[T[:, :2], T[:, 1:], T[:, [0, 2]]], 1); u, c = np.unique(E, axis=0, return_counts=True); adj = collections.defaultdict(list); seen = set(); o = []
    for a, d in u[c == 1]: adj[a].append(d); adj[d].append(a)
    for s in list(adj):
        if s in seen: continue
        l = [s]; seen.add(s)
        while (n := [q for q in adj[l[-1]] if q not in seen]): l.append(n[0]); seen.add(n[0])
        o.append(np.array(l))
    return o
def fit(V, T, L, eyes, fwd, upw, eyed, eyet, look, dark, wet, hair):
    """V, T: his head, L: how its points move when the lids close. -> both changed, what is added to the skin (points, triangles, normals, place on the picture, movement), and the eyeballs (points, triangles, normals)"""
    V, L = V.copy(), L.copy(); rims = loops(T); W = around(T, len(V)); add, balls = [], []; rng = np.random.default_rng(5)
    G = W.tocoo(); far = np.linalg.norm(V[G.row] - V[G.col], axis=1); G = sp.coo_matrix((far, (G.row, G.col)), W.shape).tocsr()
    for e in eyes:
        s = np.sign(e[0]); A = np.stack([[s, 0, 0], upw, fwd]); to = lambda X: (X - e) @ A.T; back = lambda q: q @ A + e; rim = min(rims, key=lambda l: np.linalg.norm(V[l].mean(0) - e - fwd * 14)); q = to(V[rim]); flip = np.linalg.det(A) < 0
        i, j = np.argmin(q[:, 0]), np.argmax(q[:, 0]); rim = np.roll(rim, -i); q = np.roll(q, -i, 0); j = (j - i) % len(rim); one, two = np.arange(0, j + 1), np.r_[0, np.arange(len(rim) - 1, j - 1, -1)]; up, lo = (one, two) if q[one][:, 1].mean() > q[two][:, 1].mean() else (two, one)
        t0, t1, thick = np.zeros_like(q), np.zeros_like(q), np.zeros(len(rim)); S_ = (1 - np.cos(np.linspace(0, np.pi, 400))) / 2
        for who, C, much in ((lo, LOWER, .55), (up, UPPER, 1.25)):
            d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[who], axis=0), axis=1))]; d /= d[-1]; d = .5 * d + .5 * np.linspace(0, 1, len(d)); off = .4 + (much - .4) * bump(S_, .35, .35)
            for t, c in zip((t0, t1), C): X = on(IN + (OUT - IN) * S_, c(S_), off); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; t[who] = np.stack([np.interp(d * l[-1], l, X[:, k]) for k in range(3)], 1)
            thick[who] = np.interp(d, np.linspace(0, 1, 400), off)
        # the skin round about goes along, less the further away it is along the skin
        dist, _, src = dijkstra(G, indices=rim, min_only=True, return_predecessors=True, limit=26); num = -np.ones(len(V), int); num[rim] = np.arange(len(rim)); ok = np.isfinite(dist); k = np.where(ok, num[np.maximum(src, 0)], 0); above = np.isin(k, up[1:-1]); D0, D1 = t0 - q, (t1 - t0) * 2; reach0, reach1 = np.where(above, 7.5, 9.), np.where(above, 15., 9.)
        f = lambda r: np.where(ok, np.clip(1 - dist / r, 0, 1), 0)[:, None]; d0, d1 = D0[k] * f(reach0) ** 1.6, D1[k] * f(reach1) ** 1.25
        for _ in range(60):
            d0, d1 = W @ d0, W @ d1; d0[rim], d1[rim] = D0, D1
        p = to(V) + d0; near = ok & (dist < 24) & (p[:, 2] > 2)
        # close to the edge the skin lies on the ball in order, and does not turn in behind it
        g = np.zeros((len(rim), 2)); ring = np.r_[up, lo[-2:0:-1]]; z = t0[ring, :2]; z = np.roll(z, -3, 0) - np.roll(z, 3, 0); z = unit(np.stack([-z[:, 1], z[:, 0]], 1)); z *= np.sign((z * (t0[ring, :2] - t0[:, :2].mean(0))).sum(1).mean()); g[ring] = z; g = g[k]
        h_ = (soft(4.5, 1.2, dist) * ok)[:, None]; sd = ((p[:, :2] - t0[k, :2]) * g).sum(1); flat_ = p[:, :2] + g * np.maximum(.8 * np.where(ok, dist, 0) - sd, 0)[:, None] * h_; lie = on(np.clip(flat_[:, 0], -22, 23), flat_[:, 1], thick[k] + .12 * np.where(ok, dist, 0)); p = np.where(ok[:, None], np.c_[flat_, lie[:, 2] * h_[:, 0] + p[:, 2] * (1 - h_[:, 0])], p); p[rim] = t0
        still_ = np.where(ok, np.where(above, soft(.3, 1.6, dist) * soft(13., 8., dist), soft(.3, 1.4, dist) * soft(8., 4.5, dist)), 0)[:, None]; ends = np.minimum(*[np.linalg.norm(p - on(*c, 0), axis=1) for c in ((IN - 1, B_IN), (OUT + 1, B_OUT))]); still_ = np.maximum(still_, (soft(7., 3., ends) * ok)[:, None])
        for _ in range(70): p = p + .8 * still_ * (W @ p - p); p[rim] = t0
        for _ in range(3):  # nothing of the skin lies in the ball, wherever the lids are
            for t in (0, .25, .5, .6):
                x = p[near] + t * d1[near]; r = np.hypot(x[:, 1] - axis(x[:, 0]), x[:, 2] - DEEP); need = np.maximum(rho(np.clip(x[:, 0], -22, 23)) + .5 + .6 * np.clip(dist[near] / 2, 0, 1) - r, 0) * soft(IN - .5, IN + 2, x[:, 0]) * soft(OUT + .5, OUT - 3, x[:, 0]); need[num[near] >= 0] = 0; p[near, 1] += need * (x[:, 1] - axis(x[:, 0])) / r; p[near, 2] += need * (x[:, 2] - DEEP) / r
        V[ok] = back(p[ok]); L = np.where(ok[:, None], d1 @ A, L)
        # the edge of the lids: a narrow band from the skin in to the ball, dark above, where the lashes stand, moist below
        for who, uv, tuck in ((up, dark, -.15), (lo, wet, .10)):
            o = t0[who]; n = len(who); c = np.stack([o[:, 0], axis(o[:, 0]), np.full(n, DEEP)], 1); r = unit((o - c) * [0, 1, 1]); inner = o - r * (thick[who] + .5)[:, None] + [0, tuck, 0]; P = np.r_[o, inner]; N = np.tile(unit([0, -1. if uv is dark else 1., .7]), (2 * n, 1)); m = np.arange(n - 1); F = np.r_[np.c_[m, m + 1, m + n], np.c_[m + 1, m + n + 1, m + n]]; x = P[F]; turn = (np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) @ N[0]).sum() < 0; F = F[:, ::-1] if turn != flip else F; add.append((back(P), F, N @ A, np.tile(uv, (2 * n, 1)), np.r_[D1[who], D1[who]] @ A))
        # lashes: short and thin below, longer towards the temple above
        for who, m, long, wide in ((up, 84, 5.4, .14), (lo, 24, 2.0, .05)):
            u = np.clip(np.linspace(.10 if long > 4 else .25, .985, m) + rng.normal(0, .004, m), 0, .99) * (len(who) - 1); i = u.astype(int); w = (u - i)[:, None]; at = lambda X: X[who[i]] * (1 - w) + X[who[i + 1]] * w; o = at(t0); mv = at(D1); top = long > 4; fan = (u / len(who) - .42) * 1.05; go = unit(np.c_[fan, np.full(m, -.42 if top else -.75), np.full(m, .9)] + rng.normal(0, .09, (m, 3))); ln = long * rng.uniform(.65, 1.05, m) * (.62 + .5 * np.sin(np.clip(u / len(who) * 1.15, 0, 1) * np.pi * .75)); side = unit(np.cross(go, [0, .5, .9])); P = []
            for g, f_ in ((0, 1.), (.4, .8), (.75, .5), (1., .12)):
                c = o + go * (g * ln)[:, None] + np.array([0, .36 if top else .12, 0]) * (g * g * ln)[:, None] - [0, 0, .12]; P += [c - side * wide * f_, c + side * wide * f_]
            P = np.stack(P, 1); F = np.concatenate([np.arange(m)[:, None] * 8 + np.array(t) for t in ((0, 1, 2), (1, 3, 2), (2, 3, 4), (3, 5, 4), (4, 5, 6), (5, 7, 6))]); add.append((back(P.reshape(-1, 3)), F, np.tile(unit([0, .3, 1.]) @ A, (m * 8, 1)), np.tile(np.stack([hair[0] + np.repeat([0, .4, .75, 1.], 2) * .1, np.full(8, hair[1])], 1), (m, 1)), np.repeat(mv, 8, 0) @ A))  # how far along a lash: the page draws them shorter from further away
        # the ball itself; its middle is where the iris usually is
        y = np.cross(look, [1., 0, 0]); D = eyed[0] @ np.stack([[1., 0, 0], y, look]); q = D @ A.T; a = q[:, 0] * R; a = np.where(np.abs(a) < 7.5, a, np.where(a > 0, 7.5 + (a - 7.5) * 1.8, -7.5 + (a + 7.5) * 1.2)); th = np.arctan2(q[:, 1], q[:, 2]); r = rho(np.clip(a, -22, 23)) + (eyed[1] - 1) * R * .3 - .9 * (soft(OUT - 2, OUT, a) + soft(IN + 1, IN, a)); X = back(np.stack([a, axis(a) + r * np.sin(th), DEEP + r * np.cos(th)], 1)); F = eyet; cr = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); balls.append((X, F if (cr * D[F[:, 0]]).sum() > 0 else F[:, ::-1], D))
    return V, L, add, balls
