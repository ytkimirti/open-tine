// The page: one set of controls for four pianos. The one you see is `now`; the others are built while nothing else goes on, and wait.
import { EXTRAS, type Extras } from './audio/extras.ts'; import type { Ev, Voicing } from './audio/engine.ts'; import type { Rig } from './audio/fx.ts'; import { hosted } from './audio/hosted.ts'; import { events, parse } from './music/midi.ts'; import raw from './music/pieces.json';
import { FIRST as LAMP, LOOKS } from './scene/looks.ts'; import type * as Instrument from './instrument.ts'; import type { Finish } from './scene/piano.ts'; import { noteName } from './palette.ts'; import { fetchSound, family, forgetSound, SOUNDS, type Kind, type Pick } from './match/sounds.ts'; import { rooms } from './match/rooms.ts'; import { fileAt } from './files.ts'; import { first, WORDS } from './first.ts'; import { pieces as inPieces } from './scene/slices.ts'; import { scrolling } from './scroll.ts'; import { FASTEST, known, shortcuts, SLOWEST } from './shortcuts.ts'; import { Keyboard } from './keyboard.ts'; import { log, record, took } from './usage.ts'; import { mark as reached, Meter } from './measure.ts'; import { arrived, IDS, isMan, MEN, seated, type Id } from './scene/men/who.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, body = document.body, q = new URLSearchParams(location.search);
/** `own`: the sound that was matched to this very performance. `events` are fetched when a transcribed song is chosen. */
type Piece = { id: string; title: string; by: string; group: string; rig: Partial<Rig>; length: number; events: Ev[] | null; own?: string; hands?: string[] };
const pieces: Piece[] = raw.map(p => ({ id: p.id, title: p.title, by: p.by, length: p.length, group: 'Setlist', hands: ['string', 'tine', 'reed'], rig: p.rig as Partial<Rig>, events: p.ev.map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key, v: v / 127 })) }));
const still = q.has('still'), audible = !hosted && 'AudioWorkletNode' in window;

// The pianos
type Piano = (typeof Instrument.make extends (...a: never[]) => Generator<void, infer T> ? T : never) & { of: typeof Instrument };
const NAMES: Record<Kind, string> = { string: 'Grand piano', upright: 'Upright piano', tine: 'Rhodes', reed: 'Wurlitzer' };
const CODE: Record<Kind, () => Promise<typeof Instrument>> = { tine: () => import('./kinds/tine.ts'), reed: () => import('./kinds/reed.ts'), string: () => import('./kinds/string.ts'), upright: () => import('./kinds/upright.ts') };
const built = new Map<Kind, Promise<Piano>>(), here = new Map<Kind, Piano>(); let hurry = false; const haste = (on: boolean) => { hurry = on; for (const n of here.values()) n.of.hold(on); }; /** A bit of time between two pieces of work: soon while someone waits for a piano, else whenever the page has nothing to do. */
const rest = async () => { while (holding && !hurry) await new Promise(r => setTimeout(r, 150)); await new Promise<void>(r => { if (hurry || !window.requestIdleCallback) setTimeout(() => requestAnimationFrame(() => r()), hurry ? 0 : 30); else requestIdleCallback(() => r(), { timeout: 400 }); }); };
/** Let whatever has arrived meanwhile have its turn, and go on at once. */
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Get a piano ready. The first time that means fetching and building it, in small steps so that the one on the page plays on. */
function bring(k: Kind, ctx: AudioContext | null = null, first = false) {
  let w = built.get(k); if (!w) built.set(k, w = (async () => {
    const began = performance.now(), of = await CODE[k](); await (of as { ready?: () => Promise<void> }).ready?.(); const room = document.querySelector<HTMLTemplateElement>('#room')!.content.firstElementChild!.cloneNode(true) as HTMLElement, graph = $<HTMLCanvasElement>('graphs').appendChild(document.createElement('canvas')), one = <T extends Element>(c: string) => room.querySelector<T>('.' + c)!; graph.hidden = true; graph.setAttribute('aria-label', 'The force of the blow, the movement and the sound over time. Drag to scrub.'); one('stage').setAttribute('aria-label', `3D ${NAMES[k]}. Drag to orbit, scroll to zoom, click the keys to play.`); document.querySelector('main')!.prepend(room);
    const n: Piano = Object.assign(await inPieces(of.make({ room, stage: one('stage'), pickup: one('pickup'), graph, labels: one('labels') }, ctx), () => first ? 60 : hurry ? 24 : 7, first ? breathe : rest), { of }); n.mine = hosted; here.set(k, n); of.hold(hurry); wire(n); took('build', began, { piano: k, first }); return n;
  })()); w.catch(() => built.delete(k)); return w;
}
/** What the address asks for. src/early.ts has already sent for the files. */
const { sound: SOUND0, kind: KIND0, piece: PIECE0 } = first(q, hosted, id => SOUNDS.find(s => s.id === id)?.kind);
// The sound gets ready while the piano is still being built: its room is worked out by other threads.
const ear = audible && !still ? new AudioContext({ latencyHint: 'interactive' }) : null; void ear?.suspend().catch(() => {}); void ear?.audioWorklet.addModule(fileAt(`${{ string: 'string/', upright: 'string/', reed: 'reed/', tine: '' }[KIND0]}worklet.js`)).catch(() => {}); if (ear && SOUND0) void fetchSound(SOUND0).then(s => rooms().get(s, ear.sampleRate)).catch(() => {});
let now = await bring(KIND0, ear, true).catch(e => { $('cover').textContent = /webgl/i.test(String(e)) ? 'This browser could not start 3D graphics, which the piano needs.' : 'The piano could not be loaded. Check your connection, then reload the page.'; $('cover').classList.add('failed'); throw e; }), { p, stage, pickup, action, hands, man } = now, { FACTORY, FINISHES, HOME, KEYS, KIND, LOW, REED, STRING, VIEWS, flat } = now.of, view = 'piano', index = 0, toastTimer = 0;
reached('built'); now.at.room.classList.add('on'); now.at.graph.hidden = false; body.dataset.piano = KIND; hands.want = localStorage.getItem('hands') !== 'off'; man.want = localStorage.getItem('pianist') !== 'off';
/** Who was picked to sit at the piano, or nothing: then it is whoever the song belongs to. Of those nobody made yet the page does not speak. */
let picked = [q.get('pianist'), localStorage.getItem('sitter')].find(isMan) ?? ''; const men = IDS.filter(arrived), sitter = (s: Piece | undefined = pieces[index]): Id => seated({ title: s?.title, by: s?.by, album: s?.group }, picked);
/** He is to sit at this piano. One that nobody looks at lets go of the last one at once; at the one you see he stays until the next has come. */
const seat = (n: Piano) => { const who = sitter(); n.man.sit(who); if (n !== now && n.man.now && n.man.now.who !== who) n.man.clear(); };
/** When no music plays and nothing else goes on, he is made ready at the other pianos too, so that he is there at once when one of them is asked for. */
let spreads = 0; const spread = async () => { const me = ++spreads; await new Promise(r => setTimeout(r, 5000)); for (const n of here.values()) { while ((picking || waiting || p.playing) && me === spreads) await new Promise(r => setTimeout(r, 500)); await rest(); if (me !== spreads) return; if (n !== now && warmed.has(n) && man.want && hands.want) await n.man.ready().catch(() => {}); } };
/** He sits down at a piano that waits out of sight, for it is about to be asked for. One that is not built yet will see to that itself. */
const wait = (k: Kind, who: Id) => { const n = here.get(k); if (!man.want || !hands.want) return; if (!n || !warmed.has(n)) return man.ask(who); n.man.sit(who); if (n.man.now?.who === who) return; if (n.man.now) n.man.clear(); void n.man.ready().catch(() => {}); };
/** Towards the end of a song whoever plays the next one is got ready, so that he is there with its first note. */
const after = () => { const s = pieces[index + 1], soon = !!s && !waiting && p.length - p.position < 25 && man.want && hands.want, fit = soon && s.own ? home(SOUNDS.find(x => x.id === s.own)!.kind) : KIND; if (soon && fit !== KIND) wait(fit, sitter(s)); man.expect(soon && fit === KIND ? sitter(s) : null); };
/** Under the three choices: who it is. `you hear` is there where somebody else made the record. */
function showMen() {
  const who = sitter(), s = pieces[index]; for (const b of $('men').querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.man === picked)); document.querySelector('button[data-who=man]')!.textContent = men.length > 1 ? 'Pianist' : MEN[men[0]].name;
  const other = men.length > 1 && !!s?.own && MEN[who].name !== s.by; $('hear').hidden = !other; if (other) $('hear').textContent = `${MEN[who].name} at the piano. You hear ${s.by}.`;
}
for (const e of document.querySelectorAll<HTMLElement>('[data-of]')) e.hidden = !men.includes(e.dataset.of as Id);
for (const id of men.length > 1 ? ['', ...men] as const : []) { const b = document.createElement('button'); b.textContent = id ? MEN[id].name : 'By song'; b.dataset.man = id; b.onclick = () => { picked = id; if (id) localStorage.setItem('sitter', id); else localStorage.removeItem('sitter'); for (const n of here.values()) seat(n); showMen(); address(now.tuned); void spread(); stage.wake(1); }; $('men').append(b); }
const showHands = () => { showMen(); $('men').hidden = men.length < 2; $('players').hidden = !hands.track; $('look').dataset.who = !hands.track || !hands.want ? 'none' : man.want ? 'man' : 'hands'; const who = !hands.want ? 'none' : man.want ? 'man' : 'hands'; document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === who))); stage.wake(1); };
document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => { b.onclick = () => { const who = b.dataset.who; hands.want = who !== 'none'; if (hands.want) man.want = who === 'man'; localStorage.setItem('hands', hands.want ? 'on' : 'off'); localStorage.setItem('pianist', man.want ? 'on' : 'off'); showHands(); }; });
/** Whether the notes of a song come down onto the keys. Learn shows them anyway, for it is made of them. */
const showNotes = (on: boolean) => { stage.fall.want = on; for (const b of document.querySelectorAll<HTMLElement>('[data-notes]')) b.setAttribute('aria-pressed', String(b.dataset.notes === (on ? 'on' : 'off'))); stage.wake(1); }, setNotes = (on: boolean) => { localStorage.setItem('notes', on ? 'on' : 'off'); showNotes(on); };
$('fallen').hidden = hosted; showNotes(hosted || localStorage.getItem('notes') !== 'off'); document.querySelectorAll<HTMLElement>('[data-notes]').forEach(b => { b.onclick = () => setNotes(b.dataset.notes === 'on'); });
const toast = (s: string, ms = 3200) => { log('toast', { text: s }); $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { $('toast').hidden = true; }, ms); };
const fill = (r: HTMLInputElement) => r.style.setProperty('--f', `${(+r.value - +r.min) / (+r.max - +r.min) * 100}%`);
document.querySelectorAll<HTMLInputElement>('input[type=range]').forEach(r => { fill(r); r.addEventListener('input', () => fill(r)); });
const slide = (id: string, v: number) => { const r = $<HTMLInputElement>(id); r.value = String(v); fill(r); };
const press = (id: string, on: boolean) => $(id).setAttribute('aria-pressed', String(on));

