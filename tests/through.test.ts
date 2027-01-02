// Nobody goes through anything: not through the piano, not through what he sits on, and not through himself. Every man is put together whole (whole.ts) and looked at where a song bends him most. INSTRUMENT=reed does the same at the Wurlitzer.
// Each fault says how deep it is and where to see it: open the page with what stands behind it.
import { expect, test } from 'bun:test'; import { existsSync } from 'node:fs'; import * as THREE from 'three'; import { above, LIMBS, Near, piano, Solid, whole, type Kind, type Piece } from './whole.ts'; import { hand, PIANOS } from './sit.ts'; import { balls, unpack, type Track } from '../src/scene/hands.ts'; import { IDS, MEN, type Id } from '../src/scene/men/who.ts';
const root = `${import.meta.dir}/..`, REED = process.env.INSTRUMENT === 'reed', KINDS: Kind[] = REED ? ['reed'] : ['grand', 'upright', 'tine'], HERE = IDS.filter(id => existsSync(`${root}/src/scene/men/${id}.ts`) && existsSync(`${root}/static/${MEN[id].folder}/man.json`)), WORD: Record<Kind, string> = { grand: 'grand', upright: 'upright', tine: 'rhodes', reed: 'wurlitzer' };
/** How deep is too deep, in millimetres. Wood and brass give nothing; leather gives under who sits on it, and so does a body that a forearm lies against, a little. His upper arms are not looked at, they always touch. */
const DEEP = { piano: 9, cushion: 30, seat: 15, arm: +(process.env.ARM ?? 20), self: 17, cloth: 6 };
/** At how many moments: a few that differ most are enough every day, MOMENTS=250 goes through the songs from end to end. */
const MANY = +(process.env.MOMENTS ?? 14);
/** Songs that are in every copy. SONGS=take-lug-p5,clair goes through others; the recordings (take-) are only where they were copied to. */
const SONGS = process.env.SONGS?.split(',') ?? ['clair', 'prelude', 'gymnopedie', 'rest'];
const stored = async (id: string, kind: Kind): Promise<Track> => { const k = kind === 'grand' || kind === 'upright' ? 'string' : kind; return unpack(await Bun.file(id.startsWith('take-') ? `${root}/static/takes/${id.slice(5)}${k === 'string' ? '' : '.' + k}.hands` : `${root}/static/hands/${id}.${k}.hands`).arrayBuffer()); };
/** And `rest`: both hands lie in the lap, where the recordings have them in every long wait. */
const track = async (id: string, kind: Kind) => { if (id !== 'rest') return stored(id, kind); const tr = await stored('gymnopedie', kind), D = tr.dims, LAP = [-150, 5, 886, 0.17, 0.12, 0.2], from = 20 * tr.fps, to = 40 * tr.fps; for (const q of tr.q) for (let f = from - 60; f < to + 60; f++) { const k = Math.min(1, (f - from + 60) / 60, (to + 60 - f) / 60); LAP.forEach((x, d) => { q[f * D + d] += (x - q[f * D + d]) * k; }); } return tr; };
const pianos = new Map<Kind, Solid>(), floor = (k: Kind) => { const [, , ground, from, u] = PIANOS[k]; return (ground - from[1]) / u; }, solid = async (k: Kind) => { let s = pianos.get(k); if (!s) pianos.set(k, s = new Solid(await piano(k), [-480, floor(k) - 12, 60], [480, 420, 1320])); return s; };
type Him = Awaited<ReturnType<typeof whole>>; type Sat = ReturnType<Him['sit']>; type Moment = { tr: Track; song: string; t: number };
/** The moments of some songs at which he sits most differently from all the others: where he is furthest over, lowest, or up on his feet. */
async function moments(s: Sat, kind: Kind, n: number): Promise<Moment[]> {
  const all: (Moment & { at: number[] })[] = []; for (const song of SONGS) { const tr = await track(song, kind), end = tr.frames / tr.fps - 0.5; for (let t = 0.5; t < end; t += Math.max(0.3, end / 500)) { s.at(tr, t); all.push({ tr, song, t, at: ['root', 'spine03', 'neck01', 'head', 'lowerarm01.L', 'lowerarm01.R', 'lowerleg01.L', 'lowerleg01.R', 'foot.L', 'foot.R'].flatMap(b => s.bone(b).toArray()).concat(s.sk.flatMap(k => k.P[0].toArray())) }); } }
  const far = (a: number[], b: number[]) => a.reduce((d, v, i) => d + (v - b[i]) ** 2, 0), some = [all[Math.floor(all.length / 2)]], d = new Float64Array(all.length).fill(Infinity); while (some.length < n) { const last = some[some.length - 1].at; let best = 0; all.forEach((m, i) => { d[i] = Math.min(d[i], far(m.at, last)); if (d[i] > d[best]) best = i; }); some.push(all[best]); } return some;
}
/** Keeps the worst of each fault. */
class Faults { private all = new Map<string, { deep: number; n: number; where: string }>(); constructor(private who: Id, private kind: Kind) {}
  add(what: string, deep: number, m: Moment, X: ArrayLike<number>, i = 0) { const w = this.all.get(what) ?? { deep: 0, n: 0, where: '' }; w.n++; if (deep > w.deep) { w.deep = deep; w.where = `?pianist=${this.who}&piano=${WORD[this.kind]}&piece=${m.song}&t=${m.t.toFixed(1)} at ${[0, 1, 2].map(k => Math.round(X[i * 3 + k])).join()}`; } this.all.set(what, w); }
  /** One or two points are a crease, more are a fault. */ list() { return [...this.all].filter(([, w]) => w.n > 3).sort((a, b) => b[1].deep - a[1].deep).map(([k, w]) => `${k}: ${w.deep.toFixed(0)} mm, ${w.n} points, ${w.where}`); }
}
const men = new Map<Id, Him>(), him = async (id: Id) => { let w = men.get(id); if (!w) men.set(id, w = await whole(id, ((await import(`../src/scene/men/${id}.ts`)) as { man: () => any }).man())); return w; };

