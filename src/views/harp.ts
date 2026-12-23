// The harp from above: every tine at its true length, fanned out by how far it is really swinging.
import { KEYS, LOW, tines, zoneOf } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES, noteName } from '../palette.ts';
import { root, tip, isBlack } from '../scene/parts.ts'; import { Surface, ink, FONT, rgba, gold, blue, glowMode, isDay } from './canvas.ts';
const N = 18, F1 = Array.from({ length: N + 1 }, (_, k) => { const s = k / N; return s * s * (6 - 4 * s + s * s) / 3; });
const F2 = (i: number) => tines[i].shape[1];
export class Harp {
  s: Surface; slow = false; hover = -1; private froze: Float32Array | null = null; private t = 0; private swing = new Float32Array(KEYS);
  constructor(el: HTMLCanvasElement, readonly p: Player, readonly compact = false) { this.s = new Surface(el); }
  private box() { const { w, h } = this.s, pad = this.compact ? 12 : Math.max(14, w * 0.035); return { l: pad, r: w - pad, t: this.compact ? 12 : h * 0.07, b: h - (this.compact ? 12 : h * 0.13) }; }
  private lane(i: number) { const b = this.box(); return b.l + (i + 0.5) * (b.r - b.l) / KEYS; }
  keyAt(x: number) { const b = this.box(), i = Math.floor((x - b.l) / (b.r - b.l) * KEYS); return i >= 0 && i < KEYS ? i : -1; }
  setSlow(on: boolean) { this.slow = on; this.t = 0; this.froze = on ? this.p.modes.slice() : null; }
  /** Slow replay re-reads the state whenever something louder happens, so it follows the music in glimpses. */
  private capture() { let a = 0, b = 0; const f = this.froze!; for (let i = 0; i < KEYS; i++) { a += Math.abs(this.p.amp[i]); b += Math.hypot(f[i * 5], f[KEYS * 5 + i * 5]); } if (a > b * 1.3 || this.t > 7) { this.froze = this.p.modes.slice(); this.t = 0; } }
  draw(dt: number) {
    const s = this.s; if (!s.fit()) return; const { x } = s, b = this.box(), H = b.b - b.t, lw = (b.r - b.l) / KEYS, Yp = (sx: number) => b.b - (sx - 540) / (1190 - 540) * H, day = isDay();
    if (this.slow && this.froze) { this.t += dt; this.capture(); } const real = this.t / 160;
    // Rails follow the tines' curve.
    const rail = (f: (i: number) => number, a: number, c: number, fill: string) => { x.beginPath(); for (let i = 0; i < KEYS; i++) x.lineTo(this.lane(i), Yp(f(i) + a)); for (let i = KEYS - 1; i >= 0; i--) x.lineTo(this.lane(i), Yp(f(i) + c)); x.closePath(); x.fillStyle = fill; x.fill(); };
    rail(root, -118, -30, ink(0.07)); rail(tip, 80, 165, ink(0.07));
    for (let i = 0; i < KEYS; i++) {
      const X = this.lane(i), y0 = Yp(root(i)), y1 = Yp(tip(i)), z = ZONES[zoneOf(i + LOW)], g = this.p.glow[i], L = y0 - y1;
      x.fillStyle = ink(0.16); x.fillRect(X - lw * 0.17, Yp(root(i) - 22), lw * 0.34, Math.abs(Yp(root(i) - 22) - y0));
      x.fillStyle = ink(i === this.hover ? 0.6 : 0.26); x.fillRect(X - Math.max(0.5, lw * 0.045), y1, Math.max(1, lw * 0.09), L);
      const sp = y0 - L * tines[i].spring / tines[i].L; x.fillStyle = ink(0.42); x.fillRect(X - lw * 0.12, sp - 3, lw * 0.24, 6);
      const target = Math.pow(this.p.amp[i] / 0.006, 0.55), reach = lw * 3.3; this.swing[i] = target > this.swing[i] ? target : this.swing[i] + (target - this.swing[i]) * Math.min(1, dt * 14);
      const a = this.swing[i] * reach;
      if (g > 0.004 || this.slow) {
        x.save(); x.globalCompositeOperation = glowMode();
        if (!this.slow) {
          const b2 = Math.min(1, Math.pow(this.p.amp2[i] / 0.0014, 0.6)) * reach * 0.5, grad = x.createLinearGradient(X - a - 2, 0, X + a + 2, 0), c = (k: number) => rgba(z, Math.min(1, k * (0.18 + g * 0.82)));
          grad.addColorStop(0, c(0.95)); grad.addColorStop(0.12, c(0.5)); grad.addColorStop(0.5, c(0.26)); grad.addColorStop(0.88, c(0.5)); grad.addColorStop(1, c(0.95));
          x.beginPath(); for (let d = -1; d <= 1; d += 2) for (let k = 0; k <= N; k++) { const q = d < 0 ? k : N - k, sh = F2(i)[Math.min(16, Math.round(q / N * 16))]; x.lineTo(X + d * (a * F1[q] + Math.abs(b2 * sh) + 0.9), y0 - L * q / N); } x.closePath(); x.fillStyle = grad; x.fill();
          if (!day && g > 0.25) { const r = x.createRadialGradient(X, y1, 0, X, y1, lw * 2.2 + a); r.addColorStop(0, rgba(z, g * 0.5)); r.addColorStop(1, rgba(z, 0)); x.fillStyle = r; x.fillRect(X - lw * 3 - a, y1 - lw * 3 - a, lw * 6 + a * 2, lw * 6 + a * 2); }
        } else {
          const f = this.froze!, o = i * 5, M = KEYS * 5, w = 2 * Math.PI * tines[i].f0 * real, w2 = w * tines[i].ratio[1], q1 = f[o] * Math.cos(w) + f[M + o] * Math.sin(w), q2 = f[o + 1] * Math.cos(w2) + f[M + o + 1] * Math.sin(w2), A = Math.hypot(f[o], f[M + o]);
          if (A > 1e-7) { const e = Math.pow(A / 0.006, 0.55) * reach / A, c = q1 > 0 ? gold : blue, al = 0.25 + 0.75 * Math.min(1, Math.abs(q1) / A); x.beginPath(); for (let k = 0; k <= N; k++) x.lineTo(X + e * (q1 * F1[k] + q2 * F2(i)[Math.min(16, Math.round(k / N * 16))]), y0 - L * k / N); x.strokeStyle = rgba(c, al); x.lineWidth = Math.max(1.6, lw * 0.22); x.lineCap = 'round'; x.stroke(); x.lineTo(X, y1); x.lineTo(X, y0); x.fillStyle = rgba(c, al * 0.22); x.fill(); }
        }
        x.restore();
      }
      // Pickup, lit by the signal it is putting out.
      const py = Yp(tip(i) + 14), pw = lw * 0.62; x.fillStyle = ink(0.22); x.beginPath(); x.moveTo(X, py + 5); x.lineTo(X + pw * 0.42, py - 2); x.lineTo(X - pw * 0.42, py - 2); x.fill();
      const ph = Math.abs(Yp(tip(i) + 70) - py) - 2; x.fillStyle = g > 0.02 ? rgba(z, 0.25 + 0.75 * g) : ink(0.13); x.fillRect(X - pw / 2, py - 2 - ph, pw, ph);
      if (!this.compact) { // one key per lane along the bottom edge
        const ky = b.b + H * 0.045, kh = Math.max(16, H * 0.07), on = this.p.press[i]; x.fillStyle = isBlack(i) ? (day ? '#2a1d1a' : '#050304') : ink(day ? 0.14 : 0.82); x.fillRect(X - lw / 2 + 0.6, ky, lw - 1.2, isBlack(i) ? kh * 0.68 : kh); if (on > 0.02) { x.fillStyle = rgba(z, on); x.fillRect(X - lw / 2 + 0.6, ky, lw - 1.2, isBlack(i) ? kh * 0.68 : kh); }
        if ((i + LOW) % 12 === 0 && lw > 5) { x.fillStyle = ink(0.55); x.font = `500 11px ${FONT}`; x.textAlign = 'center'; x.fillText(noteName(i + LOW), X, ky + kh + 14); }
      }
    }
    if (!this.compact && this.hover >= 0) { const i = this.hover, t = tines[i], X = Math.min(s.w - 214, Math.max(8, this.lane(i) + 14)), yy = b.t + 4, q = [`${noteName(i + LOW)}  ${t.f0.toFixed(1)} Hz`, `Tine ${t.L.toFixed(1)} mm, spring ${t.springMass.toFixed(2)} g`, `Swing ${(this.p.amp[i] * 2000).toFixed(2)} mm`]; x.fillStyle = day ? 'rgba(255,248,235,.94)' : 'rgba(26,16,20,.92)'; x.beginPath(); x.roundRect(X, yy, 206, 70, 8); x.fill(); x.textAlign = 'left'; q.forEach((l, k) => { x.fillStyle = ink(k ? 0.75 : 1); x.font = `${k ? 500 : 700} ${k ? 12.5 : 14}px ${FONT}`; x.fillText(l, X + 12, yy + 22 + k * 19); }); }
  }
}
