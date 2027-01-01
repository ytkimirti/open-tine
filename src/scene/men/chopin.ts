// Frédéric Chopin in Paris, 1846 to 1849: upright and still at the keys, as Götzenberger drew him in 1838 and his pupils describe him. Frock coat, velvet waistcoat, a wide black cravat (tools/pianist/chopin/README.md says what is known and what is made up).
import type { File, Man, Moment, Pose } from './man.ts'; import { add, chance, soft } from './man.ts'; import { LEG, LINEN } from '../paint.ts'; import { SHIRT } from '../sleeve.ts'; import { chair } from './chopin-chair.ts'; import { boots } from './chopin-boots.ts'; import * as THREE from 'three';
/** Black broadcloth, a little lighter than Bill's suit so that its folds are seen, and with more nap. */
const COAT = [0.034, 0.0322, 0.0336] as const, NAP = 0x8c8790, LINEN_ = [SHIRT[0] * 1.66, SHIRT[1] * 1.76, SHIRT[2] * 1.92] as const;
/** Where a frock coat is sewn: down the middle of the back, two curves from the arms to the buttons at the waist, pleats below these, the waist itself, the arms. */
const SEAMS = `if(q.x>-700.&&q.x<598.&&q.y<2000.){ float a=abs(q.x), c=52.+98.*smoothstep(1035.,1290.,q.y)+14.*smoothstep(1020.,600.,q.y); s=min(abs(q.x)+step(q.y,998.)*99.,abs(a-c)+40.*step(1300.,q.y)); s=min(s,abs(q.y-1019.)+99.*step(a,52.)); s=min(s,abs(a-306.)+99.*step(1250.,q.y)+99.*step(q.y,1019.)); s=min(s,abs(vTag.y-.5)*80.); } else if(q.x>1700.&&q.x<3500.) s=min(abs(mod(q.x+500.,1000.)-500.-34.),abs(vTag.y-.5)*80.); else if(q.x>4200.&&q.x<4900.){ vec2 g_=vec2(q.x-4458.5,q.y-45.); s=g_.y<1.?abs(dot(g_,vec2(.79,.61))):99.; }`;
/** Velvet has no threads to be seen. A small sprig of three leaves is cut lower into it, every other row set off by half. */
const SPRIG = `{ vec2 c=vec2(19.,24.), w=q/c; w.x+=.5*mod(floor(w.y),2.); vec2 p=(fract(w)-.5)*c; float f=fwidth(q.x)+fwidth(q.y), r=1e3; for(int i=0;i<3;i++){ float a=float(i)*2.094+1.571; vec2 l=p-vec2(cos(a),sin(a))*1.55; float u=dot(l,vec2(cos(a),sin(a))), v=dot(l,vec2(-sin(a),cos(a))); r=min(r,length(vec2(u*.62,v))-.95); } r=min(r,max(abs(p.x+.05*p.y*p.y*.2)-.28,abs(p.y+2.2)-2.)); float leaf=smoothstep(.25+f,-.25-f,r)*(1.-smoothstep(3.,9.,f)*.5); cloth_=vec4(0.,0.,0.,1.+2.6*leaf); }`;
/** How much he is carried by what he plays: a slow line through loudness and the place of his hands. Small everywhere. */
function carry({ t, nod, loud, air, side, over }: Moment, p: Pose) {
  const { chest } = air, slow = Math.sin(t * 0.23 + 1) * 0.5 + Math.sin(t * 0.61) * 0.3 + Math.sin(t * 0.089 + 2) * 0.6, far = over * Math.abs(over);
  // Right at the ends of the keyboard even he has to go along, from the hips and in one piece.
  p.shift = [7 * over + 11 * far, 0, -1.5 * loud]; p.hips = [0, 0, 0];
  for (const [b, k] of [['spine05', 1], ['spine04', 1], ['spine03', 0.8], ['spine02', 0.6], ['spine01', 0.3]] as const) p.turn[b] = [(-0.35 * loud + 0.12 * slow) * k, -0.35 * side * k, (-0.45 * over - 0.8 * far + 0.1 * slow) * k];
  add(p, 'spine02', 0.45 * chest); add(p, 'spine01', 0.35 * chest); p.shoulder.L = [0, 0, 0.5 * chest]; p.shoulder.R = [0, 0, -0.5 * chest];
  // The head stays level: what the back tilts, the neck takes out again.
  const tilt = 0.5 * (0.45 * over + 0.8 * far) * 3.7; add(p, 'neck01', -0.45 * nod - 0.5 * loud - 0.3 * chest, -0.9 * side, tilt * 0.5); add(p, 'neck02', -0.35 * nod, -0.9 * side, tilt * 0.3); add(p, 'head', -0.3 * nod + 0.5 * Math.sin(t * 0.17 + 0.5), -1.2 * side + 0.9 * Math.sin(t * 0.13 + 2), tilt * 0.2 + 0.5 * slow);
}
/** His eyes: mostly ahead, over the piano, for a few seconds at a time; now and then down to the keys, and back. */
function look({ t, side, apart, end }: Moment, p: Pose) {
  const step = 2.9, k = Math.floor(t / step), at = (n: number): [number, number, number] => { const down = chance(n + 11) < 0.3 || n < 1 || n * step > end - 4, x = (chance(n + 31) - 0.5), y = chance(n + 57); return down ? [0.20 * side + 0.22 * x * Math.min(1, apart / 500), 0.40 + 0.08 * y, 1] : [0.05 * side + 0.16 * x, 0.11 + 0.10 * y, 0]; }, a = at(k), b = at(k + 1), when = (k + 0.45 + 0.5 * chance(k)) * step, f = soft(when, when + (a[2] !== b[2] ? 0.16 : 0.06), t), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, down = a[2] + (b[2] - a[2]) * f;
  p.gaze.set(x, -y, -1).normalize(); add(p, 'head', -4.4 * down, 0, 0); add(p, 'neck02', -3.2 * down, 0, 0);
  const every = 4.7, i = Math.floor(t / every), d = t - (i + 0.15 + 0.6 * chance(i + 90)) * every, go = a[2] !== b[2] ? soft(0, 0.06, t - when) - soft(0.09, 0.24, t - when) : 0; p.lid = 0.10 * down + (0.66 - 0.1 * down) * Math.max(soft(0, 0.07, d) - soft(0.1, 0.28, d), 0.8 * go);
}
/** Behind his lips it is dark: a small curved sheet, so that no daylight comes through where they do not quite meet. */
function dusk(file: File) { const g = new THREE.PlaneGeometry(50, 12, 20, 2), p = g.attributes.position, [x, y, z] = file.mouth; for (let i = 0; i < p.count; i++) p.setXYZ(i, x - p.getX(i), y + p.getY(i), z + 7 + 0.021 * p.getX(i) ** 2); g.computeVertexNormals(); return g; }
export const man = (): Man => ({
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'jacket', shoes: { own: true, size: 0.9 }, elbows: { near: 212, low: 2.9 },
  dress(p, { face, relief, shine }) {
    const wool = (id: string) => p.cloth(id, { color: COAT, seams: SEAMS, dark: true, nap: NAP });
    /** Brown at the root and golden where the sun has been longest. */ const gold = (m: Record<string, THREE.Material>) => { for (const o of Object.values(m)) { const was = o.onBeforeCompile; o.onBeforeCompile = (s, r) => { was.call(o, s, r); s.fragmentShader = s.fragmentShader.replace('from there it would be a black slot */', 'from there it would be a black slot, nor does one that turns away */ normal=normalize(normal+vec3(0.,0.,max(0.,.3-normal.z)));').replace('#include <normal_fragment_begin>', 'diffuseColor.rgb*=mix(vec3(.94,.95,1.),vec3(1.62,1.38,1.02),smoothstep(.30,1.,vTag.z));\n#include <normal_fragment_begin>'); }; } return m; };
    return {
      skin: p.skin({ face, relief, shine, soak: '.22,.11,.075' }), eyes: p.eyes({ iris: ['.110,.078,.048', '.37,.28,.18'], white: '.60,.56,.53' }), hair: p.hair('.045,.031,.022'), ...gold(p.strands('strands', 'vec3(.036,.0250,.0178)', 'vec3(.098,.070,.048)')), ...p.soft('brows', 'vec3(.020,.014,.010)', 'vec3(.055,.039,.028)'),
      jacket: wool('wool'), sleeves: wool('sleeves'), trousers: p.cloth('slacks', { color: [0.058, 0.057, 0.060], seams: LEG, nap: 0x6e6c70 }), shirt: p.cloth('shirt', { color: LINEN_, weave: LINEN, seams: 's=q.y<300.?99.:abs(abs(q.x-500.)-15.);', nap: 0x15151a, shirt: true }),
      tie: p.silk('tie', { color: 0x141216, sheen: 0x6a6572, edit: f => f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=.40;') }), horn: p.silk('buttons', { color: 0x0d0c0e, sheen: 0x3a373e }), velvet: p.cloth('velvet', { color: [0.020, 0.0175, 0.0215], weave: SPRIG, nap: 0xd8cfe0, sky: 1.5, more: { roughness: 1, specularIntensity: 0.15, sheenRoughness: 0.28 } }),
      dusk: p.make('dusk', p.P({ color: new THREE.Color(0.018, 0.007, 0.006), roughness: 1, specularIntensity: 0, side: THREE.DoubleSide }), 'vec3(1.)'),
      shoes: p.make('boots', p.P({ color: new THREE.Color(0.0056, 0.005, 0.0049), roughness: 0.44, specularIntensity: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.24, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <map_fragment>', 'float old_=flatNoise(vMm*.05)*.6+flatNoise(vMm*.21)*.4; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.020,.013),step(.6,vTag.z)); diffuseColor.rgb*=.8+.5*old_;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(.36+.2*old_+.3*step(.6,vTag.z),.2,.9);')),
    };
  },
  hair(grow, count) { const head = count[0], burn = head + count[1], brow = burn + count[2]; grow(0, head, 'strands', () => 3, () => 1.8, () => 0.74); grow(head, burn, 'strands', () => 1, () => 0, () => 0.15, 3); grow(burn, brow + count[3], 'brows', () => 1, () => 0, i => i < brow ? 0.115 : 0.07, 3); },
  build({ file, put }) { put(boots(file, 0.9), 'shoes', 'body'); put(dusk(file), 'dusk', 'head'); },
  sit: chair,
  wear: { tone: { back: [1.06, 1.11, 1.15], palm: [1.04, 1.07, 1.1], nail: [1.02, 1.05, 1.08] }, on: h => h.cloths({ shirt: SHIRT, coat: COAT, nap: NAP, buttons: false }) },
  camera: kind => ({ eye: [6900, 560, -2300], look: kind === 'grand' || kind === 'upright' ? [0, 190, 470] : [0, 90, 600], tall: [6900, 480, -900], fov: 15 }),
  move(m, p) { carry(m, p); look(m, p); },
});