// An app's own browser can push the page down under its bar, which cuts as much off at the bottom. Keep the controls in the part that shows.
const seen = window.visualViewport, cut = () => { if (!seen || seen.scale > 1.01) return; const low = document.querySelector('footer')!.getBoundingClientRect().bottom - seen.offsetTop - seen.height; document.documentElement.style.setProperty('--cut', `${Math.max(0, Math.round(low), -Math.round(scrollY))}px`); };
// The two sizes change one after the other, so look again when things have settled.
let later = 0; const recut = () => { cut(); clearTimeout(later); later = window.setTimeout(cut, 350); };
recut(); for (const e of ['scroll', 'resize', 'load', 'pageshow']) { addEventListener(e, recut); seen?.addEventListener(e, recut); } new ResizeObserver(recut).observe(document.documentElement);

// Views
function go(v: string) {
  if (!['piano', 'action', 'pickup'].includes(v)) v = 'piano'; if (v === view) { if (v === 'piano') camera('hero'); return; }
  view = v; body.dataset.view = v; document.querySelectorAll<HTMLElement>('nav [data-go]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.go === v))); if (v === 'piano') { action.leave(); stage.go(stage.view); } else { action.enter(v === 'pickup'); facts(); } stage.wake(1);
}
document.querySelectorAll<HTMLElement>('nav [data-go]').forEach(b => { b.onclick = () => go(b.dataset.go!); }); $('brand').onclick = () => go('piano');
/** What a case looks like as a dot in the list. */
const PAINT: Record<Kind, Record<string, string>> = { tine: { smoke: 'linear-gradient(135deg,#8d8a90,#3a383c)', black: '#1b1a1d', champagne: '#c9a566', red: '#96182a', blue: '#1c4a92', green: '#14705a' }, reed: { black: '#1b1a1d', beige: '#c9b48c', red: '#a3161a', green: '#1d4a33', white: '#dcd9d0' }, string: { ebony: '#262426', black: 'linear-gradient(135deg,#7b7980,#09090a 45%)', walnut: '#70432a', cream: '#e6d9bd', tomato: '#b8321f', teal: '#1b6a66' }, upright: { dark: 'linear-gradient(135deg,#6b4a36,#1d1411 60%)', black: '#1b1a1d', walnut: '#70432a', cream: '#e6d9bd', tomato: '#b8321f', teal: '#1b6a66' } };
const button = (text: string, onclick: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = onclick; return b; }, only = (box: string, on: (b: HTMLElement) => boolean) => $(box).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(on(b))));
function camera(name: string) { if (view === 'piano') stage.go(name); else { stage.view = name; go('piano'); } slide('explode', name === 'exploded' ? 100 : 0); }
/** The two buttons for reading a song, the keys from above and the roll: a second press goes back to where the camera was. */
let before: { n: Piano; spot: Piano['stage']['spot'] } | null = null; const special = (v?: string) => v === 'top' || v === 'learn' || v === 'film', turn = (to: 'top' | 'learn' | 'film') => {
  if (aim() !== to) { if (!special(aim())) before = view === 'piano' ? { n: now, spot: stage.spot } : null; return camera(to); }
  const b = before; before = null; if (b?.n === now) stage.restore(b.spot); else camera(b?.spot.untouched && b.spot.view in VIEWS && !special(b.spot.view) ? b.spot.view : 'hero'); slide('explode', (b?.n === now ? b.spot.l[0] : 0) * 100);
}, topView = () => turn('top'), cinema = () => { if (!hosted) turn('film'); }; $('topView').onclick = topView; $('learn').onclick = () => turn('learn'); $('learn').hidden = $('cinema').hidden = hosted; $('cinema').onclick = cinema;
/** The camera in use, or nothing once it was moved by hand. */
const aim = () => view === 'piano' && stage.untouched ? stage.view : ''; let aimed: string | null = null; const showAim = () => { const a = aim(); if (a === aimed) return; aimed = a; press('topView', a === 'top'); press('learn', a === 'learn'); press('cinema', a === 'film'); body.classList.toggle('cinema', a === 'film'); for (const box of ['cameras', 'closeups']) only(box, b => b.dataset.camera === a); };
/** The few worth a button. The others are still there for a link: ?camera= and a name from VIEWS. */
const CAMERAS = { hero: 'Whole', hands: 'Hands', inside: 'Inside', pianist: 'Pianist' };
/** The cameras and covers this piano has. */
function looks() {
  for (const [box, all] of [['cameras', Object.entries(CAMERAS)], ['closeups', Object.entries(VIEWS).filter(([, v]) => v.shot).map(([k, v]) => [k, v.name])]] as const) $(box).replaceChildren(...all.map(([k, name]) => { const b = button(name, () => camera(k)); b.dataset.camera = k; return b; })); aimed = null; showAim(); slide('explode', stage.shape[0] * 100);
  const off = button(STRING || REED ? 'Lid off' : 'Cover off', () => { off.setAttribute('aria-pressed', String(stage.toggleCover())); stage.reshadow(); }); off.setAttribute('aria-pressed', String(stage.coverOff));
  $('finishes').replaceChildren(...Object.entries(FINISHES).map(([k, v]) => { const b = button('', () => { stage.piano.finish(now.finish = k as Finish); only('finishes', x => x === b || x === off && stage.coverOff); stage.reshadow(); }); b.className = 'dot'; b.title = v; b.setAttribute('aria-label', v); b.setAttribute('aria-pressed', String(k === now.finish)); b.style.setProperty('--paint', PAINT[KIND][k]); return b; }), off);
}
$<HTMLInputElement>('explode').oninput = e => stage.setShape(0, +(e.target as HTMLInputElement).value / 100);
const stripes = (on: boolean) => { stage.rainbow = on; press('rainbow', on); stage.wake(1.5); }; stripes(localStorage.getItem('rainbow') === 'on'); $('rainbow').onclick = () => { stripes(!stage.rainbow); localStorage.setItem('rainbow', stage.rainbow ? 'on' : 'off'); };
/** Which light the piano stands in, one for near and far. In daylight the page is light too. */
let light = LAMP, dark = LAMP; const lit = (name: string, keep = true, now = false) => { light = name in LOOKS ? name : LAMP; const d = !!LOOKS[light].day; if (!d) dark = light; body.classList.toggle('day', d); for (const n of here.values()) n.of.setDay(d); stage.setLight(light, now); press('lights', d); for (const b of document.querySelectorAll<HTMLElement>('[data-light]')) b.setAttribute('aria-pressed', String(b.dataset.light === light)); if (keep) localStorage.setItem('light', light); };
for (const [id, l] of Object.entries(LOOKS)) { const b = document.createElement('button'); b.dataset.light = id; b.textContent = l.name; b.title = l.say; b.onclick = () => lit(id); $('moods').append(b); } $('lights').onclick = () => lit(light === 'day' ? dark : 'day'); lit(localStorage.getItem('light') ?? LAMP, false, true);

// The panels: one at a time. All but the sound and the view close when something else is touched.
/** Whether notes played by hand skip the slow start some recorded rooms give them. Only offered where there is one. */
const instant = (on = localStorage.getItem('instant') !== 'off') => { if (p.instant !== on) p.setInstant(on); press('instant', on); $('instant').hidden = hosted || !(p.sound && 'bloom' in p.sound && p.sound.bloom); }; $('instant').onclick = () => { localStorage.setItem('instant', p.instant ? 'off' : 'on'); instant(); };
const PANELS = { pieces: 'library', instruments: 'instrument', look: 'lookButton', rig: 'rigButton', more: 'moreButton' }, panel = (id: string | null) => { for (const [k, b] of Object.entries(PANELS)) { $(k).hidden = k !== id; $(b).setAttribute('aria-expanded', String(k === id)); } wakeUp(); if (id === 'more') instant(); if (!id) return (document.activeElement as HTMLElement | null)?.blur(); const o = $(id), find = o.querySelector<HTMLInputElement>('.find'); if (!find) return; find.value = ''; point(id); if (id === 'pieces') list(); else instruments();
  o.style.setProperty('--at', `${Math.max(14, Math.min($(PANELS[id as keyof typeof PANELS]).getBoundingClientRect().left, innerWidth - o.offsetWidth - 14))}px`); o.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); if (!matchMedia('(pointer:coarse)').matches) find.focus({ preventScroll: true }); }, opened = () => Object.keys(PANELS).find(k => !$(k).hidden);
