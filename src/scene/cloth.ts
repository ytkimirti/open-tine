// What takes long about a man and the hands: their parts out of their files, lips that meet round a cigarette, sleeves of their own, shoes, a coarse shape of each part for the shadows, and the songs the hands play.
// Nothing here knows of a page or of a graphics card: a thread of its own does it (sew.ts), so that the page goes on meanwhile. The same numbers come out as if the page had done it.
import * as THREE from 'three'; import { rough } from './coarse.ts'; import { tidy } from './slim.ts'; import { finer, meet, pursed, type Lips } from './cigarette.ts'; import { shoe } from './shoe.ts'; import { open } from '../pack.ts'; import { cutSkin, mapSkin, weave } from './skinmap.ts'; import { unpack, type Track } from './track.ts'; import type { File, Part, V3 } from './men/man.ts'; import type { Body } from './hands.ts';
const V = THREE.Vector3, sat = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => x * x * (3 - 2 * x), soft = (a: number, b: number, x: number) => ease(sat((x - a) / (b - a)));
/** What is part of a head, and turns with it. */ export const HEAD = new Set(['hair', 'eyes', 'frame', 'lens', 'hat']);
/** A shape as a thread can send it. */ export type Sheet = { all: [name: string, a: THREE.TypedArray, size: number, norm: boolean][]; ix: Uint16Array | Uint32Array; /** The corners of its coarse shape. */ rough?: Uint16Array | Uint32Array };
export type Piece = Sheet & { name: string; /** What it rides on, or nothing if it bends. */ on: 'head' | 'seat' | 'body' | null; /** Corners of the sleeves, which have the same points. */ sleeves?: { ix: Uint16Array | Uint32Array; rough: Uint16Array | Uint32Array } };
export type Cloth = { file: ArrayBuffer; pieces: Piece[]; /** Where his mouth and the end of his cigarette are now that his lips meet round it. */ mouth: V3; tip?: V3; /** His lips closed, and round the cigarette. */ lips?: Lips };
/** `shoes`: how much longer they are than Bill's, or nothing if he has his own; `boot`: they are laced boots. */
export type Order = { file: ArrayBuffer; j: File; smokes: boolean; sleeves?: string; shoes: number | null; boot?: boolean };
/** One part as it lies in his file. */
function shape(b: ArrayBuffer, p: Part, j: File) {
  const g = new THREE.BufferGeometry(); const n = p.verts, set = (name: string, a: THREE.TypedArray, k: number, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm)), rigid = !!p.on || HEAD.has(p.name);
  set('position', Float32Array.from(new Int16Array(b, p.pos, n * 3), x => x * j.step), 3); set('normal', new Int8Array(b, p.nor, n * 3), 3, true); set('uv', Float32Array.from(new Uint16Array(b, p.uv, n * 2), p.name === 'skin' || p.picture ? x => x / 65535 : x => x / 10 - 1000), 2); set('tag', new Uint8Array(b, p.tag, n * 3), 3, true); if (!rigid) { set('skinIndex', new Uint8Array(b, p.bone, n * 4), 4); set('skinWeight', new Uint8Array(b, p.weight, n * 4), 4, true); } if (p.lid !== undefined) set('lid', new Int8Array(b, p.lid, n * 3), 3); if (p.jaw !== undefined) set('jaw', new Int8Array(b, p.jaw, n * 3), 3); if (p.tan !== undefined) set('comb', new Int8Array(b, p.tan, n * 3), 3, true);
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b, p.ix, p.index) : new Uint16Array(b, p.ix, p.index), 1)); return g;
}
/** Takes the sleeves off the jacket, as a thing of their own that can be there without it. Each point knows how far down the arm it is, 1 at the elbow and 2 below it: they thin out towards the shoulder, whichever way the forearm points. */
function cut(g: THREE.BufferGeometry, j: File) {
  const { position: p, skinIndex: b, skinWeight: w } = g.attributes, n = p.count, down = new Float32Array(n), v = new V(), arm = new Map<number, 'L' | 'R'>(), fore = new Set<number>(), where = (name: string) => new V(...j.bones.find(b => b.name === name)!.at); j.bones.forEach(({ name }, i) => { const m = /^(?:upperarm|lowerarm)\w*\.([LR])$/.exec(name); if (m) { arm.set(i, m[1] as 'L' | 'R'); if (name.startsWith('lower')) fore.add(i); } });
  const line = Object.fromEntries((['L', 'R'] as const).map(s => { const a = where('upperarm01.' + s), d = where('lowerarm01.' + s).sub(a); return [s, { a, d: d.divideScalar(d.lengthSq()) }]; }));
  for (let i = 0; i < n; i++) { let much = 0, low = 0, s: 'L' | 'R' = 'L'; for (let k = 0; k < 4; k++) { const j = b.getComponent(i, k), o = arm.get(j), m = w.getComponent(i, k); if (o) { much += m; s = o; if (fore.has(j)) low += m; } } down[i] = Math.max(low, much * soft(0.02, 0.5, v.fromBufferAttribute(p, i).sub(line[s].a).dot(line[s].d))) + low; }
  const ix = g.index!.array, on: number[] = [], off: number[] = []; for (let i = 0; i < ix.length; i += 3) (Math.max(down[ix[i]], down[ix[i + 1]], down[ix[i + 2]]) > 0.02 ? on : off).push(ix[i], ix[i + 1], ix[i + 2]);
  g.setAttribute('down', new THREE.BufferAttribute(down, 1)); const h = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) h.setAttribute(k, a); h.setIndex(on); g.setIndex(off); return h;
}
/** Bill's shoes, in his size. */
function shoes(j: File, size: number, boot: boolean) {
  const n = (k: string) => j.bones.findIndex(b => b.name === k), pair = (S: 'L' | 'R') => { const m = S === 'R' ? 1 : -1, a = j.bones[n('foot.' + S)].at, up = j.bones[n('lowerleg01.' + S)].at, o = shoe(m, [n('foot.' + S), n('toe.' + S), n('lowerleg01.' + S)], [m * (up[0] - a[0]) / (up[1] - a[1]), (a[2] - up[2]) / (up[1] - a[1])], boot); for (let i = 0; i < o.position.length; i++) o.position[i] = o.position[i] * size + a[i % 3]; return o; }, both = [pair('L'), pair('R')], g = new THREE.BufferGeometry(), wide = { position: 3, normal: 3, uv: 2, tag: 3, skinIndex: 4, skinWeight: 4 } as const;
  for (const [k, w] of Object.entries(wide) as [keyof typeof wide, number][]) { const [a, b] = both.map(o => o[k]), all = k === 'skinIndex' ? new Uint8Array(a.length + b.length) : new Float32Array(a.length + b.length); all.set(a); all.set(b, a.length); g.setAttribute(k, new THREE.BufferAttribute(all, w)); } g.setIndex(new THREE.BufferAttribute(new Uint16Array([...both[0].index, ...both[1].index.map(i => i + both[0].position.length / 3)]), 1)); return g;
}
/** Corners in an order the card likes, and the coarse shape that casts shadows. */
const round = (g: THREE.BufferGeometry) => { const ix = tidy(g.index!.array, g.attributes.position.count); g.setIndex(new THREE.BufferAttribute(ix, 1)); return { ix, rough: rough(g, 6).index!.array as Uint16Array }; };
const sheet = (g: THREE.BufferGeometry): Sheet => ({ all: Object.entries(g.attributes).map(([k, a]) => [k, a.array as THREE.TypedArray, a.itemSize, a.normalized]), ix: g.index!.array as Uint16Array });
export function cloth({ file, j, smokes, sleeves, shoes: size, boot = false }: Order): Cloth {
  const b = open(new Uint8Array(file)).buffer as ArrayBuffer, mouth = new V(...j.mouth), along = new V(...j.along ?? [0, 0, -1]), out: Cloth = { file: b, pieces: [], mouth: j.mouth, tip: j.tip };
  for (const p of j.parts) {
    if (p.name === 'shoes' && size !== null) continue; let g = shape(b, p, j); const on = (p.on ?? (HEAD.has(p.name) ? 'head' : null)) as Piece['on'];
    if (p.name === 'skin' && smokes) { const between = meet(g, mouth, along, new V(...j.face)); g = finer(g, mouth, 24); g = finer(g, mouth, 17); out.lips = pursed(g, between, along); out.tip = j.tip!.map((v, k) => v + mouth.getComponent(k) - j.mouth[k]) as V3; out.mouth = mouth.toArray() as V3; }
    const arms = !on && p.name === sleeves ? cut(g, j) : null, casts = p.name !== 'lens' ? round(g) : {}; out.pieces.push({ name: p.name, on, ...sheet(g), ...casts, ...(arms ? { sleeves: round(arms) } : {}) });
  }
  if (size !== null) { const g = shoes(j, size, boot); out.pieces.push({ name: 'shoes', on: null, ...sheet(g), ...round(g) }); } return out;
}

