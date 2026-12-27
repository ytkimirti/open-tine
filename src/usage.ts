// What you do here, kept to learn from later, like Reel's log: every note from your piano, every key, click and jump. Only for the owner of the site: it does nothing until
// the page is once opened with ?log=<key> in this browser (?log=off ends it). Nobody else's playing is recorded or sent. api/log.ts takes the lines in, tools/log.ts fetches them.
type Event_ = Record<string, unknown> & { t: number; type: string }; type Batch = { id: string; events: Event_[] };
/** What is on the page now. */
export type Now = { track: string; trackId: string; sound: string; pos: number; playing: boolean; rate: number };
const OWNER = 'log-key', BOX = 'log:', EVERY = 60_000, OLD = 10 * 60_000, MOST = 400;
{ const u = new URL(location.href), k = u.searchParams.get('log'); if (k !== null) { u.searchParams.delete('log'); history.replaceState(null, '', u); if (k === 'off') localStorage.removeItem(OWNER); else if (k) localStorage.setItem(OWNER, k); } }
const key = localStorage.getItem(OWNER), s = Math.random().toString(36).slice(2, 12); let now: (() => Now) | null = null, q: Event_[] = [], batch: Batch | null = null, sent = 0, sending = false, dirty = false, refused = false;
const beat = { notes: 0, lo: 127, hi: 0, vel: 0, input: false };
/** Write one line. `at` is when it happened, on the page's clock, if that was earlier. */
export function log(type: string, data: Record<string, unknown> = {}, at = performance.now()) {
  if (!key) return; const n = now?.(); q.push({ t: Math.round(Date.now() - (performance.now() - at)), s, src: 'tine', type, ...(n ? { track: n.track, trackId: n.trackId, pos: +Math.max(0, n.pos - (n.playing ? (performance.now() - at) / 1000 * n.rate : 0)).toFixed(3) } : {}), ...data }); dirty = true;
  if (type === 'note') { const k = data.n as number; beat.notes++; beat.vel += data.v as number; beat.lo = Math.min(beat.lo, k); beat.hi = Math.max(beat.hi, k); } if (q.length >= MOST) void send();
}
/** Whatever has not arrived stays in this browser, and a later visit sends it. */
const save = () => { if (!dirty) return; dirty = false; try { if (q.length || batch) localStorage.setItem(BOX + s, JSON.stringify({ at: Date.now(), batch, q })); else localStorage.removeItem(BOX + s); } catch { /* full: it is still in memory */ } };
async function post(b: Batch, leaving = false) { try { const r = await fetch(new URL('/api/log', location.origin), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(b), keepalive: leaving, signal: leaving ? undefined : AbortSignal.timeout(15000) }); if (r.status === 401) refused = true; return r.ok || r.status === 400 || r.status === 413; } catch { return false; } }
async function send(leaving = false) {
  if (refused || sending && !leaving) return; if (!batch && q.length) { batch = { id: `${s}-${sent++}`, events: q.splice(0, MOST) }; dirty = true; } save(); if (!batch) return;
  const b = batch; sending = true; const ok = await post(b, leaving); sending = false; if (ok && batch === b) { batch = null; dirty = true; save(); if (q.length >= MOST) void send(); }
}
/** Send what earlier visits could not. The same lines always go under the same name, so nothing is stored twice. */
async function leftovers() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(BOX) && k !== BOX + s) try { const b = JSON.parse(localStorage.getItem(k)!) as { at: number; batch: Batch | null; q: Event_[] }; if (Date.now() - b.at < OLD) continue; let ok = !b.batch || await post(b.batch); for (let n = 0; ok && n < b.q.length; n += MOST) ok = await post({ id: `${k.slice(BOX.length)}-rest${n}`, events: b.q.slice(n, n + MOST) }); if (ok) localStorage.removeItem(k); else return; } catch { localStorage.removeItem(k); }
}
const about = (t: HTMLElement) => { const n = t.closest<HTMLElement>('button,a,[role=slider],select,input,label,summary,canvas,[id]') ?? t; return { tag: n.tagName.toLowerCase(), id: n.id || undefined, text: (n.getAttribute('aria-label') || n.title || n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined }; };
const typing = (t: HTMLElement) => !!t.matches?.('textarea,input:not([type=range],[type=checkbox])');
/** Start writing. `state` is asked for with every line; `known` says whether a key does something here. */
export function record(state: () => Now, known: (e: KeyboardEvent) => boolean) {
  if (!key) return; now = state; log('open', { url: location.pathname + location.search, sound: state().sound, w: innerWidth, h: innerHeight, day: document.body.classList.contains('day') }); void leftovers();
  const on = (w: EventTarget, type: string, f: (e: never) => void) => w.addEventListener(type, f as EventListener, { capture: true, passive: true });
  on(window, 'click', (e: MouseEvent) => log('click', about(e.target as HTMLElement)));
  on(window, 'keydown', (e: KeyboardEvent) => { beat.input = true; if (e.repeat || /^(Meta|Shift|Control|Alt|CapsLock)$/.test(e.key)) return; const into = typing(e.target as HTMLElement); if (into && !/^(Enter|Escape|Tab|Arrow)/.test(e.key)) return; log('key', { key: e.key.length === 1 ? e.key.toLowerCase() : e.key, mods: ['Meta', 'Control', 'Alt', 'Shift'].filter(m => e.getModifierState(m)).join('+') || undefined, known: into || e.metaKey || e.ctrlKey || e.altKey || known(e) ? undefined : false }); });
  on(window, 'change', (e: Event) => { const t = e.target as HTMLInputElement; if (t.type !== 'file') log('set', { id: t.id || undefined, value: t.type === 'checkbox' ? t.checked : t.value }); });
  for (const [dom, name] of [['focus', 'focus'], ['blur', 'blur']]) window.addEventListener(dom, () => log(name)); document.addEventListener('visibilitychange', () => { log(document.hidden ? 'hide' : 'show'); if (document.hidden) void send(true); }); window.addEventListener('pagehide', () => { log('close'); save(); void send(true); });
  let sized = 0; window.addEventListener('resize', () => { clearTimeout(sized); sized = window.setTimeout(() => log('resize', { w: innerWidth, h: innerHeight }), 1000); });
  // Scrolling and turning the piano: one line per gesture.
  let wheel: { n: number; dy: number; on?: string } | null = null, still = 0; on(window, 'wheel', (e: WheelEvent) => { beat.input = true; wheel ??= { n: 0, dy: 0, on: about(e.target as HTMLElement).id }; wheel.n++; wheel.dy += Math.round(e.deltaY); clearTimeout(still); still = window.setTimeout(() => { log('wheel', wheel!); wheel = null; }, 800); });
  let from: [number, number] | null = null; on(window, 'pointerdown', (e: PointerEvent) => { beat.input = true; from = [e.clientX, e.clientY]; }); on(window, 'pointerup', (e: PointerEvent) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) log('drag', { on: about(e.target as HTMLElement).id, dx: Math.round(e.clientX - from[0]), dy: Math.round(e.clientY - from[1]) }); from = null; });
  // The song is watched rather than told: playing, jumping, another song, piano or speed.
  let was = state(), at = performance.now(), began = at, told = 0;
  const watch = () => {
    const n = state(), t = performance.now(), ahead = was.playing ? (t - at) / 1000 * was.rate : 0; if (n.trackId !== was.trackId) log('track', { from: was.trackId }); else if (Math.abs(n.pos - was.pos - ahead) > 0.6) log('seek', { from: +(was.pos + ahead).toFixed(2), to: +n.pos.toFixed(2) });
    if (n.sound !== was.sound) log('sound', { sound: n.sound }); if (n.rate !== was.rate) log('rate', { rate: n.rate }); if (n.playing !== was.playing) { if (n.playing) { began = t; told = 0; log('play', { rate: n.rate, sound: n.sound }); } else log('pause', { played: +((t - began) / 1000).toFixed(1), reported: +told.toFixed(1) }); } was = n; at = t;
  }; setInterval(watch, 200);
  setInterval(() => { if (document.hidden) return; const n = state(), played = n.playing ? (performance.now() - began) / 1000 - told : undefined; if (played) told += played; log('beat', { playing: n.playing, played: played && +played.toFixed(1), rate: n.rate, sound: n.sound, focused: document.hasFocus(), input: beat.input, notes: beat.notes, ...(beat.notes ? { lo: beat.lo, hi: beat.hi, vel: Math.round(beat.vel / beat.notes) } : {}) }); Object.assign(beat, { notes: 0, lo: 127, hi: 0, vel: 0, input: false }); }, 30000);
  setInterval(save, 2000); setInterval(() => void send(), EVERY); setInterval(() => void leftovers(), OLD);
}
