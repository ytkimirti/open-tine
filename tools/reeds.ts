// Builds src/model/reeds.json: 64 steel reeds, each loaded with just enough solder to be in tune.
import { reed } from '../src/model/beam.ts'; import { solve } from '../src/scene/reed/linkage.ts';
// Blanks for the 200 series: last reed cut from each, width, side clearance in the pickup slot (inches).
// Measured by owners on EP-Forum, collected with their sources in the OpenWurli research notes.
const BLANKS = [[14, 0.151, 0.0105], [20, 0.127, 0.009], [42, 0.121, 0.009], [50, 0.111, 0.0085], [64, 0.098, 0.0075]], INCH = 0.0254, POINTS = 17, KEPT = 4;
/** The published lengths are taken to include a quarter inch under the clamp. Without that the top reeds cannot reach their pitch. */
const CLAMP = 0.25;
const published = (n: number) => ((n <= 20 ? 3 - n / 20 : 2 - (n - 20) / 44) - CLAMP) * 25.4;
const keys = Array.from({ length: 64 }, (_, i) => {
  const n = i + 1, midi = i + 33, f0 = 440 * 2 ** ((midi - 69) / 12), blank = BLANKS.findIndex(b => n <= b[0]), [, width, side] = BLANKS[blank];
  let length = ((n <= 20 ? 3 - n / 20 : 2 - (n - 20) / 44) - CLAMP) * INCH; const base = (n <= 20 ? 0.02 : 0.031) * INCH, tip = 0.02 * INCH, pyramid = Math.min(0.005, length * 0.16), reach = 0.35 + 0.35 * Math.max(0, n - 20) / 44, least = 7e-6 + 2e-5 * (64 - n) / 22;
  const solve = (solder: number) => reed({ length, width: width * INCH, base, tip, reach, solder, pyramid }, KEPT);
  // Near the top the last bit of pitch comes from a slightly shorter tongue, so that every reed keeps some solder to file.
  while (solve(least)[0].f < f0) length -= 5e-5; let lo = 0, hi = 2e-3; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (solve(m)[0].f > f0) lo = m; else hi = m; }
  const m = solve(lo), end = length, x = length * (0.22 + 0.13 * Math.min(1, i / 30) + 0.1 * Math.max(0, i - 30) / 33), r = (v: number, d = 5) => +v.toPrecision(d);
  return { midi, f0: r(f0, 8), L: r(length * 1e3), width: r(width * INCH * 1e3), side: r(side * INCH * 1e3), thick: [r(base * 1e3), r(tip * 1e3)], solder: r(lo * 1e6), pyramid: r(pyramid * 1e3), blank, strike: r(x * 1e3),
    f: m.map(q => r(q.f, 8)), mass: m.map(q => r(1 / q.at(end) ** 2)), hit: m.map(q => r(q.at(x) / q.at(end))), push: m.map(q => r(q.pull / q.at(end))), shape: m.map(q => Array.from({ length: POINTS }, (_, k) => r(q.at(length * k / (POINTS - 1)) / q.at(end), 4))) };
});
await Bun.write(new URL('../src/model/reeds.json', import.meta.url).pathname, JSON.stringify(keys));
console.log('worst tuning error', Math.max(...keys.map(k => Math.abs(1200 * Math.log2(k.f[0] / k.f0)))).toExponential(1), 'cents');
for (const k of keys.filter((_, i) => i % 7 === 0 || i === 19 || i === 20)) console.log(k.midi, `${k.L} mm (${(k.L - published(k.midi - 32)).toFixed(1)}) x ${k.width}, solder ${k.solder.toFixed(0)} mg, tip mass ${(k.mass[0] * 1e6).toFixed(0)} mg`, k.f.map(f => (f / k.f[0]).toFixed(2)).join(' '), '| hit', k.hit.map(x => x.toFixed(2)).join(' '));
// And how the action's parts push each other about, for every depth of the key.
await Bun.write(new URL('../src/model/linkage.json', import.meta.url).pathname, JSON.stringify(Object.fromEntries(Object.entries(solve()).map(([k, v]) => [k, Array.from(v)]))));
