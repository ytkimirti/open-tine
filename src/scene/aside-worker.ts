// The other side of `aside`.
import { answer, type Ask } from './aside.ts';
onmessage = ({ data }: MessageEvent<Ask>) => { const a = answer(data); postMessage(a, { transfer: a.flatMap(s => s.all.map(l => l.buffer)) as ArrayBuffer[] }); };
