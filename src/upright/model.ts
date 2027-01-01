// The body of the upright piano, as tools/upright/export.py wrote it: every part of OpenPiano's upright with its name, its finish and how much of the room each point of it sees.
// Millimetres as in ../string/parts.ts: x along the keys, y up, z towards the player.
import { fileAt } from '../files.ts'; import { opened } from '../pack.ts';
export type Rides = 'still' | 'key' | 'wippen' | 'hammer' | 'damper'; const RIDES: Rides[] = ['still', 'key', 'wippen', 'hammer', 'damper'];
/** Colour in linear light, then how rough, how metallic, and how much lacquer. */
export type Look = [r: number, g: number, b: number, rough: number, metal: number, coat: number];
export type Chunk = { name: string; group: string; finish: string; on: Rides; /** 0 to 87, or -1 for what every key shares. */ key: number; at: Float32Array; normal: Float32Array; open: Float32Array; index: Uint32Array };
export type Wire = [low: number[], mid: number[], pin: number[], radius: number];
export type Model = { chunks: Chunk[]; finishes: Record<string, Look>; /** Where along x each key's hammer stands. */ lanes: number[]; /** Each wire of a key: a point low down, the bar it passes under, its tuning pin, and how thick it is. */ strings: Wire[][] };
export function decode(raw: ArrayBuffer): Model {
  const v = new DataView(raw), b = new Uint8Array(raw), [size, n, m] = [0, 4, 8].map(o => v.getUint32(o, true)), h = JSON.parse(new TextDecoder().decode(b.subarray(12, 12 + size))) as { names: string[]; groups: string[]; order: string[]; finishes: Model['finishes']; chunks: number[][]; lanes: number[]; strings: Wire[][] };
  let o = 12 + size; const words = (k: number) => { const lo = b.subarray(o, o + k), hi = b.subarray(o + k, o += 2 * k); return (i: number) => (lo[i] | hi[i] << 8) << 16 >> 16; }, P = [words(n), words(n), words(n)], u = new Int8Array(raw, o, n), w = new Int8Array(raw, o + n, n), light = b.subarray(o + 2 * n, o += 3 * n), I = words(m); let p = 0, q = 0;
  const chunks = h.chunks.map(([name, group, finish, on, key, points, corners]): Chunk => {
    const at = new Float32Array(points * 3), normal = new Float32Array(points * 3), open = new Float32Array(points), index = new Uint32Array(corners);
    for (let i = 0; i < points; i++) { const s = p + i, z = 1 - Math.abs(u[s] / 127) - Math.abs(w[s] / 127); let x = u[s] / 127, y = w[s] / 127; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = Math.hypot(x, y, z) || 1; normal.set([x / l, y / l, z / l], i * 3); for (let k = 0; k < 3; k++) at[i * 3 + k] = P[k](s) / 32; open[i] = light[s] / 255; }
    for (let i = 0, last = 0; i < corners; i++) index[i] = last += I(q + i); p += points; q += corners; return { name: h.names[name], group: h.groups[group], finish: h.order[finish], on: RIDES[on], key, at, normal, open, index };
  }); return { chunks, finishes: h.finishes, lanes: h.lanes, strings: h.strings };
}
/** From the file as it was made. The site has it laid out anew, see tools/pack.ts. */
export const unpack = async (packed: Blob) => decode(await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
let here: Model | null = null; /** There once `ready` is done, which the page waits for before it builds this piano. */
export const model = () => { if (!here) throw new Error('The upright has not been loaded.'); return here; };
/** Some boards in the drawings end in the same plane, and there the two show through each other in stripes. The back stands a little inside the cheeks, and the leather lies on its felt. */
const apart = (m: Model) => { for (const c of m.chunks) { const back = c.group === 'case' && c.finish === 'satin' && c.at.some((v, i) => i % 3 === 0 && v < -700) && c.at.some((v, i) => i % 3 === 0 && v > 700), leather = c.group === 'rails' && c.finish === 'leather'; if (back || leather) for (let i = 2; i < c.at.length; i += 3) { if (back && c.at[i] < -14) c.at[i] += 3; if (leather && Math.abs(c.at[i] - 167) < 0.05) c.at[i] = 167.3; } } return m; };
export const use = (m: Model) => { here = apart(m); };
export async function ready() { if (here) return; const r = await fetch(fileAt('upright/piano.pack')); if (!r.ok) throw new Error('That piano could not be loaded.'); use(decode(await opened(r))); }
