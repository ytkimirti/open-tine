// What is done here, kept to learn from later: every note from a real piano, every key, click and jump, where the pointer went, and what went wrong. How well the page runs is
// added by src/measure.ts. It is written for everyone who opens the page (?log=off ends it in this browser, ?log=on starts it again, ?who=name says whose browser this is).
// api/log.ts takes the lines in, tools/log.ts fetches them and tools/report.ts sums them up.
type Event_ = Record<string, unknown> & { t: number; type: string }; type Batch = { id: string; events: Event_[] };
/** What is on the page now. */
export type Now = { track: string; trackId: string; sound: string; pos: number; playing: boolean; rate: number; view: string };
const BOX = 'log:', EVERY = 60_000, OLD = 10 * 60_000, MOST = 400;
{ const u = new URL(location.href), k = u.searchParams.get('log'), w = u.searchParams.get('who'); if (k !== null || w !== null) { u.searchParams.delete('log'); u.searchParams.delete('who'); history.replaceState(null, '', u); if (k === 'off' || k === 'on') localStorage.setItem('log', k); if (w) localStorage.setItem('who', w.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 30)); } }
/** Browsers run by a script are left out unless they ask for it, or tests would drown the people. */
const choice = localStorage.getItem('log'); let on = choice === 'on' || choice !== 'off' && !navigator.webdriver; export const recording = () => on;
/** The owner's browsers have had a key from the time when nobody else was recorded. */
const who = localStorage.getItem('who') || (localStorage.getItem('log-key') ? 'owner' : Math.random().toString(36).slice(2, 8)); if (on) localStorage.setItem('who', who);
const s = Math.random().toString(36).slice(2, 12); let now: (() => Now) | null = null, q: Event_[] = [], batch: Batch | null = null, sent = 0, sending = false, dirty = false;
const beat = { notes: 0, lo: 127, hi: 0, vel: 0, input: false };
/** Write one line. `at` is when it happened, on the page's clock, if that was earlier. */
export function log(type: string, data: Record<string, unknown> = {}, at = performance.now()) {
  if (!on) return; const n = now?.(), small = type === 'note' || type === 'pedal' || type === 'midi'; q.push({ t: Math.round(Date.now() - (performance.now() - at)), s, who, src: 'tine', type, ...(n ? { track: n.track, trackId: n.trackId, pos: +Math.max(0, n.pos - (n.playing ? (performance.now() - at) / 1000 * n.rate : 0)).toFixed(3), ...(small ? {} : { view: n.view }) } : {}), ...data }); dirty = true;
  if (type === 'note') { const k = data.n as number; beat.notes++; beat.vel += data.v as number; beat.lo = Math.min(beat.lo, k); beat.hi = Math.max(beat.hi, k); } if (q.length >= MOST) void send();
}
/** How long something took that someone may have waited for, from `since` until now. */
export const took = (what: string, since: number, data: Record<string, unknown> = {}) => log('took', { what, ms: Math.round(performance.now() - since), ...data });
/** Whatever has not arrived stays in this browser, and a later visit sends it. */
const save = () => { if (!dirty) return; dirty = false; try { if (q.length || batch) localStorage.setItem(BOX + s, JSON.stringify({ at: Date.now(), batch, q })); else localStorage.removeItem(BOX + s); } catch { /* full: it is still in memory */ } };
/** Nobody takes lines in here, as on a preview or a plain file server: stop, and leave nothing behind. */
const stop = () => { on = false; q = []; batch = null; for (const k of Object.keys(localStorage)) if (k.startsWith(BOX)) localStorage.removeItem(k); };
async function post(b: Batch, leaving = false) { try { const r = await fetch(new URL('/api/log', location.origin), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), keepalive: leaving, signal: leaving ? undefined : AbortSignal.timeout(15000) }); if ([404, 405, 501].includes(r.status)) stop(); return r.ok || r.status === 400 || r.status === 413; } catch { return false; } }
async function send(leaving = false) {
  if (!on || sending && !leaving) return; if (!batch && q.length) { batch = { id: `${s}-${sent++}`, events: q.splice(0, MOST) }; dirty = true; } save(); if (!batch) return;
  const b = batch; sending = true; const ok = await post(b, leaving); sending = false; if (ok && batch === b) { batch = null; dirty = true; save(); if (q.length >= MOST) void send(); }
}
/** Send what earlier visits could not. The same lines always go under the same name, so nothing is stored twice. */
async function leftovers() {
  for (const k of Object.keys(localStorage)) if (on && k.startsWith(BOX) && k !== BOX + s) try { const b = JSON.parse(localStorage.getItem(k)!) as { at: number; batch: Batch | null; q: Event_[] }; if (Date.now() - b.at < OLD) continue; let ok = !b.batch || await post(b.batch); for (let n = 0; ok && n < b.q.length; n += MOST) ok = await post({ id: `${k.slice(BOX.length)}-rest${n}`, events: b.q.slice(n, n + MOST) }); if (ok) localStorage.removeItem(k); else return; } catch { localStorage.removeItem(k); }
}
const CONTROL = 'button,a,[role=slider],select,input,label,summary,canvas';
/** What was touched: the control, or the nearest thing with a name. */
export const about = (t: Element | null) => { const c = t?.closest?.<HTMLElement>(CONTROL), n = c ?? t?.closest?.<HTMLElement>('[id]') ?? t as HTMLElement | null; return n?.tagName ? { tag: n.tagName.toLowerCase(), id: n.id || undefined, text: !c ? undefined : (n.getAttribute('aria-label') || n.title || n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) || undefined } : { tag: 'page' }; };
const typing = (t: HTMLElement) => !!t.matches?.('textarea,input:not([type=range],[type=checkbox])'), place = (e: MouseEvent) => ({ x: +(e.clientX / innerWidth).toFixed(3), y: +(e.clientY / innerHeight).toFixed(3) });
/** Start writing. `state` is asked for with every line; `known` says whether a key does something here. */
export function record(state: () => Now, known: (e: KeyboardEvent) => boolean) {
  if (!on) return; now = state; const visit = 1 + +(localStorage.getItem('visits') ?? 0); localStorage.setItem('visits', String(visit)); log('open', { url: location.pathname + location.search, from: document.referrer || undefined, visit, version: document.querySelector<HTMLMetaElement>('meta[name=version]')?.content, sound: state().sound, w: innerWidth, h: innerHeight, day: document.body.classList.contains('day') }); void leftovers();
  const listen = (w: EventTarget, type: string, f: (e: never) => void) => w.addEventListener(type, f as EventListener, { capture: true, passive: true });
  // `dead`: a click on something that does nothing. x and y are parts of the window.
  listen(window, 'click', (e: PointerEvent) => { const t = e.target as HTMLElement; log('click', { ...about(t), ...place(e), by: e.pointerType || undefined, dead: t.closest?.(CONTROL) ? undefined : true }); });
  listen(window, 'keydown', (e: KeyboardEvent) => { beat.input = true; if (e.repeat || /^(Meta|Shift|Control|Alt|CapsLock)$/.test(e.key)) return; const into = typing(e.target as HTMLElement); if (into && !/^(Enter|Escape|Tab|Arrow)/.test(e.key)) return; log('key', { key: e.key.length === 1 ? e.key.toLowerCase() : e.key, mods: ['Meta', 'Control', 'Alt', 'Shift'].filter(m => e.getModifierState(m)).join('+') || undefined, known: into || e.metaKey || e.ctrlKey || e.altKey || known(e) ? undefined : false }); });
  listen(window, 'change', (e: Event) => { const t = e.target as HTMLInputElement; if (t.type !== 'file') log('set', { id: t.id || t.getAttribute('aria-label') || undefined, value: t.type === 'checkbox' ? t.checked : t.value }); });
  for (const name of ['focus', 'blur']) window.addEventListener(name, () => log(name)); document.addEventListener('visibilitychange', () => { log(document.hidden ? 'hide' : 'show'); if (document.hidden) void send(true); }); window.addEventListener('pagehide', () => { log('close'); save(); void send(true); }); document.addEventListener('fullscreenchange', () => log('fullscreen', { on: !!document.fullscreenElement }));
  let sized = 0; window.addEventListener('resize', () => { clearTimeout(sized); sized = window.setTimeout(() => log('resize', { w: innerWidth, h: innerHeight }), 1000); });
  // What went wrong. The same thing over and over is written down once.
  const told = new Set<string>(), wrong = (what: unknown, via: string) => { const e = what as Error | undefined, text = String(e?.message ?? what).slice(0, 300); if (told.size > 40 || told.has(text)) return; told.add(text); log('error', { text, via, stack: e?.stack?.slice(0, 900) }); };
  window.addEventListener('error', e => wrong(e.error ?? e.message, 'error')); window.addEventListener('unhandledrejection', e => wrong(e.reason, 'promise')); { const say = console.error; console.error = (...a: unknown[]) => { say(...a); wrong(a.find(x => x instanceof Error) ?? a.map(String).join(' '), 'console'); }; } for (const name of ['webglcontextlost', 'webglcontextrestored']) listen(window, name, () => log(name));
  // Scrolling and turning the piano: one line per gesture. A knob says where it was left.
  let wheel: { n: number; dy: number; on?: string } | null = null, quiet = 0; listen(window, 'wheel', (e: WheelEvent) => { beat.input = true; const a = about(e.target as HTMLElement); wheel ??= { n: 0, dy: 0, on: a.id ?? a.text }; wheel.n++; wheel.dy += Math.round(e.deltaY); clearTimeout(quiet); quiet = window.setTimeout(() => { log('wheel', wheel!); wheel = null; }, 800); });
  let from: [number, number, number] | null = null; listen(window, 'pointerdown', (e: PointerEvent) => { beat.input = true; from = [e.clientX, e.clientY, performance.now()]; }); listen(window, 'pointerup', (e: PointerEvent) => {
    const t = e.target as HTMLElement, a = about(t), knob = t.closest?.('.knob'); if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) { log('drag', { on: a.id ?? a.text, ...place(e), dx: Math.round(e.clientX - from[0]), dy: Math.round(e.clientY - from[1]), ms: Math.round(performance.now() - from[2]), by: e.pointerType }); if (knob) log('set', { id: a.text, value: knob.getAttribute('aria-valuetext') }); } from = null;
  });
  // Where the pointer went, twice a second while it moves: [ms before the line, x, y], in thousandths of the window.
  let path: [number, number, number][] = [], stepped = 0; listen(window, 'pointermove', (e: PointerEvent) => { const t = performance.now(); if (t - stepped < 500) return; stepped = t; path.push([t, Math.round(e.clientX / innerWidth * 1000), Math.round(e.clientY / innerHeight * 1000)]); });
  // The song is watched rather than told: playing, jumping, another song, piano or speed.
  let was = state(), at = performance.now(), began = at, counted = 0;
  const watch = () => {
    const n = state(), t = performance.now(), ahead = was.playing ? (t - at) / 1000 * was.rate : 0; if (n.trackId !== was.trackId) log('track', { from: was.trackId }); else if (Math.abs(n.pos - was.pos - ahead) > 0.6) log('seek', { from: +(was.pos + ahead).toFixed(2), to: +n.pos.toFixed(2) });
    if (n.view !== was.view) log('view', { from: was.view }); if (n.sound !== was.sound) log('sound', { sound: n.sound }); if (n.rate !== was.rate) log('rate', { rate: n.rate }); if (n.playing !== was.playing) { if (n.playing) { began = t; counted = 0; log('play', { rate: n.rate, sound: n.sound }); } else log('pause', { played: +((t - began) / 1000).toFixed(1), reported: +counted.toFixed(1) }); } was = n; at = t;
  }; setInterval(watch, 200);
  setInterval(() => {
    if (path.length) { const t = performance.now(); log('path', { p: path.map(([m, x, y]) => [Math.round(t - m), x, y]) }); path = []; } if (document.hidden) return; const n = state(), played = n.playing ? (performance.now() - began) / 1000 - counted : undefined; if (played) counted += played;
    log('beat', { playing: n.playing, played: played && +played.toFixed(1), rate: n.rate, sound: n.sound, focused: document.hasFocus(), input: beat.input, notes: beat.notes, ...(beat.notes ? { lo: beat.lo, hi: beat.hi, vel: Math.round(beat.vel / beat.notes) } : {}) }); Object.assign(beat, { notes: 0, lo: 127, hi: 0, vel: 0, input: false });
  }, 30000);
  setInterval(save, 2000); setInterval(() => void send(), EVERY); setInterval(() => void leftovers(), OLD);
}