for (const [k, b] of Object.entries(PANELS)) $(b).onclick = () => panel($(k).hidden ? k : null);
/** What can be picked in a list, top to bottom, and the mark on the one that Enter picks. */
const rows = (id: string) => [...$(id).querySelectorAll<HTMLElement>('.list button,#import')], point = (id: string, b?: HTMLElement, scroll = true) => { for (const r of rows(id)) r.classList.toggle('here', r === b); const f = $(id).querySelector('.find')!; if (b) f.setAttribute('aria-activedescendant', b.id); else f.removeAttribute('aria-activedescendant'); if (b && scroll) b.scrollIntoView({ block: 'nearest' }); };
/** Fill a list anew with the mark left on the same thing. */
const refill = (id: string, all: HTMLElement[]) => { const was = $(id).querySelector('.here')?.id; $(id).querySelector('.list')!.replaceChildren(...all.length ? all : [nothing()]); const b = was && rows(id).find(r => r.id === was); if (b) point(id, b, false); };
/** Whether every word looked for is in there somewhere, whatever its accents and apostrophes. */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’‘“”"]/g, '').toLowerCase(), sought = (id: string) => plain($(id).querySelector<HTMLInputElement>('.find')!.value).split(/[\s,]+/).filter(Boolean), fits = (words: string[], ...text: string[]) => { const t = plain(text.join(' ')); return words.every(w => t.includes(w)); };
for (const id of ['pieces', 'instruments']) { const f = $(id).querySelector<HTMLInputElement>('.find')!; const show = () => { point(id); if (id === 'pieces') list(); else instruments(); $(id).querySelector('.list')!.scrollTop = 0; if (f.value.trim()) reach($(id).querySelector<HTMLElement>('.list button') ?? undefined); /* the first one found is likely the one */ };
  let soon: ReturnType<typeof setTimeout> | undefined; /** Go to a row, and fetch what it needs once you stay there. */ const reach = (b?: HTMLElement) => { point(id, b); clearTimeout(soon); if (b) soon = setTimeout(() => b.dispatchEvent(new PointerEvent('pointerenter')), 120); };
  const step = (by: number) => { const all = rows(id), n = all.length, on = all.findIndex(b => b.classList.contains('here')), from = on >= 0 ? on : all.findIndex(b => b.getAttribute('aria-current') === 'true'); if (n) reach(all[Math.abs(by) > 1 ? Math.max(0, Math.min(n - 1, from + by)) : from < 0 ? by > 0 ? 0 : n - 1 : (from + by + n) % n]); };
  f.oninput = show; $(id).onkeydown = e => {
    if (e.isComposing || e.metaKey || e.altKey) return; const by = e.ctrlKey ? { n: 1, p: -1 }[e.key] : { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8, Tab: e.shiftKey ? -1 : 1 }[e.key], side = !f.value && !e.ctrlKey && id === 'instruments' ? { ArrowLeft: -1, ArrowRight: 1 }[e.key] : undefined;
    if (by) step(by); else if (side) { const k = KINDS.indexOf(coming?.k ?? KIND) + side; if (KINDS[k]) void pick(KINDS[k]); } else if (e.key === 'Enter') $(id).querySelector<HTMLElement>('.here')?.click(); else if (e.key === 'Escape') { if (f.value) { f.value = ''; show(); } else panel(null); } else return; e.preventDefault(); e.stopPropagation();
  };
  // The mouse moves the same mark, but only when it really moves and not when the list scrolls under it.
  let x = -1, y = -1; $(id).addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.clientX === x && e.clientY === y) return; x = e.clientX; y = e.clientY; const b = (e.target as HTMLElement).closest<HTMLElement>('.list button,#import'); if (b && !b.classList.contains('here')) point(id, b, false); });
}
window.addEventListener('pointerdown', e => { const o = opened(), t = e.target as HTMLElement; if (o && !t.closest(`.pop,#${PANELS[o as keyof typeof PANELS]}`) && !((o === 'rig' || o === 'look') && t.closest('main'))) panel(null); }, { capture: true });
// While a song plays and the mouse rests, there is only the piano. The mouse never leaves a button focused, so Space always plays or pauses.
let moved = performance.now(), holding = false, listened = 0; const at = [0, 0], wakeUp = () => { moved = performance.now(); body.classList.remove('idle'); };
window.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 3) return; at[0] = e.clientX; at[1] = e.clientY; wakeUp(); }, { capture: true }); window.addEventListener('pointerdown', () => { holding = true; wakeUp(); }, { capture: true }); for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => { holding = false; moved = performance.now(); }, { capture: true }); window.addEventListener('wheel', wakeUp, { capture: true, passive: true });
window.addEventListener('mousedown', e => { if ((e.target as HTMLElement).closest?.('button,.knob')) e.preventDefault(); });
const idle = (now: number) => { if (p.playing || p.heldLive.includes(1)) listened = now; const calm = !busy && now - listened < 4000 && !holding && !opened() && !$<HTMLDialogElement>('info').open; if (!calm) { if (body.classList.contains('idle')) wakeUp(); } else if (now - moved > (stage.filming ? 1300 : 2600)) body.classList.add('idle'); };

// Playing by hand
function wire(n: Piano) {
  const { stage, pickup, p, action, of: { REED } } = n, el = stage.canvas; scrolling(el, stage, p, () => n === now && !waiting, () => { void play(false); }); new ResizeObserver(() => { if (n === now) stage.resize(); }).observe(el);
  el.addEventListener('pointermove', e => { if (!e.buttons && !pickup.over) el.style.cursor = ''; });
  pickup.onvoice = () => { for (const k of knobs) k.draw!(); }; action.onchange = facts; p.onend = over; p.onsettings = () => redraw(); p.onother = () => { void pick(REED ? 'tine' : 'reed'); };
}
// The computer's keys, and a real piano
const slower = $<HTMLButtonElement>('speed'), tempo = (v: number, say = false) => { p.setRate(v); for (const k of knobs) k.draw!(); slower.hidden = v === 1; slower.textContent = `${Math.round(v * 100)}%`; if (!hosted) localStorage.setItem('rate', String(v)); if (say) toast(`Speed ${slower.textContent}`, 1200); }; slower.onclick = () => tempo(1);
shortcuts({ player: () => p, toggle: () => { wakeUp(); void toggle(); }, speed: v => tempo(v, true), escape: () => { if (!opened() && view !== 'piano') go('piano'); panel(null); }, top: topView, film: cinema, full: () => { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }, notes: () => { if (hosted) return; if (stage.filming) { stage.notes = !stage.notes; stage.wake(1); toast(`Falling notes ${stage.notes ? 'on' : 'off'}`, 1200); return; } setNotes(!stage.fall.want); toast(`Falling notes ${stage.fall.want ? 'on' : 'off'}`, 1200); }, light: () => { const all = Object.keys(LOOKS); lit(all[(all.indexOf(light) + 1) % all.length]); toast(LOOKS[light].name, 1200); }, find: panel, busy: () => $<HTMLDialogElement>('info').open, log });
window.addEventListener('keydown', e => { if (e.code === 'Tab') wakeUp(); });
/** Where the pedal of your own piano is. */
let foot = 0;
const keyboard = new Keyboard({ down: (k, v) => { p.down(k, v); if (p.ctx?.state === 'suspended' && !navigator.userActivation?.hasBeenActive) toast('Click anywhere once so the browser lets the piano sound.'); }, up: k => p.up(k), pedal: v => { foot = v; p.sustain(v); }, wheel: v => { if (p.sound && !STRING) { p.setSpace(p.wet, p.hiss, v * 60); for (const k of knobs) k.draw!(); } }, names: n => { $('midi').textContent = n.length ? `MIDI: ${n[0]}` : 'Connect a MIDI keyboard'; }, log });
$('midi').onclick = async () => {
  if (!keyboard.possible) return toast('This browser has no MIDI support. Chrome, Edge and Firefox do.');
  try { void p.start(); const n = await keyboard.connect(); toast(n.length ? `Listening to ${n.join(', ')}` : 'No MIDI keyboard found. Plug one in and it will connect.'); } catch { toast('MIDI access was blocked. Allow it in the browser’s site settings.'); }
};
// Browsers keep a page silent until it is clicked or a key is pressed. A piano that connected by itself may have been there before that.
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { if (p.awake && p.ctx?.state === 'suspended') void p.start(); }, { capture: true });
const letGo = () => { p.heldLive.forEach((on, i) => { if (on) p.up(i + LOW); }); p.sustain(0); };

