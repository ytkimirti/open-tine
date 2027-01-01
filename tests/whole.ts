// Puts a whole man together without a browser: the very code of the page, with his clothes, shoes, hat and seat, and the four pianos he sits at. Nothing is drawn. For tests that ask where his surface is and not only his bones (sit.ts).
import * as THREE from 'three'; import { Figure } from '../src/scene/figure.ts'; import { pose, Skeleton, type Track } from '../src/scene/hands.ts'; import { MEN, type Id } from '../src/scene/men/who.ts'; import type { Man } from '../src/scene/men/man.ts'; import { hand, PIANOS, type Open } from './sit.ts';
const top = `${import.meta.dir}/..`, V = THREE.Vector3; export type Kind = keyof typeof PIANOS;
/** What a page has and a test has not: pictures, which are left empty, and a way to fetch files. */
const blank: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(4 * 2048 * 2048) : blank, apply: () => blank, set: () => true });
/** man.pack as the build would make it, but not any smaller: one stretch of bytes as they are. */
const packed = (b: Uint8Array) => { const o = new Uint8Array(16 + b.length); new Uint32Array(o.buffer, 0, 4).set([b.length, 1, b.length, 8]); o.set(b, 16); return o; };
async function without<T>(f: () => Promise<T>): Promise<T> {
  const g = globalThis as any, was = { fetch: g.fetch, document: g.document, Worker: g.Worker, HTMLImageElement: g.HTMLImageElement }, pic = THREE.ImageLoader.prototype.loadAsync; delete g.Worker; g.HTMLImageElement ??= class {}; g.document = { createElement: () => ({ getContext: () => blank, width: 1, height: 1, style: {} }) }; THREE.ImageLoader.prototype.loadAsync = async () => ({}) as HTMLImageElement;
  g.fetch = async (u: string) => { const p = `${top}/static/${String(u).replace(/\?.*/, '')}`; return p.endsWith('.pack') ? new Response(packed(await Bun.file(p.replace('.pack', '.bin')).bytes())) : new Response(Bun.file(p)); };
  try { return await f(); } finally { for (const [k, v] of Object.entries(was)) if (v) g[k] = v; else delete g[k]; THREE.ImageLoader.prototype.loadAsync = pic; }
}
/** What a point of him belongs to. */
export const LIMBS = ['trunk', 'head', 'left upper arm', 'right upper arm', 'left forearm', 'right forearm', 'left leg', 'right leg', 'left hand', 'right hand'] as const;
const limb = (bone: string) => { const s = bone.endsWith('.R') ? 1 : 0; return /^(root|spine|clavicle)/.test(bone) ? 0 : /^(neck02|head)/.test(bone) ? 1 : /^upperarm/.test(bone) ? 2 + s : /^lowerarm/.test(bone) ? 4 + s : /^(upperleg|lowerleg|foot|toe)/.test(bone) ? 6 + s : -1; };
/** One thing he wears or is: its points at rest (`P`, `N`) and where they are now (`X`, `Y`). `limb` is -1 near a joint, `out` whether a point faces away from him, `edge` whether the cloth ends there. `all`: the points that are used. */
export type Piece = { name: string; mesh: THREE.Mesh; rigid: boolean; n: number; P: Float32Array; N: Float32Array; X: Float32Array; Y: Float32Array; limb: Int8Array; out: Uint8Array; edge: Uint8Array; all: number[] };
type Sat = { f: Figure; he: Open & { crown: THREE.Group }; sk: readonly [Skeleton, Skeleton]; u: number; at: (tr: Track, t: number, pedal?: number) => void; bone: (n: string) => THREE.Vector3 };
function seated(f: Figure, kind: Kind): Sat {
  const [treadle, into, ground, from, u] = PIANOS[kind], at = new V(...from), sk = [new Skeleton(hand), new Skeleton(hand)] as const, o = new Float32Array(64), he = f as unknown as Sat['he']; f.place(at, u, new THREE.Matrix4().compose(at, new THREE.Quaternion(), new V(u, u, u)), ground, treadle, into); f.u.uRest.value = f.u.uHere.value = 1;
  return { f, he, sk, u, at(tr, t, pedal = 0) { f.hear(tr); for (const h of [0, 1] as const) { pose(tr, h, t, o); f.free(h, t, o); sk[h].set(o); } f.pedal = pedal; f.seat(t, sk as never, tr, 1); }, bone: n => he.P[he.id.get(n)!] };
}
/** A man with all he has on. `sit(kind)` puts him at a piano: then `at(song, seconds)` is how he sits, and `pose()` brings every point of him there. */
export async function whole(who: Id, man: Man) {
  const first = new Figure(who, MEN[who].folder, man, { value: 1 }), home = seated(first, 'grand'); await without(() => first.load(null)); (first as any).slim = Promise.resolve(); // no coarser shapes for far away
  const file = first.file!, chair = (first as any).chair as THREE.Group, pieces: Piece[] = [], of = file.bones.map(b => limb(b.name)), head = file.bones.findIndex(b => b.name === 'head'), bone = (n: string) => new V(...file.bones.find(b => b.name === n)!.at);
  first.group.traverse(o_ => { const o = o_ as THREE.SkinnedMesh; if (o.isMesh && o.name && o.parent !== chair && !o.userData.loose && !/(Back|Front)$|lens|whiskers|cigarette/.test(o.name)) pieces.push(piece(o, of)); });
  // Which of his points face outwards: cloth that is folded over has an inner side too.
  const axes: [THREE.Vector3, THREE.Vector3][][] = [[[bone('root'), bone('spine03')], [bone('spine03'), bone('spine01')], [bone('spine01'), bone('neck01')]], [[bone('neck02'), new V(...file.skull)]]]; for (const [a, b] of [['upperarm01', 'lowerarm01'], ['lowerarm01', 'wrist'], ['upperleg01', 'foot']]) for (const s of ['L', 'R'] as const) axes.push(a === 'upperleg01' ? [[bone(`${a}.${s}`), bone('lowerleg01.' + s)], [bone('lowerleg01.' + s), bone('foot.' + s)]] : [[bone(`${a}.${s}`), b === 'wrist' ? new V(...file.wrist[s]) : bone(`${b}.${s}`)]]);
  const l = new THREE.Line3(), v = new V(), c = new V(); for (const o of pieces) for (const i of o.all) { if (o.limb[i] < 0) continue; let near = 1e9, out = 0; for (const [a, b] of axes[o.limb[i]]) { v.fromArray(o.P, i * 3); l.set(a, b).closestPointToPoint(v, true, c); v.sub(c); const d = v.length(); if (d < near) { near = d; out = v.x * o.N[i * 3] + v.y * o.N[i * 3 + 1] + v.z * o.N[i * 3 + 2]; } } o.out[i] = +(out > -0.2 * near); }
  const at = new Map<Kind, Sat>([['grand', home]]), sit = (kind: Kind) => { let s = at.get(kind); if (!s) { const f = new Figure(who, '', man, { value: 1 }); s = seated(f, kind); f.know(structuredClone(file)); at.set(kind, s); } return s; };
  return { file, pieces, sit,
    /** Brings his points to where his bones are at this piano, every `each`th of those used. */
    pose(s: Sat, each = 1) { for (const o of pieces) bend(o, o.rigid ? [s.he.bones[head].matrixWorld.elements] : s.he.bones.map(b => b.matrixWorld.elements), each); },
    /** His seat, as high as it is at this piano. */
    seat(kind: Kind) { const o: { name: string; g: THREE.BufferGeometry; at: THREE.Matrix4 }[] = [], [, , ground, from, u] = PIANOS[kind]; man.sit({ height: file.seat, z: file.bench, floor: (ground - from[1]) / u, dust: m => m, add: (g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); o.push({ name: 'seat', g, get at() { q.updateMatrix(); return q.matrix; } }); return q; } }); return o; } };
}
function piece(o: THREE.SkinnedMesh, of: number[]): Piece {
  const g = o.geometry, n = g.attributes.position.count, ix = g.index!.array, rigid = !o.isSkinnedMesh, take = (k: string) => { const a = g.attributes[k], b = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = a.getComponent(i, c); return b; }, P = take('position'), limbs = new Int8Array(n).fill(rigid ? 1 : -1), edge = new Uint8Array(n), used = new Uint8Array(n), /* what its material puts somewhere else */ laid = (o.material as THREE.Material).userData.laid as ((y: number) => boolean) | undefined; for (const i of ix) used[i] = 1;
  if (!rigid) for (let i = 0; i < n; i++) { const s = new Float32Array(8); for (let c = 0; c < 4; c++) { const q = of[g.attributes.skinIndex.getComponent(i, c)]; if (q >= 0) s[q] += g.attributes.skinWeight.getComponent(i, c); } const k = s.indexOf(Math.max(...s)); if (s[k] > 0.75) limbs[i] = k; }
  // Where the cloth ends: sides of triangles that have no other triangle. Points in the same place are one, for a picture may be cut there.
  const spot = new Map<string, number>(), home = new Int32Array(n), sides = new Map<number, number>(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(c => Math.round(P[i * 3 + c] * 20)).join(); const h = spot.get(k); if (h === undefined) spot.set(k, i); home[i] = h ?? i; } for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = home[ix[i + k]], b = home[ix[i + (k + 1) % 3]], q = Math.min(a, b) * n + Math.max(a, b); sides.set(q, (sides.get(q) ?? 0) + 1); } for (const [q, c] of sides) if (c === 1) edge[Math.floor(q / n)] = edge[q % n] = 1; for (let i = 0; i < n; i++) edge[i] = edge[home[i]];
  return { name: o.name, mesh: o, rigid, n, P, N: take('normal'), X: P.slice(), Y: take('normal'), limb: limbs, out: new Uint8Array(n), edge, all: Array.from({ length: n }, (_, i) => i).filter(i => used[i] && !laid?.(P[i * 3 + 1])) };
}
/** What the graphics card does with every point: the shapes the cloth takes first, then the bones. */
function bend({ P, N, X, Y, mesh, rigid, all }: Piece, M: ArrayLike<number>[], each: number) {
  const g = mesh.geometry, bi = g.attributes.skinIndex?.array, bw = g.attributes.skinWeight?.array, one = g.attributes.skinWeight?.normalized ? 255 : 1, on = (mesh.morphTargetInfluences ?? []).map((a, k) => [a, g.morphAttributes.position![k].array, g.morphAttributes.normal?.[k].array] as const).filter(a => Math.abs(a[0]) > 1e-3);
  for (let u = 0; u < all.length; u += each) {
    const i = all[u], k = i * 3; let a = P[k], b = P[k + 1], c = P[k + 2], d = N[k], e = N[k + 1], f = N[k + 2], x = 0, y = 0, z = 0, r = 0, s = 0, t = 0; for (const [w, p, q] of on) { a += w * p[k]; b += w * p[k + 1]; c += w * p[k + 2]; if (q) { d += w * q[k]; e += w * q[k + 1]; f += w * q[k + 2]; } }
    for (let h = 0; h < (rigid ? 1 : 4); h++) { const w = rigid ? 1 : bw[i * 4 + h] / one; if (!w) continue; const E = M[rigid ? 0 : bi[i * 4 + h]]; x += w * (E[0] * a + E[4] * b + E[8] * c + E[12]); y += w * (E[1] * a + E[5] * b + E[9] * c + E[13]); z += w * (E[2] * a + E[6] * b + E[10] * c + E[14]); r += w * (E[0] * d + E[4] * e + E[8] * f); s += w * (E[1] * d + E[5] * e + E[9] * f); t += w * (E[2] * d + E[6] * e + E[10] * f); }
    const l = Math.hypot(r, s, t) || 1; X[k] = x; X[k + 1] = y; X[k + 2] = z; Y[k] = r / l; Y[k + 1] = s / l; Y[k + 2] = t / l;
  }
}
/** Some points of him, sorted by where they are, to find the nearest one to a place. */
export class Near {
  private h = new Map<number, number[]>(); constructor(private pieces: Piece[], keep: (o: Piece, i: number) => boolean) { pieces.forEach((o, n) => { for (const i of o.all) if (keep(o, i)) { const k = this.key(o.X[i * 3], o.X[i * 3 + 1], o.X[i * 3 + 2]), l = this.h.get(k); if (l) l.push(n, i); else this.h.set(k, [n, i]); } }); }
  private key(x: number, y: number, z: number) { return ((Math.floor(x / 24) + 64) * 128 + Math.floor(y / 24) + 64) * 128 + Math.floor(z / 24) + 32; }
  /** The nearest within `far` millimetres: how high the place is above the surface there, less than 0 inside, and how far to the side of that point. `not`: a piece to leave out. */
  to(x: number, y: number, z: number, far: number, not?: Piece) {
    let best = far * far, o: Piece | null = null, i = 0; const r = Math.ceil(far / 24); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) { const l = this.h.get(this.key(x + a * 24, y + b * 24, z + c * 24)); if (l) for (let k = 0; k < l.length; k += 2) { const q = this.pieces[l[k]]; if (q === not) continue; const j = l[k + 1] * 3, d = (q.X[j] - x) ** 2 + (q.X[j + 1] - y) ** 2 + (q.X[j + 2] - z) ** 2; if (d < best) { best = d; o = q; i = l[k + 1]; } } }
    return o && { o, i, ...above(o, i, x, y, z) };
  }
}
export function above(o: Piece, i: number, x: number, y: number, z: number) { const j = i * 3, a = x - o.X[j], b = y - o.X[j + 1], c = z - o.X[j + 2], up = a * o.Y[j] + b * o.Y[j + 1] + c * o.Y[j + 2]; return { up, side: Math.sqrt(Math.max(0, a * a + b * b + c * c - up * up)) }; }
/** What of a piano he could run into, in his frame: all but strings and action. The reed piano only where INSTRUMENT=reed. */
export async function piano(kind: Kind) {
  return without(async () => { if (kind === 'upright') { const m = await import('../src/upright/model.ts'); m.use(await m.unpack(Bun.file(`${top}/static/upright/piano.bin`))); } const { build } = await ({ grand: () => import('../src/string/piano.ts'), upright: () => import('../src/upright/piano.ts'), tine: () => import('../src/scene/piano.ts'), reed: () => import('../src/scene/reed/piano.ts') }[kind] as () => Promise<{ build: () => any }>)(); const p = build(); p.layout(0, 0, 0); p.all.updateMatrixWorld(true); const [, , , from, u] = PIANOS[kind], inv = new THREE.Matrix4().compose(new V(...from), new THREE.Quaternion(), new V(u, u, u)).invert(), parts: { name: string; g: THREE.BufferGeometry; at: THREE.Matrix4 }[] = [];
    for (const k of ['case', 'legs', 'keys', 'desk', 'cover', 'name']) (p.groups[k] as THREE.Object3D | undefined)?.traverse(o_ => { const o = o_ as THREE.InstancedMesh & { isBatchedMesh?: true }; if (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh) parts.push({ name: o.name || k, g: o.geometry, at: inv.clone().multiply(o.matrixWorld) }); }); return parts; });
}

