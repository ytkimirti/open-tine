"""Writes static/upright/piano.bin from the upright of OpenPiano (github.com/qiao/openpiano, MIT), see README.md.

blender -b --factory-startup --python-exit-code 1 --python tools/upright/export.py -- <openpiano>/art/instrument static/upright/piano.bin

Their scripts build the piano part by part. This runs them as they are, except that the keys get the widths and heights of the grand's here, so that the same hands play both.
Every part keeps its name, its finish and the light its place lets through. Millimetres as in src/string/parts.ts: x along the keys, y up, z towards the player.
"""
import gzip, json, struct, sys
import bpy
import numpy as np
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
sys.path.insert(0, SRC)
import geometry, keyboard as kb, action, case
from finishes import materials
from geometry import Parts, Vector
from mathutils.geometry import normal as newell, tessellate_polygon

# The keyboard of src/string/parts.ts.
SHARP = 10.9
kb.STEP, kb.HALF, kb.HEAD, kb.BLACK_WIDTH = 23.56, 26 * 23.56, 50.4, SHARP
kb.BLACK_OFFSET = {1: -2.5, 3: 2.5, 6: -3, 8: 0, 10: 3}
ebony = kb.ebony
def slim(k, x):
    n = len(k.points); kb.BLACK_WIDTH = 12.3; ebony(k, x); kb.BLACK_WIDTH = SHARP
    for p in k.points[n:]:
        c = k.origin.x + x; p.x = c + (p.x - c) * SHARP / 12.3
        if p.z > 0: p.z *= 11.6 / 12.55
kb.ebony = slim

# Names, in the order in which each function makes its parts.
NAMES = {
    'slim': ['Key cap', 'Key'], 'natural': ['Key cap', 'Key cap', 'Key'],
    'tail': ['Key', 'Key', 'Key', 'Balance hole', 'Balance hole', 'Balance hole', 'Balance pin', 'Capstan', 'Capstan', 'Capstan', 'Capstan'],
    'wippen': ['Wippen', 'Wippen felt', 'Wippen felt', 'Backcheck', 'Backcheck felt', 'Backcheck leather', 'Backcheck wire', 'Bridle strap', 'Bridle strap', 'Bridle wire', 'Jack', 'Jack pin', 'Jack'],
    'hammer': ['Hammer butt', 'Hammer butt', 'Hammer shank', 'Catcher', 'Catcher', 'Catcher leather', 'Hammer pin', 'Hammer core', 'Hammer underfelt', 'Hammer felt'],
    'make_action': ['Wippen flange', 'Butt cushion', 'Let-off screw', 'Jack spring', 'Damper wire', 'Damper head', 'Damper felt'],
}
STILL, KEY, WIPPEN, HAMMER, DAMPER = range(5)
RIDES = {'Jack spring': WIPPEN, 'Damper wire': DAMPER, 'Damper head': DAMPER, 'Damper felt': DAMPER}
pieces, now, mode = [], {'fn': None, 'n': 0, 'key': -1}, {'group': '', 'sides': 99}
append, lathe = Parts.append, Parts.lathe
def note(self, mat, pivot, geom, rot=geometry.XYZ):
    base, polys = len(self.points), len(self.polys); append(self, mat, pivot, geom, rot)
    f = sys._getframe(1)
    while f and f.f_code.co_name not in NAMES and f.f_code.co_filename.endswith('geometry.py'): f = f.f_back
    fn = f.f_code.co_name; key = -1; name = mode['group']
    if fn in ('ebony',): fn = 'slim'
    if fn in NAMES:
        key = f.f_locals['i'] if fn in ('tail', 'make_action') else self.index
        if (fn, key) != (now['fn'], now['key']): now.update(fn=fn, key=key, n=0)
        name = NAMES[fn][now['n']]; now['n'] += 1
    pieces.append(dict(of=self, name=name, group=mode['group'], mat=mat, key=key, on=RIDES.get(name, self.tag if key >= 0 else STILL), v=(base, len(self.points)), p=(polys, len(self.polys))))
