// All the strings from above, where they really lie. Each fans out by how far it is swinging and bends the way the engine says it bends.
import { BASS, KEYS, LOW, MODES, STRING, strings, tines, zoneOf } from './engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES, noteName } from '../palette.ts';
import { FONT, Surface, glowMode, ink, isDay, rgba } from '../views/canvas.ts'; import { SPACE, count, far, inset, isBlack, lane, near, thick } from './parts.ts';
const N = 40, BACK = -2134, OPEN = 303, MID = 20, HALF = 767, STEP = (lane(KEYS - 1) - lane(0)) / (KEYS - 1), sine = Array.from({ length: MODES }, (_, m) => Float32Array.from({ length: N + 1 }, (_, k) => Math.sin(Math.PI * (m + 1) * k / N)));
export class Harp {
  s: Surface; hover = -1; private swing = new Float32Array(KEYS); private still: HTMLCanvasElement | null = null; private key = '';
  constructor(el: HTMLCanvasElement, readonly p: Player, readonly compact = false) { this.s = new Surface(el); void STRING; }
  /** The piano lies on its side: the keyboard at the left on wide screens would hide the names, so it stays at the bottom, stretched to fill the width. */
  private map() { const { w, h } = this.s, pad = this.compact ? 10 : Math.max(14, w * 0.035), t = this.compact ? 10 : h * 0.05, b = h - (this.compact ? 10 : h * 0.14), kx = (w - 2 * pad) / (2 * HALF), ky = (b - t) / (OPEN - BACK); return { X: (x: number) => w / 2 + (x - MID) * kx, Y: (z: number) => b - (OPEN - z) * ky, kx, ky, b, lw: kx * STEP }; }
  keyAt(x: number) { const at = (x - this.s.w / 2) / this.map().kx + MID; let i = 0; for (let k = 1; k < KEYS; k++) if (Math.abs(lane(k) - at) < Math.abs(lane(i) - at)) i = k; return Math.abs(lane(i) - at) < STEP ? i : -1; }
  private back(w: number, h: number) { // everything that never moves
    const key = `${w}x${h}${isDay()}`; if (this.still && this.key === key) return this.still; this.key = key; const c = this.still ??= document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = h * d; const x = c.getContext('2d')!, { X, Y, kx } = this.map(); x.scale(d, d);
    const line = (pts: readonly (readonly [number, number])[], fill: string) => { x.beginPath(); for (const [a, z] of pts) x.lineTo(X(a), Y(z)); x.closePath(); x.fillStyle = fill; x.fill(); };
    const shell = (d: number) => inset(d).map(([u, z]) => [u, Math.min(OPEN, z)] as const); line(shell(37), ink(0.05)); line([...shell(37), ...shell(100).reverse()], ink(0.06)); line([[-690, 40], [714, 30], [714, OPEN], [-690, OPEN]], ink(0.06));
    const bridge = (a: number, b: number) => { x.beginPath(); for (let i = a; i <= b; i++) { const f = far(i); x.lineTo(X(f[0]), Y(f[2])); } x.lineWidth = Math.max(4, 26 * kx); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = ink(0.13); x.stroke(); }; bridge(BASS, KEYS - 1); bridge(0, BASS - 1);
    for (let i = KEYS - 1; i >= 0; i--) for (let k = 0, n = count(i); k < n; k++) { const o = (k - (n - 1) / 2) * SPACE, a = near(i), b = far(i); x.beginPath(); x.moveTo(X(a[0] + o), Y(a[2])); x.lineTo(X(b[0] + o), Y(b[2])); x.lineWidth = Math.max(0.5, thick(i) * kx * 1.1); x.strokeStyle = i < BASS ? (isDay() ? 'rgba(150,84,44,.6)' : 'rgba(226,150,98,.5)') : ink(0.3); x.stroke(); }
    return c;
  }
  draw(dt: number) {
    const s = this.s; if (!s.fit()) return; const { x, w, h } = s, { X, Y, kx, b, lw } = this.map(), day = isDay(); x.drawImage(this.back(w, h), 0, 0, w, h);
    for (let i = 0; i < KEYS; i++) {
      const g = this.p.glow[i], z = ZONES[zoneOf(i + LOW)], A = near(i), B = far(i), ax = X(A[0]), ay = Y(A[2]), bx = X(B[0]), by = Y(B[2]), target = Math.min(1.25, Math.pow(this.p.amp[i] / 0.0014, 0.5)) * (this.compact ? 12 : 22); this.swing[i] = target > this.swing[i] ? target : this.swing[i] + (target - this.swing[i]) * Math.min(1, dt * 14);
      if (g > 0.004) {
        const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len, v = this.p.motion, big = Math.max(1e-9, ...Array.from({ length: MODES }, (_, m) => v.size[i * MODES + m])), k = this.swing[i] / big, at = (q: number, d: number) => [ax + (bx - ax) * q / N + nx * d, ay + (by - ay) * q / N + ny * d] as const;
        const wide = Float32Array.from({ length: N + 1 }, (_, q) => { let e = 0; for (let m = 0; m < MODES; m++) e += (v.size[i * MODES + m] * sine[m][q]) ** 2; return Math.sqrt(e) * k; });
        x.save(); x.globalCompositeOperation = glowMode(); x.beginPath(); for (let q = 0; q <= N; q++) x.lineTo(...at(q, wide[q] + 0.8)); for (let q = N; q >= 0; q--) x.lineTo(...at(q, -wide[q] - 0.8)); x.closePath(); x.fillStyle = rgba(z, 0.12 + 0.4 * g); x.fill(); x.lineWidth = 1.2; x.strokeStyle = rgba(z, 0.25 + 0.7 * g); x.stroke(); x.restore();
        const now = Array.from({ length: MODES }, (_, m) => v.mean(i, m) * k); x.beginPath(); for (let q = 0; q <= N; q++) { let d = 0; for (let m = 0; m < MODES; m++) d += now[m] * sine[m][q]; x.lineTo(...at(q, d)); } x.lineWidth = Math.max(1.1, thick(i) * kx * 1.6); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = ink(0.4 + 0.6 * Math.min(1, g * 2)); x.stroke();
        const r = x.createRadialGradient(bx, by, 0, bx, by, 26 * g + 4); if (!day) { r.addColorStop(0, rgba(z, g * 0.6)); r.addColorStop(1, rgba(z, 0)); x.fillStyle = r; x.fillRect(bx - 30, by - 30, 60, 60); }
      }
      // Hammer under its string, damper on top of it.
      if (!this.compact) {
        const hx = X(lane(i)), hy = Y(0), up = this.p.hammer[i]; x.fillStyle = up > 0.05 ? rgba(z, 0.35 + 0.65 * up) : ink(0.2); x.beginPath(); x.roundRect(hx - lw * 0.36, hy - 4, lw * 0.72, 8, 2); x.fill();
        const ky = b + h * 0.03, kh = Math.max(16, h * 0.065), on = this.p.press[i], bl = isBlack(i); x.fillStyle = bl ? (day ? '#2a1d1a' : '#050304') : ink(day ? 0.14 : 0.82); x.fillRect(hx - lw / 2 + 0.5, ky, lw - 1, bl ? kh * 0.68 : kh); if (on > 0.02) { x.fillStyle = rgba(z, on); x.fillRect(hx - lw / 2 + 0.5, ky, lw - 1, bl ? kh * 0.68 : kh); }
        if ((i + LOW) % 12 === 0 && lw > 4) { x.fillStyle = ink(0.55); x.font = `500 11px ${FONT}`; x.textAlign = 'center'; x.fillText(noteName(i + LOW), hx, ky + kh + 14); }
      }
    }
    if (!this.compact && this.hover >= 0) {
      const i = this.hover, t = strings[i], a = near(i), f = far(i); x.beginPath(); x.moveTo(X(a[0]), Y(a[2])); x.lineTo(X(f[0]), Y(f[2])); x.lineWidth = 2.4; x.strokeStyle = ink(0.85); x.stroke();
      const bx = Math.min(w - 222, Math.max(8, X(lane(i)) + 14)), y = 12, q = [`${noteName(i + LOW)}  ${t.f0.toFixed(1)} Hz`, `${['One string', 'Two strings', 'Three strings'][count(i) - 1]}, ${(t.L * 100).toFixed(t.L < 0.2 ? 1 : 0)} cm`, `Pulled with ${Math.round(t.T * count(i) / 9.81)} kg`, `Swing ${(this.p.amp[i] * 2000).toFixed(2)} mm`];
      x.fillStyle = day ? 'rgba(255,248,235,.94)' : 'rgba(26,16,20,.92)'; x.beginPath(); x.roundRect(bx, y, 212, 90, 8); x.fill(); x.textAlign = 'left'; q.forEach((l, k) => { x.fillStyle = ink(k ? 0.75 : 1); x.font = `${k ? 500 : 700} ${k ? 12.5 : 14}px ${FONT}`; x.fillText(l, bx + 12, y + 22 + k * 19); });
    }
    void tines;
  }
}
