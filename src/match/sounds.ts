// The sounds you can pick, for every instrument. The measured pianos are built in; the recorded ones are files of numbers, fetched when chosen.
import type { Sound } from './sound.ts'; import type { KeySound } from './keys.ts';
export type AnySound = Sound | KeySound; export type Kind = 'tine' | 'reed' | 'string' | 'upright';
/** Whose sounds and hands a piano uses. The upright shares the grand's. */
export const family = (k: Kind): Kind => k === 'upright' ? 'string' : k;
/** `album`: the heading it stands under in the list, when it came with a whole record. */
export type Pick = { id: string; kind: Kind; name: string; note: string; album?: string };
export const SOUNDS: Pick[] = [
  { id: 'fml', kind: 'reed', name: 'For My Ladies', note: 'Matched to the Wurlitzer alone in “For My Ladies”, live in Copenhagen.' },
  { id: 'keepon', kind: 'tine', name: 'Keep On', note: 'Matched to the Rhodes alone at the start of Alfa Mist’s “Keep On”.' },
  { id: 'crystal-silence', kind: 'tine', name: 'Chick Corea, Crystal Silence', note: 'Matched to the Rhodes alone in “Crystal Silence” from Return to Forever, 1972.' },
  { id: 'evans-alone', kind: 'string', name: 'A Time for Love', album: 'Bill Evans, Alone (1968)', note: 'Matched to “A Time for Love” from Alone, 1968.' },
  { id: 'evans-rainyday', kind: 'string', name: 'Here’s That Rainy Day', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Here’s That Rainy Day” from Alone, 1968.' },
  { id: 'a68-midnightmood', kind: 'string', name: 'Midnight Mood', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Midnight Mood” from Alone, 1968.' },
  { id: 'a68-clearday', kind: 'string', name: 'On a Clear Day', album: 'Bill Evans, Alone (1968)', note: 'Matched to “On a Clear Day” from Alone, 1968.' },
  { id: 'a68-neverletmego', kind: 'string', name: 'Never Let Me Go', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Never Let Me Go” from Alone, 1968.' },
  { id: 'a68-medley', kind: 'string', name: 'All the Things You Are / Midnight Mood', album: 'Bill Evans, Alone (1968)', note: 'Matched to “All the Things You Are / Midnight Mood” from Alone, 1968.' },
  { id: 'a68-timeforlove2', kind: 'string', name: 'A Time for Love, alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “A Time for Love, alternate take” from Alone, 1968.' },
  { id: 'a68-clearday2', kind: 'string', name: 'On a Clear Day, alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “On a Clear Day, alternate take” from Alone, 1968.' },
  { id: 'a68-lonely', kind: 'string', name: 'The Two Lonely People', album: 'Bill Evans, Alone (1968)', note: 'Matched to “The Two Lonely People” from Alone, 1968.' },
  { id: 'a68-rainyday2', kind: 'string', name: 'Here’s That Rainy Day, alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Here’s That Rainy Day, alternate take” from Alone, 1968.' },
  { id: 'a68-timeforlove3', kind: 'string', name: 'A Time for Love, second alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “A Time for Love, second alternate take” from Alone, 1968.' },
  { id: 'a68-midnightmood2', kind: 'string', name: 'Midnight Mood, alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Midnight Mood, alternate take” from Alone, 1968.' },
  { id: 'a68-neverletmego2', kind: 'string', name: 'Never Let Me Go, alternate take', album: 'Bill Evans, Alone (1968)', note: 'Matched to “Never Let Me Go, alternate take” from Alone, 1968.' },
  { id: 'a75-touch', kind: 'string', name: 'The Touch of Your Lips', album: 'Bill Evans, Alone (Again) (1975)', note: 'Matched to “The Touch of Your Lips” from Alone (Again), 1975.' },
  { id: 'a75-sweetway', kind: 'string', name: 'In Your Own Sweet Way', album: 'Bill Evans, Alone (Again) (1975)', note: 'Matched to “In Your Own Sweet Way” from Alone (Again), 1975.' },
  { id: 'a75-happy', kind: 'string', name: 'Make Someone Happy', album: 'Bill Evans, Alone (Again) (1975)', note: 'Matched to “Make Someone Happy” from Alone (Again), 1975.' },
  { id: 'a75-fool', kind: 'string', name: 'What Kind of Fool Am I', album: 'Bill Evans, Alone (Again) (1975)', note: 'Matched to “What Kind of Fool Am I” from Alone (Again), 1975.' },
  { id: 'a75-people', kind: 'string', name: 'People', album: 'Bill Evans, Alone (Again) (1975)', note: 'Matched to “People” from Alone (Again), 1975.' },
  { id: 'c73-porgy', kind: 'string', name: 'I Loves You, Porgy', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “I Loves You, Porgy” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-bolinas', kind: 'string', name: 'Hullo Bolinas', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “Hullo Bolinas” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-beautiful', kind: 'string', name: 'But Beautiful', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “But Beautiful” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-spring', kind: 'string', name: 'You Must Believe in Spring', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “You Must Believe in Spring” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-lovelis', kind: 'string', name: 'You Don’t Know What Love Is', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “You Don’t Know What Love Is” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-bminor', kind: 'string', name: 'B Minor Waltz', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “B Minor Waltz” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-allofyou', kind: 'string', name: 'All of You', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “All of You” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'c73-reflections', kind: 'string', name: 'Reflections in D', album: 'Bill Evans, Solo Piano at Carnegie Hall (1973 to 1978)', note: 'Matched to “Reflections in D” from Solo Piano at Carnegie Hall, 1973 to 1978.' },
  { id: 'a63-fool1', kind: 'string', name: 'What Kind of Fool Am I, take 1', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “What Kind of Fool Am I, take 1” from The Solo Sessions, 1963.' },
  { id: 'a63-favorite', kind: 'string', name: 'My Favorite Things medley', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “My Favorite Things medley” from The Solo Sessions, 1963.' },
  { id: 'a63-fallinlove', kind: 'string', name: 'When I Fall in Love', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “When I Fall in Love” from The Solo Sessions, 1963.' },
  { id: 'a63-spartacus', kind: 'string', name: 'Spartacus / Nardis', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Spartacus / Nardis” from The Solo Sessions, 1963.' },
  { id: 'a63-everything', kind: 'string', name: 'Everything Happens to Me', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Everything Happens to Me” from The Solo Sessions, 1963.' },
  { id: 'a63-april', kind: 'string', name: 'April in Paris', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “April in Paris” from The Solo Sessions, 1963.' },
  { id: 'a63-allthethings', kind: 'string', name: 'All the Things You Are', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “All the Things You Are” from The Solo Sessions, 1963.' },
  { id: 'a63-santa', kind: 'string', name: 'Santa Claus Is Coming to Town', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Santa Claus Is Coming to Town” from The Solo Sessions, 1963.' },
  { id: 'a63-porgy', kind: 'string', name: 'I Loves You, Porgy', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “I Loves You, Porgy” from The Solo Sessions, 1963.' },
  { id: 'a63-fool2', kind: 'string', name: 'What Kind of Fool Am I, take 2', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “What Kind of Fool Am I, take 2” from The Solo Sessions, 1963.' },
  { id: 'a63-tostay', kind: 'string', name: 'Love Is Here to Stay', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Love Is Here to Stay” from The Solo Sessions, 1963.' },
  { id: 'a63-ornithology', kind: 'string', name: 'Ornithology', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Ornithology” from The Solo Sessions, 1963.' },
  { id: 'a63-autumn', kind: 'string', name: 'Autumn in New York medley', album: 'Bill Evans, The Solo Sessions (1963)', note: 'Matched to “Autumn in New York medley” from The Solo Sessions, 1963.' },
  { id: 'evans-peacepiece', kind: 'string', name: 'Bill Evans, Peace Piece', note: 'Matched to “Peace Piece”, 1958.' },
  { id: 'jarrett-koln', kind: 'string', name: 'Keith Jarrett, Köln', note: 'Matched to The Köln Concert, Part II c, 1975.' },
  { id: 'jarrett-melody', kind: 'string', name: 'Keith Jarrett, Melody at Night', note: 'Matched to “Be My Love” from The Melody at Night, With You, 1999.' },
];
const files = new Map<string, Promise<AnySound>>();
export const fetchSound = (id: string, v = '') => { let f = files.get(id); if (!f) files.set(id, f = fetch(`sounds/${id}.json${v}`).then(r => { if (!r.ok) throw new Error('That sound could not be loaded.'); return r.json() as Promise<AnySound>; })); f.catch(() => files.delete(id)); return f; };
