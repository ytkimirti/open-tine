"""Head, eyes and hair put on the body, seated: everything from here on is in his own millimetres. -> person.npz"""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..')
from common import *; import body as bd; from scipy.spatial import cKDTree
b = np.load(WORK + 'body.npz'); name = list(b['name']); A0 = b['A0']; HB = name.index('head'); R1, P1 = bd.pose(1.); P1 = P1 - np.einsum('bij,bj->bi', R1, A0)
seat = lambda V, W: np.einsum('vb,vbi->vi', W, np.einsum('bij,vj->vbi', R1, V) + P1)
TOMM = np.array([-10., 10, -10]); UP = np.array([0, 1644., -48.]); PIVOT = np.array([0, -3.2, -.6])
def grown(v):
    """the face kit's people are smaller than people are: a real head, but with the skull as narrow as his"""
    v = np.asarray(v, float); k = np.full(v.shape, 1.125); k[..., 0] = 1.125 - .075 * soft(2.5, 7.5, v[..., 1]) - .065 * soft(-5, -11, v[..., 1]); k[..., 2] = 1.125 - .06 * soft(-5, -11, v[..., 1]); return (v - PIVOT) * k + PIVOT
stand = lambda v: grown(v) * TOMM + UP; one = lambda n: np.eye(len(name))[np.full(n, HB)]
h = np.load(WORK + 'head.npz'); q = np.load(WORK + 'hair.npz')
from person_look import LOOK
v = h['v'] + LOOK['lid'] * h['lid'] + LOOK['down'] * h['down']; t = h['t'][:, ::1]; N0 = normals(v, t)
# the neck goes along with the bones of the body in it
tree = cKDTree(b['V0'][:, :]); d, i = tree.query(stand(v), k=8); w = 1 / (d + 6) ** 2; w /= w.sum(1, keepdims=True); W = np.einsum('vk,vkb->vb', w, b['W'][i]); k = soft(-9.5, -5.5, v[:, 1] - .35 * np.clip(-v[:, 2], 0, 6)); W = W * (1 - k[:, None]) + one(len(v)) * k[:, None]
keep = (v[t].max(1)[:, 1] > -15.5) & (np.hypot(v[t].mean(1)[:, 0], v[t].mean(1)[:, 2] - 0) < 9.5) | (v[t].mean(1)[:, 1] > -8); t, tu, face = t[keep], h['tu'][keep], h['face'][keep]
# ---- eyes, looking down at the keys
eyes = []
for c in h['eye']:
    a = np.r_[np.linspace(0, .56, 15), np.linspace(.62, 1.75, 10)]; m = 40; B = np.linspace(0, 2 * np.pi, m, endpoint=False); A_, B_ = np.meshgrid(a, B, indexing='ij'); d = np.stack([np.sin(A_) * np.cos(B_), np.sin(A_) * np.sin(B_), np.cos(A_)], -1).reshape(-1, 3); ang = A_.ravel(); r = h['eyer'] * .765 * (1 + .062 * np.clip(1 - (ang / .52) ** 2, 0, 1))
    i = (np.arange(len(a) - 1)[:, None] * m + np.arange(m)).ravel(); j = (np.arange(len(a) - 1)[:, None] * m + (np.arange(m) + 1) % m).ravel(); F_ = np.r_[np.c_[i, i + m, j], np.c_[j, i + m, j + m]]; eyes.append((d, r, c, F_, d))
np.savez_compressed(WORK + 'person.npz', head=seat(stand(v), W), headw=W, headt=t[:, ::1], headtu=tu, headuv=h['uv'], face=face, lid=(h['lid'] * LOOK['give'] * TOMM * 1.125) @ R1[HB].T, round=(h['round'] * TOMM * 1.125) @ R1[HB].T, jaw=(h['jaw'] * TOMM * 1.125) @ R1[HB].T, mouth=seat(stand(h['mouth']), one(len(h['mouth']))), moutht=h['moutht'], mouthuv=h['mouthuv'], mouthjaw=(h['mouthjaw'] * TOMM * 1.125) @ R1[HB].T, mouthkind=h['mouthkind'], hold=q['bare'], mean=h['mean'], ict=v,
    eyec=seat(stand(h['eye']), one(2)), eyed=eyes[0][0], eyer=eyes[0][1] * 11.25, eyet=eyes[0][3], locks=seat(stand(q['locks'].reshape(-1, 3)), one(q['locks'].size // 3)).reshape(q['locks'].shape), kind=q['kind'], cap=seat(stand(q['cap']), one(len(q['cap']))), capt=q['capt'], comb=(q['comb'] * [-1, 1, -1]) @ R1[HB].T, skull=seat(stand(q['centre'][None]), one(1))[0], turn=R1[HB], up=UP)
print('head', len(v), len(t))
