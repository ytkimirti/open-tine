// Builds src/model/scale.json: the 73 tines, solved so each lands on pitch, and their tone bars.
import { barModes, modes, type Tine } from '../src/model/beam.ts';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
// Lengths read off the Rhodes service manual's tine cutting chart (mm), 73-key numbering.
const chart: [number, number][] = [[1, 156.4], [7, 132], [12, 114], [20, 93], [30, 73], [40, 53], [46, 45], [60, 34.5], [73, 24]];
const fromChart = (k: number) => { const i = Math.max(1, chart.findIndex(c => c[0] >= k)), [a, x] = chart[i - 1], [b, y] = chart[i]; return lerp(x, y, (k - a) / (b - a)); };
/** Tone bar beyond the tine's root in mm, stepping down in groups like the factory's stamped blanks. */
const blank: [number, number][] = [[8, 158.7], [16, 148.1], [24, 133.4], [32, 118.7], [41, 102.1], [50, 85.6], [59, 69.9], [73, 54.3]];
/** The bar's slow rocking on its grommets comes out too strong in the bass, so it is scaled to the 1977 recordings. */
const ROCK = 0.5;
const BARS = 3, BACK = 0.0543; // the bar reaches this far behind the root, with a grommet and spring at each screw
const keys = [];
let worst = 0;
for (let key = 1; key <= 73; key++) {
  const midi = key + 27, u = (key - 1) / 72, f0 = 440 * 2 ** ((midi - 69) / 12);
  // Length comes from the chart (smoothed); the spring's mass is solved for pitch.
  let length = [-3, -2, -1, 0, 1, 2, 3].reduce((q, i) => q + fromChart(Math.min(73, Math.max(1, key + i))), 0) / 7000;
  let mass = 0;
  const make = (L: number, m: number): Tine => ({ length: L, springAt: L * lerp(0.9, 0.8, u), springMass: m, d0: lerp(1.7e-3, 1.905e-3, u ** 0.8), root: 2.5e-3, taper: 6e-3 });
  const floor = lerp(0.5e-3, 0.09e-3, u);
  let lo = floor, hi = 3e-3;
  for (let i = 0; i < 34; i++) { mass = (lo + hi) / 2; if (modes(make(length, mass), 1)[0].f > f0) lo = mass; else hi = mass; }
  // Where a spring lighter than the floor would be needed, trim the wire instead.
  lo = length * 0.7; hi = length * 1.3;
  for (let i = 0; i < 34; i++) { length = (lo + hi) / 2; if (modes(make(length, mass), 1)[0].f > f0) lo = length; else hi = length; }
  const t = make(length, mass), m = modes(t);
  const L = t.length * 1000, strike = lerp(3.6, 57.15, Math.max(0, (L - 21) / (156.4 - 21)));
  worst = Math.max(worst, Math.abs(L - fromChart(key)));
  const at = (s: number[], x: number) => { const p = x / L * (s.length - 1), i = Math.min(s.length - 2, Math.floor(p)); return lerp(s[i], s[i + 1], p - i); };
  const r = (x: number, d = 5) => +x.toPrecision(d);
  // The tone bar's own modes, how hard a strike kicks them, and how far each one moves the tine's tip.
  const i = key - 1, front = blank.find(g => i < g[0])![1] / 1000, len = BACK + front, w1 = 2 * Math.PI * f0;
  const bm = barModes({ length: len, screws: [0.0064, 0.034], root: BACK, twist: i < 59 ? [BACK + 0.001, BACK + 0.0166] : null, width: 0.0122, thick: 0.0032, block: 0.007, grommet: 1.6e5, rubber: 0.3 });
  const lever = bm.map(b => b.at(BACK) + b.slope(BACK) * strike / 1000), xs = Array.from({ length: 17 }, (_, q) => len * q / 16);
  const tipOf = bm.map(b => { const w = 2 * Math.PI * b.f; return m.reduce((s, q) => { const wm = 2 * Math.PI * q.f, D = wm * wm - w * w, soft = 0.45 * w * wm; return s + w * w * (q.push * b.at(BACK) + q.twist * b.slope(BACK)) / q.mass * D / (D * D + soft * soft); }, b.at(BACK) + b.slope(BACK) * L / 1000); });
  // While the tine rings, its root shakes the bar at the note's own pitch: the other leg of the tuning fork.
  const lean = xs.map(x => bm.reduce((s, b) => { const w = 2 * Math.PI * b.f, D = w * w - w1 * w1, soft = 0.2 * w * w1; return s + b.at(x) * w1 * w1 * (m[0].push * b.at(BACK) + m[0].twist * b.slope(BACK)) * D / (D * D + soft * soft); }, 0));
  keys.push({ midi, f0: r(f0, 8), L: r(L), spring: r(t.springAt * 1000), springMass: r(mass * 1000, 3), strike: r(strike), chart: r(fromChart(key), 4),
    ratio: m.map(q => r(q.f / f0)), mass: m.map(q => r(q.mass)), hit: m.map(q => r(at(q.shape, strike))), shape: m.map(q => q.shape.map(s => r(s, 4))),
    bar: { f: bm.slice(0, BARS).map(b => r(b.f)), loss: bm.slice(0, BARS).map(b => r(b.loss, 4)), kick: lever.slice(0, BARS).map(x => r(x)), tip: tipOf.slice(0, BARS).map((x, j) => r(j ? x : x * ROCK)), shape: bm.slice(0, BARS).map(b => xs.map(x => r(b.at(x), 4))), lean: lean.map(x => r(x, 4)) } });
}
await Bun.write(new URL('../src/model/scale.json', import.meta.url).pathname, JSON.stringify(keys));
for (const k of keys.filter((_, i) => i % 12 === 0)) console.log(k.midi, k.f0.toFixed(1), 'L', k.L, 'chart', k.chart, 'ratios', k.ratio.slice(1).join(' '), 'spring g', (k.springMass).toFixed(2), 'mass g', (k.mass[0] * 1000).toFixed(2), 'hit', k.hit[0], k.hit[1]);
console.log('largest length error against the cutting chart', worst.toFixed(1), 'mm');
for (const k of keys.filter((_, i) => i % 9 === 0)) console.log(k.midi, 'bar Hz', k.bar.f.join(' '), 'loss', k.bar.loss.join(' '), 'kick', k.bar.kick.join(' '), 'tip', k.bar.tip.join(' '), 'bar end against tine', k.bar.lean[16]);
