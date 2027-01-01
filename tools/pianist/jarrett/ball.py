"""The outside of his hair: a smooth ball, the same on both sides, whose outline meets the one in three photographs, seen with the cameras fit/free.py found. ICT-FaceKit space: centimetres, x to his left, y up, z forwards. -> ball.npz"""
import os, sys, pickle; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/fit'); sys.argv = sys.argv[:1] + ['2.4', '2.5']
from fit import *
from scipy.special import sph_harm_y
m = lambda x, y: ((x - 480) * 800 / 580, (y - 320) * 800 / 580)
RIM = {'smile': [(392, 29), (288, 45), (216, 96), (168, 168), (144, 256), (141, 344), (157, 419), (196, 485), (245, 545), (496, 40), (576, 80), (632, 152), (659, 240), (668, 336), (653, 430), (624, 482), (560, 550)],
       'quarter': [(392, 29), (304, 56), (240, 99), (189, 168), (160, 248), (156, 328), (168, 408), (200, 480), (255, 525), (496, 48), (568, 88), (632, 152), (669, 224), (679, 320), (670, 400), (645, 470), (608, 520)],
       'main': [m(*p) for p in [(880, 320), (880, 250), (850, 190), (800, 140), (700, 85), (600, 55), (500, 55), (420, 75), (350, 110), (290, 160), (240, 215), (205, 290), (180, 380), (178, 460), (190, 560), (210, 660), (240, 740), (285, 805)]]}
C = np.array([0, 4.6, -.6]); L = 8
def basis(d):
    """smooth waves on a ball that are alike left and right; d: directions, x to the side, y up"""
    th = np.arccos(np.clip(d[:, 1], -1, 1)); ph = np.arctan2(d[:, 0], d[:, 2]); return np.stack([np.real(sph_harm_y(l, q, th, ph)) for l in range(L + 1) for q in range(l + 1)], 1)
BEND = np.array([l * (l + 1) for l in range(L + 1) for q in range(l + 1)], float)
def sphere(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); g = np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(f) * np.cos(g), np.cos(f), np.sin(f) * np.sin(g)], 1)
def solve_ball(x):
    D = sphere(40000); B = basis(D); a = np.zeros(B.shape[1]); a[0] = 11.5 / B[0, 0]
    for it in range(40):
        A = np.diag((BEND * .07) ** 2 + 1e-6); g = -A @ a; err = {}
        for n, pts in RIM.items():
            o = NI + N.index(n) * NV; p = x[o:o + NV]; X = C + D * (B @ a)[:, None]; U, _ = cam(p, X); c, _ = cam(p, C[None]); w = U - c; an = np.arctan2(w[:, 1], w[:, 0]); rr = np.hypot(*w.T); h = 1e-3; r1 = np.hypot(*(cam(p, X + D * h)[0] - c).T); e = []
            for q in np.array(pts, float): v_ = q - c[0]; near = np.abs((an - np.arctan2(v_[1], v_[0]) + np.pi) % (2 * np.pi) - np.pi) < .035; k = np.argmax(np.where(near, rr, 0)); s = np.exp(p[5]) * 40; res = (rr[k] - np.hypot(*v_)) / s; j = B[k] * (r1[k] - rr[k]) / h / s; A += np.outer(j, j) * 30; g -= j * res * 30; e.append(abs(res))
            err[n] = round(float(np.mean(e)), 2)
        a += np.linalg.solve(A, g) * .7
    print('outline of the hair, cm off:', err); return a
if __name__ == '__main__':
    q = pickle.load(open(WORK + 'free.pkl', 'rb')); a = solve_ball(q['x']); np.savez(WORK + 'ball.npz', a=a, c=C)
    for k, d in dict(front=(0, 0, 1), up=(0, 1, 0), back=(0, 0, -1), side=(1, 0, 0), low=(0, -1, -1), sidelow=(1, -1, 0), frontup=(0, 1, 1)).items(): print(k, (basis(unit(np.array([d], float)) if 'unit' in globals() else np.array([d], float) / np.linalg.norm(d)) @ a).round(1))
