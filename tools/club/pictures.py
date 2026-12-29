"""The photographs on the walls of the club: those who come there, taken with one lamp and printed small. -> static/club/pictures.webp, eight in a row
python tools/club/pictures.py <work> static/club   (FINE=2 python tools/club/people.py <work> first, and with FINE=.5 again after)"""
import sys, numpy as np; from PIL import Image, ImageFilter; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
W, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; L = np.load(W + 'people.npz'); unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True); A = lambda *x: np.array(x, float); w, h = 256, 320
def shot(who, eye, at, fov, lamp, back=.02, rim=None, seed=0, aspect=.8):
    """`who`: (name, x, z, turn) for each; the lamp hangs at `lamp`"""
    V, N, C, T, off = [], [], [], [], 0
    for n, x, z, t in who: a = np.radians(t); M = A([np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]); V.append(L[n + '_v'] @ M.T + [x, 0, z]); N.append(L[n + '_n'] @ M.T); C.append(L[n + '_c'] @ A(.35, .5, .15)); T.append(L[n + '_t'] + off); off += len(V[-1])
    V, N, C, T = map(np.concatenate, (V, N, C, T)); S = rs.EmbreeScene(); TriangleMesh(S, V[T].astype('f4')); rnd = np.random.RandomState(seed); eye, at, lamp = A(*eye), A(*at), A(*lamp); f = unit(at - eye); r = unit(np.cross(f, [0, 1, 0])); u = np.cross(r, f); img = np.zeros((h, w)); k = np.tan(np.radians(fov / 2)); tw = 6
    for _ in range(tw):
        yy, xx = np.mgrid[0:h, 0:w]; px = ((xx + rnd.rand(h, w)) / w * 2 - 1) * k * aspect; py = (1 - (yy + rnd.rand(h, w)) / h * 2) * k; d = unit(f + px.reshape(-1, 1) * r + py.reshape(-1, 1) * u); q = S.run(np.tile(eye, (len(d), 1)).astype('f4'), d.astype('f4'), output=1); hit = q['primID'] >= 0; out = np.full(len(d), back) * (1.4 - .9 * (yy.ravel() / h)); i = np.where(hit)[0]; t = T[q['primID'][i]]; b = np.stack([1 - q['u'][i] - q['v'][i], q['u'][i], q['v'][i]], 1); P = eye + d[i] * q['tfar'][i, None]; n = unit((N[t] * b[:, :, None]).sum(1)); n = np.where(((n * d[i]).sum(1) > 0)[:, None], -n, n); c = (C[t] * b).sum(1) ** .8; o = np.zeros(len(i))
        for l, much in ((lamp, 1.), (A(*rim) if rim else None, .8)):
            if l is None: continue
            e = l + rnd.normal(size=(len(i), 3)) * 60 - P; far = np.linalg.norm(e, axis=1); e /= far[:, None]; see = S.run((P + n * 3).astype('f4'), e.astype('f4'), dists=far.astype('f4'), query='OCCLUDED') == -1; o += much * see * np.maximum(0, (n * e).sum(1)) * (900 / far) ** 2
        dark = np.zeros(len(i))
        for _ in range(4): g = unit(n + unit(rnd.normal(size=n.shape))); dark += S.run((P + n * 3).astype('f4'), g.astype('f4'), dists=np.full(len(i), 260, 'f4'), query='OCCLUDED') == -1
        out[i] = c * (o * 1.9 + .05 * dark / 4) + .16 * (1 + (n * d[i]).sum(1)) ** 3 * o; img += out.reshape(h, w) / tw
    img = 1 - np.exp(-img * 2.6); img = np.asarray(Image.fromarray((np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.6))).astype(float) / 255; grain = rnd.normal(size=(h, w)) * .02; return np.clip(.04 + .92 * (img + grain), 0, 1)
P = [shot([('smoker', 0, 0, 0)], (700, 1330, 1150), (30, 1190, 90), 26, (-900, 1700, 500), rim=(500, 1600, -700)), shot([('suit', 0, 0, 0), ('fist', -760, -420, 14), ('folded', 820, -500, -12)], (150, 1250, 3000), (0, 1000, 0), 34, (-1400, 2300, 900), .03, (900, 1900, -1200)),
     shot([('lap', 0, 0, 0)], (-420, 1380, 1100), (0, 1245, 40), 25, (800, 1750, 700), .10), shot([('fist', 0, 0, 0)], (300, 1250, 1200), (-30, 1130, 210), 30, (1000, 1500, 300), .015), shot([('suit', 0, 0, 0)], (-640, 1340, 1050), (10, 1225, 60), 25, (-1000, 1450, 250), .015, (650, 1700, -650)),
     shot([('chin', 0, 0, 0)], (-900, 1150, 900), (-10, 1140, 170), 27, (-300, 1700, 1100), .02, (300, 1500, -700)), shot([('folded', 0, 0, 0)], (100, 1220, 1500), (0, 1080, 0), 34, (700, 1800, 900), .14), shot([('dress', 0, 0, 0)], (850, 1280, 850), (20, 1220, 70), 25, (-200, 1900, 800), .03, (-900, 1500, -500))]
Image.fromarray((np.concatenate(P, 1) * 255).astype('u1')).save(OUT + 'pictures.webp', quality=82); print('pictures.webp')
