"""Cuts the knit shirt and the jeans round the standing body: what lies so and so far off it, opened where a tailor opens it, in even triangles, and where on its pattern every point is. -> cut.npz"""
import sys; from sheet import *; import body as bd; from scipy.spatial import cKDTree
d = np.load(WORK + 'body.npz'); V0 = d['V0'].astype(float); F = d['F']; T = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; name = list(d['name']); W = d['W']; A0 = d['A0']; at = lambda b: A0[name.index(b)]; EDGE, FINE = 7.5, 5.4  # of the jeans, and of the shirt: knit lies in smaller folds
o = V0.min(0) - 80 + np.array([.123, .217, .331]); n = np.ceil((V0.max(0) + 80 - o) / H).astype(int); G = nd.binary_closing(fill(V0, T.astype(np.int64), o, H, n).astype(bool), iterations=2); 
for t_ in d['scan']: a_, c_ = t_.shape[:2]; i_ = np.arange(a_ * c_).reshape(a_, c_)[:-1].ravel(); j_ = i_ + np.where(i_ % c_ == c_ - 1, 1 - c_, 1); TT_ = np.r_[np.c_[i_, j_, i_ + c_], np.c_[j_, j_ + c_, i_ + c_], [(0, q, q + 1) for q in range(1, c_ - 1)], [((a_ - 1) * c_, (a_ - 1) * c_ + q + 1, (a_ - 1) * c_ + q) for q in range(1, c_ - 1)]]; G |= fill(t_.reshape(-1, 3), TT_.astype(np.int64), o, H, n).astype(bool)
X, Y, Z = np.meshgrid(*[o[k] + H * np.arange(n[k]) for k in range(3)], indexing='ij')
crotch = V0[(np.abs(V0[:, 0]) < 12) & (V0[:, 1] > 600) & (V0[:, 1] < 1000), 1].min(); HIP = bd.MID; C7 = at('neck01'); sh = {s: at('upperarm01.' + s) for s in 'LR'}; BELT = HIP[1] + 100; print('crotch', crotch.round(), 'belt', BELT.round(), 'hip', HIP.round(), 'neck', C7.round(), 'spine01', at('spine01').round(), 'ankle', at('foot.R').round())
# ---- shirt
arm = np.zeros(X.shape); wr = np.zeros(X.shape); el = np.zeros(X.shape); along = {}
for s, m in (('L', -1), ('R', 1)):
    a = sh[s]; e = at('lowerarm01.' + s); w = d['wrist0'][0 if s == 'L' else 1]; q = ((X - a[0]) * (e - a)[0] + (Y - a[1]) * (e - a)[1] + (Z - a[2]) * (e - a)[2]) / ((e - a) @ (e - a)); k_ = np.clip(q, 0, 2.2); far = np.sqrt(sum((C_ - a[k] - k_ * (e - a)[k]) ** 2 for k, C_ in enumerate((X, Y, Z)))); arm = np.maximum(arm, soft(.05, .5, q) * (X * m > 0) * soft(125, 90, far)); along[s] = (a, e, w); u = unit(w - e); t = (X - e[0]) * u[0] + (Y - e[1]) * u[1] + (Z - e[2]) * u[2]; wr = np.maximum(wr, soft(60, 230, t) * (X * m > 0) * (arm > .5)); el = np.maximum(el, np.exp(-(t / 75) ** 2) * (X * m > 0) * (arm > .5))
g = G & (Y > HIP[1] - 30) & (Y < C7[1] + 60); trunk = g & (arm < .1) & (np.abs(X) < 230) & (Y < C7[1] - 35); g |= bridged(trunk, 45) & (Y < C7[1] - 40); S = nd.gaussian_filter(sdf(g), 1.6)
low = soft(HIP[1] + 330, HIP[1] + 150, Y); off = (6. + 4.5 * low * soft(BELT - 10, BELT + 45, Y)) * (1 - arm) + arm * (5.0 + 2.6 * el - 2.2 * wr); off = off - 2 * soft(BELT + 30, BELT, Y); sv, sf = shell(S - off, FINE, o)
NB, NU = C7 + [0, -8, -18], unit(np.array([0, 1, -.40]))  # the collar is sewn on round here: high behind, low in front
def body_hem(p): return np.where(np.abs(p[:, 0]) < 215, p[:, 1] - (BELT - 34), 1.)
def neck(p): q = p - NB; h = q @ NU; r = np.hypot(q[:, 0], q @ np.cross(NU, [1, 0, 0])); return np.where(r < 130, -h, 1.)
def cuffs(p):
    c = np.full(len(p), 1e3)
    for s, m in (('L', -1), ('R', 1)): a, e, w = along[s]; u = unit(w - e); c = np.where(p[:, 0] * m > 250, -10 - (p - w) @ u, c)
    return c
