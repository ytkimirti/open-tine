// The maker's lettering, drawn from strokes: thin round capitals, and the lyre that stands over them.
import * as THREE from 'three'; import { K, merge } from './parts.ts';
type Dot = readonly [number, number]; const arc = (x: number, y: number, a: number, b: number, from: number, to: number, n = 8): Dot[] => Array.from({ length: n + 1 }, (_, k) => { const t = (from + (to - from) * k / n) * Math.PI / 180; return [x + a * Math.cos(t), y + b * Math.sin(t)]; });
/** Width, then strokes in a box one unit high. */
const GLYPHS: Record<string, [number, Dot[][]]> = {
  S: [0.5, [[...arc(0.25, 0.76, 0.21, 0.24, 25, 250, 7), ...arc(0.25, 0.26, 0.23, 0.26, 70, -160, 7)]]], T: [0.56, [[[0, 1], [0.56, 1]], [[0.28, 1], [0.28, 0]]]], E: [0.46, [[[0.46, 1], [0, 1], [0, 0], [0.46, 0]], [[0, 0.52], [0.4, 0.52]]]], I: [0, [[[0, 0], [0, 1]]]], N: [0.64, [[[0, 0], [0, 1], [0.64, 0], [0.64, 1]]]], W: [0.96, [[[0, 1], [0.24, 0], [0.48, 1], [0.72, 0], [0.96, 1]]]], A: [0.72, [[[0, 0], [0.36, 1], [0.72, 0]], [[0.13, 0.36], [0.59, 0.36]]]], Y: [0.66, [[[0, 1], [0.33, 0.48], [0.66, 1]], [[0.33, 0.48], [0.33, 0]]]],
  O: [0.86, [arc(0.43, 0.5, 0.43, 0.5, 0, 360, 18)]], R: [0.54, [[[0, 0], [0, 1], [0.2, 1], ...arc(0.24, 0.75, 0.26, 0.25, 80, -80, 6), [0, 0.5]], [[0.24, 0.5], [0.54, 0]]]], K: [0.54, [[[0, 0], [0, 1]], [[0.52, 1], [0, 0.42]], [[0.16, 0.6], [0.54, 0]]]], F: [0.44, [[[0.44, 1], [0, 1], [0, 0]], [[0, 0.52], [0.38, 0.52]]]], U: [0.6, [[[0, 1], ...arc(0.3, 0.3, 0.3, 0.3, 180, 360, 8), [0.6, 1]]]], D: [0.66, [[[0, 0], [0, 1], [0.2, 1], ...arc(0.22, 0.5, 0.44, 0.5, 80, -80, 8), [0.2, 0], [0, 0]]]], C: [0.74, [arc(0.42, 0.5, 0.42, 0.5, 45, 315, 12)]], G: [0.8, [[...arc(0.42, 0.5, 0.42, 0.5, 45, 350, 12), [0.8, 0.46], [0.52, 0.46]]]],
  '&': [0.66, [[[0.66, 0], [0.18, 0.66], ...arc(0.31, 0.81, 0.16, 0.18, 200, -20, 7), [0.1, 0.42], ...arc(0.26, 0.23, 0.24, 0.23, 150, 340, 7), [0.62, 0.46]]]], ' ': [0.34, []],
  P: [0.5, [[[0, 0], [0, 1], [0.2, 1], ...arc(0.24, 0.73, 0.26, 0.27, 80, -80, 6), [0, 0.46]]]],
  '1': [0.1, [[[0, 0.8], [0.1, 1], [0.1, 0]]]], '4': [0.56, [[[0.42, 0], [0.42, 1], [0, 0.3], [0.56, 0.3]]]], '5': [0.5, [[[0.46, 1], [0.1, 1], [0.04, 0.56], ...arc(0.24, 0.31, 0.25, 0.31, 110, -150, 8)]]], '6': [0.52, [[[0.4, 1], [0.06, 0.45], ...arc(0.26, 0.29, 0.25, 0.29, 160, -200, 12)]]], '7': [0.5, [[[0, 1], [0.5, 1], [0.16, 0]]]],
};
/** Feet and caps across the ends of the upright strokes, as on the letters cast into the plate. */
const slab = (l: Dot[][]): Dot[][] => l.flatMap(s => [s, ...[[s[0], s[1]], [s[s.length - 1], s[s.length - 2]]].filter(([a, b]) => (a[1] === 0 || a[1] === 1) && Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0])).map(([a]): Dot[] => [[a[0] - 0.13, a[1]], [a[0] + 0.13, a[1]]])]);
/** The strokes of a word, centred, `h` high, with room between the letters. `r` bends it over an arch. */
export function strokes(text: string, h: number, gap = 0.34, r = 0, feet = false): Dot[][] {
  const wide = [...text].reduce((s, c) => s + GLYPHS[c][0] + gap, -gap); let x = -wide / 2; const out: Dot[][] = [];
  for (const c of text) { const [w, l] = GLYPHS[c]; for (const s of feet ? slab(l) : l) out.push(s.map(([a, b]) => { const u = (x + a) * h, v = (b - 0.5) * h; if (!r) return [u, v]; const t = u / r; return [(r + v) * Math.sin(t) * 1.02, (r + v) * Math.cos(t) - r + r * 0.24]; })); x += w + gap; }
  return out;
}
/** Raised letters lying on a flat surface, facing up, their feet towards the player. */
export const word = (text: string, h: number, thick: number, y = 0, r = 0, feet = false) => raise(strokes(text, h, feet ? 0.44 : 0.34, r, feet), thick, y);
const raise = (l: Dot[][], thick: number, y = 0) => merge(l.flatMap(s => s.slice(1).map((b, k) => { const a = s[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return new THREE.CylinderGeometry(thick * K * 0.7, thick * K, (d + thick * 0.8) * K, 6).rotateX(-Math.PI / 2).rotateY(-Math.atan2(b[0] - a[0], b[1] - a[1])).translate((a[0] + b[0]) / 2 * K, y * K, -(a[1] + b[1]) / 2 * K); })));
/** The lyre with its S, in a box one unit high. */
const LYRE: Dot[][] = [[[-0.3, 0.02], [0.3, 0.02]], [[-0.2, 0.07], [0.2, 0.07]], [[0, 0.07], [0, 0.17]], [[0, 0.17], ...arc(-0.17, 0.33, 0.2, 0.17, -40, -180, 6), [-0.4, 0.5], [-0.31, 0.68], [-0.24, 0.8], ...arc(-0.32, 0.87, 0.09, 0.08, -20, 200, 7)], [[0, 0.17], ...arc(0.17, 0.33, 0.2, 0.17, -140, 0, 6), [0.4, 0.5], [0.31, 0.68], [0.24, 0.8], ...arc(0.32, 0.87, 0.09, 0.08, 200, -20, 7)], [[-0.27, 0.8], [0.27, 0.8]], [[0, 0.8], [0, 0.97]], ...[-0.12, 0, 0.12].map(x => [[x, 0.2], [x, 0.8]] as Dot[]), [...arc(0, 0.6, 0.09, 0.08, 30, 250, 6), ...arc(0, 0.43, 0.1, 0.09, 70, -150, 6)]];
/** The lyre as raised metal, standing on its foot at the origin. */
export const lyre = (h: number, thick: number) => raise(LYRE.map(s => s.map(([a, b]) => [a * h, b * h] as Dot)), thick);
/** The lyre of the inlay, whose lines swell and thin: two arms that curl at both ends, a bar, four strings, the S and the foot. Each line is a chain of points with a width. */
type Swell = readonly [number, number, number]; const CREST: readonly (readonly Swell[])[] = [
  ...[1, -1].map(s => ([[0.185, 0.845, 0.03], [0.2, 0.875, 0.034], [0.235, 0.88, 0.03], [0.262, 0.85, 0.02], [0.25, 0.8, 0.018], [0.2, 0.775, 0.02], [0.15, 0.795, 0.026], [0.128, 0.76, 0.03], [0.15, 0.69, 0.034], [0.23, 0.57, 0.04], [0.305, 0.44, 0.046], [0.335, 0.32, 0.046], [0.31, 0.2, 0.04], [0.24, 0.125, 0.032], [0.155, 0.125, 0.026], [0.108, 0.185, 0.022], [0.125, 0.255, 0.022], [0.18, 0.285, 0.024], [0.222, 0.255, 0.03], [0.205, 0.222, 0.03]] as const).map(([a, b, w]): Swell => [a * s, b, w])),
  [[-0.15, 0.83, 0.022], [0.15, 0.83, 0.022]], [[-0.13, 0.225, 0.03], [0.13, 0.225, 0.03]], [[0, 0.83, 0.012], [0, 0.93, 0.012]], [[0, 0.95, 0.075], [0, 0.952, 0.075]], ...[-0.078, -0.026, 0.026, 0.078].map(a => [[a, 0.83, 0.008], [a, 0.23, 0.008]] as Swell[]),
  [[0.06, 0.655, 0.024], [0.03, 0.69, 0.018], [-0.03, 0.685, 0.018], [-0.055, 0.635, 0.024], [-0.02, 0.59, 0.026], [0.045, 0.555, 0.026], [0.09, 0.49, 0.026], [0.07, 0.41, 0.022], [0, 0.375, 0.02], [-0.075, 0.4, 0.022], [-0.095, 0.47, 0.024], [-0.05, 0.525, 0.022], [0.02, 0.515, 0.016]], [[0, 0.22, 0.05], [0, 0.13, 0.05], [0, 0.1, 0.09]],
];
function crest(x: CanvasRenderingContext2D, cx: number, cy: number, h: number) {
  for (const l of CREST) { const c = new THREE.CatmullRomCurve3(l.map(p => new THREE.Vector3(...p)), false, 'centripetal'), n = l.length < 3 ? 60 : l.length * 26; for (let k = 0; k <= n; k++) { const p = c.getPoint(k / n); x.beginPath(); x.arc(cx + p.x * h, cy - p.y * h, p.z * h / 2, 0, 7); x.fill(); } }
  x.beginPath(); const at = (a: number, b: number) => [cx + a * h, cy - b * h] as const; x.moveTo(...at(-0.045, 0.12)); x.bezierCurveTo(...at(-0.06, 0.06), ...at(-0.16, 0.06), ...at(-0.205, 0)); x.lineTo(...at(0.205, 0)); x.bezierCurveTo(...at(0.16, 0.06), ...at(0.06, 0.06), ...at(0.045, 0.12)); x.fill();
}
/** The gold inlay of the case as a picture: lyre above, name below. Width of the plane in millimetres, height is a third of it. */
export function inlay(wide: number, color: string) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 512; const x = c.getContext('2d')!; x.strokeStyle = color; x.lineCap = x.lineJoin = 'round'; const draw = (l: Dot[][], cx: number, cy: number, k: number, w: number) => { x.lineWidth = w; for (const s of l) { x.beginPath(); for (const [a, b] of s) x.lineTo(cx + a * k, cy - b * k); x.stroke(); } };
  draw(strokes('STEINWAY & SONS', 60, 0.8), 768, 440, 1, 7.2); x.fillStyle = color; crest(x, 768, 356, 212);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(wide * K, wide / 3 * K), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
}
