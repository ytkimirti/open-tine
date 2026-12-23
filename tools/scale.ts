// Builds src/model/scale.json: the 73 tines, solved so each lands on pitch.
import { modes, type Tine } from '../src/model/beam.ts';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
// Lengths read off the Rhodes service manual's tine cutting chart (mm), 73-key numbering.
const chart: [number, number][] = [[1, 156.4], [7, 132], [12, 114], [20, 93], [30, 73], [40, 53], [46, 45], [60, 34.5], [73, 24]];
const fromChart = (k: number) => { const i = Math.max(1, chart.findIndex(c => c[0] >= k)), [a, x] = chart[i - 1], [b, y] = chart[i]; return lerp(x, y, (k - a) / (b - a)); };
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
  keys.push({ midi, f0: r(f0, 8), L: r(L), spring: r(t.springAt * 1000), springMass: r(mass * 1000, 3), strike: r(strike), chart: r(fromChart(key), 4),
    ratio: m.map(q => r(q.f / f0)), mass: m.map(q => r(q.mass)), hit: m.map(q => r(at(q.shape, strike))), shape: m.map(q => q.shape.map(s => r(s, 4))) });
}
await Bun.write(new URL('../src/model/scale.json', import.meta.url).pathname, JSON.stringify(keys));
for (const k of keys.filter((_, i) => i % 12 === 0)) console.log(k.midi, k.f0.toFixed(1), 'L', k.L, 'chart', k.chart, 'ratios', k.ratio.slice(1).join(' '), 'spring g', (k.springMass).toFixed(2), 'mass g', (k.mass[0] * 1000).toFixed(2), 'hit', k.hit[0], k.hit[1]);
console.log('largest length error against the cutting chart', worst.toFixed(1), 'mm');
