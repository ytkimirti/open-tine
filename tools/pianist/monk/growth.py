"""Where his beard grows, as places on the plain face (centimetres). Used for the hairs (hair.py) and for the shade of the skin under them (skin.py)."""
from common import *; import json, pickle, shapely, shapely.geometry as sg
ix = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../fit/corr.json'))['idx']; MV = pickle.load(open(WORK + 'ict.pkl', 'rb'))['v'].astype('f8'); lip = sg.Polygon([MV[ix[i]][:2] for i in (61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185)]).buffer(0); shapely.prepare(lip)
offlip = lambda m: np.where(m[:, 2] > 7, shapely.distance(lip, shapely.points(m[:, :2])), 9.)
tash = lambda m: soft(.05, .22, offlip(m)) * soft(-1.15, -1.55, m[:, 1] + .09 * np.abs(m[:, 0])) * soft(-5.2, -3.9, m[:, 1]) * np.where(m[:, 1] > -3.0, soft(3.15, 2.2, np.abs(m[:, 0])), soft(2.55, 2.8, np.abs(m[:, 0])) * soft(3.6, 3.1, np.abs(m[:, 0])) * .55) * (.15 + .85 * soft(.10, .75, np.abs(m[:, 0]))) * (m[:, 2] > 7.5)
patch = lambda m: soft(.12, .30, offlip(m)) * soft(1.15, .55, np.abs(m[:, 0])) * soft(-4.5, -4.8, m[:, 1]) * soft(-6.6, -6.0, m[:, 1]) * (m[:, 2] > 8)
chin = lambda m: soft(4.2, 2.9, np.abs(m[:, 0]) + .25 * soft(8.5, 5, m[:, 2]) * 2) * soft(-5.75, -6.5, m[:, 1] + .10 * np.abs(m[:, 0])) * soft(-9.6, -8.8, m[:, 1]) * (m[:, 2] > 4.6)
def cheek(m):
    x, y, z = np.abs(m[:, 0]), m[:, 1], m[:, 2]; up = np.interp(z, [1.5, 3, 4.5, 6, 7.5, 9, 10], [1.6, 1.5, .5, -1.7, -3.1, -4.2, -5.0]); return soft(.25, -1.0, y - up) * np.maximum(soft(2.9, 3.9, x), soft(1.8, 2.8, x) * soft(-5.3, -6.4, y)) * soft(-10.2, -8.6, y) * soft(1.2, 2.4, z) * soft(.25, .5, offlip(m))
