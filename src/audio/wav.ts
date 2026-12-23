export function wav(L: Float32Array, R: Float32Array, sr: number, bits: 16 | 24 = 24) {
  const n = L.length, b = bits / 8, d = new DataView(new ArrayBuffer(44 + n * 2 * b)), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); d.setUint32(4, 36 + n * 2 * b, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true);
  d.setUint32(24, sr, true); d.setUint32(28, sr * 2 * b, true); d.setUint16(32, 2 * b, true); d.setUint16(34, bits, true); s(36, 'data'); d.setUint32(40, n * 2 * b, true);
  const top = 2 ** (bits - 1) - 1;
  for (let i = 0, o = 44; i < n; i++) for (const x of [L[i], R[i]]) {
    const v = Math.round(Math.max(-1, Math.min(1, x)) * top);
    if (bits === 16) d.setInt16(o, v, true); else { d.setUint8(o, v & 255); d.setUint8(o + 1, v >> 8 & 255); d.setUint8(o + 2, v >> 16 & 255); }
    o += b;
  }
  return d.buffer;
}
