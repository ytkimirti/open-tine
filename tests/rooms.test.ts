import { expect, test } from 'bun:test'; import { Rooms } from '../src/match/rooms.ts'; import { HIGH, join, make, part, parts, Room, type Made, type Plan } from '../src/match/room.ts';
const sound = async (id: string) => await Bun.file(new URL(`../static/sounds/${id}.json`, import.meta.url)).json() as Plan, plan = { knock: [{}] } as unknown as Plan;
/** Threads that finish a part when told to. */
const crew = (most: number) => { const asked: { s: Plan; at: number; done: () => void }[] = [], hired: { onerror?: () => void }[] = []; let n = 0; const rooms = new Rooms(() => { n++; const w = { postMessage(m: { s: Plan; at: number }) { asked.push({ ...m, done: () => w.onmessage({ data: m.at < 2 ? { echo: [new Float64Array(1), new Float64Array(1)] } : m.at === 2 ? { echo: [new Float64Array(1), new Float64Array(1)], hiss: [] } : { knocks: [[]] } }) }); }, onmessage: (_: unknown) => {}, onerror: () => {}, terminate() {} }; hired.push(w); return w as unknown as Worker; }, most); return { rooms, asked, hired, get n() { return n; } }; };
const like = (hz: number) => ({ ...plan, hz: [hz, hz] }) as Plan, hzOf = (a: { s: Plan }) => a.s.hz[0];
test('a room put together from its parts is the whole room', async () => {
  const s = await sound('evans-peacepiece'), whole = make(s, 48000), all = Array.from({ length: parts(s) }, (_, k) => part(s, 48000, k)), again: Made = join(all); expect(again.knocks.map(k => k.length)).toEqual(s.knock.map(k => k.level.length)); expect(again.echo[1]).toEqual(whole.echo[1]); expect(again.knocks[1][7][0]).toEqual(whole.knocks[1][7][0]); expect(whole.echo[0].some(v => v)).toBe(true);
});
test('what someone waits for goes before what was only hinted at', async () => {
  const c = crew(1); void c.rooms.get(like(1), 48000, true); const b = c.rooms.get(like(2), 48000); expect(hzOf(c.asked[0])).toBe(1); for (let k = 0; k < 6; k++) c.asked[k].done(); await b; expect(c.asked.slice(1, 6).map(hzOf)).toEqual([2, 2, 2, 2, 2]);
});
test('a pointer that ran over many songs leaves only the last ones to do', async () => {
  const c = crew(1), lost: number[] = []; for (let k = 0; k < 6; k++) c.rooms.get(like(k), 48000, true).catch(() => lost.push(k)); await Bun.sleep(1); expect(lost).toEqual([1, 2, 3]); const again = c.rooms.get(like(2), 48000); for (let k = 0; k < 6; k++) c.asked[k].done(); await again;
});
test('a hint that someone then waits for is not dropped, and is worked out once', async () => {
  const c = crew(2), s = like(1); void c.rooms.get(like(0), 48000); const a = c.rooms.get(s, 48000, true), b = c.rooms.get(s, 48000); expect(a).toBe(b); for (let k = 2; k < 9; k++) void c.rooms.get(like(k), 48000, true); for (let k = 0; k < c.asked.length && k < 40; k++) c.asked[k].done(); await b; expect(c.asked.filter(x => hzOf(x) === 1).length).toBe(5); expect(c.n).toBe(2);
});
test('a thread that breaks fails its room, and the next try gets a new one', async () => { const c = crew(1), s = like(1), a = c.rooms.get(s, 48000); c.hired[0].onerror!(); await expect(a).rejects.toThrow(); const b = c.rooms.get(s, 48000); for (let k = 1; k < 6; k++) c.asked[k].done(); await b; expect(c.n).toBe(2); });
test('the upper part of the knocks is the same whether a thread or the room itself divides it', async () => {
  const s = await sound('evans-peacepiece'), blow = (high?: number) => { const plan = { ...s, high }, r = new Room(plan, 48000, make(plan, 48000)), L = new Float32Array(9600), R = new Float32Array(9600), z = new Float64Array(128); r.split(HIGH); r.noise = 0; r.blow(60, 90, 1, false, true, [3, -2, 1]); for (let i = 0; i < 9600; i += 128) r.run(z.fill(0), z.slice(), L, R, i, 128); return L; };
  const a = blow(), b = blow(HIGH); expect(a.some(v => Math.abs(v) > 1e-9)).toBe(true); expect(a.every((v, i) => Math.abs(v - b[i]) < 1e-12)).toBe(true);
});
test('hints leave threads free, and all of them help once someone waits', () => { const c = crew(5), s = like(1); void c.rooms.get(s, 48000, true); expect(c.asked.length).toBe(2); void c.rooms.get(s, 48000); expect(c.asked.length).toBe(5); });
