"""Puts the people into the jazz club, sees that nobody stands in anything, works out how much light of each kind comes to every point of it, and packs it all for the page.
bun tools/club/room.ts <work> && python tools/club/people.py <work> && python tools/club/bake.py <work> static/club"""
import sys, json, gzip, os, struct, numpy as np, scipy.sparse as sp, multiprocessing as mp; from scipy.spatial import cKDTree
W_, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; RAYS = int(os.environ.get('RAYS', 160)); K = dict(paint=0, velvet=1, brick=2, wood=3, leather=4, cloth=5, bottle=6, metal=7, lino=8, glow=9, mirror=10, picture=11, skin=12, hair=13, silk=14, felt=15, ceiling=16, shade=17, linen=18, drink=19, paper=20, enamel=21, candle=22, glassy=23, stage=24)
rd = lambda n, t: np.fromfile(W_ + 'room.' + n, t); J = json.load(open(W_ + 'room.json')); R = J['room']; V, N, UV, C, TAG, T = rd('p', 'f4').reshape(-1, 3).astype(float), rd('n', 'f4').reshape(-1, 3).astype(float), rd('uv', 'f4').reshape(-1, 2), rd('c', 'f4').reshape(-1, 3).astype(float), rd('tag', 'f4').reshape(-1, 4), rd('ix', 'u4').reshape(-1, 3).astype(int)
G, KD = TAG[:, 0].astype(int), TAG[:, 1].astype(int); names = J['groups']; unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True)); soft = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# the shell goes in pieces, so that what lies behind the camera need not be drawn
sh = names.index('shell'); mid = V[T].mean(1); part = np.full(len(T), -1); s = G[T[:, 0]] == sh; k = KD[T[:, 0]]; pick = np.select([k == K['velvet'], k == K['lino'], mid[:, 1] > R['high'] - 480, mid[:, 0] > R['right'] - 640, mid[:, 2] < R['back'] + 300, mid[:, 0] < R['left'] + 250], [0, 1, 2, 3, 4, 5], 1); add = ['curtain', 'floor', 'ceiling', 'right', 'back', 'left']; TG = np.where(s, len(names) + pick, G[T[:, 0]]); names += add
pairs, inv = np.unique(np.c_[T.ravel(), np.repeat(TG, 3)], axis=0, return_inverse=True); order = np.lexsort((pairs[:, 0], pairs[:, 1])); back = np.empty(len(order), int); back[order] = np.arange(len(order)); at = pairs[order, 0]; G = pairs[order, 1]; T = back[inv.ravel()].reshape(-1, 3); V, N, UV, C, TAG, KD = V[at], N[at], UV[at], C[at], TAG[at], KD[at]; o = np.argsort(TG[np.arange(len(T))], kind='stable'); T, TG = T[o], TG[o]
# people
L = np.load(W_ + 'people.npz'); lib = sorted({k.rsplit('_', 1)[0] for k in L.files}); who = {n: {k: L[f'{n}_{k}'] for k in ('v', 'n', 'c', 'k', 't')} for n in lib}
def stand(p):
    d = who[p['who']]; f = np.array([-1 if p['flip'] else 1, 1, 1.]); a = p['turn']; M = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); return (d['v'] * f) @ M.T + p['at'], (d['n'] * f) @ M.T, d['t'][:, ::-1] if p['flip'] else d['t']
bodies = [stand(p) for p in J['people']]
# --- does anybody touch anything?
bad = 0
def tell(*a):
    global bad; bad += 1; print('  TOUCHES', *a)
trees = [cKDTree(b[0]) for b in bodies]; name = lambda i: f"{J['people'][i]['who']}@{names[J['people'][i]['group']]}"
for i in range(len(bodies)):
    for j in range(i):
        if np.hypot(*(np.array(J['people'][i]['at']) - J['people'][j]['at'])[[0, 2]]) < 1500: d = trees[i].query(bodies[j][0])[0].min(); d < 25 and tell(name(i), name(j), round(d))