// Setlist and transport
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What is played of a song on a piano. Notes past either end of its keyboard move in by an octave. Only the sound matched to it also gets the tape's wobble, the record's fades and each note's own colour, which are measured against that sound. */
const score = (s: Piece, n = now) => { const { LOW, KEYS } = n.of, fold = (k: number) => { while (k < LOW) k += 12; while (k >= LOW + KEYS) k -= 12; return k; }, ev = s.events!.map(e => e.kind > 1 ? e : { ...e, key: fold(e.key) }); return s.own && s.own !== n.tuned ? ev.filter(e => e.kind < 3).map(({ t, kind, key, v, end }) => ({ t, kind, key, v, ...(end === undefined ? {} : { end }) })) : ev; };
/** What the record of a performance holds of it, by song. Heard only on the very sound that was matched to it. */
const records = new Map<string, ArrayBuffer | null>(), put = (s: Piece, n = now) => { n.p.setHeard(s.own && s.own === n.tuned ? records.get(s.own) ?? null : null); n.p.load(score(s, n), s.length); };
/** The hands for a song on a piano, if they were worked out. */
const track = (s: Piece, n = now) => { const k = family(n.of.KIND); return n.hands.load(!s.hands?.includes(k) ? null : s.own ? s.own + (SOUNDS.find(x => x.id === s.own)!.kind === k ? '' : `.${k}`) : `${s.id}.${k}`, s.events!.filter(e => e.kind === 1).length, s.own ? 'takes' : 'hands', treads(s.events!)); };
/** When a song has the pedal down: from, to, from, to. Some of the pianists take their foot off it where it has nothing to do. */
const treads = (ev: readonly Ev[]) => { const o: number[] = []; for (const e of ev) if (e.kind === 2 && e.v > 0.05 !== o.length % 2 > 0) o.push(e.t); return o; };
/** The address always says which song and instrument this is. */
const address = (id: string) => { const u = new URL(location.href), s = pieces[index]; u.searchParams.set('piano', WORDS[KIND]); if (id) u.searchParams.set('sound', id); else u.searchParams.delete('sound'); u.searchParams.set('piece', s.id); if (picked) u.searchParams.set('pianist', picked); else u.searchParams.delete('pianist'); for (const k of ['t', 'play']) u.searchParams.delete(k); history.replaceState(null, '', u); };
/** The piano has been drawn for the first time. Whoever plays it comes after that. */
let drawn = () => {}; const there = still ? Promise.resolve() : new Promise<void>(r => { drawn = r; }); hands.after = man.after = there;
/** Everything the first song asks for is here, and he sits there. What may only be asked for later keeps off the line until then. */
let serve = () => {}; const served = new Promise<void>(r => { serve = r; });
let asked = 0, wanted = false, waiting = false; const meter = new Meter(); // `wanted`: it plays as soon as it can. `waiting`: the notes or the piano of the song are not here yet
/** Since when each thing has been on its way. What takes less than a moment is not worth a word. */
const since: Record<string, number> = {}, slow = (what: string, on: boolean) => { if (!on) { delete since[what]; return false; } return performance.now() - (since[what] ??= performance.now()) > 200; }; let busy = false, tuning = 0;
/** Say what is on its way, on the very thing it belongs to: the song, the piano or its sound. The ring around the play button means it was pressed and will sound as soon as it can. */
function tell() {
  const song = slow('song', waiting && !pieces[index]?.events && !come.has(pieces[index]?.own ?? '')), piano = slow('piano', picking), sound = slow('sound', !picking && (tuning > 0 || p.waking)), start = slow('start', body.classList.contains('playing') && !p.playing); busy = song || piano || sound || start;
  if (piano || sound) { const w = piano ? 'Loading piano…' : 'Loading sound…', o = $('instrument').querySelector('.wait')!; if (o.textContent !== w) o.textContent = w; }
  for (const [id, on] of [['library', song], ['instrument', piano || sound], ['play', start]] as const) { const o = $(id); if (o.classList.contains('busy') !== on) { o.classList.toggle('busy', on); o.setAttribute('aria-busy', String(on)); } }
  showAim(); body.classList.toggle('changing', piano); seek.disabled = waiting;
}
/** Put song i on. A song from a record brings the piano that was tuned to it, unless `keep`; any other leaves the instrument as it is. The sound stays too once anything about it was changed by hand. */
async function choose(i: number, on = false, from = 0, keep = false) {
  const began = performance.now(); index = (i + pieces.length) % pieces.length; const s = pieces[index], me = ++asked, fit = keep || !s.own ? undefined : SOUNDS.find(x => x.id === s.own), to = fit && home(fit.kind), move = !!fit && (to !== KIND || fit.id !== now.tuned || picking);
  if (s.own) lately(s.own); $('title').textContent = s.title; $('by').textContent = s.by; $('end').textContent = clock(s.length); address(now.tuned); list(); wanted ||= on; waiting = move || !s.events; if (waiting && p.playing) void p.play(false); if (on && able() && to === KIND) void p.start();
  /* a song that brings another piano finds its man there; the one at this piano plays until then */ const away = !!to && to !== KIND; for (const n of here.values()) if (n !== now || !away) seat(n); if (away) wait(to, sitter(s)); else if (!man.now && man.want && hands.want && s.hands?.includes(family(KIND))) void Promise.resolve((window as { openTineLine?: Promise<unknown> }).openTineLine).then(() => man.ready()).catch(() => {}); /* his files are worked on as soon as his hands are here (early.ts), maybe while the piano is still being drawn for the first time */ showMen(); if (!away) void spread();
  if (waiting) { const moved = move ? pick(to!, fit!.id) : null; if (on) body.classList.add('playing'); try { [s.events] = await Promise.all([s.events ?? notes(s.own!), moved]); } catch { if (me === asked) { waiting = false; void play(false); toast('That song could not be loaded.'); } return; } if (me !== asked) return; waiting = false; }
  put(s); took('song', began, { id: s.id, piano: move || undefined }); if (from) p.seek(from); if (!now.mine) { rig(toneOf()); mark(''); } if (!picking) label();
  void track(s).then(showHands).then(() => { reached('hands'); if (man.want && hands.want && hands.track) return man.ready(); }).finally(serve); if (wanted) await play(true); setTimeout(async () => { await served; await rest(); if (me !== asked || !(p.playing || roomy)) return; ahead(pieces[index + 1]); if (roomy) ahead(pieces[index - 1]); }, from || p.playing ? 1500 : 4000);
}
const line = (name: string, by: string, time: string, now: boolean, pick: () => void) => { const b = button('', pick), n = document.createElement('b'), d = document.createElement('span'), t = document.createElement('time'); b.setAttribute('aria-current', String(now)); n.textContent = name; d.textContent = by; t.textContent = time; b.append(n, d, t); return b; }, heading = (s: string) => { const h = document.createElement('h3'); h.textContent = s; return h; };
/** Whether there is room for more than was asked for: not on a phone, nor where data is dear. */
const roomy = !hosted && !matchMedia('(pointer:coarse)').matches && !(navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection?.saveData && ((navigator as { connection?: { effectiveType?: string } }).connection?.effectiveType ?? '4g') === '4g';
/** Do something for a row once the pointer stays on it, and not for all it passes on its way. */
const hint = (b: HTMLElement, f: () => void) => { let t = 0; b.onpointerenter = () => { clearTimeout(t); t = window.setTimeout(f, 70); }; b.onpointerleave = () => clearTimeout(t); };
/** Songs in sight in the list are fetched while you look, two at a time. That only puts them in the browser's own store: nothing is worked out until the pointer is on one. */
const inSight = new Set<string>(), had = new Set<string>(); let fetching = 0;
function stock() { for (const id of inSight) { if (fetching > 1) return; inSight.delete(id); if (had.has(id) || come.has(id)) continue; had.add(id); fetching++; void Promise.all([`sounds/${id}.json`, `takes/${id}.json`, `takes/${id}.heard`].map(f => fetch(fileAt(f), { priority: 'low' }).then(r => r.arrayBuffer()))).catch(() => had.delete(id)).finally(() => { fetching--; stock(); }); } }
const seenRows = roomy && 'IntersectionObserver' in window ? new IntersectionObserver(all => { for (const e of all) { const id = (e.target as HTMLElement).dataset.own!; if (e.isIntersecting) inSight.add(id); else inSight.delete(id); } setTimeout(stock, 150); }) : null;
function list() { seenRows?.disconnect();  const o = $('pieces').querySelector('.list')!, had = o.scrollTop, words = sought('pieces'); let was = ''; refill('pieces', pieces.flatMap((s, i) => { if (!fits(words, s.title, s.by, s.group)) return []; const b = line(s.title, s.group.startsWith(s.by) ? '' : s.by, clock(s.length), i === index, () => { panel(null); void choose(i, true); }); b.id = `song-${s.id}-${i}`; hint(b, () => { ahead(s); if (roomy && man.want && hands.want) man.ask(sitter(s)); }); if (roomy && s.own) { b.dataset.own = s.own; seenRows?.observe(b); } if (s.group === was) return [b]; was = s.group; return [heading(s.group), b]; })); o.scrollTop = had; }
const nothing = () => { const d = document.createElement('p'); d.textContent = 'Nothing found'; return d; };
let hertz = 0; /** How many samples a second this computer plays, known before anything has sounded. */ const speed = () => { if (p.ctx) return p.ctx.sampleRate; if (!hertz) { const c = new AudioContext(); hertz = c.sampleRate; void c.close(); } return hertz; };
/** The piano a sound is put on: the one that stands there if it can have it. */
const home = (k: Kind) => { const at = coming?.k ?? KIND; return family(at) === k ? at : k; };
/** Get what a recorded sound, and the song it came with, need before they are asked for. */
const tuneAhead = (id: string) => fetchSound(id).then(s => { if (audible) void rooms().get(s, speed(), true).catch(() => {}); }).catch(() => {}), ahead = (s?: Piece) => { if (!s?.own) return; const id = s.own; void Promise.all([tuneAhead(id), s.events ?? notes(id).catch(() => {})]).then(() => here.get(home(SOUNDS.find(x => x.id === id)!.kind))?.hands.ask(id)); /* the hands are the biggest file and can come last */ };
/** Browsers only run the sound engine on https pages and on this computer's own. */
const able = () => { if (hosted || 'AudioWorkletNode' in window) return true; toast('This browser blocks sound on pages without https. Open open-tine.vercel.app instead.', 7000); return false; };
async function play(on: boolean): Promise<void> { if (on && !able()) return; if (on && !waiting && !pieces[index].events) return choose(index, true); /* it could not be loaded before */ body.classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); wanted = on && waiting; if (wanted) return; const me = p, began = performance.now(); try { await p.play(on); if (on) took('play', began); } catch { if (me === p) { body.classList.remove('playing'); $('play').setAttribute('aria-label', 'Play'); toast('The sound could not be loaded. Check your connection, then press play again.'); } } stage.wake(1); } const toggle = () => play(!(p.playing || wanted));
$('play').onclick = toggle; $('prev').onclick = () => { const on = p.playing || wanted; if (p.position > 3) p.seek(0); else void choose(index - 1, on); }; $('next').onclick = () => { void choose(index + 1, p.playing || wanted); };
function over() { if (index < pieces.length - 1) void choose(index + 1, true); else void play(false); }
let seeking = false; const seek = $<HTMLInputElement>('seek'); seek.oninput = () => { seeking = true; $('now').textContent = clock(+seek.value / 1000 * p.length); }; seek.onchange = () => { p.seek(+seek.value / 1000 * p.length); seeking = false; stage.wake(); };
const info = $<HTMLDialogElement>('info'); $('about').onclick = () => { panel(null); info.showModal(); }; info.onclick = e => { if (e.target === info) info.close(); }; info.querySelector<HTMLElement>('[data-close]')!.onclick = () => info.close();
/** A file of your own, kept while this tab is open so that it can follow you to another piano. */
function own(buf: ArrayBuffer, name: string) { const m = parse(buf), ev = events(m.notes, m.pedal), s: Piece = { id: 'file', title: m.title.trim() || name.replace(/\.midi?$/i, ''), by: 'Your file', group: 'Your files', rig: {}, length: Math.max(...ev.map(e => e.t)) + 3, events: ev }; return pieces.push(s) - 1; }
async function open(f: File) { try { const b = await f.arrayBuffer(), i = own(b, f.name); try { sessionStorage.setItem('file', JSON.stringify([f.name, btoa(Array.from(new Uint8Array(b), c => String.fromCharCode(c)).join(''))])); } catch { /* too big to keep */ } panel(null); await choose(i, true); } catch (e) { toast((e as Error).message || 'That file could not be read.'); } }
$('import').onclick = () => $('file').click(); $<HTMLInputElement>('file').onchange = e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void open(f); (e.target as HTMLInputElement).value = ''; };
window.addEventListener('dragover', e => { e.preventDefault(); body.classList.add('drop'); }); window.addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('drop'); }); window.addEventListener('drop', e => { e.preventDefault(); body.classList.remove('drop'); const f = e.dataTransfer?.files[0]; if (f) void open(f); });

