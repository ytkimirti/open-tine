// Builds src/music/pieces.json: three originals written here, three public-domain scores with a performance shaped on top.
import { KEYS, LOW } from '../src/audio/engine.ts'; import { parse, events, type Note } from '../src/music/midi.ts';
import type { Rig } from '../src/audio/fx.ts';
type N = { t: number; d: number; key: number; v: number };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (s: string) => { const m = /^([A-G])([b#]?)(\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return PC[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1); };

/** A bar is "step notes length velocity; ..." on a sixteenth grid. Notes joined with + sound together. */
class Song {
  notes: N[] = []; pedal: { t: number; v: number }[] = []; bar = 0;
  constructor(readonly bpm: number, readonly swing = 0, readonly loose = 0.006, readonly steps = 16) {}
  at(bar: number, step: number) { const s = 60 / this.bpm / 4, k = Math.floor(step); return (bar * this.steps + step + (k % 2 ? this.swing : 0)) * s; }
  put(text: string, bar: number, lag = 0, gain = 1) {
    for (const e of text.split(';').map(x => x.trim()).filter(Boolean)) {
      const [st, ns, len, v] = e.split(/\s+/), t = this.at(bar, +st) + lag + rnd() * this.loose, keys = ns.split('+').map(pitch);
      const roll = ns.includes('+') ? 0.004 + 0.004 * Math.abs(rnd()) : 0;
      keys.forEach((key, i) => this.notes.push({ t: Math.max(0, t + i * roll), d: +len * 15 / this.bpm * 0.97, key, v: Math.min(1, Math.max(0.05, (+v + (i === keys.length - 1 ? 0.03 : -0.02) + rnd() * 0.03) * gain)) }));
    }
  }
  /** Lift and re-press the pedal at each given step. */
  sustain(bar: number, ...steps: number[]) { for (const s of steps) { const t = this.at(bar, s); this.pedal.push({ t: Math.max(0, t - 0.015), v: 0 }, { t: t + 0.07, v: 1 }); } }
  off(bar: number, step = 0) { this.pedal.push({ t: this.at(bar, step), v: 0 }); }
}

function weather() { // neo-soul in F minor
  const s = new Song(76, 0.24, 0.007);
  const A = ['Db2+Ab2|F3+Ab3+C4+Eb4', 'C2+Bb2|E3+Ab3+Bb3+Eb4', 'F2+C3|Eb3+G3+Ab3+C4', 'Eb2+Bb2|Gb3+Bb3+Db4+F4/Ab1+Gb2|Gb3+C4+F4'];
  const B = ['Bb1+F2|Ab3+C4+Db4+F4', 'Eb2+Bb2|G3+C4+Db4+F4', 'Ab1+Eb2|G3+Bb3+C4+Eb4', 'Db2+Ab2|F3+Ab3+C4+Eb4', 'G2+Db3|F3+Bb3+Db4', 'C2+Bb2|E3+Bb3+Eb4+Ab4', 'F2+C3|G3+Ab3+C4+Eb4', 'F2+C3|G3+Ab3+C4+Eb4'];
  const comp = (bar: number, c: string, style: number, g = 1) => {
    const halves = c.split('/');
    halves.forEach((h, i) => {
      const [l, r] = h.split('|'), [root, fifth] = l.split('+'), o = i * 8, two = halves.length > 1;
      if (style === 0) { // rolled, floating
        s.put(`${o} ${root} ${two ? 7 : 15} .5; ${o + 1} ${fifth} ${two ? 6 : 14} .34`, bar, 0, g);
        r.split('+').forEach((n, k) => s.put(`${o + 2 + k} ${n} ${two ? 5 - k : 13 - k} ${0.36 + k * 0.05}`, bar, 0, g));
      } else {
        s.put(two ? `${o} ${root} 3 .66; ${o + 3} ${fifth} 3 .42; ${o + 6} ${root} 2 .46` : `0 ${root} 5 .68; 6 ${fifth} 2 .42; 8 ${root} 2 .5; 11 ${fifth} 3 .46; 14 ${root} 2 .4`, bar, 0.004, g);
        s.put(two ? `${o + 1} ${r} 4 .47; ${o + 6} ${r} 1 .32` : style === 1 ? `2 ${r} 5 .5; 7 ${r} 1 .3; 10 ${r} 4 .44` : `0 ${r} 2 .5; 3 ${r} 4 .52; 9 ${r} 1 .32; 11 ${r} 4 .46`, bar, 0.012, g);
      }
    });
    s.sustain(bar, ...halves.map((_, i) => i * 8));
  };
  const m1 = ['2 C5 2 .56; 4 Eb5 3 .66; 7 C5 1 .42; 8 Ab4 5 .55', '0 Bb4 2 .55; 2 Ab4 1 .42; 3 E4 4 .5; 8 Eb5 2 .62; 10 Db5 2 .54; 12 Bb4 4 .5', '0 C5 6 .6; 8 Ab4 1 .42; 9 Bb4 1 .48; 10 C5 2 .56; 12 F5 4 .7', '0 Db5 3 .6; 3 Bb4 4 .5; 8 C5 2 .54; 10 F5 2 .62; 12 Eb5 4 .56'];
  const m2 = ['0 Ab5 3 .7; 3 F5 1 .5; 4 Eb5 3 .6; 7 C5 1 .44; 8 Eb5 6 .62', '1 E5 1 .5; 2 G5 2 .62; 4 Ab5 2 .68; 6 Bb5 2 .64; 8 Ab5 1 .54; 9 Eb5 3 .56; 12 Db5 1 .46; 13 Bb4 3 .5', '0 C6 4 .74; 4 Bb5 1 .56; 5 Ab5 2 .58; 7 F5 1 .48; 8 Eb5 2 .56; 10 C5 1 .46; 11 Eb5 4 .56', '0 F5 2 .6; 2 Db5 2 .5; 4 Bb4 3 .5; 8 F4+C5 2 .52; 10 Bb4 1 .44; 11 C5 1 .5; 12 Eb5 1 .54; 13 F5 3 .6'];
  const m3 = ['0 F5 6 .62; 7 Eb5 1 .46; 8 Db5 2 .54; 10 C5 2 .5; 12 Ab4 4 .5', '0 G4 2 .5; 2 Bb4 2 .52; 4 Db5 2 .56; 6 F5 6 .64', '1 Eb5 2 .58; 3 G5 5 .68; 8 F5 1 .5; 9 Eb5 1 .5; 10 C5 4 .54', '0 Ab4 1 .46; 1 C5 1 .5; 2 Eb5 1 .54; 3 Ab5 6 .7; 10 G5 2 .56; 12 Eb5 4 .56', '0 F5 4 .62; 4 Db5 2 .5; 6 Bb4 6 .52', '0 E5 2 .6; 2 G5 2 .62; 4 Ab5 3 .68; 8 Bb5 2 .68; 10 Ab5 1 .54; 11 G5 1 .5; 12 E5 4 .56', '0 C5+Eb5 3 .58; 3 F5 1 .5; 4 G5 6 .66', '4 Ab4 1 .42; 5 C5 1 .46; 6 Eb5 1 .5; 7 G5 1 .54; 8 C6 7 .64'];
  let b = 0;
  A.forEach(c => comp(b++, c, 0, 0.9));
  A.forEach((c, i) => { s.put(['', '', '12 C5 1 .4; 13 Eb5 3 .5', '12 Ab4 1 .4; 13 C5 3 .46'][i], b); comp(b++, c, 1); });
  m1.forEach((m, i) => { s.put(m, b, 0.01); comp(b++, A[i], 1); });
  m2.forEach((m, i) => { s.put(m, b, 0.01, 1.05); comp(b++, A[i], 2); });
  m3.forEach((m, i) => { s.put(m, b, 0.01, 1.04); comp(b++, B[i], i % 2 ? 1 : 2, 1.05); });
  m2.forEach((m, i) => { s.put(m, b, 0.008, 1.16); comp(b++, A[i], 2, 1.14); });
  m1.forEach((m, i) => { s.put(m, b, 0.014, 0.88); comp(b++, A[i], i > 1 ? 0 : 1, 0.88); });
  s.put('0 Db2+Ab2 30 .46; 2 F3 28 .34; 3 Ab3 27 .36; 4 C4 26 .4; 5 Eb4 25 .42; 6 G4 24 .44; 8 C5 22 .46; 10 Eb5 20 .48; 14 Ab5 16 .46; 20 G6 10 .4', b); s.sustain(b, 0); s.off(b + 2, 8);
  return s;
}

function grommet() { // funk in E dorian
  const s = new Song(101, 0.1, 0.004);
  const bass = ['0 E2 2 .82; 3 E2 1 .5; 4 G2 1 .62; 6 A2 2 .72; 9 B2 1 .56; 10 D3 2 .74; 13 B2 1 .5; 14 A2 1 .6; 15 G2 1 .55', '0 E2 2 .82; 3 E2 1 .5; 6 G2 1 .6; 7 G#2 1 .56; 8 A2 2 .74; 11 G2 1 .52; 12 E2 1 .66; 14 D2 2 .7'];
  const em = 'D4+F#4+G4+B4', a13 = 'C#4+F#4+G4+B4', hi = 'G4+B4+D5+F#5';
  const stab = [`2 ${em} 1 .6; 5 ${em} 1 .5; 8 ${em} 2 .66; 15 ${a13} 1 .56`, `2 ${a13} 2 .64; 6 ${a13} 1 .46; 10 ${a13} 1 .6; 13 ${em} 1 .5`];
  const solo = [
    '0 B4 2 .7; 2 D5 1 .6; 3 E5 3 .78; 8 G5 1 .66; 9 F#5 1 .56; 10 E5 1 .62; 11 D5 1 .54; 12 B4 3 .66', '2 A4 1 .54; 3 B4 1 .6; 4 C#5 2 .68; 6 E5 2 .74; 8 F#5 4 .76; 13 E5 1 .56; 14 C#5 2 .62',
    '0 D5+G5 2 .76; 3 D5+G5 1 .62; 4 E5+A5 3 .82; 8 D5+G5 1 .66; 9 B4+E5 2 .64; 12 A4 1 .52; 13 Bb4 1 .56; 14 B4 2 .66', '0 G4 1 .56; 1 A4 1 .56; 2 B4 1 .6; 3 D5 1 .64; 4 E5 1 .7; 5 G5 1 .72; 6 A5 1 .78; 7 B5 5 .86; 13 A5 1 .6; 14 G5 1 .62; 15 E5 1 .56',
    '0 E6 3 .86; 3 D6 1 .64; 4 B5 2 .74; 6 A5 1 .6; 7 G5 1 .6; 8 A5 2 .72; 10 E5 2 .66; 13 D5 1 .54; 14 E5 2 .66', '0 C#6 2 .76; 2 B5 1 .6; 3 A5 1 .6; 4 F#5 2 .68; 6 E5 1 .58; 7 C#5 1 .56; 8 E5 1 .62; 9 F#5 1 .62; 10 A5 1 .68; 11 B5 1 .7; 12 C#6 4 .8',
    '0 B5+D6 1 .8; 2 B5+D6 1 .72; 3 A5+C#6 1 .72; 5 G5+B5 1 .7; 6 E5+A5 2 .72; 10 D5+G5 1 .64; 11 B4+E5 3 .7', '0 A4 1 .56; 1 Bb4 1 .58; 2 B4 1 .62; 4 D5 1 .64; 5 E5 1 .68; 6 G5 2 .74; 8 E5 1 .62; 9 D5 1 .56; 10 B4 1 .58; 11 A4 1 .54; 12 G4 1 .56; 13 E4 3 .66'];
  const bridge = [['0 C2 6 .8; 6 G2 2 .58; 8 C3 4 .66; 12 G2 4 .56', '0 E4+G4+B4+D5 5 .66; 6 E4+G4+B4+D5 1 .5; 10 F#4+B4+D5+G5 5 .7'], ['0 B1 6 .8; 6 F#2 2 .58; 8 B2 4 .66; 12 A2 4 .6', '0 D#4+A4+D5+G5 5 .7; 6 D#4+A4+D5 1 .5; 10 D#4+A4+C5+F#5 5 .68'], ['0 C2 6 .8; 6 G2 2 .58; 8 C3 4 .66; 12 G2 4 .56', '0 E4+G4+B4+D5 3 .66; 4 G4+B4+D5+E5 3 .7; 8 B4+D5+E5+G5 7 .76'], ['0 F#2 4 .76; 4 C3 4 .6; 8 B1 4 .8; 12 D#2 4 .66', '0 E4+A4+C5 7 .66; 8 D#4+A4+C5+G5 7 .78']];
  let b = 0; const groove = (i: number, g = 1, st = true) => { s.put(bass[i % 2], b, 0, g); if (st) s.put(stab[i % 2], b, 0.006, g); };
  for (let i = 0; i < 4; i++) { groove(i, 0.9, i > 1); b++; }
  for (let i = 0; i < 4; i++) { groove(i); if (i % 4 === 3) s.put(`14 ${hi} 2 .72`, b); b++; }
  for (let i = 0; i < 8; i++) { s.put(bass[i % 2], b); s.put(i % 2 ? `6 ${a13} 1 .4; 10 ${a13} 1 .44` : `5 ${em} 1 .4; 14 ${em} 1 .42`, b, 0.006, 0.9); s.put(solo[i], b, 0.008); b++; }
  for (let r = 0; r < 2; r++) for (const [l, c] of bridge) { s.put(l, b); s.put(c, b, 0.006); s.sustain(b, 0, 8); b++; } s.off(b);
  for (let i = 0; i < 8; i++) { groove(i, 1.06, i % 4 !== 3); s.put(solo[(i + 2) % 8], b, 0.006, 1.06); b++; }
  for (let i = 0; i < 3; i++) { groove(i, 1 - i * 0.12); b++; }
  s.put('0 E2+B2 2 .8; 0 D4+F#4+G4+B4 2 .7; 3 E2+E3 12 .86; 3 G4+B4+D5+F#5 12 .8', b); return s;
}

function lastSet() { // ballad in D, 3 octaves of bells
  const s = new Song(58, 0, 0.014);
  const ch: [string, string][] = [['G2+D3', 'B3+D4+F#4+A4'], ['F#2+C#3', 'A3+C#4+E4+B4'], ['B1+F#2', 'A3+C#4+D4+F#4'], ['E2+B2', 'G3+B3+D4+F#4'], ['G2+D3', 'Bb3+D4+E4+A4'], ['A1+E2', 'G3+B3+D4+F#4'], ['D2+A2', 'F#3+A3+C#4+E4'], ['D2+A2', 'F#3+B3+C#4+E4']];
  const mel = ['4 F#5 4 .5; 8 A5 4 .56; 12 F#5 4 .46', '0 E5 6 .54; 8 C#5 4 .44; 12 E5 4 .46', '0 D5 4 .5; 4 F#5 4 .52; 8 C#6 8 .6', '0 B5 6 .56; 6 A5 2 .44; 8 F#5 4 .48; 12 E5 4 .44', '0 E5 4 .5; 4 D5 4 .44; 8 Bb4 4 .44; 12 D5 4 .46', '0 B4 6 .48; 8 D5 4 .46; 12 E5 4 .5', '0 F#5 10 .56; 12 E5 2 .4; 14 C#5 2 .4', '0 E5 14 .5'];
  const bell = ['14 D6 2 .34', '6 B6 2 .32', '12 F#6 4 .36', '14 D6 2 .32', '6 A6 2 .34', '10 F#6 2 .32; 12 B6 4 .34', '4 A6 2 .3; 6 C#7 2 .32; 8 E7 6 .34', '6 F#6 2 .3; 8 A6 2 .3; 10 C#7 6 .3'];
  let b = 0;
  for (let r = 0; r < 3; r++) ch.forEach(([l, c], i) => {
    const g = [0.92, 1.08, 0.86][r], [a, z] = l.split('+'), n = c.split('+');
    s.put(`0 ${a} 15 .5; 2 ${z} 13 .34`, b, 0, g);
    if (r === 1) s.put(`1 ${n[0]} 6 .34; 3 ${n[1]} 5 .32; 5 ${n[2]} 4 .34; 7 ${n[3]} 4 .36; 9 ${n[2]} 4 .3; 11 ${n[1]} 4 .3; 13 ${n[3]} 3 .34`, b, 0, g); else s.put(`3 ${c} 12 .38`, b, 0, g);
    if (r) s.put(mel[i], b, 0.02, g); else if (i % 2) s.put(mel[i], b, 0.02, 0.9);
    if (r !== 1 || i > 5) s.put(bell[i], b, 0.01); s.sustain(b, 0); b++;
  });
  s.put('0 G1+D2 28 .46; 2 B3 26 .3; 3 D4 25 .32; 4 F#4 24 .34; 6 A4 22 .36; 8 C#5 20 .38; 12 F#5 16 .4; 16 A5 12 .36; 20 C#6 10 .34; 24 F#6 8 .3', b); s.sustain(b, 0); s.off(b + 2, 8); return s;
}

/** Shape a plain score: voice the top line, breathe with the phrase, pedal by the bar. */
async function score(file: string, o: { bar: number; bpm: number; pedal: number[]; tune: number; rest: number; swell: (u: number) => number; rubato: number; tempo?: (bar: number) => number; from?: number; top?: number }) {
  const m = parse(await Bun.file(new URL(`../assets/midi/${file}.mid`, import.meta.url).pathname).arrayBuffer()), div = m.div, end = Math.max(...m.notes.map(n => n.tick)), grid = div / 8, map = [0];
  for (let k = 0; k * grid <= end + div * 40; k++) { const beat = k / 8, bar = beat / o.bar, ph = (bar / 4) % 1; const v = o.bpm * (o.tempo?.(bar) ?? 1) * (1 + o.rubato * Math.sin(Math.PI * ph) - o.rubato * 0.6 * Math.max(0, ph - 0.85) / 0.15) * (beat * div > end - div * o.bar * 2 ? 0.78 : 1); map.push(map[k] + 60 / v / 8); }
  const sec = (tick: number) => { const k = Math.min(map.length - 2, Math.floor(tick / grid)); return map[k] + (map[k + 1] - map[k]) * (tick / grid - k); };
  const at = new Map<number, Note[]>(); for (const n of m.notes) at.set(n.tick, [...(at.get(n.tick) ?? []), n]);
  const len = (n: Note) => { const beats = n.d / 60 * tempoOf(n); return beats; }; const tempoOf = (n: Note) => { const same = m.notes.find(q => q.tick > n.tick); return same ? (same.tick - n.tick) / div / Math.max(1e-6, same.t - n.t) * 60 : 60; };
  const notes = m.notes.map(n => {
    const top = Math.max(...at.get(n.tick)!.map(q => q.key)), lead = n.key === top && n.key >= (o.top ?? 64), beat = (n.tick / div) % o.bar;
    const t = sec(n.tick) + (lead ? 0 : 0.012 + 0.006 * Math.abs(rnd())) + rnd() * 0.004, d = sec(n.tick + len(n) * div) - sec(n.tick);
    return { t: Math.max(0, t), d: Math.max(0.08, d * 0.98), key: n.key, v: Math.min(1, Math.max(0.08, ((lead ? o.tune : o.rest) + (beat === 0 ? 0.04 : 0) + rnd() * 0.025) * o.swell(n.tick / end))) };
  });
  const pedal: { t: number; v: number }[] = [];
  for (let bar = 0; bar * o.bar * div <= end; bar++) for (const p of o.pedal) { const t = sec((bar * o.bar + p) * div); pedal.push({ t: Math.max(0, t - 0.01), v: 0 }, { t: t + 0.09, v: 1 }); }
  if (o.pedal.length) pedal.push({ t: sec(end) + 6, v: 0 });
  return { notes, pedal };
}

const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
type Piece = { id: string; title: string; by: string; note: string; rig: Partial<Rig>; make: () => Promise<{ notes: N[]; pedal: { t: number; v: number }[] }> | { notes: N[]; pedal: { t: number; v: number }[] } };
const list: Piece[] = [
  { id: 'weather', title: 'Suitcase Weather', by: 'Original', note: 'Neo-soul in F minor, with the stereo vibrato on', rig: { vibrato: 0.55, rate: 4.6, chorus: 0.25, room: 0.26, drive: 0.3, cabinet: 0.7, bass: 0.1, treble: 0.1 }, make: weather },
  { id: 'gymnopedie', title: 'Gymnopédie No. 1', by: 'Erik Satie', note: 'Slow, with every tine left ringing', rig: { vibrato: 0.3, rate: 2.8, chorus: 0.35, room: 0.45, drive: 0.08, cabinet: 0.5, bass: 0.1, treble: 0.05 }, make: () => score('gymnopedie', { bar: 3, bpm: 70, pedal: [0], tune: 0.5, rest: 0.27, swell: u => 0.92 + 0.22 * bump(u, 0.6, 0.18), rubato: 0.05, top: 64 }) },
  { id: 'grommet', title: 'Rubber Grommet', by: 'Original', note: 'Funk in E dorian through a slow phaser', rig: { phaser: 0.75, drive: 0.5, room: 0.12, cabinet: 0.8, bass: 0.15, treble: 0.25 }, make: grommet },
  { id: 'clair', title: 'Clair de lune', by: 'Claude Debussy', note: 'The arpeggios run the full length of the harp', rig: { chorus: 0.4, room: 0.5, drive: 0.06, cabinet: 0.42, vibrato: 0.18, rate: 2.2, treble: 0.12 }, make: () => score('clair', { bar: 4.5, bpm: 60, pedal: [0], tune: 0.46, rest: 0.26, swell: u => 0.85 + 0.35 * bump(u, 0.52, 0.11) + 0.12 * bump(u, 0.3, 0.08), rubato: 0.07, tempo: b => b < 14 ? 1 : b < 26 ? 1.06 : b < 50 ? 1.32 : 1.05 }) },
  { id: 'prelude', title: 'Prelude in C minor', by: 'J. S. Bach', note: 'BWV 847, dry and driven', rig: { drive: 0.42, room: 0.14, cabinet: 0.75, phaser: 0.3, treble: 0.2 }, make: () => score('prelude', { bar: 4, bpm: 104, pedal: [], tune: 0.6, rest: 0.5, swell: u => 0.92 + 0.2 * bump(u, 0.8, 0.12), rubato: 0.015, top: 55 }) },
  { id: 'lastset', title: 'After the Last Set', by: 'Original', note: 'A ballad in D, up to the shortest tine', rig: { chorus: 0.5, echo: 0.4, room: 0.5, vibrato: 0.35, rate: 3.2, drive: 0.12, cabinet: 0.55, treble: 0.1 }, make: lastSet },
];
/** Two hands have to be able to play it. Where a chord is too wide for any way to share it out, a note in its middle is left out, or the left hand breaks it: the bass on time, the rest just after. */
function playable(notes: N[]) {
  const near = 0.06, reach = 16, fits = (k: number[]) => k.some((_, n) => [k.slice(0, n), k.slice(n)].every(h => h.length <= 5 && (!h.length || h[h.length - 1] - h[0] <= reach))), l = [...notes].sort((a, b) => a.t - b.t), gone = new Set<N>();
  for (let i = 0; i < l.length;) {
    const c = l.filter((n, j) => j >= i && n.t - l[i].t <= near).sort((a, b) => a.key - b.key), k = c.map(n => n.key); if (fits(k)) { i++; continue; }
    const drop = c.slice(1, -1).find(n => fits(k.filter(x => x !== n.key))); if (drop) gone.add(drop); else for (const n of c.slice(1, -1)) { n.t += 0.15; n.d -= 0.15; } i += c.length;
  }
  return notes.filter(n => !gone.has(n));
}
const out = [];
for (const { make, ...p } of list) {
  const { notes: all, pedal } = await make(), notes = playable(all), ev = events(notes, pedal, LOW, KEYS), end = Math.max(...ev.map(e => e.t)) + 3;
  out.push({ ...p, length: +end.toFixed(2), ev: ev.map(e => [Math.round(e.t * 1000), e.kind, e.key, Math.round(e.v * 127)]) });
  console.log(p.title.padEnd(20), notes.length, 'notes', end.toFixed(0) + ' s', 'velocity', Math.min(...notes.map(n => n.v)).toFixed(2), Math.max(...notes.map(n => n.v)).toFixed(2));
}
await Bun.write(new URL('../src/music/pieces.json', import.meta.url).pathname, JSON.stringify(out));
