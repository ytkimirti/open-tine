// The other side of `sew`.
import { answer, parcels, type Ask } from './cloth.ts';
onmessage = async ({ data }: MessageEvent<Ask>) => { try { const a = await answer(data); postMessage({ a }, { transfer: [...parcels(a)] }); } catch (e) { postMessage({ e: String(e) }); } };
