// Glenn Gould at twenty-three, in March 1956: white shirt with its tail out, grey knitted vest, and so low on the chair his father cut down for him that his eyes are level with the rim of the piano. He sings along, conducts himself with whatever hand is free, and goes round and round with the music (tools/pianist/gould).
import type { Man } from './man.ts'; import { chair } from './gould-chair.ts'; import { cuffs } from './gould-cuffs.ts'; import { cotton, vest, wool } from './gould-cloth.ts';
import { Moves } from './gould-moves.ts'; import { fine } from './gould-face.ts';
export const man = (): Man => { const moves = new Moves(); return {
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'shirt', elbows: { near: 205, low: 1.5 },
  dress: (p, { face, relief, shine }) => ({
    skin: p.skin({ face, relief, shine }), eyes: p.eyes({ iris: ['.050,.064,.078', '.20,.245,.28'] }), hair: p.hair('.030,.0195,.0128'), ...fine(p.strands('strands', 'vec3(.030,.0192,.0122)', 'vec3(.070,.0440,.0265)', 3)), ...fine(p.soft('fine', 'vec3(.028,.018,.0115)', 'vec3(.078,.049,.030)')), ...p.soft('brows', 'vec3(.024,.016,.011)', 'vec3(.075,.050,.033)'),
    vest: vest(p), shirt: cotton(p, 'shirt'), sleeves: cotton(p, 'sleeves'), trousers: wool(p), horn: p.horn({ color: 0xe6e0d2, thread: '.9' }), shoes: p.shoes({ sock: '.020,.019,.021' }),
  }),
  /** Locks, single hairs that stray between them, brows, lashes. */
  hair(grow, count) { const fine = count[0], brow = fine + count[1], lash = brow + count[2]; grow(0, fine, 'strands', () => 2, () => 0.9, () => 0.36); grow(fine, brow, 'fine', () => 1, () => 0, () => 0.13, 2); grow(brow, lash + count[3], 'brows', () => 1, () => 0, i => i < lash ? 0.10 : 0.075, 3); },
  sit: chair, wear: { on: cuffs },
  /** From his right, as the photographer of Columbia Records stood. */
  camera: kind => ({ eye: [8980, 160, 120], look: kind === 'grand' || kind === 'upright' ? [0, 40, 520] : [0, 0, 620], tall: [8980, 160, 420], fov: 12.4 }),
  listen: song => moves.hear(song), move: (m, p) => moves.move(m, p), hand: (g, q) => moves.hand(g, q),
}; };