import trimesh; g0 = -R['step']; tables = [(t[0], t[1], bool(t[2])) for t in R['tables']]
for i, (v, _, _) in enumerate(bodies):
    for n, (x, z, cloth) in enumerate(tables):
        r = np.hypot(v[:, 0] - x, v[:, 2] - z); y = v[:, 1] - g0; top = (r < 332) & (y > 722) & (y < 746); hem = cloth & (r > 325) & (r < 356) & (y > 640) & (y < 744); foot = (r < 34) & (y < 722); base = (r < 174) & (y < 20)
        for m, w in ((top, 'table top'), (hem, 'cloth'), (foot, 'post'), (base, 'feet')): m.sum() > 0 and tell(name(i), w, n, int(m.sum()), 'points', 'deepest', (y[m] - 722).round()[:3] if w == 'table top' else '')
    if (v[:, 0].min() < R['left'] or v[:, 0].max() > R['right'] - 60 or v[:, 2].max() > R['front'] or v[:, 1].min() < g0 - 14): tell(name(i), 'a wall or the floor', v.min(0).round(), v.max(0).round())
    e = np.where(v[:, 2] < R['stage']['turn'][1], R['stage']['right'], R['stage']['right'] + (R['stage']['turn'][0] - R['stage']['right']) * (v[:, 2] - R['stage']['turn'][1]) / (R['stage']['front'] - R['stage']['turn'][1])); m = (v[:, 0] < e + 25) & (v[:, 2] < R['stage']['front'] + 25) & (v[:, 1] < 0); m.any() and tell(name(i), 'the stage')
# furniture against furniture and people, by points close together that belong to different groups or parts
def solid(m): return V[m]
import itertools; fur = {g: cKDTree(V[G == names.index(g)]) for g in names if g.startswith(('table', 'stool'))}
for a, b in itertools.combinations(fur, 2): d = fur[a].query(fur[b].data)[0].min(); d < 40 and tell(a, b, round(d))
for i, t in enumerate(trees):
    for g, f in fur.items():
        if names[J['people'][i]['group']] != g: d = f.query(bodies[i][0])[0].min(); d < 40 and tell(name(i), g, round(d))
    m = np.isin(G, [names.index('bar'), names.index('right'), names.index('back'), names.index('left')]) & (KD != K['mirror']); b = cKDTree(V[m]); d = b.query(bodies[i][0])[0]; print(' ', name(i), 'to the bar or a wall', round(d.min()))
    own = (G == J['people'][i]['group']) & np.isin(KD, [K['drink'], K['candle'], K['enamel'], K['paper'], K['glow']])
    if own.any(): d = cKDTree(V[own]).query(bodies[i][0])[0]; q = d.argmin(); d.min() < 14 and tell(name(i), 'something on the table', round(d.min()), bodies[i][0][q].round())
print('touching:', bad)
if 'check' in sys.argv: sys.exit()
# --- light. Everything in one heap
off = [0]; AV, AN, AT, AC, AK = [V], [N], [T], [C], [KD]
for (v, n, t), p in zip(bodies, J['people']): off.append(sum(map(len, AV))); AV.append(v); AN.append(n); AT.append(t + off[-1]); AC.append(who[p['who']]['c']); AK.append(who[p['who']]['k'])
AV, AN, AT, AC, AK = map(np.concatenate, (AV, AN, AT, AC, AK)); AN = unit(AN); n = len(AV); thin = np.isin(AK, [K['glow'], K['shade'], K['candle'], K['glassy']]); hard = AT[~thin[AT[:, 0]]]; albedo = np.where(np.isin(AK, [K['velvet']])[:, None], np.array([.42, .03, .025]), AC); albedo = np.where((AK == K['picture'])[:, None], .22, albedo); albedo = np.where((AK == K['lino'])[:, None], albedo * 1.3, albedo)
HOUSE, STAGE, CURT = slice(0, 3), 3, 4; lamps = J['lamps']; scene = None
def go():
    global scene
    if scene is None:
        from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; scene = rs.EmbreeScene(); TriangleMesh(scene, AV[hard].astype('f4'))
    return scene
def clear(o, d, far): return go().run(o.astype('f4'), d.astype('f4'), dists=far.astype('f4'), query='OCCLUDED') == -1
def direct(a):
    lo, hi = a; rs = np.random.RandomState(lo); P, Nn = AV[lo:hi], AN[lo:hi]; two = np.isin(AK[lo:hi], [K['velvet'], K['linen']]); E = np.zeros((hi - lo, 5)); D = np.zeros((hi - lo, 3))
    for l in lamps + [dict(p=[-60, 900, 420], c=[1, 1, 1], i=.55, r=380, of='stage')]:
        S = 6; ch = dict(house=HOUSE, stage=STAGE, curtain=CURT)[l['of']]; c = np.array(l['c']) if l['of'] == 'house' else 1.
        for _ in range(S):
            q = np.array(l['p']) + unit(rs.normal(size=(hi - lo, 3))) * l['r'] * rs.rand(hi - lo, 1) ** (1 / 3); d = q - P; r = np.linalg.norm(d, axis=1); d /= r[:, None]; cos = (d * Nn).sum(1); cos = np.maximum(cos, 0); m = r / 1000; e = l['i'] * cos / (m * m + .003)
            if 'down' in l: e *= 1.25 * soft(.05, .75, -(d @ unit(np.array(l['down'], float))) if False else (-d) @ unit(np.array(l['down'], float)))
            k = np.where(e > 6e-4)[0]
            if len(k): vis = clear(P[k] + Nn[k] * 2.5, d[k], np.maximum(1, r[k] - l['r'] - 12)); e[k] *= vis; e[e <= 6e-4] = 0; E[:, ch] += (e[:, None] * c if l['of'] == 'house' else e) / S; D += d * (e * (1 if l['of'] == 'house' else .6) / S)[:, None]
    return E, D
