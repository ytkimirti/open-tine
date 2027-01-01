// Sergei Rachmaninoff about 1921, 48 years old, as large photographic plates of those years show him: very tall, his long back bowed from the shoulders, cropped hair gone grey at the sides, a dark double-breasted suit, and almost no movement but in his forearms and hands (tools/pianist/rachmaninoff).
import * as THREE from 'three'; import { add, soft, type Man, type V3 } from './man.ts'; import { still, type Still } from './rachmaninoff-moves.ts'; import { LEG, TRUNK } from '../paint.ts'; import { chair, spot } from './rachmaninoff-chair.ts'; import { crop } from './rachmaninoff-hair.ts'; import { cuffs } from './rachmaninoff-cuffs.ts';
/** Charcoal worsted with fine pale flecks in it. */
const COAT = [0.0825, 0.0812, 0.0808] as const, LINEN_ = [0.90, 0.885, 0.845] as const;
const PEPPER = 'cloth_=twill(q,1.05,-vViewPosition,uMm); { float px_=length(fwidth(vRest)), a_=solidNoise(vRest*2.5+11.), b_=solidNoise(vRest*1.15+3.); cloth_.w*=1.+(1.-smoothstep(.5,1.9,px_))*1.1*(smoothstep(.5,.85,a_)-.2)+(1.-smoothstep(.9,3.2,px_))*.55*(b_-.45); }',
  /** Fine shirting: close by the threads can just be told apart, a step back it is white. */ FINE = 'vec4 t_=twill(q,.34,-vViewPosition,uMm); cloth_=vec4(t_.xyz*.3,mix(1.,t_.w,.2));';
