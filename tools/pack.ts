// The other half of src/pack.ts: finds for every stretch of a file how its numbers lie, by trying, and packs it. The same bytes always come out of it again.
import { gzipSync } from 'node:zlib';
const PIECE = 3072, CHANGE = 120, WAYS = [[0, 1], ...[1, 2, 3, 4].map(r => [1, r]), ...[1, 2, 3, 4, 6].map(r => [2, r])];
function lay(b: Uint8Array, at: number, n: number, [size, row]: number[], to: Uint8Array, o: number) {
  const rows = size && Math.floor(n / size / row), all = rows * row, far = 32 - size * 8;
  for (let k = 0; k < row; k++) for (let i = 0, was = 0; i < rows; i++) { const p = at + (i * row + k) * size, x = size > 1 ? b[p] | b[p + 1] << 8 : b[p], d = (x - was) << far >> far, z = d << 1 ^ d >> 31, q = o + k * rows + i; was = x; to[q] = z; if (size > 1) to[q + all] = z >> 8; }
  to.set(b.subarray(at + all * size, at + n), o + all * size);
}
/** What each piece takes each way, and then the cheapest way through them all, where every change of way costs something too. */
export function pack(b: Uint8Array) {
  const N = Math.ceil(b.length / PIECE), long = (i: number) => Math.min(PIECE, b.length - i * PIECE), t = new Uint8Array(PIECE), from: number[][] = []; let sum = WAYS.map(() => 0);
  for (let i = 0; i < N; i++) { const best = sum.indexOf(Math.min(...sum)), F: number[] = []; sum = sum.map((s, k) => { const stay = s <= sum[best] + CHANGE; F.push(stay ? k : best); lay(b, i * PIECE, long(i), WAYS[k], t, 0); return (stay ? s : sum[best] + CHANGE) + gzipSync(t.subarray(0, long(i)), { level: 1 }).length; }); from.push(F); }
  const way = new Array<number>(N); for (let i = N - 1, k = sum.indexOf(Math.min(...sum)); i >= 0; i--) { way[i] = k; k = from[i][k]; }
  const runs: [number, number, number][] = []; for (let i = 0; i < N; i++) { const l = runs.at(-1); if (l && l[2] === way[i]) l[1] += long(i); else runs.push([i * PIECE, long(i), way[i]]); }
  const head = 8 + runs.length * 8, out = new Uint8Array(head + b.length), h = new DataView(out.buffer); h.setUint32(0, b.length, true); h.setUint32(4, runs.length, true);
  runs.forEach(([at, n, k], i) => { h.setUint32(8 + i * 8, n, true); h.setUint32(12 + i * 8, WAYS[k][0] + WAYS[k][1] * 8, true); lay(b, at, n, WAYS[k], out, head + at); }); return gzipSync(out, { level: 9 });
}
