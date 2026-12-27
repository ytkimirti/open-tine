// Bundles the page into dist/. It holds four pianos that share most of their code: src/kinds/ asks for src/instrument.ts four times, and each time gets a copy
// of it, and of all it uses, made for that kind. three.js and the page itself are there once. bun tools/build.ts
import type { BunPlugin } from 'bun'; import { mkdir, cp, readdir, rm } from 'node:fs/promises'; import { SOUNDS } from '../src/match/sounds.ts';
const root = new URL('..', import.meta.url).pathname, dist = root + 'dist', KINDS = { tine: 'rhodes', reed: 'wurlitzer', string: 'grand', upright: 'upright' } as const; type Kind = keyof typeof KINDS;
/** Those with a sound and hands of their own. The upright has the grand's: the same 88 notes under keys of the same size. */
const OWN = (Object.keys(KINDS) as Kind[]).filter(k => k !== 'upright');
const FONTS = [['@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2', 'display.woff2'], ['@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'text.woff2']];
/** The grand takes these files from src/string/ instead, the upright some of them from src/upright/, and the Rhodes leaves out what only a Wurlitzer needs. */
const SWAP: Record<Kind, Record<string, string>> = { reed: {}, tine: { 'scene/reed/piano.ts': 'scene/piano.ts', 'scene/reed/parts.ts': 'scene/parts.ts', 'scene/reed/solo.ts': 'scene/solo.ts' }, string: { 'audio/engine.ts': 'string/engine.ts', 'audio/fx.ts': 'audio/grandfx.ts', 'scene/piano.ts': 'string/piano.ts', 'scene/parts.ts': 'string/parts.ts', 'scene/solo.ts': 'string/solo.ts', 'scene/reed/piano.ts': 'string/piano.ts', 'scene/reed/parts.ts': 'string/parts.ts', 'scene/reed/solo.ts': 'string/solo.ts', 'views/pickup.ts': 'string/pickup.ts' }, upright: {} };
SWAP.upright = { ...SWAP.string, ...Object.fromEntries(['piano', 'parts', 'solo'].flatMap(f => [`scene/${f}.ts`, `scene/reed/${f}.ts`, `string/${f}.ts`].map(a => [a, `upright/${f}.ts`]))) };
/** Whatever is reached through src/kinds/<kind>.ts, or all of it, belongs to that kind: its files carry the name behind a question mark. */
const pianos = (all?: Kind): BunPlugin => ({ name: 'pianos', setup(b) {
  b.onResolve({ filter: /./ }, a => {
    const from = a.importer.replace(/\?\w+$/, ''), kind = (/\?(\w+)$/.exec(a.importer)?.[1] ?? /src\/kinds\/(\w+)\.ts$/.exec(from)?.[1] ?? (from.startsWith(root + 'src/') ? all : undefined)) as Kind | undefined; if (!kind || !from.startsWith(root + 'src/')) return;
    if (!a.path.startsWith('.')) return { path: Bun.resolveSync(a.path, from.slice(0, from.lastIndexOf('/'))) }; const p = new URL(a.path, 'file://' + from).pathname, to = p.startsWith(root + 'src/') && SWAP[kind][p.slice(root.length + 4)]; return { path: `${to ? root + 'src/' + to : p}?${kind}` };
  });
  b.onLoad({ filter: /\?\w+$/ }, async a => { const [, file, kind] = /^(.*)\?(\w+)$/.exec(a.path)!; return { contents: (await Bun.file(file).text()).replaceAll('process.env.INSTRUMENT', JSON.stringify(kind)), loader: file.endsWith('.json') ? 'json' : 'ts' }; });
} });
/** The transcribed songs, with a list of what is there and which pianos hands were worked out for. A copy of the repository without them has an empty list. */
async function takes() {
  const from = root + 'static/takes', files = await readdir(from).catch(() => [] as string[]), have = new Set(files); await mkdir(dist + '/takes', { recursive: true });
  const list = await Promise.all(SOUNDS.filter(s => have.has(s.id + '.json')).map(async s => { const { title, by, length } = await Bun.file(`${from}/${s.id}.json`).json(); return { id: s.id, title, by, length, hands: OWN.filter(k => have.has(k === s.kind ? `${s.id}.hands` : `${s.id}.${k}.hands`)) }; }));
  await Bun.write(dist + '/takes/index.json', JSON.stringify(list));
}
export async function build(minify = true) {
  await rm(dist, { recursive: true, force: true }); const v = Date.now().toString(36), rest = { target: 'browser', minify, sourcemap: minify ? 'none' : 'inline', format: 'esm' } as const, done = (r: Bun.BuildOutput) => { if (!r.success) { console.error(r.logs.join('\n')); throw new Error('build failed'); } };
  await cp(root + 'static', dist, { recursive: true }); for (const [a, b] of FONTS) await cp(root + 'node_modules/' + a, `${dist}/${b}`);
  await Promise.all([takes(), Bun.build({ entrypoints: [root + 'src/main.ts'], outdir: dist, splitting: true, naming: { entry: '[name].js', chunk: '[name]-[hash].js' }, plugins: [pianos()], ...rest }).then(done), ...OWN.map(async kind => {
    const out = kind === 'tine' ? dist : `${dist}/${kind}`; done(await Bun.build({ entrypoints: ['src/audio/worklet.ts', 'src/audio/export-worker.ts', 'src/match/room-worker.ts'].map(f => root + f), outdir: out, naming: '[name].js', plugins: [pianos(kind)], define: { 'process.env.INSTRUMENT': JSON.stringify(kind) }, ...rest }));
    // Two of the pianos once had a page of their own. Links to those still work, and the plugin opens them.
    if (kind !== 'tine') await Bun.write(out + '/index.html', `<!doctype html><meta charset="utf-8"><title>Open Tine</title><body style="background:#120c10"><script>location.replace('../?piano=${KINDS[kind]}'+(location.search&&'&'+location.search.slice(1)))</script><noscript><a href="../">Open Tine</a></noscript>`);
  })]);
  await Bun.write(dist + '/index.html', (await Bun.file(root + 'static/index.html').text()).replaceAll('?v=dev', '?v=' + v));
}
if (import.meta.main) { await build(); console.log('built dist/'); }
