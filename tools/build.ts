// Bundles the three instruments: the tine piano into dist/, the reed piano into dist/reed/, the grand into dist/string/. The songs in dist/takes/ are shared. bun tools/build.ts
// The grand shares the page but not the insides: its bundle takes the files below from src/string/.
import type { BunPlugin } from 'bun'; import { mkdir, cp, readdir, rm } from 'node:fs/promises'; import { SOUNDS } from '../src/match/sounds.ts';
const root = new URL('..', import.meta.url).pathname, dist = root + 'dist';
const FONTS = [['@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2', 'display.woff2'], ['@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'text.woff2']];
const SWAP: Record<string, string> = { 'audio/engine.ts': 'string/engine.ts', 'audio/fx.ts': 'audio/grandfx.ts', 'scene/piano.ts': 'string/piano.ts', 'scene/parts.ts': 'string/parts.ts', 'scene/solo.ts': 'string/solo.ts', 'scene/reed/piano.ts': 'string/piano.ts', 'scene/reed/parts.ts': 'string/parts.ts', 'scene/reed/solo.ts': 'string/solo.ts', 'views/pickup.ts': 'string/pickup.ts' };
export const strings: BunPlugin = { name: 'strings', setup(b) { b.onResolve({ filter: /^\.\.?\/.*\.ts$/ }, a => { const p = new URL(a.path, 'file://' + a.importer).pathname, to = p.startsWith(root + 'src/') && SWAP[p.slice(root.length + 4)]; return to ? { path: root + 'src/' + to } : undefined; }); } };
/** The transcribed songs, once for all three pianos, with a list of what is there and which pianos hands were worked out for. A copy of the repository without them has an empty list. */
async function takes() {
  const from = root + 'static/takes', files = await readdir(from).catch(() => [] as string[]), have = new Set(files); await mkdir(dist + '/takes', { recursive: true }); if (files.length) await cp(from, dist + '/takes', { recursive: true });
  const list = await Promise.all(SOUNDS.filter(s => have.has(s.id + '.json')).map(async s => { const { title, by, length } = await Bun.file(`${from}/${s.id}.json`).json(); return { id: s.id, title, by, length, hands: Object.keys(PAGES).filter(k => have.has(k === s.kind ? `${s.id}.hands` : `${s.id}.${k}.hands`)) }; }));
  await Bun.write(dist + '/takes/index.json', JSON.stringify(list));
}
const PAGES = { tine: 'index.html', reed: 'reed.html', string: 'string.html' } as const;
export async function build(minify = true) {
  await rm(dist, { recursive: true, force: true }); const v = Date.now().toString(36);
  await takes(); await Promise.all((['tine', 'reed', 'string'] as const).map(async kind => {
    const out = kind === 'tine' ? dist : `${dist}/${kind}`; await mkdir(out, { recursive: true });
    const r = await Bun.build({ entrypoints: ['src/main.ts', 'src/audio/worklet.ts', 'src/audio/export-worker.ts', 'src/match/room-worker.ts'].map(f => root + f), outdir: out, naming: '[name].js', target: 'browser', minify, sourcemap: minify ? 'none' : 'inline', format: 'esm', plugins: kind === 'string' ? [strings] : [], define: { 'process.env.INSTRUMENT': JSON.stringify(kind) } });
    if (!r.success) { console.error(r.logs.join('\n')); throw new Error('build failed'); }
    for (const f of await readdir(root + 'static')) if (!f.endsWith('.html') && f !== 'takes') await cp(root + 'static/' + f, `${out}/${f}`, { recursive: true });
    for (const [a, b] of FONTS) await cp(root + 'node_modules/' + a, `${out}/${b}`);
    await Bun.write(out + '/index.html', (await Bun.file(root + 'static/' + PAGES[kind]).text()).replaceAll('?v=dev', '?v=' + v));
  }));
}
if (import.meta.main) { await build(); console.log('built dist/'); }