/** The skin of a hand, and what each of its points knows of wrinkles, nails and where the other fingers are. */
export type Glove = { p: Float32Array; n: Float32Array; uv: Float32Array; si: Uint8Array; sw: Uint8Array; weight: Float32Array; bone: Uint16Array; cut: Float32Array; skin: Float32Array; ix: Uint16Array | Uint32Array; /** The bone each point goes with most. */ main: Uint8Array; /** The net of fine lines. */ net: Uint8Array<ArrayBuffer> };
export function glove({ file, j }: { file: ArrayBuffer; j: Body }): Glove {
  const b = open(new Uint8Array(file)).buffer as ArrayBuffer, n = j.verts; let o = 0; const take = <T extends { length: number }>(A: { new(b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, k: number) => { const a = new A(b, o, k); o += k * A.BYTES_PER_ELEMENT; return a; };
  const p = Float32Array.from(take(Int16Array, n * 3), x => x * 0.008), nr = take(Int8Array, n * 3).slice(); if (o % 2) o++; const uv = take(Uint16Array, n * 2), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4); if (o % 2) o++; const ix = take(Uint16Array, j.index), n3 = Float32Array.from(nr, x => x / 127), uvs = Float32Array.from(uv, x => x / 65535);
  const keep: number[] = []; for (let t = 0; t < ix.length; t += 3) if (Math.min(p[ix[t] * 3 + 2], p[ix[t + 1] * 3 + 2], p[ix[t + 2] * 3 + 2]) < 42) keep.push(ix[t], ix[t + 1], ix[t + 2]); // the rest of the arm is inside the sleeve
  return { p, n: n3, uv: uvs, si, sw, weight: Float32Array.from(sw, x => x / 255), bone: Uint16Array.from(si), cut: cutSkin(p, uvs), skin: mapSkin(p, n3, si, sw, j.bones, j.balls), ix: tidy(keep, n), main: Uint8Array.from({ length: n }, (_, i) => { let k = 0; for (let c = 1; c < 4; c++) if (sw[i * 4 + c] > sw[i * 4 + k]) k = c; return si[i * 4 + k]; }), net: weave() };
}
export type Ask = { cloth: Order } | { glove: { file: ArrayBuffer; j: Body } } | { track: ArrayBuffer };
export const answer = async (a: Ask): Promise<Cloth | Glove | Track> => 'cloth' in a ? cloth(a.cloth) : 'glove' in a ? glove(a.glove) : unpack(a.track);
/** Every piece of memory an answer is made of, to be handed over and not copied. */
export function parcels(x: unknown, out = new Set<ArrayBuffer>()) { if (ArrayBuffer.isView(x)) out.add(x.buffer as ArrayBuffer); else if (x instanceof ArrayBuffer) out.add(x); else if (x && typeof x === 'object') for (const v of Array.isArray(x) && typeof x[0] === 'number' ? [] : Object.values(x)) parcels(v, out); return out; }
