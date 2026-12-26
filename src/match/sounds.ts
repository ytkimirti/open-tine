// The sounds you can pick, for every instrument. The measured pianos are built in; the recorded ones are files of numbers, fetched when chosen.
import type { Sound } from './sound.ts'; import type { KeySound } from './keys.ts';
export type AnySound = Sound | KeySound; export type Kind = 'tine' | 'reed' | 'string';
export type Pick = { id: string; kind: Kind; name: string; note: string };
/** Where each instrument's page is, and the name of its own sound. */
export const KINDS: Record<Kind, { page: string; group: string; own: string; note: string }> = {
  string: { page: 'string/', group: 'Piano', own: 'Concert grand', note: 'The measured concert grand, as it is.' },
  tine: { page: '', group: 'Rhodes', own: 'Tine piano', note: 'The measured tine piano, as it is.' },
  reed: { page: 'reed/', group: 'Wurlitzer', own: 'Reed piano', note: 'The measured reed piano, as it is.' },
};
export const SOUNDS: Pick[] = [
  { id: 'fml', kind: 'reed', name: 'For My Ladies', note: 'Matched to the Wurlitzer alone in “For My Ladies”, live in Copenhagen.' },
  { id: 'keepon', kind: 'tine', name: 'Keep On', note: 'Matched to the Rhodes alone at the start of Alfa Mist’s “Keep On”.' },
  { id: 'crystal-silence', kind: 'tine', name: 'Chick Corea, Crystal Silence', note: 'Matched to the Rhodes alone in “Crystal Silence” from Return to Forever, 1972.' },
  { id: 'evans-alone', kind: 'string', name: 'Bill Evans, A Time for Love', note: 'Matched to “A Time for Love” from Alone, 1968.' },
  { id: 'evans-rainyday', kind: 'string', name: 'Bill Evans, Rainy Day', note: 'Matched to “Here’s That Rainy Day” from Alone, 1968.' },
  { id: 'evans-peacepiece', kind: 'string', name: 'Bill Evans, Peace Piece', note: 'Matched to “Peace Piece”, 1958.' },
  { id: 'jarrett-koln', kind: 'string', name: 'Keith Jarrett, Köln', note: 'Matched to The Köln Concert, Part II c, 1975.' },
  { id: 'jarrett-melody', kind: 'string', name: 'Keith Jarrett, Melody at Night', note: 'Matched to “Be My Love” from The Melody at Night, With You, 1999.' },
];
const files = new Map<string, Promise<AnySound>>();
export const fetchSound = (id: string, v = '') => { let f = files.get(id); if (!f) files.set(id, f = fetch(`sounds/${id}.json${v}`).then(r => { if (!r.ok) throw new Error('That sound could not be loaded.'); return r.json() as Promise<AnySound>; })); f.catch(() => files.delete(id)); return f; };
