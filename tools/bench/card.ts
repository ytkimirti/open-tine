// What a picture costs on a real graphics card: two builds side by side in one browser, taking turns, so that whatever else the computer does hits both.
// bun tools/bench/card.ts <debugging port> <address before> <address after, or -> <piano> <cases>   SIZE=1512x850 DPR=2 ROUNDS=8 STEPS=1 (every step of one picture) SONG=evans-alone OVER=5 (the picture itself five times over: what comes out is for one of them)
process.env.REAL = '1'; const { cases, piano, tab } = await import('./page.ts'); const [port, a, b, kind, list] = process.argv.slice(2), E = process.env, [w, h] = (E.SIZE ?? '1512x850').split('x').map(Number), at = (l: number[], q: number) => l.sort((x, y) => x - y)[Math.floor((l.length - 1) * q)];
const sides = await Promise.all([a, ...(b && b !== '-' ? [b] : [])].map(async url => { const p = await tab(+port, true); await piano(p, url, kind, E.SONG ?? 'evans-alone', w, h, +(E.DPR ?? 2)); return p; }));
for (const [name, c] of cases(list)) {
  const t: number[][] = sides.map(() => []), rest: object[] = [], over = +(E.OVER ?? 1); for (const p of sides) { await p.js(`bench.to(${JSON.stringify(c)})`); await p.js(`bench.over(${over})`); }
  for (let r = 0; r < +(E.ROUNDS ?? 8); r++) for (const i of r % 2 ? [...sides.keys()].reverse() : sides.keys()) t[i].push(...(await sides[i].js('bench.card(16)')).slice(6).map((x: number) => x / over));
  for (const p of sides) await p.js('bench.over(1)'); for (const p of sides) rest.push({ script: +(await p.js('bench.script(40)')).toFixed(2), ...await p.js('bench.count(4)'), ...(E.STEPS ? { steps: await p.js('bench.passes(10)') } : {}) });
  const less = t[1]?.map((x, i) => t[0][i] - x); console.log(JSON.stringify({ kind, name, ms: t.map(l => +at([...l], 0.5).toFixed(2)), best: t.map(l => +at([...l], 0.15).toFixed(2)), ...(less ? { /* one against the one beside it, for what the computer did meanwhile */ less: +at(less, 0.5).toFixed(2) } : {}) })); for (const r of rest) console.log('   ', JSON.stringify(r));
}
const said = sides.flatMap(p => p.logs); if (said.length) console.log('SAID', [...new Set(said)].slice(0, 4).join('\n').slice(0, 1500)); process.exit(0);
export {};
