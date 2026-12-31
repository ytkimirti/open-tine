// The touchpad while a song is being learned, the same as in Reel: up and down moves the song exactly as far as your fingers go, sideways moves along the keys, and a pinch makes the keys wider or narrower.
import type { Player } from './audio/player.ts';
/** How long after the last scroll the song sounds again, ms, and how long after a sideways one the picture follows the music again. A touchpad scrolls dozens of times a second: with a jump of the sound at each, all you hear is stutter. */
export const SETTLE = 180, LOOSE = 4000; /** The narrowest and widest a white key gets, pixels. */ export const NARROW = 6, WIDEST = 80;
export const pinch = (size: number, dy: number, fit: number) => Math.min(Math.max(WIDEST, fit), Math.max(Math.min(NARROW, fit), size * (1 - dy * 0.003)));
/** The middle of a picture `wide` across, as near to `c` as it can be without showing what is past `a` or `b`. */
export const within = (c: number, wide: number, a: number, b: number) => wide >= b - a ? (a + b) / 2 : Math.min(b - wide / 2, Math.max(a + wide / 2, c));
type Roll = { readonly learning: boolean; /** Pixels to a second of the song. */ readonly pace: number; /** Move along the keys by that many pixels. */ slide: (px: number) => void; pinch: (dy: number) => void; wake: (s?: number) => void };
export function scrolling(el: HTMLElement, roll: Roll, p: Player, /** Whether there is a song to move. */ ready: () => boolean, /** It was taken to its end while it played. */ stop: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = () => { if (!p.swiping) return; if (p.playing && p.position >= p.length - 0.05) stop(); else p.seek(p.position); roll.wake(); };
  el.addEventListener('wheel', e => {
    if (!roll.learning) return; e.preventDefault(); const by = e.deltaMode === 1 ? 16 : 1 /* Firefox counts a mouse wheel in lines */, dx = e.deltaX * by, dy = e.deltaY * by;
    if (e.ctrlKey || e.metaKey) roll.pinch(dy); else if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) roll.slide(dx || dy);
    else if (ready() && p.length) { p.swipe(p.position + dy / roll.pace); clearTimeout(timer); timer = setTimeout(settle, SETTLE); }
    roll.wake();
  }, { passive: false });
}
