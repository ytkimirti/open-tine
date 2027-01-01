// Who can sit at the piano, and who sits there for which song. Nothing heavy in here: the page, the few lines at its top (src/early.ts) and the build all read it.
import { has } from '../../files.ts';
export type Id = 'evans' | 'gould' | 'rachmaninoff' | 'jarrett' | 'monk' | 'chopin';
/** `folder`: where his files are, under static/. */
export const MEN: Record<Id, { name: string; folder: string }> = {
  evans: { name: 'Bill Evans', folder: 'pianist' },
  gould: { name: 'Glenn Gould', folder: 'pianist/gould' },
  rachmaninoff: { name: 'Sergei Rachmaninoff', folder: 'pianist/rachmaninoff' },
  jarrett: { name: 'Keith Jarrett', folder: 'pianist/jarrett' },
  monk: { name: 'Thelonious Monk', folder: 'pianist/monk' },
  chopin: { name: 'Frédéric Chopin', folder: 'pianist/chopin' },
};
export const IDS = Object.keys(MEN) as Id[], FIRST: Id = 'evans';
export const isMan = (w: string | null | undefined): w is Id => !!w && Object.hasOwn(MEN, w);
/** Whether his figure is part of this site. tools/build.ts leaves out everything of a man whose code or files are not there yet. */
export const arrived = (id: Id) => id === FIRST || has(`${MEN[id].folder}/man.json`);
/** A song as far as it says who belongs to it: `by` is who made the record, `album` the record. */
export type Song = { title?: string; by?: string; album?: string };
/** Whose song it is. A record of his own comes first, then the composer whose music another pianist recorded; whoever that is stays credited. */
export function whose(s: Song): Id {
  const plain = (t = '') => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), by = plain(s.by), all = `${by} ${plain(s.title)} ${plain(s.album)}`;
  for (const [id, name] of [['evans', /\bbill evans\b/], ['jarrett', /\bkeith jarrett\b/], ['gould', /\bglenn gould\b/], ['monk', /\bthelonious monk\b/]] as const) if (name.test(by)) return id;
  if (/\brach?maninov\b|\brach?maninoff?\b/.test(all)) return 'rachmaninoff'; if (/\bchopin\b/.test(all)) return 'chopin'; return FIRST;
}
/** Who sits there: the one that was picked, or the one the song belongs to, as long as he has arrived. */
export const seated = (s: Song, picked: string | null | undefined, here: (id: Id) => boolean = arrived): Id => { const id = isMan(picked) && here(picked) ? picked : whose(s); return here(id) ? id : FIRST; };