for (const id of HERE) for (const kind of KINDS) test(`${MEN[id].name} goes through nothing of the ${kind} and of his seat, and not into the floor`, async () => {
  const w = await him(id), s = w.sit(kind), P = await solid(kind), seat = w.seat(kind), box = new THREE.Box3(); for (const o of seat) { o.g.computeBoundingBox(); box.union(o.g.boundingBox!.clone().applyMatrix4(o.at)); } box.expandByScalar(18); const S = new Solid(seat, box.min.toArray(), box.max.toArray()), bad = new Faults(id, kind), ground = floor(kind), EACH = 3;
  for (const m of await moments(s, kind, MANY)) { s.at(m.tr, m.t); w.pose(s, EACH); for (const o of w.pieces) for (let u = 0; u < o.all.length; u += EACH) { const i = o.all[u], x = o.X[i * 3], y = o.X[i * 3 + 1], z = o.X[i * 3 + 2], a = P.depth(x, y, z), b = S.depth(x, y, z); if (a > DEEP.piano) bad.add(`${o.name} into the piano (${P.name(x, y, z)})`, a, m, o.X, i); if (b > (/^(trousers|jeans)$/.test(o.name) ? DEEP.cushion : DEEP.seat)) bad.add(`${o.name} into the seat`, b, m, o.X, i); if (y < ground - 4) bad.add(`${o.name} into the floor`, ground - y, m, o.X, i); } }
  expect(bad.list()).toEqual([]);
}, MANY > 14 ? 600000 : 60000);

