import type { Extras } from './extras.ts'; import { Engine, type Ev, type Voicing } from './engine.ts'; import type { Rig } from './fx.ts'; import { wav } from './wav.ts'; import type { AnySound } from '../match/sounds.ts';
onmessage = ({ data }: MessageEvent<{ ev: Ev[]; length: number; rig: Rig; voicing: Voicing; noise: number; knock: number; rate: number; sound: AnySound | null; wet: number; hiss: number; vibrato: number; extras: Extras; heard: ArrayBuffer | null }>) => {
  const sr = 48000, n = Math.ceil((data.length / data.rate + 2) * sr), L = new Float32Array(n), R = new Float32Array(n), e = new Engine(sr);
  if (data.sound) { e.setSound(data.sound as never); e.space!.wet = data.wet; e.space!.noise = data.hiss; e.space!.extras = data.extras; if ('vibrato' in e) e.vibrato = data.vibrato; } if ('extras' in e) e.extras = data.extras; e.setRig(data.rig); e.setVoicing(data.voicing); e.noise = data.noise; e.knock = data.knock; e.setRate(data.rate); e.playing = true; e.load(data.ev); (e as { setHeard?: (f: ArrayBuffer | null) => void }).setHeard?.(data.heard);
  for (let i = 0; i < n; i += sr) { e.render(L.subarray(i, Math.min(n, i + sr)), R.subarray(i, Math.min(n, i + sr))); postMessage({ done: Math.min(1, (i + sr) / n) }); }
  const f = wav(L, R, sr, 24); postMessage({ file: f }, { transfer: [f] });
};