def gather(a):
    lo, hi, B, seed = a; rs = np.random.RandomState(seed + lo); P, Nn = AV[lo:hi], AN[lo:hi]; m = hi - lo; E = np.zeros((m, 5)); D = np.zeros((m, 3)); ao = np.zeros(m); near = np.zeros(m); t = unit(np.cross(Nn, np.where(np.abs(Nn[:, :1]) > .9, [[0, 1., 0]], [[1., 0, 0]]))); b = np.cross(Nn, t); turn = rs.rand(m, 2); h = AV[hard]
    for i in range(RAYS):
        u, v = (np.array([(i + .5) / RAYS, i * .6180339887]) + turn) .T % 1; r = np.sqrt(u); f = v * 6.2831853; d = t * (r * np.cos(f))[:, None] + b * (r * np.sin(f))[:, None] + Nn * np.sqrt(1 - u)[:, None]; o = P + Nn * 2.5; hit = go().run(o.astype('f4'), d.astype('f4'), query='DISTANCE', output=1) if False else go().run(o.astype('f4'), d.astype('f4'), output=1); id_ = hit['primID']; dist = np.where(id_ >= 0, hit['tfar'], 1e9); g = id_ >= 0; q = np.zeros((m, 5)); q[g] = B[id_[g]]; ao += soft(40, 700, dist); near += dist < 45; E += q; D += d * (q[:, :3].mean(1) + .6 * q[:, 3] + .3 * q[:, 4])[:, None]
    return E / RAYS, D / RAYS, ao / RAYS, near / RAYS
