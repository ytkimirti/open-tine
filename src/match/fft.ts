/** In-place complex FFT of a power of two, two steps of doubling at a time. `sign` -1 goes forward, 1 back (unscaled). */
export class FFT {
  /** The turns of every pass one after the other, as they are needed: cosine and sine of one, two and three times the angle. */ private turns: Float64Array; private swaps: Uint32Array; private odd: boolean;
  constructor(readonly n: number) {
    const b = Math.round(Math.log2(n)), swaps: number[] = []; this.odd = b % 2 === 1; let size = 0, at = 0; for (let h = this.odd ? 2 : 1; h < n; h *= 4) size += h * 6; const w = this.turns = new Float64Array(size);
    for (let h = this.odd ? 2 : 1; h < n; h *= 4) for (let k = 0; k < h; k++) for (const m of [1, 2, 3]) { const a = 2 * Math.PI * m * k / (h * 4); w[at++] = Math.cos(a); w[at++] = Math.sin(a); }
    for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < b; k++) r = r << 1 | i >> k & 1; r >>>= 0; if (r > i) swaps.push(i, r); } this.swaps = Uint32Array.from(swaps);
  }
  run(re: Float64Array, im: Float64Array, sign: 1 | -1) {
    const { n, turns, swaps } = this; for (let s = 0; s < swaps.length; s += 2) { const i = swaps[s], j = swaps[s + 1], a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; }
    let h = 1, at = 0; if (this.odd) { for (let i = 0; i < n; i += 2) { const a = re[i + 1], b = im[i + 1]; re[i + 1] = re[i] - a; im[i + 1] = im[i] - b; re[i] += a; im[i] += b; } h = 2; }
    for (; h < n; at += h * 6, h *= 4) for (let i = 0; i < n; i += h * 4) for (let k = 0, t = at, p = i, q = i + h, r = q + h, s = r + h; k < h; k++, t += 6, p++, q++, r++, s++) {
      // In bit-reversed order the second quarter holds the even odds, so it takes the double angle.
      const c1 = turns[t], s1 = sign * turns[t + 1], c2 = turns[t + 2], s2 = sign * turns[t + 3], c3 = turns[t + 4], s3 = sign * turns[t + 5];
      const br = re[q] * c2 - im[q] * s2, bi = re[q] * s2 + im[q] * c2, cr = re[r] * c1 - im[r] * s1, ci = re[r] * s1 + im[r] * c1, dr = re[s] * c3 - im[s] * s3, di = re[s] * s3 + im[s] * c3;
      const ar = re[p] + br, ai = im[p] + bi, er = re[p] - br, ei = im[p] - bi, fr = cr + dr, fi = ci + di, gr = sign * (di - ci), gi = sign * (cr - dr);
      re[p] = ar + fr; im[p] = ai + fi; re[r] = ar - fr; im[r] = ai - fi; re[q] = er + gr; im[q] = ei + gi; re[s] = er - gr; im[s] = ei - gi;
    }
  }
}
