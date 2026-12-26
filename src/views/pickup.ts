// One tine in front of its magnet, or one reed in its slot, in close-up on the stage: the field between them in the scene itself, and beside it the curve it rides on and the voltage that comes out.
import * as THREE from 'three'; import { hears, KEYS, LOW, MODES, REED, flux, middle, reeds, setting, tines, zoneOf } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import type { Stage } from '../scene/stage.ts'; import { ZOOM, type Motion } from '../scene/motion.ts'; import { smooth } from '../scene/flight.ts'; import { ZONES, noteName } from '../palette.ts';
import * as tine from '../scene/parts.ts'; import * as reed from '../scene/reed/parts.ts'; import { SlotField, SLAB, solderTall } from './slot.ts'; import { Surface, ink, FONT, rgba, tint, isDay } from './canvas.ts';
export type Clear = { l: number; r: number; t: number; b: number };
const SPAN = REED ? 4.2 : 5.6, WIDE = 13, MM = 0.01; // millimetres shown above and below the pole or slot, and across; world units in one
export class PickupView {
  s: Surface; onvoice: (() => void) | null = null; private amp = 0; private second = 0; private hot: 'metal' | 'plate' | null = null; /** The pointer is on something of this view. */ over = false; private i = 0; private close = 0; private clean = true; private box: Clear = { l: 0, r: 0, t: 0, b: 0 };
  private slot = REED ? new SlotField(SPAN * 1.05) : null; private c = document.createElement('canvas'); private art = new THREE.CanvasTexture(this.c); private field: THREE.Mesh; private plate: THREE.Mesh | null = null; private cut = new THREE.Plane(new THREE.Vector3(0, 0, 1), 20); private drawn = ''; private v = new THREE.Vector3(); private ready = false;
  constructor(el: HTMLCanvasElement, readonly p: Player, readonly stage: Stage) {
    this.s = new Surface(el); if (REED) { this.c.width = WIDE * 50; this.c.height = SPAN * 105; } this.art.colorSpace = THREE.SRGBColorSpace; this.field = new THREE.Mesh(new THREE.PlaneGeometry(WIDE * MM, SPAN * 2.1 * MM).rotateY(REED ? Math.PI : Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.art, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.field.renderOrder = REED ? 5 : 2; this.field.visible = false; stage.scene.add(this.field);
    const on = stage.canvas; let x0 = 0, y0 = 0, o0 = 0, g0 = 1;
    on.addEventListener('pointerdown', e => { if (this.close < 1 || e.button || !(this.hot = this.part(e))) return; e.stopImmediatePropagation(); stage.controls.enabled = false; x0 = e.clientX; y0 = e.clientY; o0 = p.voicing.offset; g0 = p.voicing.gap; on.setPointerCapture(e.pointerId); }, { capture: true });
    on.addEventListener('pointermove', e => { const q = this.close < 1 ? null : this.hot ?? this.part(e); if (!(this.over = !!q)) return; on.style.cursor = !REED ? this.hot ? 'grabbing' : 'move' : q === 'plate' ? 'ew-resize' : 'ns-resize'; if (!this.hot) return;
      const { mm, x } = this.scale(), base = REED ? reeds[this.i].side : setting(this.i).gap * 1000, out = REED ? (x0 - on.getBoundingClientRect().left > x ? 1 : -1) : -1, gap = Math.max(0.55, Math.min(2.2, g0 + out * (e.clientX - x0) / mm / base)), offset = Math.max(-2, Math.min(2.5, o0 - (e.clientY - y0) / mm));
      p.setVoicing(!REED ? { offset, gap } : this.hot === 'plate' ? { gap } : { offset }); stage.wake(1); this.onvoice?.(); });
    const end = () => { if (this.hot) stage.controls.enabled = true; this.hot = null; }; on.addEventListener('pointerup', end); on.addEventListener('pointercancel', end);
  }
  /** The middle of the pole's edge, or of the slot where it is cut open, for key i. */
  anchor(i: number) { return REED ? new THREE.Vector3(reed.slot(i), reed.PLATE_Y, reed.Z(reed.tip(i)) + 0.012) : new THREE.Vector3(tine.slot(i), tine.Y(tine.TINE_Y) - setting(i).offset * 10, tine.Z(tine.tip(i)) - setting(i).gap * 10); }
  /** What has to fit in the picture and from where. The plots keep the right side. */
  frame(i: number, c: Clear, w: number, h: number) {
    this.box = c; const a = this.anchor(i), tall = w < 760, s = SPAN * MM; a.x = 0; const at = (x: number, y: number, z: number) => a.clone().add(new THREE.Vector3(x, y, z)), pts = REED ? [-0.075, 0.075].flatMap(x => [-s, s].map(y => at(x, y, 0))) : [0.19, -0.17].flatMap(z => [-s, s].map(y => at(0, y, z)));
    return { pts, from: REED ? new THREE.Vector3(0.24, 0.2, -1) : new THREE.Vector3(1, 0.13, 0.2), clear: { l: 8, r: w * (tall ? 0.43 : 0.47), t: c.t + 8, b: tall ? c.b + (h - c.t - c.b) * 0.48 : c.b + 14 } };
  }
  private px(v: THREE.Vector3) { v.project(this.stage.camera); return [(v.x + 1) / 2 * this.stage.canvas.clientWidth, (1 - v.y) / 2 * this.stage.canvas.clientHeight]; }
  /** Pixels per millimetre at the metal's end, and where the pole or slot is in the picture. */
  private scale() { const a = this.anchor(this.i), [x, y] = this.px(this.v.copy(a)), [u, w] = this.px(this.v.copy(a).add(new THREE.Vector3(0, MM * 4, 0))); return { x, y, mm: Math.hypot(u - x, w - y) / 4 }; }
  /** What the pointer is over: the metal that rings, or an edge of the slot. */
  private part(e: PointerEvent) {
    const b = this.stage.canvas.getBoundingClientRect(), { x, y, mm } = this.scale(), X = e.clientX - b.left - x, Y = e.clientY - b.top - y; if (!REED) return X < 3 * mm && X > -16 * mm && Math.abs(Y) < SPAN * mm * 0.8 ? 'metal' as const : null; const r = reeds[this.i]; if (Math.abs(X) > 7 * mm || Math.abs(Y) > SPAN * mm) return null;
    return Math.abs(X) > (r.width / 2 + r.side * this.p.voicing.gap * 0.6) * mm && Math.abs(Y) < SLAB / 2 * mm + 14 ? 'plate' as const : 'metal' as const;
  }
  /** Sets the scene for key i, `close` of the way to the close-up. Up close every swing has its true size, so that it fits the field. */
  place(i: number, close: number, motions: Motion[]) {
    const k = smooth(0, 1, close), s = this.stage, o = this.p.voicing, a = this.anchor(i), inside = REED && close ? 1 - smooth(1.2, 3.4, s.camera.position.distanceTo(a)) : 0, key = `${i} ${close} ${close < 1 ? inside : 1} ${o.offset} ${o.gap} ${isDay()}`; this.close = close; this.i = i; s.near = k; for (const m of motions) m.zoom = ZOOM ** (1 - k); this.field.visible = close > 0; if (!s.apart) return;
    if (REED && !this.ready) this.open(); if (key === this.drawn) return; this.drawn = key; s.nudge.set(0, o.offset * MM * k, REED ? 0 : (o.gap - 1) * setting(i).gap * 10 * k); (this.field.material as THREE.MeshBasicMaterial).opacity = smooth(0.45, 1, close); this.field.position.copy(a);
    if (!REED) { this.field.position.z += WIDE * MM / 2 + 0.0005; for (const m of (s.one as { pickups?: THREE.Object3D[] }).pickups ?? []) m.position.copy(s.nudge).negate(); this.paint(); return; }
    // The plate is drawn here, so that its slot can be set and its far side cut away. Whatever else stands before the cut goes with it.
    this.field.position.z -= 0.0008; const far = reed.Z(reed.BACK[i < 32 ? 0 : 1]), edge = far + (a.z - far) * smooth(0, 0.8, close), r = reeds[i], w = (r.width / 2 + r.side * (1 + (o.gap - 1) * k)) * MM, x = reed.PITCH / 2 - 0.006, front = reed.Z(reed.combFront(i)), end = reed.Z(reed.tip(i) + reed.SLOT_END), P = this.plate!;
    // Nothing grows back in front of the camera while it is still among the parts.
    this.cut.constant = close ? -(-9 + (a.z + 0.03 + 9) * Math.max(smooth(0, 0.75, close), inside)) : 20; for (const [n, d] of [['dampers', 5], ['hammers', -0.35]] as const) s.moved[n] = d * smooth(0.05, 1, close);
    P.visible = close > 0; for (const m of this.whole) m.visible = !close; if (!close) return; const g: THREE.BufferGeometry[] = [], solid = (v: number[][]) => { const c = new THREE.Shape(); v.forEach(([X, Z], n) => n ? c.lineTo(X, -Z) : c.moveTo(X, -Z)); c.closePath(); g.push(new THREE.ExtrudeGeometry(c, { depth: reed.PLATE, bevelEnabled: false }).rotateX(-Math.PI / 2)); };
    if (edge < end) solid([[-x, front], [-w, front], [-w, end], [w, end], [w, front], [x, front], [x, edge], [-x, edge]]); else for (const d of [-1, 1]) solid([[d * x, front], [d * w, front], [d * w, edge], [d * x, edge]]); P.geometry.dispose(); P.geometry = reed.merge(g); P.position.set(a.x, reed.PLATE_Y - reed.PLATE / 2, 0);
  }
  private whole: THREE.Object3D[] = [];
  /** Readies the single key, so that nothing stutters when the piano comes apart. */
  warm() { if (REED && !this.ready) this.open(); }
  private open() {
    this.ready = true; const s = this.stage, m = new Set<THREE.Material>(); s.renderer.localClippingEnabled = true; s.one.all.traverse(o => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && !o.material.transparent) m.add(o.material); if (o instanceof THREE.Mesh && o.name === 'alu') { this.whole.push(o); this.plate ??= new THREE.Mesh(new THREE.BufferGeometry(), o.material.clone()); } });
    for (const q of m) { q.clippingPlanes = [this.cut]; q.clipShadows = true; } Object.assign(this.plate!, { castShadow: true, receiveShadow: true, visible: false }); this.stage.scene.add(this.plate!);
  }
  private painted = ''; private held = ''; private calm = 0;
  private paint() { // field strength in front of the chisel
    const day = isDay(), key = String(day); if (this.painted === key) return; this.painted = key; const W = this.c.width = 260, H = this.c.height = 224, x = this.c.getContext('2d')!, d = x.createImageData(W, H), a = day ? [48, 90, 150] : [111, 155, 232], b = day ? [216, 69, 47] : [242, 191, 74];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (H / 2 - j) / (H / 2) * SPAN * 1.05e-3, g = (1 - i / W) * WIDE * 1e-3 + 1e-4, f = Math.pow(flux(u, 0, g), 0.3), band = 0.8 + 0.2 * Math.cos(f * 60), o = (j * W + i) * 4, k = Math.min(1, f * 1.15), rim = smooth(0, 0.3, i / W) * (1 - smooth(0.8, 1, i / W) * smooth(0.05, 0.3, Math.abs(1 - j / H * 2))) * smooth(0, 0.22, Math.min(j, H - j) / H); for (let q = 0; q < 3; q++) d.data[o + q] = a[q] + (b[q] - a[q]) * k; d.data[o + 3] = 255 * Math.min(1, k ** 2 * 1.3) * band * rim * (1 - smooth(0.35, 1, Math.hypot((W - i) / W * 0.75, (H / 2 - j) / H * 2))); }
    x.putImageData(d, 0, 0); this.art.needsUpdate = true;
  }
  /** `motion` is what the key on the stage is doing, `live` whether that is what is sounding. */
  draw(dt: number, motion: Motion, live: boolean) {
    const show = smooth(0.8, 1, this.close); if (!show) { if (!this.clean) { this.s.fit(); this.clean = true; } return; } if (!this.s.fit()) return; this.clean = false;
    const { x, w, h } = this.s, p = this.p, i = this.i, z = tint(ZONES[zoneOf(i + LOW)]), t = tines[i], day = isDay(), c = this.box, tall = w < 760, at = this.scale(), mm = at.mm;
    const set = setting(i), off = set.offset + p.voicing.offset * 1e-3, gap = set.gap * p.voicing.gap, k = Math.min(1, dt * 18), glow = live ? p.glow[i] : 1; this.amp += (motion.size[i * MODES] - this.amp) * k; this.second += (motion.size[i * MODES + 1] - this.second) * k;
    const mid = middle(i), field = (u: number) => flux(u, 0, gap, i), U = (m: number) => at.y - (m - mid) * 1000 * mm, label = (s: string, X: number, Y: number, a = 0.6, sz = 13, al: CanvasTextAlign = 'left', wt = 500) => { x.fillStyle = ink(a); x.font = `${wt} ${sz}px ${FONT}`; x.textAlign = al; x.fillText(s, X, Y); };
    const sw = motion.tip(i, p.knock * hears(i)), now = off + sw, bottom = h - c.b, reach = Math.min(SPAN, (at.y - c.t - 34) / mm, tall ? 9 : (bottom - at.y - 12) / mm);
    if (REED) { const r = reeds[i], C = this.c, W = C.width, H = C.height, g = C.getContext('2d')!; g.clearRect(0, 0, W, H); this.slot!.draw(g, { u: (now - mid) * 1000, side: motion.mean(i, 4) * -1000, w: r.width / 2, half: r.width / 2 + r.side * p.voicing.gap, tall: solderTall(i) }, W / 2, H / 2, 50, day); this.art.needsUpdate = true; const key = [now, p.voicing.gap, i, day].join(); this.calm = key === this.held ? this.calm + 1 : 0; this.held = key; if (this.calm < 40) this.stage.wake(0.1); }
    x.globalAlpha = show;
    // The scene sinks into the dark behind the plots.
    const cl = tall ? w * 0.6 : w * 0.585, cr = tall ? w - 14 : w * 0.7, wl = tall ? 14 : w * 0.745, wr = w - (tall ? 14 : 28), paper = day ? '230,210,173' : '18,12,16', shade = (x0: number, y0: number, x1: number, y1: number, X: number, Y: number, W: number, H: number) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(${paper},0)`); g.addColorStop(1, `rgba(${paper},.86)`); x.fillStyle = g; x.fillRect(X, Y, W, H); };
    shade(cl - w * 0.1, 0, cl + w * 0.05, 0, cl - w * 0.1, 0, w, h); const low = at.y + reach * mm + 14; if (tall) shade(0, low - 20, 0, low + 24, 0, low - 20, w, h);
    shade(0, c.t + 74, 0, c.t + 8, 0, c.t, w, 74); // Flux or capacitance, on the same height as the metal.
    const y0 = U(off), A = this.amp + this.second, [tx] = this.px(this.v.copy(this.anchor(i)).add(new THREE.Vector3(REED ? -reeds[i].width / 200 : 0, (now - mid) * 10, REED ? 0 : gap * 10)));
    x.setLineDash([3, 5]); x.strokeStyle = ink(0.35); x.lineWidth = 1; x.beginPath(); x.moveTo(at.x + (REED ? 7 : 2) * mm, at.y); x.lineTo(cr, at.y); x.stroke(); x.setLineDash([]); x.strokeStyle = rgba(z, 0.75); x.beginPath(); x.moveTo(tx, y0); x.lineTo(cr, y0); x.stroke();
    const us = Array.from({ length: 81 }, (_, q) => mid + (q / 40 - 1) * reach * 1e-3), tops = us.map(u => flux(u, 0, Math.min(gap, set.gap), i)), least = REED ? Math.min(...tops) : 0, most = Math.max(...tops), FX = (f: number) => cl + 6 + (f - least) / (most - least) * (cr - cl) * 0.92; x.beginPath(); for (const u of us) x.lineTo(FX(field(u)), U(u)); x.strokeStyle = ink(0.5); x.lineWidth = 1.5; x.stroke();
    const lim = (u: number) => Math.max(mid - reach * 1e-3, Math.min(mid + reach * 1e-3, u)); x.beginPath(); for (let q = 0; q <= 60; q++) { const u = lim(off - A + 2 * A * q / 60); x.lineTo(FX(field(u)), U(u)); } x.strokeStyle = z; x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; x.stroke();
    if (Math.abs(now - mid) < reach * 1e-3) { x.fillStyle = ink(1); x.beginPath(); x.arc(FX(field(now)), U(now), 5, 0, 7); x.fill(); }
    const top = c.t + 18; label(REED ? 'Capacitance' : tall ? 'Flux' : 'Flux through the coil', cl, top, 0.85, 13.5, 'left', 600); label(REED ? tall ? 'Drag the reed' : 'Drag the reed or the edges of its slot' : tall ? 'Drag the tine' : 'Drag the tine to voice the harp', 18, top, 0.85, 13.5, 'left', 600);
    label(`${noteName(i + LOW)}, swinging ${(this.amp * 2000).toFixed(2)} mm`, 18, top + 19, 0.65, 12.5); if (!live) return void (x.globalAlpha = 1);
    // Voltage over three periods and its harmonics, from every mode the engine is running. It starts where the tine crosses its rest point.
    const o = i * MODES, turn = Math.atan2(p.modes[KEYS * MODES + o], p.modes[o]) - Math.PI / 2, n = 768, v = new Float32Array(n), dtp = 3 / t.f0 / n, wv = (q: number) => off + p.tip(i, q + turn / (2 * Math.PI * t.f0)); let last = field(wv(-dtp)), pk = 1e-9; for (let q = 0; q < n; q++) { const f = field(wv(q * dtp)); v[q] = (f - last) / dtp; last = f; pk = Math.max(pk, Math.abs(v[q])); }
    const T = tall ? low + 26 : c.t, B = bottom - 4, wb = T + (B - T) * 0.52, wc = (T + 26 + wb) / 2, loud = Math.min(1, Math.pow(glow, 0.6)), ht = (wb - T - 30) * 0.46 * loud; label('Voltage out', wl, T + 18, 0.85, 13.5, 'left', 600);
    x.strokeStyle = ink(0.16); x.lineWidth = 1; x.beginPath(); x.moveTo(wl, wc); x.lineTo(wr, wc); x.stroke(); x.beginPath(); for (let q = 0; q < n; q++) x.lineTo(wl + (wr - wl) * q / (n - 1), wc - v[q] / pk * ht); x.strokeStyle = z; x.lineWidth = 2.2; x.stroke(); if (!day) { x.strokeStyle = rgba(z, 0.2); x.lineWidth = 8; x.stroke(); }
    const bt = wb + 28, bb = B - 16, bars = 16, bw = (wr - wl + 4) / bars, mags: number[] = []; for (let c = 1; c <= bars; c++) { let re = 0, im = 0; for (let q = 0; q < n; q++) { const a = 2 * Math.PI * c * 3 * q / n; re += v[q] * Math.cos(a); im += v[q] * Math.sin(a); } mags.push(Math.hypot(re, im)); } const mx = Math.max(...mags, 1e-9);
    label('Harmonics', wl, bt - 9, 0.85, 13.5, 'left', 600); label(`${t.f0.toFixed(0)} Hz`, wr, bt - 9, 0.6, 12.5, 'right'); mags.forEach((q, c) => { const db = Math.max(0, 1 + 20 * Math.log10(q / mx + 1e-9) / 60) * loud, X = wl + c * bw; x.fillStyle = ink(0.09); x.fillRect(X, bt, bw - 4, bb - bt); x.fillStyle = rgba(z, 0.45 + 0.55 * db); x.fillRect(X, bb - (bb - bt) * db, bw - 4, (bb - bt) * db); if (bw > 17 || c % 2 === 0) label(String(c + 1), X + (bw - 4) / 2, B - 2, 0.55, 11, 'center'); });
    x.globalAlpha = 1;
  }
}
