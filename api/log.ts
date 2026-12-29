// Takes in what happens on the page (src/usage.ts) and keeps each batch of lines as one private file. Only the page itself may send, and where there is no store, as on a preview, nothing is accepted.
import { put } from '@vercel/blob';
const no = (status: number, error: string) => Response.json({ error }, { status }), DAY = 86_400_000;
export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return no(404, 'nothing is kept here'); const from = req.headers.get('origin'); if (!from || !URL.canParse(from) || new URL(from).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) return no(403, 'only from the page');
  const text = await req.text(); if (text.length > 1_000_000) return no(413, 'too long'); let b: { id?: unknown; events?: unknown }; try { b = JSON.parse(text); } catch { return no(400, 'not JSON'); }
  if (typeof b?.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(b.id) || !Array.isArray(b.events) || !b.events.length || b.events.length > 1000 || !b.events.every(e => e && typeof e === 'object' && e.t > Date.UTC(2026, 0) && e.t < Date.now() + 2 * DAY)) return no(400, 'body must be {id, events: [{t, ...}]}');
  const country = req.headers.get('x-vercel-ip-country') ?? undefined;
  // The same batch sent again lands on the same name.
  await put(`log/${new Date(b.events[0].t).toISOString().slice(0, 10)}/${b.id}.jsonl`, b.events.map(e => JSON.stringify(e.type === 'device' ? { ...e, country } : e)).join('\n') + '\n', { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/x-ndjson' }); return Response.json({ ok: true, count: b.events.length });
}
