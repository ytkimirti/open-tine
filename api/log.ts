// Takes in the owner's log (src/usage.ts) and keeps each batch of lines as one private file. Without LOG_KEY nothing is accepted.
import { put } from '@vercel/blob'; import { createHash, timingSafeEqual } from 'node:crypto';
const hash = (s: string) => createHash('sha256').update(s).digest(), no = (status: number, error: string) => Response.json({ error }, { status });
export async function POST(req: Request) {
  const key = process.env.LOG_KEY, given = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''; if (!key || !timingSafeEqual(hash(key), hash(given))) return no(401, 'not yours');
  const text = await req.text(); if (text.length > 1_000_000) return no(413, 'too long'); let b: { id?: unknown; events?: unknown }; try { b = JSON.parse(text); } catch { return no(400, 'not JSON'); }
  if (typeof b?.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(b.id) || !Array.isArray(b.events) || !b.events.length || !b.events.every(e => e && typeof e === 'object' && Number.isFinite(e.t))) return no(400, 'body must be {id, events: [{t, ...}]}');
  // The same batch sent again lands on the same name.
  await put(`log/${new Date(b.events[0].t).toISOString().slice(0, 10)}/${b.id}.jsonl`, b.events.map(e => JSON.stringify(e)).join('\n') + '\n', { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/x-ndjson' }); return Response.json({ ok: true, count: b.events.length });
}
