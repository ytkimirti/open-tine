// The film of a performance: which camera, for how long, and how it moves. All of it follows from the notes, so that the same moment of a song always looks the same.
// It is cut the way a concert film is: on a note that begins something, sooner when there is much going on, from far to near and back, and never twice from the same side.
import { along, type Path } from './shots.ts'; import type { Track } from './hands.ts';
type V3 = [number, number, number]; export type Kind = 'tine' | 'reed' | 'grand' | 'upright';
/** What a camera goes along with: the middle between the hands, one of them, his face as it nods and sways, or nothing. */
export type On = 'hands' | 'left' | 'right' | 'face' | 'room';
/** What can be sharp. */
export type Sharp = 'hands' | 'left' | 'right' | 'face' | 'ember' | 'foot' | 'look';
export type Take = {
  on: On; /** Where the camera is and what it looks at when the take begins and when it ends, in his millimetres. */ eye: [V3, V3]; look: [V3, V3]; /** What it looks at on an upright screen, which has no room at the side. */ tall?: V3; /** Degrees from top to bottom of the wide picture. */ fov: number | [number, number];
  /** What is sharp. Two: the focus goes from one to the other. */ sharp: Sharp | [Sharp, Sharp]; /** How strongly the rest blurs. */ open: number; size: 'wide' | 'mid' | 'close' | 'works'; /** From which side: left is negative. */ side: number; /** How lively the music has to be, 0 to 1. */ heat: number;
  /** `man`: he has to be there. `arms`: nothing of him but his arms. */ who: 'man' | 'arms' | 'any'; /** Only for these pianos. */ for?: Kind[]; /** Seconds more or less than others. */ hold?: number; /** The places are given in the units of the scene. */ world?: true; /** Opened up further than the others: it is dark down there. */ bright?: number; /** What of the case is out of the way: `flip` and `lift`. */ parts?: [number, number];
};
const ALL: Kind[] = ['tine', 'reed', 'grand', 'upright'], FLAT: Kind[] = ['tine', 'reed'];
/** Where his face is when he sits still. */
export const FACE: V3 = [-125, 305, 748];
export const TAKES: Record<string, Take> = {
  // The room
  room: { on: 'room', eye: [[2950, 700, 2700], [2200, 430, 2350]], look: [[-230, -10, 850], [-190, 35, 800]], tall: [40, -60, 560], fov: 22, sharp: 'face', open: 7, size: 'wide', side: 1, heat: 0.1, who: 'any', hold: 3 },
  floor: { on: 'room', eye: [[1500, -540, 2050], [1850, -520, 1700]], look: [[-60, -40, 760], [-60, -40, 720]], fov: 29, sharp: 'face', open: 8, size: 'wide', side: 1, heat: 0.45, who: 'man', hold: 1 },
  tail: { on: 'room', eye: [[-1900, 760, -1750], [-1250, 980, -2150]], look: [[-40, 160, 640], [-40, 130, 600]], fov: 25, sharp: 'face', open: 9, size: 'wide', side: -1, heat: 0.35, who: 'man', for: FLAT, hold: 1 },
  above: { on: 'hands', eye: [[-60, 1900, 700], [40, 1500, 700]], look: [[-20, 0, 600], [0, 0, 585]], fov: 29, sharp: 'hands', open: 9, size: 'wide', side: 0, heat: 0.6, who: 'man' },
  // Him
  across: { on: 'face', eye: [[430, 440, -400], [120, 400, -330]], look: [[-120, 255, 740], [-130, 250, 740]], fov: 23, sharp: 'face', open: 17, size: 'mid', side: 0, heat: 0.35, who: 'man', for: FLAT, hold: 2 },
  over: { on: 'face', eye: [[520, 600, -260], [160, 560, -160]], look: [[-120, 265, 740], [-125, 262, 740]], fov: 23, sharp: 'face', open: 17, size: 'mid', side: 0, heat: 0.35, who: 'man', for: ['grand'], hold: 2 },
  brow: { on: 'face', eye: [[300, 330, -20], [180, 300, 20]], look: [[-120, 275, 745], [-125, 280, 745]], fov: 20, sharp: 'face', open: 20, size: 'close', side: 0, heat: 0.2, who: 'man', for: FLAT },
  bent: { on: 'face', eye: [[420, 470, 90], [260, 450, 60]], look: [[-120, 270, 745], [-125, 272, 745]], fov: 19, sharp: 'face', open: 20, size: 'close', side: 1, heat: 0.2, who: 'man', for: ['grand'] },
  profile: { on: 'face', eye: [[960, 340, 590], [780, 270, 500]], look: [[-105, 255, 735], [-115, 245, 725]], fov: 25, sharp: 'face', open: 16, size: 'mid', side: 1, heat: 0.25, who: 'man', hold: 2 },
  other: { on: 'face', eye: [[-900, 250, 480], [-1040, 340, 700]], look: [[-100, 245, 735], [-110, 255, 735]], fov: 25, sharp: 'face', open: 16, size: 'mid', side: -1, heat: 0.3, who: 'man', hold: 1 },
  ember: { on: 'face', eye: [[350, 250, 470], [270, 215, 500]], look: [[-58, 215, 735], [-60, 205, 735]], fov: 19, sharp: 'ember', open: 22, size: 'close', side: 1, heat: 0.05, who: 'man' },
  shoulder: { on: 'hands', eye: [[400, 640, 1290], [250, 540, 1130]], look: [[-10, 60, 470], [10, 55, 470]], fov: 27, sharp: 'hands', open: 17, size: 'mid', side: 1, heat: 0.5, who: 'man' },
  // From the hands up to him, and back down
  rise: { on: 'right', eye: [[600, 105, 640], [500, 118, 640]], look: [[-120, 95, 570], [-150, 165, 640]], fov: 24, sharp: ['right', 'face'], open: 20, size: 'close', side: 1, heat: 0.3, who: 'man', hold: 2 },
  fall: { on: 'left', eye: [[-600, 165, 640], [-500, 120, 645]], look: [[130, 175, 640], [110, 98, 560]], fov: 25, sharp: ['face', 'left'], open: 20, size: 'close', side: -1, heat: 0.4, who: 'man', hold: 2 },
  // The hands
  treble: { on: 'hands', eye: [[520, 270, 790], [440, 185, 720]], look: [[20, 50, 490], [30, 55, 490]], fov: 21, sharp: 'hands', open: 17, size: 'close', side: 1, heat: 0.6, who: 'arms' },
  bass: { on: 'hands', eye: [[-440, 190, 720], [-520, 260, 790]], look: [[-30, 55, 490], [-20, 50, 490]], fov: 21, sharp: 'hands', open: 17, size: 'close', side: -1, heat: 0.6, who: 'arms' },
  tips: { on: 'right', eye: [[250, 150, 640], [190, 125, 690]], look: [[15, 52, 460], [15, 55, 470]], fov: 21, sharp: 'right', open: 17, size: 'close', side: 1, heat: 0.8, who: 'arms' },
  left: { on: 'left', eye: [[-250, 155, 670], [-200, 125, 680]], look: [[-15, 52, 465], [-15, 55, 470]], fov: 21, sharp: 'left', open: 17, size: 'close', side: -1, heat: 0.7, who: 'arms' },
  keys: { on: 'right', eye: [[330, 92, 612], [430, 96, 590]], look: [[-30, 72, 470], [-10, 70, 470]], fov: 18, sharp: 'right', open: 24, size: 'close', side: 1, heat: 0.75, who: 'arms' },
  eyes: { on: 'hands', eye: [[40, 640, 800], [10, 540, 830]], look: [[0, 48, 445], [0, 50, 450]], fov: 25, sharp: 'hands', open: 10, size: 'mid', side: 0, heat: 0.75, who: 'arms' },
  pedal: { on: 'room', eye: [[560, -430, 250], [430, -470, 230]], look: [[60, -575, 440], [55, -580, 445]], fov: 21, sharp: 'foot', open: 16, size: 'close', side: 1, heat: 0.3, who: 'man', hold: -3, bright: 2.2 },
  // The works, where the playing is
  dampers: { on: 'hands', world: true, eye: [[-3.3, 3.3, 0.6], [-2.4, 2.7, 0.9]], look: [[-0.4, 0.85, 4.2], [-0.2, 0.85, 4.2]], fov: 24, sharp: 'look', open: 17, size: 'works', side: -1, heat: 0.65, who: 'any', for: ['grand'] },
  strings: { on: 'room', world: true, eye: [[3.6, 3.6, -8.2], [2.4, 3, -6.6]], look: [[-0.9, 0.95, -1.6], [-0.7, 0.95, -0.6]], fov: 25, sharp: 'look', open: 14, size: 'works', side: 1, heat: 0.2, who: 'any', for: ['grand'], hold: 1 },
  hammers: { on: 'hands', world: true, eye: [[-3.6, 2.5, 4.2], [-2.8, 2.1, 3.9]], look: [[-1.1, 0.95, -0.45], [-0.9, 0.95, -0.45]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.65, who: 'any', for: ['upright'] },
  action: { on: 'hands', world: true, eye: [[5.6, 2.2, 3.6], [4.6, 2, 3.2]], look: [[0.4, 0.95, -0.4], [0.4, 0.95, -0.4]], fov: 19, sharp: 'look', open: 18, size: 'works', side: 1, heat: 0.4, who: 'any', for: ['upright'] },
  tines: { on: 'hands', world: true, eye: [[-3.9, 3.7, 1], [-2.6, 3.5, 1.3]], look: [[0, 2.8, -1.5], [0.2, 2.8, -1.5]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.5, who: 'any', for: ['tine'], parts: [1, 1] },
  pickups: { on: 'hands', world: true, eye: [[-4.2, 3.2, -3.9], [-3, 2.9, -3.7]], look: [[0.2, 1.5, -1.1], [0.3, 1.5, -1.1]], fov: 25, sharp: 'look', open: 15, size: 'works', side: -1, heat: 0.3, who: 'any', for: ['tine'], parts: [0, 1] },
  reeds: { on: 'hands', world: true, eye: [[-3, 2.8, 1.5], [-1.9, 2.6, 1.7]], look: [[0, 1.25, -1.05], [0.2, 1.25, -1.05]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.5, who: 'any', for: ['reed'], parts: [1, 1] },
};
export type Cut = { at: number; end: number; take: string; /** The last one, and the first. */ last?: true };
/** What the music does around each moment: how much is going on, 0 to 1 for this song, ten a second. */
function heat(t: Track, end: number) {
  const n = Math.ceil(end * 10) + 1, raw = new Float32Array(n); for (const k of t.touches) { const i = Math.round(k.b * 10); if (i >= 0 && i < n) raw[i] += 0.5 + Math.min(1, 0.05 / Math.max(0.02, k.b - k.s)); }
  const w = 22, out = new Float32Array(n); let sum = 0; for (let i = -w; i < n; i++) { sum += (raw[i + w] ?? 0) - (raw[i - w - 1] ?? 0); if (i >= 0) out[i] = sum; } const s = Float32Array.from(out).sort(), a = s[Math.floor(n * 0.08)], b = Math.max(a + 1e-6, s[Math.floor(n * 0.92)]); return (x: number) => Math.min(1, Math.max(0, (out[Math.min(n - 1, Math.max(0, Math.round(x * 10)))] - a) / (b - a)));
}
/** Cuts a performance into a film. `man`: somebody sits there. Without hands that play it goes by the clock alone. */
export function direct(t: Track | null, p: Path | null, kind: Kind, man: boolean, takes: Record<string, Take> = TAKES): Cut[] {
  const end = t ? t.frames / t.fps : 900, on = t ? t.touches.map(k => k.b).sort((a, b) => a - b) : [], hot = t ? heat(t, end) : () => 0.4, can = Object.entries(takes).filter(([, k]) => (k.for ?? ALL).includes(kind) && (k.who === 'any' || (t ? man || k.who !== 'man' : k.who === 'arms' && k.on === 'hands'))), out: Cut[] = [], used: string[] = [];
  let seed = 1 + (on.length * 7919 + Math.round(end * 31)) % 2147483646; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; rnd(); let at = 0, i = 0;
  const pick = (at: number, h: number) => { let best = '', most = -1e9; const last = takes[used[used.length - 1]]; for (const [k, s] of can) {
    const ago = used.length - used.lastIndexOf(k), seen = used.includes(k); if (seen && ago < 3) continue; let v = -1.1 * Math.abs(s.heat - h) + 0.8 * rnd() - (seen ? 3.2 / ago : 0) + (seen ? 0 : 0.25);
    if (last) { if (last.size === s.size) v -= s.size === 'close' ? 0.35 : 1.4; if (last.side && last.side === s.side) v -= 0.35; if (last.who !== 'arms' && s.who === 'arms') v += 0.3; } if (s.size === 'wide' && used.slice(-4).some(x => takes[x].size === 'wide')) v -= 0.9; if (s.size === 'works' && used.slice(-6).some(x => takes[x].size === 'works')) v -= 3;
    if (p) { const wide = along(p, 3, at + 3); if (s.on === 'hands' && s.size === 'close' && wide > 430) v -= 0.8; } if (v > most) { most = v; best = k; } } return best || can[0][0]; };
  while (at < end) {
    const h = hot(at + 2.5), rest = end - at, take = !out.length ? 'room' : rest < 15 ? takes[used[used.length - 1]].size === 'wide' ? pick(at, 0) : 'room' : pick(at, h); used.push(take); if (out.length) out[out.length - 1].end = at; out.push({ at, end, take }); if (rest < 15) { out[out.length - 1].last = true; break; }
    // A cut waits for a note that begins something: after a breath, or where many are struck at once.
    const goal = at + Math.max(4.5, 10.5 - 5 * h + (takes[take].hold ?? 0)), a = Math.max(at + 4.2, goal - 2.6), b = goal + 3; let best = goal, most = -1e9; while (i < on.length && on[i] < a) i++; for (let j = Math.max(1, i); j < on.length && on[j] < b; j++) { let many = 0; for (let k = j; k < on.length && on[k] < on[j] + 0.05; k++) many++; const gap = on[j] - on[j - 1], v = Math.min(1.5, gap) * 1.6 + Math.min(5, many) * 0.18 - Math.abs(on[j] - goal) * 0.13; if (v > most) { most = v; best = on[j]; } } at = best - 0.045;
  }
  return out;
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Nearly even from start to end: a camera on rails that is already moving when the take begins. */
export const glide = (k: number) => { k = Math.min(1, Math.max(0, k)); return mix(k, k * k * (3 - 2 * k), 0.35); };
/** How far a pull of the focus has come. */
export const pull = (k: number) => { const t = Math.min(1, Math.max(0, (k - 0.42) / 0.2)); return t * t * (3 - 2 * t); };
/** Where the camera is after a share `k` of its take. It goes round what it looks at, not straight through the room. */
export function place(s: Take, k: number, tall = false): { eye: V3; look: V3; fov: number } {
  k = glide(k); const [a, b] = s.eye, [c, d] = tall && s.tall ? [s.tall, s.tall] : s.look, look: V3 = [mix(c[0], d[0], k), mix(c[1], d[1], k), mix(c[2], d[2], k)], A = [a[0] - c[0], a[2] - c[2]], B = [b[0] - d[0], b[2] - d[2]], ra = Math.hypot(...A as [number, number]), rb = Math.hypot(...B as [number, number]), ta = Math.atan2(A[0], A[1]); let turn = Math.atan2(B[0], B[1]) - ta; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
  const r = mix(ra, rb, k), t = ta + turn * k, f = s.fov; return { eye: [look[0] + r * Math.sin(t), look[1] + mix(a[1] - c[1], b[1] - d[1], k), look[2] + r * Math.cos(t)], look, fov: typeof f === 'number' ? f : mix(f[0], f[1], k) };
}
/** Somebody holds it: a slow drift that never repeats, about one in size. */
export const held = (t: number, n: number) => Math.sin(t * 0.83 + n * 2.1) * 0.5 + Math.sin(t * 1.37 + n * 4.7) * 0.32 + Math.sin(t * 2.21 + n * 1.3) * 0.18 + Math.sin(t * 4.3 + n * 3.9) * 0.05;
/** Width over height of the picture in a film. */
export const WIDE = 2.39;
/** How much of the height of the page the picture takes, and how much more than its own angle the page sees from top to bottom. On an upright screen it fills the page. */
export const frame = (aspect: number) => aspect < 1.25 ? { part: 1, high: Math.max(1, 1.3 / aspect) } : { part: Math.min(1, aspect / WIDE), high: Math.max(1, WIDE / aspect) };
