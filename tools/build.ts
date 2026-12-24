// Bundles both instruments: the tine piano into dist/, the reed piano into dist/reed/. Each folder stands on its own. bun tools/build.ts
import { mkdir, cp, readdir, rm } from 'node:fs/promises';
const root = new URL('..', import.meta.url).pathname, dist = root + 'dist';
const FONTS = [['@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2', 'display.woff2'], ['@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'text.woff2']];
export async function build(minify = true) {
  await rm(dist, { recursive: true, force: true }); const v = Date.now().toString(36);
  await Promise.all(['tine', 'reed'].map(async kind => {
    const out = kind === 'tine' ? dist : dist + '/reed'; await mkdir(out, { recursive: true });
    const r = await Bun.build({ entrypoints: ['src/main.ts', 'src/audio/worklet.ts', 'src/audio/export-worker.ts'].map(f => root + f), outdir: out, naming: '[name].js', target: 'browser', minify, sourcemap: minify ? 'none' : 'inline', format: 'esm', define: { 'process.env.INSTRUMENT': JSON.stringify(kind) } });
    if (!r.success) { console.error(r.logs.join('\n')); throw new Error('build failed'); }
    for (const f of await readdir(root + 'static')) if (f !== 'reed.html' && f !== 'index.html') await cp(root + 'static/' + f, `${out}/${f}`);
    for (const [a, b] of FONTS) await cp(root + 'node_modules/' + a, `${out}/${b}`);
    await Bun.write(out + '/index.html', (await Bun.file(root + 'static/' + (kind === 'tine' ? 'index.html' : 'reed.html')).text()).replaceAll('?v=dev', '?v=' + v));
  }));
}
if (import.meta.main) { await build(); console.log('built dist/'); }
