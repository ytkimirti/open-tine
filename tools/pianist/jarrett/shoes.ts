// The shoes he wears, as points the jeans have to stay outside of: bun shoes.ts > $WORK/shoes.json. In millimetres from the ankle, x to his right, z towards his back.
import { shoe } from '../../../src/scene/shoe.ts'; const SIZE = 0.95, out: Record<string, { p: number[][]; n: number[][] }> = {};
for (const [S, m] of [['L', -1], ['R', 1]] as const) { const g = shoe(m, [0, 1, 2]) as unknown as { position: Float32Array; normal: Float32Array }, p: number[][] = [], n: number[][] = []; for (let i = 0; i < g.position.length; i += 6) { p.push([0, 1, 2].map(c => +(g.position[i + c] * SIZE).toFixed(2))); n.push([0, 1, 2].map(c => +g.normal[i + c].toFixed(3))); } out[S] = { p, n }; }
console.log(JSON.stringify(out));
