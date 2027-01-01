// A man at the keys: a body that follows the hands that play. This is what all of them share: his files are fetched and put together here, his arms reach for where the hands are, his feet for the pedal and the floor, and he comes and goes as a fine grain.
// Who he is, how he is dressed, what he sits on and how he moves with the music is in src/scene/men/. His frame is that of the hands, in millimetres, but stands upright where the keyboard slopes. Everything he does follows from the moment in the piece, so it is the same every time.
import { afarBent, rough } from './coarse.ts'; import { tidy } from './slim.ts'; import { PANEL } from './panel.ts'; import * as THREE from 'three'; import { locks } from './locks.ts'; import { dusty, type Seat } from './seats.ts'; import { palette, type Face, type Shared } from './paint.ts'; import { chance, type File, type Foot, type Gap, type Man, type Moment, type Part, type Parts, type Pose, type Side, type V3 } from './men/man.ts';
import { Smoke } from './smoke.ts'; import { BURN, cigarette, finer, hold, meet } from './cigarette.ts'; import { Breath, breath, draws, type Draw } from './breath.ts'; import { fileAt } from '../files.ts'; import { opened } from '../pack.ts'; import { ANKLE, SPLAY, shod, shoe, treads, type Step, type Treadle, type Treads } from './shoe.ts'; import { pose, type Skeleton, type Track } from './hands.ts';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, D = Math.PI / 180;
const sat = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => x * x * (3 - 2 * x), soft = (a: number, b: number, x: number) => ease(sat((x - a) / (b - a)));
/** Which way the forearm leaves the wrist, in the hand's own frame. */
const ARM = new V(-0.164, -0.082, 1).normalize();
/** What the piece asks of him: how loud it is around a moment, and a dip of the head on every stronger note. 30 a second. */
function feel(tr: Track) {
  const n = Math.ceil(tr.frames / tr.fps * 30) + 60, hit = new Float32Array(n); for (const k of tr.touches) hit[Math.min(n - 1, Math.max(0, Math.round(k.b * 30)))] += 0.25 + 0.6 * sat((0.075 - (k.b - k.s)) / 0.06);
  const blur = (a: Float32Array, s: number) => { let o = a; for (let r = 0; r < 3; r++) { const p = o; o = new Float32Array(n); const w = Math.max(1, Math.round(s * 30)); let sum = 0; for (let i = -w; i < n; i++) { sum += (p[i + w] ?? 0) - (p[i - w - 1] ?? 0); if (i >= 0) o[i] = sum / (2 * w + 1); } } return o; }, top = (a: Float32Array) => Float32Array.from(a).sort()[Math.floor(n * 0.96)] || 1;
  const nod = blur(hit, 0.1), slow = blur(hit, 1.1), a = top(nod), b = top(slow); for (let i = 0; i < n; i++) { nod[i] = Math.min(1.3, nod[i] / a); slow[i] = Math.min(1.2, slow[i] / b); }
  /* a curve through them and not lines: up close every corner of it would be a jolt */ const at = (a: Float32Array, i: number, f: number) => { const g = 1 - f, v = (k: number) => a[Math.min(n - 1, Math.max(0, i + k))]; return (g * g * g * v(-1) + (4 - 6 * f * f + 3 * f * f * f) * v(0) + (4 - 6 * g * g + 3 * g * g * g) * v(1) + f * f * f * v(2)) / 6; };
  return (t: number) => { const x = Math.min(n - 2, Math.max(0, t * 30)), i = Math.floor(x), f = x - i; return [at(nod, i, f), at(slow, i, f)] as const; };
}
/** Where a joint between two bones of known length goes, bending towards `pole`. */
function joint(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, out: THREE.Vector3) {
  const d = b.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.9995); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
}
/** Which way the elbow points so that hand and forearm are in one line, as far as his body lets it: of all the places on its way round from shoulder to wrist, those that bend the wrist least, a little heavier the lower they are. `held` is how the hand is held, `out` which way is out from his body and `mid` where that is, all in his frame. */
export function elbow(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, held: THREE.Quaternion, out: number, mid: number, to: THREE.Vector3, /** What he is like, see `Man`. */ { near = 168, low = 2.2 }: { near?: number; low?: number } = {}) {
  const d = b.clone().sub(a).normalize(), down = new V(0, -1, 0).addScaledVector(d, d.y).normalize(), side = new V().crossVectors(d, down); if (side.x * out < 0) side.negate(); const back = held.clone().invert(), p = new V(), E = new V(), w: number[] = [], N = 28; let least = 1e9;
  for (let i = 0; i <= N; i++) { const f = (i / N * 175 - 60) / 57.3; joint(a, b, l1, l2, p.copy(down).multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)), E); const x = (E.x - mid) * out, lift = 1 - Math.cos(f - 0.2); E.sub(b).normalize().applyQuaternion(back); const [aside, up] = bent(E, out); w.push((aside / 0.2) ** 2 + (Math.max(0, Math.abs(up) - 0.35) / 0.25) ** 2 + low * lift + (Math.max(0, near - x) / 22) ** 2); least = Math.min(least, w[i]); }
  to.set(0, 0, 0); w.forEach((c, i) => { const f = (i / N * 175 - 60) / 57.3, k = Math.exp((least - c) / 0.7); to.addScaledVector(down, k * Math.cos(f)).addScaledVector(side, k * Math.sin(f)); }); return to.normalize();
}
/** How far a hand is bent against a forearm that leaves it along `d`, in the hand's frame: towards the little finger, and up. Radians. The scan holds its hand a little to one side already. */
export const bent = (d: THREE.Vector3, out: number): [aside: number, up: number] => [Math.atan2(d.x * out, d.z) - 0.135, Math.atan2(-d.y, d.z) - 0.04];