// Sound panel
type Knob = { get: () => number; set: (v: number) => void; lo: number; hi: number; zero?: number; show: (v: number) => string; draw?: () => void }; const knobs: Knob[] = [], pct = (v: number) => `${Math.round(v * 100)}%`, sign = (v: number, u: string, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}${u}`;
const R = (k: keyof Rig, lo = 0, hi = 1, show = pct, zero?: number): Knob => ({ get: () => p.rig[k], set: v => { now.mine = true; p.setRig({ [k]: v }); mark(''); }, lo, hi, show, zero });
/** The hammers a recorded sound starts from. */
const base = () => p.sound && 'hard' in p.sound ? p.sound.hard : 0;
const FELT = (): [string, Knob] => [REED || STRING ? 'Hammer felt' : 'Hammer tips', { get: () => p.voicing.hardness - base(), set: v => { p.setVoicing({ hardness: v + base() }); slide('labHard', v * 100); }, lo: -1, hi: 1, zero: 0, show: v => Math.abs(v) < 0.03 ? p.sound ? 'As recorded' : 'Factory' : v > 0 ? `${Math.round(v * 100)} harder` : `${Math.round(-v * 100)} softer` }];
const KNOCK: Knob = { get: () => p.knock, set: v => { p.setKnock(v); action.set({}); }, lo: 0, hi: 3, zero: 1, show: pct }, NOISE: Knob = { get: () => p.noise, set: v => p.setNoise(v), lo: 0, hi: 1, show: pct }, TEMPO: [string, [string, Knob][]] = ['Performance', [['Tempo', { get: () => p.rate, set: v => tempo(v), lo: SLOWEST, hi: FASTEST, zero: 1, show: pct }]]];
/** What is heard besides the notes. */
const X = (k: keyof Extras): Knob => ({ get: () => p.extras[k], set: v => p.setExtras({ [k]: v }), lo: 0, hi: 2, zero: 1, show: v => v < 0.005 ? 'Off' : pct(v) }), MECHANISM: [string, Knob][] = [['Keys', X('keys')], ['Pedal', X('pedal')], ['Strings ringing along', X('ring')]];
const groups = (): [string, [string, Knob][]][] => STRING ? [
  ['Tone', [['Bass', R('bass', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Tape', R('drive')], ['Echo', R('echo')], ['Room', R('room')]]],
  ['Piano', [FELT(), ['Out of tune', { get: () => p.voicing.age, set: v => p.setVoicing({ age: v }), lo: 0, hi: 1, zero: FACTORY.age, show: pct }], ['Soundboard knock', KNOCK]]], ['Noises', MECHANISM], TEMPO,
] : [
  ['Preamp', [['Bass', R('bass', -1, 1, v => sign(v * 12, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 12, ' dB', 0), 0)], ['Drive', R('drive')], ['Cabinet', R('cabinet')]]],
  ['Effects', [['Vibrato', R('vibrato')], ['Speed', R('rate', 0.6, 9, v => `${v.toFixed(1)} Hz`)], ['Phaser', R('phaser')], ['Chorus', R('chorus')], ['Echo', R('echo')], ['Room', R('room')]]],
  ['Voicing', [[REED ? 'Reed height' : 'Tine height', { get: () => p.voicing.offset, set: v => p.setVoicing({ offset: v }), lo: -2, hi: 2.5, zero: 0, show: v => sign(v, ' mm', 2) }], [REED ? 'Slot gap' : 'Pickup gap', { get: () => p.voicing.gap, set: v => p.setVoicing({ gap: v }), lo: 0.55, hi: 2.2, show: v => `×${v.toFixed(2)}` }], FELT(), ['Age', { get: () => p.voicing.age, set: v => p.setVoicing({ age: v }), lo: 0, hi: 1, zero: FACTORY.age, show: pct }], ['Hammer knock', KNOCK], ['Key noise', NOISE]]],
  TEMPO,
];
const arc = (a: number, b: number) => { const P = (t: number) => { const r = (-225 + 270 * t) * Math.PI / 180; return [26 + 21 * Math.cos(r), 26 + 21 * Math.sin(r)]; }, [x, y] = P(Math.min(a, b)), [u, v] = P(Math.max(a, b)); return `M${x} ${y}A21 21 0 ${Math.abs(b - a) > 2 / 3 ? 1 : 0} 1 ${u} ${v}`; };
/** What is left to turn when the sound is a recording's: its room and tape are its own. */
const kept = (): [string, [string, Knob][]][] => [
  ['Recording', [['Room', { get: () => p.wet, set: v => p.setSpace(v, p.hiss), lo: 0, hi: 2, zero: 1, show: pct }], ...(STRING ? [] : [['Vibrato', { get: () => p.vibrato, set: v => p.setSpace(p.wet, p.hiss, v), lo: 0, hi: 60, zero: 0, show: v => `${Math.round(v)} cents` }]] as [string, Knob][]), ['Bass', R('bass', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 9, ' dB', 0), 0)]]],
  ['Piano', STRING ? [FELT()] : [FELT(), ['Hammer knock', KNOCK], ['Key noise', NOISE]]],
  ['Noises', [...(STRING ? [['Hammer thump', X('thump')], ['Hammer tick', X('tick')], ...MECHANISM] as [string, Knob][] : []), ['Tape hiss', X('hiss')], ['Tape roughness', X('grain')], ['Tape warmth', X('warm')]]], TEMPO,
];
const dial = (n: string, k: Knob) => {
  const d = document.createElement('div'); d.className = 'knob'; d.setAttribute('role', 'slider'); d.setAttribute('aria-label', n); d.innerHTML = `<svg viewBox="0 0 52 52"><path class="ring" d="${arc(0, 1)}"/><path class="arc"/><circle class="cap" cx="26" cy="26" r="14.5"/><path class="dot"/></svg><span></span><output></output>`; d.querySelector('span')!.textContent = n; const f = (v: number) => (v - k.lo) / (k.hi - k.lo), put = (v: number) => { k.set(Math.max(k.lo, Math.min(k.hi, v))); k.draw!(); }, first = k.get();
  k.draw = () => { const v = k.get(), t = f(v), a = (-225 + 270 * t) * Math.PI / 180; d.querySelector('.arc')!.setAttribute('d', arc(f(k.zero ?? k.lo), t + 1e-4)); d.querySelector('.dot')!.setAttribute('d', `M${26 + 6 * Math.cos(a)} ${26 + 6 * Math.sin(a)}L${26 + 12 * Math.cos(a)} ${26 + 12 * Math.sin(a)}`); d.querySelector('output')!.textContent = k.show(v); d.setAttribute('aria-valuenow', v.toFixed(2)); d.setAttribute('aria-valuetext', k.show(v)); d.setAttribute('aria-valuemin', String(k.lo)); d.setAttribute('aria-valuemax', String(k.hi)); }; k.draw(); knobs.push(k);
  let y = 0, v0 = 0; const end = () => d.classList.remove('turning'); d.addEventListener('pointerdown', e => { y = e.clientY - e.clientX; v0 = k.get(); d.setPointerCapture(e.pointerId); d.classList.add('turning'); }); d.addEventListener('pointermove', e => { if (d.hasPointerCapture(e.pointerId)) put(v0 + (y - (e.clientY - e.clientX)) / 170 * (k.hi - k.lo)); }); d.addEventListener('lostpointercapture', end); d.addEventListener('dblclick', () => put(k.zero ?? first)); return Object.assign(d, { put });
};
const board = (groups: [string, [string, Knob][]][], into: HTMLElement) => { for (const [name, ks] of groups) { const g = document.createElement('div'); g.className = 'grid'; into.append(heading(name), g); for (const [n, k] of ks) g.append(dial(n, k)); } };
// The volume is yours, whatever is played on whatever.
const loud: Knob = { get: () => p.rig.volume, set: v => { p.setRig({ volume: v }); if (!hosted) localStorage.setItem('volume', v.toFixed(3)); }, lo: 0, hi: 1, show: pct }; { const v = parseFloat(localStorage.getItem('volume') ?? ''); p.rig.volume = 0.8; const d = dial('Volume', loud); if (!hosted && v >= 0 && v <= 1) d.put(v); $('volume').append(d); d.addEventListener('wheel', e => { e.preventDefault(); d.put(loud.get() - Math.sign(e.deltaY) * Math.min(0.05, Math.abs(e.deltaY) / 1200)); }, { passive: false }); }
const redraw = () => { for (const k of knobs) k.draw!(); slide('labHard', (p.voicing.hardness - base()) * 100); };
const rig = (r: Rig) => { p.setRig(r); redraw(); };
const AS_SET = { offset: 0, gap: 1, hardness: 0 }, PRESETS = (): Record<string, [Partial<Rig>, Omit<Voicing, 'age'>]> => STRING ? {
  Studio: [{}, AS_SET], Dry: [{ drive: 0 }, AS_SET], Hall: [{ room: 0.42, drive: 0.2 }, AS_SET], Felt: [{ treble: -0.35, bass: 0.15, room: 0.2 }, { offset: 0, gap: 1, hardness: -0.9 }], Bright: [{ treble: 0.35, drive: 0.45, room: 0.1 }, { offset: 0, gap: 1, hardness: 0.7 }], Tape: [{ drive: 0.95, treble: -0.2, bass: 0.2, room: 0.12 }, AS_SET], Far: [{ room: 0.8, echo: 0.35, treble: -0.25 }, { offset: 0, gap: 1, hardness: -0.3 }],
} : REED ? {
  Studio: [{ drive: 0.14, cabinet: 0, vibrato: 0, room: 0.18, treble: 0.1 }, AS_SET], 'Lid speakers': [{ drive: 0.3, cabinet: 1, vibrato: 0.35, room: 0.14 }, AS_SET], Growl: [{ drive: 0.85, cabinet: 0.85, vibrato: 0, room: 0.12, bass: 0.15 }, { offset: -0.25, gap: 0.7, hardness: 0.3 }],
  Soft: [{ drive: 0.08, cabinet: 0.7, vibrato: 0.2, room: 0.32, treble: -0.3, bass: 0.15 }, { offset: 0.5, gap: 1.5, hardness: -0.6 }], Tremolo: [{ vibrato: 0.9, drive: 0.25, cabinet: 0.8, room: 0.24 }, AS_SET], 'Slow phase': [{ phaser: 0.85, drive: 0.35, cabinet: 0.75, vibrato: 0, room: 0.2 }, AS_SET],
} : {
  Direct: [{}, AS_SET], Suitcase: [{ vibrato: 0.6, rate: 4.8, drive: 0.28, cabinet: 0.75, room: 0.22, bass: 0.1 }, { offset: 0, gap: 1, hardness: 0 }], Stage: [{ drive: 0.1, cabinet: 0.3, room: 0.16, treble: 0.12 }, { offset: 0, gap: 1, hardness: 0 }], Bell: [{ chorus: 0.45, treble: 0.35, room: 0.36, cabinet: 0.2, drive: 0.05, bass: -0.15 }, { offset: -0.55, gap: 0.85, hardness: 0.6 }], Bark: [{ drive: 0.78, cabinet: 0.85, room: 0.12, treble: 0.15 }, { offset: 0.35, gap: 0.72, hardness: 0.25 }],
  'Slow phase': [{ phaser: 0.85, drive: 0.3, cabinet: 0.7, room: 0.2 }, { offset: 0, gap: 1, hardness: 0 }], Mellow: [{ treble: -0.35, bass: 0.2, cabinet: 0.8, room: 0.3, drive: 0.14 }, { offset: 1.1, gap: 1.5, hardness: -0.6 }], Underwater: [{ chorus: 0.8, phaser: 0.6, echo: 0.5, vibrato: 0.5, rate: 1.6, room: 0.6, treble: -0.2, cabinet: 0.5 }, { offset: 0.2, gap: 1.2, hardness: -0.2 }],
};
const mark = (n: string) => { now.preset = n; $('presets').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === n))); };
/** The knobs, presets and listening points this piano has. */
function boards() {
  knobs.length = 1; /* the volume stays */ $('knobs').replaceChildren(); $('knobs2').replaceChildren(); board(groups(), $('knobs')); board(kept(), $('knobs2'));
  $('presets').replaceChildren(...Object.entries(PRESETS()).map(([n, [r, v]]) => button(n, () => { now.mine = true; p.setVoicing(v); rig({ ...flat, volume: p.rig.volume, ...r }); mark(n); }))); mark(now.preset);
  $('taps').replaceChildren(...TAPS().map(([n], i) => button(n, () => tap(i)))); tap(now.tap < 0 ? LAST() : now.tap); redraw();
}
$('reset').onclick = () => { p.setVoicing({ ...FACTORY, hardness: FACTORY.hardness + base() }); p.setSpace(1, 1, 0); p.setNoise(0.35); p.setKnock(1); p.setExtras(EXTRAS); tempo(1); tap(LAST()); now.mine = hosted; rig(toneOf()); mark(''); };
const TAPS = () => STRING ? [['Microphones', 'The two microphones over the strings, with nothing added.'], ['Tape', 'The full signal: tone, tape, echo and room.']] as const : REED ? [['Reed', 'The bare steel, as if you put your ear to the reed bar with the amp off.'], ['Pickup', 'The changing charge on the pickup plate, before any electronics.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the two speakers in the lid and the room.']] as const : [['Tine', 'The bare steel, as if you put your ear to the harp with the amp off.'], ['Pickup', 'From the coils, with the preamp’s tone but none of its drive.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the cabinet and the room.']] as const;
const LAST = () => TAPS().length - 1;
function tap(i: number) { now.tap = i; p.setTap(STRING ? [1, 3][i] : i); $('taps').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $('tapText').textContent = TAPS()[i][1]; }
$('voicingReset').onclick = () => { p.setVoicing({ ...FACTORY }); redraw(); };
$('export').onclick = () => { const s = pieces[index]; if (!s.events) return; const began = performance.now(), b = $<HTMLButtonElement>('export'), w = new Worker(fileAt(`${HOME}export-worker.js`), { type: 'module' }); b.disabled = true; w.onmessage = ({ data }) => { if (data.file) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data.file], { type: 'audio/wav' })); a.href = u; a.download = `${s.title}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); took('export', began, { id: s.id }); w.terminate(); b.disabled = false; b.textContent = 'Save this song as WAV'; } else b.textContent = `Rendering ${Math.round(data.done * 100)}%`; }; w.onerror = () => { b.disabled = false; b.textContent = 'Save this song as WAV'; toast('The WAV could not be rendered.'); }; w.postMessage({ ev: score(s), length: s.length, rig: p.rig, voicing: p.voicing, noise: p.noise, knock: p.knock, rate: p.rate, sound: p.sound, wet: p.wet, hiss: p.hiss, vibrato: p.vibrato, heard: p.heard, extras: p.extras }); };