Parts.append = note

mode['group'] = 'keys'; built = [*kb.make_keyboard()]
mode['group'] = 'action'
rails = action.rails
def fixed(s): mode['group'] = 'rails'; rails(s); mode['group'] = 'action'
action.rails = fixed; built += action.make_action()
shell = Parts('Cabinet')
def cabinet(s):  # the lid goes to a group of its own: everything that hangs on its hinge
    mode['group'] = 'case'; n = len(pieces); case.cabinet(s)
    for p in pieces[n:]:
        lo = min(q.z for q in s.points[p['v'][0]:p['v'][1]])
        if lo > 535: p['group'] = p['name'] = 'lid'
cabinet(shell); mode['group'] = 'plate'; case.iron_frame(shell); built.append(shell)
# One tuning pin and the places of all of them; the page draws the wires itself, since they swing.
wires = []
class Strings(Parts):
    n = 0
    def rod(self, mat, a, b, radius, sides=12, bevel=0):
        if mat in ('copper', 'wire'): wires.append((mat, tuple(a), tuple(b), radius)); return
        super().rod(mat, a, b, radius, sides, bevel)
pins = Strings('Pins'); mode['group'] = 'pin'; n = len(pieces); case.strings(pins); one = pieces[n:n + 7]; del pieces[n:]
assert len(wires) % 2 == 0 and [p['mat'] for p in one] == ['capstan', 'pin', 'rod', 'rod', 'rod', 'rod', 'iron'], [p['mat'] for p in one]
top = Vector(wires[1][2]); pieces += one
ends = [(m, a, b, r, wires[i + 1][2]) for i, (m, a, b, r) in enumerate(wires) if i % 2 == 0]
# A slice of every rail, as wide as one key is given room, for the view of a single key.
W = 34
class Slice(Parts):
    def box(self, mat, pos, size, *a, **k):
        if size[0] > 1200: super().box(mat, (0, *pos[1:]), (W, *size[1:]), *a, **k)
    def rod(self, mat, a, b, *r, **k):
        if abs(b[0] - a[0]) > 1200: super().rod(mat, (-W / 2, *a[1:]), (W / 2, *b[1:]), *r, **k)
    def lathe(self, mat, pos, *a, **k):
        if abs(pos[0]) == W / 2: super().lathe(mat, pos, *a, **k)
    def shape(self, *a, **k): pass
cut = Slice('Slice'); mode['group'] = 'slice'; n = len(pieces); rails(cut); sl = pieces[n:]
SLICE = ['Wippen rail', 'Wippen rail', 'Damper spring rail', 'Let-off rail', 'Butt rail', 'Hammer rail', 'Hammer rail', 'Hammer rail', 'Hammer rail', 'Hammer rail', 'Hammer rail', 'Top rail', 'Top rail', 'Top rail', 'Top rail', 'Top rail']
assert len(sl) == len(SLICE), [(p['mat']) for p in sl]
for p, s in zip(sl, SLICE): p['name'] = s
Parts.box(cut, 'walnut', (0, 215, -46), (W, 350, 20), 1.2); pieces[-1]['name'] = 'Keybed'

lib = materials()
def look(mat):
    i = next(n for n in lib[mat].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
    return [round(v, 4) for v in lib[mat].diffuse_color[:3]] + [round(i[k].default_value, 3) for k in ('Roughness', 'Metallic', 'Coat Weight')]

# How much of the room each point sees, with everything at rest in its place.
objs = {}
for p in built: objs[id(p)] = p.build(lib)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.device = 'CPU'
s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = .07
s.render.bake.target = 'VERTEX_COLORS'
open_ = {}
for p in built:
    o = objs[id(p)]; m = o.data; a = m.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); m.color_attributes.active_color = a
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    c = np.empty(len(m.vertices) * 4, np.float32); m.color_attributes['ao'].data.foreach_get('color', c); open_[id(p)] = c[::4]
    print('light', p.name, len(c) // 4, float(c[::4].mean()), flush=True)

names, mats, groups = [], [], []
def ix(l, v):
    if v not in l: l.append(v)
    return l.index(v)
chunks, P, N, A, I = [], [], [], [], []
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); q = n[:, :2].copy(); low = n[:, 2] < 0
    q[low] = (1 - np.abs(n[low][:, ::-1][:, 1:])) * np.where(n[low][:, :2] >= 0, 1, -1); return np.rint(q * 127).astype(np.int8)