/** A hair is dark or it is grey; `vDown` says how many are grey where it stands. Too far away to tell them apart there is only the mixture. */
const shade = (dark: string, grey: string) => `mix(${dark},${grey},mix(vDown,smoothstep(.05,-.05,h1(vec2(id,fi+3.))-vDown),fine))`;
/** Hairs that stand up are seen from below as well as from above: either way the light falls on them as on the skin they stand on. */
/** Ten thousand hairs: the solid ones, and the soft ones drawn once from both sides. So close to his scalp they would stand in each other's shade in flecks, so they take none. */
const once = <T extends Record<string, THREE.Material>>(all: T) => { for (const [k, m] of Object.entries(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#define receiveShadow false\n#include <lights_fragment_begin>\n#undef receiveShadow'); }; if (k.endsWith('Back')) m.visible = false; else m.side = THREE.DoubleSide; m.forceSinglePass = true; } return all; };
const level = <T extends Record<string, THREE.Material>>(all: T) => { for (const m of Object.values(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n#ifdef FLIP_SIDED\ntransformedNormal=-transformedNormal;\n#endif'); }; } return all; };
/** His eyeballs fill his wide lids, so they are larger than life. The iris is not. */
/** His lid throws its shade on the ball below it. */
const small = (m: THREE.Material) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('uniform vec3 uGaze;', 'uniform vec3 uGaze; uniform float uLid;').replace('diffuseColor.rgb=mix(white,', 'float high_=asin(clamp(dot(w_,vec3(0.,.819,-.574)),-1.,1.)), edge_=mix(.30,-.26,uLid)-.14*w_.x*w_.x; white*=mix(.42,1.,smoothstep(.0,.26,edge_-high_)); iris*=mix(.35,1.,smoothstep(.0,.34,edge_-high_)); diffuseColor.rgb=mix(white,').replace('smoothstep(.535,.49,an)', 'smoothstep(.435,.395,an)').replace('smoothstep(.175,.2,an)', 'smoothstep(.13,.15,an)').replace('smoothstep(.40,.53,an)', 'smoothstep(.33,.43,an)'); }; return m; };
/** Where the jacket is sewn: as Bill’s. Collar and lapel are two pieces here, and need no drawn seam. */
const SEAMS = TRUNK.slice(0, TRUNK.indexOf('else if(q.x>4200.'));
export const man = (): Man => { let calm: Still | null = null; return {
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'jacket',
  dress(p, { face, relief, shine }) {
    const wool = (id: string, seams: string) => { const m = p.cloth(id, { color: COAT, weave: PEPPER, nap: 0x83817f, seams, edit: f => f.replace('#include <opaque_fragment>', '/* by day he sits against the window: what the room gives back has to show his lapels */ outgoingLight+=2.*uDay*dot(reflectedLight.indirectDiffuse,vec3(.2126,.7152,.0722)); outgoingLight/=1.+(2.2+6.*uDay)*dot(outgoingLight,vec3(.2126,.7152,.0722));\n#include <opaque_fragment>') }), was = m.onBeforeCompile; /* the flecks are where they are in the room before he moves, so that they are as large everywhere */ m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;'); s.fragmentShader = s.fragmentShader.replace('uniform float uHere, uRest;', 'varying vec3 vRest; uniform float uHere, uRest;'); }; return m; }, unseen = p.P({}); unseen.visible = false;
    return {
      skin: p.skin({ face, relief, shine, soak: '.125,.075,.055', more: { side: THREE.DoubleSide } }), eyes: small(p.eyes({ iris: ['.105,.112,.113', '.30,.317,.312'], white: '.60,.565,.535' })), hair: unseen,
      ...once(level(p.strands('crop', shade('vec3(.011,.0098,.009)', 'vec3(.15,.144,.136)'), shade('vec3(.0265,.0240,.0225)', 'vec3(.43,.418,.40)'), 3, 1))), ...level(p.soft('brows', 'vec3(.040,.032,.026)', 'vec3(.17,.145,.125)')),
      jacket: wool('wool', SEAMS), sleeves: wool('sleeves', SEAMS), trousers: wool('slacks', LEG), shirt: p.cloth('shirt', { color: LINEN_, weave: FINE, seams: 's=q.x<330.||q.y<300.?abs(q.y-103.):abs(abs(q.x-500.)-15.);', nap: 0x15151a, shirt: true, edit: f => f.replace('+.08*(flatNoise(q*.21)-.5)+.05*(flatNoise(q*.045+5.)-.5)', '') /* clean linen has no stains */ }), tie: p.silk('tie', { color: 0x6b6462, sheen: 0x6a6664 }), horn: p.horn({ color: 0x0f0e0e }), shoes: p.shoes(),
    };
  },
  hair(grow, count, part) {
    const at = count.reduce<number[]>((a, c) => [...a, a[a.length - 1] + c], [0]); grow(at[2], at[4], 'brows', () => 1, () => 0, i => i < at[3] ? 0.1 : 0.075, 3);
    const scalp = part('hair')?.geometry; if (scalp) for (const [dense, points, from, to, wide] of [[1.5, 2, 0, 6, 0.8], [1.5, 3, 6, 99, 0.62]] as const) { const { n, short } = crop(scalp, dense, points, from, to); grow(0, n, 'crop', () => 1, () => 0, () => wide, 1, short); }
  },
  sit: chair,
  wear: { on: h => { const gold = h.fades(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.78, 0.56, 0.27), metalness: 1, roughness: 0.27, envMapIntensity: 1.2 }), 'gold'), { at, wide, high } = h.finger('ring0', 0.5), ring = new THREE.TorusGeometry(1, 0.12, 12, 64); ring.rotateX(Math.PI / 2); ring.scale(wide + 0.45, 19, high + 0.45); return [...cuffs(h, h.cloths({ shirt: LINEN_, coat: COAT, buttons: false })), { g: ring.applyMatrix4(at), m: gold, bone: 'ring0', hand: 1 }]; } },
  shoes: { size: 1.09, sole: 1, boot: true }, elbows: { near: 132, low: 2.2 },
  /** From his right, as the one photograph of him playing in these years shows him, and a little from above, so that the side of the piano does not hide his hands. The camera cannot go further away than 12.9 m at the big pianos and 7.5 m at the electric ones: from there an upright phone still has to hold him and his chair, and that says how wide it sees. */
  camera: kind => { const big = kind === 'grand' || kind === 'upright', k = big ? 1 : 0.584, z = kind === 'grand' ? 0.02 : -0.041, from = (d: number): V3 => [d * k, 0.081 * d * k, 620 + z * d * k]; return { eye: from(6040), look: [0, 0, 620], tall: from(3725), fov: big ? 17.2 : 29 }; },
  listen(song) { calm = still(song); },
  /** "Brooding over the keys", with a minimum of exertion (rachmaninoff-moves.ts). What is the same for all men, a breath like a clock and shoulders that rise with the music, is taken out again. */
  move({ t, nod, loud, air, over, floor }, p) {
    const q = calm?.at(t) ?? { sink: -2, turn: 0, tilt: 0, lean: 0, breath: 0.3, blow: 0 }, dip = nod * soft(0.3, 1, nod), b = q.breath, s = q.sink; p.shift = [9 * q.lean + 4 * over, 0, 0]; p.gaze.set(p.gaze.x * 0.8, -0.90, -0.44).normalize(); /* his lids follow his eyes down to the keys */ p.lid = 0.56 + 0.44 * Math.max(0, Math.min(1, (p.lid - 0.06) / 0.6));
    add(p, 'spine05', s * 0.07 - 0.12 * dip, 0, -1.2 * q.lean - 0.3 * over); add(p, 'spine04', s * 0.07 - 0.12 * dip + 0.25 * b, q.turn * 0.03, -1.1 * q.lean - 0.3 * over); add(p, 'spine03', s * 0.06 + 0.6 * b, q.turn * 0.04, -0.8 * q.lean - 0.3 * over); add(p, 'spine02', s * 0.05 + 0.8 * b, q.turn * 0.05, -0.3 * q.lean - 0.2 * over); add(p, 'spine01', s * 0.06 - 0.3 * b);
    add(p, 'neck01', s * 0.3 - 0.5 * dip - 0.5 * b, q.turn * 0.3, q.tilt * 0.3 + 1.3 * q.lean); add(p, 'neck02', s * 0.25 - 0.5 * dip - 0.3 * b, q.turn * 0.3, q.tilt * 0.3 + 1.1 * q.lean); add(p, 'head', s * 0.25 - 0.6 * dip, q.turn * 0.4, q.tilt * 0.4 + 0.8 * q.lean);
    const at = spot(floor); p.shift[2] = at.back; p.knee = at.knee;
    for (const [S, m] of [['L', -1], ['R', 1]] as const) p.shoulder[S] = [0, m * 0.5 * q.blow, m * (-1.15 * air.chest - 1.3 * loud + 0.9 * b + 1.35 * q.blow)];
  },
}; };
