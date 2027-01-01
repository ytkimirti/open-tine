"""Head, eyes, hair, beard and hat put on the body, seated. -> person.npz"""
from common import *; import body as bd; from scipy.spatial import cKDTree
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; HB = name.index('head'); R1, P1 = bd.pose(1.); P1 = P1 - np.einsum('bij,bj->bi', R1, A0)
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1)
TOMM = np.array([-10.5, 10.5, -10.5]); UP = A0[HB] + [0, -3., -2.]; stand = lambda v: v * TOMM + UP; one = lambda n: np.eye(len(name))[np.full(n, HB)]
h = np.load(WORK + 'head.npz'); q = np.load(WORK + 'hair.npz'); ht = np.load(WORK + 'hat.npz'); LOOK = dict(lid=.05, down=.34)
v = h['v'] + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; t = h['t'][:, ::1]; N0 = normals(v, t)
# the neck goes along with the bones of the body in it
tree = cKDTree(b['V0'][:, :]); d, i = tree.query(stand(v), k=8); w = 1 / (d + 6) ** 2; w /= w.sum(1, keepdims=True); W = np.einsum('vk,vkb->vb', w, b['W'][i]); k = soft(-9.5, -5.5, v[:, 1] - .35 * np.clip(-v[:, 2], 0, 6)); W = W * (1 - k[:, None]) + one(len(v)) * k[:, None]
keep = (v[t].max(1)[:, 1] > -15.5) & (np.hypot(v[t].mean(1)[:, 0], v[t].mean(1)[:, 2] - 0) < 9.5) | (v[t].mean(1)[:, 1] > -8); t, tu, face = t[keep], h['tu'][keep], h['face'][keep]
# ---- eyes, looking down at the keys
eyes = []
for c in h['eye']:
    a = np.r_[np.linspace(0, .56, 15), np.linspace(.62, 1.75, 10)]; m = 40; B = np.linspace(0, 2 * np.pi, m, endpoint=False); A_, B_ = np.meshgrid(a, B, indexing='ij'); d = np.stack([np.sin(A_) * np.cos(B_), np.sin(A_) * np.sin(B_), np.cos(A_)], -1).reshape(-1, 3); ang = A_.ravel(); r = h['eyer'] * .765 * (1 + .062 * np.clip(1 - (ang / .52) ** 2, 0, 1))
    i = (np.arange(len(a) - 1)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(len(a) - 1)[:, None] * m + (np.arange(m) + 1) % m).ravel(); F_ = np.r_[np.c_[i, i + m, j], np.c_[j, i + m, j + m]]; eyes.append((d, r, c, F_, d))
# the collar is buttoned: his neck is no thicker in it than it is, and grows out of it
HP = seat(stand(v), W); NB_, NU_, NF_ = bd.neck_frame(); q_ = HP - NB_; h_ = q_ @ NU_; x_, y_ = q_[:, 0], q_ @ NF_; r_ = np.hypot(x_, y_); a_ = np.arctan2(x_, y_); top_ = bd.collar_top(np.abs(a_)); lim = bd.neck_ring(a_) - .6 + 1.1 * np.maximum(0, h_ - top_ + 4) + 3e3 * np.maximum(0, h_ - 110) / 100; over_ = r_ - lim; new_ = np.where(h_ < 105, r_ - 3 * np.logaddexp(0, over_ / 3), r_); mm_ = h['mean']; jaw_ = np.interp(mm_[:, 2], [1.7, 2.6, 4.1, 5.9, 7.5, 8.8, 9.7], [-1.9, -4.2, -5.2, -6.2, -7.1, -7.7, -8.]); only = soft(.2, -1.1, mm_[:, 1] - jaw_)  # his jaw and chin are left alone
HP = HP + ((only * (new_ / np.maximum(r_, 1e-6) - 1))[:, None] * (x_[:, None] * np.array([1., 0, 0]) + y_[:, None] * NF_)); print('collar takes in', np.percentile(r_ - new_, [50, 90, 100]).round(1))
np.savez_compressed(WORK + 'person.npz', head=HP, headw=W, headt=t[:, ::1], headtu=tu, headuv=h['uv'], face=face, lid=(h['lid'] * TOMM) @ R1[HB].T, round=(h['round'] * TOMM) @ R1[HB].T, mean=h['mean'], ict=v,
    sing=(h['sing'] * TOMM) @ R1[HB].T, hat=seat(stand(ht['v']), one(len(ht['v']))), hatn=(ht['n'] * unit(TOMM) * np.sqrt(3)) @ R1[HB].T, hatt=ht['t'], hatuv=ht['uv'], hattag=ht['tag'], jaw=q['jaw'] * 10.5,
    eyec=seat(stand(h['eye']), one(2)), eyed=eyes[0][0], eyer=eyes[0][1] * 10, eyet=eyes[0][3], locks=seat(stand(q['locks'].reshape(-1, 3)), one(q['locks'].size // 3)).reshape(q['locks'].shape), kind=q['kind'], cap=seat(stand(q['cap']), one(len(q['cap']))), capt=q['capt'], comb=(q['comb'] * [-1, 1, -1]) @ R1[HB].T, skull=seat(stand(q['centre'][None]), one(1))[0], turn=R1[HB], up=UP)
print('head', len(v), len(t), 'hat', len(ht['v']), 'locks', len(q['locks']))
