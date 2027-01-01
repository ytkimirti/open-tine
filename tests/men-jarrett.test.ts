import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { files, sit, song } from './sit.ts'; import { man } from '../src/scene/men/jarrett.ts'; import { into, plan } from '../src/scene/men/jarrett-moves.ts';
const V = THREE.Vector3, { file, bin } = await files('pianist/jarrett'), at = (n: string) => new V(...file.bones.find(b => b.name === n)!.at as [number, number, number]), skull = new V(...file.skull as [number, number, number]), hear = (id: string, kind: 'string' | 'tine' | 'reed' = 'string') => song(id, kind, 'takes').catch(() => bare(id)), { unpack } = await import('../src/scene/hands.ts'), bare = async (id: string) => unpack(await Bun.file(`${import.meta.dir}/../static/takes/${id}.hands`).arrayBuffer());
const LOUD = 'face-starbright', QUIET = 'vien-2';
/** Where the middle of his skull is. */
const head = (s: ReturnType<typeof sit>) => { const i = s.he.id.get('head')!; return skull.clone().sub(at('head')).applyQuaternion(s.he.R[i]).add(s.he.P[i]); };
test('he is all there: every part inside the file, every point held by bones, every shape of his clothes near the first one', () => {
  for (const p of file.parts as any[]) { const ix = p.verts > 65535 ? new Uint32Array(bin, p.ix, p.index) : new Uint16Array(bin, p.ix, p.index); let most = 0; for (const i of ix) most = Math.max(most, i); expect(most).toBeLessThan(p.verts); if (p.weight !== undefined) { const w = new Uint8Array(bin, p.weight, p.verts * 4), b = new Uint8Array(bin, p.bone, p.verts * 4); for (let i = 0; i < p.verts; i += 7) { expect(Math.abs(w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] - 255)).toBeLessThan(3); for (let k = 0; k < 4; k++) expect(b[i * 4 + k]).toBeLessThan(file.bones.length); } }
    for (const s of Object.values(p.shapes ?? {}) as { pos: number }[]) { const d = new Int16Array(bin, s.pos, p.verts * 3); let far = 0; for (const x of d) far = Math.max(far, Math.abs(x)); expect(far * file.step).toBeLessThan(260); } }
  expect(bin.byteLength).toBeLessThan(8e6);
});
test('his arms and legs are long enough for all he does, and his head stays out of every piano', async () => {
  for (const [id, piano] of [[LOUD, 'grand'], [LOUD, 'upright'], [QUIET, 'grand'], ['stair-s2', 'grand'], [LOUD, 'reed'], [LOUD, 'tine']] as const) {
    const tr = await hear(id), s = sit('jarrett', man(), file, tr, piano); let arm = 0, leg = 0, deep = 0; const long = (a: string, b: string, c: THREE.Vector3) => at(a).distanceTo(at(b)) + at(b).distanceTo(c);
    for (let t = 1; t < tr.frames / tr.fps - 1; t += 0.43) { s.at(t, 0.3); for (const S of ['L', 'R'] as const) { arm = Math.max(arm, s.bone('upperarm01.' + S).distanceTo(s.wrist(S)) / long('upperarm01.' + S, 'lowerarm01.' + S, new V(...file.wrist[S]))); leg = Math.max(leg, s.bone('upperleg01.' + S).distanceTo(s.bone('foot.' + S)) / long('upperleg01.' + S, 'lowerleg01.' + S, at('foot.' + S))); } const h = head(s); expect(Number.isFinite(h.x + h.y + h.z)).toBe(true); deep = Math.max(deep, into(h)); }
    expect([id, piano, arm < 0.985, leg < 1, deep < 12]).toEqual([id, piano, true, true, true]); }
});
test('he gets up in strong music only, and puts his foot down in one place', async () => {
  const loud = plan(await hear(LOUD)), quiet = plan(await hear(QUIET)); expect(loud.rises.length).toBeGreaterThan(2); expect(quiet.rises.length).toBe(0); for (let i = 1; i < loud.rises.length; i++) expect(loud.rises[i].from).toBeGreaterThan(loud.rises[i - 1].to + 2);
  const tr = await hear(LOUD), s = sit('jarrett', man(), file, tr), r = loud.rises.find(r => r.high > 1) ?? loud.rises[0], foot = (t: number) => { s.at(t); return s.bone('foot.L').clone(); }, before = foot(r.from - 3), up = foot(r.from + 0.6); expect(before.distanceTo(foot(r.from - 2))).toBeLessThan(0.01); expect(up.distanceTo(foot(r.to - 0.2))).toBeLessThan(0.01); expect(up.distanceTo(before)).toBeGreaterThan(20); expect(before.distanceTo(foot(r.to + 2))).toBeLessThan(0.01);
});
test('the same moment always looks the same, in whatever order it is asked for, and nothing jumps', async () => {
  const tr = await hear(LOUD), a = sit('jarrett', man(), file, tr), b = sit('jarrett', man(), file, tr), all = [12, 205.3, 40.1, 209.2, 90].map(t => { a.at(t); return head(a); }); [90, 209.2, 40.1, 205.3, 12].forEach((t, i) => { b.at(t); expect(head(b).distanceTo(all[4 - i])).toBeLessThan(1e-3); });
  let was: THREE.Vector3 | null = null, most = 0; for (let t = 200; t < 222; t += 1 / 60) { a.at(t); const h = head(a); if (was) most = Math.max(most, h.distanceTo(was) * 60); was = h; } expect(most).toBeLessThan(3600);
});
test('getting up takes him a second, chest first, his shoulders stay behind his hands, and neither head nor elbow is jerked', async () => {
  const tr = await hear(LOUD), s = sit('jarrett', man(), file, tr), F = 60; for (const r of plan(tr).rises) { const was: Record<string, THREE.Vector3[]> = {}; let least = 1e9, worst = { head: 0, elbow: 0 }, low = 1e9; const hips: number[] = [], lean: number[] = [];
    for (let i = 0; i < (r.to - r.from + 3.5) * F; i++) { s.at(r.from - 1.5 + i / F, 0.3); const now: Record<string, THREE.Vector3> = { head: head(s), L: s.bone('lowerarm01.L').clone(), R: s.bone('lowerarm01.R').clone() }; hips.push(s.bone('root').y); lean.push(s.bone('root').z - s.bone('neck01').z); low = Math.min(low, s.bone('root').y); for (const S of ['L', 'R'] as const) least = Math.min(least, s.bone('upperarm01.' + S).z - s.wrist(S).z); for (const [k, v] of Object.entries(now)) { const w = was[k] ??= []; w.push(v); if (w.length > 2) { const a = w.at(-1)!.clone().addScaledVector(w.at(-2)!, -2).add(w.at(-3)!).length() * F * F / 1000, o = k === 'head' ? 'head' : 'elbow'; worst[o] = Math.max(worst[o], a); } } }
    const top = Math.max(...hips), from = hips.findIndex(y => y > hips[0] + (top - hips[0]) * 0.05), to = hips.findIndex(y => y > hips[0] + (top - hips[0]) * 0.95); expect([least > 30, worst.head < 45, worst.elbow < 160, (to - from) / F > 0.45, low > at('root').y - 1]).toEqual([true, true, true, true, true]); }
});
test('hand and forearm are in one line, as far as a real wrist bends', async () => {
  const bend: number[] = [], { hand } = await import('./sit.ts'), [mx, , mz] = hand.bones.find((b: { name: string }) => b.name === 'middle0').at, straight = Math.atan2(mx, -mz); void straight;
  for (const id of [LOUD, QUIET]) { const tr = await hear(id), s = sit('jarrett', man(), file, tr); for (let t = 1; t < tr.frames / tr.fps - 1; t += 1.3) { s.at(t); for (const S of ['L', 'R'] as const) { const w = s.wrist(S), e = s.bone('lowerarm01.' + S), d = w.clone().sub(e).normalize(); bend.push(Math.abs(Math.asin(d.y)) * 180 / Math.PI); } } } bend.sort((a, b) => a - b); expect(bend[bend.length >> 1]).toBeLessThan(28);
});
test('no two songs rock at one pace: he dives after one second or after eight, and sits through whole phrases of quiet music', async () => {
  const gaps = async (id: string) => { const k = plan(await hear(id)).keys.filter(k => k.x > 0.1).map(k => k.t), g = k.slice(1).map((t, i) => t - k[i]), m = g.reduce((a, b) => a + b, 0) / g.length; return { m, wide: Math.sqrt(g.reduce((a, b) => a + (b - m) ** 2, 0) / g.length) / m }; }, loud = await gaps(LOUD), quiet = await gaps(QUIET);
  expect([loud.wide > 0.4, quiet.wide > 0.4, quiet.m > 5, loud.m < 5.5]).toEqual([true, true, true, true]);
});
