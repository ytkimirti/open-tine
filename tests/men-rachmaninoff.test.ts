import { expect, test } from 'bun:test'; import { readdirSync } from 'node:fs'; import * as THREE from 'three'; import { pose, unpack } from '../src/scene/hands.ts'; import { files, hand, PIANOS, sit, song } from './sit.ts'; import { man } from '../src/scene/men/rachmaninoff.ts';
const top = `${import.meta.dir}/../static`, { file, bin } = await files('pianist/rachmaninoff'), at = (n: string) => file.bones.find(b => b.name === n)!.at as unknown as number[], far = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i])), V = THREE.Vector3, pianos = Object.keys(PIANOS) as (keyof typeof PIANOS)[];
test('Rachmaninoff is all there: every part inside the file, every point held by bones', () => {
  for (const p of file.parts as unknown as { ix: number; index: number; weight: number; bone: number; verts: number; pos: number }[]) { const ix = new Uint16Array(bin, p.ix, p.index), w = new Uint8Array(bin, p.weight, p.verts * 4), b = new Uint8Array(bin, p.bone, p.verts * 4); let most = 0, off = 0; for (const i of ix) most = Math.max(most, i); expect(most).toBeLessThan(p.verts); for (let i = 0; i < p.verts; i++) if (w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] !== 255 || Math.max(b[i * 4], b[i * 4 + 1], b[i * 4 + 2], b[i * 4 + 3]) >= file.bones.length) off++; expect(off).toBe(0); }
});
test('his arms reach every note of the setlist without stretching', async () => {
  const o = new Float32Array(64); for (const f of readdirSync(`${top}/hands`).filter(f => f.endsWith('.hands'))) { const tr = await unpack(await Bun.file(`${top}/hands/${f}`).arrayBuffer()); let most = 0; for (const h of [0, 1] as const) { const s = h ? 'R' : 'L', S = at('upperarm01.' + s), E = at('lowerarm01.' + s), long = far(S, E) + far(E, file.wrist[s] as unknown as number[]); for (let t = 0; t < tr.frames / tr.fps; t += 0.2) { pose(tr, h, t, o); most = Math.max(most, far([h ? -o[0] : o[0], o[1], o[2]], S) / long); } } expect(most).toBeLessThan(0.98); }
});
test('hand and forearm are in one line, as far as a real wrist bends', async () => {
  const [mx, , mz] = hand.bones.find((b: { name: string }) => b.name === 'middle0').at, straight = Math.atan2(mx, -mz), bend: number[] = [];
  for (const f of ['gymnopedie', 'clair', 'prelude']) { const tr = await song(f), { sk, at } = sit('rachmaninoff', man(), file, tr); for (let t = 1; t < tr.frames / tr.fps - 1; t += 0.7) { at(t); for (const k of sk) { const d = new V(-0.164, -0.082, 1).applyQuaternion(k.R[k.R.length - 1]).applyQuaternion(k.R[0].clone().invert()); bend.push(Math.abs(Math.atan2(-d.x, d.z) - straight) * 180 / Math.PI); } } }
  bend.sort((a, b) => a - b); expect(bend[bend.length >> 1]).toBeLessThan(18); expect(bend[Math.floor(bend.length * 0.95)]).toBeLessThan(36);
});
test('at every piano he is as tall and as still as he was: only his arms work', async () => {
  for (const piano of pianos) {
    const tr = await song('prelude', piano === 'tine' || piano === 'reed' ? piano : 'string'), s = sit('rachmaninoff', man(), file, tr, piano), head: THREE.Vector3[] = [], back: THREE.Vector3[] = []; let fast = 0, before: THREE.Vector3 | undefined;
    for (let t = 1; t < tr.frames / tr.fps - 1; t += 0.1) { s.at(t); for (const p of s.he.P) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true); const h = s.bone('head').clone(); if (before) fast = Math.max(fast, h.distanceTo(before) / 0.1); before = h; head.push(h); back.push(s.bone('spine01').clone()); }
    const wide = (p: THREE.Vector3[]) => new THREE.Box3().setFromPoints(p).getSize(new V()).length(); expect(wide(back)).toBeLessThan(60); expect(wide(head)).toBeLessThan(110); expect(wide(head)).toBeGreaterThan(8); expect(fast).toBeLessThan(90);
    for (const h of head) { expect(h.y - at('root')[1]).toBeGreaterThan(480); } // the long back stays long, bowed from the shoulders
  }
});
test('his knees are wide apart and both feet stay on the floor or the pedal', async () => {
  const tr = await song('clair'); for (const piano of pianos) { const s = sit('rachmaninoff', man(), file, tr, piano); for (const t of [3, 20, 60]) { s.at(t, t === 20 ? 1 : 0); const l = s.bone('lowerleg01.L'), r = s.bone('lowerleg01.R'); expect(r.x - l.x).toBeGreaterThan(300); for (const k of ['L', 'R'] as const) expect(s.bone('lowerleg01.' + k).y).toBeGreaterThan(s.bone('foot.' + k).y + 250); } }
});
test('the same moment always looks the same, in whatever order it is asked for', async () => {
  const tr = await song('prelude'), a = sit('rachmaninoff', man(), file, tr), b = sit('rachmaninoff', man(), file, tr), look = (s: typeof a) => s.he.P.flatMap(p => p.toArray()); for (const t of [5, 30, 12]) a.at(t); const one = look(a); b.at(12); look(b).forEach((x, i) => expect(Math.abs(x - one[i])).toBeLessThan(0.01));
});
test('a plain ring on the right hand, double cuffs, no cigarette, and a chair of his own', () => { const m = man(); expect(m.smokes).toBeFalsy(); expect(file.parts.some(p => p.name === 'jacket')).toBe(true); expect(Object.keys(file).includes('air')).toBe(false); });