if (!REED) for (const id of HERE) test(`${MEN[id].name} does not go through himself, and nothing he wears comes out through what he wears over it`, async () => {
  const w = await him(id), s = w.sit('grand'), { pieces } = w, bad = new Faults(id, 'grand'), B = balls(hand), v = new THREE.Vector3(); for (const o of pieces) { o.X.set(o.P); o.Y.set(o.N); }
  // At rest: what lies under what, and which of his arms, legs and head are clear of the rest of him. Where two things touch by themselves nothing is said.
  const over = new Near(pieces, (o, i) => !!o.out[i] && !o.edge[i] && o.limb[i] >= 0 && o.name !== 'shoes'), under: [Piece, number, Piece, number][] = []; for (const o of pieces) if (!o.rigid && o.name !== 'shoes') o.all.forEach((i, k) => { if (k % 3 || o.limb[i] < 0 || !o.out[i]) return; const q = over.to(o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2], 20, o); if (q && q.up < -0.6 && q.side < 7 && q.o.limb[q.i] === o.limb[i]) under.push([o, i, q.o, q.i]); });
  const elbows = ['L', 'R'].map(k => new THREE.Vector3(...w.file.bones.find(b => b.name === 'lowerarm01.' + k)!.at)), near = (o: Piece, i: number) => (o.limb[i] === 4 || o.limb[i] === 5) && elbows[o.limb[i] - 4].distanceTo(v.fromArray(o.P, i * 3)) < 75;
  const PAIRS: [number[], number[], number][] = [[[4, 5], [0], DEEP.arm], [[4, 5], [1, 6, 7], DEEP.self], [[4], [5], DEEP.self], [[1], [0], DEEP.self], [[6], [7], DEEP.self]], on = (l: number[]) => new Near(pieces, (o, i) => l.includes(o.limb[i]) && !!o.out[i]), clear = PAIRS.map(([a, b]) => { const n = on(b), l: [Piece, number][] = []; for (const o of pieces) { let k = 0; for (const i of o.all) if (a.includes(o.limb[i]) && o.out[i] && !near(o, i) && k++ % 4 === 0) { const q = n.to(o.X[i * 3], o.X[i * 3 + 1], o.X[i * 3 + 2], 30); if (!q || q.up > 9) l.push([o, i]); } } return l; });
  for (const m of await moments(s, 'grand', MANY)) {
    s.at(m.tr, m.t); w.pose(s);
    for (const [o, i, c, j] of under) { const k = i * 3, { up, side } = above(c, j, o.X[k], o.X[k + 1], o.X[k + 2]); if (up > DEEP.cloth && side < 12) bad.add(`${o.name} out through the ${c.name} (${LIMBS[o.limb[i]]})`, up, m, o.X, i); }
    PAIRS.forEach(([, b, most], p) => { const n = on(b); for (const [o, i] of clear[p]) { const k = i * 3, q = n.to(o.X[k], o.X[k + 1], o.X[k + 2], most + 60); if (q && -q.up > most && q.side < -q.up) bad.add(`${LIMBS[o.limb[i]]} (${o.name}) into the ${LIMBS[q.o.limb[q.i]]} (${q.o.name})`, -q.up, m, o.X, i); } });
    const n = on([0, 1, 6, 7]); for (const h of [0, 1] as const) for (const [bone, at, r] of B) { v.copy(at).applyMatrix4(s.sk[h].M[bone]); if (h) v.x *= -1; const q = n.to(v.x, v.y, v.z, 60); if (q && r - q.up > DEEP.self) for (let k = 0; k < 4; k++) bad.add(`${LIMBS[8 + h]} into the ${LIMBS[q.o.limb[q.i]]} (${q.o.name})`, r - q.up, m, v.toArray()); }
  }
  expect(bad.list()).toEqual([]);
}, MANY > 14 ? 600000 : 60000);

if (!REED) for (const id of HERE) test(`${MEN[id].name}: the whole forearm stays in a close view of his hands`, async () => {
  const w = await him(id), o = w.pieces.find(p => p.name === 'sleeves')!, { skinIndex: b, skinWeight: m, down } = o.mesh.geometry.attributes, fore = new Set(['L', 'R'].map(s => w.file.bones.findIndex(x => x.name === 'lowerarm01.' + s))); let n = 0, thin = 0;
  for (const i of o.all) { let low = 0; for (let k = 0; k < 4; k++) if (fore.has(b.getComponent(i, k))) low += m.getComponent(i, k); if (low > 0.95) { n++; if (down.getX(i) < 1.9) thin++; } } expect(n).toBeGreaterThan(50); expect(thin).toBe(0);
});
