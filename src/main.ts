import { EXTRAS, type Extras } from './audio/extras.ts'; import { FACTORY, KEYS, LOW, REED, STRING, type Ev, type Voicing } from './audio/engine.ts'; import { flat, type Rig } from './audio/fx.ts'; import { hosted } from './audio/host.ts'; import { Player } from './audio/player.ts'; import { events, parse } from './music/midi.ts'; import raw from './music/pieces.json';
import { Stage, VIEWS } from './scene/stage.ts'; import { FINISHES as TINE_LIDS, type Finish } from './scene/piano.ts'; import { FINISHES as REED_LIDS } from './scene/reed/piano.ts'; import { PickupView } from './views/pickup.ts'; import { ActionView } from './views/action.ts'; import { setDay } from './views/canvas.ts'; import { noteName } from './palette.ts'; import { fetchSound, KINDS, SOUNDS, type Kind, type Pick } from './match/sounds.ts'; import { Hands } from './scene/hands.ts'; import { Pianist } from './scene/pianist.ts'; import { isBlack } from './scene/parts.ts'; import { FASTEST, known, shortcuts, SLOWEST } from './shortcuts.ts'; import { Keyboard } from './keyboard.ts'; import { log, record } from './usage.ts';

const FINISHES = REED ? REED_LIDS : TINE_LIDS;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, body = document.body, q = new URLSearchParams(location.search);
/** `own`: the sound that was matched to this very performance. `events` are fetched when a transcribed song is chosen. */
type Piece = { id: string; title: string; by: string; group: string; rig: Partial<Rig>; length: number; events: Ev[] | null; own?: string; hands?: string[] };
/** Notes past either end of the keyboard move in by an octave. */
const fold = (k: number) => { while (k < LOW) k += 12; while (k >= LOW + KEYS) k -= 12; return k; };
const pieces: Piece[] = raw.map(p => ({ id: p.id, title: p.title, by: p.by, length: p.length, group: 'Setlist', hands: ['string', 'tine', 'reed'], rig: p.rig as Partial<Rig>, events: p.ev.map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key: kind === 2 ? key : fold(key), v: v / 127 })) }));
const p = new Player(), stage = new Stage($<HTMLCanvasElement>('stage')), pickup = new PickupView($<HTMLCanvasElement>('pickup'), p, stage);
const action = new ActionView(p, stage, $<HTMLCanvasElement>('graph'), $('labels'), document.querySelector<SVGSVGElement>('#labels svg')!); action.pickup = pickup;
let view = 'piano', index = 0, toastTimer = 0;
const KIND: Kind = STRING ? 'string' : REED ? 'reed' : 'tine', stampV = document.documentElement.dataset.v ?? '', TAKES = KIND === 'tine' ? 'takes' : '../takes';
// Hands play every piece, as worked out for this keyboard (tools/hands).
const hands = new Hands(document.documentElement.dataset.v ?? ''); stage.scene.add(hands.group); hands.want = localStorage.getItem('hands') !== 'off'; p.hands = hands;
stage.piano.pose({ press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: 0, motion: p.motion }, 0); hands.place(stage.piano.caps, isBlack);
stage.piano.layout(0, 0, 0); stage.fall.stand(hands.spot(0, 50, 421)[2]); stage.fall.of = p; stage.fall.stay = stage.mine = !hosted; stage.fall.over = (x, z, r) => hands.over(x, z, r); stage.fall.shine(stage.piano.all, stage.piano.deep, hands.skin); VIEWS.hands = { name: 'Hands', p: hands.spot(17, 801, 1306), t: hands.spot(0, 51, 418), tall: hands.spot(17, 991, 944), ...(STRING ? { lift: 1 } : {}) };
// And the man they belong to, on a bench at this piano, his right foot at its pedal.
const man = new Pianist(hands, document.documentElement.dataset.v ?? ''); stage.scene.add(man.group); man.want = localStorage.getItem('pianist') !== 'off'; man.place(stage.piano.floor, STRING ? [58, 302, 71, 61] : REED ? [-50, 512, 38, 28] : [90, 462, 24, 15]);
{ VIEWS.bill = { name: 'Bill Evans', p: STRING ? man.spot(1180, 640, 300) : man.spot(-1330, 470, 250), t: man.spot(0, 170, 640), tall: STRING ? man.spot(1330, 900, 230) : man.spot(-1500, 560, 60), fov: 34, ...(STRING ? { lift: 1 } : {}) }; }
const showHands = () => { $('players').hidden = !hands.track; const who = !hands.want ? 'none' : man.want ? 'man' : 'hands'; document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === who))); stage.wake(1); };
document.querySelectorAll<HTMLElement>('[data-who]').forEach(b => { b.onclick = () => { const who = b.dataset.who; hands.want = who !== 'none'; if (hands.want) man.want = who === 'man'; localStorage.setItem('hands', hands.want ? 'on' : 'off'); localStorage.setItem('pianist', man.want ? 'on' : 'off'); showHands(); }; });
const toast = (s: string, ms = 3200) => { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { $('toast').hidden = true; }, ms); };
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
const PAINT: Record<Kind, Record<string, string>> = { tine: { smoke: 'linear-gradient(135deg,#8d8a90,#3a383c)', black: '#1b1a1d', champagne: '#c9a566', red: '#96182a', blue: '#1c4a92', green: '#14705a' }, reed: { black: '#1b1a1d', beige: '#c9b48c', red: '#a3161a', green: '#1d4a33', white: '#dcd9d0' }, string: { ebony: '#262426', black: 'linear-gradient(135deg,#7b7980,#09090a 45%)', walnut: '#70432a', cream: '#e6d9bd', tomato: '#b8321f', teal: '#1b6a66' } };
const button = (text: string, onclick: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = onclick; return b; }, only = (box: string, on: (b: HTMLElement) => boolean) => $(box).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(on(b))));
for (const [k, v] of Object.entries(VIEWS)) { const b = button(v.name, () => camera(k)); b.dataset.camera = k; $('cameras').append(b); }
function camera(name: string) { only('cameras', b => b.dataset.camera === name); stage.go(name); slide('explode', name === 'exploded' ? 100 : 0); }
for (const [k, v] of Object.entries(FINISHES)) { const b = button('', () => { stage.piano.finish(k as Finish); only('finishes', x => x === b || x === off && stage.coverOff); stage.reshadow(); }); b.className = 'dot'; b.title = v; b.setAttribute('aria-label', v); b.style.setProperty('--paint', PAINT[KIND][k]); $('finishes').append(b); }
const off = button(STRING || REED ? 'Lid off' : 'Cover off', () => { off.setAttribute('aria-pressed', String(stage.toggleCover())); stage.reshadow(); }); $('finishes').append(off); only('finishes', b => b === $('finishes').firstChild); only('cameras', b => b.dataset.camera === 'hero');
$<HTMLInputElement>('explode').oninput = e => stage.setShape(0, +(e.target as HTMLInputElement).value / 100);
const stripes = (on: boolean) => { stage.rainbow = on; press('rainbow', on); stage.wake(1.5); }; stripes(localStorage.getItem('rainbow') === 'on'); $('rainbow').onclick = () => { stripes(!stage.rainbow); localStorage.setItem('rainbow', stage.rainbow ? 'on' : 'off'); };
const daylight = (d: boolean) => { body.classList.toggle('day', d); setDay(d); stage.setLights(d); press('lights', d); }; $('lights').onclick = () => daylight(!body.classList.contains('day'));

