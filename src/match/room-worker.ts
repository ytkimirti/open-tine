// Works out a recorded room away from the page and the sound, which must not wait.
import { make } from './room.ts'; import type { AnySound } from './sounds.ts';
onmessage = ({ data }: MessageEvent<{ ask: number; s: AnySound; sr: number }>) => { const made = make(data.s, data.sr); postMessage({ ask: data.ask, made }, { transfer: [...made.echo, ...made.hiss, ...(made.bloom ? [made.bloom] : []), ...made.knocks.flat(2)].map(a => a.buffer as ArrayBuffer) }); };
