// One key, taken out of the piano and slowed down until you can watch the hammer meet the tine.
import { KEYS, LOW, tines, trace, zoneOf, type Trace } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import type { Stage } from '../scene/stage.ts'; import type { Pose } from '../scene/piano.ts'; import { Motion } from '../scene/motion.ts';
import { TIPS, ZONES, noteName } from '../palette.ts'; import { SWING, barEnd, root, tip } from '../scene/parts.ts'; import { Surface, FONT, ink, rgba } from './canvas.ts';
const TRAVEL = 0.037, RISE = 0.373, PARTS: [name: string, at: (i: number) => [number, number], dx: number, dy: number, near?: [number, number]][] = [ // `near` is where the label goes in the close-up
  ['Tone bar', i => [barEnd(i) - 34, 72], 34, -58, [30, -62]], ['Tone generator', i => [root(i) - 16, 118], -172, 16, [-20, 160]], ['Mounting spring', i => [root(i) - 104, 94], -70, -60, [-30, -96]], ['Tine', i => [root(i) + (tip(i) - root(i)) * 0.42, 135], -30, -92, [44, -62]], ['Tuning spring', i => [root(i) + (tip(i) - root(i)) * 0.82, 131], 56, -60, [16, 74]], ['Pickup', i => [tip(i) + 40, 124], 108, -40, [20, -66]],
  ['Hammer tip', () => [752, 228], -84, 44, [-88, 34]], ['Hammer', () => [790, 318], -96, 6], ['Damper felt', () => [846, 150], 22, 44], ['Bridle strap', () => [966, 222], 96, 16], ['Damper arm', () => [1060, 216], 128, -62], ['Action rail', () => [1120, 306], 74, 26], ['Key', () => [330, 345], 0, -52], ['Pedestal', () => [960, 350], 92, 64], ['Balance pin', () => [565, 392], 0, 80],
];
export class ActionView {
  key = 57; velocity = 0.62; tr!: Trace; private t0 = 0.1; private clock = 0; playing = false; labels = true; near = false; private graph: Surface; private lab: HTMLElement[] = []; private lines: SVGLineElement[] = []; pose: Pose; onchange: (() => void) | null = null;
  constructor(readonly p: Player, readonly stage: Stage, el: HTMLCanvasElement, readonly overlay: HTMLElement, svg: SVGSVGElement) {
    this.graph = new Surface(el); const z = () => new Float32Array(KEYS); this.pose = { press: z(), hammer: z(), damp: z(), glow: z(), pedal: 0, motion: new Motion() };
    for (const [n] of PARTS) { const d = document.createElement('span'); d.textContent = n; overlay.append(d); this.lab.push(d); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); svg.append(l); this.lines.push(l); }
    let on = false; const scrub = (e: PointerEvent) => { const b = el.getBoundingClientRect(), g = this.area(); this.playing = false; this.clock = this.toClock(((e.clientX - b.left - g.l) / (g.r - g.l)) * (this.end + this.lead) - this.lead); stage.wake(); this.onchange?.(); };
    el.addEventListener('pointerdown', e => { on = true; el.setPointerCapture(e.pointerId); scrub(e); }); el.addEventListener('pointermove', e => { if (on) scrub(e); }); el.addEventListener('pointerup', () => { on = false; }); this.compute();
  }
  private lead = 0.004; private get end() { return Math.max(0.012, this.tr.contact * 2.2 + 0.008); }
  compute() { this.tr = trace(this.key, this.velocity, this.p.voicing, this.p.knock); this.t0 = Math.min(0.16, 2 * TRAVEL / this.tr.speed); }
  /** Playback runs in three gears: the key stroke at 1/8, contact stretched over 2.4 s, then the ring. */
  private gears() { const c = this.tr.contact + 0.0006; return [[-this.t0, -0.0012, 1 / 8], [-0.0012, c, (c + 0.0012) / 2.4], [c, 0.042, (0.042 - c) / 3]] as const; }
  private toTime(k: number) { for (const [a, b, r] of this.gears()) { const d = (b - a) / r; if (k <= d) return { t: a + k * r, r }; k -= d; } return { t: 0.042, r: 0 }; }
  private toClock(t: number) { let k = 0; for (const [a, b, r] of this.gears()) { if (t <= b) return k + Math.max(0, t - a) / r; k += (b - a) / r; } return k; }
  get total() { return this.gears().reduce((s, [a, b, r]) => s + (b - a) / r, 0); }
  set(o: { key?: number; velocity?: number }) { if (o.key) this.key = Math.max(LOW, Math.min(LOW + KEYS - 1, o.key)); if (o.velocity) this.velocity = o.velocity; this.compute(); if (o.key) { this.stage.piano.setSolo(this.key - LOW); this.look(0.6); this.pose.press.fill(0); this.pose.hammer.fill(0); this.pose.damp.fill(0); this.pose.motion.still(); this.pose.glow.fill(0); } this.clock = this.playing ? this.clock : this.toClock(this.tr.contact * 0.45); this.stage.wake(); this.onchange?.(); }
  /** The whole action, or just the tuning fork. */
  look(d?: number) { if (this.near) this.stage.focusFork(this.key - LOW, d); else this.stage.focusKey(this.key - LOW, d); }
  strike() { this.compute(); this.clock = 0; this.playing = true; const k = this.key, v = this.velocity; this.p.down(k, v); setTimeout(() => this.p.up(k), 1500); this.stage.wake(1); this.onchange?.(); }
  enter() { this.stage.piano.setSolo(this.key - LOW); this.look(); if (!this.clock) this.clock = this.toClock(this.tr.contact * 0.45); }
  leave() { this.stage.piano.setSolo(-1); this.playing = false; }
  private area() { return { l: 54, r: this.graph.w - 16, t: 12, b: this.graph.h - 24 }; }
  update(dt: number) {
    if (this.playing) { this.clock += dt; this.stage.wake(); if (this.clock >= this.total) { this.clock = this.total; this.playing = false; this.onchange?.(); } }
    const i = this.key - LOW, { t } = this.toTime(this.clock), tr = this.tr, k = Math.max(0, Math.min(tr.tip.length - 1, Math.round(t / tr.dt))), at = (a: Float32Array) => t < 0 ? 0 : a[k];
    // Everything past the touch point uses one enlargement: the tine, the tone bar and the hammer that is pushing them.
    const p = this.pose, size = 80 / (1 + 8 * tr.swing / 0.012), y = Array.from({ length: 8 }, (_, m) => t < 0 ? 0 : tr.modes[k * 8 + m]), met = tines[i].hit.reduce((s, q, m) => m === 4 ? s : s + q * y[m], 0), dent = Math.max(0, at(tr.hammer) - met), touch = t >= 0 && t <= tr.contact && dent > 0;
    p.squash = touch ? 0.052 * (1 - Math.exp(-dent * size / 0.052)) : 0; let h = t < 0 ? Math.pow(Math.max(0, 1 + t / this.t0), 2) : touch ? 1 + (met * size + p.squash) / RISE : 1 + (at(tr.hammer) * size) / RISE; if (t > tr.contact) h = Math.max(0.88, h);
    p.press[i] = Math.min(1, Math.pow(Math.max(0, 1 + (t + 0.004) / this.t0), 2) * 1.06); p.hammer[i] = h; p.damp[i] = Math.min(1, h / 0.35); p.motion.hold(i, y, size); p.glow[i] = t > 0 ? Math.min(1, 0.25 + Math.abs(at(tr.tip)) / tr.swing * 0.5) : 0;
  }
  drawLabels() {
    const i = this.key - LOW; PARTS.forEach(([, f, wx, wy, close], n) => { const show = !this.near || close; this.lab[n].style.display = this.lines[n].style.display = show ? '' : 'none'; if (!show) return; const [dx, dy] = this.near ? close! : [wx, wy]; let [sx, sy] = f(i); const h = this.pose.hammer[i], turn = n === 6 || n === 7 ? [985, 278, SWING * h] : n === 8 || n === 10 ? [1180, 266, -0.062 * this.pose.damp[i]] : null;
      if (turn) { const [cx, cy, a] = turn, u = sx - cx, v = sy - cy; sx = cx + u * Math.cos(a) - v * Math.sin(a); sy = cy + u * Math.sin(a) + v * Math.cos(a); }
      const [x, y] = this.stage.project(i, sx, sy), l = this.lab[n], s = this.lines[n]; const sc = Math.min(1, this.overlay.clientWidth / 1100), X = x + dx * sc, Y = Math.max(64, y + dy * sc); /* clear of the menu */ l.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%)`; const hy = dy < 0 ? 10 : -10; s.setAttribute('x1', String(x)); s.setAttribute('y1', String(y)); s.setAttribute('x2', String(X)); s.setAttribute('y2', String(Math.abs(dy) < 30 ? Y : Y + hy)); });
  }
  drawGraph() {
    if (!this.graph.fit()) return; const { x } = this.graph, g = this.area(), tr = this.tr, z = ZONES[zoneOf(this.key)], span = this.end + this.lead, X = (t: number) => g.l + (t + this.lead) / span * (g.r - g.l), rows = [['Force', tr.force, z, 1], ['Tine', tr.tip, ink(0.95), 0], ['Voltage', tr.volt, '#6f9be8', 0]] as const, n = Math.floor(this.end / tr.dt), H = (g.b - g.t) / 3;
    x.fillStyle = rgba(z, 0.1); x.fillRect(X(0), g.t, X(tr.contact) - X(0), g.b - g.t);
    rows.forEach(([name, a, c, pos], r) => { const top = g.t + r * H, mid = pos ? top + H - 5 : top + H / 2, amp = pos ? H - 10 : H / 2 - 5; let m = 1e-12; for (let k = 0; k < n; k++) m = Math.max(m, Math.abs(a[k])); x.strokeStyle = ink(0.14); x.lineWidth = 1; x.beginPath(); x.moveTo(g.l, mid); x.lineTo(g.r, mid); x.stroke(); x.beginPath(); x.moveTo(g.l, mid); x.lineTo(X(0), mid); for (let k = 0; k < n; k += 2) x.lineTo(X(k * tr.dt), mid - a[k] / m * amp); x.strokeStyle = c; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); if (pos) { x.lineTo(X(n * tr.dt), mid); x.lineTo(g.l, mid); x.fillStyle = rgba(z, 0.22); x.fill(); } x.fillStyle = ink(0.65); x.font = `500 12px ${FONT}`; x.textAlign = 'right'; x.fillText(name, g.l - 8, top + H / 2 + 4); });
    x.textAlign = 'center'; x.fillStyle = ink(0.55); const step = span > 0.02 ? 5 : 2; for (let q = 0; q * 1e-3 < this.end; q += step) x.fillText(`${q} ms`, X(q * 1e-3), g.b + 17);
    const { t } = this.toTime(this.clock); if (t > -this.lead && t < this.end) { x.strokeStyle = ink(0.9); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(t), g.t); x.lineTo(X(t), g.b); x.stroke(); }
  }
  facts() { const { t, r } = this.toTime(this.clock), tr = this.tr, i = this.key - LOW; return { name: noteName(this.key), tip: TIPS[zoneOf(this.key)], peak: tr.peak.toFixed(tr.peak < 10 ? 1 : 0) + ' N', contact: (tr.contact * 1000).toFixed(2) + ' ms', speed: tr.speed.toFixed(2) + ' m/s', swing: (tr.swing * 2000).toFixed(2) + ' mm', length: tines[i].L.toFixed(0) + ' mm', now: t < 0 ? 'Key going down' : t <= tr.contact ? 'Hammer on the tine' : 'Tine ringing', slow: this.playing && r ? `${Math.round(1 / r)}× slower` : 'Paused' }; }
}
