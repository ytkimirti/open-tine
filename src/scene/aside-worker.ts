// The other side of `aside`.
import { answer, type Ask } from './aside.ts';
onmessage = ({ data }: MessageEvent<Ask>) => { const a = answer(data); postMessage(a, { transfer: (a instanceof Uint8Array ? [a.buffer] : a.flatMap(s => s.all.map(l => l.buffer))) as ArrayBuffer[] }); };
