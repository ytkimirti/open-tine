// One key taken out of the piano. It plays along in real time, or replays a strike slowly enough to watch the hammer meet the tine or reed.
import * as THREE from 'three'; import { KEYS, LOW, REED, STRING, tines, trace, zoneOf, type Trace } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import type { Stage } from '../scene/stage.ts'; import type { Pose } from '../scene/piano.ts'; import { Motion, ROOM, ZOOM, speedName } from '../scene/motion.ts';
import { TIPS, ZONES, noteName } from '../palette.ts'; import * as tine from '../scene/parts.ts'; import * as fork from '../scene/solo.ts'; import * as reed from '../scene/reed/parts.ts'; import * as cut from '../scene/reed/solo.ts'; import { arrange, type Shape, type Spot } from './labels.ts'; import { Surface, FONT, ink, rgba } from './canvas.ts';
const FORK = ['Tone bar', 'Tone generator', 'Mounting spring', 'Tine', 'Tuning spring', 'Pickup', 'Hammer tip', 'Damper felt'];
type Frame = (on: string, press: number, h: number, damp: number, pedal: number, i: number) => THREE.Matrix4; type Box = (xs: number[], zs: number[], ys: number[]) => THREE.Vector3[];
type Kit = { Y: (y: number) => number; Z: (z: number) => number; slot: (i: number) => number; travel: number; rise: number; caught: number; lift: (p: number) => number; solids: (i: number) => { name: string; geo: THREE.BufferGeometry; on: string }[]; shared: (i: number) => { name: string; geo: THREE.BufferGeometry; on: string }[]; metal: string; frameOf: Frame; near: string[]; core: string[]; rest: string[]; behind: string[]; plain: string; view: (i: number, near: boolean, box: Box) => THREE.Vector3[]; from: number[][] };
/** What differs between the two instruments. `travel` is metres along the hammer tip's arc, `rise` how fast it climbs at the metal per unit of swing, `caught` where it rests after a blow while the key is held.
 *  Leaders may cross whatever is `behind` the mechanism, and in a close-up a name may sit on the `plain` part. `view` is what has to fit in the picture, `from` where it is seen from: whole, close up, on a small screen. */
const KIT = STRING ? (fork as unknown as { KIT: Kit }).KIT : REED ? { Y: reed.Y, Z: reed.Z, slot: reed.slot, travel: cut.TRAVEL, rise: cut.RISE, caught: cut.CHECK, lift: cut.lift, solids: cut.solids, shared: cut.shared, metal: 'Reed', frameOf: cut.frameOf as Frame, ...cut.LABELS, plain: 'Action frame', view: cut.view, from: [[0.95, 0.2, 0.27], [0.9, 0.42, 0.3], [0.66, 0.31, 0.68]] }
  : { Y: tine.Y, Z: tine.Z, slot: tine.slot, travel: 0.0426, rise: 0.3245, caught: 0.88, lift: tine.lift, solids: fork.solids, shared: fork.shared, metal: 'Tine', frameOf: fork.frameOf as Frame, near: FORK, core: ['Hammer', 'Key', 'Pedestal', 'Balance pin'], rest: ['Damper arm', 'Bridle strap', 'Action rail', 'Release bar', 'Harp support', 'Hammer flange', 'Balance rail', 'Front pin', 'Tone bar rail'], behind: ['Harp support', 'Keybed', 'Key frame', 'Front rail'], plain: 'Harp support',
    view: (i: number, near: boolean, box: Box) => near ? box([-0.2, 0.2], [tine.root(i) - 126, Math.max(tine.barEnd(i), tine.tip(i) + 62)], [66, 236]) : [...box([fork.BACK, 0.3], [88, 1290], [446, 475]), ...box([-0.2, 0.2], [540, 1268], [66, 182])], from: [[0.95, 0.2, 0.27], [0.95, 0.26, 0.24], [0.66, 0.31, 0.68]] };