def corners(points, q):
    """A face as triangles. Those of the cheeks have a corner that points inwards, so a plain fan will not do."""
    if len(q) < 5: return [(q[0], q[k], q[k + 1]) for k in range(1, len(q) - 1)]
    at = [Vector(points[i]) for i in q]; out = newell(at); tri = []
    for a, b, c in tessellate_polygon([at]):
        if (at[b] - at[a]).cross(at[c] - at[a]).dot(out) < 0: b, c = c, b
        tri.append((q[a], q[b], q[c]))
    return tri
pieces.sort(key=lambda p: (p['group'], p['key']))
for p in pieces:
    of, (a, b), (c, d) = p['of'], p['v'], p['p']; v = np.array(of.points[a:b], np.float32); nm = np.array(of.normals[a:b], np.float32)
    if p['group'] == 'pin': v = v - np.array([top.x, 0, top.z], np.float32)
    v = np.stack([v[:, 0], v[:, 2] + 50, 554 - v[:, 1]], 1) if p['group'] != 'pin' else np.stack([v[:, 0], v[:, 2], 554 - v[:, 1]], 1)
    nm = np.stack([nm[:, 0], nm[:, 2], -nm[:, 1]], 1); ao = open_.get(id(of)); ao = ao[a:b] if ao is not None else np.ones(b - a)
    tri = [t for q in of.polys[c:d] for t in corners(of.points, q)]; t = np.array(tri, np.int32).ravel() - a
    assert np.abs(v).max() < 1000 and b - a < 65536, (p['name'], np.abs(v).max())
    chunks.append([ix(names, p['name']), ix(groups, p['group']), ix(mats, p['mat']), p['on'], p['key'], b - a, len(t)])
    P.append(np.rint(v * 32).astype('<i2')); N.append(octa(nm)); A.append(np.clip(np.rint(ao * 255), 0, 255).astype(np.uint8)); I.append(np.diff(t, prepend=0).astype('<i2'))
P, N, A, I = map(np.concatenate, (P, N, A, I))
wire = lambda q: [round(q[0], 2), round(q[2] + 50, 2), round(554 - q[1], 2)]
order = [[] for _ in range(88)]; keys = [(i, k) for i in range(88) for k in range(1 if i < 7 else 2 if i < kb.BREAKS[0] else 3)]
assert len(keys) == len(ends)
for (i, k), (m, a, b, r, e) in zip(keys, ends): order[i].append([wire(a), wire(b), wire(e), round(r, 3)])
head = json.dumps(dict(names=names, groups=groups, finishes={m: look(m) for m in mats}, order=mats, chunks=chunks, lanes=[k['action'] for k in kb.keys()], strings=order), separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
split = lambda x: x.view(np.uint8).reshape(-1, 2).T.tobytes()  # low bytes, then high ones: they pack better
raw = struct.pack('<III', len(head), len(P), len(I)) + head + b''.join(split(np.ascontiguousarray(P[:, k])) for k in range(3)) + N[:, 0].tobytes() + N[:, 1].tobytes() + A.tobytes() + split(I)
open(OUT, 'wb').write(gzip.compress(raw, 9, mtime=0))
print('points', len(P), 'triangles', len(I) // 3, 'bytes', len(gzip.compress(raw, 9)))
