// Writes socks.json: the points of both socks above the shoe, for tailor.py. bun tools/pianist/monk/socks.ts
import { shoe } from '../../../src/scene/shoe.ts';
const points = (m: 1 | -1) => { const at = shoe(m, [0, 1, 2]).position as ArrayLike<number>, out: number[][] = []; for (let i = 0; i < at.length; i += 3) if (at[i + 1] > -20) out.push([at[i], at[i + 1], at[i + 2]].map(x => +x.toFixed(1))); return out; };
await Bun.write(new URL('socks.json', import.meta.url), JSON.stringify({ R: points(1), L: points(-1) }));
