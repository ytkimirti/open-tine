// The computer's keys, the same as in Reel: they move through the song and change its speed, so that both of your hands and eyes can stay with the music.
import type { Player } from './audio/player.ts';
/** A tap on Z or X jumps this many seconds; held for longer than a tap, they run through the song at this many times its speed. */
export const STEP = 2.5, FAST = 5, TAP = 300; export const SLOWEST = 0.25, FASTEST = 2;
/** Where a held Z (-1) or X (1) has got to after `s` more seconds. While the song plays on by itself, only the rest is added. */
export const run = (at: number, dir: number, s: number, playing: boolean, rate: number) => at + dir * (playing ? FAST - dir * rate : FAST) * s;
export const faster = (rate: number, by: number) => Math.min(FASTEST, Math.max(SLOWEST, Math.round((rate + by) * 100) / 100));
type Page = { player: () => Player; toggle: () => void; /** Set the speed and say so. */ speed: (v: number) => void; escape: () => void; /** The keys from above, and back. */ top: () => void; /** The film, and back. */ film: () => void; /** The whole screen, and back. */ full: () => void; /** The falling notes, on or off. */ notes: () => void; /** The next light. */ light: () => void; /** Open the list of songs or of pianos. */ find: (what: 'pieces' | 'instruments') => void; /** Whether the keys mean something else just now. */ busy: () => boolean; log: (type: string, data?: Record<string, unknown>) => void };
const NUDGE: Record<string, number> = { z: -1, x: 1 }, SPEED: Record<string, number> = { q: -0.05, w: 0.05 };
export function shortcuts(page: Page) {
  let held: { dir: number; began: number; last: number; swept: boolean; raf: number } | null = null, repeated = 0;
  const stop = () => { if (!held) return; cancelAnimationFrame(held.raf); const p = page.player(); if (held.swept && !p.playing) p.seek(p.position); held = null; };
  const tick = (now: number) => {
    if (!held) return; const p = page.player(); if (now - held.began < TAP) held.last = now;
    else if (!p.playing || now - held.last >= 120) { /* playing, it goes in jumps, so that you hear where you are */ const t = run(p.position, held.dir, (now - held.last) / 1000, p.playing, p.rate); held.last = now; held.swept = true; if (p.playing) p.seek(t); else p.scrub(t); }
    held.raf = requestAnimationFrame(tick);
  };
  window.addEventListener('keydown', e => {
    const t = e.target as HTMLElement; if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || page.busy() || t.matches?.('select,textarea,input:not([type=range],[type=checkbox])')) return; const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) page.toggle(); }
    else if (NUDGE[k]) { if (e.repeat) return; stop(); page.log('act', { name: k === 'z' ? 'back' : 'forward', via: 'key' }); const p = page.player(), now = performance.now(); p.seek(p.position + NUDGE[k] * STEP); held = { dir: NUDGE[k], began: now, last: now, swept: false, raf: requestAnimationFrame(tick) }; }
    else if (SPEED[k]) { const now = performance.now(); if (e.repeat && now - repeated < 150) return; repeated = now; page.log('act', { name: k === 'q' ? 'slower' : 'faster', via: 'key' }); page.speed(faster(page.player().rate, SPEED[k])); }
    else if (k === 'escape') page.escape();
    else if (k === 't') { if (e.repeat) return; page.log('act', { name: 'top', via: 'key' }); page.top(); }
    else if (k === 'c') { if (e.repeat) return; page.log('act', { name: 'cinema', via: 'key' }); page.film(); }
    else if (k === 'f') { if (e.repeat) return; page.log('act', { name: 'full screen', via: 'key' }); page.full(); }
    else if (k === 'n') { if (e.repeat) return; page.log('act', { name: 'notes', via: 'key' }); page.notes(); }
    else if (k === 'l') { if (e.repeat) return; page.log('act', { name: 'light', via: 'key' }); page.light(); }
    else if (k === '/' || k === 'p') { e.preventDefault(); page.find(k === 'p' ? 'instruments' : 'pieces'); }
  });
  window.addEventListener('keyup', e => { if (held && NUDGE[e.key.toLowerCase()] === held.dir) stop(); }); window.addEventListener('blur', stop);
}
/** Keys that do something here, for the log. */
export const known = (e: KeyboardEvent) => e.code === 'Space' || /^(z|x|q|w|t|c|f|n|l|p|\/|escape|tab)$/i.test(e.key);