/** What is solid, as cells of a few millimetres in the man's own frame: whatever air from behind him cannot get into. Nothing has to be closed or facing the right way for that, as long as its gaps are smaller than a cell. */
export class Solid {
  private deep: Uint8Array; private what: Uint8Array; private n: number[]; readonly names: string[] = [];
  constructor(parts: { name: string; g: THREE.BufferGeometry; at: THREE.Matrix4 }[], readonly lo: number[], hi: number[], readonly cell = 6) {
    const n = this.n = lo.map((a, k) => Math.ceil((hi[k] - a) / cell)), N = n[0] * n[1] * n[2], what = this.what = new Uint8Array(N), deep = this.deep = new Uint8Array(N), [nx, ny] = n, a = new V(), b = new V(), c = new V(), id = (x: number, y: number, z: number) => x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2] ? -1 : x + nx * (y + ny * z);
    for (const { name, g, at } of parts) {
      let w = this.names.indexOf(name) + 1; if (!w) w = Math.min(255, this.names.push(name)); const P = g.attributes.position, ix = g.index, m = ix ? ix.count : P.count, v = (o: THREE.Vector3, i: number) => o.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(at).set((o.x - lo[0]) / cell, (o.y - lo[1]) / cell, (o.z - lo[2]) / cell);
      for (let i = 0; i < m; i += 3) { v(a, i); v(b, i + 1); v(c, i + 2); let off = false; for (const k of ['x', 'y', 'z'] as const) { const q = n[k === 'x' ? 0 : k === 'y' ? 1 : 2]; if (Math.max(a[k], b[k], c[k]) < 0 || Math.min(a[k], b[k], c[k]) > q) off = true; } if (off) continue;
        b.sub(a); c.sub(a); const s = Math.max(1, Math.ceil(Math.max(b.length(), c.length(), b.distanceTo(c)) * 1.6)); for (let j = 0; j <= s; j++) for (let k = 0; k <= s - j; k++) { const f = j / s, h = k / s, q = id(Math.floor(a.x + b.x * f + c.x * h), Math.floor(a.y + b.y * f + c.y * h), Math.floor(a.z + b.z * f + c.z * h)); if (q >= 0) what[q] = w; } }
    }
    // The air comes in from behind and above him, and goes wherever there is room. 1 is air.
    const line = new Int32Array(N); let end = 0, go = 0; const start = id(nx >> 1, ny - 1, n[2] - 1); deep[start] = 1; line[end++] = start; const step = [1, -1, nx, -nx, nx * ny, -nx * ny], edge = (q: number, k: number) => { const x = q % nx, y = Math.floor(q / nx) % ny, z = Math.floor(q / nx / ny); return [x < nx - 1, x > 0, y < ny - 1, y > 0, z < n[2] - 1, z > 0][k]; };
    while (go < end) { const q = line[go++]; for (let k = 0; k < 6; k++) if (edge(q, k)) { const r = q + step[k]; if (!deep[r] && !what[r]) { deep[r] = 1; line[end++] = r; } } }
    // From there inwards, one cell after another, each remembering what it was that it went into.
    for (go = 0; go < end;) { const q = line[go++], d = deep[q]; if (d > 14) continue; for (let k = 0; k < 6; k++) if (edge(q, k)) { const r = q + step[k]; if (!deep[r]) { deep[r] = d + 1; if (!what[r]) what[r] = what[q]; line[end++] = r; } } }
  }
  /** How far inside it a point is, in millimetres and about a cell less than it really is; 0 outside. */
  depth(x: number, y: number, z: number) { const { lo, n, cell } = this, i = Math.floor((x - lo[0]) / cell), j = Math.floor((y - lo[1]) / cell), k = Math.floor((z - lo[2]) / cell); if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return 0; const d = this.deep[i + n[0] * (j + n[1] * k)]; return d ? Math.max(0, d - 2) * cell : 15 * cell; }
  name(x: number, y: number, z: number) { const { lo, n, cell } = this; return this.names[this.what[Math.floor((x - lo[0]) / cell) + n[0] * (Math.floor((y - lo[1]) / cell) + n[1] * Math.floor((z - lo[2]) / cell))] - 1] ?? '?'; }
}
