import { expect, test } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { depth, pose, Skeleton, unpack, type Track } from '../src/scene/hands.ts';
import * as THREE from 'three';
import { isBlack, keyX } from '../src/string/parts.ts';

/** A track file as tools/hands/pack.py writes it. */
async function pack(q: number[][][], touches: number[][], pos = 0.025, ang = 0.0002) {
  const F = q[0].length, D = q[0][0].length, parts: Uint8Array[] = [];
  for (const a of q) { const lo = new Uint8Array(F * D), hi = new Uint8Array(F * D); for (let d = 0; d < D; d++) { let p = 0, s = 0; for (let f = 0; f < F; f++) { const v = Math.round(a[f][d] / (d < 3 ? pos : ang)), n = v - p, w = (n - s) & 0xffff; p = v; s = n; lo[d * F + f] = w & 255; hi[d * F + f] = w >> 8; } } parts.push(lo, hi); }
  const h = new TextEncoder().encode(JSON.stringify({ fps: 60, frames: F, dims: D, pos, ang, touches })), z = new Uint8Array(await new Response(new Blob(parts as BlobPart[]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), out = new Uint8Array(4 + h.length + z.length);
  new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 4); out.set(z, 4 + h.length); return out.buffer;
}
test('a packed movement comes back within its rounding, and is smooth between frames', async () => {
  const at = (t: number, d: number, h: number) => (d < 3 ? 80 : 0.6) * Math.sin(t * (2 + d * 0.3) + h), q = [0, 1].map(h => Array.from({ length: 180 }, (_, f) => Array.from({ length: 27 }, (_, d) => at(f / 60, d, h)))), tr = await unpack(await pack(q, [[40, 1, 3, 10000, 10500, 20000, 20800]])), o = new Float32Array(27);
  expect(tr.touches).toEqual([{ i: 40, hand: 1, finger: 3, s: 1, b: 1.05, e: 2, u: 2.08 }]);
  for (const h of [0, 1] as const) for (let t = 0.1; t < 2.8; t += 0.0137) { pose(tr, h, t, o); for (let d = 0; d < 27; d++) expect(Math.abs(o[d] - at(t, d, h))).toBeLessThan(d < 3 ? 0.03 : 0.0004); }
});
test('a key goes down once under its finger and comes back up', () => {
  const n = { i: 0, hand: 0, finger: 1, s: 1, b: 1.04, e: 1.5, u: 1.6 }; expect([0.9, 1, 1.04, 1.3, 1.5, 1.6, 2].map(t => depth(n, t))).toEqual([0, 0, 1, 1, 1, 0, 0]);
  for (let t = 1; t < 1.04; t += 0.002) expect(depth(n, t + 0.002)).toBeGreaterThanOrEqual(depth(n, t)); for (let t = 1.5; t < 1.6; t += 0.002) expect(depth(n, t + 0.002)).toBeLessThanOrEqual(depth(n, t));
});
// The solved movements sit beside the takes, which are not in the repository.
const dir = `${import.meta.dir}/../static/takes`, takes = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.hands')) : [];
for (const f of takes) test(`${f}: every note is played, by a finger that is really on its key`, async () => {
  const tr: Track = await unpack(await Bun.file(`${dir}/${f}`).arrayBuffer()), body = await Bun.file(`${import.meta.dir}/../static/hands/hand.json`).json(), take = await Bun.file(`${dir}/${f.replace('.hands', '.json')}`).json(), sk = new Skeleton(body), o = new Float32Array(64);
  const notes = (take.ev as number[][]).filter(e => e[1] === 1); expect(tr.touches.length).toBeGreaterThanOrEqual(notes.length);
  // Landing times follow the notes: each note has a touch of its own key that lands within a few hundredths of a second.
  const by = new Map<number, number[]>(); for (const n of tr.touches) { const l = by.get(n.i) ?? []; l.push(n.b); by.set(n.i, l); } let far = 0; for (const [ms, , key] of notes) if (!(by.get(key - 21) ?? []).some(b => Math.abs(b - ms / 1000) < 0.06)) far++; expect(far).toBe(0);
  let beside = 0, above = 0; const v = new THREE.Vector3();
  for (const n of tr.touches) {
    const t = (n.b + Math.max(n.b, n.e)) / 2; pose(tr, n.hand as 0 | 1, t, o); sk.set(o); const [bone, x, y, z, r] = body.balls[n.finger - 1], a = body.bones[bone].at; v.set(x - a[0], y - a[1], z - a[2]).applyQuaternion(sk.R[bone]).add(sk.P[bone]);
    const b = isBlack(n.i); if (Math.abs(v.x * (n.hand ? -1 : 1) - keyX(n.i)) > (b ? 7.5 : 14)) beside++; if (Math.abs(v.y - r + 0.9 - ((b ? 61.5 : 50) - (v.z - 265) * 0.037 * depth(n, t))) > 2.5) above++;
  }
  expect(beside / tr.touches.length).toBeLessThan(0.01); expect(above / tr.touches.length).toBeLessThan(0.01);
});
