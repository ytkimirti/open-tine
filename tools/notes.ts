// Renders single notes to compare with recordings: bun tools/notes.ts <dir> [tap]
import { Engine, LOW, REED } from '../src/audio/engine.ts';
import { wav } from '../src/audio/wav.ts';
const [dir, tap = '1'] = process.argv.slice(2); if (!dir) { console.log('usage: bun tools/notes.ts <dir> [tap]'); process.exit(1); }
const sr = 48000; let worst = 0; const tips: string[] = [];
const keys = REED ? [33, 36, 41, 47, 52, 56, 61, 64, 67, 73, 79, 85, 92] : [29, 35, 40, 45, 50, 55, 59, 62, 65, 71, 76, 81, 86, 91, 96];
for (const k of keys) for (const [name, v] of REED ? [[1, 1], [2, 0.75], [3, 0.5], [4, 0.25]] : [[2, 0.95], [4, 0.5], [5, 0.25]]) {
  const e = new Engine(sr); e.tap = +tap; e.noise = 0; const L = new Float32Array(sr * 5), R = new Float32Array(sr * 5);
  e.down(k, v); let peak = 0; e.render(L.subarray(0, 960), R.subarray(0, 960)); peak = e.amp(k - LOW) * 1000; e.render(L.subarray(960), R.subarray(960));
  const m = L.reduce((a, b) => Math.max(a, Math.abs(b)), 0); worst = Math.max(worst, m);
  tips.push(`${k}.${name}:${peak.toFixed(2)}mm/${e.force[k - LOW].toFixed(0)}N`);
  await Bun.write(`${dir}/M_${String(k).padStart(3, '0')}__x_${name}.wav`, wav(L, R, sr));
}
console.log(tips.join(' '), 'peak', worst.toFixed(2));
