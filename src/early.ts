// Runs at the top of the page, before anything else is here: sends for all that the first song needs at once, instead of one thing after the other finds out what it wants.
// tools/build.ts puts it into index.html. If a line here is wrong nothing breaks, the page then fetches that file itself.
import type { Kind } from './match/sounds.ts'; import { family, first, WORDS } from './first.ts'; import { fileAt } from './files.ts'; import { MEN, seated, type Id } from './scene/men/who.ts';
/** The code each piano needs, and the few sounds that are not for a grand. */
declare const CHUNKS: Record<Kind, string[]>, OTHERS: Record<string, Kind>, /** The code of each man at each piano, */ PLAYERS: Record<Kind, Record<string, string>>, /** and the songs that belong to another than the first of them. */ WHOSE: Record<string, Id>;
if (!('__JUCE__' in window)) {
  const q = new URLSearchParams(location.search), { sound, kind, piece } = first(q, false, id => OTHERS[id] ?? (id ? 'string' : undefined)), id = /^take-(.+)/.exec(piece)?.[1], k = family(kind);
  const link = (rel: string, href: string) => { const l = document.createElement('link'); l.rel = rel; if (rel === 'preload') { l.as = 'fetch'; l.crossOrigin = 'anonymous'; } l.href = href; const done = new Promise<void>(r => { l.onload = l.onerror = () => r(); }); document.head.append(l); return done; }, get = (path: string) => link('preload', fileAt(path));
  let who = 'man'; try { who = localStorage.getItem('hands') === 'off' ? '' : localStorage.getItem('pianist') === 'off' ? 'hands' : 'man'; } catch { /* not allowed to look */ }
  // A picture of the piano to look at until it can be drawn (tools/first.ts), unless it would stand in another light or be seen from elsewhere.
  let plain = !['camera', 'view', 'day', 'light', 'near', 'still'].some(k => q.has(k)); try { plain &&= (localStorage.getItem('light') ?? 'lamp') === 'lamp' && localStorage.getItem('rainbow') !== 'on'; } catch { /* as above */ }
  // The camera keeps its distance in a wide window, and in a narrow one, where it cannot go further away; in between the piano keeps its width. An upright tablet lies between two of the pictures and gets none.
  const a = innerWidth / innerHeight, shape = a >= 1.55 ? 'wide' : a >= 1 ? 'square' : a <= 0.6 ? 'tall' : ''; let there: Promise<unknown> = Promise.resolve();
  if (plain && shape) { const l = new Image(), e = document.documentElement; l.fetchPriority = 'high'; l.src = fileAt(`first/${WORDS[kind]}-${shape}.webp`); there = l.decode().catch(() => {}); e.style.setProperty('--first', `url("${l.src}")`); if (shape === 'square') e.style.setProperty('--fit', '100% auto'); e.classList.add('pictured'); }
  /** The page starts to work once that picture is on the screen, or soon if it takes long: nothing can be painted while it does. */
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms)); (window as { openTineShown?: Promise<unknown> }).openTineShown = Promise.race([there.then(() => new Promise(r => requestAnimationFrame(() => setTimeout(r)))), wait(700)]);
  // In the order it is needed: the piano, its sound and its song while the piano is being built, and then whoever plays it, who is by far the biggest.
  void Promise.all([...CHUNKS[kind].map(c => link('modulepreload', c)), get('takes/index.json'), ...(kind === 'upright' ? [get('upright/piano.pack')] : [])])
    .then(() => Promise.all([...(sound ? [get(`sounds/${sound}.json`)] : []), ...(id ? [get(`takes/${id}.json`), get(`takes/${id}.heard`)] : []), fetch(fileAt(`${k === 'string' ? 'string/' : k === 'reed' ? 'reed/' : ''}worklet.js`)).then(r => r.arrayBuffer()).catch(() => {})]))
    .then(() => { if (who) { void get('hands/hand.json'); void get('hands/hand.pack'); if (id) void get(`takes/${id}${(OTHERS[id] ?? 'string') === k ? '' : `.${k}`}.hands`); } if (who === 'man') { let picked = q.get('pianist'); try { picked ??= localStorage.getItem('sitter'); } catch { /* as above */ } const he = seated({}, picked ?? WHOSE[id ?? '']), { folder } = MEN[he], code = PLAYERS[kind][he]; if (code) void link('modulepreload', code); void get(`${folder}/man.json`); void get(`${folder}/man.pack`); } });
}