OPEN = C7[1] - 205.  # the front is open down to here
def vee(p): w_ = 27 * np.clip((p[:, 1] - OPEN) / (C7[1] - 75 - OPEN), 0, 1.3) ** .85; return np.where((p[:, 2] < C7[2] - 30) & (p[:, 1] > OPEN - 1), np.abs(p[:, 0]) - w_, 1.)
for g_ in (body_hem, cuffs, neck, vee): sv, sf = snip(sv, sf, g_)
sv, sf = tidy(sv, sf, FINE)
# ---- jeans: close at hips and thighs, falling straight from the middle of the thigh and wide at the hem
g = G & (Y < BELT + 70) & (np.abs(X) < 300)
for m in (1, -1): g |= bridged(g & (X * m > 0) & (Y < crotch - 10), 60) & (X * m > 0)
g |= bridged(g & (Y > crotch - 20), 55) & (Y > crotch + 10); S = nd.gaussian_filter(sdf(g), 2.2); kn, an = at('lowerleg01.R'), at('foot.R'); hj = at('upperleg01.R')
yy = np.array([-50, an[1] - 72, an[1] + 90, kn[1] - 150, kn[1] - 20, kn[1] + 120, crotch - 60]); rr = np.array([93., 90, 86, 80, 77.5, 78, 60]); axx = np.array([an[0], an[0], an[0], (an[0] + kn[0]) / 2, kn[0], (kn[0] * 2 + hj[0]) / 3, hj[0] * .9]); axz = np.array([an[2] - 14, an[2] - 14, an[2] - 2, (an[2] + kn[2]) / 2, kn[2], (kn[2] + HIP[2]) / 2, HIP[2] - 10])
q = Y[0, :, 0]; r_, ax_, az_ = (np.interp(q, yy, a)[None, :, None] for a in (rr, axx, axz)); tube = np.minimum(np.hypot(X - ax_, (Z - az_) * .93), np.hypot(X + ax_, (Z - az_) * .93)) - r_; tube = np.where(Y < crotch - 30, tube, tube + (Y - crotch + 30) * .6)
off = 6.5 + 5 * soft(crotch + 60, crotch - 140, Y); phi = np.minimum(S - off, tube); phi = nd.gaussian_filter(phi, 1.4); phi = np.where(Y < crotch - 8, np.maximum(phi, 2.6 - np.abs(X)), phi); jv, jf = shell(phi, EDGE, o); HEM = an[1] - 44
jv, jf = snip(jv, jf, lambda p: BELT + 24 - p[:, 1]); jv, jf = snip(jv, jf, lambda p: p[:, 1] - HEM - .36 * (an[2] - p[:, 2])); jv, jf = tidy(jv, jf, EDGE)
# ---- how each point goes along with the body before the cloth hangs by itself
tree = cKDTree(V0); out = {}
def weigh(v, no=()):
    U = W.copy(); U[:, [name.index(b) for b in no]] = 0; ok = U.sum(1) > .3; U = U / np.maximum(U.sum(1, keepdims=True), 1e-9); tr = cKDTree(V0[ok]); dd, i = tr.query(v, k=14); w = 1 / (dd + 5) ** 2; w /= w.sum(1, keepdims=True); return np.einsum('vk,vkb->vb', w, U[ok][i]).astype('f4')
