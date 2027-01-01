// Sends for a man's own code. tools/build.ts writes the list below anew with those whose files are there, so that each becomes a file of its own that is only fetched when he sits down.
import type { Man } from './man.ts'; import type { Id } from './who.ts';
export const summon = async (id: Id): Promise<Man> => { const m = await (/* summon */ import(`./${id}.ts`) /* end */) as { man: () => Man }; return m.man(); };
