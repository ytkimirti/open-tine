"""Head, eyes, hair and glasses put on the body, seated: everything from here on is in his own millimetres. -> person.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; HB = name.index('head'); R1, P1 = bd.pose(1.); P1 = P1 - np.einsum('bij,bj->bi', R1, A0)
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1)
TOMM = np.array([-10., 10, -10]); UP = np.array([0, 1644., -48.]); stand = lambda v: v * TOMM + UP; one = lambda n: np.eye(len(name))[np.full(n, HB)]
h = np.load(WORK + 'head.npz'); g = np.load(WORK + 'glasses.npz'); q = np.load(WORK + 'hair.npz'); LOOK = dict(lid=.10, down=.45)
v = h['v'] + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; t = h['t'][:, ::1]; N0 = normals(v, t)
# the neck goes along with the bones of the body in it
tree = cKDTree(b['V0'][:, :]); d, i = tree.query(stand(v), k=8); w = 1 / (d + 6) ** 2; w /= w.sum(1, keepdims=True); W = np.einsum('vk,vkb->vb', w, b['W'][i]); k = soft(-9.5, -5.5, v[:, 1] - .35 * np.clip(-v[:, 2], 0, 6)); W = W * (1 - k[:, None]) + one(len(v)) * k[:, None]
keep = (v[t].max(1)[:, 1] > -15.5) & (np.hypot(v[t].mean(1)[:, 0], v[t].mean(1)[:, 2] - 0) < 9.5) | (v[t].mean(1)[:, 1] > -8); t, tu, face = t[keep], h['tu'][keep], h['face'][keep]
# ---- glasses: they rest on his nose. Pushed towards the face until the first point touches
from scipy.interpolate import LinearNDInterpolator
f = v[(v[:, 2] > 6) & (N0[:, 2] > .05) & (np.abs(v[:, 0]) < 5) & (v[:, 1] > -2) & (v[:, 1] < 6)]; z = LinearNDInterpolator(f[:, :2], f[:, 2]); TILT = np.radians(9.); Y = 2.72; Rx = np.array([[1, 0, 0], [0, np.cos(TILT), -np.sin(TILT)], [0, np.sin(TILT), np.cos(TILT)]]); G = g['v'] @ Rx.T + [0, Y, 0]
near = (np.abs(G[:, 0]) < 1.9) & (g['kind'] == 0); gap = z(G[near, 0], G[near, 1]) - G[near, 2]; Z = np.nanmax(gap) + .01; at = G[near][np.nanargmax(gap)]; print('the glasses rest at', at.round(2), 'pushed to', Z.round(2)); put = lambda p: p @ Rx.T + [0, Y, Z]; G = put(g['v']); GN = g['n'] @ Rx.T
# its arms: straight back over the ears, then down behind them
from scipy.interpolate import CubicSpline
skin = (np.abs(N0[:, 0]) > .4) & (v[:, 1] > 2.5) & (v[:, 1] < 6.5); earless = skin & ~((np.abs(v[:, 0]) > 7.35) & (v[:, 2] < 2.2) & (v[:, 1] < 4.9)); side = LinearNDInterpolator(v[earless & (v[:, 0] > 0)][:, [2, 1]], v[earless & (v[:, 0] > 0)][:, 0]); temples = []
HINGE = put(g['hinge'][None])[0]; EAR = np.array([0, 4.62, .55])
for s in (1, -1):
    a = HINGE.copy(); m = np.linspace(0, 1, 9)[:, None]; line = a * (1 - m) + np.array([7.3, EAR[1], EAR[2]]) * m; x = np.array([np.nan_to_num(side(p[2], p[1]), nan=0) for p in line]) + .28; line[:, 0] = np.maximum(line[:, 0], np.where(m[:, 0] > .3, x, 0)); line = np.r_[line, [[7.35, 4.35, -.35], [7.25, 3.6, -1.05], [7.05, 2.6, -1.45], [6.95, 1.75, -1.6]]]
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; c = CubicSpline(u, line); n = 46; w_ = np.linspace(0, u[-1], n); P = c(w_); T_ = unit(c(w_, 1)); tall = np.interp(w_, [0, 1.5, 7.5, 9.6, 11, u[-1]], [.42, .34, .25, .23, .28, .26]); thick = np.interp(w_, [0, 2, 8, u[-1]], [.17, .15, .125, .125]); end = np.clip((u[-1] - w_) / .25, 0, 1); tall *= np.sqrt(1 - (1 - end) ** 2 + .02); out = np.cross(T_, [0, 1, 0]); out = unit(out - 0); out *= np.sign(out[:, :1] + 1e-9); up = unit(np.cross(T_, out)); up *= np.sign((up * np.array([0, 1, 1e-3])).sum(1, keepdims=True))
    M_ = 14; th = np.linspace(0, 2 * np.pi, M_, endpoint=False); p4 = 4.; cs, sn = np.cos(th), np.sin(th); rr = (np.abs(cs) ** p4 + np.abs(sn) ** p4) ** (-1 / p4); V_ = P[:, None] + out[:, None] * (rr * cs)[None, :, None] * thick[:, None, None] + up[:, None] * (rr * sn)[None, :, None] * tall[:, None, None]; Nn = unit(out[:, None] * (np.sign(cs) * np.abs(cs) ** 3)[None, :, None] / thick[:, None, None] * .15 + up[:, None] * (np.sign(sn) * np.abs(sn) ** 3)[None, :, None] / tall[:, None, None] * .15)
    i = (np.arange(n - 1)[:, None] * M_ + np.arange(M_)).ravel(); j = (np.arange(n - 1)[:, None] * M_ + (np.arange(M_) + 1) % M_).ravel(); F_ = np.r_[np.c_[i, j, i + M_], np.c_[j, j + M_, i + M_]]; F_ = np.r_[F_, [(0, a_ + 1, a_) for a_ in range(1, M_ - 1)], [((n - 1) * M_, (n - 1) * M_ + a_, (n - 1) * M_ + a_ + 1) for a_ in range(1, M_ - 1)]]; V_, Nn = V_.reshape(-1, 3), Nn.reshape(-1, 3)
    if (np.cross(V_[F_[0, 1]] - V_[F_[0, 0]], V_[F_[0, 2]] - V_[F_[0, 0]]) @ Nn[F_[0, 0]]) < 0: F_ = F_[:, ::-1]
    A_ = np.c_[np.full(len(V_), 40.), np.full(len(V_), 20.)]
    # two pins side by side near the hinge
    for o in (.75, 1.25):
        ci = c(o + .0); ti = unit(c(o, 1)); oi = unit(np.cross(ti, [0, 1, 0])); oi *= np.sign(oi[0] + 1e-9); ui = np.cross(ti, oi); ui *= np.sign(ui[1]); r = np.linspace(0, 2 * np.pi, 12, endpoint=False); disc = ci + oi * .166 + np.c_[np.cos(r) * .045, np.sin(r) * .13] @ np.stack([ti, ui]); k0 = len(V_); V_ = np.r_[V_, disc]; Nn = np.r_[Nn, np.repeat(oi[None], 12, 0)]; A_ = np.r_[A_, np.full((12, 2), -99.)]; f_ = np.array([(k0, k0 + a_, k0 + a_ + 1) for a_ in range(1, 11)]); cr = np.cross(V_[f_[0, 1]] - V_[f_[0, 0]], V_[f_[0, 2]] - V_[f_[0, 0]]) @ oi; F_ = np.r_[F_, f_ if cr > 0 else f_[:, ::-1]]
    V_ = V_ * [s, 1, 1]; Nn = Nn * [s, 1, 1]; F_ = F_ if s > 0 else F_[:, ::-1]; temples.append((V_, Nn, F_, A_))
lens = g['kind'] == 2; gt = g['t']; lt = gt[lens[gt[:, 0]]]; ft = gt[~lens[gt[:, 0]]]; fat = np.where((g['kind'] == 1)[:, None], -99., g['at']); FV, FN, FT, FA = [G], [GN], [ft], [fat]; o = len(G)
for V_, Nn, F_, A_ in temples: FV.append(V_); FN.append(Nn); FT.append(F_ + o); FA.append(A_); o += len(V_)
FV, FN, FT, FA = map(np.concatenate, (FV, FN, FT, FA))
# ---- eyes, looking down at the keys
eyes = []
for c in h['eye']:
    a = np.r_[np.linspace(0, .56, 15), np.linspace(.62, 1.75, 10)]; m = 40; B = np.linspace(0, 2 * np.pi, m, endpoint=False); A_, B_ = np.meshgrid(a, B, indexing='ij'); d = np.stack([np.sin(A_) * np.cos(B_), np.sin(A_) * np.sin(B_), np.cos(A_)], -1).reshape(-1, 3); ang = A_.ravel(); r = h['eyer'] * .765 * (1 + .062 * np.clip(1 - (ang / .52) ** 2, 0, 1))
    i = (np.arange(len(a) - 1)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(len(a) - 1)[:, None] * m + (np.arange(m) + 1) % m).ravel(); F_ = np.r_[np.c_[i, i + m, j], np.c_[j, i + m, j + m]]; eyes.append((d, r, c, F_, d))
np.savez_compressed(WORK + 'person.npz', head=seat(stand(v), W), headw=W, headt=t[:, ::1], headtu=tu, headuv=h['uv'], face=face, lid=(h['lid'] * TOMM) @ R1[HB].T, round=(h['round'] * TOMM) @ R1[HB].T, mean=h['mean'], ict=v,
    frame=seat(stand(FV), one(len(FV))), framen=(FN * unit(TOMM * 1.) * np.sqrt(3)) @ R1[HB].T, framet=FT, frameat=FA, lens=seat(stand(G[lens]), one(lens.sum())), lensn=(GN[lens] * [-1, 1, -1]) @ R1[HB].T, lenst=lt - np.where(lens)[0].min() if (np.diff(np.where(lens)[0]) == 1).all() else np.searchsorted(np.where(lens)[0], lt),
    eyec=seat(stand(h['eye']), one(2)), eyed=eyes[0][0], eyer=eyes[0][1] * 10, eyet=eyes[0][3], locks=seat(stand(q['locks'].reshape(-1, 3)), one(q['locks'].size // 3)).reshape(q['locks'].shape), kind=q['kind'], cap=seat(stand(q['cap']), one(len(q['cap']))), capt=q['capt'], comb=(q['comb'] * [-1, 1, -1]) @ R1[HB].T, skull=seat(stand(q['centre'][None]), one(1))[0], turn=R1[HB], up=UP)
print('head', len(v), len(t), 'frame', len(FV), 'ear', EAR)
