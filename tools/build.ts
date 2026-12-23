// Bundles the site into dist/: bun tools/build.ts
import { mkdir, cp, rm } from 'node:fs/promises';
const root = new URL('..', import.meta.url).pathname, dist = root + 'dist';
export async function build(minify = true) {
  await rm(dist, { recursive: true, force: true }); await mkdir(dist, { recursive: true });
  const r = await Bun.build({ entrypoints: ['src/main.ts', 'src/audio/worklet.ts', 'src/audio/export-worker.ts'].map(f => root + f), outdir: dist, naming: '[name].js', target: 'browser', minify, sourcemap: minify ? 'none' : 'inline', format: 'esm' });
  if (!r.success) { console.error(r.logs.join('\n')); throw new Error('build failed'); }
  await cp(root + 'static', dist, { recursive: true });
  for (const [a, b] of [['@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2', 'display.woff2'], ['@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'text.woff2']]) await cp(root + 'node_modules/' + a, `${dist}/${b}`);
  const v = Date.now().toString(36), html = await Bun.file(dist + '/index.html').text(); await Bun.write(dist + '/index.html', html.replaceAll('?v=dev', '?v=' + v));
}
if (import.meta.main) { await build(); console.log('built dist/'); }
