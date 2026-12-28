// Works out a part of a recorded room away from the page and the sound, which must not wait.
import { part, type Made, type Plan } from './room.ts';
onmessage = ({ data }: MessageEvent<{ s: Plan; sr: number; at: number }>) => { const m: Partial<Made> = part(data.s, data.sr, data.at); postMessage(m, { transfer: [...m.echo ?? [], ...m.hiss ?? [], ...(m.bloom ? [m.bloom] : []), ...(m.knocks ?? []).flat(2), ...(m.high ? [m.high.all, ...m.high.thirds].flat(3) : [])].map(a => a.buffer as ArrayBuffer) }); };
