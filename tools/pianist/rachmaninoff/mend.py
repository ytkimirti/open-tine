"""Mends static/pianist/ after pack.py, without the rest of the pipeline. Takes out the shoes, which the page makes itself (src/scene/shoe.ts), and a scrap of shirt that floated beside his neck; takes the ripples out of the front of the shirt beside the tie, which followed the triangles and showed as a zigzag; and evens out the shade there. Every other array stays byte for byte what it is. Running it again changes nothing."""
import json, os, numpy as np; from scipy.spatial import cKDTree; import scipy.sparse as sp, scipy.sparse.csgraph as cg; from scipy.sparse.linalg import spsolve
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../static/pianist') + '/'; man = json.load(open(OUT + 'man.json')); raw = open(OUT + 'man.bin', 'rb').read(); blob = bytearray(); SIZE = dict(pos=6, nor=3, uv=4, tag=3, bone=4, weight=4, lid=3, tan=3)
def put(b):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(b); return o
def out(V, F): c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V); [np.add.at(N, F[:, i], c) for i in range(3)]; return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-9)
def over(v, t, X, N):
    """How far some cloth lies over each place, straight out from it; 99 where there is none."""
    s = np.array([(a, c, 1 - a - c) for a in np.linspace(0, 1, 5) for c in np.linspace(0, 1, 5) if a + c < 1.001]); Q = np.einsum('kc,tcd->tkd', s, v[t]).reshape(-1, 3); Q = Q[cKDTree(X).query(Q)[0] < 30]; w = Q[cKDTree(Q).query(X, k=12)[1]] - X[:, None]; h = (w * N[:, None]).sum(2); return np.where((((w * w).sum(2) - h * h) < 6.25) & (h > -6), h, 99.).min(1)
def shirt(a, n, others):
    P = np.frombuffer(a['pos'], '<i2').reshape(-1, 3) * man['step']; tag = np.frombuffer(a['tag'], 'u1').reshape(-1, 3).copy(); T = np.frombuffer(a['ix'], '<u2').reshape(-1, 3).astype(int); uv = np.frombuffer(a['uv'], '<u2').reshape(-1, 2) / 10 - 1000; x, y = uv.T
    e = np.r_[T[:, :2], T[:, 1:], T[:, [0, 2]]]; A = ((G := sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr()) + G.T); rim = np.asarray((A == 1).sum(1)).ravel() > 0; A = A.sign(); k, lab = cg.connected_components(A, directed=False); small = np.bincount(lab)[lab] < 60; T = T[~small[T].any(1)]
    if not small.any() or len(T) * 6 == len(a['ix']): return # it has been here before
    front = (tag[:, 1] < 128) & ~small; f = np.where(front)[0]; F = T[front[T].all(1)]; A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    # The ripples: stretched flat again from what lies round them, then let down until collar, tie and jacket are over it with some air
    L = sp.eye(n) - A; bad = front & ~rim & (np.linalg.norm(L @ P, axis=1) > .35) & (x > 436) & (x < 612) & (y > 1312) & (y < 1412); m = bad * 1.
    for _ in range(3): m = np.maximum(m, (A @ m > 0) * 1.)
    I = np.where((m > 0) & front & ~rim & (y < 1482))[0]; R = np.setdiff1d(f, I); B = (L.T @ L).tocsr(); W = P.copy(); W[I] = np.stack([spsolve(B[I][:, I].tocsc(), -(B[I][:, R] @ P[R][:, k])) for k in range(3)], 1); side = np.where(front & rim & (y < 1480))[0]; go = A[side][:, I]; W[side] += (go @ (W - P)[I]) / np.maximum(np.asarray(go.sum(1)), .3) # its border goes along
    free = front & ~rim; leaf = T[(~front[T]).all(1) & (y[T] > 35).all(1)]
    for _ in range(6):
        N = out(W, F); c = np.zeros(n); c[I] = np.max([np.clip(air - over(v, t, W[I], N[I]), 0, 9) for (v, t), air in ((others['jacket'], 3.), ((P, leaf), 2.), (others['tie'], 3.))], 0); k = c.copy()
        if c.max() < .1: break
        for _ in range(12): k = np.maximum(c, A @ k)
        W[free] -= (N * k[:, None])[free]
    N = out(W, F); pos = np.frombuffer(a['pos'], '<i2').reshape(-1, 3).copy(); nor = np.frombuffer(a['nor'], 'i1').reshape(-1, 3).copy(); on = np.where(np.linalg.norm(W - P, axis=1) > man['step'])[0]; near = np.unique(F[np.isin(F, on).any(1)]); near = near[y[near] < 1480]; pos[on] = np.round(W[on] / man['step']); nor[near] = np.round(N[near] * 127); print('shirt: moved', len(on), 'places, at most', np.linalg.norm(W - P, axis=1).max().round(1), 'mm')
    # The shade
    d = np.full(n, 99.); d[f] = cKDTree(P[~front & (y > 43)]).query(W[f])[0]; t = np.clip((26 - d) / 25, 0, 1); near = t * t * (3 - 2 * t) * .8; light = tag[:, 0] / 255.; deep = np.isin(np.arange(n), I)
    for i in range(16): light = np.where(front & (deep | (i < 4)), .5 * light + .5 * (A @ light), light); near = .5 * near + .5 * (A @ near) if i < 4 else near
    tag[f, 0], tag[f, 2] = np.round(light[f] * 255), np.round(near[f] * 255); a.update(tag=tag.tobytes(), pos=pos.tobytes(), nor=nor.tobytes(), ix=T.astype('<u2').tobytes())
parts = []
for p in man['parts']:
    n = p['verts']; a = {k: raw[p[k]:p[k] + n * SIZE[k]] for k in p if k in SIZE}; a['ix'] = raw[p['ix']:p['ix'] + p['index'] * (2 if n < 65536 else 4)]
    if p['name'] == 'shoes': continue
    if p['name'] == 'shirt': shirt(a, n, {q['name']: (np.frombuffer(raw, '<i2', q['verts'] * 3, q['pos']).reshape(-1, 3) * man['step'], np.frombuffer(raw, '<u2', q['index'], q['ix']).reshape(-1, 3).astype(int)) for q in man['parts'] if q['name'] in ('jacket', 'tie')})
    parts.append(dict(name=p['name'], verts=n, index=len(a['ix']) // (2 if n < 65536 else 4), **{k: put(a[k]) for k in ('pos', 'nor', 'uv', 'tag', 'bone', 'weight', 'ix', 'lid', 'tan') if k in a}))
L, air = man['locks'], man['air']; N = sum(L['count']) * L['points']; L['pos'], L['lit'] = put(raw[L['pos']:L['pos'] + N * 6]), put(raw[L['lit']:L['lit'] + N]); air['data'] = put(raw[air['data']:air['data'] + int(np.prod(air['size']))]); man['parts'] = parts
open(OUT + 'man.json', 'w').write(json.dumps(man, separators=(',', ':'))); open(OUT + 'man.bin', 'wb').write(blob); print('man.bin', len(raw), '->', len(blob))