arms = [b for b in name if 'arm' in b]; legs = lambda s: [b for b in name if ('leg' in b or 'foot' in b) and b.endswith(s)]
jw = np.where((jv[:, 0] < 0)[:, None], weigh(jv, arms + legs('R')), weigh(jv, arms + legs('L'))); mixed = soft(22, 0, np.abs(jv[:, 0])) * soft(crotch - 20, crotch + 20, jv[:, 1]); jw = jw * (1 - mixed[:, None] * .5) + (jw * 0 + weigh(jv, arms)) * mixed[:, None] * .5; foot = [name.index('foot.' + s) for s in 'LR']; shin = [name.index('lowerleg01.' + s) for s in 'LR']; jw[:, shin] += jw[:, foot]; jw[:, foot] = 0
sw = weigh(sv)
# ---- where on the pattern: round from a seam, and up
def round_(v, f, side, axis, y, ring=160):
    """how far round each point is from the seam at the side, mm along the cloth at its height. side: unit direction of the seam from the axis, by height; axis(y): the middle"""
    c = axis(y); a = np.arctan2(v[:, 2] - c[:, 1], (v[:, 0] - c[:, 0]) * side); ys = np.arange(y.min() - 1, y.max() + 12, 10.); TH = np.linspace(-np.pi, np.pi, ring + 1); R_ = np.zeros((len(ys), ring)); rad = np.hypot(v[:, 0] - c[:, 0], v[:, 2] - c[:, 1]); tr = cKDTree(np.c_[y / 14., a * 9]); cen = (TH[1:] + TH[:-1]) / 2
    for k in (-1, 0, 1): pass
    A3 = np.r_[a - 2 * np.pi, a, a + 2 * np.pi]; tr = cKDTree(np.c_[np.tile(y, 3) / 14., A3 * 9]); QY, QA = np.meshgrid(ys, cen, indexing='ij'); dd, i = tr.query(np.c_[QY.ravel() / 14., QA.ravel() * 9], k=8); w = np.exp(-(dd / 1.2) ** 2) + 1e-9; R_ = ((rad[i % len(v)] * w).sum(1) / w.sum(1)).reshape(len(ys), ring); R_ = nd.gaussian_filter(R_, (1.2, 1.), mode=('nearest', 'wrap')); th = 2 * np.pi / ring; dr = (np.roll(R_, -1, 1) - np.roll(R_, 1, 1)) / (2 * th); s = np.cumsum(np.hypot(R_, dr) * th, 1); s = np.c_[np.zeros(len(ys)), s]; s -= s[:, ring // 2][:, None]; iy = np.clip((y - ys[0]) / 10., 0, len(ys) - 1.001); ia = np.clip((a + np.pi) / th, 0, ring - 1e-6); return nd.map_coordinates(s, [iy, ia], order=1), nd.map_coordinates(s, [iy, np.full(len(y), float(ring))], order=1) - nd.map_coordinates(s, [iy, np.zeros(len(y))], order=1)
juv = np.zeros((len(jv), 2)); around_ = np.zeros(len(jv)); top_ = np.array([[hj[0] * .95, HIP[2]]])
for m in (-1, 1):
    k = jv[:, 0] * m > 0; v = jv[k] * [m, 1, 1]; y = v[:, 1]; axis = lambda y: np.c_[np.interp(y, np.r_[yy[:-1], crotch + 40, BELT], np.r_[axx[:-1], hj[0] * .92, 78]), np.interp(y, np.r_[yy[:-1], crotch + 40, BELT], np.r_[axz[:-1], HIP[2], HIP[2] - 5])]; s, c = round_(v, None, 1, axis, y); juv[k] = np.c_[s, y]; around_[k] = c
suv = np.zeros((len(sv), 2)); sleeve = np.zeros(len(sv)); scirc = np.zeros(len(sv)); k = np.ones(len(sv), bool)
for s, m in (('L', -1), ('R', 1)):
    a, e, w = along[s]; ax = unit(e - a); aw = unit(w - e); q = (sv - a) @ ax; sl = (sv[:, 0] * m > 0) & (np.einsum('vb->v', sw[:, [name.index('upperarm01.' + s), name.index('lowerarm01.' + s)]]) > .5); t1 = np.clip(q, None, np.linalg.norm(e - a)); t2 = np.clip((sv - e) @ aw, 0, None); t = t1 + t2; c = np.where((t2 > 0)[:, None], e + aw * t2[:, None], a + ax * q[:, None]); ud = np.array([0, -1., 0]); ud = unit(ud - ax * (ud @ ax)); fr = np.cross(ax, ud) * m; p = sv - c; th = np.arctan2(p @ fr, p @ ud); r = np.linalg.norm(p, axis=1); rm = np.array([np.average(r[sl], weights=np.exp(-((t[sl] - z) / 12) ** 2)) for z in np.linspace(-20, 560, 59)]); R1 = np.interp(t, np.linspace(-20, 560, 59), rm); suv[sl] = np.c_[th * R1, t][sl]; scirc[sl] = (2 * np.pi * R1)[sl]; sleeve[sl] = m
tk = sleeve == 0; v = sv[tk]; s_, c_ = round_(v, None, 1, lambda y: np.c_[np.zeros(len(y)), np.full(len(y), HIP[2] - 15)], v[:, 1]); suv[tk] = np.c_[s_, v[:, 1]]; scirc[tk] = c_
off_ = np.array([0, 0, 972.]); print('shirt', len(sv), len(sf), 'jeans', len(jv), len(jf), 'hem round', around_[jv[:, 1] < HEM + 15].mean().round())
np.savez_compressed(WORK + 'cut.npz', shirt=sv + off_, shirt_t=sf, shirt_w=sw, shirt_uv=suv, shirt_c=scirc, sleeve=sleeve, jeans=jv + off_, jeans_t=jf, jeans_w=jw, jeans_uv=juv, jeans_c=around_, BELT=BELT, HEM=HEM, crotch=crotch, OPEN=OPEN, NB=NB, NU=NU, C7=C7, HIP=HIP, KNEE=kn[1])
