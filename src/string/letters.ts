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
type Swell = readonly [number, number, number];
/** The ampersand, an E of two bowls whose tail ends in a short bar. */
const AND: readonly (readonly Swell[])[] = [[[0.5, 0.9, 0.05], [0.41, 0.965, 0.06], [0.27, 0.94, 0.08], [0.185, 0.81, 0.1], [0.215, 0.665, 0.085], [0.33, 0.585, 0.055], [0.41, 0.58, 0.045]], [[0.41, 0.58, 0.045], [0.24, 0.535, 0.08], [0.09, 0.415, 0.105], [0.055, 0.255, 0.115], [0.125, 0.095, 0.1], [0.27, 0.035, 0.08], [0.415, 0.085, 0.085], [0.5, 0.22, 0.09], [0.525, 0.35, 0.07], [0.51, 0.44, 0.05]], [[0.38, 0.445, 0.055], [0.5, 0.44, 0.06], [0.68, 0.45, 0.05]]];
const CREST: readonly (readonly Swell[])[] = [
  ...[1, -1].map(s => ([[0.185, 0.845, 0.03], [0.2, 0.875, 0.034], [0.235, 0.88, 0.03], [0.262, 0.85, 0.02], [0.25, 0.8, 0.018], [0.2, 0.775, 0.02], [0.15, 0.795, 0.026], [0.128, 0.76, 0.03], [0.15, 0.69, 0.034], [0.23, 0.57, 0.04], [0.305, 0.44, 0.046], [0.335, 0.32, 0.046], [0.31, 0.2, 0.04], [0.24, 0.125, 0.032], [0.155, 0.125, 0.026], [0.108, 0.185, 0.022], [0.125, 0.255, 0.022], [0.18, 0.285, 0.024], [0.222, 0.255, 0.03], [0.205, 0.222, 0.03]] as const).map(([a, b, w]): Swell => [a * s, b, w])),
  [[-0.16, 0.83, 0.034], [0.16, 0.83, 0.034]], [[-0.135, 0.225, 0.042], [0.135, 0.225, 0.042]], [[0, 0.83, 0.012], [0, 0.93, 0.012]], [[0, 0.95, 0.085], [0, 0.952, 0.085]], ...[-0.078, -0.026, 0.026, 0.078].map(a => [[a, 0.83, 0.009], [a, 0.23, 0.009]] as Swell[]),
  ...AND.map(l => l.map(([a, b, w]): Swell => [(a - 0.33) * 0.36, 0.385 + b * 0.32, w * 0.36])), [[0, 0.22, 0.05], [0, 0.13, 0.05], [0, 0.1, 0.09]],
];
const swell = (x: CanvasRenderingContext2D, l: readonly Swell[], cx: number, cy: number, w: number, h: number, thin = 1) => { const c = new THREE.CatmullRomCurve3(l.map(p => new THREE.Vector3(...p)), false, 'centripetal'), n = l.length < 3 ? 60 : l.length * 26; for (let k = 0; k <= n; k++) { const p = c.getPoint(k / n); x.beginPath(); x.arc(cx + p.x * w, cy - p.y * h, p.z * h / 2 * thin, 0, 7); x.fill(); } };
function crest(x: CanvasRenderingContext2D, cx: number, cy: number, h: number, thin = 1, wide = 1.1) {
  const w = h * wide; for (const l of CREST) swell(x, l, cx, cy, w, h, l.length > 2 ? thin : 1);
  // The foot, with a scalloped edge below.
  x.beginPath(); const at = (a: number, b: number) => [cx + a * w, cy - b * h] as const; x.moveTo(...at(-0.04, 0.17)); x.bezierCurveTo(...at(-0.055, 0.1), ...at(-0.12, 0.085), ...at(-0.215, 0.018)); x.lineTo(...at(-0.2, -0.004));
  for (const [a, b] of [[-0.17, -0.125], [-0.09, -0.04], [0, 0.04], [0.09, 0.125], [0.17, 0.2]]) { x.quadraticCurveTo(...at(a - 0.012, 0.03), ...at(b - 0.012, 0.002)); x.quadraticCurveTo(...at(b, -0.012), ...at(b + 0.012, 0.002)); }
  x.lineTo(...at(0.215, 0.018)); x.bezierCurveTo(...at(0.12, 0.085), ...at(0.055, 0.1), ...at(0.04, 0.17)); x.fill();
}
/** The capitals of the inlay: width, then uprights and slants as x, y and width at both ends, cut off level, then bars as y, thickness and both ends, then curves. */
const CAPS: Record<string, readonly [number, (readonly number[])[], (readonly number[])[]?, (readonly (readonly Swell[])[])?]> = {
  S: [0.53, [], [], [[[0.475, 0.885, 0.06], [0.39, 0.945, 0.07], [0.27, 0.96, 0.08], [0.135, 0.9, 0.095], [0.085, 0.77, 0.105], [0.15, 0.64, 0.11], [0.28, 0.525, 0.115], [0.41, 0.405, 0.11], [0.465, 0.26, 0.105], [0.41, 0.115, 0.095], [0.27, 0.04, 0.08], [0.13, 0.05, 0.07], [0.035, 0.115, 0.06]]]],
  T: [0.63, [[0.315, 0, 0.115, 0.315, 1, 0.105]], [[0.957, 0.086, 0, 0.63]]], E: [0.5, [[0.055, 0, 0.11, 0.055, 1, 0.11]], [[0.958, 0.084, 0, 0.47], [0.53, 0.08, 0, 0.41], [0.043, 0.086, 0, 0.5]]], I: [0.115, [[0.057, 0, 0.115, 0.057, 1, 0.115]]],
  N: [0.67, [[0.042, 0, 0.084, 0.042, 1, 0.084], [0.628, 0, 0.084, 0.628, 1, 0.084], [0.06, 1, 0.12, 0.61, 0, 0.12]]], W: [0.98, [[0.06, 1, 0.12, 0.27, 0, 0.13], [0.275, 0, 0.09, 0.49, 1, 0.08], [0.49, 1, 0.12, 0.7, 0, 0.13], [0.705, 0, 0.09, 0.94, 1, 0.08]]],
  A: [0.74, [[0.04, 0, 0.08, 0.36, 1, 0.09], [0.375, 1, 0.12, 0.675, 0, 0.13]], [[0.33, 0.078, 0.14, 0.58]]], Y: [0.74, [[0.065, 1, 0.13, 0.365, 0.45, 0.12], [0.7, 1, 0.08, 0.385, 0.45, 0.09], [0.37, 0, 0.115, 0.37, 0.5, 0.11]]],
  O: [0.88, [], [], [Array.from({ length: 25 }, (_, k): Swell => { const t = k / 12 * Math.PI, c = Math.cos(t); return [0.44 + 0.39 * c, 0.5 + 0.46 * Math.sin(t), 0.078 + 0.034 * c * c]; })]], '&': [0.68, [], [], AND],
  D: [0.64, [[0.055, 0, 0.11, 0.055, 1, 0.11]], [], [[[0.04, 0.955, 0.09], [0.24, 0.955, 0.09], [0.4, 0.905, 0.1], [0.53, 0.74, 0.11], [0.57, 0.5, 0.115], [0.53, 0.26, 0.11], [0.4, 0.095, 0.1], [0.24, 0.045, 0.09], [0.04, 0.045, 0.09]]]],
  // Printed figures, thick and thin.
  1: [0.4, [[0.22, 0, 0.16, 0.22, 1, 0.16]], [[0.025, 0.05, 0.03, 0.41]], [[[0.2, 0.96, 0.07], [0.12, 0.86, 0.05], [0.02, 0.82, 0.04]]]], 4: [0.6, [[0.42, 0, 0.16, 0.42, 1, 0.16], [0.04, 0.27, 0.06, 0.43, 1, 0.08]], [[0.025, 0.05, 0.24, 0.6], [0.265, 0.06, 0.01, 0.62]]],
  5: [0.54, [[0.1, 0.48, 0.05, 0.1, 0.97, 0.05]], [[0.925, 0.15, 0.08, 0.47]], [[[0.1, 0.5, 0.04], [0.2, 0.59, 0.06], [0.33, 0.57, 0.1], [0.44, 0.43, 0.16], [0.44, 0.24, 0.16], [0.34, 0.07, 0.09], [0.2, 0.03, 0.06], [0.1, 0.09, 0.1], [0.09, 0.18, 0.12]]]],
  6: [0.54, [], [], [[[0.44, 0.84, 0.12], [0.4, 0.95, 0.07], [0.3, 0.97, 0.06], [0.17, 0.83, 0.12], [0.1, 0.56, 0.16], [0.11, 0.25, 0.16], [0.2, 0.06, 0.08], [0.28, 0.03, 0.05], [0.38, 0.09, 0.1], [0.45, 0.29, 0.15], [0.39, 0.5, 0.09], [0.29, 0.56, 0.05], [0.17, 0.46, 0.05]]]], 7: [0.52, [[0.05, 0.74, 0.04, 0.05, 1, 0.04]], [[0.92, 0.15, 0.04, 0.5]], [[[0.47, 0.88, 0.05], [0.35, 0.58, 0.09], [0.25, 0.3, 0.14], [0.23, 0.01, 0.17]]]],
};
/** Solid letters in the same capitals, standing up and facing you: centred, `h` high and `thick` deep, each stroke wider by the share `fat`. Millimetres. */
export function cast(text: string, h: number, gap: number, thick: number, fat = 0, edge = 0.4) {
  const wide = [...text].reduce((s, c) => s + CAPS[c][0] + gap, -gap), out: THREE.BufferGeometry[] = []; let at = -wide / 2;
  const put = (l: number[][]) => { const s = new THREE.Shape(l.map(([a, b]) => new THREE.Vector2((at + a) * h * K, (b - 0.5) * h * K))); out.push(new THREE.ExtrudeGeometry(s, { depth: (thick - edge) * K, curveSegments: 1, bevelEnabled: edge > 0, bevelSize: edge * K, bevelOffset: -edge * K, bevelThickness: edge * K, bevelSegments: 2 })); };
  for (const c of text) {
    const [size, slants, bars = [], curves = []] = CAPS[c]; for (const [a, b, p, d, e, q] of slants) put([[a - (p + fat) / 2, b], [a + (p + fat) / 2, b], [d + (q + fat) / 2, e], [d - (q + fat) / 2, e]]);
    for (const [y, t, a, b] of bars) { const u = t + fat, m = y > 0.9 ? 1 - u / 2 : y < 0.1 ? u / 2 : y; put([[a, m - u / 2], [b, m - u / 2], [b, m + u / 2], [a, m + u / 2]]); }
    for (const l of curves) { const k = new THREE.CatmullRomCurve3(l.map(([a, b, w]) => new THREE.Vector3(a, 0.5 + (b - 0.5) * (1 - fat), w + fat)), false, 'centripetal'), n = l.length * 5, one: number[][] = [], two: number[][] = []; for (let j = 0; j <= n; j++) { const p = k.getPoint(j / n), t = k.getTangent(j / n), r = p.z / 2 / Math.hypot(t.x, t.y); one.push([p.x - t.y * r, p.y + t.x * r]); two.unshift([p.x + t.y * r, p.y - t.x * r]); } put([...one, ...two]); }
    at += size + gap;
  }
  return merge(out);
}
/** The name, as it is spaced on the case: letters half their height apart, words a little more than one. */
function name(x: CanvasRenderingContext2D, cx: number, cy: number, h: number, gap = 0.5, word = 1.12) {
  const w = h * 1.065, all = 'STEINWAY & SONS', wide = [...all].reduce((s, c, k) => s + (c === ' ' ? word - gap : CAPS[c][0] + (k < all.length - 1 ? gap : 0)), 0); let at = cx - wide * w / 2;
  for (const c of all) { if (c === ' ') { at += (word - gap) * w; continue; } const [size, slants, bars = [], curves = []] = CAPS[c], poly = (l: number[][]) => { x.beginPath(); for (const [a, b] of l) x.lineTo(at + a * w, cy - b * h); x.closePath(); x.fill(); if (word > 1.5) x.stroke(); };
    for (const [a, b, p, d, e, q] of slants) poly([[a - p / 2, b], [a + p / 2, b], [d + q / 2, e], [d - q / 2, e]]); for (const [y, t, a, b] of bars) poly([[a, y - t / 2], [b, y - t / 2], [b, y + t / 2], [a, y + t / 2]]); for (const l of curves) swell(x, l, at, cy, w, h); at += (size + gap) * w; }
}
/** The gold inlay of the case as a picture: lyre above, name below. Width of the plane in millimetres, height is a third of it; the lyre is `tall` letters high. Inlaid `fine`, as on the board behind the keys, the letters are smaller and stand further apart, and the lyre is a drawing in thin wire. */
export function inlay(wide: number, color: string, tall: number, fine = false) {
  const c = document.createElement('canvas'), k = fine ? 2 : 1; c.width = 1536 * k; c.height = 512 * k; const x = c.getContext('2d')!; x.scale(k, k); x.fillStyle = color; if (fine) { x.strokeStyle = color; x.lineWidth = 1.1; name(x, 768, 460, 55, 0.86, 1.78); x.fillStyle = '#6e5630'; crest(x, 768, 356, 54 * tall, 0.7, 1.3); } else { name(x, 768, 472, 80); crest(x, 768, 330, 80 * tall); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: fine ? 0.3 : 0.35, metalness: fine ? 0.35 : 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  if (fine) { m.customProgramCacheKey = () => 'inlay'; m.onBeforeCompile = s => { /* brass that has the white keys before it */ s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*.075;\n#endif'); }; }
  return new THREE.Mesh(new THREE.PlaneGeometry(wide * K, wide / 3 * K), m);
}
