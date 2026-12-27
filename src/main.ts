import { EXTRAS, type Extras } from './audio/extras.ts'; import { FACTORY, KEYS, LOW, REED, STRING, type Ev, type Voicing } from './audio/engine.ts'; import { flat, type Rig } from './audio/fx.ts'; import { hosted } from './audio/host.ts'; import { Player } from './audio/player.ts'; import { events, parse } from './music/midi.ts'; import raw from './music/pieces.json';
import { Stage, VIEWS } from './scene/stage.ts'; import { FINISHES as TINE_LIDS, type Finish } from './scene/piano.ts'; import { FINISHES as REED_LIDS } from './scene/reed/piano.ts'; import { PickupView } from './views/pickup.ts'; import { ActionView } from './views/action.ts'; import { setDay } from './views/canvas.ts'; import { noteName } from './palette.ts'; import { fetchSound, KINDS, SOUNDS, type Kind } from './match/sounds.ts'; import { Hands } from './scene/hands.ts'; import { Pianist } from './scene/pianist.ts'; import { isBlack } from './scene/parts.ts';

const FINISHES = REED ? REED_LIDS : TINE_LIDS;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, body = document.body, q = new URLSearchParams(location.search);
type Piece = { id: string; title: string; by: string; note: string; rig: Partial<Rig>; length: number; events: Ev[] };
/** Notes past either end of the keyboard move in by an octave. */
const fold = (k: number) => { while (k < LOW) k += 12; while (k >= LOW + KEYS) k -= 12; return k; };
const pieces: Piece[] = raw.map(p => ({ ...p, rig: p.rig as Partial<Rig>, events: p.ev.map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key: kind === 2 ? key : fold(key), v: v / 127 })) }));
const p = new Player(), stage = new Stage($<HTMLCanvasElement>('stage')), pickup = new PickupView($<HTMLCanvasElement>('pickup'), p, stage);
const action = new ActionView(p, stage, $<HTMLCanvasElement>('graph'), $('labels'), document.querySelector<SVGSVGElement>('#labels svg')!); action.pickup = pickup;
let view = 'piano', index = 0, toastTimer = 0, tuned = ''; const fits = new Map<string, ArrayBuffer | null>();
// Hands play every piece, as worked out for this keyboard (tools/hands).
const hands = new Hands(document.documentElement.dataset.v ?? ''); stage.scene.add(hands.group); hands.want = localStorage.getItem('hands') !== 'off'; p.hands = hands;
stage.piano.pose({ press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: 0, motion: p.motion }, 0); hands.place(stage.piano.caps, isBlack);
stage.fall.line = hands.spot(0, 50, 421)[2]; VIEWS.hands = { name: 'Hands', p: hands.spot(17, 801, 1306), t: hands.spot(0, 51, 418), tall: hands.spot(17, 991, 944), ...(STRING ? { lift: 1 } : {}) };
// And the man they belong to, on a bench at this piano, his right foot at its pedal.
const man = new Pianist(hands, document.documentElement.dataset.v ?? ''); stage.scene.add(man.group); man.want = localStorage.getItem('pianist') !== 'off'; man.place(stage.piano.floor, STRING ? [58, 440] : REED ? [-50, 470] : [90, 450]);
{ VIEWS.bill = { name: 'Bill Evans', p: STRING ? man.spot(1180, 640, 300) : man.spot(-1330, 470, 250), t: man.spot(0, 170, 640), tall: STRING ? man.spot(1330, 900, 230) : man.spot(-1500, 560, 60), fov: 34, ...(STRING ? { lift: 1 } : {}) }; }
const showHands = () => { $('hands').hidden = !hands.track; $('man').hidden = !hands.track || !hands.want; press('hands', hands.want); press('man', man.want); stage.wake(1); };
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
const cam = $<HTMLSelectElement>('camera'), fin = $<HTMLSelectElement>('finish'); for (const [k, v] of Object.entries(VIEWS)) cam.add(new Option(v.name, k)); for (const [k, v] of Object.entries(FINISHES)) fin.add(new Option(v, k)); fin.add(new Option(STRING ? 'Lid off' : 'Cover off', 'off'));
function camera(name: string) { cam.value = name; stage.go(name); slide('explode', name === 'exploded' ? 100 : 0); }
cam.onchange = () => camera(cam.value); fin.onchange = () => { const off = fin.value === 'off'; if (!off) stage.piano.finish(fin.value as Finish); if (off !== stage.coverOff) stage.toggleCover(); stage.reshadow(); };
$<HTMLInputElement>('explode').oninput = e => stage.setShape(0, +(e.target as HTMLInputElement).value / 100);
$('hands').onclick = () => { hands.want = !hands.want; localStorage.setItem('hands', hands.want ? 'on' : 'off'); showHands(); };
$('man').onclick = () => { man.want = !man.want; localStorage.setItem('pianist', man.want ? 'on' : 'off'); showHands(); };
$('lights').onclick = () => { const d = body.classList.toggle('day'); setDay(d); stage.setLights(d); press('lights', d); };

