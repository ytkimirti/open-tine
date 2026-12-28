// Takes the pictures the page opens with, one of each piano for a wide, a square and a tall window: static/first/. Take them again after changing how a piano, its light or its first camera looks.
// Needs a computer with a graphics card, playwright-core and a Chrome: bun tools/first.ts <address of the page> <folder> <path to Chrome> [rhodes|...]
import { mkdir } from 'node:fs/promises';
const [url, dir, chrome, only] = process.argv.slice(2); if (!dir || !chrome) { console.log('usage: bun tools/first.ts <url> <folder> <chrome> [piano]'); process.exit(1); }
const { chromium } = await import('playwright-core' as string), b = await chromium.launch({ executablePath: chrome, args: ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', '--ignore-certificate-errors', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] }); await mkdir(dir, { recursive: true });
/** See src/early.ts for which window gets which. */
const SHAPES = { wide: [2160, 900, 2400], square: [1000, 1000, 1500], tall: [648, 1080, 1140] };
for (const kind of only ? [only] : ['grand', 'upright', 'rhodes', 'wurlitzer']) for (const [name, [w, h, to]] of Object.entries(SHAPES)) {
  const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: w, height: h }, deviceScaleFactor: 2 }), page = await c.newPage(); await page.addInitScript(() => { localStorage.setItem('hands', 'off'); localStorage.setItem('notes', 'off'); });
  await page.goto(`${url}?piano=${kind}`); await page.waitForFunction(() => document.body.classList.contains('settled'), null, { timeout: 60000 }); await page.waitForTimeout(1500);
  const data = await page.evaluate(async (to: number) => { const { stage } = (window as any).tine, canvas = stage.canvas as HTMLCanvasElement; stage.wake(1); (window as any).tine.frame(0.016); const o = new OffscreenCanvas(to, Math.round(to * canvas.height / canvas.width)), g = o.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, o.width, o.height); const a = new Uint8Array(await (await o.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer()); let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s); }, to);
  await Bun.write(`${dir}/${kind}-${name}.webp`, Buffer.from(data, 'base64')); console.log(kind, name, Math.round(data.length * 0.75 / 1024) + ' KB'); await c.close();
}
await b.close();