// The panels: one at a time. All but the sound and the view close when something else is touched.
const PANELS = { pieces: 'library', instruments: 'instrument', look: 'lookButton', rig: 'rigButton', more: 'moreButton' }, panel = (id: string | null) => { for (const [k, b] of Object.entries(PANELS)) { $(k).hidden = k !== id; $(b).setAttribute('aria-expanded', String(k === id)); } wakeUp(); if (id) $(id).querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); }, opened = () => Object.keys(PANELS).find(k => !$(k).hidden);
for (const [k, b] of Object.entries(PANELS)) $(b).onclick = () => { if (k === 'instruments') { shelf = KIND; instruments(); } panel($(k).hidden ? k : null); };
window.addEventListener('pointerdown', e => { const o = opened(), t = e.target as HTMLElement; if (o && !t.closest(`.pop,#${PANELS[o as keyof typeof PANELS]}`) && !((o === 'rig' || o === 'look') && t.closest('main'))) panel(null); }, { capture: true });
// While a song plays and the mouse rests, there is only the piano. The mouse never leaves a button focused, so Space always plays or pauses.
let moved = performance.now(), holding = false, listened = 0; const at = [0, 0], wakeUp = () => { moved = performance.now(); body.classList.remove('idle'); };
window.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 3) return; at[0] = e.clientX; at[1] = e.clientY; wakeUp(); }, { capture: true }); window.addEventListener('pointerdown', () => { holding = true; wakeUp(); }, { capture: true }); for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => { holding = false; moved = performance.now(); }, { capture: true }); window.addEventListener('wheel', wakeUp, { capture: true, passive: true });
window.addEventListener('mousedown', e => { if ((e.target as HTMLElement).closest?.('button,.knob')) e.preventDefault(); });
const rest = (now: number) => { if (p.playing || p.heldLive.includes(1)) listened = now; const calm = now - listened < 4000 && !holding && !opened() && !$<HTMLDialogElement>('info').open; if (!calm) { if (body.classList.contains('idle')) wakeUp(); } else if (now - moved > 2600) body.classList.add('idle'); };

