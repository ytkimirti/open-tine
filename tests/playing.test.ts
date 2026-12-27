// Who plays what, in colour: the note, its key and the finger agree.
import { describe, expect, test } from 'bun:test'; import * as THREE from 'three'; import { readdirSync } from 'node:fs'; import { LOW, type Ev } from '../src/audio/engine.ts'; import { Fall, notesOf, type Note } from '../src/scene/fall.ts'; import { depth, unpack } from '../src/scene/hands.ts'; import { fingers, hueOf, point, whose } from '../src/scene/playing.ts'; import * as tine from '../src/scene/parts.ts';
const top = `${import.meta.dir}/../static/hands/`, tracks = await Promise.all(readdirSync(top).filter(f => f.endsWith('.hands')).map(async f => [f, await unpack(await Bun.file(top + f).arrayBuffer())] as const)), body = await Bun.file(top + 'hand.json').json() as { bones: { name: string }[] }, raw = (await import('../src/music/pieces.json')).default;
const on = (t: number, key: number) => ({ t, kind: 1 as const, key, v: 0.5 }), off = (t: number, key: number) => ({ t, kind: 0 as const, key, v: 0 }), black = (i: number) => tine.isBlack(i + 21 - LOW);
/** The keys of each piano, onto which a song is folded by octaves. */ const RANGE: Record<string, [number, number]> = { tine: [28, 73], reed: [33, 64], string: [21, 88] };
describe('who plays what', () => {
  for (const [f, tr] of tracks) test(`${f}: every note has the hand that strikes its key at that time`, () => {
    const p = raw.find(p => p.id === f.split('.')[0]); expect(p).toBeDefined(); const [lo, n] = RANGE[f.split('.')[1]], fold = (k: number) => { while (k < lo) k += 12; while (k >= lo + n) k -= 12; return k; }, notes = notesOf(p!.ev.map(([t, kind, key, v]) => ({ t: t / 1000, kind, key: kind > 1 ? key : fold(key), v: v / 127 }) as Ev)); expect(notes.length).toBe(tr.touches.length); const hand = whose(notes, tr.touches, LOW);
    notes.forEach((n, k) => { const same = tr.touches.filter(t => t.i + 21 - LOW === n.i && t.hand === hand[k]); expect(Math.min(...same.map(t => Math.abs(t.b - n.a)))).toBeLessThan(0.15); }); expect(new Set(hand).size).toBe(2);
  });
  test('without hands it is split at middle C', () => { const n = [48, 59, 60, 72].map(k => ({ i: k - LOW, a: 0, b: 1, v: 1 }) as Note); expect([...whose(n, null, LOW)]).toEqual([0, 0, 1, 1]); });
  test('the fingers that are down are tinted at the tip, like their note, and the hand is not', () => {
    const u = fingers(), [, tr] = tracks[0]; let seen = 0; for (const n of tr.touches.slice(0, 200)) { const t = (n.b + n.e) / 2; if (n.e <= n.b) continue; point(u, body.bones, tr.touches, t, depth, black); const name = ['thumb', 'index', 'middle', 'ring', 'little'][n.finger - 1], at = (b: string) => u.uPlay.value[n.hand * 21 + body.bones.findIndex(x => x.name === b)], c = hueOf(n.hand, black(n.i)), tip = at(name + '2');
      expect(tip.w).toBe(1); expect(tr.touches.some(m => m.hand === n.hand && m.finger === n.finger && hueOf(m.hand, black(m.i)).b === tip.z)).toBe(true); if (Math.abs(tip.x - c.r) < 1e-6) seen++; expect(at('hand').w).toBe(0); for (const b of body.bones) if (b.name.startsWith('palm')) expect(at(b.name).w).toBe(0); } expect(seen).toBeGreaterThan(150);
  });
  test('only the keys of the song are coloured, and only while they are down', () => {
    const keys = Array.from({ length: 30 }, (_, i) => new THREE.Mesh(tine.keyTop(i))), fall = new Fall(keys, tine.isBlack), p = { playing: true, events: [on(1, LOW + 4), off(2, LOW + 4), on(1, LOW + 9), off(2, LOW + 9)], position: 1.5 }, press = new Float32Array(30); fall.of = p as never; press[4] = press[9] = press[12] = 1;
    const a = fall.keys(press)!; expect([4, 9, 12].map(i => a.level[i])).toEqual([1, 1, 0]); expect(a.hue[4]).toBe(hueOf(0, tine.isBlack(4))); press[4] = 0; expect(fall.keys(press)!.level[4]).toBe(0); p.position = 5; expect(Math.max(...fall.keys(press)!.level)).toBe(0); p.events = []; expect(fall.keys(press)).toBeUndefined();
  });
  test('light for white keys and deep for black ones, on either hand', () => { const y = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; for (const h of [0, 1]) expect((y(hueOf(h, false)) + 0.05) / (y(hueOf(h, true)) + 0.05)).toBeGreaterThan(2); });
});
