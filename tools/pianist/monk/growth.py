"""Where his beard grows, as places on the plain face (centimetres). Used for the hairs (hair.py) and for the shade of the skin under them (skin.py)."""
from common import *; import json, pickle, shapely, shapely.geometry as sg
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); lip = sg.Polygon([MV[ix[i]][:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]).buffer(0); shapely.prepare(lip)
offlip = lambda m: np.where(m[:, 2] > 7, shapely.distance(lip, shapely.points(m[:, :2])), 9.)
tash = lambda m: soft(.05, .22, offlip(m)) * soft(-.90, -1.40, m[:, 1] + .09 * np.abs(m[:, 0])) * soft(-7.2, -5.6, m[:, 1]) * np.where(m[:, 1] > -3.0, soft(3.15, 2.2, np.abs(m[:, 0])), soft(2.55, 2.8, np.abs(m[:, 0])) * soft(3.9, 3.2, np.abs(m[:, 0])) * .95) * (.15 + .85 * soft(.10, .75, np.abs(m[:, 0]))) * (m[:, 2] > 7.5)
patch = lambda m: soft(.12, .30, offlip(m)) * soft(1.7, .70, np.abs(m[:, 0])) * soft(-4.5, -4.8, m[:, 1]) * soft(-6.6, -6.0, m[:, 1]) * (m[:, 2] > 8)
chin = lambda m: soft(4.2, 2.9, np.abs(m[:, 0]) + .25 * soft(8.5, 5, m[:, 2]) * 2) * (.42 * soft(-4.9, -5.5, m[:, 1]) + .58 * soft(-5.3, -6.3, m[:, 1] + .12 * np.abs(m[:, 0]))) * soft(-9.6, -8.8, m[:, 1]) * soft(4.8, 7.6, m[:, 2])
def cheek(m):
    x, y, z = np.abs(m[:, 0]), m[:, 1], m[:, 2]; up = np.interp(z, [1.5, 3, 4.5, 6, 7.5, 9, 10], [1.9, 1.9, 1.1, -.9, -2.5, -3.7, -4.7]); return soft(.45, -1.7, y - up) ** 1.3 * np.maximum(soft(2.9, 3.9, x), soft(1.8, 2.8, x) * soft(-5.3, -6.4, y)) * soft(-9.3, -8.1, y) * soft(.9, 1.9, z) * soft(.25, .5, offlip(m))
# his brows, from the nose outwards on his left: lower and upper edge. Broad and nearly straight
BROW = np.array([[(1.15, 4.80, 10.3), (2.5, 5.06, 10.1), (3.9, 5.14, 9.8), (5.1, 4.96, 9.1), (5.9, 4.55, 8.1)], [(1.25, 5.62, 10.6), (2.6, 5.90, 10.3), (4.0, 5.90, 9.8), (5.2, 5.52, 8.9), (6.0, 4.85, 7.9)]])
