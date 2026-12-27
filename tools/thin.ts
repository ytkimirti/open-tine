// Takes points out of the scanned hand where its surface is as good as flat, and nowhere by more than a hair's breadth. Most of its triangles are smaller than a point of the screen, and a graphics card pays for every one of them several times over.
//   bun tools/thin.ts <hand folder> [--write]     run once after tools/hands/export_mesh.py
// @ts-expect-error it comes without types
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
const [dir, write] = process.argv.slice(2); if (!dir) { console.log('bun tools/thin.ts <hand folder> [--write]'); process.exit(0); }
const LOSS = 0.1; /* mm */ const j = await Bun.file(`${dir}/hand.json`).json(), b = await Bun.file(`${dir}/hand.bin`).arrayBuffer(), n = j.verts as number, even = (o: number) => o + o % 2, uvAt = even(n * 9), ixAt = even(uvAt + n * 12);
const p = Float32Array.from(new Int16Array(b, 0, n * 3), x => x * 0.008), nr = new Int8Array(b, n * 6, n * 3), uv = new Uint16Array(b, uvAt, n * 2), ix = Uint32Array.from(new Uint16Array(b, ixAt, j.index)), at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) at[i * 5 + k] = nr[i * 3 + k] / 127; for (let k = 0; k < 2; k++) at[i * 5 + 3 + k] = uv[i * 2 + k] / 65535; }
await S.ready; const size = S.getScale(p, 3), [out, off] = S.simplifyWithAttributes(ix, p, 3, at, 5, [0.8, 0.8, 0.8, 0.5, 0.5], null, 3, LOSS / size, []);
console.log(`${ix.length / 3} triangles, now ${out.length / 3}, off by at most ${(off * size).toFixed(3)} mm`);
if (write === '--write') { const o = new Uint8Array(ixAt + out.length * 2); o.set(new Uint8Array(b, 0, ixAt)); o.set(new Uint8Array(Uint16Array.from(out).buffer), ixAt); await Bun.write(`${dir}/hand.bin`, o); j.index = out.length; await Bun.write(`${dir}/hand.json`, JSON.stringify(j)); }