// Which instrument: one of four pianos as it was measured, or tuned until it sounded like the one on a record. Any song plays on any of them.
/** Songs are kept for as long as they may be asked for again soon: the one that is on and the last eight that were, or nearly. A hundred of them would fill any machine. */
const recent: string[] = []; function lately(id: string) {
  const at = recent.indexOf(id); if (at >= 0) recent.splice(at, 1); recent.push(id); const now = pieces[index]?.own; while (recent.length > 9) { const i = recent.findIndex(x => x !== now), old = recent.splice(i, 1)[0], s = pieces.find(x => x.own === old); scores.delete(old); records.delete(old); come.delete(old); if (s) s.events = null; for (const n of here.values()) n.hands.forget(old); forgetSound(old); }
}
/** The notes of a transcribed song. */
const ownRecord = async (id: string) => { if (!records.get(id)) records.set(id, await fetch(fileAt(`takes/${id}.heard`)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)); };
const come = new Set<string>(), scores = new Map<string, Promise<Ev[]>>(), notes = (id: string) => { lately(id); let f = scores.get(id); if (!f) { scores.set(id, f = Promise.all([read(id), ownRecord(id)]).then(r => { come.add(id); return r[0]; })); f.catch(() => scores.delete(id)); } return f; };
async function read(id: string): Promise<Ev[]> {
  const r = await fetch(fileAt(`takes/${id}.json`)); if (!r.ok) throw new Error('missing'); const t = await r.json() as { ev: [number, number, number, number, number?, number?, number[]?, number[]?][] };
  return t.ev.map(([m, kind, key, v, lean, end, shape, tap]) => kind === 5 ? { t: 0, kind, key: 0, v: v / 1000, curve: shape!.map(x => x / 1000) } : ({ t: m / 1000, kind: kind as Ev['kind'], key, v: v / 127, ...(end === undefined ? {} : { lean, end: end / 1000, shape, tap }) }));
}
/** The settings a piece is heard with. A matched sound is left as its record had it. */
const toneOf = () => ({ ...flat, ...(STRING || p.sound ? {} : pieces[index].rig), volume: p.rig.volume });
function instruments(k = coming?.k ?? KIND) {
  only('kinds', b => b.dataset.kind === k); const words = sought('instruments'), all = words.length > 0; $('kinds').hidden = all; const at = coming ?? { k: KIND, id: now.tuned };
  const o = $('instruments').querySelector('.list')!, own = SOUNDS.find(s => s.id === pieces[index].own), item = (s: Pick | null, k: Kind, by = '') => { const b = line(s ? s.name : all ? NAMES[k] : 'Standard', by, '', k === at.k && at.id === (s?.id ?? ''), () => { panel(null); void pick(k, s?.id ?? ''); }); b.id = `piano-${k}-${s?.id ?? ''}`; if (s) hint(b, () => void tuneAhead(s.id)); return b; }, found: HTMLElement[] = []; let was = '';
  if (all) for (const k of KINDS) { const got = SOUNDS.filter(s => s.kind === family(k) && fits(words, NAMES[k], s.name, s.album ?? '', s.note)); if (fits(words, NAMES[k], 'standard')) found.push(item(null, k, 'Standard')); found.push(...got.map(s => item(s, k, s.album ? `${NAMES[k]}, ${s.album}` : NAMES[k]))); }
  else { found.push(item(null, k)); if (own?.kind === family(k)) found.push(heading('Tuned to this song'), item(own, k)); for (const s of SOUNDS) if (s.kind === family(k) && s !== own) { const g = s.album ? `Tuned to ${s.album}` : 'Tuned to a record'; if (g !== was) found.push(heading(was = g)); found.push(item(s, k)); } }
  refill('instruments', found); o.scrollTop = 0; $('instruments').querySelector('.here')?.scrollIntoView({ block: 'nearest' });
}
const KINDS = (Object.keys(NAMES) as Kind[]).filter(k => !hosted || family(k) !== 'string'); /* the plugin has only the electric ones */ for (const k of KINDS) { const b = button(NAMES[k], () => { void pick(k); }); b.dataset.kind = k; $('kinds').append(b); }
const label = (k = KIND, id = now.tuned) => { const s = SOUNDS.find(x => x.id === id); $('kind').textContent = NAMES[k]; $('tuning').textContent = s ? s.id === pieces[index].own ? 'Tuned to this song' : `Tuned to ${s.name}` : 'Standard'; };
let picks = 0, picking = false, coming: { k: Kind; id: string } | null = null; // `picking`: another piano is on its way, and `coming` says which
/** Change instrument. The song, the camera, the view and everything else about the page stay as they are; each piano keeps its own sound, and the two with the same strings pass it on. */
async function pick(k: Kind, id = family(k) === family(KIND) ? now.tuned : here.get(k)?.tuned ?? '') {
  const me = ++picks, began = performance.now(); label(k, id); coming = k === KIND ? null : { k, id }; if (!coming) { picking = false; haste(false); instruments(); if (id !== now.tuned) await sound(id); return; } instruments(); picking = true; haste(true);
  // A page may only start to sound in a click, so that is done now, before the piano is there.
  const old = here.get(k)?.p.ctx, ctx = old ?? (hosted || !('AudioWorkletNode' in window) ? null : new AudioContext({ latencyHint: 'interactive' })); void ctx?.resume();
  try {
    const [n, tuned] = await Promise.all([bring(k), id ? fetchSound(id) : null]), song = pieces[index]; if (ctx && !n.p.ctx) n.p.ctx = ctx; else if (ctx && n.p.ctx !== ctx) void ctx.close();
    // All that takes time goes on at once: the sound engine, the room, the hands and the pictures.
    const engine = !hosted && (p.awake || wanted) ? n.p.start() : null, room = tuned && ctx ? rooms().get(tuned, ctx.sampleRate) : null; engine?.catch(() => {}); room?.catch(() => {}); const tune = song.events ?? (song.own ? notes(song.own).catch(() => null) : null); if (song.own && song.own === id) void Promise.all([engine, room, tune]).then(() => n.hands.ask(id)).catch(() => {}); await warm(n); if (man.want && hands.want) await Promise.race([n.man.ready().catch(() => {}), new Promise(r => setTimeout(r, waiting ? 600 : 1200))]); song.events ??= await tune; if (me !== picks) return;
    n.tuned = id; if (!hosted) { if (song.events) put(song, n); await engine; } await Promise.all([n.p.sound === tuned ? null : n.p.setSound(tuned), song.events && Promise.race([track(song, n), new Promise(r => setTimeout(r, 200))])]);
    if (me !== picks) return; picking = false; coming = null; if (song !== pieces[index] && pieces[index].events) put(pieces[index], n); swap(n); took('piano', began, { to: k, id: id || undefined }); void thinner(n);
  } catch (e) { if (me === picks) { picking = false; coming = null; label(); instruments(); toast((e as Error).message || 'That piano could not be loaded.'); } } finally { if (me === picks) { picking = false; haste(false); } }
}
/** Put a finished piano where the old one stands, and let it carry on from the same moment. */
function swap(n: Piano) {
  const o = now, on = o.p.playing, t = waiting ? 0 : o.p.position, song = pieces[index]; letGo(); now = n; ({ p, stage, pickup, action, hands, man } = n); ({ FACTORY, FINISHES, HOME, KEYS, KIND, LOW, REED, STRING, VIEWS, flat } = n.of); body.dataset.piano = KIND; if (foot) p.sustain(foot);
  n.at.room.className = 'room on'; o.at.room.className = 'room out'; n.at.graph.hidden = false; o.at.graph.hidden = true; n.of.setDay(body.classList.contains('day')); hands.want = o.hands.want; man.want = o.man.want; stage.fall.want = o.stage.fall.want; hands.shown = o.hands.shown; stage.fall.aid.value = o.stage.fall.aid.value; man.take(o.man);
  stage.resize(); stage.take(o.stage, n.edge, o.edge); action.velocity = o.action.velocity; action.near = o.action.near; action.key = Math.max(LOW, Math.min(LOW + KEYS - 1, o.action.key)); action.close = 0; o.action.leave(); if (action.slow !== o.action.slow) action.setSlow(o.action.slow);
  if (view === 'piano') { action.leave(); if (stage.untouched) stage.jump(stage.view); /* one picture dissolves into the other: gliding there would go right through whoever plays */ } else { action.enter(view === 'pickup'); stage.settle(); if (view === 'pickup') action.close = 1; }
  if (hosted) { void o.p.play(false); p.attach(); if (song.events) put(song); } else { p.rig.volume = o.p.rig.volume; p.setRig(now.mine ? { volume: p.rig.volume } : toneOf()); }
  p.setRate(o.p.rate); p.setExtras(o.p.extras); if (song.events) p.seek(t); if (on) void play(true); if (!hosted) void o.p.play(false); if (view !== 'piano') action.compute();
  looks(); boards(); dress(); instruments(); seat(n); showHands(); address(now.tuned); frame(performance.now(), true); setTimeout(() => { if (o !== now) { o.at.room.className = 'room'; o.stage.park(); seat(o); void spread(); } }, 600); setTimeout(() => { if (o !== now) void o.p.ctx?.suspend(); }, 6000);
}
/** What the sound panel says about the sound. */
const dress = () => { const s = SOUNDS.find(x => x.id === now.tuned); label(); $('presets').hidden = $('knobs').hidden = !!s; $('knobs2').hidden = !s; $('soundNote').hidden = !s; $('soundNote').textContent = s?.note ?? ''; instant(); };
async function sound(id: string) {
  const s = SOUNDS.find(x => x.id === id && x.kind === family(KIND)), was = now.tuned, me = now; now.tuned = s ? id : ''; dress();
  const began = performance.now(); try { tuning++; await p.setSound(s ? await fetchSound(id) : null); took('sound', began, { id: id || undefined }); } catch (e) { toast((e as Error).message); if (s) return sound(''); } finally { tuning--; }
  if (me !== now || now.tuned !== (s ? id : '')) return; address(now.tuned); if (!now.mine) rig(toneOf()); redraw(); const song = pieces[index]; if (song.own && song.events && was !== now.tuned && [was, now.tuned].includes(song.own)) { const t = p.position; put(song); p.seek(t); }
}

