// Thelonious Monk as Danish television filmed him in April 1966, 48 years old: a big man in a dark suit who sits upright and lets his arms do the swinging, a black felt hat with a narrow curled brim, a long ragged goatee, rings on two fingers (tools/pianist/monk).
import * as THREE from 'three'; import { add, chance, soft, type Gap, type Man, type Moment } from './man.ts'; import { LEG, LINEN, TRUNK } from '../paint.ts'; import { bench } from '../seats.ts'; import { beats, count, type Beat } from './monk-beat.ts';
/** His beard goes along when he opens his mouth. How far each place of it moves was read off the modelled jaw (tools/pianist/monk/README.md): it turns about the joint before the ear, less and less above the corners of the mouth. */
const JAW = (at: string) => `{ vec3 d_=position-vec3(0.,${at}); float h_=max(dot(d_,uUp),-66.), f_=dot(d_,uOut), w_=max(0.,f_+105.)/(1.+exp((h_+4.84+.098*abs(d_.x))/7.1))*uSing; transformed+=uUp*w_*(-.1222+.000222*f_+.00282*h_)+uOut*w_*(-.2045+.00051*h_); }`;
export const man = (): Man => {
  const sing = { value: 0 }, up = { value: new THREE.Vector3(0, 0.982, -0.191) }, out = { value: new THREE.Vector3(0, -0.191, -0.982) }; let beat: Beat = { at: [], firm: [] };
  /** A hand that has nothing to do for a while hangs in the air. */
  const loose = (g: Gap) => g.up(0.24, 0.2) * soft(0.2, 1, g.since + g.until);
  /** In some phrases he sings along, in others he only hums. */
  const voice = (t: number) => { const k = Math.floor(t / 5.2), f = soft(0.75, 1, t / 5.2 - k), v = (n: number) => soft(0.3, 0.75, chance(n + 17)); return v(k) * (1 - f) + v(k + 1) * f; };
  return {
    pictures: { face: 'colour', relief: 'data', shine: 'data' }, sleeves: 'jacket',
    dress(p, { face, relief, shine }) {
      const wool = (id: string, seams: string) => p.cloth(id, { color: [0.0275, 0.0268, 0.0285], nap: 0x77767d, seams, dark: true });
      /* hair this dark and this curly has no long gleam, only sparks: fewer of them, or it looks wet */ const dull = (all: Record<string, THREE.Material>) => { for (const m of Object.values(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('r*.050*gGlint', 'r*.016*gGlint'); }; (m as THREE.MeshPhysicalMaterial).envMapIntensity = 0.16; } return all; };
      const moves = (all: Record<string, THREE.Material>) => { for (const m of Object.values(all)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, { uSing: sing, uUp: up, uOut: out }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSing; uniform vec3 uUp, uOut;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${JAW('506.4,740.4')}`); }; } return all; };
      return {
        skin: p.skin({ face, relief, shine, soak: '.13,.065,.045', warm: 'vec3(.80,.95,1.)', deep: '.30,.22,.19', more: { specularIntensity: 1, ior: 1.46, envMapIntensity: 1.1 }, edit: f => f.replace('clamp(roughnessFactor*1.02,.34,.8)', 'clamp(roughnessFactor*.80-.02,.27,.75)') }),
        eyes: p.eyes({ iris: ['.020,.012,.008', '.055,.032,.019'], white: '.34,.28,.225' }), mouth: p.make('mouth', p.P({ color: new THREE.Color(0.055, 0.014, 0.012), roughness: 0.45, side: THREE.DoubleSide }), 'vec3(1.)', f => f, v => v.replace('#include <common>', '#include <common>\nattribute vec3 jaw; uniform float uSing;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=jaw*.25*uSing;'), { uSing: sing }), hair: p.hair('.0125,.0095,.0080'),
        ...dull(p.strands('curls', 'vec3(.0085,.0065,.0055)', 'vec3(.034,.027,.022)', 3)), ...moves(dull(p.strands('beard', 'vec3(.0080,.0062,.0054)', 'vec3(.038,.030,.025)', 2))), ...moves(p.soft('grey', 'vec3(.10,.094,.088)', 'vec3(.27,.26,.245)')), ...p.soft('brows', 'vec3(.009,.007,.006)', 'vec3(.034,.027,.022)'),
        jacket: wool('wool', TRUNK), sleeves: wool('sleeves', TRUNK), trousers: wool('slacks', LEG), shirt: p.cloth('shirt', { color: [0.80, 0.79, 0.75], weave: LINEN, seams: 's=q.x<330.||q.y<300.?abs(q.y-103.):abs(abs(q.x-500.)-15.);', nap: 0x15151a, shirt: true }),
        // A narrow tie, nearly black, with small pale figures woven into it in rows, every other row shifted.
        tie: p.silk('tie', { color: 0xffffff, sheen: 0x2c2b30, edit: f => f.replace('#include <map_fragment>', '{ vec2 g=vMm/vec2(14.,15.); float row=floor(g.y); g.x+=.5*mod(row,2.); float who=h1(vec2(floor(g.x),row)), turn=(who-.5)*2.4+1.2*mod(row,2.); vec2 c=(fract(g)-.5)*vec2(14.,15.)+(vec2(h1(vec2(row,floor(g.x)+9.)),who)-.5)*2.4; c=vec2(c.x*cos(turn)-c.y*sin(turn),c.x*sin(turn)+c.y*cos(turn)); float px=length(fwidth(vMm)); c.x+=.16*c.y*c.y*sign(who-.5); /* a drop, bent at its tip, with a line inside it */ float drop=length(vec2(c.x*(1.25+.16*c.y),c.y*.62+.3))-2.2, on=smoothstep(.3+px,-.3-px,drop)*(1.-.75*smoothstep(.5+px,.1,abs(drop+1.))); on=max(on,.8*smoothstep(.7+px,.3,length(c-vec2(3.8,3.1)))); diffuseColor.rgb=mix(vec3(.0085,.0083,.0105),vec3(.30,.29,.25),on*mix(.85,.5,step(.5,fract(who*7.)))); }') }),
        horn: p.horn({ color: 0x0d0c0c }), shoes: p.shoes({ sock: '.010,.0098,.0105' }),
        // Fur felt: matt, a little lighter where it turns away. The ribbon round it is ribbed silk, and inside there is a band of brown leather.
        hat: p.make('hat', p.P({ color: 0xffffff, roughness: 0.95, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x6a6870), specularIntensity: 0.35, envMapIntensity: 1.1, side: THREE.DoubleSide }), 'vec3(.97,.98,1.)', f => f.replace('void main() {', 'float band_, hide_;\nvoid main() {').replace('#include <map_fragment>', `band_=smoothstep(.2,.3,vTag.y)*smoothstep(.8,.7,vTag.y); hide_=smoothstep(.75,.85,vTag.y); { float px=fwidth(vMm.x)+fwidth(vMm.y), near=1.-smoothstep(.3,1.2,px), n=flatNoise(vMm*.05)*.5+flatNoise(vMm*.23)*.3+near*flatNoise(vMm*1.7)*.35; vec3 felt=vec3(.0125,.0120,.0125)*(.72+.5*n), silk=vec3(.0062,.0060,.0068)*(1.-.35*(1.-smoothstep(.25,.9,fwidth(vMm.x*1.6)))*(.5+.5*cos(vMm.x*10.))), hide=vec3(.050,.026,.014)*(.8+.4*n); diffuseColor.rgb=mix(mix(felt,silk,band_),hide,hide_); }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.46,max(band_,hide_));').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float far=smoothstep(.25,1.1,fwidth(vMm.x)+fwidth(vMm.y)); vec2 q=vMm*1.3; normal=normalize(normal+(1.-far)*.16*(1.-band_)*(vec3(flatNoise(q),flatNoise(q+31.),flatNoise(q+77.))-.5)); }')),
      };
    },
    /** Close curls on his head, his beard, the grey hairs in it, brows and lashes. */
    hair(grow, count) { const at = count.reduce<number[]>((a, c) => [...a, a[a.length - 1] + c], [0]); grow(at[0], at[1], 'curls', () => 2, () => 0.9, () => 0.42); grow(at[1], at[2], 'beard', () => 2, () => 0.8, () => 0.2); grow(at[2], at[3], 'grey', () => 1, () => 0, () => 0.1); grow(at[3], at[5], 'brows', () => 1, () => 0, i => i < at[4] ? 0.1 : 0.085, 3); },
    sit: s => bench(s, { wide: 560, deep: 350, hide: 0x121010 }),
    wear: {
      tone: { back: [0.235, 0.17, 0.125], palm: [0.50, 0.385, 0.315], nail: [0.44, 0.35, 0.295], shine: 1.2, hair: [0.12, 0.1, 0.09] },
      on(h) {
        const gold = h.fades(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.72, 0.5, 0.22), metalness: 1, roughness: 0.24, envMapIntensity: 1.3 }), 'gold'), stone = h.fades(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.012, 0.011, 0.016), roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 }), 'stone');
        /** A band round a finger: `thick` out from it and `tall` along it at a place `a`, 0 under the finger and 1 on top of it. */
        const band = (bone: string, along: number, thick: (a: number) => number, tall: (a: number) => number) => { const { at, wide, high } = h.finger(bone, along), N = 72, M = 14, p: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { const a = i / N * 2 * Math.PI, top = 0.5 + 0.5 * Math.sin(a), k = thick(top), y = tall(top) / 2; for (let j = 0; j <= M; j++) { const b = j / M * 2 * Math.PI, c = Math.cos(b), s = Math.sin(b), out = k * (0.5 + 0.5 * Math.sign(c) * Math.abs(c) ** 0.6) - 0.35; p.push(Math.cos(a) * (wide + 0.1 + out), y * Math.sign(s) * Math.abs(s) ** 0.5, Math.sin(a) * (high + 0.1 + out)); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return { g: g.applyMatrix4(at), at, high }; };
        // On his left ring finger a wide one, a little heavier on top.
        const left = band('ring0', 0.56, a => 1.3 + 0.9 * a * a, a => 5 + 3 * a * a);
        // On his right little finger one with a large square stone in a frame of gold.
        const right = band('little0', 0.52, a => 1.1 + 0.9 * a * a, a => 3 + 3.5 * a * a), set = (w: number, d: number, tall: number, y: number, slope: number) => { const g = new THREE.BoxGeometry(w, d, tall, 6, 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * slope); p.setY(i, p.getY(i) * slope); } g.computeVertexNormals(); return g.translate(0, 0, right.high + y).applyMatrix4(right.at); };
        return [...h.cloths({ shirt: [0.80, 0.79, 0.75], coat: [0.0275, 0.0268, 0.0285] }), { g: left.g, m: gold, bone: 'ring0', hand: 0 }, { g: right.g, m: gold, bone: 'little0', hand: 1 }, { g: set(12.6, 12.6, 3.4, 1.9, 0.94), m: gold, bone: 'little0', hand: 1 }, { g: set(10.4, 10.4, 2.2, 3.7, 0.86), m: stone, bone: 'little0', hand: 1 }];
      },
    },
    elbows: { near: 180, low: 2.4 },
    /** From his right, at the height of his shoulders and only a little before him, as the Danish camera saw him most of the time: over the cheek of the grand one sees his hands come up. */
    camera: kind => ({ eye: [5300, 470, 170], look: kind === 'grand' || kind === 'upright' ? [0, 120, 500] : [0, 60, 600], tall: [5400, 470, 300], fov: 13.6 }),
    listen(song) { beat = beats(song); },
    /** He sits still and heavy. What moves is a slow rocking over two beats, the head that goes with every beat, and a lean into the strong notes. */
    move(m: Moment, p) {
      const { t, nod, loud, side, over, air, z } = m, b = count(beat, t), two = Math.PI * b, D = (x: number) => Math.sin(two + x), bob = Math.cos(2 * two), deep = 0.35 + 0.65 * soft(0.1, 0.9, loud), slow = Math.sin(t * 0.31 + 2) * 0.7 + Math.sin(t * 0.17) * 0.5, free = (loose(m.hands[0]) + loose(m.hands[1])) / 2;
      const lean = -2.1 * loud - 1.9 * nod * deep - 0.014 * (625 - z) + 2.2 * free, rock = 1.25 * deep * D(0.3);
      p.shift = [48 * over + 5 * rock, 0, 0]; p.hips = [0, 0, 0.5 * rock];
      /* his back is straight and his head comes forward from it */ for (const [n, a] of [['spine05', 1], ['spine04', 1.5], ['spine03', 2.5], ['spine02', 4], ['spine01', 4.5], ['neck01', -4], ['neck02', -4], ['head', -2.5]] as const) add(p, n, a);
      add(p, 'spine05', lean * 0.34 + 0.25 * bob * deep, side * -1, -over * 2.4 + rock * 0.55); add(p, 'spine04', lean * 0.3, side * -1.2, -over * 1.9 + rock * 0.45); add(p, 'spine03', lean * 0.22 + 0.2 * air.chest, side * -1.4, -over * 1.2 + rock * 0.2); add(p, 'spine02', lean * 0.16 + 0.4 * air.chest, side * -1.2, -over * 0.5 - rock * 0.2); add(p, 'spine01', lean * 0.1, side * -0.8, -rock * 0.3);
      const hum = voice(t), turn = 5 * slow + 7 * (chance(Math.floor(t / 7.3) + 3) - 0.5) * soft(0, 0.16, (t / 7.3) % 1) * soft(1, 0.84, (t / 7.3) % 1);
      add(p, 'neck01', -1.1 * nod - 1.3 * bob * deep + 1.5 * free, side * -3 + turn * 0.3, over * 1.5 - rock * 0.4); add(p, 'neck02', -1.2 * nod - 1.2 * bob * deep, side * -3.4 + turn * 0.4, over * 1.3 - rock * 0.5); add(p, 'head', -1.6 * nod - 1.5 * bob * deep + 2.2 * hum + 2 * free, side * -4 + turn * 0.6, over * 1 + 1.6 * slow - rock * 0.9);
      // He does not hang over the keys but looks past them, at the others and into the air, with his eyes open; now and then down at his hands.
      { const k = Math.floor(t / 3.1), f = soft(0.9, 1, t / 3.1 - k), low = (n: number) => 0.3 + 0.36 * soft(0.45, 0.8, chance(n + 5)), y = low(k) * (1 - f) + low(k + 1) * f; p.gaze.set(p.gaze.x * 1.3, -y, -0.9).normalize(); p.lid = p.lid - 0.16 + 0.34 * (y - 0.3); }
      /* they hang, and come up a little with a hand that hangs in the air */ p.shoulder.L = [0, 0, 3.4 - 2.4 * loose(m.hands[0])]; p.shoulder.R = [0, 0, -3.4 + 2.4 * loose(m.hands[1])];
      p.mouth = Math.min(0.62, 0.05 + hum * (0.12 + 0.34 * nod) * (0.6 + 0.4 * Math.sin(two * 2 + 1)));
      // Where the song leaves the pedal alone his right foot goes beside it: it turns on the heel, out and back, and comes down flat with the beat.
      const off = m.foot.up(0.45, 0.4) * soft(0.8, 1.7, m.foot.since + m.foot.until); if (off > 0) { const r = m.feet.R, f = b - Math.floor(b), lift = Math.max(0, soft(0.35, 0.78, f) - soft(0.86, 1, f)), pivot = Math.sin(two * 0.5 + 0.6); p.foot.R = { at: [r[0] + 58 + 10 * pivot, r[1] + 32 * lift * deep, r[2] + 18], turn: [17 * lift * deep, 16 + 15 * pivot, 0], bend: 0, much: off }; }
    },
    after(_, p) { sing.value = p.mouth; },
    /** His hands come off the keys high, and hang there from the wrist with long flat fingers until they are wanted. */
    hand(g, q) { const k = loose(g), long = soft(0.5, 2, g.since + g.until), w = k * (0.55 + 0.45 * long); if (w <= 0) return; const s = Math.sin(g.t * 1.9 + g.hand * 2); q[1] += w * (104 + 9 * s); q[2] += w * 34; q[4] += w * -0.34; q[5] += w * 0.1; for (const [f, a] of [[7, 0.5], [8, 0.35], [11, 0.5], [12, 0.35], [15, 0.5], [16, 0.35], [19, 0.5], [20, 0.35]] as const) q[6 + f] *= 1 - a * k; },
  };
};
