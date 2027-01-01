// Bundles the page into dist/. It holds four pianos that share most of their code: src/kinds/ asks for src/instrument.ts four times, and each time gets a copy
// of it, and of all it uses, made for that kind. three.js and the page itself are there once. bun tools/build.ts
import type { BunPlugin } from 'bun'; import { mkdir, cp, readdir, rm } from 'node:fs/promises'; import { SOUNDS } from '../src/match/sounds.ts'; import { songOf } from '../src/files.ts'; import { pack } from './pack.ts'; import { IDS, FIRST, MEN, whose } from '../src/scene/men/who.ts'; import { existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, dist = root + 'dist', KINDS = { tine: 'rhodes', reed: 'wurlitzer', string: 'grand', upright: 'upright' } as const; type Kind = keyof typeof KINDS;
/** Those with a sound and hands of their own. The upright has the grand's: the same 88 notes under keys of the same size. */
const OWN = (Object.keys(KINDS) as Kind[]).filter(k => k !== 'upright');
const FONTS = [['@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2', 'display.woff2'], ['@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'text.woff2']];
/** The grand takes these files from src/string/ instead, the upright some of them from src/upright/, and the Rhodes leaves out what only a Wurlitzer needs. */
const SWAP: Record<Kind, Record<string, string>> = { reed: {}, tine: { 'scene/reed/piano.ts': 'scene/piano.ts', 'scene/reed/parts.ts': 'scene/parts.ts', 'scene/reed/solo.ts': 'scene/solo.ts' }, string: { 'audio/engine.ts': 'string/engine.ts', 'audio/fx.ts': 'audio/grandfx.ts', 'scene/piano.ts': 'string/piano.ts', 'scene/parts.ts': 'string/parts.ts', 'scene/solo.ts': 'string/solo.ts', 'scene/reed/piano.ts': 'string/piano.ts', 'scene/reed/parts.ts': 'string/parts.ts', 'scene/reed/solo.ts': 'string/solo.ts', 'views/pickup.ts': 'string/pickup.ts' }, upright: {} };
SWAP.upright = { ...SWAP.string, ...Object.fromEntries(['piano', 'parts', 'solo'].flatMap(f => [`scene/${f}.ts`, `scene/reed/${f}.ts`, `string/${f}.ts`].map(a => [a, `upright/${f}.ts`]))) };
/** The men whose code and figure are both here. Of the others nothing goes into the site, and the page seats somebody else. */
const HERE = IDS.filter(id => existsSync(`${root}src/scene/men/${id}.ts`) && ['json', 'bin'].every(x => existsSync(`${root}static/${MEN[id].folder}/man.${x}`)));
/** Each man's own code is a file of its own, fetched when he sits down: see src/scene/men/index.ts. */
const summon = (code: string) => code.replace(/\/\* summon \*\/[\s\S]*?\/\* end \*\//, () => `({${HERE.map(id => `${id}:()=>import('./${id}.ts')`).join()}}[id]??(()=>Promise.reject(new Error(id))))()`);
/** Whatever is reached through src/kinds/<kind>.ts, or all of it, belongs to that kind: its files carry the name behind a question mark. */
const pianos = (all?: Kind): BunPlugin => ({ name: 'pianos', setup(b) {
  b.onResolve({ filter: /./ }, a => {
    const from = a.importer.replace(/\?\w+$/, ''), kind = (/\?(\w+)$/.exec(a.importer)?.[1] ?? /src\/kinds\/(\w+)\.ts$/.exec(from)?.[1] ?? (from.startsWith(root + 'src/') ? all : undefined)) as Kind | undefined; if (!kind || !from.startsWith(root + 'src/')) return;
    if (!a.path.startsWith('.')) return { path: Bun.resolveSync(a.path, from.slice(0, from.lastIndexOf('/'))) }; const p = new URL(a.path, 'file://' + from).pathname, to = p.startsWith(root + 'src/') && SWAP[kind][p.slice(root.length + 4)]; return { path: `${to ? root + 'src/' + to : p}?${kind}` };
  });
  b.onLoad({ filter: /\?\w+$/ }, async a => { const [, file, kind] = /^(.*)\?(\w+)$/.exec(a.path)!; return { contents: summon(await Bun.file(file).text()).replaceAll('process.env.INSTRUMENT', JSON.stringify(kind)), loader: file.endsWith('.json') ? 'json' : 'ts' }; });
} });
/** The transcribed songs, with a list of what is there and which pianos hands were worked out for. A copy of the repository without them has an empty list. */
async function takes() {
  const from = root + 'static/takes', files = await readdir(from).catch(() => [] as string[]), have = new Set(files); await mkdir(dist + '/takes', { recursive: true });
  const list = await Promise.all(SOUNDS.filter(s => have.has(s.id + '.json')).map(async s => { const { title, by, length } = await Bun.file(`${from}/${s.id}.json`).json(); return { id: s.id, title, by, length, hands: OWN.filter(k => have.has(k === s.kind ? `${s.id}.hands` : `${s.id}.${k}.hands`)) }; }));
  await Bun.write(dist + '/takes/index.json', JSON.stringify(list));
}
/** Which commit this is, so that what the log says can be told apart by version. Sent up from a checkout, a build knows only its deployment: vercel api /v13/deployments/<id> has the commit under meta. */
const version = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || Bun.spawnSync(['git', 'rev-parse', '--short=7', 'HEAD'], { cwd: root, stderr: 'ignore' }).stdout.toString().trim() || process.env.VERCEL_DEPLOYMENT_ID || 'unknown';
export async function build(minify = true) {
  await rm(dist, { recursive: true, force: true }); const rest = { target: 'browser', minify, sourcemap: minify ? 'none' : 'inline', format: 'esm' } as const, done = (r: Bun.BuildOutput) => { if (!r.success) { console.error(r.logs.join('\n')); throw new Error('build failed'); } };
  await cp(root + 'static', dist, { recursive: true }); for (const [a, b] of FONTS) await cp(root + 'node_modules/' + a, `${dist}/${b}`);
  for (const id of IDS) if (!HERE.includes(id)) await rm(`${dist}/${MEN[id].folder}`, { recursive: true, force: true });
  for (const f of [...HERE.map(id => `${MEN[id].folder}/man`), 'hands/hand']) { await Bun.write(`${dist}/${f}.pack`, pack(await Bun.file(`${dist}/${f}.bin`).bytes())); await rm(`${dist}/${f}.bin`); }
  let chunks: { path: string; code: string }[] = [];
  await Promise.all([takes(), Bun.build({ entrypoints: [root + 'src/scene/aside-worker.ts'], outdir: dist, naming: '[name].js', ...rest }).then(done), Bun.build({ entrypoints: [root + 'src/main.ts'], outdir: dist, splitting: true, naming: { entry: '[name].js', chunk: '[name]-[hash].js' }, plugins: [pianos()], ...rest }).then(async r => { done(r); chunks = await Promise.all(r.outputs.map(async o => ({ path: o.path.split('/').pop()!, code: await o.text() }))); }), ...OWN.map(async kind => {
    const out = kind === 'tine' ? dist : `${dist}/${kind}`; done(await Bun.build({ entrypoints: ['src/audio/worklet.ts', 'src/audio/export-worker.ts', 'src/match/room-worker.ts'].map(f => root + f), outdir: out, naming: '[name].js', plugins: [pianos(kind)], define: { 'process.env.INSTRUMENT': JSON.stringify(kind) }, ...rest }));
    // Two of the pianos once had a page of their own. Links to those still work, and the plugin opens them.
    if (kind !== 'tine') await Bun.write(out + '/index.html', `<!doctype html><meta charset="utf-8"><title>Open Tine</title><body style="background:#120c10"><script>location.replace('../?piano=${KINDS[kind]}'+(location.search&&'&'+location.search.slice(1)))</script><noscript><a href="../">Open Tine</a></noscript>`);
  })]);
  // The page knows what is in every file, by a short code in its address, so that a new version makes nobody fetch again what has not changed.
  const code = (b: string | Uint8Array) => Bun.hash(b).toString(36).slice(0, 8), list: Record<string, string> = {}, songs = new Map<string, string[]>();
  for (const f of (await readdir(dist, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.slice(dist.length + 1)).sort()) { if (/\.(html|svg|jpg|txt|woff2)$/.test(f) || /-\w{8}\.js$/.test(f)) continue; const c = code(await Bun.file(`${dist}/${f}`).bytes()), id = songOf(f); if (id && f !== 'takes/index.json') songs.set(id, [...songs.get(id) ?? [], c]); else list[f] = c; }
  for (const [id, all] of songs) list[id] = code(all.join());
  const { 'main.js': main, 'style.css': _, ...files } = list, needs = (c: string, seen = new Set<string>()) => { const o = chunks.find(x => x.path === c); if (o && !seen.has(c)) { seen.add(c); for (const m of o.code.matchAll(/(?:from|import)\s*"\.\/([\w-]+\.js)"/g)) needs(m[1], seen); } return [...seen].filter(x => x !== 'main.js'); };
  /* who plays which song, for those that are not the first one's */ const WHOSE: Record<string, string> = {}; for (const t of await Bun.file(dist + '/takes/index.json').json() as { id: string; title: string; by: string }[]) { const w = whose({ ...t, album: SOUNDS.find(s => s.id === t.id)?.album }); if (w !== FIRST) WHOSE[t.id] = w; }
  const PLAYERS = Object.fromEntries((Object.keys(KINDS) as Kind[]).map(k => { const all = [chunks.find(c => c.path.startsWith(k + '-'))!.path, ...needs(chunks.find(c => c.path.startsWith(k + '-'))!.path)].map(p => chunks.find(c => c.path === p)?.code ?? '').join(); return [k, Object.fromEntries(HERE.flatMap(id => { const m = new RegExp(`import\\("\\./(${id}-\\w+\\.js)"\\)`).exec(all); return m ? [[id, m[1]]] : []; }))]; }));
  const CHUNKS = Object.fromEntries((Object.keys(KINDS) as Kind[]).map(k => [k, needs(chunks.find(c => c.path.startsWith(k + '-'))!.path)])), OTHERS = Object.fromEntries(SOUNDS.filter(s => s.kind !== 'string').map(s => [s.id, s.kind]));
  /* Part of the page, or nothing could be painted before one more trip to the server. */ const style = (await Bun.file(dist + '/style.css').text()).trim(), early = await Bun.build({ entrypoints: [root + 'src/early.ts'], target: 'browser', format: 'iife', minify: true, define: { CHUNKS: JSON.stringify(CHUNKS), OTHERS: JSON.stringify(OTHERS), PLAYERS: JSON.stringify(PLAYERS), WHOSE: JSON.stringify(WHOSE) } }); done(early); const code0 = (await early.outputs[0].text()).trim(), first = [`main.js?v=${main}`, ...needs('main.js')].map(c => `<link rel="modulepreload" href="${c}">`).join('');
  await Bun.write(dist + '/index.html', (await Bun.file(root + 'static/index.html').text()).replace('<!--version-->', `<meta name="version" content="${version()}">`).replace('main.js?v=dev', `main.js?v=${main}`).replace('<link rel="stylesheet" href="style.css?v=dev">', () => `<style>${style}</style>`).replace('<!--early-->', () => `${first}<script type="application/json" id="files">${JSON.stringify(files)}</script><script>${code0}</script>`));
}
if (import.meta.main) { await build(); console.log('built dist/'); }