// Action view controls
function facts() { const f = action.facts(); $('labNote').textContent = f.name; $('labKey').textContent = f.name; $('labNow').textContent = `${f.now}. ${f.slow}`; $('fPeak').textContent = f.peak; $('fContact').textContent = f.contact; $('fSpeed').textContent = f.speed; $('fSwing').textContent = f.swing; }
$('strike').onclick = () => action.strike(); $('slow').onclick = () => { const on = !action.slow; $('lab').classList.toggle('slow', on); press('slow', on); action.setSlow(on); action.look(0.6); }; $('closer').onclick = () => { action.near = !action.near; press('closer', action.near); action.look(); }; $('keyDown').onclick = () => action.set({ key: action.key - 1 }); $('keyUp').onclick = () => action.set({ key: action.key + 1 }); $<HTMLInputElement>('labTouch').oninput = e => action.set({ velocity: +(e.target as HTMLInputElement).value / 100 }); $<HTMLInputElement>('labHard').oninput = e => { p.setVoicing({ hardness: +(e.target as HTMLInputElement).value / 100 + base() }); action.set({}); for (const k of knobs) k.draw!(); };

/** The name of the song, as at the start of a film: when the film begins, and when the next song does. */
let shown = '', lasted = 0; const film = (dt: number) => { const on = stage.filming && !waiting, s = pieces[index], card = $('card'); if (!on) { if (shown) { shown = ''; card.classList.remove('on'); } return; } body.style.setProperty('--bars', `${(stage.bars * 100).toFixed(2)}%`); if (shown !== s.id) { shown = s.id; lasted = 0; card.classList.remove('on'); card.querySelector('b')!.replaceChildren(...s.title.split(' ').flatMap((w, i) => { /* the letters light up like a neon sign, not quite in order */ const word = document.createElement('span'); word.append(...[...w].map((c, j) => { const l = document.createElement('i'); l.textContent = c; l.style.setProperty('--in', `${(0.05 * (i * 4 + j) + (i * 37 + j * 53) % 11 * 0.045).toFixed(2)}s`); return l; })); return i ? [' ', word] : [word]; })); card.lastElementChild!.textContent = s.by; } if (lasted < 9) { lasted += dt; card.classList.toggle('on', lasted > 1.4 && lasted < 7.6); } };

