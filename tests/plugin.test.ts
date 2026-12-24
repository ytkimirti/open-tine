// The plugin's C++ engine and the web engine must make the same sound, sample for sample.
import { beforeAll, expect, test } from 'bun:test'; import { tmpdir } from 'node:os';
import { Engine, KEYS, LOW, REED } from '../src/audio/engine.ts'; import { flat, type Rig } from '../src/audio/fx.ts';
const root = new URL('..', import.meta.url).pathname, bin = `${tmpdir()}/open-tine-render-${process.pid}`, cxx = Bun.which('c++') ?? Bun.which('g++') ?? Bun.which('clang++');
beforeAll(async () => { if (cxx) { const p = Bun.spawn([cxx, '-std=c++20', '-O2', '-Wall', '-Wextra', root + 'plugin/test/render.cpp', '-o', bin], { stderr: 'pipe' }), e = await new Response(p.stderr).text(); if (await p.exited) throw new Error(e); expect(e).toBe(''); } }, 90000);
type Do = [t: number, what: string, a: number, b: number];
async function both(sr: number, secs: number, block: number, list: Do[]) {
  const p = Bun.spawn([bin], { stdin: new Blob([`${+REED} ${sr} ${secs} ${block}\n${list.map(d => d.join(' ')).join('\n')}\n`]), stdout: 'pipe', stderr: 'pipe' }), c = new Float32Array(await new Response(p.stdout).arrayBuffer()), speed = await new Response(p.stderr).text();
  const e = new Engine(sr), n = Math.floor(sr * secs), L = new Float32Array(n), R = new Float32Array(n), names = Object.keys(flat) as (keyof Rig)[]; let k = 0;
  for (let x = 0; x < n; x += block) {
    for (; k < list.length && list[k][0] * sr <= x; k++) { const [, w, a, b] = list[k]; if (w === 'd') e.down(a, b); else if (w === 'u') e.up(a); else if (w === 'p') e.pedal = a; else if (w === 'k') e.setRig({ [names[a]]: b }); else if (w === 'v') e.setVoicing({ offset: a, gap: b }); else if (w === 'h') e.setVoicing({ hardness: a, age: b }); else if (w === 't') e.tap = a; else { e.noise = a; e.knock = b; } }
    e.render(L.subarray(x, Math.min(n, x + block)), R.subarray(x, Math.min(n, x + block)));
  }
  let worst = 0, peak = 0; for (let i = 0; i < n; i++) { worst = Math.max(worst, Math.abs(L[i] - c[i]), Math.abs(R[i] - c[n + i])); peak = Math.max(peak, Math.abs(L[i])); }
  expect(c.length).toBe(n * 2); expect(peak).toBeGreaterThan(0.05); return { worst, speed };
}
test.if(!!cxx)('Data.h is up to date', async () => { const file = root + 'plugin/src/Data.h', was = await Bun.file(file).text(); await Bun.spawn(['bun', root + 'tools/plugin-data.ts'], { env: { ...process.env, INSTRUMENT: '' }, stdout: 'ignore' }).exited; expect(await Bun.file(file).text() === was).toBe(true); });
test.if(!!cxx)('a chord with pedal, felt and room', async () => { const { worst, speed } = await both(48000, 3, 256, [[0, 'd', 40, 0.9], [0.1, 'd', 52, 0.6], [0.2, 'd', 59, 0.4], [0.3, 'p', 1, 0], [0.4, 'd', 71, 0.8], [0.5, 'u', 40, 0], [0.9, 'd', LOW + KEYS - 1, 1], [1.5, 'p', 0, 0], [2, 'u', 71, 0], [2, 'u', 52, 0]]); console.log('C++ takes', speed.trim()); expect(worst).toBeLessThan(2e-5); });
test.if(!!cxx)('every control turned while notes ring', async () => { const l: Do[] = [[0, 'd', 36, 0.8], [0, 'd', 60, 0.8], [0, 'd', 67, 0.5]]; for (let k = 0; k < 11; k++) l.push([0.2 + k * 0.05, 'k', k, k === 5 ? 7 : 0.8]); l.push([0.8, 'v', 0.6, 0.8], [0.9, 'h', 0.5, 0.9], [1, 'd', 60, 1], [1.1, 'n', 1, 2], [1.2, 't', 1, 0], [1.4, 't', 0, 0], [1.6, 't', 3, 0], [1.7, 'd', 50, 0.7]); expect((await both(44100, 2.2, 128, l)).worst).toBeLessThan(5e-5); });
