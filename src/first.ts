// What an address opens with. Shared by the page and by the few lines at its top that fetch all of it at once (src/early.ts).
import type { Kind } from './match/sounds.ts';
export const WORDS: Record<Kind, string> = { string: 'grand', upright: 'upright', tine: 'rhodes', reed: 'wurlitzer' };
/** The kind of keyboard and strings a piano shares its sounds and hands with. */
export const family = (k: Kind): Kind => k === 'upright' ? 'string' : k;
export const isKind = (w: string | null) => (Object.keys(WORDS) as Kind[]).find(k => WORDS[k] === w || k === w);
/** `kindOf` tells which piano a sound was made for. */
export function first(q: URLSearchParams, hosted: boolean, kindOf: (sound: string) => Kind | undefined) {
  /** What an address that names no song opens with, on the piano tuned to it unless it names another. The plugin has only the setlist. */
  const start = hosted || q.has('piece') || q.has('sound') ? '' : 'evans-alone', sound = q.get('sound') ?? (family(isKind(q.get('piano')) ?? 'string') === 'string' ? start : '');
  return { sound, kind: isKind(q.get('piano')) ?? kindOf(sound) ?? 'tine' as Kind, piece: q.get('piece') ?? (q.get('sound') || start ? `take-${q.get('sound') || start}` : '') };
}
