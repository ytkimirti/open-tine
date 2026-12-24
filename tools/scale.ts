// Builds src/model/scale.json: 73 tone generators, each solved as one structure and tuned to pitch.
import { generator, type Mode, type Tine } from '../src/model/beam.ts';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const table = (t: [number, number][], k: number, f = (x: number) => x, g = f) => { const i = Math.min(t.length - 1, Math.max(1, t.findIndex(c => c[0] >= k) < 0 ? t.length - 1 : t.findIndex(c => c[0] >= k))), [a, x] = t[i - 1], [b, y] = t[i]; return g(lerp(f(x), f(y), (k - a) / (b - a))); };
// Tine lengths read off the Rhodes service manual's cutting chart (mm), 73-key numbering.
const chart: [number, number][] = [[1, 156.4], [7, 132], [12, 114], [20, 93], [30, 73], [40, 53], [46, 45], [60, 34.5], [73, 24]];
// Lowest resonance of the tone bars. In the middle of the keyboard they are read off the 1977 recordings, where the bar can be heard ringing under
// soft notes. The rest are bars struck with an impulse hammer on another Mark I (Muenster and Pfeifle, ISMA 2014, table 1), whose middle ones lie a fifth lower.
// Bars up to 47 are twisted on edge; above that they are taken to be the short flat ones, where the measured pitch drops back.
const TWISTED = 47, long: [number, number][] = [[12, 51], [18, 64], [23, 85], [28, 109], [32, 128], [35, 152], [38, 164], [44, 206], [47, 215]], flat: [number, number][] = [[54, 183], [61, 145], [68, 222]];
/** Pitch of the wire's second bending mode over its first, from the same recordings. The tuning spring sits where it gives this. */
const SECOND: [number, number][] = [[2, 7.75], [8, 7.67], [13, 7.6], [18, 7.26], [23, 7.26], [28, 7.24], [32, 7.35], [35, 7.35], [38, 7.42], [44, 7.16], [49, 7.38], [54, 7.02], [59, 6.52], [64, 6.31], [73, 6.3]];
/** Below the lowest measured bar, keep its distance from the note: 51 Hz under a 79 Hz tine. */
const barPitch = (k: number) => k < 12 ? 51 * 2 ** ((k - 12) / 12) : k <= TWISTED ? table(long, k, Math.log, Math.exp) : k < 54 ? 183 : table(flat, k, Math.log, Math.exp);
/** Two springs and grommets per bar. This one stiffness gives those nine pitches with bars about as long as their tines, as the manual draws them. */
const GROMMET = 2.2e5, BACK = 0.0543, POINTS = 17, BARS = 3;
/** Longest and shortest bars allowed, metres past the root of the tine. */
const LONGEST = 0.18, SHORTEST = 0.018, MEASURED = [...long, ...flat].map(c => c[0]);
const only = process.argv.slice(2).filter(x => x !== '--json').map(Number), json = process.argv.includes('--json');
if (!only.length) { // solve a quarter of the keys in each of four processes
  const parts = await Promise.all([0, 1, 2, 3].map(async n => { const p = Bun.spawn(['bun', import.meta.path, '--json', ...Array.from({ length: 73 }, (_, i) => i + 1).filter(k => k % 4 === n).map(String)], { stdout: 'pipe', stderr: 'inherit' }), o = await new Response(p.stdout).text(); if (await p.exited) process.exit(1); return JSON.parse(o); }));
  const keys = parts.flat().sort((a, b) => a.midi - b.midi); await Bun.write(new URL('../src/model/scale.json', import.meta.url).pathname, JSON.stringify(keys)); report(keys.filter((_, i) => i % 6 === 0));
  console.log('worst tuning error', Math.max(...keys.map(k => Math.abs(1200 * Math.log2(k.f[0] / k.f0)))).toExponential(1), 'cents. Bars mm / lowest Hz / share of energy in the wire / in the grommets:'); console.log(keys.map(k => `${k.midi - 27}: ${k.front} ${k.grommet} ${k.f[5].toFixed(0)} ${k.inTine[0]} ${k.rubber[0].toFixed(3)}`).join(' | ')); process.exit();
}
type Key = { midi: number; f0: number; L: number; spring: number; springMass: number; strike: number; chart: number; front: number; grommet: number; f: number[]; mass: number[]; hit: number[]; rubber: number[]; push: number[]; inTine: number[]; shape: number[][]; bar: number[][] };
function report(keys: Key[]) { for (const k of keys) console.log(k.midi, k.f0.toFixed(0), `tine ${k.L.toFixed(0)}/${k.chart} mm, spring ${k.springMass} g, bar ${k.front} mm`, '| f', k.f.map(x => x.toFixed(x < 100 ? 1 : 0)).join(' '), '| in wire', k.inTine[0], 'rubber', k.rubber[0], '| bar end/tip', k.bar[0][16].toFixed(3), '| hit/mass', k.hit.map((h, i) => (h / k.mass[i]).toFixed(0)).join(' ')); }
const keys: Key[] = [];
for (const key of only) {
  const midi = key + 27, u = (key - 1) / 72, f0 = 440 * 2 ** ((midi - 69) / 12), min = lerp(0.5e-3, 0.09e-3, u);
  const tune = (pitch: number) => {
    let length = [-3, -2, -1, 0, 1, 2, 3].reduce((q, i) => q + table(chart, Math.min(73, Math.max(1, key + i))), 0) / 7000, mass = lerp(0.7e-3, 0.12e-3, u), front = key < 12 ? lerp(0.155, 0.1244, (key - 1) / 11) : length, grommet = GROMMET, place = lerp(0.9, 0.8, u); // the bottom bar is the one drawn in figure 2-1
    const wire = (): Tine => ({ length, springAt: length * place, springMass: mass, d0: lerp(1.7e-3, 1.905e-3, u ** 0.8), root: 2.5e-3, taper: 6e-3 });
    const solve = () => generator(wire(), { length: BACK + front, screws: [0.0064, 0.034], root: BACK, twist: key <= TWISTED ? [BACK, BACK + 0.0125] : null, width: 0.0111, thick: 0.0034, block: 0.0077, turn: 4e-6, grommet });
    // The lowest mode is the whole generator rocking on its grommets. In the bottom octave the note is the one right above it.
    const low = (m: Mode[]) => m[0], own = (m: Mode[]) => key <= 8 ? m[1] : m.filter(q => q.f > f0 * 0.6 && q.f < f0 * 1.6).sort((a, b) => b.tine(length) ** 2 - a.tine(length) ** 2)[0]; let m = solve();
    for (let i = 0; i < 60; i++) {
      const eb = Math.log(low(m).f / pitch), et = Math.log(own(m).f / f0); if (Math.abs(et) < 1e-7) break;
      if (key < 12) grommet *= Math.exp(-1.6 * eb); else if (i < 10) front = Math.min(LONGEST, Math.max(SHORTEST, front * Math.exp(Math.max(-0.3, Math.min(0.3, eb)))));
      // The spring sets the pitch. Where that would need a spring lighter than any real one, trim the wire instead.
      const share = mass * own(m).tine(wire().springAt) ** 2, next = mass * Math.exp(Math.max(-0.12, Math.min(0.12, 2 * et / share))); if (next > min && next < 3e-3) mass = next; else { mass = Math.max(min, Math.min(3e-3, next)); length *= 1 + Math.max(-0.03, Math.min(0.03, et * 0.5)); }
      if (i > 3 && i < 40) { const o = own(m), two = m.find(q => q.f > o.f * 4 && q.inTine > 0.4); if (two) place = Math.min(0.985, Math.max(0.7, place - 0.12 * (table(SECOND, key) - two.f / o.f))); }
      m = solve();
    }
    return { length, mass, front, grommet, m, springAt: wire().springAt, first: own(m), low: low(m), off: Math.abs(1200 * Math.log2(own(m).f / f0)) };
  };
  // Between the measured keys, take the bar that leaves the note alone, as the factory's choice of blanks would: one whose own modes miss the note.
  const best = (key < 42 || (MEASURED.includes(key) && key < 62) ? [1] : key < 62 ? [1, 0.93, 1.07, 0.87, 1.14, 0.81, 1.22] : [1, 0.93, 0.87, 0.81, 0.75, 0.7, 0.65]).map(g => ({ g, ...tune(barPitch(key) * g) })).filter((t, i) => !i || t.off < 1e-3).sort((a, b) => b.first.inTine - 0.3 * Math.abs(Math.log(b.g)) - a.first.inTine + 0.3 * Math.abs(Math.log(a.g)))[0];
  const { length, mass, front, m, first } = best;
  const L = length, strike = lerp(3.6, 57.15, Math.max(0, (L * 1000 - 21) / (156.4 - 21))) / 1000, r = (x: number, d = 5) => +x.toPrecision(d);
  // The wire's four bending modes, then the three bar modes a strike excites most and the pickup hears best.
  const wires = [first, ...m.filter(q => q !== first && q.f > first.f * 3 && q.inTine > 0.4)].slice(0, 4), heard = (q: Mode) => Math.abs(q.tine(strike) * q.tine(L)) * (q === best.low ? 1e3 : 1);
  const bars = m.filter(q => !wires.includes(q) && q.f < 5000).sort((a, b) => heard(b) - heard(a)).slice(0, BARS).sort((a, b) => a.f - b.f);
  while (wires.length < 4) wires.push({ f: f0 * 40, tine: () => 1e-9, bar: () => 0, rubber: 0, inTine: 1 });
  // Everything is stored per metre of movement at the tip of the tine. Fifth in line is the wire's sideways swing.
  const all = [...wires, { ...first, f: first.f * 1.00055 }, ...bars], scale = all.map(q => 1 / q.tine(L)), grid = (n: number) => Array.from({ length: POINTS }, (_, i) => n * i / (POINTS - 1));
  keys.push({ midi, f0: r(f0, 8), L: r(L * 1000), spring: r(best.springAt * 1000), springMass: r(mass * 1000, 3), strike: r(strike * 1000), chart: r(table(chart, key), 4), front: r(front * 1000, 4), grommet: r(best.grommet / 1000, 3),
    f: all.map(q => r(q.f, 8)), mass: scale.map(s => r(s * s)), hit: all.map((q, i) => r(q.tine(strike) * scale[i])), rubber: all.map(q => r(q.rubber, 4)), push: all.map((q, i) => r([0.0064, 0.034].reduce((x, y) => x + best.grommet * q.bar(y), 0) * scale[i], 4)), inTine: all.map(q => r(q.inTine, 3)),
    shape: all.map((q, i) => grid(L).map(x => r(q.tine(x) * scale[i], 4))), bar: all.map((q, i) => grid(BACK + front).map(x => r(q.bar(x) * scale[i], 4))) });
}
if (json) console.log(JSON.stringify(keys)); else report(keys);
