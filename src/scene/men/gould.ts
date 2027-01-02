// Glenn Gould at twenty-three, in March 1956: white shirt with its tail out, grey knitted vest, and so low on the chair his father cut down for him that his eyes are level with the rim of the piano. He sings along, conducts himself with whatever hand is free, and goes round and round with the music (tools/pianist/gould).
import type { Man } from './man.ts'; import { chair } from './gould-chair.ts'; import { COTTON, cuffs } from './gould-cuffs.ts'; import { cotton, vest, wool } from './gould-cloth.ts';
import { Moves } from './gould-moves.ts'; import { alive, fine } from './gould-face.ts';
export const man = (): Man => { const moves = new Moves(); return {
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'shirt', elbows: { near: 155, low: 2.2 }, lap: { along: 0.5, over: 131 },
  dress: (p, { face, relief, shine }) => ({
    skin: p.skin({ face, relief, shine, soak: '.13,.080,.055', edit: f => f.replace('#include <aomap_fragment>', /* down in the open collar the lamp reaches him only in scraps */ '#include <aomap_fragment>\n#if NUM_DIR_LIGHTS > 0\n{ /* and where it only just passes over his throat, that is darker skin and no red streak */ vec3 w_=vec3(.3,.5,.2), full=diffuseColor.rgb*directionalLights[0].color; reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,full*dot(reflectedLight.directDiffuse,w_)/max(1e-4,dot(full,w_)),.85*vTag.z); }\n#endif\nreflectedLight.directDiffuse*=1.-.95*vTag.y; reflectedLight.directSpecular*=1.-vTag.y;') }), eyes: alive(p.eyes({ iris: ['.034,.046,.056', '.150,.190,.215'], white: '.66,.585,.52' })), hair: p.hair('.034,.0218,.0140'), ...fine(p.strands('strands', 'vec3(.037,.0240,.0155)', 'vec3(.076,.0515,.0345)', 3)), ...fine(p.soft('fine', 'vec3(.046,.0296,.0188)', 'vec3(.094,.060,.037)')), ...p.soft('brows', 'vec3(.024,.016,.011)', 'vec3(.075,.050,.033)'),
    vest: vest(p), shirt: cotton(p, 'shirt'), sleeves: cotton(p, 'sleeves'), trousers: wool(p), horn: p.horn({ color: 0xe6e0d2, thread: '.9' }), shoes: p.shoes({ sock: '.020,.019,.021' }),
  }),
  /** Locks, single hairs that stray between them, brows, lashes. */
  hair(grow, count) { const fine = count[0], brow = fine + count[1], lash = brow + count[2]; grow(0, fine, 'strands', () => 2, () => 0.9, () => 0.39); grow(fine, brow, 'fine', () => 1, () => 0, () => 0.13, 2); grow(brow, lash + count[3], 'brows', () => 1, () => 0, i => i < lash ? 0.10 : 0.075, 4); },
  sit: chair, /** And for when nothing but his hands is wanted: a stretch of the same sleeve, gathered under the cuff. */ wear: { on: h => [...cuffs(h), ...h.cloths({ shirt: COTTON, coat: COTTON, nap: 0x26262a, cuff: false, buttons: false, dark: false })] },
  /** From his right, as the photographer of Columbia Records stood. */
  camera: kind => kind === 'grand' ? { eye: [8980, 200, 420], look: [0, -20, 650], tall: [8980, 160, 560], fov: 10.8 } : { eye: [8860, 240, -760], look: [0, -30, 620], tall: [8980, 160, 420], fov: 10.8 },
  listen: song => moves.hear(song), move: (m, p) => moves.move(m, p), hand: (g, q) => moves.hand(g, q),
}; };