/** What moves with his skull, whatever else his file says. */
const HEAD = new Set(['hair', 'eyes', 'frame', 'lens', 'hat']);
/** His eyes on the keys: they go from hand to hand in small jumps, and the lids close for a moment every few seconds. */
function glance(t: number, gaze: THREE.Vector3) {
  const h = chance, step = 1.7, k = Math.floor(t / step), f = ease(sat((t - (k + 0.5 * h(k)) * step) / 0.05)), x = (h(k + 7) * (1 - f) + h(k + 8) * f - 0.5) * 0.34, y = (h(k + 31) * (1 - f) + h(k + 32) * f - 0.5) * 0.12; gaze.set(x, -0.9, -0.44 + y).normalize();
  const every = 4.3, i = Math.floor(t / every), at = (i + 0.15 + 0.6 * h(i + 90)) * every, d = t - at; return 0.05 - 0.05 * y + 0.62 * (soft(0, 0.07, d) - soft(0.1, 0.27, d));
}
/** Lets the page draw and answer between two pieces of work: he is put together while a piano is already being looked at, and all at once that stood still for half a second. */
const turn = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** When each hand has keys to hold: from and until, one stretch after another. */
function busy(tr: Track) { const o: [number[], number[]] = [[], []]; for (const h of [0, 1] as const) { const l = tr.touches.filter(k => k.hand === h).sort((a, b) => a.s - b.s); for (const k of l) { const n = o[h].length; if (n && k.s <= o[h][n - 1]) o[h][n - 1] = Math.max(o[h][n - 1], k.u); else o[h].push(k.s, k.u); } } return o; }
/** What a hand is doing at a moment. */
function gap(of: readonly [readonly number[], readonly number[]], hand: 0 | 1, t: number): Gap {
  const l = of[hand]; let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m] <= t) a = m + 1; else b = m; } const free = a % 2 === 0, since = free ? a ? t - l[a - 1] : t + 9 : 0, until = free ? a < l.length ? l[a] - t : 99 : 0; return { hand, t, since, until, up: (rise, fall) => free ? Math.min(soft(0, rise, since), soft(0, fall, until)) : 0 };
}
/** What is made once for a man and kept while he sits at this piano, should he have to be put together again. */
export class Figure {
  readonly group = new THREE.Group(); /** His files. */ file: File | null = null; private bones: THREE.Bone[] = []; private P: THREE.Vector3[] = []; private R: THREE.Quaternion[] = []; private at: THREE.Vector3[] = []; private id = new Map<string, number>(); private solid: THREE.Mesh[] = []; private body: THREE.Object3D[] = []; /** The cigarette hangs from his lips, not from his skull. */ private stub = new THREE.Group(); /** What is part of his head and does not bend: hair, eyes, glasses. */ private crown = new THREE.Group(); private chair = new THREE.Group();
  readonly u: Shared = { uHere: { value: 0 }, uGlow: { value: 0.5 }, uCoal: { value: new THREE.Vector4() }, uDay: { value: 0 }, /** How much of him but his arms is there. */ uRest: { value: 0 } }; private face: Face = { uLid: { value: 0 }, uGaze: { value: new V() }, uJaw: { value: 0 }, uLips: { value: new V() }, uChin: { value: new V() }, uDraw: { value: 0 }, uBlow: { value: 0 } }; /** How large a point of the picture is at a distance of one. */ private point_ = { value: 0.001 };
  private smoke: Smoke | null = null; private puff: Breath | null = null; private smokes: Draw[] = []; private playing: Draw[] | null = null; /** Lets his lips close, or closes them round the cigarette. */ private purse: ((free: boolean) => void) | null = null; private unlit = false; /** He does not smoke just now. */ dry = false;
  private feel: ReturnType<typeof feel> | null = null; private held: [readonly number[], readonly number[]] = [[], []]; private of: Track | null = null; private floor = 0; /** How his right foot goes with the pedal. */ private treads: Treads | null = null; private step: Step = { x: 0, y: 0, z: 0, tilt: 0, bend: 0 }; private arms = new Set<number>(); private pics: THREE.Texture[] = [];
  private toBody = new M4(); private toHand = new M4(); private bind: Partial<Record<Side, { back: THREE.Matrix4 }>> = {}; private line = [new V(), new V(), new V(), new V()]; private away = false; pedal = 0; /** How far his shoes are longer than Bill's, and how much thicker under him. */ private size: number; private sole: number;
  constructor(readonly who: string, readonly folder: string, readonly man: Man, /** World units in a millimetre. */ private mm: { value: number }) { this.group.visible = false; this.size = man.shoes?.size ?? 1; this.sole = man.shoes?.sole ?? 0; }

