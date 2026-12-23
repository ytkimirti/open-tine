// Renders pieces to WAV offline: bun tools/render.ts <dir> [id] [seconds]
import { Engine } from '../src/audio/engine.ts'; import { flat } from '../src/audio/fx.ts'; import { wav } from '../src/audio/wav.ts'; import pieces from '../src/music/pieces.json';
const [dir, id, cap] = process.argv.slice(2); if (!dir) { console.log('usage: bun tools/render.ts <dir> [id] [seconds]'); process.exit(1); }
for (const p of pieces.filter(p => !id || p.id === id)) {
  const sr = 48000, n = Math.round(Math.min(p.length, +(cap ?? 1e9)) * sr), L = new Float32Array(n), R = new Float32Array(n), e = new Engine(sr), t = performance.now();
  e.setRig({ ...flat, ...p.rig }); e.playing = true; e.load(p.ev.map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key, v: kind === 2 ? v / 127 : v / 127 })));
  e.render(L, R); let pk = 0, s = 0, bad = 0; for (const x of L) { const a = Math.abs(x); if (!(a <= 1)) bad++; pk = Math.max(pk, a); s += x * x; }
  await Bun.write(`${dir}/${p.id}.wav`, wav(L, R, sr, 16)); console.log(p.id, 'peak', pk.toFixed(2), 'rms dB', (10 * Math.log10(s / n)).toFixed(1), 'bad', bad, 'limiter', (20 * Math.log10(e.fx.squash)).toFixed(1) + ' dB', 'speed', (n / sr / ((performance.now() - t) / 1000)).toFixed(1) + 'x');
}