// Playing by hand
const pointers = new Map<number, number>(), el = stage.canvas; let glide = false;
el.addEventListener('pointerdown', e => { if (e.button) return; const k = stage.pick(e); if (!k) return; stage.controls.enabled = false; glide = true; el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, k.key); p.down(k.key + LOW, k.v); stage.wake(1); }, { capture: true });
el.addEventListener('pointermove', e => { if (!glide) { if (!e.buttons && !pickup.over) el.style.cursor = stage.pick(e) ? 'pointer' : 'grab'; return; } if (!pointers.has(e.pointerId)) return; const k = stage.pick(e), was = pointers.get(e.pointerId)!; if (k && k.key !== was) { p.up(was + LOW); p.down(k.key + LOW, k.v); pointers.set(e.pointerId, k.key); } });
const lift = (e: PointerEvent) => { const k = pointers.get(e.pointerId); if (k === undefined) return; p.up(k + LOW); pointers.delete(e.pointerId); if (!pointers.size) { glide = false; stage.controls.enabled = true; } }; el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
const MAP = 'awsedftgyhujk', held = new Map<string, number>(); let octave = 60;
window.addEventListener('keydown', e => {
  const t = e.target as HTMLElement; if (e.metaKey || e.ctrlKey || e.altKey || t.matches?.('select,input[type=text]') || $<HTMLDialogElement>('info').open) return; const k = e.key.toLowerCase();
  if (e.code === 'Space') { if (t.matches?.('button') && t.id !== 'play') return; e.preventDefault(); if (!e.repeat) void toggle(); return; } if (e.repeat) return; if (k === 'shift') p.sustain(1); if (k === 'z') octave = Math.max(36, octave - 12); if (k === 'x') octave = Math.min(84, octave + 12); if (k === 'escape') { if ($('rig').hidden && $('pieces').hidden && view !== 'piano') go('piano'); $('rig').hidden = $('pieces').hidden = true; expanded(); }
  const i = MAP.indexOf(k); if (i >= 0 && k.length === 1 && !held.has(k)) { held.set(k, octave + i); p.down(octave + i, 0.68); }
});
window.addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === 'shift') p.sustain(0); const n = held.get(k); if (n !== undefined) { held.delete(k); p.up(n); } }); window.addEventListener('blur', () => { for (const n of held.values()) p.up(n); held.clear(); p.sustain(0); });
$('midi').onclick = async () => {
  const nav = navigator as Navigator & { requestMIDIAccess?: () => Promise<MIDIAccess> }; if (!nav.requestMIDIAccess) return toast('This browser has no MIDI support. Chrome, Edge and Firefox do.');
  try { await p.start(); const m = await nav.requestMIDIAccess(); const bind = () => { const names: string[] = []; m.inputs.forEach(i => { names.push(i.name ?? 'keyboard'); i.onmidimessage = e => { const [s, a, b] = e.data!; const c = s >> 4; if (c === 9 && b) p.down(a, b / 127); else if (c === 8 || c === 9) p.up(a); else if (c === 11 && a === 64) p.sustain(b / 127); else if (c === 11 && a === 1 && p.sound && !STRING) { p.setSpace(p.wet, p.hiss, b / 127 * 60); for (const k of knobs) k.draw!(); } }; }); $('midi').textContent = names.length ? 'MIDI on' : 'Connect MIDI'; return names; }; m.onstatechange = bind; const n = bind(); toast(n.length ? `Listening to ${n.join(', ')}` : 'No MIDI keyboard found. Plug one in and it will connect.'); } catch { toast('MIDI access was blocked. Allow it in the browser’s site settings.'); }
};

