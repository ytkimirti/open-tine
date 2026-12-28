// Runs at the top of the page, before anything else is here: sends for all that the first song needs at once, instead of one thing after the other finds out what it wants.
// tools/build.ts puts it into index.html. If a line here is wrong nothing breaks, the page then fetches that file itself.
import type { Kind } from './match/sounds.ts'; import { family, first } from './first.ts'; import { fileAt } from './files.ts';
/** The code each piano needs, and the few sounds that are not for a grand. */
declare const CHUNKS: Record<Kind, string[]>, OTHERS: Record<string, Kind>;
if (!('__JUCE__' in window)) {
  const { sound, kind, piece } = first(new URLSearchParams(location.search), false, id => OTHERS[id] ?? (id ? 'string' : undefined)), id = /^take-(.+)/.exec(piece)?.[1], k = family(kind);
  const link = (rel: string, href: string) => { const l = document.createElement('link'); l.rel = rel; if (rel === 'preload') { l.as = 'fetch'; l.crossOrigin = 'anonymous'; } l.href = href; const done = new Promise<void>(r => { l.onload = l.onerror = () => r(); }); document.head.append(l); return done; }, get = (path: string) => link('preload', fileAt(path));
  let who = 'man'; try { who = localStorage.getItem('hands') === 'off' ? '' : localStorage.getItem('pianist') === 'off' ? 'hands' : 'man'; } catch { /* not allowed to look */ }
  // In the order it is needed: the piano, its sound and its song while the piano is being built, and then whoever plays it, who is by far the biggest.
  void Promise.all([...CHUNKS[kind].map(c => link('modulepreload', c)), get('takes/index.json'), ...(kind === 'upright' ? [get('upright/piano.bin')] : [])])
    .then(() => Promise.all([...(sound ? [get(`sounds/${sound}.json`)] : []), ...(id ? [get(`takes/${id}.json`), get(`takes/${id}.heard`)] : []), fetch(fileAt(`${k === 'string' ? 'string/' : k === 'reed' ? 'reed/' : ''}worklet.js`)).then(r => r.arrayBuffer()).catch(() => {})]))
    .then(() => { if (who) { void get('hands/hand.json'); void get('hands/hand.bin'); if (id) void get(`takes/${id}${(OTHERS[id] ?? 'string') === k ? '' : `.${k}`}.hands`); } if (who === 'man') { void get('pianist/man.json'); void get('pianist/man.bin'); } });
}
