// The harp or the reed bars from above: every tine or reed at its true length, fanned out by how far it is really swinging.
import { KEYS, LOW, REED, reeds, tines, zoneOf } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES, noteName } from '../palette.ts';
import * as tine from '../scene/parts.ts'; import * as reed from '../scene/reed/parts.ts'; import { Surface, ink, FONT, rgba, glowMode, isDay } from './canvas.ts';
const { root, tip, isBlack } = REED ? reed : tine, [NEAR, FAR] = REED ? [Math.min(root(0), root(KEYS - 1), root(32)) - 46, reed.BACK[0] + 22] : [540, 1190], FULL = REED ? 0.0035 : 0.006;
const N = 18, F1 = Array.from({ length: N + 1 }, (_, k) => { const s = k / N; return s * s * (6 - 4 * s + s * s) / 3; });
const F2 = (i: number) => tines[i].shape[1];
export class Harp {
  s: Surface; hover = -1; private swing = new Float32Array(KEYS);
  constructor(el: HTMLCanvasElement, readonly p: Player, readonly compact = false) { this.s = new Surface(el); }
  private box() { const { w, h } = this.s, pad = this.compact ? 12 : Math.max(14, w * 0.035); return { l: pad, r: w - pad, t: this.compact ? 12 : h * 0.07, b: h - (this.compact ? 12 : h * 0.13) }; }
  private lane(i: number) { const b = this.box(); return b.l + (i + 0.5) * (b.r - b.l) / KEYS; }
  keyAt(x: number) { const b = this.box(), i = Math.floor((x - b.l) / (b.r - b.l) * KEYS); return i >= 0 && i < KEYS ? i : -1; }
  draw(dt: number) {
    const s = this.s; if (!s.fit()) return; const { x } = s, b = this.box(), H = b.b - b.t, lw = (b.r - b.l) / KEYS, Yp = (sx: number) => b.b - (sx - NEAR) / (FAR - NEAR) * H, day = isDay();
    // Rails follow the tines' curve.
    const rail = (f: (i: number) => number, a: number, c: number, fill: string) => { x.beginPath(); for (let i = 0; i < KEYS; i++) x.lineTo(this.lane(i), Yp(f(i) + a)); for (let i = KEYS - 1; i >= 0; i--) x.lineTo(this.lane(i), Yp(f(i) + c)); x.closePath(); x.fillStyle = fill; x.fill(); };
    if (REED) this.bars(x, Yp, lw); else { rail(root, -118, -30, ink(0.07)); rail(tip, 80, 165, ink(0.07)); }
    for (let i = 0; i < KEYS; i++) {
      const X = this.lane(i), y0 = Yp(root(i)), y1 = Yp(tip(i)), z = ZONES[zoneOf(i + LOW)], g = this.p.glow[i], L = y0 - y1;
      const wide = REED ? lw * reeds[i].width / 13.953 : Math.max(1.2, lw * 0.13);
      if (REED) { x.fillStyle = ink(i === this.hover ? 0.62 : g > 0.02 ? 0.13 : 0.34); x.fillRect(X - wide / 2, y1, wide, L); if (g <= 0.02) this.solder(x, X, y1, wide, L * reeds[i].pyramid / reeds[i].L, 0.8); }
      else {
        x.fillStyle = ink(0.16); x.fillRect(X - lw * 0.17, Yp(root(i) - 22), lw * 0.34, Math.abs(Yp(root(i) - 22) - y0));
        x.fillStyle = ink(i === this.hover ? 0.6 : 0.26); x.fillRect(X - Math.max(0.5, lw * 0.045), y1, Math.max(1, lw * 0.09), L);
        const sp = y0 - L * tines[i].spring / tines[i].L; x.fillStyle = ink(0.42); x.fillRect(X - lw * 0.12, sp - 3, lw * 0.24, 6);
      }
      const target = Math.pow(this.p.amp[i] / FULL, 0.55), reach = lw * 3.3; this.swing[i] = target > this.swing[i] ? target : this.swing[i] + (target - this.swing[i]) * Math.min(1, dt * 14);
      const a = this.swing[i] * reach;
      if (g > 0.004) {
        x.save(); x.globalCompositeOperation = glowMode();
        {
          const b2 = Math.min(1, Math.pow(this.p.amp2[i] / 0.0014, 0.6)) * reach * 0.5, grad = x.createLinearGradient(X - a - 2, 0, X + a + 2, 0), c = (k: number) => rgba(z, Math.min(1, k * (0.18 + g * 0.82)));
          grad.addColorStop(0, c(0.95)); grad.addColorStop(0.12, c(0.5)); grad.addColorStop(0.5, c(0.26)); grad.addColorStop(0.88, c(0.5)); grad.addColorStop(1, c(0.95));
          x.beginPath(); for (let d = -1; d <= 1; d += 2) for (let k = 0; k <= N; k++) { const q = d < 0 ? k : N - k, sh = F2(i)[Math.min(16, Math.round(q / N * 16))]; x.lineTo(X + d * (a * F1[q] + Math.abs(b2 * sh) + (REED ? wide / 2 : 0.9)), y0 - L * q / N); } x.closePath(); x.fillStyle = grad; x.fill();
          if (!day && g > 0.25) { const r = x.createRadialGradient(X, y1, 0, X, y1, lw * 2.2 + a); r.addColorStop(0, rgba(z, g * 0.5)); r.addColorStop(1, rgba(z, 0)); x.fillStyle = r; x.fillRect(X - lw * 3 - a, y1 - lw * 3 - a, lw * 6 + a * 2, lw * 6 + a * 2); }
        }
        x.restore();
        // The wire or reed itself, bent by every mode the engine is running, on the slow clock.
        const v = this.p.motion, A = this.p.amp[i]; if (A > 1e-7) { const e = a / A, m = Array.from({ length: 8 }, (_, q) => q === 4 ? 0 : v.mean(i, q) * e), sh = tines[i].shape; x.beginPath(); for (let k = 0; k <= 16; k++) x.lineTo(X + m.reduce((s, u, q) => s + u * sh[q][k], 0), y0 - L * k / 16); x.strokeStyle = ink(0.35 + 0.6 * Math.min(1, g * 2)); x.lineWidth = wide; x.lineJoin = 'round'; x.lineCap = REED ? 'butt' : 'round'; x.stroke(); if (REED) this.solder(x, X + m.reduce((s, u, q) => s + u * sh[q][16], 0), y1, wide, L * reeds[i].pyramid / reeds[i].L, 1); }
      }
      // Pickup, lit by the signal it is putting out.
      if (REED) { if (g > 0.02) { const e = Yp(tip(i) + reed.SLOT_END + 4), c = x.createLinearGradient(0, e, 0, e - lw * 3); c.addColorStop(0, rgba(z, 0.25 + 0.75 * g)); c.addColorStop(1, rgba(z, 0)); x.fillStyle = c; x.fillRect(X - lw * 0.42, e - lw * 3, lw * 0.84, lw * 3); } }
      else { const py = Yp(tip(i) + 14), pw = lw * 0.62; x.fillStyle = ink(0.22); x.beginPath(); x.moveTo(X, py + 5); x.lineTo(X + pw * 0.42, py - 2); x.lineTo(X - pw * 0.42, py - 2); x.fill();
      const ph = Math.abs(Yp(tip(i) + 70) - py) - 2; x.fillStyle = g > 0.02 ? rgba(z, 0.25 + 0.75 * g) : ink(0.13); x.fillRect(X - pw / 2, py - 2 - ph, pw, ph); }
      if (!this.compact) { // one key per lane along the bottom edge
        const ky = b.b + H * 0.045, kh = Math.max(16, H * 0.07), on = this.p.press[i]; x.fillStyle = isBlack(i) ? (day ? '#2a1d1a' : '#050304') : ink(day ? 0.14 : 0.82); x.fillRect(X - lw / 2 + 0.6, ky, lw - 1.2, isBlack(i) ? kh * 0.68 : kh); if (on > 0.02) { x.fillStyle = rgba(z, on); x.fillRect(X - lw / 2 + 0.6, ky, lw - 1.2, isBlack(i) ? kh * 0.68 : kh); }
        if ((i + LOW) % 12 === 0 && lw > 5) { x.fillStyle = ink(0.55); x.font = `500 11px ${FONT}`; x.textAlign = 'center'; x.fillText(noteName(i + LOW), X, ky + kh + 14); }
      }
    }
    if (!this.compact && this.hover >= 0) { const i = this.hover, t = tines[i], X = Math.min(s.w - 214, Math.max(8, this.lane(i) + 14)), yy = b.t + 4, q = [`${noteName(i + LOW)}  ${t.f0.toFixed(1)} Hz`, REED ? `Reed ${t.L.toFixed(1)} mm, solder ${reeds[i].solder.toFixed(0)} mg` : `Tine ${t.L.toFixed(1)} mm, spring ${t.springMass.toFixed(2)} g`, `Swing ${(this.p.amp[i] * 2000).toFixed(2)} mm`]; x.fillStyle = day ? 'rgba(255,248,235,.94)' : 'rgba(26,16,20,.92)'; x.beginPath(); x.roundRect(X, yy, 206, 70, 8); x.fill(); x.textAlign = 'left'; q.forEach((l, k) => { x.fillStyle = ink(k ? 0.75 : 1); x.font = `${k ? 500 : 700} ${k ? 12.5 : 14}px ${FONT}`; x.fillText(l, X + 12, yy + 22 + k * 19); }); }
  }
  /** The two reed bars with their screws, and the slotted plates the reed tips swing through. */
  private bars(x: CanvasRenderingContext2D, Yp: (sx: number) => number, lw: number) {
    for (const h of [0, 1] as const) {
      const [a, b] = reed.HALVES[h] as readonly [number, number], l = this.lane(a) - lw * 0.46, r = this.lane(b) + lw * 0.46, d = (r - l) / (b - a + 0.92);
      x.fillStyle = ink(0.09); x.beginPath(); for (let i = a; i <= b; i++) x.lineTo(i === a ? l : i === b ? r : this.lane(i), Yp(root(i) - 34)); for (let i = b; i >= a; i--) x.lineTo(i === a ? l : i === b ? r : this.lane(i), Yp(root(i))); x.closePath(); x.fill();
      x.fillStyle = ink(0.17); x.beginPath(); x.moveTo(r, Yp(reed.BACK[h])); x.lineTo(l, Yp(reed.BACK[h])); x.lineTo(l, Yp(reed.combFront(a)));
      for (let i = a; i <= b; i++) { const w = d * (reeds[i].width / 2 + reeds[i].side) / 13.953, X = this.lane(i), f = Yp(reed.combFront(i)), e = Yp(tip(i) + reed.SLOT_END); x.lineTo(X - w, f); x.lineTo(X - w, e); x.lineTo(X + w, e); x.lineTo(X + w, f); } x.lineTo(r, Yp(reed.combFront(b))); x.closePath(); x.fill();
      for (let i = a; i <= b; i++) { const y = Yp(root(i) - 14); x.fillStyle = ink(0.24); x.beginPath(); x.arc(this.lane(i), y, lw * 0.3, 0, 7); x.fill(); x.fillStyle = ink(0.4); x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(this.lane(i) + lw * 0.19 * Math.cos(k * Math.PI / 3 + i), y + lw * 0.19 * Math.sin(k * Math.PI / 3 + i)); x.fill(); }
    }
  }
  private solder(x: CanvasRenderingContext2D, X: number, y: number, w: number, l: number, a: number) { x.fillStyle = ink(a); x.fillRect(X - w / 2, y, w, l); x.fillStyle = isDay() ? 'rgba(255,255,255,.35)' : 'rgba(40,24,26,.32)'; x.fillRect(X - w / 4, y + l * 0.2, w / 2, l * 0.5); }
}
