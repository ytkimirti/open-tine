// A man at the keys: a body that follows the hands that play. This is what all of them share: his files are fetched and put together here, his arms reach for where the hands are, his feet for the pedal and the floor, and he comes and goes as a fine grain.
// Who he is, how he is dressed, what he sits on and how he moves with the music is in src/scene/men/. His frame is that of the hands, in millimetres, but stands upright where the keyboard slopes. Everything he does follows from the moment in the piece, so it is the same every time.
import { afarBent, rough } from './coarse.ts'; import { tidy } from './slim.ts'; import { PANEL } from './panel.ts'; import * as THREE from 'three'; import { locks } from './locks.ts'; import { dusty, type Seat } from './seats.ts'; import { palette, type Face, type Shared } from './paint.ts'; import { chance, type File, type Foot, type Gap, type Man, type Moment, type Parts, type Pose, type Side } from './men/man.ts';
import { Picture } from './picture.ts'; import type { Cloth } from './cloth.ts'; import { Smoke } from './smoke.ts'; import { BURN, cigarette, purse } from './cigarette.ts'; import { Breath, breath, draws, type Draw } from './breath.ts'; import { sent, told } from '../files.ts'; import { sewn } from './sew.ts'; import { ANKLE, SPLAY, shod, treads, type Step, type Treadle, type Treads } from './shoe.ts'; import { pose, type Skeleton, type Track } from './hands.ts';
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
export function elbow(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, held: THREE.Quaternion, out: number, mid: number, to: THREE.Vector3, /** What he is like, see `Man`. */ { near = 168, low = 2.2 }: { near?: number; low?: number } = {}, /** How deep a place is inside him, in millimetres, and where his wrist is at this very moment. */ inside?: (v: THREE.Vector3) => number, now = b) {
  const d = b.clone().sub(a).normalize(), down = new V(0, -1, 0).addScaledVector(d, d.y).normalize(), side = new V().crossVectors(d, down); if (side.x * out < 0) side.negate(); const back = held.clone().invert(), p = new V(), E = new V(), S = new V(), w: number[] = [], N = 28; let least = 1e9;
  for (let i = 0; i <= N; i++) { const f = (i / N * 175 - 60) / 57.3; p.copy(down).multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)); let deep = 0; if (inside) { joint(a, now, l1, l2, p, E); for (let k = 0; k < 7; k++) deep = Math.max(deep, inside(S.copy(E).lerp(now, k / 7))); } joint(a, b, l1, l2, p, E); const x = (E.x - mid) * out, lift = 1 - Math.cos(f - 0.2); E.sub(b).normalize().applyQuaternion(back); const [aside, up] = bent(E, out); w.push((aside / 0.2) ** 2 + (Math.max(0, Math.abs(up) - 0.35) / 0.25) ** 2 + low * lift + (Math.max(0, near - x) / 22) ** 2 + (deep / 5) ** 2); least = Math.min(least, w[i]); }
  to.set(0, 0, 0); w.forEach((c, i) => { const f = (i / N * 175 - 60) / 57.3, k = Math.exp((least - c) / 3); to.addScaledVector(down, k * Math.cos(f)).addScaledVector(side, k * Math.sin(f)); }); return to.normalize();
}
/** How far a hand is bent against a forearm that leaves it along `d`, in the hand's frame: towards the little finger, and up. Radians. The scan holds its hand a little to one side already. */
export const bent = (d: THREE.Vector3, out: number): [aside: number, up: number] => [Math.atan2(d.x * out, d.z) - 0.135, Math.atan2(-d.y, d.z) - 0.04];

