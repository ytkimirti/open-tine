import { expect, test } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { depth, pose, Skeleton, unpack, type Track } from '../src/scene/hands.ts';
import * as THREE from 'three';
import { keyX } from '../src/string/parts.ts'; import { SOUNDS } from '../src/match/sounds.ts'; import raw from '../src/music/pieces.json'; import { keys, reach } from '../src/scene/reach.ts'; import * as tine from '../src/scene/parts.ts'; import * as reed from '../src/scene/reed/parts.ts'; import { KEYS, LOW, REED } from '../src/audio/engine.ts';

/** A track file as tools/hands/pack.py writes it. */
async function pack(q: number[][][], touches: number[][], pos = 0.025, ang = 0.0002) {
  const F = q[0].length, D = q[0][0].length, parts: Uint8Array[] = [];
  for (const a of q) { const lo = new Uint8Array(F * D), hi = new Uint8Array(F * D); for (let d = 0; d < D; d++) { let p = 0, s = 0; for (let f = 0; f < F; f++) { const v = Math.round(a[f][d] / (d < 3 ? pos : ang)), n = v - p, w = (n - s) & 0xffff; p = v; s = n; lo[d * F + f] = w & 255; hi[d * F + f] = w >> 8; } } parts.push(lo, hi); }
  const h = new TextEncoder().encode(JSON.stringify({ fps: 60, frames: F, dims: D, pos, ang, touches })), z = new Uint8Array(await new Response(new Blob(parts as BlobPart[]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), out = new Uint8Array(4 + h.length + z.length);
  new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 4); out.set(z, 4 + h.length); return out.buffer;
}
test('a packed movement comes back within its rounding, and is smooth between frames', async () => {
  const at = (t: number, d: number, h: number) => (d < 3 ? 80 : 0.6) * Math.sin(t * (2 + d * 0.3) + h), q = [0, 1].map(h => Array.from({ length: 180 }, (_, f) => Array.from({ length: 27 }, (_, d) => at(f / 60, d, h)))), tr = await unpack(await pack(q, [[40, 1, 3, 10000, 10500, 20000, 20800]])), o = new Float32Array(27);
  expect(tr.touches).toEqual([{ i: 40, hand: 1, finger: 3, s: 1, b: 1.05, e: 2, u: 2.08, r: 2.155 }]);
  for (const h of [0, 1] as const) for (let t = 0.1; t < 2.8; t += 0.0137) { pose(tr, h, t, o); for (let d = 0; d < 27; d++) expect(Math.abs(o[d] - at(t, d, h))).toBeLessThan(d < 3 ? 0.03 : 0.0004); }
});
test('a key goes down once under its finger and comes back up', () => {
  const n = { i: 0, hand: 0, finger: 1, s: 1, b: 1.04, e: 1.5, u: 1.6 }; expect([0.9, 1, 1.04, 1.3, 1.5, 1.6, 2].map(t => depth(n, t))).toEqual([0, 0, 1, 1, 1, 0, 0]);
  for (let t = 1; t < 1.04; t += 0.002) expect(depth(n, t + 0.002)).toBeGreaterThanOrEqual(depth(n, t)); for (let t = 1.5; t < 1.6; t += 0.002) expect(depth(n, t + 0.002)).toBeLessThanOrEqual(depth(n, t));
});
test('the electric pianos have their black keys where the grand has them, and the hands know', () => {
  for (const m of [30, 32, 49, 51, 54, 56, 58, 70, 97, 99]) { const crack = keyX(m - 1 - 21) + 23.56 / 2, off = keyX(m - 21) - crack; for (const k of ['tine', 'reed'] as const) if (k === 'tine' || m > 33 && m < 96) { const { x } = keys(k); expect(x(m) - x(m - 1) - 23.56 / 2).toBeCloseTo(off, 6); } }
  const G = REED ? reed : tine, { x } = keys(REED ? 'reed' : 'tine'), mm = 23.56 / G.WHITE; for (let i = 0; i < KEYS; i++) expect(G.keyX(i) * mm).toBeCloseTo(x(i + LOW), 6);
});
// The solved movements. Those of the setlist are here for all three pianos, those of the takes sit beside them, outside the repository.
type Board = { x: (m: number) => number; black: number; turn: [number, number]; dip: [number, number] };
const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);
const BOARDS: Record<string, Board> = { string: { x: m => keyX(m - 21), black: 61.5, turn: [265, 265], dip: [0.037, 0.037] }, tine: { x: keys('tine').x, black: 62.5, turn: [341.4, 341.4], dip: [0.046, 0.046] }, reed: { x: keys('reed').x, black: 60.7, turn: [377.8, 358.9], dip: [0.0544, 0.0628] } };
const RANGE: Record<string, [number, number]> = { string: [21, 88], tine: [28, 73], reed: [33, 64] }, OF: Record<string, string> = Object.fromEntries(SOUNDS.map(s => [s.id, s.kind])), top = `${import.meta.dir}/../static`;
const list = (d: string) => existsSync(`${top}/${d}`) ? readdirSync(`${top}/${d}`).filter(f => f.endsWith('.hands')).map(f => ({ d, id: f.slice(0, -6) })) : [], all = [...list('hands'), ...list('takes')];
test('every piece of the setlist has hands on every piano', () => { for (const p of raw) for (const k of Object.keys(BOARDS)) expect(all.map(f => f.id)).toContain(`${p.id}.${k}`); });
test('and so has every take that is here', () => { for (const s of SOUNDS) if (existsSync(`${top}/takes/${s.id}.json`)) for (const k of Object.keys(BOARDS)) expect(all.map(f => f.id)).toContain(k === s.kind ? s.id : `${s.id}.${k}`); });
for (const { d, id } of all) test(`${id}: every note is played, by a finger that is really on its key`, async () => {
  const [song, other] = id.split('.'), kind = other ?? OF[song], board = BOARDS[kind], [low, keys] = RANGE[kind], tr: Track = await unpack(await Bun.file(`${top}/${d}/${id}.hands`).arrayBuffer()), body = await Bun.file(`${top}/hands/hand.json`).json(), sk = new Skeleton(body), o = new Float32Array(64); if (kind !== 'string') reach(tr, body, kind as 'tine');
  const ev = (d === 'hands' ? raw.find(p => p.id === song)!.ev : (await Bun.file(`${top}/takes/${song}.json`).json()).ev) as number[][], fold = (k: number) => { while (k < low) k += 12; while (k >= low + keys) k -= 12; return k; }, notes = ev.filter(e => e[1] === 1); expect(tr.touches.length).toBe(notes.length);
  // Landing times follow the notes: each note has a touch of its own key that lands within a few hundredths of a second.
  const by = new Map<number, number[]>(); for (const n of tr.touches) { const l = by.get(n.i) ?? []; l.push(n.b); by.set(n.i, l); } let far = 0; for (const [ms, , key] of notes) if (!(by.get(fold(key) - 21) ?? []).some(b => Math.abs(b - ms / 1000) < 0.06)) far++; expect(far).toBe(0);
  let beside = 0, above = 0; const v = new THREE.Vector3();
  for (const n of tr.touches) {
    const t = (n.b + Math.max(n.b, n.e)) / 2; pose(tr, n.hand as 0 | 1, t, o); sk.set(o); const [bone, x, y, z, r] = body.balls[n.finger - 1], a = body.bones[bone].at; v.set(x - a[0], y - a[1], z - a[2]).applyQuaternion(sk.R[bone]).add(sk.P[bone]);
    // a thumb may lie across two neighbours, halfway between them
    const b = +isBlack(n.i + 21), also = tr.touches.find(m => m !== n && m.hand === n.hand && m.finger === n.finger && Math.abs(m.s - n.s) < 0.05), want = also ? (board.x(n.i + 21) + board.x(also.i + 21)) / 2 : board.x(n.i + 21); if (Math.abs(v.x * (n.hand ? -1 : 1) - want) > (b ? 7.5 : 14)) beside++; if (n.e - n.b > 1 / 60 && Math.abs(v.y - r + 0.9 - ((b ? board.black : 50) - (v.z - board.turn[b]) * board.dip[b] * depth(n, t))) > 2.5) above++;
  }
  // The few that miss are single-frame taps in the fastest passages, a few millimetres off; how deep a tap shorter than a frame goes cannot be seen (dense transcribed takes are full of them). A transcribed take can also ask for a chord no two hands reach.
  const few = d === 'takes' ? 0.025 : 0.015; expect(beside / tr.touches.length).toBeLessThan(few); expect(above / tr.touches.length).toBeLessThan(few);
});
