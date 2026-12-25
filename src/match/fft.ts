/** In-place complex FFT of a power of two. `sign` -1 goes forward, 1 back (unscaled). */
export class FFT {
  private cos: Float64Array; private sin: Float64Array; private flip: Uint32Array;
  constructor(readonly n: number) { this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos(2 * Math.PI * i / n)); this.sin = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin(2 * Math.PI * i / n)); const b = Math.log2(n); this.flip = Uint32Array.from({ length: n }, (_, i) => { let r = 0; for (let k = 0; k < b; k++) r = r << 1 | i >> k & 1; return r >>> 0; }); }
  run(re: Float64Array, im: Float64Array, sign: 1 | -1) {
    const { n, cos, sin, flip } = this; for (let i = 0; i < n; i++) { const j = flip[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, d = n / s; for (let i = 0; i < n; i += s) for (let j = i, k = 0; j < i + h; j++, k += d) { const c = cos[k], w = sign * sin[k], a = re[j + h] * c - im[j + h] * w, b = re[j + h] * w + im[j + h] * c; re[j + h] = re[j] - a; im[j + h] = im[j] - b; re[j] += a; im[j] += b; } }
  }
}