if __name__ == '__main__':
    import time; t0 = time.time(); step = 6000; jobs = [(a, min(n, a + step)) for a in range(0, n, step)]; pool = mp.Pool(int(os.environ.get('JOBS', 8))); r = pool.map(direct, jobs, 1); E = np.concatenate([x[0] for x in r]); D = np.concatenate([x[1] for x in r]); print(n, 'points', len(hard), 'triangles; direct', round(time.time() - t0), 's', flush=True)
    al = np.c_[albedo, albedo.mean(1), albedo @ [.8, .15, .05]]; pool_ = np.hypot(AV[:, 0], AV[:, 2] - 450) / 1300; own = np.zeros((n, 5)); own[AK == K['stage'], 3] = 1.5 * np.exp(-pool_[AK == K['stage']] ** 2 * 1.2); total = E.copy(); last = E; Dd = D
    for bounce in range(2):
        B = ((last * al) + (own if bounce == 0 else 0))[hard].mean(1); r = pool.map(gather, [(a, b, B, bounce * 7919) for a, b in jobs], 1); e = np.concatenate([x[0] for x in r]); Dd = Dd + np.concatenate([x[1] for x in r]); 
        if bounce == 0: ao = np.concatenate([x[2] for x in r]); near = np.concatenate([x[3] for x in r])
        total += e; last = e; print('bounce', bounce, round(time.time() - t0), 's', flush=True)
    edges = np.r_[AT[:, :2], AT[:, 1:], AT[:, [0, 2]]]; A = sp.coo_matrix((np.ones(len(edges) * 2), (np.r_[edges[:, 0], edges[:, 1]], np.r_[edges[:, 1], edges[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; buried = near > .8; full = np.c_[total, Dd, ao]
    for _ in range(12): # what lies against something else takes its light from beside it
        good = (~buried).astype(float); w = A @ good; s = A @ (full * good[:, None]); m = buried & (w > 0); full[m] = s[m] / w[m, None]; buried &= ~m
    deg = np.maximum(1, np.asarray(A.sum(1)).ravel()); keep = np.isin(AK, [K['skin'], K['cloth'], K['silk'], K['hair']]); mixk = np.where(keep, .35, .2)[:, None]; full = full * (1 - mixk) + (A @ full) / deg[:, None] * mixk; np.save(W_ + 'light.npy', full.astype('f4')); json.dump(off, open(W_ + 'off.json', 'w')); print('house', np.percentile(full[:, 0], [50, 90, 99, 100]).round(3), 'stage', np.percentile(full[:, 3], [50, 90, 99, 100]).round(3), 'curtain', np.percentile(full[:, 4], [50, 90, 99, 100]).round(3))
    # --- packed: every row by itself, as differences, the low bytes first. src/scene/club.ts reads it the same way
    root = lambda x, most: np.clip(np.round(np.sqrt(np.clip(x, 0, most) / most) * 255), 0, 255).astype('u1'); byte = lambda x: np.clip(np.round(x), -127, 127).astype('i1'); chunks, info = [], {}
    def put(name, a): a = np.asarray(a); a = a.reshape(len(a), -1); raw = b''
    def put(name, a):
        a = np.asarray(a); a = a.reshape(len(a), -1); raw = []
        for c in a.T: u = np.diff(c.astype('i8'), prepend=0); w = a.dtype.itemsize; u = (u & ((1 << 8 * w) - 1)).astype({1: 'u1', 2: '<u2', 4: '<u4'}[w]); raw.append(u.tobytes() if w == 1 else u.view('u1').reshape(-1, w).T.tobytes())
        info[name] = dict(at=sum(map(len, chunks)), n=len(a), of=a.shape[1], bytes=a.dtype.itemsize); chunks.append(b''.join(raw))
    def light(a, b): f = full[a:b]; l = np.maximum(1e-5, f[:, :3].mean(1) + .6 * f[:, 3] + .3 * f[:, 4]); d = f[:, 5:8] / l[:, None]; return np.c_[root(f[:, 0], 4), root(f[:, 1], 4), root(f[:, 2], 4), root(f[:, 3], 2), root(f[:, 4], 2), np.round(np.clip(f[:, 8], 0, 1) * 255)].astype('u1'), byte(d * 127)
    srgb = lambda c: np.clip(np.round(np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055) * 255), 0, 255).astype('u1')
    m = off[1] if len(off) > 1 else n; put('p', np.round(V * 4).astype('<i2')); put('n', byte(unit(N) * 127)); put('uv', np.round(UV * np.where((KD == K['picture'])[:, None], 2000, 2)).clip(-32767, 32767).astype('<i2')); put('c', srgb(np.clip(C, 0, 1))); put('k', np.c_[KD, np.round(TAG[:, 2] * 127).clip(0, 255), np.round(TAG[:, 3] * 40).clip(0, 255)].astype('u1')); l, d = light(0, len(V)); put('l', l); put('d', d); put('i', T.ravel().astype('<u4'))
    span = [[int(np.searchsorted(G, g)), int(np.searchsorted(G, g, 'right')), int(np.searchsorted(TG, g)) * 3, int(np.searchsorted(TG, g, 'right')) * 3] for g in range(len(names))]
    for w in lib: p = who[w]; put('p:' + w, np.round(p['v'] * 16).clip(-32767, 32767).astype('<i2')); put('n:' + w, byte(unit(p['n']) * 127)); put('c:' + w, srgb(p['c'])); put('k:' + w, p['k'].astype('u1')); put('i:' + w, p['t'].ravel().astype('<u4'))
    for i, p in enumerate(J['people']): l, d = light(off[i + 1], off[i + 1] + len(who[p['who']]['v'])); put(f'l:{i}', l); put(f'd:{i}', d)
    os.makedirs(OUT, exist_ok=True); head = json.dumps(dict(names=names, span=span, info=info, people=[dict(p, at=[round(x, 1) for x in p['at']], turn=round(p['turn'], 4)) for p in J['people']], sparks=[dict(s, p=[round(x) for x in s['p']], s=round(s['s'], 1)) for s in J['sparks']], room=R), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); raw = struct.pack('<I', len(head)) + head + b''.join(chunks); z = gzip.compress(raw, 9, mtime=0); open(OUT + 'room.bin', 'wb').write(z); print(len(raw), '->', len(z), 'bytes;', {k: 0 for k in []}, round(time.time() - t0), 's'); big = sorted(((len(gzip.compress(c, 6)), k) for c, k in zip(chunks, info)), reverse=True)[:12]; print(big)