  /** Sit down at a piano: `at` and `u` are where his millimetres begin in the room and how large they are, `floor` is its height in the room, and the ball of his right foot goes `into` millimetres behind the end of the pedal. `hands` is where the hands' millimetres are. */
  place(at: THREE.Vector3, u: number, hands: THREE.Matrix4, floor: number, treadle: Treadle, into: number) {
    const k = this.size, place = new M4().compose(at, new Q(), new V(u, u, u)); this.floor = (floor - at.y) / u; this.treads = treads(treadle, into / k, this.floor / k, at, u * k, this.sole / k); this.toBody.copy(place).invert().multiply(hands); this.toHand.copy(this.toBody).invert(); this.world.copy(place);
  }
  private world = new M4();
  /** What his file says about him. He can be moved after that, also where there is nothing to draw him with. */
  know(j: File) {
    this.file = j; shod(j.bones, this.size); this.at = j.bones.map(b => new V(...b.at)); this.P = this.at.map(a => a.clone()); this.R = this.at.map(() => new Q()); j.bones.forEach((b, i) => this.id.set(b.name, i)); this.bones = j.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }); this.face.uLips.value.set(...j.mouth); this.face.uChin.value.set(0, -j.face[2], j.face[1]);
    for (const s of ['L', 'R'] as const) { const e = this.at[this.id.get('lowerarm01.' + s)!], w = new V(...j.wrist[s]), m = s === 'L' ? 1 : -1, d = e.clone().sub(w).normalize(); d.x *= m; const q = new Q().setFromUnitVectors(ARM, d); this.bind[s] = { back: new M4().compose(new V(w.x * m, w.y, w.z), q, new V(1, 1, 1)).premultiply(new M4().makeScale(m, 1, 1)).multiply(new M4().makeScale(m, 1, 1)).invert() }; }
  }
  /** Whether he is all there and can be shown. */ done = false; private gone = false;
  /** Fetches him and puts him together, piece by piece, hidden. `prepare` makes a thing ready to be drawn before it is shown. */
  async load(prepare: ((o: THREE.Object3D) => Promise<void>) | null) {
    const get = (f: string) => fetch(fileAt(`${this.folder}/${f}`), { priority: 'low' }), { man } = this, T = new THREE.TextureLoader(), tex = async (f: string, seen = false) => { const t = await T.loadAsync(fileAt(`${this.folder}/${f}.webp`)); if (seen) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.pics.push(t); return t; };
    const [j, b, ...pics] = await Promise.all([get('man.json').then(r => { if (!r.ok) throw new Error(r.url); return r.json() as Promise<File>; }), get('man.pack').then(opened), ...Object.entries(man.pictures).map(async ([k, v]) => [k, await tex(k, v === 'colour')] as const)]); this.know(j); const smokes = !!(man.smokes && j.along && j.tip);
    const rig = new THREE.Skeleton(this.bones, this.bones.map(() => new M4())), paint = man.dress(palette(this.who, this.u, this.face, this.mm, this.point_), Object.fromEntries(pics)), { stub, crown, chair } = this; stub.matrixAutoUpdate = crown.matrixAutoUpdate = false; this.group.add(crown, stub, chair);
    const mouth = new V(...j.mouth), along = new V(...j.along ?? [0, 0, -1]), show = (m: THREE.Mesh, name: string, on: THREE.Object3D) => { const clear = name === 'lens'; if (!m.material) throw new Error(`${this.who} has no material for ${name}`); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = !clear; m.renderOrder = clear ? 7 : name === 'frame' ? 6 : 4; on.add(m); if (m.castShadow) this.solid.push(m); if (on !== chair) this.body.push(m); if (!clear && name !== 'shoes' && on !== chair) m.layers.enable(PANEL); return m; };
    const bent = (g: THREE.BufferGeometry, name: string) => { const m = new THREE.SkinnedMesh(g, paint[name]); m.bindMode = THREE.DetachedBindMode; m.bind(rig, new M4()); return show(m, name, this.group) as THREE.SkinnedMesh; };
    for (const p of j.parts) {
      if (p.name === 'shoes' && !man.shoes?.own) continue; await turn(); if (this.gone) return;
      let g = this.shape(b, p, j); const on = p.on ?? (HEAD.has(p.name) ? 'head' : null);
      if (p.name === 'skin' && smokes) { const between = meet(g, mouth, along, new V(...j.face)); await turn(); g = finer(g, mouth, 24); await turn(); g = finer(g, mouth, 17); await turn(); this.purse = hold(g, between, along); j.tip = j.tip!.map((v, k) => v + mouth.getComponent(k) - j.mouth[k]) as V3; j.mouth = mouth.toArray() as V3; }
      if (on) { show(new THREE.Mesh(g, paint[p.name]), p.name, on === 'seat' ? chair : crown); continue; }
      const m = bent(g, p.name); if (p.name === man.sleeves) this.cut(m, rig, paint.sleeves);
    }
    if (!man.shoes?.own) { await turn(); await this.shoes(bent); }
    if (smokes) show(new THREE.Mesh(cigarette(mouth, along), paint.cigarette), 'cigarette', stub);
    const part: Parts = name => this.group.getObjectByName(name) as THREE.Mesh | undefined; man.build?.({ file: j, bin: b, paint, part, put: (g, name, on) => on === 'body' ? bent(g, name) : show(new THREE.Mesh(g, paint[name]), name, on === 'seat' ? chair : crown) });
    for (const o of this.solid) { await turn(); const g = o.geometry; if (!g.index) continue; g.setIndex(new THREE.BufferAttribute(tidy(g.index.array, g.attributes.position.count), 1)); o.userData.rough = rough(g, 6); o.userData.front = 1; } if (this.gone) return;
    await turn(); const s: Seat = { height: j.seat, z: j.bench, floor: this.floor, dust: dusty(this.who, this.u.uRest), add: (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; chair.add(o); this.solid.push(o); return o; } }; man.sit(s); this.body.push(chair);
    await turn(); if (j.locks && man.hair) man.hair(locks(b, j, paint, this.point_, o => { crown.add(o); this.body.push(o); o.layers.enable(PANEL); }), j.locks.count, part);
    if (smokes && j.air) { await turn(); this.smoke = new Smoke(j.air, new Int8Array(b, j.air.data, j.air.size[0] * j.air.size[1] * j.air.size[2])); this.puff = new Breath(this.smoke.light); this.group.add(this.smoke.mesh, this.puff.group); this.body.push(this.smoke.mesh, this.puff.group); }
    await turn(); if (this.gone) return; await prepare?.(this.group); if (this.gone) return; this.done = true; setTimeout(() => { if (!this.gone) void this.finer(); }, 2500);
  }
  /** One part as it lies in his file. */
  private shape(b: ArrayBuffer, p: Part, j: File) {
    const g = new THREE.BufferGeometry(); const n = p.verts, set = (name: string, a: THREE.TypedArray, k: number, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm)), rigid = !!p.on || HEAD.has(p.name);
    set('position', Float32Array.from(new Int16Array(b, p.pos, n * 3), x => x * j.step), 3); set('normal', new Int8Array(b, p.nor, n * 3), 3, true); set('uv', Float32Array.from(new Uint16Array(b, p.uv, n * 2), p.name === 'skin' || p.picture ? x => x / 65535 : x => x / 10 - 1000), 2); set('tag', new Uint8Array(b, p.tag, n * 3), 3, true); if (!rigid) { set('skinIndex', new Uint8Array(b, p.bone, n * 4), 4); set('skinWeight', new Uint8Array(b, p.weight, n * 4), 4, true); } if (p.lid !== undefined) set('lid', new Int8Array(b, p.lid, n * 3), 3); if (p.jaw !== undefined) set('jaw', new Int8Array(b, p.jaw, n * 3), 3); if (p.tan !== undefined) set('comb', new Int8Array(b, p.tan, n * 3), 3, true);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b, p.ix, p.index) : new Uint16Array(b, p.ix, p.index), 1)); return g;
  }
  /** Gives him fewer triangles for when he is further away, everything on him that has many. */
  finer() { return this.slim ??= Promise.all(this.solid.filter(o => (o.geometry.index?.count ?? 0) > 4000).map(async o => { const far = await afarBent(o.geometry, this.at, [0.15, 0.3, 0.6, 1.2, 2.4, 4.8]); if (!this.gone) far(o); })); } private slim: Promise<unknown> | null = null;
  /** Lets go of all he takes on the graphics card. */
  leave() {
    this.gone = true; this.done = false; this.group.visible = false; this.group.removeFromParent(); const mats = new Set<THREE.Material>(), rigs = new Set<THREE.Skeleton>();
    this.group.traverse(o => { const m = o as THREE.SkinnedMesh; o.visible = false; if (!m.isMesh) return; m.geometry.dispose(); (o.userData.rough as THREE.BufferGeometry | undefined)?.dispose(); o.userData = {}; for (const x of [m.material].flat()) mats.add(x); if (m.isSkinnedMesh) rigs.add(m.skeleton); });
    for (const m of mats) m.dispose(); for (const r of rigs) r.dispose(); for (const t of this.pics) { t.dispose(); (t.image as ImageBitmap | undefined)?.close?.(); } this.smoke?.dispose(); this.puff?.dispose(); this.smoke = this.puff = this.purse = null; this.solid = []; this.body = []; this.pics = []; this.group.clear();
  }
  /** Bill's shoes, in his size. */
  private async shoes(bent: (g: THREE.BufferGeometry, name: string) => void) {
    const n = (k: string) => this.id.get(k)!, pair = async (S: 'L' | 'R') => { await turn(); const m = S === 'R' ? 1 : -1, a = this.at[n('foot.' + S)].toArray(), up = this.at[n('lowerleg01.' + S)], o = shoe(m, [n('foot.' + S), n('toe.' + S), n('lowerleg01.' + S)], [m * (up.x - a[0]) / (up.y - a[1]), (a[2] - up.z) / (up.y - a[1])], !!this.man.shoes?.boot); for (let i = 0; i < o.position.length; i++) o.position[i] = o.position[i] * this.size + a[i % 3]; return o; }, both = [await pair('L'), await pair('R')], g = new THREE.BufferGeometry(), size = { position: 3, normal: 3, uv: 2, tag: 3, skinIndex: 4, skinWeight: 4 } as const;
    for (const [k, w] of Object.entries(size) as [keyof typeof size, number][]) { const [a, b] = both.map(o => o[k]), all = k === 'skinIndex' ? new Uint8Array(a.length + b.length) : new Float32Array(a.length + b.length); all.set(a); all.set(b, a.length); g.setAttribute(k, new THREE.BufferAttribute(all, w)); } g.setIndex(new THREE.BufferAttribute(new Uint16Array([...both[0].index, ...both[1].index.map(i => i + both[0].position.length / 3)]), 1)); bent(g, 'shoes');
  }
  /** Takes the sleeves off the jacket, as a thing of their own that can be there without it. Each point knows how far down the arm it is, 1 at the elbow and 2 below it: they thin out towards the shoulder, whichever way the forearm points. */
  private cut(coat: THREE.SkinnedMesh, rig: THREE.Skeleton, wool: THREE.Material) {
    const g = coat.geometry, { position: p, skinIndex: b, skinWeight: w } = g.attributes, n = p.count, down = new Float32Array(n), v = new V(), arm = new Map<number, 'L' | 'R'>(), fore = new Set<number>(); this.id.forEach((i, name) => { const m = /^(?:upperarm|lowerarm)\w*\.([LR])$/.exec(name); if (m) { arm.set(i, m[1] as 'L' | 'R'); if (name.startsWith('lower')) fore.add(i); } });
    const line = Object.fromEntries((['L', 'R'] as const).map(s => { const a = this.at[this.id.get('upperarm01.' + s)!], d = this.at[this.id.get('lowerarm01.' + s)!].clone().sub(a); return [s, { a, d: d.divideScalar(d.lengthSq()) }]; }));
    for (let i = 0; i < n; i++) { let much = 0, low = 0, s: 'L' | 'R' = 'L'; for (let k = 0; k < 4; k++) { const j = b.getComponent(i, k), o = arm.get(j), m = w.getComponent(i, k); if (o) { much += m; s = o; if (fore.has(j)) low += m; } } down[i] = Math.max(low, much * soft(0.02, 0.5, v.fromBufferAttribute(p, i).sub(line[s].a).dot(line[s].d))) + low; }
    const ix = g.index!.array, on: number[] = [], off: number[] = []; for (let i = 0; i < ix.length; i += 3) (Math.max(down[ix[i]], down[ix[i + 1]], down[ix[i + 2]]) > 0.02 ? on : off).push(ix[i], ix[i + 1], ix[i + 2]);
    g.setAttribute('down', new THREE.BufferAttribute(down, 1)); const h = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) h.setAttribute(k, a); h.setIndex(on);
    g.setIndex(off); const m = new THREE.SkinnedMesh(h, wool); m.name = 'sleeves'; m.bindMode = THREE.DetachedBindMode; m.bind(rig, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.renderOrder = 4; m.layers.enable(PANEL); this.solid.push(m); this.group.add(m);
  }

  /** Whether the view is meant for the keys and he sits in the way of it. */
  blocks(eye: THREE.Vector3, look: THREE.Vector3) {
    if (!this.done) return false; const inv = this.world.clone().invert(), a = eye.clone().applyMatrix4(inv), b = look.clone().applyMatrix4(inv), L = this.line, at = (n: string) => this.P[this.id.get(n)!]; L[0].copy(at('root')); L[1].copy(at('spine02')); L[2].copy(at('neck01')); L[3].copy(at('head')).add(new V(0, 10, -70));
    let near = 1e9, end = 1e9; for (let k = 0; k < 3; k++) for (let i = 0; i <= 6; i++) { const p = L[k].clone().lerp(L[k + 1], i / 6), d = b.clone().sub(a), t = sat(p.clone().sub(a).dot(d) / d.lengthSq()); near = Math.min(near, a.clone().addScaledVector(d, t).distanceTo(p)); end = Math.min(end, b.distanceTo(p)); }
    return this.away = end > 260 && near < (this.away ? 250 : 190);
  }
  /** Where something of him is, in his millimetres. */
  point(what: 'face' | 'ember' | 'foot', out: THREE.Vector3) { const j = this.file; if (!j) return false; if (what === 'face') out.copy(this.P[this.id.get('head')!]); else if (what === 'ember') { if (!this.smoke) return false; out.set(...j.tip!).applyMatrix4(this.stub.matrix); } else out.set(this.treads!.toe[0] * this.size, this.floor + 30, this.treads!.toe[1] * this.size); return true; }
  /** How much of him is there, and how much of it but his arms. */
  show(here: number, rest: number, day: number) {
    if (this.purse && this.unlit !== this.dry) this.purse(this.unlit = this.dry); this.u.uHere.value = here; this.u.uDay.value = day; this.u.uRest.value = rest; this.group.visible = here > 0; for (const o of this.body) o.visible = rest > 0 && !(this.dry && this.smoky(o)); for (const o of this.solid) o.castShadow = here > 0.5;
  }
  private smoky(o: THREE.Object3D) { return o.name === 'cigarette' || o === this.smoke?.mesh || o === this.puff?.group; }
  /** While `f` draws what the piano mirrors, all of him is there, also when only his arms are wanted in the picture. */
  mirrored(here: number, f: () => void) { const u = this.u.uRest, was = u.value, seen = this.body.map(o => o.visible); if (here > 0) { u.value = here; for (const o of this.body) o.visible = !(this.dry && o.name === 'cigarette'); } try { f(); } finally { u.value = was; this.body.forEach((o, i) => { o.visible = seen[i]; }); } }
  /** The song he plays. */
  hear(tr: Track | null) { if (tr === this.of) return; this.of = tr; this.feel = tr ? feel(tr) : null; this.held = tr ? busy(tr) : [[], []]; this.smokes = tr && this.man.smokes ? draws(tr) : []; this.playing = null; if (tr) this.man.listen?.(tr); }
  /** How a hand with nothing to play is held. */
  free(hand: 0 | 1, t: number, q: Float32Array) { if (this.man.hand) this.man.hand(gap(this.held, hand, t), q); }
  /** What goes on at a moment of the song, and how he holds himself then. */
  private moment(t: number, tr: Track, hold: THREE.Vector3[] | null): [Moment, Pose] {
    // Where the hands are about to be and have been: he leans with them, slowly.
    const o = tmp; let x = 0, z = 0, apart = 0, w = 0; for (let k = -5; k <= 5; k++) { const g = Math.exp(-k * k / 9), s = t + k * 0.22; pose(tr, 0, s, o); const a = o[0], c = o[2]; if (hold) { this.free(0, s, o); hold[0].x += g * o[0]; hold[0].y += g * o[1]; hold[0].z += g * o[2]; hold[1].x += g * o[3]; hold[1].y += g * o[4]; hold[1].z += g * o[5]; } pose(tr, 1, s, o); const b = -o[0], d = o[2]; if (hold) { this.free(1, s, o); hold[2].x -= g * o[0]; hold[2].y += g * o[1]; hold[2].z += g * o[2]; hold[3].x -= g * o[3]; hold[3].y += g * o[4]; hold[3].z -= g * o[5]; } x += g * (a + b) / 2; z += g * (c + d) / 2; apart += g * (b - a); w += g; } x /= w; z /= w; apart /= w; if (hold) for (const h of hold) h.divideScalar(w);
    // His whole body goes to where both hands have business for longer, so that neither arm has to reach across it.
    let mid = 0, much = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-k * k / 8), s = t + k * 0.7; pose(tr, 0, s, o); mid += g * o[0]; pose(tr, 1, s, o); mid -= g * o[0]; much += 2 * g; } mid /= much;
    const [nod, loud] = this.feel?.(t) ?? [0, 0], T = this.treads!, k = this.size, rest = { x: this.at[this.id.get('foot.L')!].x, z: this.at[this.id.get('foot.L')!].z }, s = T.step(this.pedal, this.step), gaze = this.face.uGaze.value, lid = glance(t, gaze);
    return [{ t, end: tr.frames / tr.fps, floor: this.floor, nod, loud, air: breath(this.smokes, t), x, z, apart, side: Math.max(-1, Math.min(1, (x + 20) / 210)), over: 1.15 * Math.tanh(mid / 95), pedal: this.pedal, treadle: [T.toe[0] * k, T.toe[1] * k], feet: { L: [Math.min(rest.x, T.toe[0] * k - 142), ANKLE[1] * k + this.sole, rest.z], R: [s.x * k, s.y * k - this.floor, s.z * k] }, hands: [gap(this.held, 0, t), gap(this.held, 1, t)], foot: gap([UNKNOWN, tr.pedal ?? UNKNOWN], 1, t) },
      { shift: [0, 0, 0], hips: [0, 0, 0], turn: {}, shoulder: { L: [0, 0, 0], R: [0, 0, 0] }, foot: {}, knee: {}, gaze, lid, mouth: 0 }];
  }
  /** His trunk and head, and whatever bones he has besides his limbs, from the hips up. */
  private trunk(p: Pose, q = new Q(), e = new THREE.Euler(), v = new V()) {
    const { P, R, at } = this, B = this.file!.bones; for (let n = 0; n < B.length; n++) { if (LIMB.test(B[n].name)) continue; const o = B[n].parent, a = p.turn[B[n].name]; if (o < 0) { P[n].copy(at[n]).add(v.set(...p.shift)); R[n].setFromEuler(e.set(p.hips[0] * D, p.hips[1] * D, p.hips[2] * D, 'YXZ')); continue; } P[n].copy(v.copy(at[n]).sub(at[o]).applyQuaternion(R[o])).add(P[o]); R[n].copy(R[o]); if (a) R[n].premultiply(q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ'))); }
  }
  /** Where the middle of his skull is at any moment of the song, in his millimetres, without moving him: a camera has to know before he gets up. */
  head(t: number, out: THREE.Vector3) { const j = this.file, tr = this.of; if (!j || !tr) return false; const { P, R } = this, was = P.map(x => x.clone()), turned = R.map(x => x.clone()), look = this.face.uGaze.value.clone(), [m, p] = this.moment(t, tr, null); this.man.move(m, p); this.trunk(p); const h = this.id.get('head')!; out.set(...j.skull).sub(this.at[h]).applyQuaternion(R[h]).add(P[h]); was.forEach((x, i) => { P[i].copy(x); R[i].copy(turned[i]); }); this.face.uGaze.value.copy(look); return true; }
  /** Bend the body to where the hands are, then bring the forearms to the elbows. Called with both skeletons set for the moment. */
  seat(t: number, sk: Skeleton[], tr: Track, here: number) {
    if (!this.file) return; const { P, R, at, id, file: man } = this, B = man.bones, q = new Q(), e = new THREE.Euler(), v = new V(), i = (n: string) => id.get(n)!, hold = [new V(), new V(), new V(), new V()], [now, p] = this.moment(t, tr, hold), { air, loud } = now, chest = air.chest; this.man.move(now, p); this.man.after?.(now, p); this.trunk(p, q, e, v);
    const bone = (n: number, r: THREE.Quaternion | null) => { const o = B[n].parent; P[n].copy(v.copy(at[n]).sub(at[o]).applyQuaternion(R[o])).add(P[o]); R[n].copy(R[o]); if (r) R[n].premultiply(r); };
    // Each limb: shoulder or hip from the trunk, the end where it has to be, the joint between them by length.
    const limb = (up: number, lo: number, end: THREE.Vector3, rest: THREE.Vector3, pole: THREE.Vector3) => { const l1 = at[up].distanceTo(at[lo]), l2 = at[lo].distanceTo(rest); joint(P[up], end, l1, l2, pole, P[lo]); const a = new V().copy(at[lo]).sub(at[up]).applyQuaternion(R[up]).normalize(), b = new V().copy(P[lo]).sub(P[up]).normalize(); R[up].premultiply(new Q().setFromUnitVectors(a, b)); };
    for (const [s, S] of [[0, 'L'], [1, 'R']] as const) {
      const m = s ? -1 : 1, k = sk[s], n = k.M.length - 1, flip = new M4().makeScale(m, 1, 1), W = k.P[0].clone().applyMatrix4(flip).applyMatrix4(this.toBody), rest = new V(...man.wrist[S]), c = i('clavicle.' + S), up = i('upperarm01.' + S), lo = i('lowerarm01.' + S), out = W.x * -m;
      bone(c, q.setFromEuler(e.set(0, m * 0.05 * soft(330, 150, out) - m * 0.1 * soft(260, 420, out), m * (0.02 * chest + 0.03 * loud), 'YXZ'))); { const a = p.shoulder[S]; if (a[0] || a[1] || a[2]) R[c].premultiply(q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ'))); } bone(up, null); const slow = hold[s * 2].applyMatrix4(this.toBody), { x: ty, y: tx, z: tz } = hold[s * 2 + 1], held = new Q().setFromRotationMatrix(this.toBody).multiply(q.setFromAxisAngle(UP, ty)).multiply(q.setFromAxisAngle(RIGHT, tx)).multiply(q.setFromAxisAngle(NEAR, tz)); /* the elbow follows how the hand is held over a second or two, not every turn of it */
      const pole = elbow(P[up], slow, at[up].distanceTo(at[lo]), at[lo].distanceTo(rest), held, -m, (P[i('root')].x + P[i('spine01')].x * 2) / 3, new V(), this.man.elbows); limb(up, lo, W, rest, pole);
      // The forearm in the hand's own frame, from the wrist towards this elbow.
      const E = P[lo].clone().applyMatrix4(this.toHand).applyMatrix4(flip), r = k.R[n], a = ARM.clone().applyQuaternion(r), d = E.sub(k.P[n]).normalize(), to = new Q().setFromUnitVectors(a, d).multiply(r); r.slerp(to, ease(here)); k.M[n].compose(k.P[n], r, new V(1, 1, 1));
      this.bones[lo].matrixWorld.copy(this.toBody).multiply(flip).multiply(k.M[n]).multiply(flip).multiply(this.bind[S]!.back); this.arms.add(lo);
      // The left foot is flat on the floor. The right one has its heel there and its ball on the pedal, see shoe.ts. A man may put either somewhere else.
      const hip = i('upperleg01.' + S), kn = i('lowerleg01.' + S), an = i('foot.' + S), toe = i('toe.' + S), o = this.step, foot = at[an].clone(), usual = now.feet[S], turned = new Q().setFromAxisAngle(UP, s ? -SPLAY.R : SPLAY.L), own: Foot | undefined = p.foot[S]; let curl = s ? o.bend : 0; foot.set(usual[0], usual[1] + this.floor, usual[2]); if (s) turned.multiply(q.setFromAxisAngle(RIGHT, o.tilt));
      if (own) { const k = own.much ?? 1, a = own.turn ?? [0, 0, 0]; foot.lerp(v.set(own.at[0], own.at[1] + this.floor, own.at[2]), k); turned.slerp(q.setFromEuler(e.set(a[0] * D, a[1] * D * m, a[2] * D * m, 'YXZ')), k); curl += ((own.bend ?? 0) * D - curl) * k; }
      bone(hip, null); limb(hip, kn, foot, at[an], new V(...p.knee[S] ?? man.knee[S])); P[an].copy(foot); R[an].copy(turned); P[toe].copy(at[toe]).sub(at[an]).applyQuaternion(turned).add(foot); R[toe].copy(turned); if (curl) R[toe].multiply(q.setFromAxisAngle(RIGHT, curl));
      R[kn].setFromUnitVectors(at[an].clone().sub(at[kn]).normalize(), foot.clone().sub(P[kn]).normalize());
    }
    const T = new M4(); this.bones.forEach((b, n) => { if (!this.arms.has(n)) b.matrixWorld.compose(P[n], R[n], ONE).multiply(T.makeTranslation(-at[n].x, -at[n].y, -at[n].z)); });
    this.man.posed?.(n => this.bones[i(n)].matrixWorld, now, p); const H = i('head'), G = this.bones[H].matrixWorld; this.crown.matrix.copy(G); this.crown.matrixWorldNeedsUpdate = true; this.face.uLid.value = p.lid; this.face.uJaw.value = p.mouth; if (!man.along || !man.tip) return;
    // His lips push the cigarette up while he draws and let it hang when they open.
    const m = new V(...man.mouth), along = new V(...man.along), up = new V(0, -man.face[2], man.face[1]), tilt = (9 * air.pull - 4 * air.part + 0.35 * chest) * D; this.stub.matrix.copy(G).multiply(T.makeTranslation(m.x, m.y, m.z)).multiply(new M4().makeRotationAxis(new V().crossVectors(along, up).normalize(), tilt)).multiply(new M4().makeTranslation(-m.x, -m.y, -m.z)); this.stub.matrixWorldNeedsUpdate = true;
    this.u.uGlow.value = 0.2 + 0.06 * Math.sin(t * 3.1) * Math.sin(t * 1.7) + 1.9 * air.glow; { const c = v.copy(along).multiplyScalar(BURN + 1).add(m).applyMatrix4(this.stub.matrix).applyMatrix4(this.world), k = 50 * this.mm.value; this.u.uCoal.value.set(c.x, c.y, c.z, this.dry ? 0 : k * k * here * (0.008 + 0.11 * air.glow * air.glow)); } this.face.uDraw.value = air.pull; this.face.uBlow.value = air.part;
    const rest = this.u.uRest.value; if (rest && this.smoke) { const s = this.smoke, b = this.puff!; if (this.playing !== this.smokes) { this.playing = this.smokes; b.play(this.smokes); } s.pulls(this.smokes, t); s.update(t, new V(...man.tip).applyMatrix4(this.stub.matrix), G, this.dry ? 0 : rest, this.u.uDay.value);
      // He blows out of the free corner of his mouth, past the cigarette and over the keys.
      const free = -Math.sign(man.along[0]), F = new V(...man.face); b.update(t, new V(free * 5, m.y, m.z).addScaledVector(F, 1).applyMatrix4(G), F.multiplyScalar(0.62).addScaledVector(up, 0.6).add(v.set(free * 0.3, 0, 0)).transformDirection(G)); }
  }
}
/** A song whose pedal nobody told of: the foot stays. */ const UNKNOWN = [-1e9];
const tmp = new Float32Array(64), LIMB = /^(clavicle|upperarm|lowerarm|upperleg|lowerleg|foot|toe)/;
const ONE = new V(1, 1, 1), RIGHT = new V(1, 0, 0), UP = new V(0, 1, 0), NEAR = new V(0, 0, 1);
