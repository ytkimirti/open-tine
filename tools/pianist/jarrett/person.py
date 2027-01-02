"""Head, mouth, eyes and hair put on the body, seated: from here on everything is in his own millimetres. The neck of the head runs over into that of the body, and below it comes the chest that shows in the open shirt. -> person.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree
b = np.load(WORK + 'body.npz'); name = list(b['name']); HB = name.index('head'); R1, P1 = bd.turns('sit'); RH = R1[HB]; seat = lambda V, W: bd.carry((R1, P1), V, W); TO = np.array([-10., 10, -10]); UP = np.array([0, 1597., -39.]); stand = lambda v: v * TO + UP; one = lambda n: np.eye(len(name))[np.full(n, HB)]; onhead = lambda v: seat(stand(v), one(len(v))); way = lambda d: (d * [-1, 1, -1]) @ RH.T
h = np.load(WORK + 'head.npz'); q = np.load(WORK + 'hair.npz'); v = h['v'] + q['look']; t = h['t']; V0, F = b['V0'], b['F']; BT = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; BT = BT[(BT[:, 0] != BT[:, 1]) & (BT[:, 1] != BT[:, 2]) & (BT[:, 0] != BT[:, 2])]; BN = normals(V0, BT)
# the neck: from the jaw down it grows towards the body's, and lies on it at the collar
s = stand(v); tree = cKDTree(V0); dd, i = tree.query(s, k=6); w = 1 / (dd + 4) ** 2; w /= w.sum(1, keepdims=True); gap = ((s - (V0[i] * w[..., None]).sum(1)) * unit((BN[i] * w[..., None]).sum(1))).sum(1); low = soft(-5.2, -11.6, v[:, 1] - .30 * np.clip(-v[:, 2], 0, 6) * 0); L = around(t, len(v)); mv = -(gap - .5)[:, None] * unit((BN[i] * w[..., None]).sum(1)) * low[:, None]
for _ in range(25): mv = np.where((low < 1)[:, None], .5 * mv + .5 * (L @ mv), mv)
s = s + mv * soft(-4.6, -7.5, v[:, 1])[:, None]; dd, i = tree.query(s, k=8); w = 1 / (dd + 6) ** 2; w /= w.sum(1, keepdims=True); W = np.einsum('vk,vkb->vb', w, b['W'][i]); k = soft(-10.5, -5.0, v[:, 1] - .35 * np.clip(-v[:, 2], 0, 6)); W = W * (1 - k[:, None]) + one(len(v)) * k[:, None]; W = L @ (L @ W)
# a neck with muscles in it and not a pole: broader, the cord from behind the ear to the notch of the breastbone, the thick one at the back that runs down into his shoulders, and the larynx
ny = s[:, 1]; bulk = soft(1496, 1524, ny) * soft(1612, 1566, ny) * soft(-3.0, -6.0, v[:, 1] - .30 * np.clip(-v[:, 2], 0, 7)); nn_ = normals(s, t); rear = soft(-45, 5, s[:, 2])
cord = np.zeros(len(s))
for g_ in (1, -1):
    a_, b_ = np.array([g_ * 61., 1578, -28]), np.array([g_ * 13., 1478, -88]); d_ = b_ - a_; f_ = np.clip((s - a_) @ d_ / (d_ @ d_), 0, 1); cord += np.exp(-(np.linalg.norm(s - a_ - f_[:, None] * d_, axis=1) / 17) ** 2) * soft(0, .18, f_) * soft(1.0, .72, f_)
s = s + np.c_[s[:, 0] * .05 * bulk, 0 * ny, 7. * bulk * rear] + nn_ * (6.0 * cord * soft(1484, 1502, ny) + 4.5 * np.exp(-((s[:, 0] / 9) ** 2 + ((ny - 1508) / 11) ** 2)) * (s[:, 2] < -60) + 5. * bulk * rear * np.exp(-((np.abs(s[:, 0]) - 30) / 16) ** 2))[:, None]
keep = v[t].min(1)[:, 1] > -13.6; t, tu, face = t[keep], h['tu'][keep], h['face'][keep]
# the chest, as far as the shirt is open, a little under the neck where both are
c = V0[BT].mean(1); ch = BT[(np.abs(c[:, 0]) < 130) & (c[:, 1] > 1235) & (c[:, 1] < 1492) & (c[:, 2] < 10)]; u, inv = np.unique(ch, return_inverse=True); CV, CT, CW = V0[u].copy(), inv.reshape(-1, 3), b['W'][u].astype(float)
CV, CT, _, _, _, (CW,) = split(CV, CT, CT, np.zeros((len(CV), 2)), np.ones(len(CT), bool), np.ones(len(CT), bool), [CW]); CV -= normals(CV, CT) * (.7 * soft(1462, 1478, CV[:, 1]))[:, None]
CUV = np.c_[.815 + .17 * (CV[:, 0] + 130) / 260, .30 + .66 * (CV[:, 1] - 1230) / 270]
e = h['eye']; EV, EN, ET, EU = [], [], [], []; a = np.r_[np.linspace(0, .56, 13), np.linspace(.62, 1.75, 9)]; m = 36; B = np.linspace(0, 2 * np.pi, m, endpoint=False); A_, B_ = np.meshgrid(a, B, indexing='ij'); d = np.stack([np.sin(A_) * np.cos(B_), np.sin(A_) * np.sin(B_), np.cos(A_)], -1).reshape(-1, 3); r = 1.56 * .795 * (1 + .034 * np.clip(1 - (A_.ravel() / .52) ** 2, 0, 1)); i = (np.arange(len(a) - 1)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(len(a) - 1)[:, None] * m + (np.arange(m) + 1) % m).ravel(); ft = np.r_[np.c_[i, i + m, j], np.c_[j, i + m, j + m]]
for n_, c_ in enumerate(e):
    # a ball of a real eye's size, where the edges of his lids rest on it, open and shut
    EYE_R = 1.22; m_ = np.linalg.norm(v - c_, axis=1) < 2.1; lids = [v[m_], v[m_] + .9 * h['lid'][m_]]; rim = np.linalg.norm(h['lid'][m_], axis=1); rim = rim > np.percentile(rim, 97); best = (9e9,)
    for p in np.zeros((1, 3)):
        ctr = c_ + p; cost = (p ** 2).sum() * .004
        for l in lids: dn = np.linalg.norm(l - ctr, axis=1); fr = unit(l - ctr)[:, 2] > .35; cost += (np.clip(EYE_R + .012 - dn[fr], 0, .3) ** 2).mean() * 6 + (np.clip(dn[rim] - EYE_R - .03, 0, 1) ** 2).mean()
        best = min(best, (cost, *ctr))
    ctr, R_ = np.array(best[1:]), EYE_R; l = lids[0]; dn = np.linalg.norm(l - ctr, axis=1); fr = unit(l - ctr)[:, 2] > .35; print('eye', n_, 'moved', (ctr - c_).round(2), 'lids inside by', (R_ - dn[fr]).max().round(3), 'rim off', (dn[rim] - R_).mean().round(3)); EV.append(ctr + d * (R_ * r / r[-1])[:, None]); EN.append(d); ET.append(ft + n_ * len(d)); EU.append(np.c_[np.arccos(np.clip(d[:, 2], -1, 1)) * 100, np.full(len(d), n_)])
H_ = q['hairs']; J_ = P1[HB]
np.savez_compressed(WORK + 'person.npz', head=seat(s, W), headw=W, headt=t, headtu=tu, headuv=h['uv'], face=face, mean=h['mean'], ict=v, **{k: (h[k] * TO) @ RH.T for k in ('lid', 'frown', 'sing', 'wince', 'look')}, chest=seat(CV, CW), chestw=CW, chestt=CT, chestuv=CUV, chest0=CV,
    head0=s, eyes=onhead(np.concatenate(EV)), eyesn=way(np.concatenate(EN)), eyest=np.concatenate(ET), eyesuv=np.concatenate(EU), eyec=onhead(e), mouth=onhead(h['mv']), moutht=h['mt'], mouthk=h['mk'], msing=(h['msing'] * TO) @ RH.T, mwince=(h['mwince'] * TO) @ RH.T,
    core=onhead(q['core']), coret=q['coret'], coren=way(q['coren']), skull=onhead(q['centre'][None])[0], leaf=onhead(q['leaf']), up=way(q['up']), side=way(q['side']), size=q['size'] * 10, tile=q['tile'], bent=q['bent'], edge=q['edge'] * 10, hairs=onhead(H_.reshape(-1, 3)).reshape(H_.shape), kind=q['kind'], turn=RH)
print('head', len(s), len(t), 'chest', len(CV), len(CT))