// Playing by hand
const pointers = new Map<number, number>(), el = stage.canvas; let glide = false;
el.addEventListener('pointerdown', e => { if (e.button) return; const k = stage.pick(e); if (!k) return; stage.controls.enabled = false; glide = true; el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, k.key); p.down(k.key + LOW, k.v); log('note', { n: k.key + LOW, v: Math.round(k.v * 127), via: 'mouse' }); stage.wake(1); }, { capture: true });
el.addEventListener('pointermove', e => { if (!glide) { if (!e.buttons && !pickup.over) el.style.cursor = stage.pick(e) ? 'pointer' : 'grab'; return; } if (!pointers.has(e.pointerId)) return; const k = stage.pick(e), was = pointers.get(e.pointerId)!; if (k && k.key !== was) { p.up(was + LOW); p.down(k.key + LOW, k.v); pointers.set(e.pointerId, k.key); } });
const lift = (e: PointerEvent) => { const k = pointers.get(e.pointerId); if (k === undefined) return; p.up(k + LOW); pointers.delete(e.pointerId); if (!pointers.size) { glide = false; stage.controls.enabled = true; } }; el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
// The computer's keys, and a real piano
const speed = $<HTMLButtonElement>('speed'), tempo = (v: number, say = false) => { p.setRate(v); for (const k of knobs) k.draw!(); speed.hidden = v === 1; speed.textContent = `${Math.round(v * 100)}%`; if (!hosted) localStorage.setItem('rate', String(v)); if (say) toast(`Speed ${speed.textContent}`, 1200); }; speed.onclick = () => tempo(1);
shortcuts({ player: () => p, toggle: () => { wakeUp(); void toggle(); }, speed: v => tempo(v, true), escape: () => { if (!opened() && view !== 'piano') go('piano'); panel(null); }, busy: () => $<HTMLDialogElement>('info').open, log });
window.addEventListener('keydown', e => { if (e.code === 'Tab') wakeUp(); });
const keyboard = new Keyboard({ down: (k, v) => { p.down(k, v); if (p.ctx?.state === 'suspended' && !navigator.userActivation?.hasBeenActive) toast('Click anywhere once so the browser lets the piano sound.'); }, up: k => p.up(k), pedal: v => p.sustain(v), wheel: v => { if (p.sound && !STRING) { p.setSpace(p.wet, p.hiss, v * 60); for (const k of knobs) k.draw!(); } }, names: n => { $('midi').textContent = n.length ? `MIDI: ${n[0]}` : 'Connect a MIDI keyboard'; }, log });
$('midi').onclick = async () => {
  if (!keyboard.possible) return toast('This browser has no MIDI support. Chrome, Edge and Firefox do.');
  try { void p.start(); const n = await keyboard.connect(); toast(n.length ? `Listening to ${n.join(', ')}` : 'No MIDI keyboard found. Plug one in and it will connect.'); } catch { toast('MIDI access was blocked. Allow it in the browser’s site settings.'); }
};
// Browsers keep a page silent until it is clicked or a key is pressed. A piano that connected by itself may have been there before that.
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { if (p.ctx?.state === 'suspended') void p.start(); }, { capture: true });

// Setlist and transport
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const soundId = () => new URL(location.href).searchParams.get('sound') ?? '';
/** What is played of a transcribed song. Only the sound matched to it also gets the tape's wobble, the record's fades and each note's own colour, which are measured against that sound. */
const score = (s: Piece) => s.own && s.own !== soundId() ? s.events!.filter(e => e.kind < 3).map(({ t, kind, key, v, end }) => ({ t, kind, key, v, ...(end === undefined ? {} : { end }) })) : s.events!;
/** The address always says which song and instrument this is. */
const address = (id: string) => { const u = new URL(location.href), s = pieces[index]; if (id) u.searchParams.set('sound', id); else u.searchParams.delete('sound'); if (id || index) u.searchParams.set('piece', s.id); else u.searchParams.delete('piece'); for (const k of ['t', 'play']) u.searchParams.delete(k); history.replaceState(null, '', u); };
let asked = 0, wanted = false; // `wanted`: play was pressed before the notes were here
/** Put song i on. The instrument stays what it is, and so does its sound once anything about it was changed by hand. */
async function choose(i: number, on = false, from = 0) {
  index = (i + pieces.length) % pieces.length; const s = pieces[index], me = ++asked; $('title').textContent = s.title; $('by').textContent = s.by; $('end').textContent = clock(s.length); address(soundId()); list(); if (!s.events && p.playing) void p.play(false); if (on && able()) void p.start();
  if (!s.events) { body.classList.add('loading'); try { s.events = await notes(s.own!); } catch { if (me === asked) { void play(false); toast('That song could not be loaded.'); } return; } finally { if (me === asked) body.classList.remove('loading'); } if (me !== asked) return; }
  p.load(score(s), s.length); if (from) p.seek(from); if (!mine) { rig(toneOf()); mark(''); }
  void hands.load(!s.hands?.includes(KIND) ? null : s.own ? s.own + (SOUNDS.find(x => x.id === s.own)!.kind === KIND ? '' : `.${KIND}`) : `${s.id}.${KIND}`, s.events.filter(e => e.kind === 1).length, s.own ? TAKES : 'hands').then(showHands); if (on || wanted) await play(true);
}
const line = (name: string, by: string, time: string, now: boolean, pick: () => void) => { const b = button('', pick), n = document.createElement('b'), d = document.createElement('span'), t = document.createElement('time'); b.setAttribute('aria-current', String(now)); n.textContent = name; d.textContent = by; t.textContent = time; b.append(n, d, t); return b; }, heading = (s: string) => { const h = document.createElement('h3'); h.textContent = s; return h; };
function list() { const o = $('pieces').querySelector('.list')!, had = o.scrollTop; let was = ''; o.replaceChildren(...pieces.flatMap((s, i) => { const b = line(s.title, s.group.startsWith(s.by) ? '' : s.by, clock(s.length), i === index, () => { panel(null); void choose(i, true); }); if (s.group === was) return [b]; was = s.group; return [heading(s.group), b]; })); o.scrollTop = had; }
/** Browsers only run the sound engine on https pages and on this computer's own. */
const able = () => { if (hosted || 'AudioWorkletNode' in window) return true; toast('This browser blocks sound on pages without https. Open open-tine.vercel.app instead.', 7000); return false; };
async function play(on: boolean) { if (on && !able()) return; body.classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); wanted = on && !pieces[index].events; if (wanted) return; await p.play(on); stage.wake(1); } const toggle = () => play(!p.playing);
$('play').onclick = toggle; $('prev').onclick = () => { const on = p.playing; if (p.position > 3) p.seek(0); else void choose(index - 1, on); }; $('next').onclick = () => { void choose(index + 1, p.playing); };
p.onend = () => { if (index < pieces.length - 1) void choose(index + 1, true); else void play(false); };
let seeking = false; const seek = $<HTMLInputElement>('seek'); seek.oninput = () => { seeking = true; $('now').textContent = clock(+seek.value / 1000 * p.length); }; seek.onchange = () => { p.seek(+seek.value / 1000 * p.length); seeking = false; stage.wake(); };
const info = $<HTMLDialogElement>('info'); $('about').onclick = () => { panel(null); info.showModal(); }; info.onclick = e => { if (e.target === info) info.close(); }; info.querySelector<HTMLElement>('[data-close]')!.onclick = () => info.close();
/** A file of your own, kept while this tab is open so that it can follow you to another piano. */
function own(buf: ArrayBuffer, name: string) { const m = parse(buf), ev = events(m.notes, m.pedal).map(e => e.kind === 2 ? e : { ...e, key: fold(e.key) }), s: Piece = { id: 'file', title: m.title.trim() || name.replace(/\.midi?$/i, ''), by: 'Your file', group: 'Your files', rig: {}, length: Math.max(...ev.map(e => e.t)) + 3, events: ev }; return pieces.push(s) - 1; }
async function open(f: File) { try { const b = await f.arrayBuffer(), i = own(b, f.name); try { sessionStorage.setItem('file', JSON.stringify([f.name, btoa(Array.from(new Uint8Array(b), c => String.fromCharCode(c)).join(''))])); } catch { /* too big to keep */ } panel(null); await choose(i, true); } catch (e) { toast((e as Error).message || 'That file could not be read.'); } }
$('import').onclick = () => $('file').click(); $<HTMLInputElement>('file').onchange = e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void open(f); (e.target as HTMLInputElement).value = ''; };
window.addEventListener('dragover', e => { e.preventDefault(); body.classList.add('drop'); }); window.addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('drop'); }); window.addEventListener('drop', e => { e.preventDefault(); body.classList.remove('drop'); const f = e.dataTransfer?.files[0]; if (f) void open(f); });