const V_ = new V(), W_ = new V(), Q_ = new Q();
/** Where a hand rests on a leg: how far along from hip to knee, and how high over the bone the wrist is, in millimetres. Bill's. */
const LAP = { along: 0.35, over: 141 };
/** What moves with his skull, whatever else his file says. */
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
  private feel: ReturnType<typeof feel> | null = null; private held: [readonly number[], readonly number[]] = [[], []]; private of: Track | null = null; private floor = 0; /** How his right foot goes with the pedal. */ private treads: Treads | null = null; private step: Step = { x: 0, y: 0, z: 0, tilt: 0, bend: 0 }; private arms = new Set<number>(); private pics: Picture[] = [];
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
  /** What all pianos share of him, kept for as long as he sits here. */ he: Cloth | null = null;
  /** Whether he is all there and can be shown. */ done = false; private gone = false;
  /** Fetches him and puts him together, piece by piece, hidden. `prepare` makes a thing ready to be drawn before it is shown. Most of it is done by another thread (cloth.ts), and the page's part not before `after`. */
  async load(prepare: ((o: THREE.Object3D, pictures: Picture[]) => Promise<void>) | null, after?: Promise<void>) {
    const { man } = this, tex = (f: string, seen = false) => Picture.of(`${this.folder}/${f}.webp`, seen, t => { t.anisotropy = 8; this.pics.push(t); });
    const head = (async () => { const j = await told<File>(`${this.folder}/man.json`), smokes = !!(man.smokes && j.along && j.tip); this.know(j); return { j, smokes }; })(), body = sewn(this.folder, async () => { const file = sent(`${this.folder}/man.pack`); file.catch(() => {}); return { ...await head, file: await file, sleeves: man.sleeves, shoes: man.shoes?.own ? null : this.size, boot: !!man.shoes?.boot }; });
    const [{ j, smokes }, he, ...pics] = await Promise.all([head, body, ...Object.entries(man.pictures).map(async ([k, v]) => [k, await tex(k, v === 'colour')] as const)]), b = he.file; await after; if (this.gone) return; this.he = he;
    const rig = new THREE.Skeleton(this.bones, this.bones.map(() => new M4())), paint = man.dress(palette(this.who, this.u, this.face, this.mm, this.point_), Object.fromEntries(pics)), { stub, crown, chair } = this; stub.matrixAutoUpdate = crown.matrixAutoUpdate = false; this.group.add(crown, stub, chair); j.mouth = he.mouth; if (he.tip) j.tip = he.tip;
    const mouth = new V(...j.mouth), along = new V(...j.along ?? [0, 0, -1]), show = (m: THREE.Mesh, name: string, on: THREE.Object3D) => { const clear = name === 'lens'; if (!m.material) throw new Error(`${this.who} has no material for ${name}`); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = !clear; m.renderOrder = clear ? 7 : name === 'frame' ? 6 : 4; on.add(m); if (m.castShadow) this.solid.push(m); if (on !== chair) this.body.push(m); if (!clear && name !== 'shoes' && on !== chair) m.layers.enable(PANEL); return m; };
    const bent = (g: THREE.BufferGeometry, name: string) => { const m = new THREE.SkinnedMesh(g, paint[name]); m.bindMode = THREE.DetachedBindMode; m.bind(rig, new M4()); return show(m, name, this.group) as THREE.SkinnedMesh; };
    /* the same points with other corners */ const with_ = (g: THREE.BufferGeometry, ix: THREE.TypedArray) => { const o = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a); o.setIndex(new THREE.BufferAttribute(ix, 1)); return o; }, coarse = (o: THREE.Mesh, ix: THREE.TypedArray) => { o.userData.rough = with_(o.geometry, ix); o.userData.front = 1; };
    for (const p of he.pieces) {
      const g = new THREE.BufferGeometry(); const lips = p.name === 'skin' && he.lips; for (const [k, a, size, norm] of p.all) g.setAttribute(k, new THREE.BufferAttribute(lips && ['position', 'normal', 'tag'].includes(k) ? a.slice() : a, size, norm)); /* his mouth moves here and not at the other pianos */ g.setIndex(new THREE.BufferAttribute(p.ix, 1)); if (lips) this.purse = purse(g, lips);
      const m = p.on ? show(new THREE.Mesh(g, paint[p.name]), p.name, p.on === 'seat' ? chair : crown) : bent(g, p.name); if (p.rough) coarse(m, p.rough);
      if (p.sleeves) { const s = new THREE.SkinnedMesh(with_(g, p.sleeves.ix), paint.sleeves); s.name = 'sleeves'; s.bindMode = THREE.DetachedBindMode; s.bind(rig, new M4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; s.renderOrder = 4; s.layers.enable(PANEL); this.solid.push(s); this.group.add(s); coarse(s, p.sleeves.rough); }
    }
    if (smokes) show(new THREE.Mesh(cigarette(mouth, along), paint.cigarette), 'cigarette', stub);
    const part: Parts = name => this.group.getObjectByName(name) as THREE.Mesh | undefined; man.build?.({ file: j, bin: b, paint, part, put: (g, name, on) => on === 'body' ? bent(g, name) : show(new THREE.Mesh(g, paint[name]), name, on === 'seat' ? chair : crown) });
    for (const o of this.solid) { const r = o.userData.rough as THREE.BufferGeometry | undefined; if (r) { /* the shapes his own code has given his clothes since */ Object.assign(r.morphAttributes, o.geometry.morphAttributes); r.morphTargetsRelative = o.geometry.morphTargetsRelative; continue; } await turn(); const g = o.geometry; if (!g.index) continue; g.setIndex(new THREE.BufferAttribute(tidy(g.index.array, g.attributes.position.count), 1)); o.userData.rough = rough(g, 6); o.userData.front = 1; } if (this.gone) return;
    await turn(); const s: Seat = { height: j.seat, z: j.bench, floor: this.floor, dust: dusty(this.who, this.u.uRest), add: (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; chair.add(o); this.solid.push(o); return o; } }; man.sit(s); this.body.push(chair);
    await turn(); if (j.locks && man.hair) man.hair(locks(b, j, paint, this.point_, o => { crown.add(o); this.body.push(o); o.layers.enable(PANEL); }), j.locks.count, part);
    if (smokes && j.air) { await turn(); this.smoke = new Smoke(j.air, new Int8Array(b, j.air.data, j.air.size[0] * j.air.size[1] * j.air.size[2])); this.puff = new Breath(this.smoke.light); this.group.add(this.smoke.mesh, this.puff.group); this.body.push(this.smoke.mesh, this.puff.group); }
    await turn(); if (this.gone) return; await prepare?.(this.group, this.pics); if (this.gone) return; this.done = true; setTimeout(() => { if (!this.gone) void this.finer(); }, 2500);
  }
  /** Gives him fewer triangles for when he is further away, everything on him that has many. */
  finer() { return this.slim ??= Promise.all(this.solid.filter(o => (o.geometry.index?.count ?? 0) > 4000).map(async o => { const far = await afarBent(o.geometry, this.at, [0.15, 0.3, 0.6, 1.2, 2.4, 4.8]); if (!this.gone) far(o); })); } private slim: Promise<unknown> | null = null;
  /** Lets go of all he takes on the graphics card. */
  leave() {
    this.gone = true; this.done = false; this.group.visible = false; this.group.removeFromParent(); const mats = new Set<THREE.Material>(), rigs = new Set<THREE.Skeleton>();
    this.group.traverse(o => { const m = o as THREE.SkinnedMesh; o.visible = false; if (!m.isMesh) return; m.geometry.dispose(); (o.userData.rough as THREE.BufferGeometry | undefined)?.dispose(); o.userData = {}; for (const x of [m.material].flat()) mats.add(x); if (m.isSkinnedMesh) rigs.add(m.skeleton); });
    for (const m of mats) m.dispose(); for (const r of rigs) r.dispose(); for (const t of this.pics) t.leave(); this.smoke?.dispose(); this.puff?.dispose(); this.smoke = this.puff = this.purse = this.he = null; this.solid = []; this.body = []; this.pics = []; this.group.clear();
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
  /** How wide and deep his trunk is with all he wears on it, bone by bone: what his forearms have to go round. Worked out once from his clothes. */
  private round: { n: number; mid: THREE.Vector3; x: number; y: number; z: number }[] | null = null;
  private thick = [80, 80];
  private girth() {
    const B = this.file!.bones, back = B.flatMap((b, n) => /^(root|spine)/.test(b.name) ? [n] : []), low = this.at[this.id.get('root')!].y, H = 56, n_ = Math.ceil((this.at[this.id.get('spine01')!].y + 90 - low) / H), cut = Array.from({ length: n_ }, () => [[], []] as [number[], number[]]);
    for (const o of this.solid) { const g = o.geometry, ix = g.attributes.skinIndex, w = g.attributes.skinWeight, p = g.attributes.position; if (!ix || !w || /sleeves|shoes/.test(o.name)) continue; for (let i = 0; i < p.count; i += 5) { const l = cut[Math.floor((p.getY(i) - low) / H)]; if (!l) continue; let much = 0; for (let c = 0; c < 4; c++) if (back.includes(ix.getComponent(i, c))) much += w.getComponent(i, c); if (much > 0.6) { l[0].push(p.getX(i)); l[1].push(p.getZ(i)); } } }
    this.round = []; cut.forEach((l, k) => { if (l[0].length < 20) return; const y = low + (k + 0.5) * H, n = back.reduce((a, b) => Math.abs(this.at[b].y - y) < Math.abs(this.at[a].y - y) ? b : a), [x, z] = l.map(a => { a.sort((p, q) => p - q); return [a[Math.floor(a.length * 0.02)], a[Math.floor(a.length * 0.98)]]; }); this.round!.push({ n, mid: new V((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2).sub(this.at[n]), x: (x[1] - x[0]) / 2, y: H / 2, z: (z[1] - z[0]) / 2 }); }); for (const [k, S] of [[0, 'L'], [1, 'R']] as const) { const h = this.id.get('upperleg01.' + S)!, a = this.at[h], d = this.at[this.id.get('lowerleg01.' + S)!].clone().sub(a), far: number[] = [], v = new V(); for (const o of this.solid) { const g = o.geometry, ix = g.attributes.skinIndex, w = g.attributes.skinWeight, p = g.attributes.position; if (ix && w) for (let i = 0; i < p.count; i += 5) for (let c = 0; c < 4; c++) if (ix.getComponent(i, c) === h && w.getComponent(i, c) > 0.8) { v.fromBufferAttribute(p, i).sub(a); const f = v.dot(d) / d.lengthSq(); if (f > 0.3 && f < 0.9 && v.y > d.y * f) far.push(v.addScaledVector(d, -f).length()); } } far.sort((a, b) => a - b); this.thick[k] = far[Math.floor(far.length * 0.6)] ?? 80; }
    return this.round;
  }
  /** How deep the middle of a forearm is where the forearm does not fit any more. */
  private readonly inside = (v: THREE.Vector3) => { const ARM = 40, l = V_, q = Q_; let deep = 0; for (const o of this.round!) { l.copy(v).sub(this.P[o.n]).applyQuaternion(q.copy(this.R[o.n]).conjugate()).sub(o.mid); const high = 1 - soft(o.y, o.y * 2, Math.abs(l.y)); if (high <= 0) continue; const a = o.x + ARM, b = o.z + ARM, r = (Math.abs(l.x / a) ** 3 + Math.abs(l.z / b) ** 3) ** (1 / 3); /* more of a box than an egg */ if (r < 1) deep = Math.max(deep, high * (1 - r) * Math.min(a, b)); }
    for (const [k, S] of [[0, 'L'], [1, 'R']] as const) { const a = this.P[this.id.get('upperleg01.' + S)!], d = W_.copy(this.P[this.id.get('lowerleg01.' + S)!]).sub(a), f = l.copy(v).sub(a).dot(d) / d.lengthSq(); if (f > 0.1 && f < 1.1) deep = Math.max(deep, soft(0.1, 0.25, f) * (this.thick[k] + ARM - 4 - l.addScaledVector(d, -f).length())); } return deep; };
  /** How a hand with nothing to play is held. */
  free(hand: 0 | 1, t: number, q: Float32Array) { if (q[2] > 700) this.lap(hand, t, q); if (this.man.hand) this.man.hand(gap(this.held, hand, t), q); }
  /** Where a song lets a hand wait for long, it lies in the lap: every song has that at one place, right over the seat, where a man who sits low or bent has his belly. So it goes to his own leg, as far along as he can reach without his arm in his side. */
  private lap(hand: 0 | 1, t: number, q: Float32Array) {
    const j = this.file, tr = this.of; if (!j || !tr || !this.treads) return; const { P, R, at, id } = this, S = hand ? 'R' : 'L', i = (n: string) => id.get(n)!, was = P.map(x => x.clone()), turned = R.map(x => x.clone()), look = this.face.uGaze.value.clone(), [m, p] = this.moment(t, tr, null); this.man.move(m, p); this.trunk(p); this.face.uGaze.value.copy(look);
    const hip = i('upperleg01.' + S), kn = i('lowerleg01.' + S), an = i('foot.' + S), o = j.bones[hip].parent, a = at[hip].clone().sub(at[o]).applyQuaternion(R[o]).add(P[o]), own = p.foot[S], foot = new V(m.feet[S][0], m.feet[S][1] + this.floor, m.feet[S][2]); if (own) foot.lerp(new V(own.at[0], own.at[1] + this.floor, own.at[2]), own.much ?? 1);
    const { along, over } = this.man.lap ?? LAP, to = joint(a, foot, at[hip].distanceTo(at[kn]), at[kn].distanceTo(at[an]), new V(...p.knee[S] ?? j.knee[S]), new V()).lerp(a, 1 - along); to.y += over; to.applyMatrix4(this.toHand); was.forEach((x, n) => { P[n].copy(x); R[n].copy(turned[n]); });
    /* outwards first, or it would pass through his belly */ const k = soft(700, 870, q[2]), aside = soft(700, 775, q[2]); q[0] += ((hand ? -to.x : to.x) - q[0]) * aside; q[1] += (to.y - q[1]) * k; q[2] += (to.z - q[2]) * k; /* fingers a little inwards, as a hand lies that has its elbow out */ q[3] += (-0.3 - q[3]) * k; q[4] += (0.12 - q[4]) * k; q[5] += (0.2 - q[5]) * k;
  }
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
    if (!this.round) this.girth();
    const limb = (up: number, lo: number, end: THREE.Vector3, rest: THREE.Vector3, pole: THREE.Vector3) => { const l1 = at[up].distanceTo(at[lo]), l2 = at[lo].distanceTo(rest); joint(P[up], end, l1, l2, pole, P[lo]); const a = new V().copy(at[lo]).sub(at[up]).applyQuaternion(R[up]).normalize(), b = new V().copy(P[lo]).sub(P[up]).normalize(); R[up].premultiply(new Q().setFromUnitVectors(a, b)); };
    /* legs first: his arms go round them */ for (const [s, S] of [[0, 'L'], [1, 'R']] as const) {
      const m = s ? -1 : 1;
      // The left foot is flat on the floor. The right one has its heel there and its ball on the pedal, see shoe.ts. A man may put either somewhere else.
      const hip = i('upperleg01.' + S), kn = i('lowerleg01.' + S), an = i('foot.' + S), toe = i('toe.' + S), o = this.step, foot = at[an].clone(), usual = now.feet[S], turned = new Q().setFromAxisAngle(UP, s ? -SPLAY.R : SPLAY.L), own: Foot | undefined = p.foot[S]; let curl = s ? o.bend : 0; foot.set(usual[0], usual[1] + this.floor, usual[2]); if (s) turned.multiply(q.setFromAxisAngle(RIGHT, o.tilt));
      if (own) { const k = own.much ?? 1, a = own.turn ?? [0, 0, 0]; foot.lerp(v.set(own.at[0], own.at[1] + this.floor, own.at[2]), k); turned.slerp(q.setFromEuler(e.set(a[0] * D, a[1] * D * m, a[2] * D * m, 'YXZ')), k); curl += ((own.bend ?? 0) * D - curl) * k; }
      bone(hip, null); limb(hip, kn, foot, at[an], new V(...p.knee[S] ?? man.knee[S])); P[an].copy(foot); R[an].copy(turned); P[toe].copy(at[toe]).sub(at[an]).applyQuaternion(turned).add(foot); R[toe].copy(turned); if (curl) R[toe].multiply(q.setFromAxisAngle(RIGHT, curl));
      R[kn].setFromUnitVectors(at[an].clone().sub(at[kn]).normalize(), foot.clone().sub(P[kn]).normalize());
    }
    for (const [s, S] of [[0, 'L'], [1, 'R']] as const) {
      const m = s ? -1 : 1, k = sk[s], n = k.M.length - 1, flip = new M4().makeScale(m, 1, 1), W = k.P[0].clone().applyMatrix4(flip).applyMatrix4(this.toBody), rest = new V(...man.wrist[S]), c = i('clavicle.' + S), up = i('upperarm01.' + S), lo = i('lowerarm01.' + S), out = W.x * -m;
      bone(c, q.setFromEuler(e.set(0, m * 0.05 * soft(330, 150, out) - m * 0.1 * soft(260, 420, out), m * (0.02 * chest + 0.03 * loud), 'YXZ'))); { const a = p.shoulder[S]; if (a[0] || a[1] || a[2]) R[c].premultiply(q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ'))); } bone(up, null); const slow = hold[s * 2].applyMatrix4(this.toBody), { x: ty, y: tx, z: tz } = hold[s * 2 + 1], held = new Q().setFromRotationMatrix(this.toBody).multiply(q.setFromAxisAngle(UP, ty)).multiply(q.setFromAxisAngle(RIGHT, tx)).multiply(q.setFromAxisAngle(NEAR, tz)); /* the elbow follows how the hand is held over a second or two, not every turn of it */
      const pole = elbow(P[up], slow, at[up].distanceTo(at[lo]), at[lo].distanceTo(rest), held, -m, (P[i('root')].x + P[i('spine01')].x * 2) / 3, new V(), this.man.elbows, this.inside, W); limb(up, lo, W, rest, pole);
      // The forearm in the hand's own frame, from the wrist towards this elbow.
      const E = P[lo].clone().applyMatrix4(this.toHand).applyMatrix4(flip), r = k.R[n], a = ARM.clone().applyQuaternion(r), d = E.sub(k.P[n]).normalize(), to = new Q().setFromUnitVectors(a, d).multiply(r); r.slerp(to, ease(here)); k.M[n].compose(k.P[n], r, new V(1, 1, 1));
      this.bones[lo].matrixWorld.copy(this.toBody).multiply(flip).multiply(k.M[n]).multiply(flip).multiply(this.bind[S]!.back); this.arms.add(lo);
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
