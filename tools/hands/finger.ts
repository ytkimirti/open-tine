// Which hand and which finger plays each note. A beam search over whole passages: at every chord it tries every way of sharing the
// notes between the hands and every fingering of each share, and keeps the cheapest histories. The costs are what a hand feels:
// stretch, crossing, jumping, one finger on two keys in a row, weak fingers, thumbs on black keys, letting go of a note too soon.
export type Note = { on: number; off: number; key: number; v: number };
export type Pick = { hand: 0 | 1; finger: number; off: number } | null;
const W = 23.56, NUDGE: Record<number, number> = { 1: -2.5, 3: 2.5, 6: -3, 8: 0, 10: 3 };
export const black = (m: number) => m % 12 in NUDGE;
const X: number[] = []; { let w = 0; for (let m = 0; m < 128; m++) { X[m] = (w - 26 - 12) * W + (black(m) ? NUDGE[m % 12] : W / 2); if (!black(m)) w++; } const d = X[21] - (-26 * W + W / 2); for (let m = 0; m < 128; m++) X[m] -= d; }
export const keyX = (m: number) => X[m];

/** Weights, found by tools/hands/tune.ts on filmed performances. */
export const P = {
  stretch: 3, squeeze: 2, over: 40, pair: 1.5, tau: 0.5, old: 0.35, cross: 2.2, crossBlack: 2, tangle: 9, same: 7, sameTau: 0.25, move: 1.2, fast: 2.5, thumbBlack: 1.2, pinkyBlack: 0.6, weak4: 0.4, weak5: 0.3, weak3: 0.0,
  quick45: 1, drop: 0.8, dropDry: 5, home: 0.6, reach: 1.5, share: 0.8, clash: 3, top: 1.0, bass: 1.0, lone: 0.2, double: 3, split: 1, near: 0.6, gapHand: 1.5, idle: 0.3, t1: 0, t2: 0, t3: 0, t4: 0, t5: 0, size: 1, slide: 2, trust: 2, rules: 1, wide: 12,
};
export type Weights = typeof P;
const OFF = [0, -50, -24, 0, 23, 46];
//               distance between two fingertips in mm: least, easy from, easy to, most. B flat and B, or F and F sharp, are only 8.8 apart
const SPAN: Record<string, [number, number, number, number]> = { 12: [4, 18, 90, 145], 13: [14, 35, 125, 190], 14: [24, 55, 150, 202], 15: [40, 75, 172, 224], 23: [6, 18, 36, 78], 24: [20, 38, 62, 112], 25: [34, 55, 95, 150], 34: [6, 18, 33, 60], 35: [20, 38, 62, 105], 45: [6, 18, 36, 74] };
const S: [number, number, number, number][][] = Array.from({ length: 6 }, (_, a) => Array.from({ length: 6 }, (_, b) => SPAN[`${Math.min(a, b)}${Math.max(a, b)}`] ?? [0, 0, 0, 0]));

type Hand = { key: Int16Array; on: Float64Array; off: Float64Array; note: Int32Array; c: number; t: number; id: string };
const rest = (c: number): Hand => { const h = { key: new Int16Array(6).fill(-1), on: new Float64Array(6).fill(-99), off: new Float64Array(6).fill(-99), note: new Int32Array(6).fill(-1), c, t: -9, id: '' }; h.id = name(h); return h; };
const name = (h: Hand) => h.key.join() + '|' + Array.from(h.off, x => Math.round(x * 50)).join() + '|' + Math.round(h.c / 4);
type Step = { hand: Hand; cost: number; use: [note: number, finger: number][]; cut: [note: number, t: number][] };
type State = { l: Hand; r: Hand; cost: number; from: State | null; steps: [Step | null, Step | null]; lost: number[] };

/** Every order of fingers for n notes going outwards from the thumb. A finger may take two neighbouring keys. */
const ORDERS: number[][][] = Array.from({ length: 7 }, (_, n) => { const o: number[][] = [], go = (a: number[], f: number, dbl: number) => { if (a.length === n) { o.push(a); return; } for (let g = f; g <= 5; g++) go([...a, g], g + 1, dbl); if (a.length && dbl < 1) go([...a, a[a.length - 1]], a[a.length - 1] + 1, dbl + 1); }; if (n) go([], 1, 0); return o; });

