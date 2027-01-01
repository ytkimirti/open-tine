// Glenn Gould at twenty-three, in March 1956: white shirt with its tail out, grey knitted vest, and so low on the chair his father cut down for him that his eyes are level with the rim of the piano. He sings along, conducts himself with whatever hand is free, and goes round and round with the music (tools/pianist/gould).
import { add, chance, soft, type Man, type Moment, type Pose } from './man.ts'; import { chair } from './gould-chair.ts'; import { cuffs } from './gould-cuffs.ts'; import { cotton, vest, wool } from './gould-cloth.ts'; import type { Track } from '../hands.ts';
const TAU = Math.PI * 2, { sin, cos } = Math;
/** When he throws himself back, arms straight and face to the ceiling: from, until. Worked out for every song. */
let away: [number, number][] = [];
const back = (t: number) => away.reduce((m, [a, b]) => Math.max(m, soft(a, a + 2.4, t) * (1 - soft(b - 2.6, b, t))), 0);
export const man = (): Man => ({
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'shirt', elbows: { near: 262, low: 1.5 },
  dress: (p, { face, relief, shine }) => ({
    skin: p.skin({ face, relief, shine }), eyes: p.eyes({ iris: ['.050,.064,.078', '.20,.245,.28'] }), hair: p.hair('.030,.0195,.0128'), ...p.strands('strands', 'vec3(.0225,.0142,.009)', 'vec3(.078,.0485,.029)'), ...p.soft('fine', 'vec3(.0225,.0142,.009)', 'vec3(.094,.060,.036)'), ...p.soft('brows', 'vec3(.024,.016,.011)', 'vec3(.075,.050,.033)'),
    vest: vest(p), shirt: cotton(p, 'shirt'), sleeves: cotton(p, 'sleeves'), trousers: wool(p), horn: p.horn({ color: 0xe6e0d2, thread: '.9' }), shoes: p.shoes({ sock: '.020,.019,.021' }),
  }),
  /** Locks, single hairs that stray between them, brows, lashes. */
  hair(grow, count) { const fine = count[0], brow = fine + count[1], lash = brow + count[2]; grow(0, fine, 'strands', () => 3, () => 1.6, () => 0.66); grow(fine, brow, 'fine', () => 1, () => 0, () => 0.13, 2); grow(brow, lash + count[3], 'brows', () => 1, () => 0, i => i < lash ? 0.10 : 0.075, 3); },
  sit: chair, wear: { on: cuffs },
  /** From his right, as the photographer of Columbia Records stood. */
  camera: kind => ({ eye: [8980, 160, 120], look: kind === 'grand' || kind === 'upright' ? [0, 40, 520] : [0, 0, 620], tall: [8980, 160, 420], fov: 12.4 }),
  listen(song: Track) { const end = song.frames / song.fps; away = []; for (let t = 24, k = 0; t < end - 12; k++) { const long = 6.5 + 3 * chance(k + 3); away.push([t, t + long]); t += long + 34 + 30 * chance(k + 40); } },
  /** His trunk goes round slowly from the hips, his head by itself and quicker, and both go further the louder it is. */
  move(m: Moment, p: Pose) {
    const { t, nod, loud, side, over, z } = m, far = back(t), k = 1 - far, big = (0.55 + 0.55 * loud) * (1 - 0.55 * far), a = TAU * t / 6.1 + 0.9 * sin(t * 0.17), b = TAU * t / 4.6 + 0.8 * sin(t * 0.23 + 1), fore = cos(a), aside = sin(a), reach = -0.010 * (625 - z);
    p.shift = [34 * over, 0, 0]; p.hips = [0.8 * fore * big, 0, 0.9 * aside * big];
    for (const [bone, n, s, b_] of [['spine05', 1.7, 2.2, 6.5], ['spine04', 1.8, 2.0, 7.5], ['spine03', 1.6, 1.6, 5.5], ['spine02', 1.2, 1.0, 4], ['spine01', 0.8, 0.5, 2]] as const) add(p, bone, n * fore * big + b_ * far + reach * k - 0.5 * loud * k, side * -1.3, s * aside * big - over * (s * 1.5));
    add(p, 'neck01', 3.6 * cos(b) * big - 1.4 * nod + 15 * far, side * -2.5 + 4 * sin(b) * big, 4.2 * sin(b) * big + over * 2); add(p, 'neck02', -1 * k + 3.0 * cos(b + 0.3) * big - 1.0 * nod + 17 * far, 3.5 * sin(b + 0.3) * big, 3.8 * sin(b + 0.3) * big + over * 1.6); add(p, 'head', -2 * k + 2.4 * cos(b + 0.6) * big - 1.2 * nod + 6 * far, side * -2.5 + 3 * sin(b + 0.5) * big, 2.6 * sin(b + 0.6) * big + over);
    // His eyes are shut for most of it. Now and then he looks at what his hands do.
    const look = soft(0.72, 0.8, chance(Math.floor(t / 5.3) + 11)) * soft(0, 0.5, t % 5.3) * soft(5.3, 4.8, t % 5.3) * k; p.lid = p.lid + (0.6 - p.lid) * (1 - look);
    // And he sings, never quite what he plays: the mouth opens on the stronger notes and is never still.
    p.mouth = Math.min(1, Math.max(0, 0.16 + 0.34 * nod + 0.16 * sin(t * 4.3 + 2 * sin(t * 0.9)) * (0.4 + loud) + 0.12 * sin(t * 2.1 + 1)));
  },
});
