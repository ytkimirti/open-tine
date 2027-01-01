// The biggest files, the pianist, the hands, the upright and the club, are points, directions and lists of corners: numbers that lie in rows. Those pack far better once each is kept as what it differs from
// the one a row before it, with all their low bytes together and then all the high ones. tools/pack.ts does that when the site is built, and here the very same bytes come out again.
// In front, in numbers of 4 bytes: how many bytes there are in all, in how many stretches, and for each stretch its length and how it was laid out (bytes to a number + 8 * numbers to a row).
function back(b: Uint8Array, at: number, n: number, size: number, row: number, to: Uint8Array, o: number) {
  const rows = size && Math.floor(n / size / row), all = rows * row;
  for (let k = 0; k < row; k++) for (let i = 0, x = 0, q = at + k * rows, p = o + k * size; i < rows; i++, q++, p += row * size) { let z = b[q]; if (size > 1) z |= b[q + all] << 8; x += z >>> 1 ^ -(z & 1); to[p] = x; if (size > 1) to[p + 1] = x >> 8; }
  to.set(b.subarray(at + all * size, at + n), o + all * size);
}
export function open(b: Uint8Array) {
  const h = new DataView(b.buffer, b.byteOffset, b.byteLength), runs = h.getUint32(4, true), out = new Uint8Array(h.getUint32(0, true)); let at = 8 + runs * 8, o = 0;
  for (let i = 0; i < runs; i++) { const n = h.getUint32(8 + i * 8, true), w = h.getUint32(12 + i * 8, true); back(b, at, n, w & 7, w >> 3, out, o); at += n; o += n; } return out;
}
export const opened = async (r: Response) => { if (!r.ok) throw new Error(r.url); return open(new Uint8Array(await r.arrayBuffer())).buffer as ArrayBuffer; };
/** A file as it came, for a thread that will open it. */ export const packed = async (r: Response) => { if (!r.ok) throw new Error(r.url); return r.arrayBuffer(); };
