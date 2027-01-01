// How a song is played: one set of joint angles for each hand every 1/60 s, and when each key goes down and up under which finger (tools/hands). Read from its file here, also by a thread that has no page (cloth.ts).
import { risen } from '../audio/touch.ts';
/** key 0 to 87, hand 0 left 1 right, finger 1 to 5; seconds: starts down, lands, starts up, the finger is up, and the key after it. */
export type Touch = { i: number; hand: number; finger: number; s: number; b: number; e: number; u: number; r: number };
export type Track = { fps: number; frames: number; dims: number; q: [Float32Array, Float32Array]; touches: Touch[]; /** solved for black keys where they really are */ true: boolean; /** what still has to be done to a frame before it is shown, see reach.ts */ fix?: (hand: 0 | 1, frame: number) => void; /** When the song has the pedal down: from, to, from, to. Told by the page, which has its notes. */ pedal?: readonly number[] };
type Head = { fps: number; frames: number; dims: number; pos: number; ang: number; true?: number; touches: number[][]; /** How many touches there are, in a file that was laid out anew. */ laid?: number };
/** Unpack a track: a line of JSON, then every joint's path as differences of differences, deflated. The site has them laid out anew by tools/pack.ts: differences once more, and the touches in columns. */
export async function unpack(buf: ArrayBuffer): Promise<Track> {
  const b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as Head, { frames: F, dims: D } = h, all = F * D, step = (d: number) => d < 3 ? h.pos : h.ang; let q: [Float32Array, Float32Array];
  if (h.laid !== undefined) {
    const N = h.laid, at = 4 + n, W = 7, body = at + N * W * 4; h.touches = Array.from({ length: N }, () => new Array<number>(W)); for (let k = 0, i = 0; k < W; k++) for (let t = 0, was = 0; t < N; t++, i++) { const z = b[at + i] | b[at + N * W + i] << 8 | b[at + 2 * N * W + i] << 16 | b[at + 3 * N * W + i] << 24, x = z >>> 1 ^ -(z & 1), T = h.touches[t]; T[k] = k < 3 ? x : k === 3 ? was += x : x + T[3]; }
    q = [0, 1].map(k => { const o = new Float32Array(all); for (let d = 0; d < D; d++) { let v = 0, s = 0, c = 0; const u = step(d); for (let f = 0, p = body + k * all + d * F; f < F; f++, p++) { const z = b[p] | b[p + 2 * all] << 8; c = c + (z >>> 1 ^ -(z & 1)) << 16 >> 16; s += c; v += s; o[f * D + d] = v * u; } } return o; }) as [Float32Array, Float32Array];
  } else {
    const raw = new Uint8Array(await new Response(new Blob([b.subarray(4 + n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    q = [0, 1].map(k => { const o = new Float32Array(all), at = k * all * 2; for (let d = 0; d < D; d++) { let v = 0, s = 0; const u = step(d); for (let f = 0; f < F; f++) { const p = d * F + f; s += (raw[at + p] | raw[at + all + p] << 8) << 16 >> 16; v += s; o[f * D + d] = v * u; } } return o; }) as [Float32Array, Float32Array];
  }
  return { fps: h.fps, frames: F, dims: D, q, true: !!h.true, touches: risen(h.touches.map(([i, hand, finger, s, b, e, u]) => ({ i, hand, finger, s: s / 1e4, b: b / 1e4, e: e / 1e4, u: u / 1e4 })), n => n.u) };
}

/** Every joint of one hand at a moment, on a smooth curve through the stored frames. */
export function pose(tr: Track, hand: 0 | 1, t: number, out: Float32Array) {
  const { frames: F, dims: D } = tr, q = tr.q[hand], x = Math.min(F - 1.001, Math.max(0, t * tr.fps)), f = Math.floor(x), k = x - f, a = Math.max(0, f - 1) * D, b = f * D, c = Math.min(F - 1, f + 1) * D, d = Math.min(F - 1, f + 2) * D; if (tr.fix) for (let j = a; j <= d; j += D) tr.fix(hand, j / D);
  const w0 = ((-k + 2) * k - 1) * k / 2, w1 = ((3 * k - 5) * k * k + 2) / 2, w2 = ((-3 * k + 4) * k + 1) * k / 2, w3 = (k - 1) * k * k / 2;
  for (let i = 0; i < D; i++) out[i] = q[a + i] * w0 + q[b + i] * w1 + q[c + i] * w2 + q[d + i] * w3; return out;
}