// Frame loop. ?still draws only when asked, for screenshots on machines without a GPU.
let last = performance.now(); /** Before the piano can be drawn there is a picture of it, and everything else already works. */ let drawing = still;
const pose = () => ({ press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: p.pedal, motion: p.motion, sung: stage.fall.keys(p.press) });
function frame(time: number, extra = false) {
  if (!still && !extra) requestAnimationFrame(t => frame(t)); const a = performance.now(), gap = time - last, dt = Math.max(0, Math.min(still ? 0.5 : 0.1, (time - last) / 1000)); last = time; p.update(dt); const b = performance.now(), drew = drawing && draw(dt), c = performance.now();
  tell(); if (!still) { idle(time); after(); } if (!seeking) { const t = waiting ? 0 : p.position; slide('seek', p.length ? t / p.length * 1000 : 0); $('now').textContent = clock(t); }
  if (!still && !extra) meter.picture(gap, b - a, figured, c - b - figured, performance.now() - c, drew);
}
/** ms the hands and whoever plays took for the last picture. */ let figured = 0;
function draw(dt: number) {
  stage.zones = p.zones; action.update(dt); stage.man = man.want && hands.want && man.here > 0.5 || stage.man && man.want && hands.want; stage.running = p.playing; const cut = stage.lead(dt, p.clock), a = performance.now(); man.bare = stage.arms; man.posed = stage.filming; const soon = stage.unseen_ ? 1 : dt; /* nobody watches him come */ if (man.update(cut ? 1 : soon, /* a film cuts to a view without him, he does not fade out of it */ p.clock, p.pedal, stage.lights, stage.camera.position, stage.controls.target)) stage.reshadow();
  if (hands.update(soon, p.clock, stage.room)) stage.reshadow(); stage.fall.hands = hands.shown; figured = performance.now() - a;
  meter.card.begin(stage.renderer.getContext() as WebGL2RenderingContext); const drew = stage.frame(dt, pose(), action.pose); meter.card.end(drew); film(dt); pickup.draw(dt, action.pose.motion, !action.slow); if (view !== 'piano') { action.drawLabels(); action.drawGraph(); if (action.playing) facts(); }
  body.classList.add('ready'); return drew;
}
/** Everything a piano needs to be drawn, made before it is first shown: its shaders, and one picture nobody sees. */
const warmed = new Map<Piano, Promise<void>>();
async function warmUp(n: Piano) {
  seat(n); if (still) return; const s = pieces[index], view = () => n.stage.frame(0, { press: n.p.press, hammer: n.p.hammer, damp: n.p.damp, glow: n.p.glow, pedal: 0, motion: n.p.motion, sung: n.stage.fall.keys(n.p.press) }, n.action.pose); n.hands.want = hands.want; n.man.want = man.want;
  // Whoever plays it is fetched too, but if someone is waiting for the piano it comes first and they come in when they are here.
  let come = false; const people = (async () => { if (hurry) return; if (!(s.events && await track(s, n))) await n.hands.load(`${raw[0].id}.${family(n.of.KIND)}`, undefined, 'hands'); if (man.want && n.hands.track) await n.man.ready(); come = true; })(); void people.catch(() => { come = true; }); while (!come && !hurry) await new Promise(r => setTimeout(r, 30));
  if (come) for (let k = 0; k < 2; k++) { n.hands.update(1, 0, 1); n.man.update(1, 0, 0, stage.lights, n.stage.camera.position, n.stage.controls.target); }
  if (LOOKS[light].wash) await n.stage.furnish(); await n.stage.ready(); n.stage.park(); for (const _ of n.stage.parts()) { await rest(); view(); } await rest(); view();
}
const warm = (n: Piano) => { let w = warmed.get(n); if (!w) warmed.set(n, w = warmUp(n)); return w; };
/** The single key of a piano, for the other two views. */
async function second(n: Piano) { if (!n.stage.twice) n.stage.second(await inPieces(n.of.building(), () => hurry ? 24 : 7, rest)); n.pickup.warm(); await rest(); await n.stage.ready(n.stage.one.all); }
/** Gives a piano that is on show the shapes for whatever does not need all of its points. */
const thinned = new Set<Piano>(), thinner = async (n: Piano) => { if (thinned.has(n)) return; thinned.add(n); const calm = async () => { /* not while someone waits for another piano */ while (picking) await new Promise(r => setTimeout(r, 200)); await rest(); }; await new Promise(r => setTimeout(r, 600)); await calm(); await inPieces(n.stage.thin(), () => 7, calm); };
// Once the page has come to rest: the single key, and then the other pianos, so that they are there when asked for. A phone gets them only when asked for.
if (!still) void there.then(async () => { warmed.set(now, Promise.resolve()); await thinner(now); await second(now); if (hosted || matchMedia('(pointer:coarse)').matches) return; await served; for (const k of Object.keys(NAMES) as Kind[]) if (k !== KIND) { while (picking || waiting) await new Promise(r => setTimeout(r, 200)); const n = await bring(k); await rest(); await warm(n); await n.p.prepare(); await rest(); await second(n); } });
looks(); boards(); dress();
stage.resize();
if (q.has('camera') && VIEWS[q.get('camera')!]) { /* it was called after the first of them once */ stage.jump(q.get('camera')!.replace('bill', 'pianist')); slide('explode', q.get('camera') === 'exploded' ? 100 : 0); } if (q.has('day')) lit('day', false, true); if (q.has('light')) lit(q.get('light')!, false, true); if (q.has('near')) { action.near = true; press('closer', true); } if (q.has('key')) action.key = Math.max(LOW, Math.min(LOW + KEYS - 1, +q.get('key')!)); action.compute(); if (q.has('view')) go(q.get('view')!);
// The songs: the setlist is built in, the transcribed ones are listed in a file beside it, and one of your own may have come along from another piano.
void (async () => {
  const want = PIECE0, here = () => pieces.findIndex(s => s.id === want), from = Math.max(0, +(q.get('t') ?? 0) || 0), first = Math.max(0, here()); if (want === 'file') try { const [name, data] = JSON.parse(sessionStorage.getItem('file')!) as [string, string]; own(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, name); } catch { /* it was not kept */ }
  if (here() < 0 && want) { waiting = true; $('title').textContent = SOUNDS.find(s => `take-${s.id}` === want)?.name ?? 'Song'; }
  const ready = here() >= 0 || !want ? choose(here() < 0 ? first : here(), false, from, true) : null, tuned = sound(SOUND0); if (!still) void tuned.then(() => p.prepare()).then(() => reached('sound'));
  if (!hosted) { const r = await fetch(fileAt('takes/index.json')).catch(() => null), got = r?.ok ? await r.json() as { id: string; title: string; by: string; length: number; hands: string[] }[] : []; pieces.splice(raw.length, 0, ...got.map(t => ({ ...t, id: `take-${t.id}`, own: t.id, group: SOUNDS.find(s => s.id === t.id)?.album ?? 'More records', rig: {}, events: null })).sort((a, b) => +(a.group === 'More records') - +(b.group === 'More records'))); if (index >= raw.length) index += got.length; }
  await tuned; if (ready) { await ready; list(); } else if (!asked) await choose(Math.max(0, here()), false, from, true);
  if (q.has('play') && !still) { await Promise.race([p.start(), new Promise(r => setTimeout(r, 1500))]); for (let n = 0; n < 10 && p.ctx?.state !== 'running'; n++) await new Promise(r => setTimeout(r, 100)); if (p.ctx?.state === 'running') await play(true); else toast('Press play to carry on.'); }
})();
/** Pose a chord without audio and draw one frame. */
const snap = (notes: [number, number][] = [], steps = 1) => { p.modes.fill(0); for (const [k, a] of notes) { const i = k - LOW; p.modes[i * 8] = a * (STRING ? 0.002 : REED ? 0.004 : 0.006) * Math.exp((STRING ? -4.6 : -3.3) * i / (KEYS - 1)); p.modes[i * 8 + 1] = p.modes[i * 8] * 0.05; p.focus = i; p.heldLive[i] = 1; p.light(i); } p.modes.fill(1e3, KEYS * 16); p.motion.read(p.modes); p.freeze = true; for (let n = 0; n < 30; n++) p.update(1 / 60); stage.wake(9); stage.settle(); for (let n = 0; n < steps; n++) frame(last + 16); const g = stage.renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return 'ok'; };
Object.assign(window, { tine: { get p() { return p; }, get stage() { return stage; }, get action() { return action; }, get pickup() { return pickup; }, get now() { return now; }, here, noteName, play, snap, go, camera, pick, frame: (dt: number) => { frame(last + dt * 1000); } } }); body.classList.add('up'); reached('up'); if (still) requestAnimationFrame(t => frame(t)); else void (async () => {
  requestAnimationFrame(t => frame(t)); const t = performance.now(); if (LOOKS[light].wash) await stage.furnish(); await stage.ready();
  // A graphics card that has never seen this piano takes seconds. It then gets a few things at a time, so that whatever sounds meanwhile goes on and every button answers.
  if (performance.now() - t > 600) for (const _ of stage.parts()) { stage.frame(0, pose(), action.pose); await new Promise(r => setTimeout(r)); }
  reached('shaders'); stage.wake(1); drawing = true; requestAnimationFrame(() => { reached('drawn'); setTimeout(drawn, 60); setTimeout(() => body.classList.add('settled'), 800); });
})();
if (still) setInterval(tell, 100); // no frames to do it
// In the plugin, the host brings the MIDI and keeps the settings.
if (hosted) { body.classList.add('hosted'); $('midi').hidden = $('export').hidden = true; p.attach(); }
else { const v = parseFloat(localStorage.getItem('rate') ?? ''); if (v >= SLOWEST && v <= FASTEST) tempo(v); void keyboard.again(() => void p.start()); record(() => ({ track: pieces[index].title, trackId: pieces[index].id, sound: `${KIND}:${now.tuned || 'standard'}`, pos: p.position, playing: p.playing, rate: p.rate, view: view === 'piano' ? aim() || 'by hand' : view }), known);
  meter.start({ gl: () => stage.renderer.getContext() as WebGL2RenderingContext, picture: () => stage.cost, ctx: () => p.ctx, strain: () => p.strain(), piano: () => WORDS[KIND], settings: () => ({ light, hands: hands.want, man: man.want, notes: stage.fall.want, rainbow: stage.rainbow, volume: +p.rig.volume.toFixed(2), instant: p.instant }) }); }
