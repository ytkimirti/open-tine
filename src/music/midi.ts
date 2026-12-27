import type { Ev } from '../audio/engine.ts';
export type Note = { t: number; d: number; key: number; v: number; tick: number; track: number };
/** Standard MIDI file to notes and pedal, in seconds. */
export function parse(buf: ArrayBuffer) {
  const d = new DataView(buf), str = (o: number) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
  if (d.byteLength < 14 || str(0) !== 'MThd') throw new Error('This is not a standard MIDI file.');
  const tracks = d.getUint16(10), div = d.getUint16(12); if (div & 0x8000) throw new Error('SMPTE-timed MIDI files are not supported.');
  let o = 8 + d.getUint32(4); const raw: { tick: number; tr: number; a: number; b: number; c: number }[] = [], tempo: [number, number][] = [[0, 500000]]; let title = '';
  for (let tr = 0; tr < tracks && o + 8 <= d.byteLength; tr++) {
    const end = Math.min(d.byteLength, o + 8 + d.getUint32(o + 4)); o += 8; let tick = 0, st = 0;
    const vl = () => { let v = 0, b; do { b = d.getUint8(o++); v = v << 7 | b & 127; } while (b & 128); return v; };
    while (o < end) {
      tick += vl(); let b = d.getUint8(o); if (b & 128) { st = b; o++; }
      if (st === 0xff) {
        const ty = d.getUint8(o++), n = vl();
        if (ty === 0x51) tempo.push([tick, d.getUint8(o) << 16 | d.getUint8(o + 1) << 8 | d.getUint8(o + 2)]);
        if (ty === 3 && !title) for (let i = 0; i < n; i++) title += String.fromCharCode(d.getUint8(o + i));
        o += n;
      } else if (st >= 0xf0) { const n = vl(); o += n; }
      else { const k = st >> 4, a = d.getUint8(o++), c = k === 12 || k === 13 ? 0 : d.getUint8(o++); if ((st & 15) !== 9) raw.push({ tick, tr, a: k, b: a, c }); }
    }
    o = end;
  }
  tempo.sort((a, b) => a[0] - b[0]); raw.sort((a, b) => a.tick - b.tick || a.a - b.a);
  const sec = (tick: number) => { let s = 0; for (let i = 0; i < tempo.length; i++) { const [t, us] = tempo[i], n = tempo[i + 1]?.[0] ?? Infinity; if (tick <= t) break; s += (Math.min(tick, n) - t) / div * us / 1e6; } return s; };
  const notes: Note[] = [], open = new Map<string, Note>(), pedal: { t: number; v: number }[] = [];
  for (const r of raw) {
    const id = `${r.tr}:${r.b}`;
    if (r.a === 9 && r.c) { const n = { t: sec(r.tick), d: 0.1, key: r.b, v: r.c / 127, tick: r.tick, track: r.tr }; const was = open.get(id); if (was) was.d = Math.max(0.03, n.t - was.t); open.set(id, n); notes.push(n); }
    else if (r.a === 8 || r.a === 9) { const n = open.get(id); if (n) { n.d = Math.max(0.03, sec(r.tick) - n.t); open.delete(id); } }
    else if (r.a === 11 && r.b === 64) pedal.push({ t: sec(r.tick), v: r.c / 127 });
  }
  if (!notes.length) throw new Error('No notes found in this file.');
  return { notes, pedal, div, title };
}
/** Notes and pedal to sorted engine events. Notes past either end of the keyboard move in by an octave. */
export function events(notes: { t: number; d: number; key: number; v: number }[], pedal: { t: number; v: number }[] = [], LOW = 21, KEYS = 88) {
  const ev: Ev[] = pedal.map(p => ({ t: p.t, kind: 2 as const, key: 0, v: p.v }));
  const sorted = [...notes].sort((a, b) => a.t - b.t), next = new Map<number, number>();
  for (let i = sorted.length - 1; i >= 0; i--) {
    const n = sorted[i]; let k = n.key; while (k < LOW) k += 12; while (k >= LOW + KEYS) k -= 12;
    const end = Math.min(n.t + n.d, (next.get(k) ?? Infinity) - 0.03); if (end <= n.t) continue; next.set(k, n.t);
    ev.push({ t: n.t, kind: 1, key: k, v: n.v }, { t: end, kind: 0, key: k, v: 0 });
  }
  const order = { 0: 0, 2: 1, 3: 1, 4: 1, 1: 2, 5: 0 };
  return ev.sort((a, b) => a.t - b.t || order[a.kind] - order[b.kind]);
}
