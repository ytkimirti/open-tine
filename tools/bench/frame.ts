// What a picture costs. bun tools/bench/frame.ts <debugging port> <address> <piano> <cases> [folder for pictures]
// Never on a computer somebody works on: it draws in software and takes every core. SIZE=1512x850 DPR=1 RUNS=3 STEPS=1 (time of every step) PARTS=1 (of every surface) ONLY=shots, KEEP=1 for a page that is open already, PLAIN=1 one sample a point, STEPS=raw and PARTS=raw with what is hidden left in
import { cases, piano, tab } from './page.ts';
const [port, base, kind, list, folder] = process.argv.slice(2), E = process.env, [w, h] = (E.SIZE ?? '1512x850').split('x').map(Number), p = await tab(+port), mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]; await piano(p, E.KEEP ? '' : base, kind, E.SONG ?? 'evans-alone', w, h, +(E.DPR ?? 1));
for (const [name, c] of cases(list)) {
  await p.js(`bench.to(${JSON.stringify(c)})`); if (folder) await Bun.write(`${folder}/${kind}-${name.replace(/[/:@+]/g, '_')}.png`, Buffer.from(await p.js('bench.shot()'), 'base64')); if (E.ONLY === 'shots') continue;
  if (E.PARTS) { console.log(name); for (const x of await p.js(E.PARTS === 'raw' ? 'bench.parts()' : 'bench.hide(()=>bench.parts())')) if (x[1] > 3) console.log(x.join('  ')); continue; }
  const whole: number[] = []; for (let i = 0; i < +(E.RUNS ?? 3); i++) whole.push(...await p.js('bench.whole(4)')); const steps = await p.js(E.STEPS === 'raw' ? 'bench.time(4)' : 'bench.hide(()=>bench.time(4))') as Record<string, number>, seen = Object.values(steps).reduce((a, b) => a + b, 0),  script = await p.js('bench.script(60)'), n = await p.js('bench.count(4)'); console.log(JSON.stringify({ kind, name, ms: +mid(whole).toFixed(1), seen: +seen.toFixed(1), script: +script.toFixed(2), ...n, ...(E.STEPS ? { steps } : {}) }));
}
if (E.ONLY !== 'shots') console.log(JSON.stringify({ kind, memory: await p.js('bench.memory()') })); if (p.logs.length) console.log('SAID', [...new Set(p.logs)].slice(0, 4).join('\n').slice(0, 2000)); process.exit(0);
