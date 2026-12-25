// One note taken apart: the string from end to end with its hammer, and every overtone with its level and how it fades.
import { KEYS, LOW, MODES, pitch, strings, zoneOf } from './engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES, noteName } from '../palette.ts'; import { FONT, Surface, glowMode, ink, isDay, rgba } from '../views/canvas.ts'; import { speedName } from '../scene/motion.ts';
const N = 160, SHOW = 24;
/** First and last fade of an overtone, per second. */
const fades = (k: (typeof strings)[number], m: number) => { const w = k.ways[m], f = [w[1], w[3], w[5]]; return [Math.max(...f), Math.min(...f)]; };
export class PickupView {
  s: Surface; onvoice: (() => void) | null = null; private swing = 0; private pick = -1; private hit = false;
  constructor(el: HTMLCanvasElement, readonly p: Player) {
    this.s = new Surface(el);
    const at = (e: PointerEvent) => { const b = el.getBoundingClientRect(), l = this.L(), x = e.clientX - b.left, y = e.clientY - b.top; return { m: y > l.top - 20 && x > l.l && x < l.r ? Math.floor((x - l.l) / (l.r - l.l) * SHOW) : -1, string: y < l.top - 20 }; };
    el.addEventListener('pointermove', e => { const q = at(e); this.pick = q.m; el.style.cursor = q.string ? 'pointer' : 'default'; }); el.addEventListener('pointerleave', () => { this.pick = -1; });
    el.addEventListener('pointerdown', e => { if (!at(e).string) return; this.hit = true; el.setPointerCapture(e.pointerId); p.down(p.focus + LOW, 0.7); }); const up = () => { if (this.hit) p.up(p.focus + LOW); this.hit = false; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  private L() { const { w, h } = this.s, pad = Math.max(18, w * 0.05); return { l: pad, r: w - pad, mid: h * 0.24, top: h * 0.5, b: h - 34, w, h }; }
  draw(dt: number) {
    if (!this.s.fit()) return; const { x } = this.s, p = this.p, i = Math.max(0, Math.min(KEYS - 1, p.focus)), k = strings[i], l = this.L(), z = ZONES[zoneOf(i + LOW)], g = p.glow[i], v = p.motion, W = l.r - l.l, P = Math.min(SHOW, k.board.length);
    const text = (s: string, X: number, Y: number, a = 0.6, size = 12.5, align: CanvasTextAlign = 'left', weight = 500) => { x.fillStyle = ink(a); x.font = `${weight} ${size}px ${FONT}`; x.textAlign = align; x.fillText(s, X, Y); };
    // The string between the front of the plate and the bridge.
    const target = Math.min(1.2, Math.pow(p.amp[i] / (0.0016 * Math.exp(-4.6 * i / (KEYS - 1))), 0.5)) * l.h * 0.13; this.swing = target > this.swing ? target : this.swing + (target - this.swing) * Math.min(1, dt * 14);
    const sizes = Array.from({ length: MODES }, (_, m) => v.size[i * MODES + m]), big = Math.max(1e-9, ...sizes), c = this.swing / big, now = sizes.map((_, m) => v.mean(i, m) * c), X = (q: number) => l.l + W * q, H = X(k.beta);
    x.fillStyle = ink(0.16); x.beginPath(); x.roundRect(l.l - 9, l.mid - 30, 9, 60, 3); x.roundRect(l.r, l.mid - 6, 14, 46, 3); x.fill(); x.fillStyle = ink(0.07); x.fillRect(l.r - W * 0.16, l.mid + 40, W * 0.16 + 14, 9);
    if (g > 0.003) {
      const wide = (q: number) => { let e = 0; for (let m = 0; m < MODES; m++) e += (sizes[m] * Math.sin(Math.PI * (m + 1) * q)) ** 2; return Math.sqrt(e) * c * 1.2; };
      x.save(); x.globalCompositeOperation = glowMode(); x.beginPath(); for (let q = 0; q <= N; q++) x.lineTo(X(q / N), l.mid - wide(q / N) - 1); for (let q = N; q >= 0; q--) x.lineTo(X(q / N), l.mid + wide(q / N) + 1); x.closePath(); x.fillStyle = rgba(z, 0.1 + 0.28 * g); x.fill(); x.strokeStyle = rgba(z, 0.2 + 0.6 * g); x.lineWidth = 1.2; x.stroke(); x.restore();
    }
    for (let n = 0; n < k.n; n++) { const o = (n - (k.n - 1) / 2) * 7; x.beginPath(); for (let q = 0; q <= N; q++) { let d = 0; for (let m = 0; m < MODES; m++) d += now[m] * Math.sin(Math.PI * (m + 1) * q / N); x.lineTo(X(q / N), l.mid + o - d); } x.strokeStyle = ink(0.55 + 0.4 * Math.min(1, g * 3)); x.lineWidth = Math.max(1.4, k.d * (i < 26 ? 2.6 : 1.5)); x.lineJoin = 'round'; x.stroke(); }
    // Hammer: comes up from below, at the place it really strikes.
    const up = p.hammer[i], hy = l.mid + (k.n - 1) * 3.5 + 6 + (1 - up) * l.h * 0.09, hw = 15; x.fillStyle = isDay() ? '#7a4a2c' : '#a06a44'; x.fillRect(H - 4, hy + 18, 8, 26); x.fillStyle = up > 0.6 ? z : isDay() ? '#fffaf0' : '#e9e2d2'; x.strokeStyle = ink(0.3); x.lineWidth = 1; x.beginPath(); x.moveTo(H - hw * 0.55, hy + 30); x.bezierCurveTo(H - hw * 1.5, hy + 12, H - hw * 0.8, hy, H, hy); x.bezierCurveTo(H + hw * 0.8, hy, H + hw * 1.5, hy + 12, H + hw * 0.55, hy + 30); x.closePath(); x.fill(); x.stroke();
    text(noteName(i + LOW), l.l, 30, 1, 22, 'left', 700); text(`${k.f0.toFixed(1)} Hz, ${['one string', 'two strings', 'three strings'][k.n - 1]} of ${(k.L * 100).toFixed(k.L < 0.2 ? 1 : 0)} cm. ${v.speed > 0.98 ? 'Shown in real time' : `Shown at ${speedName(v.speed)} speed`}`, l.l, 50, 0.65, 13); text(`The hammer strikes at 1/${(1 / k.beta).toFixed(1)} of the length`, Math.max(H + 26, l.l + 60), l.mid + l.h * 0.13 + 14, 0.55); text('Bridge and soundboard', l.r + 14, l.mid + 66, 0.55, 12.5, 'right');
    // Overtones: level now, and a tail showing how each one fades.
    const cw = W / SHOW, tall = l.b - l.top, floor = 66, level = (m: number) => { const o = i * MODES + m, a = v.size[o] * 2 * Math.PI * pitch(i, m + 1) * 10 ** ((k.board[m][0] + k.board[m][1]) / 40); return Math.max(0, 1 + (20 * Math.log10(a + 1e-9) + 14) / floor); };
    text('Overtones', l.l, l.top - 28, 0.9, 14, 'left', 700); text(this.pick >= 0 && this.pick < P ? `Number ${this.pick + 1}: ${pitch(i, this.pick + 1).toFixed(0)} Hz, ${(1200 * Math.log2(pitch(i, this.pick + 1) / (k.f0 * (this.pick + 1)))).toFixed(0)} cents sharp of a perfect multiple. Fades ${(8.686 * fades(k, this.pick)[0]).toFixed(0)} dB a second at first, then ${(8.686 * fades(k, this.pick)[1]).toFixed(1)}.` : 'How strong each one is, and below the line how long it lasts. Point at one for its numbers.', l.l + 78, l.top - 28, 0.6);
    const base = l.top + tall * 0.6;
    for (let m = 0; m < P; m++) {
      const X0 = l.l + m * cw + cw * 0.16, w = cw * 0.68, still = Math.max(0, 1 + ((k.board[m][0] + k.board[m][1]) / 2 + 20 * Math.log10(Math.abs(Math.sin(Math.PI * (m + 1) * k.beta)) + 0.05) - 6 * Math.log2(m + 1) * 0.5 - Math.max(...k.board.map(b => b[0]))) / floor), on = m === this.pick;
      x.fillStyle = ink(on ? 0.2 : 0.09); x.fillRect(X0, base - still * tall * 0.56, w, still * tall * 0.56); if (m < MODES && g > 0.003) { const e = Math.min(1, level(m)) * tall * 0.56; x.fillStyle = rgba(z, 0.9); x.fillRect(X0, base - e, w, e); }
      const long = Math.min(1, Math.log10(1 + 6.9 / fades(k, m)[1]) / 1.5) * (tall * 0.4 - 16), quick = Math.min(1, Math.log10(1 + 6.9 / fades(k, m)[0]) / 1.5) * (tall * 0.4 - 16); x.fillStyle = ink(on ? 0.4 : 0.18); x.fillRect(X0 + w * 0.36, base + 5, w * 0.28, long); x.fillStyle = rgba(z, on ? 1 : 0.6); x.fillRect(X0 + w * 0.2, base + 5, w * 0.6, quick);
      if (cw > 20 || m % 4 === 0) text(String(m + 1), X0 + w / 2, l.b + 16, on ? 1 : 0.5, 11.5, 'center');
    }
    x.strokeStyle = ink(0.25); x.lineWidth = 1; x.beginPath(); x.moveTo(l.l, base + 2); x.lineTo(l.r, base + 2); x.stroke();
  }
}
