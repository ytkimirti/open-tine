"""Looks at meshes while the clothes are made: python show.py out.jpg "yaw,pitch;yaw,pitch" name[:x0,y0,z0,x1,y1,z1] name... A name is <file>.<array> of the working folder, such as cut-shirt.v or vest.v; `body` is he himself, sitting (`body0` standing)."""
import os, sys; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/..'); from common import *; import cv2
COL = dict(body=(.55, .62, .78), shirt=(.86, .87, .88), vest=(.50, .48, .47), trousers=(.30, .27, .26), skin=(.55, .62, .78), hair=(.16, .2, .27), horn=(.8, .8, .8)); H = int(os.environ.get('H', 900)); ZOOM = [float(x) for x in os.environ['ZOOM'].split(',')] if 'ZOOM' in os.environ else None
def load(q):
    if q in ('body', 'body0'): b = np.load(WORK + 'body.npz'); F = b['F']; return b['frames'][-1 if q == 'body' else 0].astype(float), np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]], 'body'
    f, k = q.split('.'); d = np.load(WORK + f + '.npz')
    if f == 'clothes': return d[k + '_v'].astype(float), d[k + '_t'], k
    if f == 'person': return d[k].astype(float), d[k + 't'], 'skin' if k == 'head' else 'hair'
    return (d['v'] if k == 'v' else d['frames'][int(k)]).astype(float), d['f'], f.replace('cut-', '')
M = [load(q) for q in sys.argv[3:]]; V = np.concatenate([m[0] for m in M]); o = np.cumsum([0] + [len(m[0]) for m in M]); T = np.concatenate([m[1] + k for m, k in zip(M, o)]).astype(np.int32); C = np.concatenate([np.tile(COL.get(m[2], (.6, .6, .6)), (len(m[1]), 1)) for m in M]); N = np.concatenate([normals(m[0], m[1]) for m in M]); rows = []
for a in sys.argv[2].split(';'):
    yw, pt = [np.radians(float(x)) for x in a.split(',')]; fwd = np.array([np.sin(yw) * np.cos(pt), np.sin(pt), -np.cos(yw) * np.cos(pt)]); rt = unit(np.cross(-fwd, [0, 1, 0])); up = np.cross(rt, -fwd); P = np.stack([V @ rt, -(V @ up), -(V @ fwd)], 1); lo, hi = P[:, :2].min(0), P[:, :2].max(0)
    if ZOOM: c = np.array([[ZOOM[0], ZOOM[1], ZOOM[2]]]); c = np.array([(c @ rt)[0], -(c @ up)[0]]); lo, hi = c - ZOOM[3], c + ZOOM[3]
    s = (H - 8) / (hi - lo)[1]; w = int((hi - lo)[0] * s) + 8; z, t, b = raster(np.c_[(P[:, :2] - lo) * s + 4, P[:, 2]], T, H, w); m = t >= 0; n = np.zeros((H, w, 3)); n[m] = (N[T[t[m]]] * b[m][..., None]).sum(1); n = unit(n); fc = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])[:, 2]; L = unit(fwd + up * .9 - rt * .7); li = .25 + .75 * np.clip(n @ L, 0, 1) + .12 * np.clip(n @ unit(fwd * .3 + rt), 0, 1); im = np.full((H, w, 3), .22); im[m] = C[t[m]] * li[m][:, None]; im[m] *= np.where((n[m] @ fwd > -.05), 1., .45)[:, None]; rows.append(im)
cv2.imwrite(sys.argv[1], np.clip(np.hstack(rows) * 255, 0, 255), [1, 88])
