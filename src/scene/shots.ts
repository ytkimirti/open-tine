// Where to look at two playing hands from. Every place is given in millimetres from the middle of what they play, which the camera follows slowly, the way someone behind it would.
import type { Track } from './hands.ts';
export type Shot = { name: string; /** From the middle between the hands, on the keys: across, up, towards the player. */ eye: [number, number, number]; look: [number, number, number]; fov: number; /** On an upright screen. */ tall?: [number, number, number]; /** Stays with one hand: 0 left, 1 right. */ hand?: 0 | 1; /** How strongly things off the hands blur. */ open: number };
export const SHOTS: Record<string, Shot> = {
  hands: { name: 'Pianist’s eyes', eye: [26, 520, 375], look: [0, 0, -34], fov: 33, tall: [20, 640, 330], open: 9 },
  treble: { name: 'From the treble', eye: [505, 190, 285], look: [34, 8, 6], fov: 26, open: 17 },
  bass: { name: 'From the bass', eye: [-505, 190, 285], look: [-34, 8, 6], fov: 26, open: 17 },
  level: { name: 'Along the keys', eye: [610, 74, 105], look: [0, 26, 6], fov: 22, open: 19 },
  tips: { name: 'Fingertips', eye: [232, 128, 200], look: [24, 4, -16], fov: 27, hand: 1, open: 15 },
  left: { name: 'Left hand', eye: [-232, 128, 200], look: [-24, 4, -16], fov: 27, hand: 0, open: 15 },
};
export type Path = { fps: number; /** Middle, left hand, right hand, and how far apart they are, millimetres along the keyboard. */ x: [Float32Array, Float32Array, Float32Array, Float32Array] };
const STEP = 10;
/** A slow path along the keyboard, known ahead of time, so the camera is already on its way when a hand leaps. */
export function path(t: Track): Path {
  const n = Math.max(2, Math.ceil(t.frames / t.fps * STEP)), raw = [0, 1].map(h => Float32Array.from({ length: n }, (_, i) => { const f = Math.min(t.frames - 1, Math.round(i / STEP * t.fps)), x = t.q[h][f * t.dims]; return Math.min(560, Math.max(-560, h ? -x : x)); })), smooth = (a: Float32Array, s: number) => { let b = a; for (let k = 0; k < 3; k++) { const c = new Float32Array(n), w = Math.max(1, Math.round(s * STEP)); let sum = 0; for (let i = -w; i <= w; i++) sum += b[Math.min(n - 1, Math.max(0, i))]; for (let i = 0; i < n; i++) { c[i] = sum / (2 * w + 1); sum += b[Math.min(n - 1, i + w + 1)] - b[Math.max(0, i - w)]; } b = c; } return b; };
  const apart = raw[0].map((l, i) => Math.abs(raw[1][i] - l)), wide = apart.map((_, i) => { let m = 0; for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) m = Math.max(m, apart[k]); return m; });
  return { fps: STEP, x: [smooth(raw[0].map((l, i) => (l + raw[1][i]) / 2), 1.1), smooth(raw[0], 0.9), smooth(raw[1], 0.9), smooth(wide, 1.6)] };
}
export const along = (p: Path, k: 0 | 1 | 2 | 3, t: number) => { const a = p.x[k], f = Math.min(a.length - 1.001, Math.max(0, t * p.fps)), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); };
/** A shot as it stands at a moment: where the camera is and looks, in the hands' millimetres. Hands far apart are seen from further away. */
export function stand(s: Shot, p: Path | null, t: number, tall = false): { eye: [number, number, number]; look: [number, number, number] } {
  const x = p ? along(p, s.hand === undefined ? 0 : s.hand ? 2 : 1, t) : 0, far = s.hand === undefined && p ? Math.min(1.7, Math.max(1, (along(p, 3, t) + 215) / 465)) : 1, e = tall && s.tall || s.eye; return { eye: [x + e[0] * far, 50 + e[1] * (1 + (far - 1) * 0.85), 484 + e[2] * far], look: [x + s.look[0], 50 + s.look[1], 484 + s.look[2]] };
}
/** The cuts of a filmed performance: which shot from when on. A cut waits for a note that begins something, and never comes back to where it just was. */
export function film(t: Track, p: Path): { at: number; shot: string; push: number }[] {
  const end = t.frames / t.fps, on = t.touches.map(k => k.b).sort((a, b) => a - b), out: { at: number; shot: string; push: number }[] = [], rnd = (() => { let s = 1 + t.touches.length * 7919 % 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); rnd(); let at = 0, last = '', before = '';
  while (at < end) {
    const wide = along(p, 3, at + 3), left = along(p, 0, at + 3) < 0, side = left ? 'treble' : 'bass', pool = [side, side, left ? 'bass' : 'treble', 'hands', 'hands', ...(wide < 330 ? ['level'] : []), 'tips', 'left'].filter(k => k !== last && k !== before), shot = out.length ? pool[Math.floor(rnd() * pool.length)] : 'treble'; out.push({ at, shot, push: rnd() < 0.5 ? -1 : 1 }); before = last; last = shot;
    const a = at + (shot === 'tips' || shot === 'left' ? 5 : 8), b = a + 7; let best = a + 3, gap = 0; for (let i = 1; i < on.length; i++) if (on[i] > a && on[i] < b && on[i] - on[i - 1] > gap) { gap = on[i] - on[i - 1]; best = on[i]; } at = best - 0.05;
  }
  return out;
}
