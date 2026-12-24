// The electric field between a reed and the edges of its slot, solved on a grid for wherever the reed is.
import { reeds } from '../audio/engine.ts';
/** Thickness of the pickup plate and of a reed's tip, and size of a grid cell, in millimetres. */
export const SLAB = 1.55, BLADE = 0.508; const CELL = 0.085, SWEEPS = 10;
/** How high the solder stands on a reed, from its weight: a mound as long as the pyramid whose top is half as wide as the reed. */
export const solderTall = (i: number) => reeds[i].solder / 8.9 / (0.62 * reeds[i].width * reeds[i].pyramid);
type Reed = { u: number; side: number; w: number; half: number; tall: number };
export class SlotField {
  private n = 0; readonly m: number; private v!: Float32Array; private held!: Float32Array; private at!: Float32Array; private c = document.createElement('canvas'); private d!: ImageData; private fresh = true;
  constructor(readonly span: number) { this.m = Math.round(2 * span / CELL); }
  /** Room for a picture this many millimetres wide. */
  private fit(wide: number) { const n = Math.min(190, Math.ceil(wide / CELL / 2) * 2 + 2); if (n === this.n) return; const k = n * this.m; this.n = n; this.fresh = true; this.v = new Float32Array(k).fill(0.5); this.held = new Float32Array(k); this.at = new Float32Array(k); this.c.width = n; this.c.height = this.m; this.d = new ImageData(n, this.m); }
  /** Potential: 1 on the plates, 0 on the reed and its solder, free at the edges of the picture. Cells partly inside a conductor are held partly, so nothing jumps as the reed moves. */
  private solve(q: Reed, sweeps: number) {
    const { n, m, v, held, at } = this, cover = (d: number) => Math.max(0, Math.min(1, 0.5 + d / CELL));
    for (let j = 0; j < m; j++) { const y = this.span - (j + 0.5) * CELL, slab = cover(SLAB / 2 - Math.abs(y)), blade = cover(BLADE / 2 - Math.abs(y - q.u)), s = y - q.u - BLADE / 2, lead = cover(Math.min(s + CELL, q.tall - s)); for (let i = 0; i < n; i++) { const X = (i + 0.5 - n / 2) * CELL, a = slab * cover(Math.abs(X) - q.half), d = Math.abs(X - q.side), b = Math.max(blade * cover(q.w - d), lead * cover(q.w * (1 - 0.5 * Math.max(0, s) / q.tall) - d)), k = j * n + i; held[k] = 500 * Math.max(a, b) ** 2; at[k] = a > b ? 1 : 0; } }
    for (let t = 0; t < sweeps * 2; t++) for (let j = 0; j < m; j++) { const up = j ? -n : n, down = j < m - 1 ? n : -n; for (let i = (j + t) & 1, k = j * n + i; i < n; i += 2, k += 2) { const h = held[k], s = v[i ? k - 1 : k + 1] + v[i < n - 1 ? k + 1 : k - 1] + v[k + up] + v[k + down]; v[k] += (h > 1 ? 1 : 1.8) * ((s + h * at[k]) / (4 + h) - v[k]); } }
  }
  draw(x: CanvasRenderingContext2D, q: Reed, cx: number, cy: number, mm: number, day: boolean) {
    this.fit(2 * cx / mm); const { n, m, v, d } = this, fresh = this.fresh; this.fresh = false; this.solve(q, fresh ? 260 : SWEEPS); const a = day ? [48, 90, 150] : [111, 155, 232], b = day ? [216, 69, 47] : [242, 191, 74];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i, gx = (v[i < n - 1 ? k + 1 : k] - v[i ? k - 1 : k]) / 2, gy = (v[j < m - 1 ? k + n : k] - v[j ? k - n : k]) / 2, f = Math.min(1, Math.sqrt(Math.sqrt(gx * gx + gy * gy) * 3.2)), o = k * 4; for (let c = 0; c < 3; c++) d.data[o + c] = a[c] + (b[c] - a[c]) * f; d.data[o + 3] = 235 * f * Math.sqrt(f); }
    const X = (i: number) => cx + (i + 0.5 - n / 2) * CELL * mm, Y = (j: number) => cy + ((j + 0.5) * CELL - this.span) * mm; this.c.getContext('2d')!.putImageData(d, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(this.c, X(-0.5), Y(-0.5), n * CELL * mm, m * CELL * mm);
    // Lines of equal voltage, one every 17 V.
    x.beginPath(); for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i, A = v[k], B = v[k + 1], C = v[k + n + 1], D = v[k + n], lo = Math.min(A, B, C, D), hi = Math.max(A, B, C, D), first = Math.ceil(lo * 10); if (first * 0.1 >= hi || hi - lo > 0.35) continue; const p = [A, B, C, D]; for (let c = first; c <= 9 && c * 0.1 < hi; c++) { if (c < 1) continue; let s = 0; for (let e = 0; e < 4; e++) { const g = p[e] - c * 0.1, h = p[(e + 1) % 4] - c * 0.1; if (g < 0 === h < 0) continue; const f = g / (g - h), px = X(i + [f, 1, 1 - f, 0][e]), py = Y(j + [0, f, 1, 1 - f][e]); if (s++ % 2) x.lineTo(px, py); else x.moveTo(px, py); } } }
    x.strokeStyle = day ? 'rgba(48,30,24,.3)' : 'rgba(245,236,220,.24)'; x.lineWidth = 1; x.stroke();
  }
}