const { Y, Z, slot, lift, solids, shared, frameOf } = KIT, CORE = [...KIT.near, ...KIT.core], ALL = [...CORE, ...KIT.rest];
type Local = { at: Float32Array; on: string; name: string };
export class ActionView {
  key = 57; velocity = 0.62; tr!: Trace; private t0 = 0.1; private clock = 0; playing = false; labels = true; near = false; /** Replay strikes in slow motion instead of following the playing. */ slow = false; private graph: Surface; private marks: { name: HTMLElement; g: SVGGElement }[] = []; pose: Pose; onchange: (() => void) | null = null; private own = new Motion(); private open = false; private said = '';
  private forms = new Map<number, Local[]>(); spots: (Spot | null)[] = []; private seen = ''; private steady = 0; private laid = ''; private job: Generator<undefined, void> | null = null; private fitted = '';
  constructor(readonly p: Player, readonly stage: Stage, el: HTMLCanvasElement, readonly overlay: HTMLElement, svg: SVGSVGElement) {
    this.graph = new Surface(el); const z = () => new Float32Array(KEYS); this.pose = { press: z(), hammer: z(), damp: z(), glow: z(), pedal: 0, motion: this.own };
    for (const n of ALL) { const d = document.createElement('span'); d.textContent = n; overlay.append(d); const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<line class="under"/><line/><circle r="2.6"/>'; svg.append(g); this.marks.push({ name: d, g }); }
    p.onstrike = i => { if (!this.open || !p.heldLive[i]) return; if (i + LOW !== this.key) this.show(i + LOW); if (this.slow) { this.compute(); this.clock = 0; this.playing = true; } stage.wake(1); this.onchange?.(); };
    let on = false; const scrub = (e: PointerEvent) => { const b = el.getBoundingClientRect(), g = this.area(); this.playing = false; this.clock = this.toClock(((e.clientX - b.left - g.l) / (g.r - g.l)) * (this.end + this.lead) - this.lead); stage.wake(); this.onchange?.(); };
    el.addEventListener('pointerdown', e => { on = true; el.setPointerCapture(e.pointerId); scrub(e); }); el.addEventListener('pointermove', e => { if (on) scrub(e); }); el.addEventListener('pointerup', () => { on = false; }); this.compute();
  }
  private lead = 0.004; private get end() { return Math.max(0.012, this.tr.contact * 2.2 + 0.008); }
  compute() { this.tr = trace(this.key, this.velocity, this.p.voicing, this.p.knock); this.t0 = Math.min(0.16, 2 * KIT.travel / this.tr.speed); }
  /** Playback runs in three gears: the key stroke at 1/8, contact stretched over 2.4 s, then the ring. */
  private gears() { const c = this.tr.contact + 0.0006; return [[-this.t0, -0.0012, 1 / 8], [-0.0012, c, (c + 0.0012) / 2.4], [c, 0.042, (0.042 - c) / 3]] as const; }
  private toTime(k: number) { for (const [a, b, r] of this.gears()) { const d = (b - a) / r; if (k <= d) return { t: a + k * r, r }; k -= d; } return { t: 0.042, r: 0 }; }
  private toClock(t: number) { let k = 0; for (const [a, b, r] of this.gears()) { if (t <= b) return k + Math.max(0, t - a) / r; k += (b - a) / r; } return k; }
  get total() { return this.gears().reduce((s, [a, b, r]) => s + (b - a) / r, 0); }
  set(o: { key?: number; velocity?: number }) { if (o.velocity) this.velocity = o.velocity; if (o.key) this.show(Math.max(LOW, Math.min(LOW + KEYS - 1, o.key))); else this.compute(); if (!this.playing) this.clock = this.toClock(this.tr.contact * 0.45); this.stage.wake(); this.onchange?.(); }
  /** Swap in another key where the last one stood. */
  private show(key: number) { const was = this.key; this.key = key; this.compute(); for (const a of [this.pose.press, this.pose.hammer, this.pose.damp, this.pose.glow]) a.fill(0); this.own.still(); if (!this.open) return; this.stage.piano.setSolo(key - LOW); this.stage.follow(was - LOW, key - LOW); if (this.near) this.look(0.5); }
  setSlow(on: boolean) { this.slow = on; this.playing = false; this.compute(); this.clock = this.toClock(this.tr.contact * 0.45); this.pose.squash = 0; this.stage.wake(1); this.onchange?.(); }
  /** The part of the picture between the menu and the panel, in pixels from each edge. */
  private clear() { const c = this.stage.canvas.getBoundingClientRect(), menu = document.querySelector('header')!.getBoundingClientRect(), lab = document.getElementById('lab')!.getBoundingClientRect(); return { l: 10, r: 10, t: Math.max(0, menu.bottom - c.top) + 8, b: Math.max(0, c.bottom - lab.top) + 8 }; }
  /** The whole action, or just the tuning fork. */
  look(d?: number) {
    const i = this.key - LOW, c = this.clear(), small = c.t > 90 || this.stage.canvas.clientWidth < 700, box = (xs: number[], zs: number[], ys: number[]) => xs.flatMap(x => zs.flatMap(z => ys.map(y => new THREE.Vector3(x, Y(y), Z(z))))), pts = KIT.view(i, this.near, box);
    this.stage.focus(i, pts, new THREE.Vector3().fromArray(KIT.from[this.near ? 1 : small ? 2 : 0]), { l: small ? 12 : this.near ? 120 : 46, r: small ? 12 : 46, t: c.t + (small ? 60 : 44), b: c.b + (small ? 60 : 40) }, d);
  }
  strike() { const k = this.key; this.p.down(k, this.velocity); setTimeout(() => this.p.up(k), 1500); }
  enter() { this.open = true; this.stage.piano.setSolo(this.key - LOW); this.look(); if (!this.clock) this.clock = this.toClock(this.tr.contact * 0.45); }
  leave() { this.open = false; this.stage.piano.setSolo(-1); this.playing = false; }
  private area() { return { l: 54, r: this.graph.w - 16, t: 12, b: this.graph.h - 24 }; }
  update(dt: number) {
    if (!this.slow) { // live: whatever the engine and the keys are doing now
      const q = this.p, i = this.key - LOW, o = this.pose; o.motion = q.motion; o.pedal = q.pedal; o.press[i] = q.press[i]; o.hammer[i] = REED ? q.hammer[i] : Math.max(q.hammer[i], lift(q.press[i])); o.exact = false; o.damp[i] = Math.min(1, Math.max(o.hammer[i], q.pedal)); o.glow[i] = q.glow[i];
      const f = this.facts(), now = f.now + f.slow; if (now !== this.said) { this.said = now; this.onchange?.(); } return;
    }
    this.pose.motion = this.own; this.pose.pedal = 0; this.pose.exact = true;
    if (this.playing) { this.clock += dt; this.stage.wake(); if (this.clock >= this.total) { this.clock = this.total; this.playing = false; this.onchange?.(); } }
    const i = this.key - LOW, { t } = this.toTime(this.clock), tr = this.tr, k = Math.max(0, Math.min(tr.tip.length - 1, Math.round(t / tr.dt))), at = (a: Float32Array) => t < 0 ? 0 : a[k];
    // Everything past the touch point uses one enlargement: the tine, the tone bar and the hammer that is pushing them.
    const p = this.pose, size = 10 * ZOOM / (1 + ZOOM * tr.swing / ROOM), y = Array.from({ length: 8 }, (_, m) => t < 0 ? 0 : tr.modes[k * 8 + m]), met = tines[i].hit.reduce((s, q, m) => m === 4 && !STRING ? s : s + q * y[m], 0), dent = Math.max(0, at(tr.hammer) - met), touch = t >= 0 && t <= tr.contact && dent > 0;
    p.squash = touch ? 0.052 * (1 - Math.exp(-dent * size / 0.052)) : 0; let h = t < 0 ? Math.pow(Math.max(0, 1 + t / this.t0), 2) : touch ? 1 + (met * size + p.squash) / KIT.rise : 1 + (at(tr.hammer) * size) / KIT.rise; if (t > tr.contact) h = Math.max(KIT.caught, h);
    p.press[i] = Math.min(1, Math.pow(Math.max(0, 1 + (t + 0.004) / this.t0), 2) * 1.06); p.hammer[i] = h = Math.max(h, lift(p.press[i])); p.damp[i] = Math.min(1, h); p.motion.hold(i, y, size); p.glow[i] = t > 0 ? Math.min(1, 0.25 + Math.abs(at(tr.tip)) / tr.swing * 0.5) : 0;
  }
  /** The key's parts as triangles, with fasteners reduced to boxes. */
  private shapes(i: number) {
    let q = this.forms.get(i); if (!q) this.forms.set(i, q = [...solids(i), ...shared(i)].map(({ name, geo, on }) => { let g = geo; if (/screw/i.test(name)) { g.computeBoundingBox(); const b = g.boundingBox!, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); g = new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z); } return { name, on, at: (g.index ? g.toNonIndexed() : g).attributes.position.array as Float32Array }; })); return q;
  }
  private *layout(): Generator<undefined, void> {
    const i = this.key - LOW, cam = this.stage.camera, W = this.overlay.clientWidth, H = this.overlay.clientHeight, names = this.near ? KIT.near : W < 700 ? CORE : ALL, v = new THREE.Vector3(), out: Shape[] = [], put = (q: Local, m: THREE.Matrix4, busy: boolean) => { const at = new Float32Array(q.at.length); for (let k = 0; k < at.length; k += 3) v.fromArray(q.at, k).applyMatrix4(m).toArray(at, k); out.push({ at, tag: ALL.indexOf(q.name), soft: KIT.behind.includes(q.name), plain: this.near && q.name === KIT.plain, busy }); }, p = this.pose, now = [p.press[i], this.height(i), p.damp[i], p.pedal, i] as const;
    for (const q of this.shapes(i)) put(q, frameOf(q.on, ...now), false); for (const q of this.shapes(i)) if (REED ? !['still', 'bar', 'rail'].includes(q.on) : q.on === 'hammer' || q.on === 'damper') for (const h of [0, 1]) put(q, frameOf(q.on, h, h, h, 0, i), true);
    cam.updateMatrixWorld(); const view = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(new THREE.Matrix4().makeTranslation(slot(i), 0, 0)); const all = this.shapes(i); yield; const spots = yield* arrange(out, view, W, H, this.clear(), this.marks.map(({ name }, n) => names.includes(ALL[n]) ? [name.offsetWidth, name.offsetHeight] : null));
    this.spots = spots; this.spots.forEach(s => { if (s) s.on.applyMatrix4(frameOf(all[s.shape].on, ...now).invert()); });
    this.marks.forEach(({ name, g }, n) => { const s = this.spots[n]; name.style.visibility = g.style.visibility = s ? '' : 'hidden'; if (s) { name.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`; name.classList.toggle('over', s.over); } });
  }
  /** The hammer's height as drawn. */
  private height(i: number) { return this.stage.piano.height?.(i) ?? this.pose.hammer[i]; }
  drawLabels() {
    const size = `${this.overlay.clientWidth}x${this.overlay.clientHeight}`; if (size !== this.fitted) { if (this.fitted && this.open) this.look(0.3); this.fitted = size; }
    const i = this.key - LOW, cam = this.stage.camera, c = this.clear(), look = [...cam.matrixWorld.elements].map((e, k) => (k === 12 ? e - slot(i) : e).toFixed(3)).join() + this.overlay.clientWidth + 'x' + this.overlay.clientHeight + [c.t, c.b, this.near].join(), want = look + this.key;
    this.steady = want === this.seen && !this.stage.gliding ? this.steady + 1 : 0; this.seen = want; if (!this.steady) this.job = null; else if (want !== this.laid && this.steady > 5) { // once the picture and the key have settled, a few milliseconds a frame
      this.job ??= this.layout(); for (const t = performance.now(); performance.now() - t < (this.laid.startsWith(look) ? 4 : 9);) if (this.job.next().done) { this.job = null; this.laid = want; break; }
    } this.overlay.classList.toggle('moving', !this.laid.startsWith(look));
    const all = this.shapes(i), v = new THREE.Vector3(), p = this.pose, W = this.overlay.clientWidth, H = this.overlay.clientHeight; this.spots.forEach((s, n) => { if (!s) return; v.copy(s.on).applyMatrix4(frameOf(all[s.shape].on, p.press[i], this.height(i), p.damp[i], p.pedal, i)); v.x += slot(i); v.project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, side = Math.abs(y - s.y) < s.h * 0.7, ex = side ? s.x + Math.sign(x - s.x) * (s.w / 2 + 5) : Math.min(s.x + s.w / 2 - 6, Math.max(s.x - s.w / 2 + 6, s.x + (x - s.x) * 0.25)), ey = side ? s.y : s.y + Math.sign(y - s.y) * (s.h / 2 + 1), [a, b, o] = this.marks[n].g.children; for (const l of [a, b]) for (const [k, q] of [['x1', x], ['y1', y], ['x2', ex], ['y2', ey]] as const) l.setAttribute(k, q.toFixed(1)); o.setAttribute('cx', x.toFixed(1)); o.setAttribute('cy', y.toFixed(1)); });
  }
  drawGraph() {
    if (!this.slow || !this.graph.fit()) return; const { x } = this.graph, g = this.area(), tr = this.tr, z = ZONES[zoneOf(this.key)], span = this.end + this.lead, X = (t: number) => g.l + (t + this.lead) / span * (g.r - g.l), rows = [['Force', tr.force, z, 1], [KIT.metal, tr.tip, ink(0.95), 0], [STRING ? 'Sound' : 'Voltage', tr.volt, '#6f9be8', 0]] as const, n = Math.floor(this.end / tr.dt), H = (g.b - g.t) / 3;
    x.fillStyle = rgba(z, 0.1); x.fillRect(X(0), g.t, X(tr.contact) - X(0), g.b - g.t);
    rows.forEach(([name, a, c, pos], r) => { const top = g.t + r * H, mid = pos ? top + H - 5 : top + H / 2, amp = pos ? H - 10 : H / 2 - 5; let m = 1e-12; for (let k = 0; k < n; k++) m = Math.max(m, Math.abs(a[k])); x.strokeStyle = ink(0.14); x.lineWidth = 1; x.beginPath(); x.moveTo(g.l, mid); x.lineTo(g.r, mid); x.stroke(); x.beginPath(); x.moveTo(g.l, mid); x.lineTo(X(0), mid); for (let k = 0; k < n; k += 2) x.lineTo(X(k * tr.dt), mid - a[k] / m * amp); x.strokeStyle = c; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); if (pos) { x.lineTo(X(n * tr.dt), mid); x.lineTo(g.l, mid); x.fillStyle = rgba(z, 0.22); x.fill(); } x.fillStyle = ink(0.65); x.font = `500 12px ${FONT}`; x.textAlign = 'right'; x.fillText(name, g.l - 8, top + H / 2 + 4); });
    x.textAlign = 'center'; x.fillStyle = ink(0.55); const step = span > 0.02 ? 5 : 2; for (let q = 0; q * 1e-3 < this.end; q += step) x.fillText(`${q} ms`, X(q * 1e-3), g.b + 17);
    const { t } = this.toTime(this.clock); if (t > -this.lead && t < this.end) { x.strokeStyle = ink(0.9); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(t), g.t); x.lineTo(X(t), g.b); x.stroke(); }
  }
  facts() { const { t, r } = this.toTime(this.clock), tr = this.tr, i = this.key - LOW; return { name: noteName(this.key), tip: TIPS[zoneOf(this.key)], peak: tr.peak.toFixed(tr.peak < 10 ? 1 : 0) + ' N', contact: (tr.contact * 1000).toFixed(2) + ' ms', speed: tr.speed.toFixed(2) + ' m/s', swing: (tr.swing * 2000).toFixed(2) + ' mm', length: tines[i].L.toFixed(0) + ' mm', ...(this.slow ? { now: t < 0 ? 'Key going down' : t <= tr.contact ? `Hammer on the ${KIT.metal.toLowerCase()}` : `${KIT.metal} ringing`, slow: this.playing && r ? `${Math.round(1 / r)}× slower` : 'Paused' } : { now: this.p.glow[i] > 0.03 ? `${KIT.metal} ringing` : this.p.press[i] > 0.5 ? 'Key down' : 'At rest', slow: this.p.motion.speed > 0.98 ? 'Real time' : `Vibration at ${speedName(this.p.motion.speed)}` }) }; }
}
