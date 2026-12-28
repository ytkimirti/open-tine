// The film of a performance: which camera, for how long, and how it moves. All of it follows from the notes, so that the same moment of a song always looks the same.
// It is cut the way a concert film is: on a note that begins something, sooner when there is much going on, from far to near and back, and never twice from the same side.
import { along, type Path } from './shots.ts'; import type { Track } from './hands.ts'; import { draws } from './breath.ts';
export type V3 = [number, number, number]; export type Kind = 'tine' | 'reed' | 'grand' | 'upright';
/** What a camera goes along with: the middle between the hands, one of them, his face as it nods and sways, the end of his cigarette, the foot on the pedal, or nothing. */
export type On = 'hands' | 'left' | 'right' | 'face' | 'ember' | 'foot' | 'room';
/** What can be sharp. */
export type Sharp = 'hands' | 'left' | 'right' | 'face' | 'ember' | 'foot' | 'look';
export type Take = {
  on: On; /** What it goes along with in the end, if that is something else: the places it ends at are seen from there. */ to?: On; /** Where the camera is and what it looks at when the take begins and when it ends, in his millimetres. */ eye: [V3, V3]; look: [V3, V3]; /** What it looks at on an upright screen, which has no room at the side. */ tall?: V3; /** Degrees from top to bottom of the wide picture. */ fov: number | [number, number];
  /** What is sharp. Two: the focus goes from one to the other. */ sharp: Sharp | [Sharp | V3, Sharp | V3]; /** How strongly the rest blurs. */ open: number; size: 'wide' | 'mid' | 'close' | 'works'; /** From which side: left is negative. */ side: number; /** How lively the music has to be, 0 to 1. */ heat: number;
  /** `man`: he has to be there. `arms`: nothing of him but his arms. */ who: 'man' | 'arms' | 'any'; /** Only for these pianos. */ for?: Kind[]; /** Only to begin with, only to end with, or only where the song is at its fullest. */ when?: 'first' | 'last' | 'peak'; /** How far round it goes, radians, where the short way is not meant. */ turn?: number; /** Seconds more or less than others. */ hold?: number; /** The places are given in the units of the scene. */ world?: true; /** Opened up further than the others: it is dark down there. */ bright?: number; /** What of the case is out of the way: `flip` and `lift`. */ parts?: [number, number];
};
const ALL: Kind[] = ['tine', 'reed', 'grand', 'upright'], FLAT: Kind[] = ['tine', 'reed'];
/** Where his face is when he sits still. */
export const FACE: V3 = [-125, 305, 748], EMBER: V3 = [-54, 168, 729];
export const TAKES: Record<string, Take> = {
  // The room
  room: { on: 'room', eye: [[2950, 700, 2700], [2200, 430, 2350]], look: [[-230, -10, 850], [-190, 35, 800]], tall: [40, -60, 560], fov: 22, sharp: 'face', open: 7, size: 'wide', side: 1, heat: 0.1, who: 'any', hold: 3 },
  descend: { on: 'room', eye: [[420, 2100, 2300], [1500, 700, 2350]], look: [[-120, 60, 620], [-190, 40, 760]], tall: [0, -40, 600], fov: [27, 23], sharp: 'face', open: 8, size: 'wide', side: 1, heat: 0.1, who: 'any', when: 'first', hold: 4 },
  reveal: { on: 'ember', eye: [[330, 205, 470], [1150, 330, 520]], look: [[-70, 185, 740], [-250, 215, 800]], tall: [-90, 215, 740], fov: [15, 27], sharp: ['ember', 'face'], open: 20, size: 'mid', side: 1, heat: 0.1, who: 'man', when: 'first', hold: 4 },
  orbit: { on: 'room', eye: [[1500, 640, 1650], [-970, 820, -755]], look: [[-70, 150, 690], [-70, 190, 700]], turn: 2.7, fov: [25, 21], sharp: 'face', open: 9, size: 'wide', side: 0, heat: 1, who: 'man', for: ['tine', 'reed', 'grand'], when: 'peak', hold: 9 },
  behind: { on: 'room', eye: [[1750, 420, 980], [-1650, 620, 900]], look: [[-60, 110, 620], [-60, 130, 600]], turn: -2.75, fov: [26, 23], sharp: 'face', open: 9, size: 'wide', side: 0, heat: 1, who: 'man', for: ['upright'], when: 'peak', hold: 9 },
  leave: { on: 'room', eye: [[1250, 330, 1700], [2900, 1350, 3050]], look: [[-110, 140, 700], [-130, 60, 700]], fov: [22, 26], sharp: 'face', open: 9, size: 'wide', side: 1, heat: 0, who: 'any', when: 'last' },
  smoke: { on: 'face', eye: [[1000, 330, 640], [1080, 470, 690]], look: [[-120, 255, 738], [-80, 800, 742]], fov: 25, sharp: 'face', open: 15, size: 'mid', side: 1, heat: 0, who: 'man', when: 'last' },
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
  ember: { on: 'ember', eye: [[355, 220, 470], [275, 190, 505]], look: [[-62, 190, 735], [-64, 186, 735]], fov: 20, sharp: 'ember', open: 22, size: 'close', side: 1, heat: 0.05, who: 'man' },
  shoulder: { on: 'hands', eye: [[760, 640, 1150], [620, 560, 1030]], look: [[-40, 50, 480], [-30, 50, 480]], fov: 27, sharp: 'hands', open: 16, size: 'mid', side: 1, heat: 0.5, who: 'man' },
  // From the hands up to him, and back down
  rise: { on: 'right', to: 'face', eye: [[610, 120, 640], [690, 190, 610]], look: [[5, 78, 500], [-85, 225, 710]], fov: [21, 25], sharp: ['right', 'face'], open: 19, size: 'close', side: 1, heat: 0.3, who: 'man', hold: 3 },
  fall: { on: 'face', to: 'left', eye: [[-860, 260, 610], [-520, 140, 650]], look: [[-155, 232, 715], [10, 70, 505]], fov: [25, 21], sharp: ['face', 'left'], open: 19, size: 'close', side: -1, heat: 0.4, who: 'man', hold: 3 },
  // The hands
  treble: { on: 'hands', eye: [[520, 270, 790], [440, 185, 720]], look: [[20, 50, 490], [30, 55, 490]], fov: 21, sharp: 'hands', open: 17, size: 'close', side: 1, heat: 0.6, who: 'arms' },
  bass: { on: 'hands', eye: [[-440, 190, 720], [-520, 260, 790]], look: [[-30, 55, 490], [-20, 50, 490]], fov: 21, sharp: 'hands', open: 17, size: 'close', side: -1, heat: 0.6, who: 'arms' },
  tips: { on: 'right', eye: [[310, 215, 640], [250, 180, 690]], look: [[5, 50, 455], [5, 52, 462]], fov: 25, sharp: 'right', open: 17, size: 'close', side: 1, heat: 0.8, who: 'arms' },
  left: { on: 'left', eye: [[-310, 215, 650], [-250, 180, 690]], look: [[-5, 50, 455], [-5, 52, 462]], fov: 25, sharp: 'left', open: 17, size: 'close', side: -1, heat: 0.7, who: 'arms' },
  keys: { on: 'right', eye: [[330, 92, 612], [430, 96, 590]], look: [[-30, 72, 470], [-10, 70, 470]], fov: 18, sharp: 'right', open: 24, size: 'close', side: 1, heat: 0.75, who: 'arms' },
  eyes: { on: 'hands', eye: [[40, 640, 800], [10, 540, 830]], look: [[0, 48, 445], [0, 50, 450]], fov: 25, sharp: 'hands', open: 10, size: 'mid', side: 0, heat: 0.75, who: 'arms' },
  pedal: { on: 'foot', eye: [[480, 165, -160], [350, 120, -185]], look: [[5, 42, 35], [0, 38, 30]], fov: 23, sharp: 'foot', open: 16, size: 'close', side: 1, heat: 0.3, who: 'man', hold: -3, bright: 2.2 },
  // Over the works to him, with a long lens
  long: { on: 'face', eye: [[360, 900, -1350], [90, 850, -1250]], look: [[-90, 200, 560], [-124, 250, 730]], fov: 15, sharp: [[0, 240, -120], 'face'], open: 24, size: 'mid', side: 0, heat: 0.3, who: 'man', for: ['grand'], hold: 3 },
  beyond: { on: 'face', eye: [[-430, 345, -760], [-150, 345, -700]], look: [[-100, 205, 640], [-126, 255, 735]], fov: 16, sharp: [[-60, 240, 210], 'face'], open: 24, size: 'mid', side: -1, heat: 0.3, who: 'man', for: FLAT, hold: 3 },
  // The works, where the playing is
  dampers: { on: 'hands', world: true, eye: [[-3.3, 3.3, 0.6], [-2.4, 2.7, 0.9]], look: [[-0.4, 0.85, 4.2], [-0.2, 0.85, 4.2]], fov: 24, sharp: 'look', open: 17, size: 'works', side: -1, heat: 0.65, who: 'any', for: ['grand'] },
  strings: { on: 'room', world: true, eye: [[3.6, 3.6, -8.2], [2.4, 3, -6.6]], look: [[-0.9, 0.95, -1.6], [-0.7, 0.95, -0.6]], fov: 25, sharp: 'look', open: 14, size: 'works', side: 1, heat: 0.2, who: 'any', for: ['grand'], hold: 1 },
  hammers: { on: 'hands', world: true, eye: [[-3.6, 2.5, 4.2], [-2.8, 2.1, 3.9]], look: [[-1.1, 0.95, -0.45], [-0.9, 0.95, -0.45]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.65, who: 'any', for: ['upright'] },
  action: { on: 'hands', world: true, eye: [[5.6, 2.2, 3.6], [4.6, 2, 3.2]], look: [[0.4, 0.95, -0.4], [0.4, 0.95, -0.4]], fov: 19, sharp: 'look', open: 18, size: 'works', side: 1, heat: 0.4, who: 'any', for: ['upright'] },
  tines: { on: 'hands', world: true, eye: [[-3.9, 3.7, 1], [-2.6, 3.5, 1.3]], look: [[0, 2.8, -1.5], [0.2, 2.8, -1.5]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.5, who: 'any', for: ['tine'], parts: [1, 1] },
  pickups: { on: 'hands', world: true, eye: [[-4.2, 3.2, -3.9], [-3, 2.9, -3.7]], look: [[0.2, 1.5, -1.1], [0.3, 1.5, -1.1]], fov: 25, sharp: 'look', open: 15, size: 'works', side: -1, heat: 0.3, who: 'any', for: ['tine'], parts: [0, 1] },
  reeds: { on: 'hands', world: true, eye: [[-3, 2.8, 1.5], [-1.9, 2.6, 1.7]], look: [[0, 1.25, -1.05], [0.2, 1.25, -1.05]], fov: 24, sharp: 'look', open: 16, size: 'works', side: -1, heat: 0.5, who: 'any', for: ['reed'], parts: [1, 1] },
};
/** A shot that comes again is not the same again: from a little further round, nearer or higher, and the other way. */
export type Other = { turn: number; near: number; high: number; back: boolean };
export type Cut = { at: number; end: number; take: string; other?: Other; /** It comes out of the one before over so many seconds, instead of at once. */ soft?: number };
/** What the music does around each moment: how much is going on, 0 to 1 for this song, ten a second. */
function heat(t: Track, end: number) {
  const n = Math.ceil(end * 10) + 1, raw = new Float32Array(n); for (const k of t.touches) { const i = Math.round(k.b * 10); if (i >= 0 && i < n) raw[i] += 0.5 + Math.min(1, 0.05 / Math.max(0.02, k.b - k.s)); }
  const w = 22, out = new Float32Array(n); let sum = 0; for (let i = -w; i < n; i++) { sum += (raw[i + w] ?? 0) - (raw[i - w - 1] ?? 0); if (i >= 0) out[i] = sum; } const s = Float32Array.from(out).sort(), a = s[Math.floor(n * 0.08)], b = Math.max(a + 1e-6, s[Math.floor(n * 0.92)]); let peak = 0, most = 0; for (let i = Math.round(n * 0.3); i < n * 0.85; i++) if (out[i] > most) { most = out[i]; peak = i / 10; } return { at: (x: number) => Math.min(1, Math.max(0, (out[Math.min(n - 1, Math.max(0, Math.round(x * 10)))] - a) / (b - a))), peak };
}
/** Cuts a performance into a film. `man`: somebody sits there. Without hands that play it goes by the clock alone. */
export function direct(t: Track | null, p: Path | null, kind: Kind, man: boolean, takes: Record<string, Take> = TAKES): Cut[] {
  const end = t ? t.frames / t.fps : 900, on = t ? t.touches.map(k => k.b).sort((a, b) => a - b) : [], { at: hot, peak } = t ? heat(t, end) : { at: () => 0.4, peak: 0 }, can = Object.entries(takes).filter(([, k]) => (k.for ?? ALL).includes(kind) && (k.who === 'any' || (t ? man || k.who !== 'man' : k.who === 'arms' && k.on === 'hands'))), out: Cut[] = [], used: string[] = [];
  let seed = 1 + (on.length * 7919 + Math.round(end * 31)) % 2147483646; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; rnd(); let at = 0, i = 0;
  // Where he smokes, the film would like to see it: the end of the draw, and the smoke he blows out.
  const smokes = t && man ? draws(t).map(d => [d.at + d.pull * 0.5, d.at + d.pull + d.hold + d.out] as const) : [], sees = (at: number) => smokes.some(([a, b]) => at < a + 1 && at + 6 > b - 1);
  const one = (when: Take['when']) => { const l = can.filter(([, s]) => s.when === when).map(([k]) => k); return l[Math.floor(rnd() * l.length)]; }; let full = end < 80 || !t;
  const pick = (at: number, h: number) => { let best = '', most = -1e9; const puff = sees(at); const last = takes[used[used.length - 1]]; for (const [k, s] of can) { if (s.when) continue;
    const ago = used.length - used.lastIndexOf(k), seen = used.includes(k); if (seen && ago < 3) continue; let v = -1.1 * Math.abs(s.heat - h) + 0.8 * rnd() - (seen ? 3.2 / ago : 0) + (seen ? 0 : 0.25);
    if (last) { if (last.size === s.size) v -= s.size === 'close' ? 0.35 : 1.4; if (last.side && last.side === s.side) v -= 0.35; if (last.who !== 'arms' && s.who === 'arms') v += 0.3; } if (s.size === 'wide' && used.slice(-4).some(x => takes[x].size === 'wide')) v -= 0.9; if (s.size === 'works' && used.slice(-6).some(x => takes[x].size === 'works')) v -= 3;
    if (puff && s.who === 'man' && (s.on === 'face' || s.on === 'ember') && !s.to) v += 1.6; if (p) { const wide = along(p, 3, at + 3); if (s.on === 'hands' && s.size === 'close' && wide > 430) v -= 0.8; } if (v > most) { most = v; best = k; } } return best || can[0][0]; };
  while (at < end) {
    const h = hot(at + 2.5), rest = end - at, top = !full && at > peak - 9 && at < peak + 4 && rest > 30, take = !out.length ? (rnd() < 0.3 ? 'room' : one('first') ?? 'room') : rest < 16 ? one('last') ?? 'room' : top ? one('peak') ?? pick(at, h) : pick(at, h); if (top) full = true; const again = used.includes(take), s = takes[take], gap = on.length ? at + 0.045 - (on.filter(b => b < at).pop() ?? 0) : 1; used.push(take); if (out.length) out[out.length - 1].end = at; out.push({ at, end, take, ...(again && !s.when ? { other: { turn: (rnd() - 0.5) * 0.2, near: 0.95 + rnd() * 0.16, high: 0.9 + rnd() * 0.25, back: !Array.isArray(s.sharp) && !s.to && rnd() < 0.5 } } : {}), ...(out.length && (rest < 16 || h < 0.45 && gap > 0.5) ? { soft: rest < 16 ? 1.8 : 1.2 } : {}) }); if (rest < 16) break;
    // A cut waits for a note that begins something: after a breath, or where many are struck at once.
    const goal = at + Math.max(4.5, 10.5 - 5 * h + (takes[take].hold ?? 0)), a = Math.max(at + 4.2, goal - 2.6), b = goal + 3; let best = goal, most = -1e9; while (i < on.length && on[i] < a) i++; for (let j = Math.max(1, i); j < on.length && on[j] < b; j++) { let many = 0; /* not in the middle of a breath */ const cuts = smokes.some(([a, b]) => at < a + 1 && on[j] > a + 1 && on[j] < b + 0.6) || smokes.some(([a, b]) => on[j] > a + 1 && on[j] < b - 1); for (let k = j; k < on.length && on[k] < on[j] + 0.05; k++) many++; const gap = on[j] - on[j - 1], v = Math.min(1.5, gap) * 1.6 + Math.min(5, many) * 0.18 - Math.abs(on[j] - goal) * 0.13 - (cuts ? 0.9 : 0); if (v > most) { most = v; best = on[j]; } } at = best - 0.045;
  }
  return out;
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Nearly even from start to end: a camera on rails that is already moving when the take begins. */
export const glide = (k: number) => { k = Math.min(1, Math.max(0, k)); return mix(k, k * k * (3 - 2 * k), 0.35); };
/** From one thing to another it hangs on to the first, turns, and stays with the second. */
export const swing = (k: number) => { const t = Math.min(1, Math.max(0, (k - 0.22) / 0.4)); return mix(glide(k), t * t * (3 - 2 * t), 0.85); };
/** How far a pull of the focus has come. */
export const pull = (k: number) => { const t = Math.min(1, Math.max(0, (k - 0.42) / 0.2)); return t * t * (3 - 2 * t); };
/** Where the camera is after a share `k` of its take. It goes round what it looks at, not straight through the room. */
export function place(s: Take, k: number, tall = false, o?: Other): { eye: V3; look: V3; fov: number } {
  k = s.to ? swing(k) : glide(o?.back ? 1 - k : k); const [a, b] = s.eye, [c, d] = tall && s.tall ? [s.tall, s.tall] : s.look, look: V3 = [mix(c[0], d[0], k), mix(c[1], d[1], k), mix(c[2], d[2], k)], A = [a[0] - c[0], a[2] - c[2]], B = [b[0] - d[0], b[2] - d[2]], ra = Math.hypot(...A as [number, number]), rb = Math.hypot(...B as [number, number]), ta = Math.atan2(A[0], A[1]); let turn = Math.atan2(B[0], B[1]) - ta; turn -= Math.round((turn - (s.turn ?? 0)) / (2 * Math.PI)) * 2 * Math.PI;
  const r = mix(ra, rb, k) * (o?.near ?? 1), t = ta + turn * k + (o?.turn ?? 0), f = s.fov; return { eye: [look[0] + r * Math.sin(t), look[1] + mix(a[1] - c[1], b[1] - d[1], k) * (o?.high ?? 1), look[2] + r * Math.cos(t)], look, fov: typeof f === 'number' ? f : mix(f[0], f[1], k) };
}
/** Somebody holds it: a slow drift that never repeats, about one in size. */
export const held = (t: number, n: number) => Math.sin(t * 0.83 + n * 2.1) * 0.5 + Math.sin(t * 1.37 + n * 4.7) * 0.32 + Math.sin(t * 2.21 + n * 1.3) * 0.18 + Math.sin(t * 4.3 + n * 3.9) * 0.05;
/** Width over height of the picture in a film. */
export const WIDE = 2.39;
/** How much of the height of the page the picture takes, and how much more than its own angle the page sees from top to bottom. On an upright screen it fills the page. */
export const frame = (aspect: number) => aspect < 1.25 ? { part: 1, high: Math.max(1, 1.3 / aspect) } : { part: Math.min(1, aspect / WIDE), high: Math.max(1, WIDE / aspect) };
