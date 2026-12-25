// One tine in front of its magnet, or one reed in its slot: the field, the curve it rides on, and the voltage that comes out.
import { hears, KEYS, LOW, MODES, REED, flux, middle, reeds, setting, tines, zoneOf } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES, noteName } from '../palette.ts';
import { SlotField, SLAB, BLADE, solderTall } from './slot.ts'; import { Surface, ink, FONT, rgba, isDay } from './canvas.ts';
const SPAN = REED ? 4.2 : 5.6; // millimetres shown above and below the pole or slot
export class PickupView {
  s: Surface; private amp = 0; private second = 0; private hot: 'metal' | 'plate' | null = null; private slot = REED ? new SlotField(SPAN * 1.05) : null; private field: HTMLCanvasElement | null = null; private fieldDay = false; onvoice: (() => void) | null = null;
  constructor(el: HTMLCanvasElement, readonly p: Player) {
    this.s = new Surface(el); let x0 = 0, y0 = 0, o0 = 0, g0 = 1;
    el.addEventListener('pointerdown', e => { const q = this.at(e); if (q.x > this.L().fr) return; this.hot = this.part(q); x0 = q.x; y0 = q.y; o0 = p.voicing.offset; g0 = p.voicing.gap; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { const q = this.at(e), l = this.L(); el.style.cursor = q.x > l.fr ? 'default' : !REED ? 'grab' : this.part(q) === 'plate' ? 'ew-resize' : 'ns-resize'; if (!this.hot) return; if (!REED) el.style.cursor = 'grabbing';
      const base = REED ? reeds[p.focus].side : setting(p.focus).gap * 1000, out = REED ? (x0 > l.cx ? 1 : -1) : -1, wider = Math.max(0.55, Math.min(2.2, g0 + out * (q.x - x0) / l.mm / base)), offset = Math.max(-2, Math.min(2.5, o0 - (q.y - y0) / l.mm));
      p.setVoicing(!REED ? { offset, gap: wider } : this.hot === 'plate' ? { gap: wider } : { offset }); this.onvoice?.(); });
    const end = () => { this.hot = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  private at(e: PointerEvent) { const b = this.s.el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  /** What the pointer is over: the metal that rings, or an edge of the slot. */
  private part(q: { x: number; y: number }) { const l = this.L(), r = reeds[this.p.focus]; return REED && Math.abs(q.x - l.cx) > (r.width / 2 + r.side * this.p.voicing.gap * 0.6) * l.mm && Math.abs(q.y - l.cy) < SLAB / 2 * l.mm + 14 ? 'plate' as const : 'metal' as const; }
  private L() { const { w, h } = this.s, tall = w < 760, sp = Math.min(150, h * 0.24), top = tall ? h * 0.44 : h - sp - 34; const cy = top * 0.52, mm = Math.min(top * 0.44 / SPAN, w * (REED ? tall ? 0.062 : 0.042 : tall ? 0.034 : 0.0235)), fr = tall ? w * 0.56 : w * 0.38; return { tall, sp, top, cy, mm, fr, cx: fr / 2, pole: fr - 7.4 * mm, cl: tall ? w * 0.6 : w * 0.41, cr: tall ? w * 0.96 : w * 0.56, wl: tall ? w * 0.05 : w * 0.6, wr: w - (tall ? w * 0.05 : w * 0.035) }; }
  private paint(l: ReturnType<PickupView['L']>) { // field strength in front of the chisel, drawn once per size
    const day = isDay(), W = 220, H = 260, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, d = x.createImageData(W, H), a = day ? [48, 90, 150] : [111, 155, 232], b = day ? [216, 69, 47] : [242, 191, 74];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (H / 2 - j) / (H / 2) * SPAN * 1.05e-3, g = (1 - i / W) * (l.pole / l.mm) * 1e-3 + 1e-4, f = Math.pow(flux(u, 0, g), 0.3), band = 0.8 + 0.2 * Math.cos(f * 60), o = (j * W + i) * 4, k = Math.min(1, f * 1.15); for (let q = 0; q < 3; q++) d.data[o + q] = a[q] + (b[q] - a[q]) * k; d.data[o + 3] = 255 * Math.min(1, k ** 2.4 * 0.95 + k * 0.1) * band; }
    x.putImageData(d, 0, 0); this.field = c; this.fieldDay = day;
  }
  draw(dt: number) {
    const ow = this.s.w, oh = this.s.h; if (!this.s.fit()) return; const { x, w, h } = this.s, p = this.p, i = p.focus, l = this.L(), z = ZONES[zoneOf(i + LOW)], t = tines[i], day = isDay(); if (!REED && (!this.field || ow !== w || oh !== h || this.fieldDay !== day)) this.paint(l);
    const set = setting(i), off = set.offset + p.voicing.offset * 1e-3, gap = set.gap * p.voicing.gap, k = Math.min(1, dt * 18); this.amp += (p.amp[i] - this.amp) * k; this.second += (p.amp2[i] - this.second) * k;
    const mid = middle(i), field = (u: number, g = gap) => flux(u, 0, g, i), U = (m: number) => l.cy - (m - mid) * 1000 * l.mm, label = (s: string, X: number, Y: number, a = 0.6, sz = 13, al: CanvasTextAlign = 'left', wt = 500) => { x.fillStyle = ink(a); x.font = `${wt} ${sz}px ${FONT}`; x.textAlign = al; x.fillText(s, X, Y); };
    const ft = l.cy - SPAN * 1.05 * l.mm, fb = l.cy + SPAN * 1.05 * l.mm, sw = p.motion.tip(i, p.knock * hears(i)) * 1000 * l.mm, y0 = U(off); let end = l.pole - gap * 1000 * l.mm;
    if (REED) end = this.drawSlot(i, off - mid + sw / l.mm * 1e-3, off - mid, ft, fb);
    else {
      // Field and pole.
      x.save(); x.beginPath(); x.roundRect(0, ft, l.pole + 1, fb - ft, 14); x.clip(); x.drawImage(this.field!, 0, ft, l.pole, fb - ft); x.restore();
      x.fillStyle = day ? '#6a625e' : '#cfd2d8'; x.beginPath(); x.moveTo(l.pole, l.cy - 0.12 * l.mm); x.lineTo(l.pole + 1.9 * l.mm, l.cy - 1.9 * l.mm); x.lineTo(l.fr, l.cy - 1.9 * l.mm); x.lineTo(l.fr, l.cy + 1.9 * l.mm); x.lineTo(l.pole + 1.9 * l.mm, l.cy + 1.9 * l.mm); x.lineTo(l.pole, l.cy + 0.12 * l.mm); x.closePath(); x.fill();
      x.fillStyle = day ? '#efe6d2' : '#d9d0bd'; for (const q of [2.4, 6.7]) x.fillRect(l.pole + q * l.mm, l.cy - 4.3 * l.mm, 0.36 * l.mm, 8.6 * l.mm); for (let q = l.pole + 2.85 * l.mm, n = 0; q < l.pole + 6.5 * l.mm; q += Math.max(4, l.mm * 0.42), n++) { x.fillStyle = n % 2 ? '#a9552a' : '#c96f3a'; x.fillRect(q, l.cy - 3.7 * l.mm, Math.max(3, l.mm * 0.34), 7.4 * l.mm); }
      // The tine: envelope, then the wire where the slow clock has it.
      const A = this.amp * 1000 * l.mm, B = this.second * 1000 * l.mm, slope = (d: number) => 1 - 1.3 * d; const len = Math.max(20, end);
      x.save(); x.beginPath(); x.rect(0, ft, l.fr, fb - ft); x.clip();
      const px2 = (len / l.mm) / t.L, half = 0.95 * l.mm * 0.95; for (const [a, c] of [[A + B, 0.2], [(A + B) * 0.7, 0.14]] as const) { x.beginPath(); x.moveTo(0, y0 - half - a * slope(px2)); x.lineTo(end, y0 - half - a); x.lineTo(end, y0 + half + a); x.lineTo(0, y0 + half + a * slope(px2)); x.closePath(); x.fillStyle = rgba(z, c + 0.1 * p.glow[i]); x.fill(); }
      const m = x.createLinearGradient(0, y0 - half, 0, y0 + half); m.addColorStop(0, '#fbfbfc'); m.addColorStop(0.45, '#b9bdc6'); m.addColorStop(1, '#5c5f6b'); x.translate(0, 0); x.beginPath(); x.moveTo(0, y0 - half - sw * slope(px2)); x.lineTo(end, y0 - half - sw); x.lineTo(end, y0 + half - sw); x.lineTo(0, y0 + half - sw * slope(px2)); x.closePath(); x.fillStyle = m; x.fill(); x.restore();
    }
    x.setLineDash([3, 5]); x.strokeStyle = ink(0.35); x.lineWidth = 1; x.beginPath(); x.moveTo(0, l.cy); x.lineTo(l.cr, l.cy); x.stroke(); x.setLineDash([]); x.strokeStyle = rgba(z, 0.75); x.beginPath(); x.moveTo(end, y0); x.lineTo(l.cr, y0); x.stroke();
    label(REED ? l.tall ? 'Drag the reed' : 'Drag the reed or the edges of its slot' : l.tall ? 'Drag the tine' : 'Drag the tine to voice the harp', 14, REED ? fb - 14 : ft + 24, 0.85, 13.5, 'left', 600);
    if (REED) label(l.tall ? 'Plate, 170 V' : 'Pickup plate, 170 V', l.fr - 12, l.cy + SLAB / 2 * l.mm + 20, 0.75, 12.5, 'right'); else label('Magnet and coil', l.fr, l.cy + 4.3 * l.mm + 20, 0.6, 12.5, 'right');
    // Flux or capacitance, sharing the vertical axis with the metal.
    const cw = l.cr - l.cl, reach = Math.min(SPAN, (l.cy - ft - 38) / l.mm), at = Array.from({ length: 81 }, (_, q) => mid + (q / 40 - 1) * reach * 1e-3), tops = at.map(u => field(u, Math.min(gap, set.gap))), least = REED ? Math.min(...tops) : 0, most = Math.max(...tops), FX = (f: number) => l.cl + (REED ? 8 : 0) + (f - least) / (most - least) * cw * 0.92; x.beginPath(); for (const u of at) x.lineTo(FX(field(u)), U(u)); x.strokeStyle = ink(0.5); x.lineWidth = 1.5; x.stroke();
    const lo = off - this.amp - this.second, hi = off + this.amp + this.second; x.beginPath(); for (let q = 0; q <= 60; q++) { const u = Math.max(mid - SPAN * 1e-3, Math.min(mid + SPAN * 1e-3, lo + (hi - lo) * q / 60)); x.lineTo(FX(field(u)), U(u)); } x.strokeStyle = z; x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; x.stroke();
    const now = off + sw / l.mm * 1e-3; if (Math.abs(now - mid) < SPAN * 1e-3) { x.fillStyle = ink(1); x.beginPath(); x.arc(FX(field(now)), U(now), 5, 0, 7); x.fill(); }
    label(REED ? 'Capacitance' : 'Flux through the coil', l.cl + 14, ft + 24, 0.85, 13.5, 'left', 600);
    // Voltage over three periods and its harmonics, from every mode the engine is running. It starts where the tine crosses its rest point.
    const o = i * MODES, turn = Math.atan2(p.modes[KEYS * MODES + o], p.modes[o]) - Math.PI / 2, n = 768, v = new Float32Array(n), dtp = 3 / t.f0 / n, wv = (q: number) => off + p.tip(i, q + turn / (2 * Math.PI * t.f0)); let last = field(wv(-dtp)), pk = 1e-9; for (let q = 0; q < n; q++) { const f = field(wv(q * dtp)); v[q] = (f - last) / dtp; last = f; pk = Math.max(pk, Math.abs(v[q])); }
    const wt = l.tall ? l.top + 34 : ft, wb = l.tall ? h - l.sp - 50 : fb, wc = (wt + wb) / 2, loud = Math.min(1, Math.pow(p.glow[i], 0.6)), ht = (wb - wt) * 0.36 * loud; label('Voltage out', l.wl, wt + (l.tall ? -8 : 24), 0.85, 13.5, 'left', 600);
    x.strokeStyle = ink(0.16); x.lineWidth = 1; x.beginPath(); x.moveTo(l.wl, wc); x.lineTo(l.wr, wc); x.stroke(); x.beginPath(); for (let q = 0; q < n; q++) x.lineTo(l.wl + (l.wr - l.wl) * q / (n - 1), wc - v[q] / pk * ht); x.strokeStyle = z; x.lineWidth = 2.4; x.stroke();
    if (!day) { x.strokeStyle = rgba(z, 0.22); x.lineWidth = 9; x.stroke(); }
    const bt = h - l.sp, bb = h - 30, bars = 16, bw = (w - 28) / bars, mags: number[] = []; for (let c = 1; c <= bars; c++) { let re = 0, im = 0; for (let q = 0; q < n; q++) { const a = 2 * Math.PI * c * 3 * q / n; re += v[q] * Math.cos(a); im += v[q] * Math.sin(a); } mags.push(Math.hypot(re, im)); } const mx = Math.max(...mags, 1e-9);
    label('Harmonics', 14, bt - 8, 0.85, 13.5, 'left', 600); mags.forEach((q, c) => { const db = Math.max(0, 1 + 20 * Math.log10(q / mx + 1e-9) / 60) * loud, X = 14 + c * bw; x.fillStyle = ink(0.07); x.fillRect(X, bt + 4, bw - 6, bb - bt - 4); x.fillStyle = rgba(z, 0.45 + 0.55 * db); x.fillRect(X, bb - (bb - bt - 4) * db, bw - 6, (bb - bt - 4) * db); if (bw > 40 || c % 2 === 0) label(bw > 58 ? `${Math.round(t.f0 * (c + 1))} Hz` : String(c + 1), X + (bw - 6) / 2, h - 12, 0.55, 11.5, 'center'); });
    label(`${noteName(i + LOW)}, swinging ${(this.amp * 2000).toFixed(2)} mm`, l.wr, wt + (l.tall ? -8 : 24), 0.7, 13, 'right');
  }
  /** A reed end-on in its slot, solder on top, with the field between them solved for where the reed is now. Returns the reed's right edge. */
  private drawSlot(i: number, now: number, off: number, ft: number, fb: number) {
    const { x } = this.s, l = this.L(), p = this.p, r = reeds[i], z = ZONES[zoneOf(i + LOW)], day = isDay(), mm = l.mm, U = (m: number) => l.cy - m * mm, w = r.width / 2, half = w + r.side * p.voicing.gap, tall = solderTall(i), side = p.motion.mean(i, 4) * 1000, cx = l.cx + side * mm, u = now * 1000;
    const body = (y: number, X = cx) => { x.beginPath(); x.rect(X - w * mm, U(y + BLADE / 2), 2 * w * mm, BLADE * mm); }, drop = (y: number, X = cx) => { x.beginPath(); x.moveTo(X - w * mm, U(y + BLADE / 2)); x.lineTo(X - w * 0.5 * mm, U(y + BLADE / 2 + tall)); x.lineTo(X + w * 0.5 * mm, U(y + BLADE / 2 + tall)); x.lineTo(X + w * mm, U(y + BLADE / 2)); x.closePath(); };
    x.save(); x.beginPath(); x.roundRect(0, ft, l.fr, fb - ft, 14); x.clip(); this.slot!.draw(x, { u, side, w, half, tall }, l.cx, l.cy, mm, day);
    const steel = (a: number, b: number, c: string[]) => { const g = x.createLinearGradient(0, a, 0, b); c.forEach((q, k) => g.addColorStop(k / (c.length - 1), q)); return g; };
    x.fillStyle = steel(U(SLAB / 2), U(-SLAB / 2), day ? ['#8d8681', '#6a625e', '#4f4845'] : ['#d9dbe0', '#a5a8b0', '#6d6f79']); x.fillRect(-9, U(SLAB / 2), l.cx - half * mm + 9, SLAB * mm); x.fillRect(l.cx + half * mm, U(SLAB / 2), l.fr, SLAB * mm);
    const A = (this.amp + this.second) * 1000, o = off * 1000; if (A * mm > 1) for (const [k, c] of [[1, 0.2], [0.7, 0.16]] as const) { x.fillStyle = rgba(z, c + 0.12 * p.glow[i]); x.beginPath(); x.moveTo(l.cx - w * mm, U(o - A * k - BLADE / 2)); x.lineTo(l.cx - w * mm, U(o + A * k + BLADE / 2)); x.lineTo(l.cx - w * 0.5 * mm, U(o + A * k + BLADE / 2 + tall)); x.lineTo(l.cx + w * 0.5 * mm, U(o + A * k + BLADE / 2 + tall)); x.lineTo(l.cx + w * mm, U(o + A * k + BLADE / 2)); x.lineTo(l.cx + w * mm, U(o - A * k - BLADE / 2)); x.closePath(); x.fill(); }
    drop(u); x.fillStyle = steel(U(u + BLADE / 2 + tall), U(u + BLADE / 2), ['#c9ccd2', '#9b9ea7', '#747782']); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.stroke(); body(u); x.fillStyle = steel(U(u + BLADE / 2), U(u - BLADE / 2), ['#ffffff', '#c3c7cf', '#7c808b']); x.fill();
    x.restore(); return l.cx + w * mm;
  }
}
