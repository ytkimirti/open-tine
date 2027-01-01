"""Carries marks on a photograph over to the head, through the camera and the expression found for it."""
import sys, os; _a = sys.argv; sys.argv = sys.argv[:1]; _h = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _h); import fit as _f, pickle, numpy as np; from ras import _ras; sys.argv = _a
_D = pickle.load(open(_f.WORK + 'free.pkl', 'rb')); _X = _D['x']; _seen = {}
def face_of(n): """his face in that photograph, the whole mesh"""; p = _X[_f.NI + _f.N.index(n) * _f.NV:][:_f.NV]; return _D['V'] + np.tensordot(p[7:], _f.EXS, 1)
def expression(n): p = _X[_f.NI + _f.N.index(n) * _f.NV:][:_f.NV]; return np.tensordot(p[7:], _f.EXS, 1)
def screen(n, X=None): p = _X[_f.NI + _f.N.index(n) * _f.NV:][:_f.NV]; U, C = _f.cam(p, face_of(n) if X is None else X); return U, np.exp(p[6]) * 100 - C[:, 2], C
def on_face(n, pts):
    """for points on the photograph: the three mesh points round each, and how much of each. Those beside the face go to its nearest edge"""
    if n not in _seen: U, z, _ = screen(n); h, w = _f.size[n][:2]; _, t, b = _ras(np.c_[U, z].astype('f8'), _f.T.astype('i4'), h, w); _seen[n] = (t, b, np.argwhere(t >= 0))
    t, b, on = _seen[n]; I, B = [], []
    for x, y in pts:
        r, c = int(round(y)), int(round(x))
        if not (0 <= r < t.shape[0] and 0 <= c < t.shape[1]) or t[r, c] < 0: r, c = on[np.argmin(((on - [y, x]) ** 2).sum(1))]
        I.append(_f.T[t[r, c]]); B.append(b[r, c])
    return np.array(I), np.array(B, float)
def smooth(pts, step=3.):
    """a curve through the points, every `step` pixels"""
    from scipy.interpolate import CubicSpline; p = np.array(pts, float); u = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; return CubicSpline(u, p)(np.linspace(0, u[-1], max(8, int(u[-1] / step))))