// Setlist and transport
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function choose(i: number, keepRig = hosted) { /* in a plugin the sound settings belong to the project */ index = (i + pieces.length) % pieces.length; const s = pieces[index]; p.load(s.events, s.length); $('title').textContent = s.title; $('by').textContent = s.by; $('end').textContent = clock(s.length); if (!keepRig) { rig(toneOf()); mark(''); } list(); const own = s.id.startsWith('take-'), known = raw.some(r => r.id === s.id); void hands.load(own ? s.id.slice(5) : known ? `${s.id}.${KIND}` : null, s.events.filter(e => e.kind === 1).length, own ? 'takes' : 'hands').then(showHands); void hear(); }
/** A performance on the very piano it was fitted with is played from what its record holds. Any other pairing is not. */
async function hear() { const id = tuned; if (!id || pieces[index].id !== `take-${id}`) { p.setHeard(null); return; } if (!fits.has(id)) fits.set(id, await fetch(`takes/${id}.heard${stampV}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)); if (tuned === id && pieces[index].id === `take-${id}`) p.setHeard(fits.get(id) ?? null); }
function list() { const o = document.querySelector('#pieces ol')!; o.replaceChildren(...pieces.map((s, i) => { const l = document.createElement('li'), b = document.createElement('button'); b.setAttribute('aria-current', String(i === index)); const t = document.createElement('b'), n = document.createElement('span'), d = document.createElement('time'); t.textContent = s.title; n.textContent = `${s.by}. ${s.note}`; d.textContent = clock(s.length); b.append(t, d, n); b.onclick = () => { choose(i); void play(true); $('pieces').hidden = true; expanded(); }; l.append(b); return l; })); }
/** Browsers only run the sound engine on https pages and on this computer's own. */
const able = () => { if (hosted || 'AudioWorkletNode' in window) return true; toast('This browser blocks sound on pages without https. Open open-tine.vercel.app instead.', 7000); return false; };
async function play(on: boolean) { if (on && !able()) return; body.classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); await p.play(on); stage.wake(1); } const toggle = () => play(!p.playing);
$('play').onclick = toggle; $('prev').onclick = () => { const on = p.playing; if (p.position > 3) p.seek(0); else { choose(index - 1); if (on) void play(true); } }; $('next').onclick = () => { const on = p.playing; choose(index + 1); if (on) void play(true); };
p.onend = () => { if (index < pieces.length - 1) { choose(index + 1); void play(true); } else void play(false); };
let seeking = false; const seek = $<HTMLInputElement>('seek'); seek.oninput = () => { seeking = true; $('now').textContent = clock(+seek.value / 1000 * p.length); }; seek.onchange = () => { p.seek(+seek.value / 1000 * p.length); seeking = false; stage.wake(); };
const expanded = () => { $('library').setAttribute('aria-expanded', String(!$('pieces').hidden)); $('rigButton').setAttribute('aria-expanded', String(!$('rig').hidden)); };
$('library').onclick = () => { $('pieces').hidden = !$('pieces').hidden; expanded(); }; $('rigButton').onclick = () => { $('rig').hidden = !$('rig').hidden; expanded(); };
window.addEventListener('pointerdown', e => { const t = e.target as HTMLElement; if (!$('pieces').hidden && !t.closest('#pieces,#library')) { $('pieces').hidden = true; expanded(); } });
$('about').onclick = () => $<HTMLDialogElement>('info').showModal(); document.querySelectorAll<HTMLElement>('[data-close]').forEach(b => { b.onclick = () => { const d = b.closest('dialog'); if (d) d.close(); else { $('rig').hidden = true; expanded(); $('rigButton').focus(); } }; });
async function open(f: File) { try { const m = parse(await f.arrayBuffer()), ev = events(m.notes, m.pedal), s: Piece = { id: 'file', title: m.title.trim() || f.name.replace(/\.midi?$/i, ''), by: 'Your file', note: `${m.notes.length} notes`, rig: { ...p.rig }, length: Math.max(...ev.map(e => e.t)) + 3, events: ev }; pieces.push(s); choose(pieces.length - 1, true); await play(true); $('pieces').hidden = true; expanded(); } catch (e) { toast((e as Error).message || 'That file could not be read.'); } }
$('import').onclick = () => $('file').click(); $<HTMLInputElement>('file').onchange = e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void open(f); (e.target as HTMLInputElement).value = ''; };
window.addEventListener('dragover', e => { e.preventDefault(); body.classList.add('drop'); }); window.addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('drop'); }); window.addEventListener('drop', e => { e.preventDefault(); body.classList.remove('drop'); const f = e.dataTransfer?.files[0]; if (f) void open(f); });

// Sound panel
type Knob = { get: () => number; set: (v: number) => void; lo: number; hi: number; zero?: number; show: (v: number) => string; draw?: () => void }; const knobs: Knob[] = [], pct = (v: number) => `${Math.round(v * 100)}%`, sign = (v: number, u: string, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}${u}`;
const R = (k: keyof Rig, lo = 0, hi = 1, show = pct, zero?: number): Knob => ({ get: () => p.rig[k], set: v => { p.setRig({ [k]: v }); mark(''); if (k === 'volume') slide('volume', v * 100); }, lo, hi, show, zero });
/** The hammers a recorded sound starts from. */
const own = () => p.sound && 'hard' in p.sound ? p.sound.hard : 0;
const FELT: [string, Knob] = [REED || STRING ? 'Hammer felt' : 'Hammer tips', { get: () => p.voicing.hardness - own(), set: v => { p.setVoicing({ hardness: v + own() }); slide('labHard', v * 100); }, lo: -1, hi: 1, zero: 0, show: v => Math.abs(v) < 0.03 ? p.sound ? 'As recorded' : 'Factory' : v > 0 ? `${Math.round(v * 100)} harder` : `${Math.round(-v * 100)} softer` }];
const KNOCK: Knob = { get: () => p.knock, set: v => { p.setKnock(v); action.set({}); }, lo: 0, hi: 3, zero: 1, show: pct }, NOISE: Knob = { get: () => p.noise, set: v => p.setNoise(v), lo: 0, hi: 1, show: pct }, TEMPO: [string, [string, Knob][]] = ['Performance', [['Tempo', { get: () => p.rate, set: v => p.setRate(v), lo: 0.4, hi: 1.6, zero: 1, show: pct }]]];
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
const board = (groups: [string, [string, Knob][]][], into: HTMLElement) => { for (const [name, ks] of groups) {
  const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = name; g.className = 'grid'; into.append(h, g);
  for (const [n, k] of ks) {
    const d = document.createElement('div'); d.className = 'knob'; d.tabIndex = 0; d.setAttribute('role', 'slider'); d.setAttribute('aria-label', n); d.innerHTML = `<svg viewBox="0 0 52 52"><path class="ring" d="${arc(0, 1)}"/><path class="arc"/><circle class="cap" cx="26" cy="26" r="14.5"/><path class="dot"/></svg><span></span><output></output>`; d.querySelector('span')!.textContent = n; g.append(d); const f = (v: number) => (v - k.lo) / (k.hi - k.lo), put = (v: number) => { k.set(Math.max(k.lo, Math.min(k.hi, v))); k.draw!(); }, first = k.get();
    k.draw = () => { const v = k.get(), t = f(v), a = (-225 + 270 * t) * Math.PI / 180; d.querySelector('.arc')!.setAttribute('d', arc(f(k.zero ?? k.lo), t + 1e-4)); d.querySelector('.dot')!.setAttribute('d', `M${26 + 6 * Math.cos(a)} ${26 + 6 * Math.sin(a)}L${26 + 12 * Math.cos(a)} ${26 + 12 * Math.sin(a)}`); d.querySelector('output')!.textContent = k.show(v); d.setAttribute('aria-valuenow', v.toFixed(2)); d.setAttribute('aria-valuetext', k.show(v)); d.setAttribute('aria-valuemin', String(k.lo)); d.setAttribute('aria-valuemax', String(k.hi)); }; k.draw(); knobs.push(k);
    let y = 0, v0 = 0; d.addEventListener('pointerdown', e => { y = e.clientY - e.clientX; v0 = k.get(); d.setPointerCapture(e.pointerId); }); d.addEventListener('pointermove', e => { if (d.hasPointerCapture(e.pointerId)) put(v0 + (y - (e.clientY - e.clientX)) / 170 * (k.hi - k.lo)); }); d.addEventListener('dblclick', () => put(k.zero ?? first)); d.addEventListener('keydown', e => { const s = (k.hi - k.lo) / 40, m = { ArrowUp: s, ArrowRight: s, ArrowDown: -s, ArrowLeft: -s }[e.key]; if (m) { e.preventDefault(); put(k.get() + m); } });
  }
} };
board(groups, $('knobs')); board(kept, $('knobs2'));
const redraw = () => { for (const k of knobs) k.draw!(); slide('volume', p.rig.volume * 100); slide('labHard', (p.voicing.hardness - own()) * 100); };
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
for (const [n, [r, v]] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { p.setVoicing(v); rig({ ...flat, volume: p.rig.volume, ...r }); mark(n); }; $('presets').append(b); }
$('reset').onclick = () => { p.setVoicing({ ...FACTORY, hardness: FACTORY.hardness + own() }); p.setSpace(1, 1, 0); p.setNoise(0.35); p.setKnock(1); p.setExtras(EXTRAS); p.setRate(1); tap(LAST); rig({ ...toneOf(), volume: 0.8 }); mark(''); };
$<HTMLInputElement>('volume').oninput = e => p.setRig({ volume: +(e.target as HTMLInputElement).value / 100 });
const TAPS = STRING ? [['Microphones', 'The two microphones over the strings, with nothing added.'], ['Tape', 'The full signal: tone, tape, echo and room.']] as const : REED ? [['Reed', 'The bare steel, as if you put your ear to the reed bar with the amp off.'], ['Pickup', 'The changing charge on the pickup plate, before any electronics.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the two speakers in the lid and the room.']] as const : [['Tine', 'The bare steel, as if you put your ear to the harp with the amp off.'], ['Pickup', 'From the coils, with the preamp’s tone but none of its drive.'], ['Preamp', 'After the preamp’s drive, before the tone controls and effects.'], ['Speaker', 'The full signal, through the cabinet and the room.']] as const;
const LAST = TAPS.length - 1;
function tap(i: number) { p.setTap(STRING ? [1, 3][i] : i); $('taps').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); $('tapText').textContent = TAPS[i][1]; } TAPS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => tap(i); $('taps').append(b); }); tap(LAST);
pickup.onvoice = () => { for (const k of knobs) k.draw!(); }; $('voicingReset').onclick = () => { p.setVoicing({ ...FACTORY }); redraw(); };
$('export').onclick = () => { const s = pieces[index], b = $<HTMLButtonElement>('export'), w = new Worker(`export-worker.js${document.documentElement.dataset.v}`, { type: 'module' }); b.disabled = true; w.onmessage = ({ data }) => { if (data.file) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data.file], { type: 'audio/wav' })); a.href = u; a.download = `${s.title}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); w.terminate(); b.disabled = false; b.textContent = 'Save as WAV'; } else b.textContent = `Rendering ${Math.round(data.done * 100)}%`; }; w.onerror = () => { b.disabled = false; b.textContent = 'Save as WAV'; toast('The WAV could not be rendered.'); }; w.postMessage({ ev: s.events, length: s.length, rig: p.rig, voicing: p.voicing, noise: p.noise, knock: p.knock, rate: p.rate, sound: p.sound, wet: p.wet, hiss: p.hiss, vibrato: p.vibrato, heard: p.heard, extras: p.extras }); };

// Which instrument: a measured one, or one matched to a recording. Those of the other kinds live on their own pages.
const KIND: Kind = STRING ? 'string' : REED ? 'reed' : 'tine', which = $<HTMLSelectElement>('sound'), stampV = document.documentElement.dataset.v ?? '';
for (const [k, x] of Object.entries(KINDS)) { const g = document.createElement('optgroup'); g.label = x.group; g.append(new Option(x.own, `${k}:`)); which.append(g); const albums = new Map([['', g]]); for (const s of SOUNDS) if (s.kind === k) { const n = s.album ?? ''; let a = albums.get(n); if (!a) { albums.set(n, a = document.createElement('optgroup')); a.label = n; which.append(a); } a.append(new Option(s.name, `${k}:${s.id}`)); } }
/** The performance a sound was matched to, if its notes are kept here. */
async function take(id: string) {
  const at = pieces.findIndex(s => s.id === `take-${id}`); if (at >= 0) return at; const r = await fetch(`takes/${id}.json${stampV}`).catch(() => null); if (!r?.ok) return -1;
  const t = await r.json() as { title: string; by: string; note: string; length: number; ev: [number, number, number, number, number?, number?, number[]?][] }; return pieces.push({ id: `take-${id}`, title: t.title, by: t.by, note: t.note, rig: {}, length: t.length, events: t.ev.map(([m, kind, key, v, lean, end, shape]) => kind === 5 ? { t: 0, kind, key: 0, v: v / 1000, curve: shape!.map(x => x / 1000) } : ({ t: m / 1000, kind: kind as Ev['kind'], key: kind > 1 ? key : fold(key), v: v / 127, ...(end === undefined ? {} : { lean, end: end / 1000, shape }) })) }) - 1;
}
/** The settings a piece is heard with. A matched sound is left as its record had it. */
const toneOf = () => ({ ...flat, ...(STRING || p.sound ? {} : pieces[index].rig), volume: p.rig.volume });
async function sound(id: string) {
  const s = SOUNDS.find(x => x.id === id && x.kind === KIND); which.value = `${KIND}:${s ? id : ''}`; const u = new URL(location.href); if (s) u.searchParams.set('sound', id); else u.searchParams.delete('sound'); history.replaceState(null, '', u);
  $('presets').hidden = $('knobs').hidden = !!s; $('knobs2').hidden = !s; $('soundNote').hidden = !s; $('soundNote').textContent = s?.note ?? '';
  try { if (s) { which.disabled = true; await p.setSound(await fetchSound(id, stampV)); const at = await take(id); if (!hosted) { if (at >= 0 && !p.playing && !p.position && !q.has('piece')) choose(at); else rig(toneOf()); } list(); } else { await p.setSound(null); if (!hosted) rig(toneOf()); } } catch (e) { toast((e as Error).message); return sound(''); } finally { which.disabled = false; } tuned = s ? id : ''; void hear(); redraw();
}
which.onchange = () => { const [k, id] = which.value.split(':') as [Kind, string]; if (k === KIND) return void sound(id); const u = new URL((KIND === 'tine' ? '' : '../') + KINDS[k].page + 'index.html', location.href); if (id) u.searchParams.set('sound', id); if (!pieces[index].id.startsWith('take') && pieces[index].id !== 'file') u.searchParams.set('piece', pieces[index].id); if (view !== 'piano') u.searchParams.set('view', view); location.href = u.href; };
void sound(q.get('sound') ?? '');

// Action view controls
function facts() { const f = action.facts(); $('labNote').textContent = f.name; $('labKey').textContent = f.name; $('labNow').textContent = `${f.now}. ${f.slow}`; $('fPeak').textContent = f.peak; $('fContact').textContent = f.contact; $('fSpeed').textContent = f.speed; $('fSwing').textContent = f.swing; }
action.onchange = facts; $('strike').onclick = () => action.strike(); $('slow').onclick = () => { const on = !action.slow; $('lab').classList.toggle('slow', on); press('slow', on); action.setSlow(on); action.look(0.6); }; $('closer').onclick = () => { action.near = !action.near; press('closer', action.near); action.look(); }; $('keyDown').onclick = () => action.set({ key: action.key - 1 }); $('keyUp').onclick = () => action.set({ key: action.key + 1 }); $<HTMLInputElement>('labTouch').oninput = e => action.set({ velocity: +(e.target as HTMLInputElement).value / 100 }); $<HTMLInputElement>('labHard').oninput = e => { p.setVoicing({ hardness: +(e.target as HTMLInputElement).value / 100 + own() }); action.set({}); for (const k of knobs) k.draw!(); };

// Frame loop. ?still draws only when asked, for screenshots on machines without a GPU.
const still = q.has('still');
new ResizeObserver(() => stage.resize()).observe(stage.canvas); let last = performance.now();
function frame(now: number) {
  if (!still) requestAnimationFrame(frame); const dt = still ? Math.min(0.5, (now - last) / 1000) : Math.min(0.1, (now - last) / 1000); last = now; p.update(dt); stage.zones = p.zones; action.update(dt); stage.fall.back = hands.shown; if (stage.fall.update(dt, p, body.classList.contains('day'), stage.camera.position)) stage.wake(0.1);
  if (man.update(dt, p.position, p.pedal, stage.lights, stage.camera.position, stage.controls.target)) stage.reshadow();
  if (hands.update(dt, p.position, stage.apart ? 0 : Math.max(0, 1 - stage.shape[0] * 12))) stage.reshadow();
  stage.frame(dt, { press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: p.pedal, motion: p.motion }, action.pose); pickup.draw(dt, action.pose.motion, !action.slow); if (view !== 'piano') { action.drawLabels(); action.drawGraph(); if (action.playing) facts(); }
  if (!seeking) { const t = p.position; slide('seek', p.length ? t / p.length * 1000 : 0); $('now').textContent = clock(t); }
}
// The single key is built once the page has come to rest, or when it is first asked for.
if (!still) setTimeout(() => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f)))(() => { void stage.one; pickup.warm(); void stage.renderer.compileAsync(stage.one.all, stage.camera, stage.scene); }), 1200);
const start = Math.max(0, pieces.findIndex(s => s.id === q.get('piece'))); choose(start); stage.resize();
if (q.has('camera') && VIEWS[q.get('camera')!]) { stage.jump(q.get('camera')!); cam.value = q.get('camera')!; slide('explode', cam.value === 'exploded' ? 100 : 0); } if (q.has('t')) p.seek(+q.get('t')!); if (q.has('day')) $('lights').click(); if (q.has('near')) { action.near = true; press('closer', true); } if (q.has('key')) action.key = Math.max(LOW, Math.min(LOW + KEYS - 1, +q.get('key')!)); action.compute(); if (q.has('view')) go(q.get('view')!);
/** Pose a chord without audio and draw one frame. */
const snap = (notes: [number, number][] = [], steps = 1) => { p.modes.fill(0); for (const [k, a] of notes) { const i = k - LOW; p.modes[i * 8] = a * (STRING ? 0.002 : REED ? 0.004 : 0.006) * Math.exp((STRING ? -4.6 : -3.3) * i / (KEYS - 1)); p.modes[i * 8 + 1] = p.modes[i * 8] * 0.05; p.focus = i; p.heldLive[i] = 1; } p.modes.fill(1e3, KEYS * 16); p.motion.read(p.modes); p.freeze = true; for (let n = 0; n < 30; n++) p.update(1 / 60); stage.wake(9); stage.settle(); for (let n = 0; n < steps; n++) frame(last + 16); const g = stage.renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return 'ok'; };
Object.assign(window, { tine: { p, stage, action, pickup, noteName, play, snap, go, camera, frame: (dt: number) => { frame(last + dt * 1000); } } }); requestAnimationFrame(frame);
// In the plugin, the host brings the MIDI and keeps the settings.
if (hosted) { body.classList.add('hosted'); $('midi').hidden = $('export').hidden = true; p.onsettings = redraw; p.attach(); }
