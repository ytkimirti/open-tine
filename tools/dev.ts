import { build } from './build.ts'; import { watch } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, port = +(process.env.PORT ?? 4873); await build(false);
let t: Timer | undefined; for (const d of ['src', 'static']) watch(root + d, { recursive: true }, () => { clearTimeout(t); t = setTimeout(() => build(false).then(() => console.log('rebuilt'), e => console.error(String(e))), 120); });
Bun.serve({ port, hostname: '127.0.0.1', async fetch(q) { const p = new URL(q.url).pathname, f = Bun.file(root + 'dist' + (p.endsWith('/') ? p + 'index.html' : p)); return await f.exists() ? new Response(f, { headers: { 'cache-control': 'no-store' } }) : new Response('not found', { status: 404 }); } });
console.log(`http://localhost:${port}`);