// Sound panel
let mine = hosted; // the sound was changed by hand, or belongs to a project in a music program
type Knob = { get: () => number; set: (v: number) => void; lo: number; hi: number; zero?: number; show: (v: number) => string; draw?: () => void }; const knobs: Knob[] = [], pct = (v: number) => `${Math.round(v * 100)}%`, sign = (v: number, u: string, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}${u}`;
const R = (k: keyof Rig, lo = 0, hi = 1, show = pct, zero?: number): Knob => ({ get: () => p.rig[k], set: v => { mine = true; p.setRig({ [k]: v }); mark(''); }, lo, hi, show, zero });
/** The hammers a recorded sound starts from. */
const base = () => p.sound && 'hard' in p.sound ? p.sound.hard : 0;
const FELT: [string, Knob] = [REED || STRING ? 'Hammer felt' : 'Hammer tips', { get: () => p.voicing.hardness - base(), set: v => { p.setVoicing({ hardness: v + base() }); slide('labHard', v * 100); }, lo: -1, hi: 1, zero: 0, show: v => Math.abs(v) < 0.03 ? p.sound ? 'As recorded' : 'Factory' : v > 0 ? `${Math.round(v * 100)} harder` : `${Math.round(-v * 100)} softer` }];
const KNOCK: Knob = { get: () => p.knock, set: v => { p.setKnock(v); action.set({}); }, lo: 0, hi: 3, zero: 1, show: pct }, NOISE: Knob = { get: () => p.noise, set: v => p.setNoise(v), lo: 0, hi: 1, show: pct }, TEMPO: [string, [string, Knob][]] = ['Performance', [['Tempo', { get: () => p.rate, set: v => tempo(v), lo: SLOWEST, hi: FASTEST, zero: 1, show: pct }]]];
/** What is heard besides the notes. */
const X = (k: keyof Extras): Knob => ({ get: () => p.extras[k], set: v => p.setExtras({ [k]: v }), lo: 0, hi: 2, zero: 1, show: v => v < 0.005 ? 'Off' : pct(v) }), MECHANISM: [string, Knob][] = [['Keys', X('keys')], ['Pedal', X('pedal')], ['Strings ringing along', X('ring')]];
const groups: [string, [string, Knob][]][] = STRING ? [
  ['Tone', [['Bass', R('bass', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Tape', R('drive')], ['Echo', R('echo')], ['Room', R('room')]]],
  ['Piano', [FELT, ['Out of tune', { get: () => p.voicing.age, set: v => p.setVoicing({ age: v }), lo: 0, hi: 1, zero: FACTORY.age, show: pct }], ['Soundboard knock', KNOCK]]], ['Noises', MECHANISM], TEMPO,
] : [
  ['Preamp', [['Bass', R('bass', -1, 1, v => sign(v * 12, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 12, ' dB', 0), 0)], ['Drive', R('drive')], ['Cabinet', R('cabinet')]]],
  ['Effects', [['Vibrato', R('vibrato')], ['Speed', R('rate', 0.6, 9, v => `${v.toFixed(1)} Hz`)], ['Phaser', R('phaser')], ['Chorus', R('chorus')], ['Echo', R('echo')], ['Room', R('room')]]],
  ['Voicing', [[REED ? 'Reed height' : 'Tine height', { get: () => p.voicing.offset, set: v => p.setVoicing({ offset: v }), lo: -2, hi: 2.5, zero: 0, show: v => sign(v, ' mm', 2) }], [REED ? 'Slot gap' : 'Pickup gap', { get: () => p.voicing.gap, set: v => p.setVoicing({ gap: v }), lo: 0.55, hi: 2.2, show: v => `×${v.toFixed(2)}` }], FELT, ['Age', { get: () => p.voicing.age, set: v => p.setVoicing({ age: v }), lo: 0, hi: 1, zero: FACTORY.age, show: pct }], ['Hammer knock', KNOCK], ['Key noise', NOISE]]],
  TEMPO,
];
const arc = (a: number, b: number) => { const P = (t: number) => { const r = (-225 + 270 * t) * Math.PI / 180; return [26 + 21 * Math.cos(r), 26 + 21 * Math.sin(r)]; }, [x, y] = P(Math.min(a, b)), [u, v] = P(Math.max(a, b)); return `M${x} ${y}A21 21 0 ${Math.abs(b - a) > 2 / 3 ? 1 : 0} 1 ${u} ${v}`; };
/** What is left to turn when the sound is a recording's: its room and tape are its own. */
const kept: [string, [string, Knob][]][] = [
  ['Recording', [['Room', { get: () => p.wet, set: v => p.setSpace(v, p.hiss), lo: 0, hi: 2, zero: 1, show: pct }], ...(STRING ? [] : [['Vibrato', { get: () => p.vibrato, set: v => p.setSpace(p.wet, p.hiss, v), lo: 0, hi: 60, zero: 0, show: v => `${Math.round(v)} cents` }]] as [string, Knob][]), ['Bass', R('bass', -1, 1, v => sign(v * 9, ' dB', 0), 0)], ['Treble', R('treble', -1, 1, v => sign(v * 9, ' dB', 0), 0)]]],
  ['Piano', STRING ? [FELT] : [FELT, ['Hammer knock', KNOCK], ['Key noise', NOISE]]],
  ['Noises', [...(STRING ? [['Hammer thump', X('thump')], ['Hammer tick', X('tick')], ...MECHANISM] as [string, Knob][] : []), ['Tape hiss', X('hiss')], ['Tape roughness', X('grain')]]], TEMPO,
];
const dial = (n: string, k: Knob) => {
  const d = document.createElement('div'); d.className = 'knob'; d.setAttribute('role', 'slider'); d.setAttribute('aria-label', n); d.innerHTML = `<svg viewBox="0 0 52 52"><path class="ring" d="${arc(0, 1)}"/><path class="arc"/><circle class="cap" cx="26" cy="26" r="14.5"/><path class="dot"/></svg><span></span><output></output>`; d.querySelector('span')!.textContent = n; const f = (v: number) => (v - k.lo) / (k.hi - k.lo), put = (v: number) => { k.set(Math.max(k.lo, Math.min(k.hi, v))); k.draw!(); }, first = k.get();
  k.draw = () => { const v = k.get(), t = f(v), a = (-225 + 270 * t) * Math.PI / 180; d.querySelector('.arc')!.setAttribute('d', arc(f(k.zero ?? k.lo), t + 1e-4)); d.querySelector('.dot')!.setAttribute('d', `M${26 + 6 * Math.cos(a)} ${26 + 6 * Math.sin(a)}L${26 + 12 * Math.cos(a)} ${26 + 12 * Math.sin(a)}`); d.querySelector('output')!.textContent = k.show(v); d.setAttribute('aria-valuenow', v.toFixed(2)); d.setAttribute('aria-valuetext', k.show(v)); d.setAttribute('aria-valuemin', String(k.lo)); d.setAttribute('aria-valuemax', String(k.hi)); }; k.draw(); knobs.push(k);
  let y = 0, v0 = 0; const end = () => d.classList.remove('turning'); d.addEventListener('pointerdown', e => { y = e.clientY - e.clientX; v0 = k.get(); d.setPointerCapture(e.pointerId); d.classList.add('turning'); }); d.addEventListener('pointermove', e => { if (d.hasPointerCapture(e.pointerId)) put(v0 + (y - (e.clientY - e.clientX)) / 170 * (k.hi - k.lo)); }); d.addEventListener('lostpointercapture', end); d.addEventListener('dblclick', () => put(k.zero ?? first)); return Object.assign(d, { put });
};
const board = (groups: [string, [string, Knob][]][], into: HTMLElement) => { for (const [name, ks] of groups) { const g = document.createElement('div'); g.className = 'grid'; into.append(heading(name), g); for (const [n, k] of ks) g.append(dial(n, k)); } };
// The volume is yours, whatever is played on whatever.
const loud: Knob = { get: () => p.rig.volume, set: v => { p.setRig({ volume: v }); if (!hosted) localStorage.setItem('volume', v.toFixed(3)); }, lo: 0, hi: 1, show: pct }; { const v = parseFloat(localStorage.getItem('volume') ?? ''); p.rig.volume = 0.8; const d = dial('Volume', loud); if (!hosted && v >= 0 && v <= 1) d.put(v); $('volume').append(d); d.addEventListener('wheel', e => { e.preventDefault(); d.put(loud.get() - Math.sign(e.deltaY) * Math.min(0.05, Math.abs(e.deltaY) / 1200)); }, { passive: false }); }
board(groups, $('knobs')); board(kept, $('knobs2'));
const redraw = () => { for (const k of knobs) k.draw!(); slide('labHard', (p.voicing.hardness - base()) * 100); };
const rig = (r: Rig) => { p.setRig(r); redraw(); };
const AS_SET = { offset: 0, gap: 1, hardness: 0 }, PRESETS: Record<string, [Partial<Rig>, Omit<Voicing, 'age'>]> = STRING ? {
  Studio: [{}, AS_SET], Dry: [{ drive: 0 }, AS_SET], Hall: [{ room: 0.42, drive: 0.2 }, AS_SET], Felt: [{ treble: -0.35, bass: 0.15, room: 0.2 }, { offset: 0, gap: 1, hardness: -0.9 }], Bright: [{ treble: 0.35, drive: 0.45, room: 0.1 }, { offset: 0, gap: 1, hardness: 0.7 }], Tape: [{ drive: 0.95, treble: -0.2, bass: 0.2, room: 0.12 }, AS_SET], Far: [{ room: 0.8, echo: 0.35, treble: -0.25 }, { offset: 0, gap: 1, hardness: -0.3 }],
} : REED ? {
  Studio: [{ drive: 0.14, cabinet: 0, vibrato: 0, room: 0.18, treble: 0.1 }, AS_SET], 'Lid speakers': [{ drive: 0.3, cabinet: 1, vibrato: 0.35, room: 0.14 }, AS_SET], Growl: [{ drive: 0.85, cabinet: 0.85, vibrato: 0, room: 0.12, bass: 0.15 }, { offset: -0.25, gap: 0.7, hardness: 0.3 }],
  Soft: [{ drive: 0.08, cabinet: 0.7, vibrato: 0.2, room: 0.32, treble: -0.3, bass: 0.15 }, { offset: 0.5, gap: 1.5, hardness: -0.6 }], Tremolo: [{ vibrato: 0.9, drive: 0.25, cabinet: 0.8, room: 0.24 }, AS_SET], 'Slow phase': [{ phaser: 0.85, drive: 0.35, cabinet: 0.75, vibrato: 0, room: 0.2 }, AS_SET],
} : {
  Direct: [{}, AS_SET], Suitcase: [{ vibrato: 0.6, rate: 4.8, drive: 0.28, cabinet: 0.75, room: 0.22, bass: 0.1 }, { offset: 0, gap: 1, hardness: 0 }], Stage: [{ drive: 0.1, cabinet: 0.3, room: 0.16, treble: 0.12 }, { offset: 0, gap: 1, hardness: 0 }], Bell: [{ chorus: 0.45, treble: 0.35, room: 0.36, cabinet: 0.2, drive: 0.05, bass: -0.15 }, { offset: -0.55, gap: 0.85, hardness: 0.6 }], Bark: [{ drive: 0.78, cabinet: 0.85, room: 0.12, treble: 0.15 }, { offset: 0.35, gap: 0.72, hardness: 0.25 }],
  'Slow phase': [{ phaser: 0.85, drive: 0.3, cabinet: 0.7, room: 0.2 }, { offset: 0, gap: 1, hardness: 0 }], Mellow: [{ treble: -0.35, bass: 0.2, cabinet: 0.8, room: 0.3, drive: 0.14 }, { offset: 1.1, gap: 1.5, hardness: -0.6 }], Underwater: [{ chorus: 0.8, phaser: 0.6, echo: 0.5, vibrato: 0.5, rate: 1.6, room: 0.6, treble: -0.2, cabinet: 0.5 }, { offset: 0.2, gap: 1.2, hardness: -0.2 }],
};
const mark = (n: string) => $('presets').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === n)));
for (const [n, [r, v]] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { mine = true; p.setVoicing(v); rig({ ...flat, volume: p.rig.volume, ...r }); mark(n); }; $('presets').append(b); }
$('reset').onclick = () => { p.setVoicing({ ...FACTORY, hardness: FACTORY.hardness + base() }); p.setSpace(1, 1, 0); p.setNoise(0.35); p.setKnock(1); p.setExtras(EXTRAS); tempo(1); tap(LAST); mine = hosted; rig(toneOf()); mark(''); };
const TAPS = STRING ? [['Microphones', 'The two microphones over the strings, with nothing added.'], ['Tape', 'The full signal: tone, tape, echo and room.']] as const : REED ? [['Reed', 'The bare steel, as if you put your ear to the reed bar with the amp off.'], ['Pickup', 'The changing charge on the pickup plate, before any electronics.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the two speakers in the lid and the room.']] as const : [['Tine', 'The bare steel, as if you put your ear to the harp with the amp off.'], ['Pickup', 'From the coils, with the preamp’s tone but none of its drive.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the cabinet and the room.']] as const;
const LAST = TAPS.length - 1;
function tap(i: number) { p.setTap(STRING ? [1, 3][i] : i); $('taps').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $('tapText').textContent = TAPS[i][1]; } TAPS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => tap(i); $('taps').append(b); }); tap(LAST);
pickup.onvoice = () => { for (const k of knobs) k.draw!(); }; $('voicingReset').onclick = () => { p.setVoicing({ ...FACTORY }); redraw(); };
$('export').onclick = () => { const s = pieces[index]; if (!s.events) return; const b = $<HTMLButtonElement>('export'), w = new Worker(`export-worker.js${document.documentElement.dataset.v}`, { type: 'module' }); b.disabled = true; w.onmessage = ({ data }) => { if (data.file) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data.file], { type: 'audio/wav' })); a.href = u; a.download = `${s.title}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); w.terminate(); b.disabled = false; b.textContent = 'Save this song as WAV'; } else b.textContent = `Rendering ${Math.round(data.done * 100)}%`; }; w.onerror = () => { b.disabled = false; b.textContent = 'Save this song as WAV'; toast('The WAV could not be rendered.'); }; w.postMessage({ ev: score(s), length: s.length, rig: p.rig, voicing: p.voicing, noise: p.noise, knock: p.knock, rate: p.rate, sound: p.sound, wet: p.wet, hiss: p.hiss, vibrato: p.vibrato, extras: p.extras }); };

