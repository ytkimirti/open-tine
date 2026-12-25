// Sets each reed's trim so loudness is even from key to key. The tine piano needs none: INSTRUMENT=reed bun tools/voice.ts
import { Engine, KEYS, LOW, REED } from '../src/audio/engine.ts';
if (!REED) { console.log('usage: INSTRUMENT=reed bun tools/voice.ts'); process.exit(1); }
const path = new URL('../src/model/trim-reed.json', import.meta.url).pathname;
const trim: number[] = [];
const sr = 48000, n = sr * 0.5, L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < KEYS; i++) {
  let e = 0;
  for (const v of [0.4, 0.7]) {
    const en = new Engine(sr); en.tap = 1; en.noise = en.knock = 0; en.setVoicing({ age: 0 }); en.setRig({ volume: 0.02 }); en.fx.jump(); // stay in the linear part of the output stage
    (en as any).gain.fill(1); en.down(LOW + i, v); en.render(L, R);
    let s = 0; for (const x of L) s += x * x; e += Math.log(Math.sqrt(s / n) / 0.0224);
  }
  trim.push(Math.exp(-e / 2));
}
const target = (i: number) => 0.075 * 10 ** (-(4 * Math.max(0, i - 40) / (KEYS - 41)) / 20);
await Bun.write(path, JSON.stringify(trim.map((t, i) => +(t * target(i)).toPrecision(4))));
console.log(trim.filter((_, i) => i % 8 === 0).map(x => x.toFixed(3)).join(' '));
