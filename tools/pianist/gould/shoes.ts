// His shoes and socks as the page makes them (src/scene/shoe.ts), for the trousers to fall on: bun shoes.ts <out.json>. Around the ankle, millimetres, left and right.
import { shoe, SPLAY } from '../../../src/scene/shoe.ts';
const q = (a: ArrayLike<number>) => Array.from(a, x => Math.round(x * 100) / 100), one = (m: 1 | -1) => { const o = shoe(m, [0, 1, 2]); return { p: q(o.position), n: q(o.normal), i: Array.from(o.skinIndex), w: q(o.skinWeight) }; };
await Bun.write(process.argv[2], JSON.stringify({ L: one(-1), R: one(1), splay: SPLAY }));