// Which instrument: one of three pianos as it was measured, or tuned until it sounded like the one on a record. Any song plays on any of them. Those of the other kinds live on their own pages.
const NAMES: Record<Kind, string> = { string: 'Grand piano', tine: 'Rhodes', reed: 'Wurlitzer' }; let shelf: Kind = KIND;
/** The notes of a transcribed song. */
async function notes(id: string): Promise<Ev[]> {
  const r = await fetch(`${TAKES}/${id}.json${stampV}`); if (!r.ok) throw new Error('missing'); const t = await r.json() as { ev: [number, number, number, number, number?, number?, number[]?][] };
  return t.ev.map(([m, kind, key, v, lean, end, shape]) => kind === 5 ? { t: 0, kind, key: 0, v: v / 1000, curve: shape!.map(x => x / 1000) } : ({ t: m / 1000, kind: kind as Ev['kind'], key: kind > 1 ? key : fold(key), v: v / 127, ...(end === undefined ? {} : { lean, end: end / 1000, shape }) }));
}
/** The settings a piece is heard with. A matched sound is left as its record had it. */
const toneOf = () => ({ ...flat, ...(STRING || p.sound ? {} : pieces[index].rig), volume: p.rig.volume });
function instruments() {
  only('kinds', b => b.dataset.kind === shelf); const now = soundId(), o = $('instruments').querySelector('.list')!, fits = SOUNDS.find(s => s.id === pieces[index].own && s.kind === shelf), all = SOUNDS.filter(s => s.kind === shelf), item = (s: Pick | null, by = '') => line(s ? s.name : 'Standard', by, '', shelf === KIND && now === (s?.id ?? ''), () => { panel(null); void pick(shelf, s?.id ?? ''); }), rows: HTMLElement[] = [item(null)]; let was = '';
  if (fits) rows.push(heading('Tuned to this song'), item(fits)); for (const s of all) if (s !== fits) { const g = s.album ? `Tuned to ${s.album}` : 'Tuned to a record'; if (g !== was) rows.push(heading(was = g)); rows.push(item(s)); } o.replaceChildren(...rows); o.scrollTop = 0;
}
for (const k of Object.keys(NAMES) as Kind[]) if (!hosted || k !== 'string') { /* the plugin has no grand */ const b = button(NAMES[k], () => { shelf = k; instruments(); }); b.dataset.kind = k; $('kinds').append(b); }
/** Change instrument and carry on from the same moment of the same song. */
async function pick(k: Kind, id: string) {
  if (k === KIND) return sound(id); const u = new URL((KIND === 'tine' ? '' : '../') + KINDS[k].page + 'index.html', location.href); if (id) u.searchParams.set('sound', id); u.searchParams.set('piece', pieces[index].id); if (p.position > 0.1) u.searchParams.set('t', p.position.toFixed(2)); if (p.playing) u.searchParams.set('play', '1'); if (view !== 'piano') u.searchParams.set('view', view); if (body.classList.contains('day')) u.searchParams.set('day', '1');
  body.classList.remove('ready'); await new Promise(r => setTimeout(r, 260)); location.href = u.href;
}
async function sound(id: string) {
  const s = SOUNDS.find(x => x.id === id && x.kind === KIND), was = soundId(); $('kind').textContent = NAMES[KIND]; $('tuning').textContent = s ? `Tuned to ${s.name}` : 'Standard'; $('presets').hidden = $('knobs').hidden = !!s; $('knobs2').hidden = !s; $('soundNote').hidden = !s; $('soundNote').textContent = s?.note ?? '';
  try { body.classList.add('loading'); await p.setSound(s ? await fetchSound(id, stampV) : null); } catch (e) { toast((e as Error).message); if (s) return sound(''); } finally { body.classList.remove('loading'); }
  address(s ? id : ''); if (!mine) rig(toneOf()); redraw(); const song = pieces[index]; if (song.own && song.events && was !== soundId() && [was, soundId()].includes(song.own)) { const t = p.position; p.load(score(song), song.length); p.seek(t); }
}

