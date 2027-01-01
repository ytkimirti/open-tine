// Sergei Rachmaninoff about 1921, 48 years old, as large photographic plates of those years show him: very tall, his long back bowed from the shoulders, cropped hair gone grey at the sides, a dark double-breasted suit, and almost no movement but in his forearms and hands (tools/pianist/rachmaninoff).
import * as THREE from 'three'; import { add, type Man } from './man.ts'; import { LEG, LINEN, TRUNK } from '../paint.ts'; import { chair } from './rachmaninoff-chair.ts'; import { crop } from './rachmaninoff-hair.ts'; import { cuffs } from './rachmaninoff-cuffs.ts';
/** Charcoal worsted with fine pale flecks in it. */
const COAT = [0.0435, 0.0445, 0.0535] as const, LINEN_ = [0.80, 0.78, 0.73] as const;
const PEPPER = 'cloth_=twill(q,1.05,-vViewPosition,uMm); { float px_=length(fwidth(vRest)), a_=solidNoise(vRest*1.7+11.), b_=solidNoise(vRest*.6+3.); cloth_.w*=1.+(1.-smoothstep(.7,2.6,px_))*1.15*(smoothstep(.5,.9,a_)-.15)+(1.-smoothstep(1.6,5.5,px_))*.5*(b_-.45); }';
/** A hair is dark or it is grey; `vDown` says how many are grey where it stands. Too far away to tell them apart there is only the mixture. */
const shade = (dark: string, grey: string) => `mix(${dark},${grey},mix(vDown,smoothstep(.05,-.05,h1(vec2(id,fi+3.))-vDown),fine))`;
/** Hairs that stand up are seen from below as well as from above: either way the light falls on them as on the skin they stand on. */
/** Ten thousand hairs: the solid ones, and the soft ones drawn once from both sides. So close to his scalp they would stand in each other's shade in flecks, so they take none. */
const once = <T extends Record<string, THREE.Material>>(all: T) => { for (const [k, m] of Object.entries(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#define receiveShadow false\n#include <lights_fragment_begin>\n#undef receiveShadow'); }; if (k.endsWith('Back')) m.visible = false; else m.side = THREE.DoubleSide; m.forceSinglePass = true; } return all; };
const level = <T extends Record<string, THREE.Material>>(all: T) => { for (const m of Object.values(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n#ifdef FLIP_SIDED\ntransformedNormal=-transformedNormal;\n#endif'); }; } return all; };
/** His eyeballs fill his wide lids, so they are larger than life. The iris is not. */
const small = (m: THREE.Material) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('smoothstep(.535,.49,an)', 'smoothstep(.435,.395,an)').replace('smoothstep(.175,.2,an)', 'smoothstep(.13,.15,an)').replace('smoothstep(.40,.53,an)', 'smoothstep(.33,.43,an)'); }; return m; };
/** Where the jacket is sewn: as Bill’s, but for the seam between collar and lapel, which goes up into the point of the lapel. */
const SEAMS = TRUNK.slice(0, TRUNK.indexOf('else if(q.x>4200.')) + `else if(q.x>4200.&&q.x<4900.){ vec2 p=vec2(min(q.x-4200.,9999.),q.y), a=vec2(233.,74.), b=vec2(212.,46.), c=vec2(242.,6.), d=b-a, e=c-b; s=p.y>74.?99.:min(length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)),length(p-b-e*clamp(dot(p-b,e)/dot(e,e),0.,1.))); }`;
export const man = (): Man => ({
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'jacket',
  dress(p, { face, relief, shine }) {
    const wool = (id: string, seams: string) => { const m = p.cloth(id, { color: COAT, weave: PEPPER, nap: 0x7c7b84, seams, edit: f => f.replace('#include <opaque_fragment>', 'outgoingLight/=1.+2.2*dot(outgoingLight,vec3(.2126,.7152,.0722));\n#include <opaque_fragment>') }), was = m.onBeforeCompile; /* the flecks are where they are in the room before he moves, so that they are as large everywhere */ m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;'); s.fragmentShader = s.fragmentShader.replace('uniform float uHere, uRest;', 'varying vec3 vRest; uniform float uHere, uRest;'); }; return m; }, unseen = p.P({}); unseen.visible = false;
    return {
      skin: p.skin({ face, relief, shine, soak: '.15,.075,.05', more: { side: THREE.DoubleSide } }), eyes: small(p.eyes({ iris: ['.060,.070,.078', '.19,.215,.23'], white: '.40,.365,.335' })), hair: unseen,
      ...once(level(p.strands('crop', shade('vec3(.012,.0095,.008)', 'vec3(.15,.144,.136)'), shade('vec3(.030,.0245,.021)', 'vec3(.43,.418,.40)'), 3, 1))), ...level(p.soft('brows', 'vec3(.030,.023,.018)', 'vec3(.15,.125,.105)')),
      jacket: wool('wool', SEAMS), sleeves: wool('sleeves', SEAMS), trousers: wool('slacks', LEG), shirt: p.cloth('shirt', { color: LINEN_, weave: LINEN, seams: 's=q.x<330.||q.y<300.?abs(q.y-103.):abs(abs(q.x-500.)-15.);', nap: 0x15151a, shirt: true }), tie: p.silk('tie', { color: 0x23222c, sheen: 0x4a4854 }), horn: p.horn({ color: 0x0f0e0e }), shoes: p.shoes(),
    };
  },
  hair(grow, count, part) {
    const at = count.reduce<number[]>((a, c) => [...a, a[a.length - 1] + c], [0]); grow(at[2], at[4], 'brows', () => 1, () => 0, i => i < at[3] ? 0.1 : 0.075, 3);
    const scalp = part('hair')?.geometry; if (scalp) for (const [dense, points, from, to, wide] of [[1.5, 2, 0, 6, 0.8], [1.5, 3, 6, 99, 0.62]] as const) { const { n, short } = crop(scalp, dense, points, from, to); grow(0, n, 'crop', () => 1, () => 0, () => wide, 1, short); }
  },
  sit: chair,
  wear: { on: h => { const gold = h.fades(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.78, 0.56, 0.27), metalness: 1, roughness: 0.27, envMapIntensity: 1.2 }), 'gold'), { at, wide, high } = h.finger('ring0', 0.5), ring = new THREE.TorusGeometry(1, 0.12, 12, 64); ring.rotateX(Math.PI / 2); ring.scale(wide + 0.45, 19, high + 0.45); return [...cuffs(h, h.cloths({ shirt: LINEN_, coat: COAT, buttons: false })), { g: ring.applyMatrix4(at), m: gold, bone: 'ring0', hand: 1 }]; } },
  shoes: { size: 1.09, sole: 1 }, elbows: { near: 200, low: 2.1 },
  /** From his right, as the one photograph of him playing in these years shows him. */
  camera: kind => ({ eye: [8980, 60, -300], look: kind === 'grand' || kind === 'upright' ? [0, 90, 560] : [0, 20, 660], tall: [8980, 60, 300], fov: 13.4 }),
  /** "Brooding over the keys", with a minimum of exertion: his back hardly moves, the head slowly, and it sinks where the music grows. */
  move({ t, nod, loud, air, side, over, z }, p) {
    const { chest } = air, slow = Math.sin(t * 0.23 + 1) * 0.6 + Math.sin(t * 0.137 + 2.2) * 0.7, drift = Math.sin(t * 0.171) * 0.6 + Math.sin(t * 0.291 + 4) * 0.4, bow = -0.75 * loud - 0.22 * nod + 0.3 * chest - 0.006 * (625 - z); p.shift = [22 * over, 0, 0]; p.gaze.set(p.gaze.x * 0.8, -0.95, -0.30).normalize();
    add(p, 'spine05', bow * 0.9, side * -0.6, -over * 2.9 + slow * 0.2); add(p, 'spine04', bow * 0.8, side * -0.7, -over * 2.3 + slow * 0.15); add(p, 'spine03', bow * 0.6, side * -0.8, -over * 1.4); add(p, 'spine02', bow * 0.4 + 0.45 * chest, side * -0.7, -over * 0.5); add(p, 'spine01', bow * 0.3, 0, 0);
    add(p, 'neck01', -1.5 * loud - 0.5 * nod + 1.1 * drift, side * -2 + slow * 0.8, over * 1.5 + slow * 0.4); add(p, 'neck02', -1.1 * loud - 0.5 * nod + 0.9 * drift, side * -2.2 + slow, over * 1.2 + slow * 0.5); add(p, 'head', -0.8 * loud - 0.6 * nod + 1.3 * drift, side * -2.4 + slow * 1.5, over * 0.9 + slow * 0.7);
  },
});