export function assign(notes: Note[], pedal: (t: number) => boolean, w: Weights = P, BEAM = 160, prior?: number[][], ban?: Map<number, Set<number>>): { picks: Pick[]; cost: number; lost: number } {
  const idx = notes.map((_, i) => i).sort((a, b) => notes[a].on - notes[b].on || notes[a].key - notes[b].key), groups: number[][] = [];
  for (const i of idx) { const g = groups[groups.length - 1]; if (g && notes[i].on - notes[g[g.length - 1]].on < 0.028 && notes[i].on - notes[g[0]].on < 0.06 && !g.some(k => notes[k].key === notes[i].key)) g.push(i); else groups.push([i]); } for (const g of groups) g.sort((a, b) => notes[a].key - notes[b].key);
  let beam: State[] = [{ l: rest(190), r: rest(190), cost: 0, from: null, steps: [null, null], lost: [] }];

  /** Ways for one hand to play these notes now. Left hands are mirrored, so the thumb is always on the low side. */
  const ways = (h: Hand, g: number[], side: 0 | 1, t: number): Step[] => {
    const m = side ? 1 : -1, ns = side ? g : [...g].reverse(), n = ns.length, out: Step[] = [], x = ns.map(i => m * X[notes[i].key]), bl = ns.map(i => black(notes[i].key)), ped = pedal(t + 0.05), dt = Math.max(0.03, t - h.t);
    if (n > 6) return out; const loud = n ? Math.max(...ns.map(i => notes[i].v)) : 0;
    for (const o of ORDERS[n]) {
      let cost = 0, bad = false; const use: [number, number][] = [], cut: [number, number][] = [], fx = new Float64Array(6).fill(NaN);
      for (let k = 0; k < n; k++) { const f = o[k]; use.push([ns[k], f]); if (ban?.get(ns[k])?.has(side * 5 + f - 1)) cost += 30; if (prior) cost += w.trust * Math.min(7, -Math.log(prior[ns[k]][side * 5 + f - 1] + 1e-4));
        if (k && o[k - 1] === f) { const d = Math.abs(x[k] - x[k - 1]); if (bl[k] !== bl[k - 1] || d > (bl[k] ? 29 : 24.5) || (bl[k] && f !== 1)) { bad = true; break; } cost += f === 1 ? (bl[k] ? 8 : 3) : 16; fx[f] = (x[k] + x[k - 1]) / 2; } else fx[f] = x[k];
        if (f === 1 && bl[k]) cost += w.thumbBlack * (n > 2 ? 0.5 : 1); if (f === 5 && bl[k]) cost += w.pinkyBlack * (n > 2 ? 0.5 : 1); if (n < 3) cost += f === 4 ? w.weak4 : f === 5 ? w.weak5 : f === 3 ? w.weak3 : 0; if (n === 1) cost += [0, w.t1, w.t2, w.t3, w.t4, w.t5][f]; }
      if (bad) continue;
      const taken = new Set(o), held: number[] = [];
      for (let f = 1; f <= 5; f++) if (h.off[f] > t + 0.02) { // still down
        const left = h.off[f] - t, lose = (left > 0.05 ? (ped ? w.drop : w.dropDry) * Math.min(1, left / 0.6 + 0.15) : 0.05); if (taken.has(f)) { cost += lose; cut.push([h.note[f], Math.max(h.on[f] + 0.04, t - 0.09)]); continue; }
        let ok = true; const y = m * X[h.key[f]]; for (const q of taken) { const d = (fx[q] - y) * Math.sign(q - f), s = S[f][q]; if (d < s[0] - (q === 1 || f === 1 ? 30 : 0) || d > s[3] * w.size) ok = false; }
        if (ok) held.push(f); else { cost += lose; cut.push([h.note[f], Math.max(h.on[f] + 0.04, t - 0.09)]); }
      }
      // Stretch of everything that is down together.
      let open = 0; const all = [...taken]; for (let a = 0; a < all.length && !bad; a++) { for (let b = a + 1; b < all.length; b++) { const p = all[a], q = all[b], d = (fx[q] - fx[p]) * Math.sign(q - p), s = S[p][q]; if (d > s[3] * w.size || d < s[0]) { bad = true; break; } const u = Math.max(0, d - s[2] * w.size) / (s[3] * w.size - s[2] * w.size), v = Math.max(0, s[1] - d) / (s[1] - s[0]); cost += (w.stretch * u * u + w.squeeze * v * v) * (Math.abs(p - q) === 1 || n === 2 ? 1 : 0.5); open = Math.max(open, u); }
        for (const f of held) { const y = m * X[h.key[f]], p = all[a], d = (fx[p] - y) * Math.sign(p - f), s = S[f][p]; if (d < 0) cost += w.cross; else { const u = Math.max(0, d - s[2] * w.size) / (s[3] * w.size - s[2] * w.size), v = Math.max(0, s[1] - d) / (s[1] - s[0]); cost += (w.stretch * u * u + w.squeeze * v * v) * 0.6; open = Math.max(open, u); } } }
      if (bad) continue; cost += w.wide * Math.max(0, open - 0.35); // a hand opened this far is a last resort: the other hand, or the pedal, does it better
      // Coming from where each finger was last.
      let near = 0; for (let f = 1; f <= 5; f++) if (h.key[f] >= 0) near = Math.max(near, h.on[f]);
      for (let f = 1; f <= 5; f++) if (h.key[f] >= 0) { const ago = t - h.on[f]; if (ago > 2.5) continue; const last = h.on[f] > near - 0.05 ? 1 : w.old, fade = Math.exp(-Math.max(0, ago - 0.1) / w.tau) * last / Math.sqrt(n), y = m * X[h.key[f]], yb = black(h.key[f]);
        for (const q of taken) { const d = fx[q] - y; if (q === f) { if (Math.abs(d) > 5 && ago < (yb && Math.abs(d) < 16.5 ? 0.05 : 0.1)) cost += 20; if (Math.abs(d) > 5) cost += (yb && Math.abs(d) < 16.5 && ago < 0.16 ? w.slide : w.same) * Math.exp(-Math.max(0, t - Math.min(t, Math.max(h.off[f], h.on[f] + 0.05))) / w.sameTau) * (0.5 + 0.5 * Math.min(1, Math.abs(d) / 60)) * last / Math.sqrt(n); else if (ago < 0.18) cost += w.quick45 * 0.7; continue; }
          const s = Math.sign(q - f), e = d * s; if (Math.abs(d) < 3) { cost += ago < 0.3 ? 1.2 * fade : 0; continue; }
          if (e < 0) { if (q === 1 || f === 1) { const far = -e, other = q === 1 ? f : q; cost += fade * (w.cross * (other === 5 ? 3 : other === 2 ? 1.15 : 1) + (far > 50 ? (far - 50) / 20 : 0) + ((q === 1 ? black(notes[ns[o.indexOf(1)]].key) : yb) ? w.crossBlack : 0)); } else cost += fade * w.tangle * (0.6 + Math.min(1, -e / 40)); }
          else { const r = S[f][q], u = Math.max(0, e - r[2]) / 30, v = Math.max(0, r[1] - e) / 14; cost += fade * w.pair * (Math.min(4, u * u) + 0.6 * v * v); if (ago < 0.16 && q + f >= 7 && Math.abs(q - f) === 1) cost += w.quick45 * (q + f === 9 ? 1.3 : 1) * last; } } }
      // The hand as a whole.
      let c = 0, k = 0; for (const f of taken) { c += fx[f] - OFF[f]; k++; } for (const f of held) { c += 0.7 * (m * X[h.key[f]] - OFF[f]); k += 0.7; } c /= k; const far = Math.abs(c - h.c); cost += w.move * Math.min(6, far / 80) * (dt < 1.5 ? 1 : 0.6) + w.fast * Math.max(0, far / dt / 1000 - 0.5);
      cost += w.home * Math.max(0, -(c - 20) / 100) ** 2; if (n === 5 && loud < 0.1) cost += 0.2;
      const N: Hand = { key: h.key.slice(), on: h.on.slice(), off: h.off.slice(), note: h.note.slice(), c, t, id: '' }; for (const [q] of cut) for (let f = 1; f <= 5; f++) if (N.note[f] === q) N.off[f] = t; for (const [i, f] of use) { N.key[f] = notes[i].key; N.on[f] = notes[i].on; N.off[f] = notes[i].off; N.note[f] = i; } N.id = name(N); out.push({ hand: N, cost, use, cut });
    }
    out.sort((a, b) => a.cost - b.cost); return out.slice(0, 9);
  };

  for (let n = 0; n < groups.length; n++) {
    const g = groups[n];
    const t = Math.min(...g.map(i => notes[i].on)), memo = new Map<string, Step[]>(), get = (h: Hand, k: number, l: number, side: 0 | 1) => { const id = `${side}${k},${l}|${h.id}`; let v = memo.get(id); if (!v) memo.set(id, v = ways(h, g.slice(k, l), side, t)); return v; }, next = new Map<string, State>();
    const put = (s: State, a: Step | null, b: Step | null, extra: number, lost: number[]) => { const l = a?.hand ?? s.l, r = b?.hand ?? s.r, cost = s.cost + (a?.cost ?? 0) + (b?.cost ?? 0) + extra, id = l.id + '#' + r.id, was = next.get(id); if (!was || cost < was.cost) next.set(id, { l, r, cost, from: s, steps: [a, b], lost }); };
    for (let miss = 0; miss <= 3 && !next.size; miss++) { // only if nothing works does a note go unplayed
      if (miss === 1 && g.length > 1) { // too much at once: it was rolled, so take the first few and then the rest
        const o = [...g].sort((a, b) => notes[a].on - notes[b].on); let k = 1, most = -1; for (let i = 1; i < o.length; i++) { const d = notes[o[i]].on - notes[o[i - 1]].on + 1e-4 * Math.min(i, o.length - i); if (d > most) { most = d; k = i; } } if (o.length > 2) { const key = (a: number, b: number) => notes[a].key - notes[b].key; groups.splice(n, 1, o.slice(0, k).sort(key), o.slice(k).sort(key)); n--; break; } }
      const skips: number[][] = miss === 0 ? [[]] : miss === 1 ? g.map((_, i) => [i]) : miss === 2 ? g.flatMap((_, i) => g.slice(i + 1).map((_, j) => [i, i + 1 + j])) : g.map((_, i) => g.map((_, j) => j).filter(j => j !== i));
      for (const s of beam) for (const sk of skips) { const all = sk.length ? g.filter((_, i) => !sk.includes(i)) : g, find = (h: Hand, k: number, l: number, side: 0 | 1) => sk.length ? ways(h, all.slice(k, l), side, t) : get(h, k, l, side), N = all.length, lost = sk.map(i => g[i]);
        for (let k = 0; k <= N; k++) { // the lowest k notes go to the left hand
          const A = k ? find(s.l, 0, k, 0) : [null], B = k < N ? find(s.r, k, N, 1) : [null]; if (!A.length || !B.length) continue;
          const lo = X[notes[all[0]].key], hi = X[notes[all[N - 1]].key]; let base = lost.reduce((q, i) => q + 25 + 30 * notes[i].v, 0) + (k && k < N ? w.split * 0.2 : 0);
          if (k === N && N) base += w.top * Math.max(0, hi / 120 + 0.6); if (k === 0 && N) base += w.bass * Math.max(0, 0.6 - lo / 120); if (Math.abs(2 * k - N) > 3) base += w.share;
          for (const a of A) for (const b of B) { let e = base; const l = a?.hand ?? s.l, r = b?.hand ?? s.r, gap = r.c + l.c; /* l.c is mirrored */ const la = t - l.t, ra = t - r.t; if (gap < 120) e += w.clash * ((120 - gap) / 80) ** 2 * (Math.min(la, ra) < 1 && Math.max(la, ra) < 2 ? 1 : 0.3);
            // a thumb that has to pass the other hand's thumb
            let L = -1e9, R = 1e9; for (let f = 1; f <= 5; f++) { if (l.off[f] > t || l.on[f] > t - 0.05) L = Math.max(L, X[l.key[f]]); if (r.off[f] > t || r.on[f] > t - 0.05) R = Math.min(R, X[r.key[f]]); } if (L >= R - 5) e += w.gapHand * (2 + (L - R) / 30);
            put(s, a, b, e, lost); }
        } }
    }
    if (!next.size) continue; // rolled, or nothing to be done
    let list = [...next.values()].sort((a, b) => a.cost - b.cost); const top = list[0].cost; list = list.slice(0, BEAM).filter(s => s.cost < top + 14); beam = list;
  }
  const picks: Pick[] = notes.map(() => null), cuts: [number, number][] = []; let s: State | null = beam[0], lost = 0; const cost = s.cost; for (; s; s = s.from) { lost += s.lost.length; s.steps.forEach((p, h) => { if (p) { for (const [i, f] of p.use) picks[i] = { hand: h as 0 | 1, finger: f, off: notes[i].off }; cuts.push(...p.cut); } }); }
  for (const [i, t] of cuts) if (picks[i]) picks[i]!.off = Math.min(picks[i]!.off, t); return { picks, cost, lost };
}