// Action view controls
function facts() { const f = action.facts(); $('labNote').textContent = f.name; $('labKey').textContent = f.name; $('labNow').textContent = `${f.now}. ${f.slow}`; $('fPeak').textContent = f.peak; $('fContact').textContent = f.contact; $('fSpeed').textContent = f.speed; $('fSwing').textContent = f.swing; }
action.onchange = facts; $('strike').onclick = () => action.strike(); $('slow').onclick = () => { const on = !action.slow; $('lab').classList.toggle('slow', on); press('slow', on); action.setSlow(on); action.look(0.6); }; $('closer').onclick = () => { action.near = !action.near; press('closer', action.near); action.look(); }; $('keyDown').onclick = () => action.set({ key: action.key - 1 }); $('keyUp').onclick = () => action.set({ key: action.key + 1 }); $<HTMLInputElement>('labTouch').oninput = e => action.set({ velocity: +(e.target as HTMLInputElement).value / 100 }); $<HTMLInputElement>('labHard').oninput = e => { p.setVoicing({ hardness: +(e.target as HTMLInputElement).value / 100 + base() }); action.set({}); for (const k of knobs) k.draw!(); };

// Frame loop. ?still draws only when asked, for screenshots on machines without a GPU.
const still = q.has('still');
new ResizeObserver(() => stage.resize()).observe(stage.canvas); let last = performance.now();
function frame(now: number) {
  if (!still) requestAnimationFrame(frame); const dt = still ? Math.min(0.5, (now - last) / 1000) : Math.min(0.1, (now - last) / 1000); last = now; p.update(dt); stage.zones = p.zones; action.update(dt);
  if (man.update(dt, p.position, p.pedal, stage.lights, stage.camera.position, stage.controls.target)) stage.reshadow();
  if (hands.update(dt, p.position, stage.apart ? 0 : Math.max(0, 1 - stage.shape[0] * 12))) stage.reshadow(); stage.fall.back = hands.shown;
  stage.frame(dt, { press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: p.pedal, motion: p.motion, dye: stage.fall.dye }, action.pose); pickup.draw(dt, action.pose.motion, !action.slow); if (view !== 'piano') { action.drawLabels(); action.drawGraph(); if (action.playing) facts(); }
  body.classList.add('ready'); if (!still) rest(now); if (!seeking) { const t = p.position; slide('seek', p.length ? t / p.length * 1000 : 0); $('now').textContent = clock(t); }
}
// The single key is built once the page has come to rest, or when it is first asked for.
if (!still) setTimeout(() => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f)))(() => { void stage.one; pickup.warm(); void stage.renderer.compileAsync(stage.one.all, stage.camera, stage.scene); }), 1200);
stage.resize();
if (q.has('camera') && VIEWS[q.get('camera')!]) { stage.jump(q.get('camera')!); only('cameras', b => b.dataset.camera === q.get('camera')); slide('explode', q.get('camera') === 'exploded' ? 100 : 0); } if (q.has('day')) daylight(true); if (q.has('near')) { action.near = true; press('closer', true); } if (q.has('key')) action.key = Math.max(LOW, Math.min(LOW + KEYS - 1, +q.get('key')!)); action.compute(); if (q.has('view')) go(q.get('view')!);
// The songs: the setlist is built in, the transcribed ones are listed in a file beside it, and one of your own may have come along from another piano.
void (async () => {
  const want = q.get('piece') ?? (q.get('sound') ? `take-${q.get('sound')}` : ''), here = () => pieces.findIndex(s => s.id === want), from = Math.max(0, +(q.get('t') ?? 0) || 0), first = Math.max(0, here()); if (want === 'file') try { const [name, data] = JSON.parse(sessionStorage.getItem('file')!) as [string, string]; own(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, name); } catch { /* it was not kept */ }
  const ready = here() >= 0 || !want ? choose(here() < 0 ? first : here(), false, from) : null, tuned = sound(q.get('sound') ?? '');
  if (!hosted) { const r = await fetch(`${TAKES}/index.json${stampV}`).catch(() => null), got = r?.ok ? await r.json() as { id: string; title: string; by: string; length: number; hands: string[] }[] : []; pieces.splice(raw.length, 0, ...got.map(t => ({ ...t, id: `take-${t.id}`, own: t.id, group: SOUNDS.find(s => s.id === t.id)?.album ?? 'More records', rig: {}, events: null })).sort((a, b) => +(a.group === 'More records') - +(b.group === 'More records'))); if (index >= raw.length) index += got.length; }
  await tuned; if (ready) { await ready; list(); } else await choose(Math.max(0, here()), false, from);
  if (q.has('play') && !still) { await Promise.race([p.start(), new Promise(r => setTimeout(r, 1500))]); for (let n = 0; n < 10 && p.ctx?.state !== 'running'; n++) await new Promise(r => setTimeout(r, 100)); if (p.ctx?.state === 'running') await play(true); else toast('Press play to carry on.'); }
})();
/** Pose a chord without audio and draw one frame. */
const snap = (notes: [number, number][] = [], steps = 1) => { p.modes.fill(0); for (const [k, a] of notes) { const i = k - LOW; p.modes[i * 8] = a * (STRING ? 0.002 : REED ? 0.004 : 0.006) * Math.exp((STRING ? -4.6 : -3.3) * i / (KEYS - 1)); p.modes[i * 8 + 1] = p.modes[i * 8] * 0.05; p.focus = i; p.heldLive[i] = 1; } p.modes.fill(1e3, KEYS * 16); p.motion.read(p.modes); p.freeze = true; for (let n = 0; n < 30; n++) p.update(1 / 60); stage.wake(9); stage.settle(); for (let n = 0; n < steps; n++) frame(last + 16); const g = stage.renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return 'ok'; };
Object.assign(window, { tine: { p, stage, action, pickup, noteName, play, snap, go, camera, frame: (dt: number) => { frame(last + dt * 1000); } } }); requestAnimationFrame(frame);
// In the plugin, the host brings the MIDI and keeps the settings.
if (hosted) { body.classList.add('hosted'); $('midi').hidden = $('export').hidden = true; p.onsettings = redraw; p.attach(); }
else { const v = parseFloat(localStorage.getItem('rate') ?? ''); if (v >= SLOWEST && v <= FASTEST) tempo(v); void keyboard.again(() => void p.start()); record(() => ({ track: pieces[index].title, trackId: pieces[index].id, sound: `${KIND}:${soundId() || 'standard'}`, pos: p.position, playing: p.playing, rate: p.rate }), known); }
