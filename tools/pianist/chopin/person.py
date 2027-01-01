"""Head, eyes and hair put on the body, seated: everything from here on is in his own millimetres. -> person.npz"""
import sys; HERE = __file__.rsplit('/', 1)[0] + '/'; sys.path[:0] = [HERE, HERE + '..']; from common import *; import body as bd; from scipy.spatial import cKDTree
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; HB = name.index('head'); R1, P1 = bd.pose(1.); P1 = P1 - np.einsum('bij,bj->bi', R1, A0)
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1)
TOMM = np.array([-10., 10, -10]); UP = np.array([0, 1552., -28.]); stand = lambda v: v * TOMM + UP; one = lambda n: np.eye(len(name))[np.full(n, HB)]
h = np.load(WORK + 'head.npz'); q = np.load(WORK + 'hair.npz'); LOOK = dict(lid=-.04, down=.06); v = h['v'] + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; t = h['t'][:, ::1]
# the neck goes along with the bones of the body in it
tree = cKDTree(b['V0'][:, :]); d, i = tree.query(stand(v), k=8); w = 1 / (d + 6) ** 2; w /= w.sum(1, keepdims=True); W = np.einsum('vk,vkb->vb', w, b['W'][i]); k = soft(-10.7, -6.2, v[:, 1] - .35 * np.clip(-v[:, 2], 0, 6)); W = W * (1 - k[:, None]) + one(len(v)) * k[:, None]
keep = (v[t].max(1)[:, 1] > -17) & (np.hypot(v[t].mean(1)[:, 0], v[t].mean(1)[:, 2]) < 10.7) | (v[t].mean(1)[:, 1] > -9); t, tu, face = t[keep], h['tu'][keep], h['face'][keep]
# ---- eyes
a = np.r_[np.linspace(0, .56, 15), np.linspace(.62, 1.75, 10)]; m = 40; B = np.linspace(0, 2 * np.pi, m, endpoint=False); A_, B_ = np.meshgrid(a, B, indexing='ij'); eyed = np.stack([np.sin(A_) * np.cos(B_), np.sin(A_) * np.sin(B_), np.cos(A_)], -1).reshape(-1, 3); ang = A_.ravel(); eyer = h['eyer'] * .765 * (1 + .062 * np.clip(1 - (ang / .52) ** 2, 0, 1)); i = (np.arange(len(a) - 1)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(len(a) - 1)[:, None] * m + (np.arange(m) + 1) % m).ravel(); eyet = np.r_[np.c_[i, i + m, j], np.c_[j, i + m, j + m]]
put = lambda p: seat(stand(p.reshape(-1, 3)), one(p.size // 3)).reshape(p.shape)
np.savez_compressed(WORK + 'person.npz', head=seat(stand(v), W), headw=W, headt=t[:, ::1], headtu=tu, headuv=h['uv'], face=face, lid=(h['lid'] * TOMM) @ R1[HB].T, round=(h['round'] * TOMM) @ R1[HB].T, mean=h['mean'], ict=v,
    eyec=put(h['eye']), eyed=eyed, eyer=eyer * 10, eyet=eyet, locks=put(q['locks']), kind=q['kind'], cap=put(q['cap']), capt=q['capt'], comb=(q['comb'] * [-1, 1, -1]) @ R1[HB].T, skull=put(q['centre'][None])[0], turn=R1[HB], up=UP); print('head', len(v), len(t))
