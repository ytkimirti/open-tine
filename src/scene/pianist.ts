// The man at the keys: a body bent over the hands that play, a cigarette in the corner of his mouth. Modelled after photographs and films of Bill Evans (tools/pianist).
// His frame is that of the hands, in millimetres, but stands upright where the keyboard slopes. Everything he does follows from the moment in the piece, so it is the same every time.
import { rough, tidy } from './coarse.ts'; import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Smoke } from './smoke.ts'; import { BURN, CORK, cigarette, finer, hold, meet } from './cigarette.ts'; import { Breath, breath, draws, type Draw } from './breath.ts'; import { fileAt } from '../files.ts'; import { CREAM, WEAVE } from './sleeve.ts'; import { LATTICE, VALUE } from './noise.ts'; import { pose, SOAK, type Hands, type Skeleton, type Track } from './hands.ts';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4; type V3 = [number, number, number];
type Part = { name: string; verts: number; index: number; pos: number; nor: number; uv: number; tag: number; bone: number; weight: number; ix: number };
type Man = { step: number; seat: number; bones: { name: string; parent: number; at: V3 }[]; wrist: Record<'L' | 'R', V3>; knee: Record<'L' | 'R', V3>; tip: V3; mouth: V3; along: V3; face: V3; skull: V3; parts: Part[]; locks: { count: number; points: number; pos: number; lit: number; how: number }; air: { at: V3; step: number; size: V3; data: number; into: number[] } };
const sat = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => x * x * (3 - 2 * x), soft = (a: number, b: number, x: number) => ease(sat((x - a) / (b - a)));
/** Which way the forearm leaves the wrist, in the hand's own frame. */
const ARM = new V(-0.164, -0.082, 1).normalize();
/** What the piece asks of him: how loud it is around a moment, and a dip of the head on every stronger note. 30 a second. */
function feel(tr: Track) {
  const n = Math.ceil(tr.frames / tr.fps * 30) + 60, hit = new Float32Array(n); for (const k of tr.touches) hit[Math.min(n - 1, Math.max(0, Math.round(k.b * 30)))] += 0.25 + 0.6 * sat((0.075 - (k.b - k.s)) / 0.06);
  const blur = (a: Float32Array, s: number) => { let o = a; for (let r = 0; r < 3; r++) { const p = o; o = new Float32Array(n); const w = Math.max(1, Math.round(s * 30)); let sum = 0; for (let i = -w; i < n; i++) { sum += (p[i + w] ?? 0) - (p[i - w - 1] ?? 0); if (i >= 0) o[i] = sum / (2 * w + 1); } } return o; }, top = (a: Float32Array) => Float32Array.from(a).sort()[Math.floor(n * 0.96)] || 1;
  const nod = blur(hit, 0.1), slow = blur(hit, 1.1), a = top(nod), b = top(slow); for (let i = 0; i < n; i++) { nod[i] = Math.min(1.3, nod[i] / a); slow[i] = Math.min(1.2, slow[i] / b); }
  /* a curve through them and not lines: up close every corner of it would be a jolt */ const at = (a: Float32Array, i: number, f: number) => { const g = 1 - f, v = (k: number) => a[Math.min(n - 1, Math.max(0, i + k))]; return (g * g * g * v(-1) + (4 - 6 * f * f + 3 * f * f * f) * v(0) + (4 - 6 * g * g + 3 * g * g * g) * v(1) + f * f * f * v(2)) / 6; };
  return (t: number) => { const x = Math.min(n - 2, Math.max(0, t * 30)), i = Math.floor(x), f = x - i; return [at(nod, i, f), at(slow, i, f)] as const; };
}
/** Where a joint between two bones of known length goes, bending towards `pole`. */
function joint(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, out: THREE.Vector3) {
  const d = b.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.9995); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
}
/** Which way the elbow points so that hand and forearm are in one line, as far as his body lets it: of all the places on its way round from shoulder to wrist, those that bend the wrist least, a little heavier the lower they are. `held` is how the hand is held, `out` which way is out from his body and `mid` where that is, all in his frame. */
export function elbow(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, held: THREE.Quaternion, out: number, mid: number, to: THREE.Vector3) {
  const d = b.clone().sub(a).normalize(), down = new V(0, -1, 0).addScaledVector(d, d.y).normalize(), side = new V().crossVectors(d, down); if (side.x * out < 0) side.negate(); const back = held.clone().invert(), p = new V(), E = new V(), w: number[] = [], N = 28; let least = 1e9;
  for (let i = 0; i <= N; i++) { const f = (i / N * 175 - 60) / 57.3; joint(a, b, l1, l2, p.copy(down).multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)), E); const x = (E.x - mid) * out, lift = 1 - Math.cos(f - 0.2); E.sub(b).normalize().applyQuaternion(back); const [aside, up] = bent(E, out); w.push((aside / 0.2) ** 2 + (Math.max(0, Math.abs(up) - 0.35) / 0.25) ** 2 + 2.2 * lift + (Math.max(0, 168 - x) / 22) ** 2); least = Math.min(least, w[i]); }
  to.set(0, 0, 0); w.forEach((c, i) => { const f = (i / N * 175 - 60) / 57.3, k = Math.exp((least - c) / 0.7); to.addScaledVector(down, k * Math.cos(f)).addScaledVector(side, k * Math.sin(f)); }); return to.normalize();
}
/** How far a hand is bent against a forearm that leaves it along `d`, in the hand's frame: towards the little finger, and up. Radians. The scan holds its hand a little to one side already. */
export const bent = (d: THREE.Vector3, out: number): [aside: number, up: number] => [Math.atan2(d.x * out, d.z) - 0.135, Math.atan2(-d.y, d.z) - 0.04];
/** He comes and goes as a fine grain, so that nothing has to be sorted. The shade he casts on himself is stored with every point. */
const GRAIN = 'uniform float uHere, uRest; uniform vec4 uCoal; varying vec3 vTag; varying vec2 vMm;\n', FADE = 'if(uRest<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=uRest) discard;', NOISE = 'float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }\n' + VALUE;
const SHADE = (warm: string) => `#include <aomap_fragment>\n{ float a=vTag.x; vec3 t=pow(vec3(a),${warm}); reflectedLight.indirectDiffuse*=t; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=mix(vec3(1.),t,.5); reflectedLight.directSpecular*=mix(1.,a,.75);
  /* and what the ember throws on him while he draws. uCoal: where it is in the room, and how strong at a distance of one */ if(uCoal.w>0.){ vec3 l=(viewMatrix*vec4(uCoal.xyz,1.)).xyz+vViewPosition; float d=dot(l,l); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.3,.07)*uCoal.w*max(0.,.15+.85*dot(normal,l)/sqrt(d))/d*mix(a,1.,.3); } }`;

/** Where the ball of the right foot rests on the pedal: across, away from the keys' back end, and how high off the floor with the pedal up and down. Millimetres. */
export type Toe = [x: number, z: number, up: number, down: number];
export class Pianist {
  readonly group = new THREE.Group(); want = true; /** How much of him is there, 0 to 1. */ here = 0; /** Only his arms are wanted, for a close view of the hands. */ bare = false; /** He does not smoke just now. */ dry = false; /** Lets his lips close, or closes them round the cigarette. */ private purse: ((free: boolean) => void) | null = null; private free = false; /** How much of the rest of him is there. */ private rest = { value: 0 }; private body: THREE.Object3D[] = []; private u = { uHere: { value: 0 }, uGlow: { value: 0.5 }, uCoal: { value: new THREE.Vector4() }, uDay: { value: 0 }, uRest: this.rest }; private smoke: Smoke | null = null; private air: Breath | null = null; private smokes: Draw[] = []; /** The cigarette hangs from his lips, not from his skull. */ private stub = new THREE.Bone(); private lips = { uLips: { value: new V() }, uChin: { value: new V() }, uDraw: { value: 0 }, uBlow: { value: 0 } };
  private man: Man | null = null; private bones: THREE.Bone[] = []; private P: THREE.Vector3[] = []; private R: THREE.Quaternion[] = []; private at: THREE.Vector3[] = []; private id = new Map<string, number>(); private loading: Promise<void> | null = null; private feel: ReturnType<typeof feel> | null = null; private of: Track | null = null; private solid: THREE.Object3D[] = []; private bench = new THREE.Group(); private floor = 0; private toe: Toe = [90, 400, 0, 0]; private sole: Partial<Record<'L' | 'R', { heel: THREE.Vector3; ball: THREE.Vector3 }>> = {};
  private toBody = new M4(); private toHand = new M4(); private bind: Partial<Record<'L' | 'R', { back: THREE.Matrix4 }>> = {}; private last = ''; private line = [new V(), new V(), new V(), new V()];
  constructor(private hands: Hands) { this.group.visible = false; hands.player = this; }

  /** Sit down: at the front edge of the white keys, feet on this floor (world height). */
  place(floor: number, toe: Toe) {
    this.toe = toe;
    const h = this.hands.group, u = h.scale.x, a = this.hands.spot(0, 50, 554); this.group.scale.setScalar(u); this.group.position.set(a[0], a[1] - 50 * u, a[2] - 554 * u); this.group.updateMatrixWorld(true); this.floor = (floor - this.group.position.y) / u;
    this.toBody.copy(this.group.matrixWorld).invert().multiply(h.matrixWorld); this.toHand.copy(this.toBody).invert();
  }
  spot(x: number, y: number, z: number): V3 { return new V(x, y, z).applyMatrix4(this.group.matrixWorld).toArray() as V3; }

  /** Sit where the one at another piano sat, without coming in again. */ take(o: { here: number; part: number }) { this.here = this.man ? o.here : 0; this.part = o.part; this.last = ''; }
  /** Asked to make a thing ready to be drawn before it is shown. */ prepare: ((o: THREE.Object3D) => Promise<void>) | null = null;
  ready() {
    return this.loading ??= (async () => {
      const get = (f: string) => fetch(fileAt(`pianist/${f}`), { priority: 'low' }), [j, b] = await Promise.all([get('man.json').then(r => r.json() as Promise<Man>), get('man.bin').then(r => r.arrayBuffer())]), L = new THREE.TextureLoader(), tex = async (f: string) => { const t = await L.loadAsync(fileAt(`pianist/${f}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const face = await tex('face'); this.at = j.bones.map(b => new V(...b.at)); this.P = this.at.map(a => a.clone()); this.R = this.at.map(() => new Q()); j.bones.forEach((b, i) => this.id.set(b.name, i));
      this.bones = j.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }); const rig = new THREE.Skeleton(this.bones, this.bones.map(() => new M4())), paint = this.paints(face), H = this.id.get('head')!, stub = this.stub, held = new THREE.Skeleton(this.bones.map((b, i) => i === H ? stub : b), this.bones.map(() => new M4())); stub.matrixAutoUpdate = stub.matrixWorldAutoUpdate = false; this.lips.uLips.value.set(j.mouth[0], j.mouth[1], j.mouth[2]); this.lips.uChin.value.set(0, -j.face[2], j.face[1]);
      const mouth = new V(...j.mouth), along = new V(...j.along); let between = mouth;
      for (const p of j.parts) {
        let g = new THREE.BufferGeometry(); const n = p.verts, set = (name: string, a: THREE.TypedArray, k: number, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm));
        set('position', Float32Array.from(new Int16Array(b, p.pos, n * 3), x => x * j.step), 3); set('normal', new Int8Array(b, p.nor, n * 3), 3, true); set('uv', Float32Array.from(new Uint16Array(b, p.uv, n * 2), x => x / 65535), 2); set('tag', new Uint8Array(b, p.tag, n * 3), 3, true); set('skinIndex', new Uint8Array(b, p.bone, n * 4), 4); set('skinWeight', new Uint8Array(b, p.weight, n * 4), 4, true);
        g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b, p.ix, p.index) : new Uint16Array(b, p.ix, p.index), 1));
        if (p.name === 'skin') { between = meet(g, mouth, along, new V(...j.face)); g = finer(finer(g, mouth, 24), mouth, 17); this.purse = hold(g, between, along); j.tip = j.tip.map((v, k) => v + mouth.getComponent(k) - j.mouth[k]) as V3; j.mouth = mouth.toArray() as V3; }
        if (p.name === 'cigarette') { /* the one in the file only holds its place in the list */ g.dispose(); g = cigarette(mouth, along); const c = g.attributes.position.count, held = new Uint8Array(c * 4), full = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { held[i * 4] = H; full[i * 4] = 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(held, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(full, 4, true)); }
        const m = new THREE.SkinnedMesh(g, paint[p.name]); m.name = p.name; m.bindMode = THREE.DetachedBindMode; m.bind(p.name === 'cigarette' ? held : rig, new M4()); m.frustumCulled = false; m.castShadow = p.name !== 'lens'; m.receiveShadow = p.name !== 'lens'; m.renderOrder = p.name === 'lens' ? 7 : 4; this.group.add(m); if (m.castShadow) this.solid.push(m); if (p.name === 'sleeves') g.setAttribute('down', new THREE.BufferAttribute(new Uint8Array(b, p.tag, n * 3).filter((_, i) => i % 3 === 1), 1, true)); else this.body.push(m);
      }
      for (const o of this.solid as THREE.Mesh[]) { const g = o.geometry; g.setIndex(new THREE.BufferAttribute(tidy(g.index!.array, g.attributes.position.count), 1)); o.userData.rough = rough(g, 6, o.userData.lining); o.userData.front = 1; }
      for (const s of ['L', 'R'] as const) { const e = this.at[this.id.get('lowerarm01.' + s)!], w = new V(...j.wrist[s]), m = s === 'L' ? 1 : -1, d = e.clone().sub(w).normalize(); d.x *= m; const q = new Q().setFromUnitVectors(ARM, d); this.bind[s] = { back: new M4().compose(new V(w.x * m, w.y, w.z), q, new V(1, 1, 1)).premultiply(new M4().makeScale(m, 1, 1)).multiply(new M4().makeScale(m, 1, 1)).invert() }; }
      const shoe = this.group.getObjectByName('shoes') as THREE.Mesh, sp = shoe.geometry.attributes.position; for (const s of ['L', 'R'] as const) { const a = this.at[this.id.get('foot.' + s)!], low = (from: number, to: number) => { const o = new V(0, 1e9, 0), p = new V(); for (let i = 0; i < sp.count; i++) { p.fromBufferAttribute(sp, i).sub(a); if (Math.abs(p.x) < 90 && p.z > from && p.z < to && p.y < o.y) o.copy(p); } return o; }; this.sole[s] = { heel: low(15, 90), ball: low(-160, -125) }; }
      this.stool(j.seat); this.strands(b, j, paint.strands, rig); this.smoke = new Smoke(j.air, new Int8Array(b, j.air.data, j.air.size[0] * j.air.size[1] * j.air.size[2])); this.air = new Breath(this.smoke.light); this.group.add(this.smoke.mesh, this.air.group); this.body.push(this.smoke.mesh, this.air.group, this.bench); await this.prepare?.(this.group); this.man = j;
    })();
  }
  /** Concert bench. Legs and apron grow down from the seat to the floor of this instrument. */
  private stool(seat: number) {
    const black = (id: string, color: number, roughness: number) => {
      const m = new THREE.MeshPhysicalMaterial({ color, roughness, envMapIntensity: 0.6 });
      m.customProgramCacheKey = () => 'bench-' + id;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, LATTICE, { uRest: this.rest });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal=position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRest; varying vec3 vLocal;\n' + VALUE)
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE)
          .replace('#include <map_fragment>', id === 'cushion' ?
            'diffuseColor.rgb*=.85+.32*solidNoise(vLocal*.65); diffuseColor.rgb*=.57+.43*smoothstep(.3,1.,length(vLocal.xz/vec2(276.,146.)));' :
            'diffuseColor.rgb*=.86+.25*solidNoise(vLocal*vec3(.11,.005,.14));');
      };
      return m;
    };
    const wood = black('frame', 0x100e0e, .31), hide = black('cushion', 0x1e1a18, .57), boss = black('wheel', 0x332c25, .26);
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, h: number, z: number) => {
      const o = new THREE.Mesh(g, mat);
      o.position.set(x, seat + h, 1002 + z);
      o.castShadow = o.receiveShadow = true;
      this.bench.add(o);
      this.solid.push(o);
    };
    const pad = new RoundedBoxGeometry(605, 41, 365, 6, 18), p = pad.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), f = soft(-10, 17, p.getY(i));
      const crown = (1 - (x / 303) ** 2) * (1 - (z / 183) ** 2);
      const dip = Math.exp(-(((Math.abs(x) - 96) / 116) ** 2 + (z / 149) ** 2));
      p.setY(i, p.getY(i) + f * (11 * crown - 13 * dip));
    }
    pad.computeVertexNormals();
    add(pad, hide, 0, -21, 0);
    add(new RoundedBoxGeometry(609, 12, 369, 2, 4), wood, 0, -42, 0);
    add(new RoundedBoxGeometry(587, 68, 347, 2, 3), wood, 0, -81, 0);
    const h = seat - this.floor - 47;
    for (const x of [-266, 266]) {
      const wheel = new THREE.LatheGeometry([[0, -9], [19, -9], [21, 0], [24, 4], [23, 12], [20, 15], [12, 16], [11, 18], [0, 18]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
      add(wheel.rotateZ(-Math.sign(x) * Math.PI / 2), boss, Math.sign(x) * 295, -80, 0);
      for (const z of [-147, 147]) {
        const leg = new RoundedBoxGeometry(51, h, 51, 2, 3), v = leg.attributes.position;
        for (let i = 0; i < v.count; i++) {
          const k = .39 * sat((h / 2 - 84 - v.getY(i)) / (h - 84));
          v.setX(i, v.getX(i) * (1 - k) + Math.sign(x) * 20 * k);
          v.setZ(i, v.getZ(i) * (1 - k) + Math.sign(z) * 20 * k);
        }
        leg.computeVertexNormals();
        add(leg, wood, x, -47 - h / 2, z);
      }
    }
    this.group.add(this.bench);
  }
  private paints(face: THREE.Texture): Record<string, THREE.Material> {
    const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o), make = (id: string, m: THREE.MeshPhysicalMaterial, warm: string, edit: (f: string) => string = f => f) => { m.customProgramCacheKey = () => 'man-' + id; m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, LATTICE, { uMm: this.hands.light.uMm });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tag; attribute float down; varying vec3 vTag; varying vec2 vMm; varying float vDown;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag=tag; vMm=uv; vDown=down;'); s.fragmentShader = edit(s.fragmentShader.replace('#include <common>', '#include <common>\n' + GRAIN + NOISE).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE).replace('#include <aomap_fragment>', SHADE(warm))); }; return m; };
    const skin = make('skin', P({ map: face, roughness: 0.48, specularIntensity: 0.87, ior: 1.42, envMapIntensity: 0.75 }), 'vec3(.73,.88,.98)', f => f
      .replace('#include <lights_physical_pars_fragment>', SOAK)
      .replace('float a=vTag.x;', 'float a=.13+.87*vTag.x;')
      .replace('#include <common>', '#include <common>\nvarying vec3 vHead;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        // The small creases sit in the surface of his forehead and move with it.
        vec3 h=vHead; float x=abs(h.x), y=h.y, face=smoothstep(52.,80.,h.z);
        vec2 st=h.xy+vec2(h.z*.35,0.);
        float pore=flatNoise(st*2.35), flakes=flatNoise(st*.47), closeUp=1.-smoothstep(.2,.87,fwidth(x)+fwidth(y));
        float r=y-.0023*x*x+.5*sin(.15*h.x)+.31*(flakes-.5)+.2*sin(.41*h.x);
        float ln=min(abs(r-30.),abs(r-39.5+.7*sin(.105*h.x)));
        float lines=face*smoothstep(49.,13.,x)*(.6+.4*flatNoise(st*.24));
        float forehead=lines*exp(-ln*ln*1.16);
        float low=exp(-pow(abs(y+14.-.014*(x-26.)*(x-26.)),2.)*.62)*smoothstep(20.,6.,abs(x-29.));
        float beard=smoothstep(-48.,-70.,y+abs(x-8.)*.095)*smoothstep(27.,60.,h.z)*smoothstep(-128.,-109.,y);
        float mouth=smoothstep(12.,5.,abs(y+71.))*smoothstep(26.,17.,x);
        float brow=exp(-pow(abs(y-11.-6.7*sin((x-8.)*.054)),2.)*.035)*smoothstep(6.,15.,x)*smoothstep(60.,43.,x);
        float crease=exp(-pow(abs(x-4.+(y-20.)*.23),2.)*.41)*exp(-pow(abs(y-19.),2.)*.017);
        diffuseColor.rgb*=1.-face*(.24*forehead+.17*low+.24*crease+.53*brow);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.86,.95),beard*(1.-mouth));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.98,.75,.73),mouth*face);
        diffuseColor.rgb*=1.+.094*(flakes-.5)+(.2+.39*beard*(1.-mouth))*(pore-.5)*closeUp;
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 du=normalize(dFdx(vViewPosition)), dv=normalize(dFdy(vViewPosition));
        float fold=lines*(exp(-pow(abs(r-30.),2.)*.45)+exp(-pow(abs(r-39.5+.7*sin(.105*h.x)),2.)*.45));
        float grain=.14*closeUp*pore+.067*flakes-.28*fold;
        normal=normalize(normal-du*dFdx(grain)-dv*dFdy(grain));`));
    { const b = skin.onBeforeCompile; skin.onBeforeCompile = (s, r) => { b.call(skin, s, r); Object.assign(s.uniforms, this.lips); // While he draws, his cheeks sink in and his lips close round it; to blow, they open.
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHead; uniform vec3 uLips, uChin; uniform float uDraw, uBlow;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 d=position-vec3(0.,uLips.yz), out_=vec3(0.,uChin.z,-uChin.y); float h=dot(d,uChin), f=dot(d,out_), x=abs(d.x); vHead=vec3(d.x,h-71.,f+99.); float cheek=exp(-((x-36.)*(x-36.)+(h-6.)*(h-6.)+(f+26.)*(f+26.))/330.), near=exp(-(d.x*d.x/380.+h*h/110.+f*f/260.)), low=smoothstep(.5,-2.5,h);
        transformed.x-=sign(d.x)*(3.4*uDraw-1.6*uBlow)*cheek; transformed.x-=(d.x-uLips.x)*near*.14*uDraw; /* round the cigarette, which stays where it is; to blow, the other corner opens */ transformed+=out_*near*(1.6*uDraw+2.*uBlow*(1.-.75*exp(-(d.x-uLips.x)*(d.x-uLips.x)/70.))); transformed-=uChin*uBlow*low*3.2*exp(-((d.x+.6*uLips.x)*(d.x+.6*uLips.x)/130.+h*h/700.+f*f/900.)); }`); }; }
    const cloth = (id: string, color: THREE.Color) => make(id, P({ color, roughness: 0.94, sheen: 0.6, sheenRoughness: 0.57, sheenColor: new THREE.Color(0x28251f), envMapIntensity: 0.71, side: THREE.DoubleSide }), 'vec3(.91,.97,1.)', f => f
      .replace('>=uRest) discard;', '>=mix(uRest,uHere,vDown)) discard;')
      .replace('void main() {', `uniform float uMm; varying float vDown; vec4 cloth_; ${WEAVE}\nvoid main() {`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+cloth_.xyz);')
      .replace('#include <map_fragment>', `{
        vec2 q=vMm*vec2(1500.,1100.);
        cloth_=twill(q,1.3,-vViewPosition,uMm);
        diffuseColor.rgb*=cloth_.w*(.935+.13*flatNoise(q*.19))*(1.-.32*vTag.z);
        #ifdef DOUBLE_SIDED
          if(!gl_FrontFacing) diffuseColor.rgb*=.72;
        #endif
      }`));
    const wool = cloth('wool', new THREE.Color(...CREAM).multiplyScalar(.92));
    // Under the strands, hair too deep to tell apart: dark, dull, and frayed at the hairline.
    const hair = make('hair', P({ color: 0x150e0a, roughness: 0.95, specularIntensity: 0.15, envMapIntensity: 0.4, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <map_fragment>', `
      float edge=vTag.y*63.75-10.;
      vec2 p=vMm*vec2(520.,234.);
      float tuft=.7*flatNoise(p*vec2(.26,.061))+.3*flatNoise(p*vec2(2.4,.4));
      if(edge<.6+7.*tuft) discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.09,.052),vTag.z*.65);
      diffuseColor.rgb*=1.+.8*tuft;`));
    // A strand shines along rings round it, not in a spot: once off its surface, once more, wider and in its own colour, through it. Each a little off from its neighbours.
    const comb = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/void RE_Direct_Physical\([\s\S]*?\n}\n/, `void RE_Direct_Physical(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
      vec3 T=material.anisotropyT, L=directLight.direction, h=normalize(L+geometryViewDir); float nl=dot(geometryNormal,L), lit=clamp((nl+.25)/1.25,0.,1.), tl=dot(T,L);
      float a=dot(normalize(T+geometryNormal*(gShift-.09)),h), b=dot(normalize(T+geometryNormal*(gShift+.13)),h), r=pow(max(0.,1.-a*a),70.), s=pow(max(0.,1.-b*b),11.);
      reflectedLight.directDiffuse+=directLight.color*lit*sqrt(max(0.,1.-tl*tl))*material.diffuseColor*.42; reflectedLight.directSpecular+=directLight.color*lit*gDeep*(r*.042*gGlint+s*material.diffuseColor*.78); }
`), strands = make('strands', P({ color: 0xffffff, roughness: 0.62, anisotropy: 0.8, specularIntensity: 0.5, envMapIntensity: 0.55, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <lights_physical_pars_fragment>', 'varying float vDown; float gShift=0., gDeep=1., gGlint=1.;\n' + comb).replace('#include <map_fragment>', `float id=floor(vMm.x*.25), across=(vMm.x-id*4.)*.5*5., fine=1.-smoothstep(.5,1.4,fwidth(across)), fi=min(4.,floor(across)), r0=h1(vec2(id,fi)), r1=h1(vec2(fi+7.,id)), bend=across-fi-.5+.22*sin(vMm.y*.12+r0*30.); float tip=vTag.z;
      if(tip>.66+.34*r1) discard; if(abs(bend)>mix(.6,.44-.2*tip,fine)) discard; float afar=smoothstep(.5,2.2,fwidth(vMm.x)), wide=mix(h1(vec2(id*.37,3.)),vDown,.45+.55*afar); gShift=(mix(.5,r0,fine)-.5)*.16+(wide-.5)*.2; gDeep=(.25+.75*vTag.y)*smoothstep(-.05,.35,tip); gGlint=mix(1.,.35+1.3*r1,fine);
      diffuseColor.rgb=mix(vec3(.016,.011,.0081),vec3(.075,.054,.041),.62*wide+.38*mix(.5,r1,fine))*(.45+.55*vTag.y)*(.6+.4*smoothstep(0.,.3,tip));`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=gDeep*.6;'));
    const horn = make('horn', P({ roughness: 0.24, clearcoat: 0.65, clearcoatRoughness: 0.16, envMapIntensity: 1.15 }), 'vec3(1.)', f => f.replace('#include <map_fragment>', `
      diffuseColor.rgb=mix(vec3(.011,.005,.0035),vec3(.35,.294,.237),vTag.y);
    `));
    const lens = make('lens', P({ color: 0xc3cfcc, roughness: 0.06, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 2, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <map_fragment>', `
      diffuseColor.a+=.30*smoothstep(.88,1.,vTag.y);
    `));
    const eyes = make('eyes', P({ roughness: 0.19, ior: 1.34, envMapIntensity: 0.93 }), 'vec3(.78,.93,1.)', f => f.replace('#include <map_fragment>', `
      vec2 d=(vMm-.5)*40.;
      float r=length(d), a=atan(d.y,d.x);
      float iris=flatNoise(vec2(a*22.,r*.55))*.7+flatNoise(d*2.)*.3;
      diffuseColor.rgb=mix(vec3(.38,.31,.265),vec3(.045,.033,.02)*(.4+1.6*iris),smoothstep(6.2,5.6,r));
      diffuseColor.rgb*=.23+.77*smoothstep(2.2,2.7,r);
      diffuseColor.rgb*=.27+.73*smoothstep(13.,5.,abs(d.x));
      diffuseColor.rgb*=1.-.55*smoothstep(1.,5.,d.y);
      diffuseColor.rgb+=vec3(.77)*exp(-dot(d-vec2(2.1,1.9),d-vec2(2.1,1.9))*2.7);
    `));
    const brows = make('brows', P({ color: 0x503724, roughness: .88, side: THREE.DoubleSide }), 'vec3(1.)');
    const silver = make('silver', P({ color: 0xe7d4be, metalness: .8, roughness: .26 }), 'vec3(1.)');
    const pad = make('pad', P({ color: 0xd7b89b, roughness: .45 }), 'vec3(1.)');
    // Paper with its fine lines, cork printed on the tip, and where it burns: brown, black, then coal under a skin of ash. As he draws, air goes through it: the coal brightens from red to yellow and shows further through the ash, and the paper before it lights up from inside.
    const smoke = make('cigarette', P({ roughness: 0.88, specularIntensity: 0.4, envMapIntensity: 0.6 }), 'vec3(1.)', f => f.replace('uniform float uHere, uRest;', 'uniform float uHere, uRest, uGlow; varying vec3 vSpot; float heat; float near_;').replace('#include <map_fragment>', `float s=vSpot.z, a=atan(vSpot.y,vSpot.x); vec2 q=normalize(vSpot.xy+1e-4); float fine=1.-smoothstep(.15,.6,fwidth(s));
      float edge=${BURN.toFixed(2)}+(solidNoise(vec3(q*2.1+9.,3.))-.5)*1.5+(solidNoise(vec3(q*6.+9.,8.))-.5)*.5, b=s-edge, n1=solidNoise(vec3(q*3.4+20.,s*1.25)), n2=solidNoise(vec3(q*8.+40.,s*3.1)), crack=smoothstep(.16,.0,abs(n1-.5))*.7+smoothstep(.12,.0,abs(n2-.5))*.3;
      vec3 paper=vec3(.8,.785,.74)*(1.-.055*fine*(.5+.5*cos(s*6.2831853/.9)))*(.97+.06*solidNoise(vec3(q*5.,s*.5))); paper*=1.-.1*smoothstep(.09,.03,abs(a-2.1)); float bits=smoothstep(.6,.72,solidNoise(vec3(q*7.+3.,s*1.1)))*.55+smoothstep(.62,.7,solidNoise(vec3(q*15.+5.,s*2.3)))*.35; vec3 cork=mix(vec3(.62,.36,.15),vec3(.36,.17,.055),bits*mix(.5,1.,fine));
      float band=smoothstep(.22,.1,abs(s-${(CORK - 1.6).toFixed(1)})); cork=mix(cork,vec3(.5,.36,.13),band*.8); cork*=1.-.35*smoothstep(2.5,-1.,s); // damp where he holds it
      vec3 ash=mix(vec3(.2,.195,.19),vec3(.56,.55,.53),smoothstep(.2,.8,n1*.6+n2*.4))*(1.-.62*crack); ash=mix(vec3(.035,.03,.028),ash,smoothstep(0.,1.4,b+n2*.8-.4));
      vec3 burnt=mix(paper,vec3(.42,.24,.1),smoothstep(-2.6,-1.,b)); burnt=mix(burnt,vec3(.018,.014,.012),smoothstep(-1.1,-.25,b)); diffuseColor.rgb=s<${CORK.toFixed(2)}?cork:mix(burnt,ash,smoothstep(-.15,.2,b));
      float draw=clamp(uGlow*.5,0.,1.2), bare=mix(crack*.9,1.,smoothstep(1.6+2.2*draw,.2,b)); heat=smoothstep(-.35,.25,b)*exp(-max(0.,b-.4-1.6*draw)/(.45+1.5*draw))*bare*(.75+.5*n2); near_=smoothstep(-7.,-.4,b)*(1.-smoothstep(-.4,.1,b))*draw;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float w=heat*(.36+.74*draw)*(.7+.6*n1); totalEmissiveRadiance+=vec3(3.2,.16,.0)*w*w+vec3(1.5,.62,.03)*w*w*w+vec3(.35,.3,.08)*w*w*w*w*w+vec3(.5,.115,.014)*near_*near_; }`));
    { const b = smoke.onBeforeCompile; smoke.onBeforeCompile = (s, r) => { b.call(smoke, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 spot; varying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=spot;'); }; }
    const shoes = make('shoes', P({ color: 0x201916, roughness: 0.49, envMapIntensity: 0.67 }), 'vec3(1.)', f => f.replace('#include <map_fragment>', 'diffuseColor.rgb*=1.-.62*vTag.z;'));
    const socks = make('socks', P({ color: 0x201f20, roughness: 1, specularIntensity: 0, envMapIntensity: 0.38 }), 'vec3(1.)', f => f.replace('#include <map_fragment>', `
      float a=vMm.x*226.; diffuseColor.rgb*=1.-.22*sin(a)*(1.-smoothstep(.2,2.,fwidth(a)));
    `));
    const button = make('button', P({ color: 0x5b4635, roughness: .37 }), 'vec3(1.)');
    return { skin, hair, strands, horn, lens, eyes, brows, silver, pad, button, cigarette: smoke,
      jacket: wool, sleeves: wool, trousers: cloth('linen', new THREE.Color(.51,.46,.39)),
      shirt: cloth('shirt', new THREE.Color(.35,.307,.245)), bow: cloth('silk', new THREE.Color(.018,.012,.008)), shoes, socks };
  }
  /** His hair: some thousand flat strips, each a few hairs side by side, following the comb. */
  private strands(b: ArrayBuffer, j: Man, m: THREE.Material, rig: THREE.Skeleton) {
    const { count: n, points: k } = j.locks, p = new Int16Array(b, j.locks.pos, n * k * 3), lit = new Uint8Array(b, j.locks.lit, n * k), how = new Uint8Array(b, j.locks.how, n * 4), lock = new Float32Array(n * k * 2), N = n * k * 2, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), tan = new Float32Array(N * 4), uv = new Float32Array(N * 2), tag = new Float32Array(N * 3), si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4), ix = new Uint32Array(n * (k - 1) * 6), C = new V(...j.skull), at = (i: number, o: THREE.Vector3) => o.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).multiplyScalar(j.step), P = new V(), T = new V(), U = new V(), S = new V(), H = this.id.get('head')!; let q = 0;
    for (let i = 0; i < n; i++) for (let g = 0; g < k; g++) {
      const o = i * k + g, f = g / (k - 1), wide = how[i * 4 + 1] / 100 * (0.75 + 0.25 * Math.min(1, f * 4)) * (1 - 0.5 * f * f); at(o, P); at(i * k + Math.min(k - 1, g + 1), T).sub(at(i * k + Math.max(0, g - 1), U)).normalize(); U.copy(P).sub(C).normalize(); S.crossVectors(T, U).normalize(); U.crossVectors(S, T);
      for (const s of [-1, 1]) { const v = (o * 2 + (s + 1) / 2); P.clone().addScaledVector(S, s * wide).toArray(pos, v * 3); U.clone().addScaledVector(S, s * 0.35).normalize().toArray(nor, v * 3); T.toArray(tan, v * 4); tan[v * 4 + 3] = 1; uv[v * 2] = i * 4 + 1 + s; uv[v * 2 + 1] = f * how[i * 4 + 2] / 2; tag[v * 3] = lit[o] / 255; tag[v * 3 + 1] = how[i * 4] / 255; tag[v * 3 + 2] = f; lock[v] = how[i * 4 + 3] / 255; si[v * 4] = H; sw[v * 4] = 255; }
      if (g < k - 1) { const v = o * 2; ix.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], q); q += 6; }
    }
    const g = new THREE.BufferGeometry(); for (const [name, a, w, norm] of [['position', pos, 3, false], ['normal', nor, 3, false], ['tangent', tan, 4, false], ['uv', uv, 2, false], ['tag', tag, 3, false], ['down', lock, 1, false], ['skinIndex', si, 4, false], ['skinWeight', sw, 4, true]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, w, norm)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const o = new THREE.SkinnedMesh(g, m); o.name = 'strands'; o.bindMode = THREE.DetachedBindMode; o.bind(rig, new M4()); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 4; o.userData.loose = true; this.group.add(o); this.body.push(o);
  }

  /** Whether the view is meant for the keys and he sits in the way of it. */
  private blocks(eye: THREE.Vector3, look: THREE.Vector3) {
    if (!this.man) return false; const inv = this.group.matrixWorld.clone().invert(), a = eye.clone().applyMatrix4(inv), b = look.clone().applyMatrix4(inv), L = this.line, at = (n: string) => this.P[this.id.get(n)!]; L[0].copy(at('root')); L[1].copy(at('spine02')); L[2].copy(at('neck01')); L[3].copy(at('head')).add(new V(0, 10, -70));
    let near = 1e9, end = 1e9; for (let k = 0; k < 3; k++) for (let i = 0; i <= 6; i++) { const p = L[k].clone().lerp(L[k + 1], i / 6), d = b.clone().sub(a), t = sat(p.clone().sub(a).dot(d) / d.lengthSq()); near = Math.min(near, a.clone().addScaledVector(d, t).distanceTo(p)); end = Math.min(end, b.distanceTo(p)); }
    return end > 260 && near < (this.away ? 250 : 190);
  }
  private away = false; /** The camera was put where he belongs in the picture: he does not make way. */ posed = false;
  /** Where something of him is, in his millimetres. */
  point(what: 'face' | 'ember' | 'foot', out: THREE.Vector3) { const m = this.man; if (!m || this.here <= 0) return false; const h = this.id.get('head')!; if (what === 'face') out.copy(this.P[h]); else if (what === 'ember') out.set(...m.tip).applyMatrix4(this.stub.matrixWorld); else out.set(this.toe[0], this.floor + 30, this.toe[1]); return true; }
  /** Before the hands are drawn: true if he has changed. */
  update(dt: number, t: number, pedal: number, day: number, eye: THREE.Vector3, look: THREE.Vector3) {
    const h = this.hands, near = h.shown > 0.02 && this.want; if (near && !this.loading) void this.ready().then(() => { this.last = ''; }); if (h.track !== this.of) { this.of = h.track; this.feel = h.track ? feel(h.track) : null; this.smokes = h.track ? draws(h.track) : []; this.playing = null; this.last = ''; }
    if (this.purse && this.free !== this.dry) this.purse(this.free = this.dry);
    this.away = !this.posed && this.blocks(eye, look); const goal = near && this.man && !this.away ? Math.min(1, h.shown) : 0, was = this.here; this.here += (goal - this.here) * Math.min(1, dt * 7); if (Math.abs(goal - this.here) < 0.006) this.here = goal; const all = this.bare ? 0 : 1, part = this.part; this.part += (all - part) * Math.min(1, dt * 7); if (Math.abs(all - this.part) < 0.006) this.part = all;
    this.u.uHere.value = this.here; this.u.uDay.value = day; this.rest.value = this.here * this.part; this.group.visible = this.here > 0; for (const o of this.body) o.visible = this.rest.value > 0 && !(this.dry && (o.name === 'cigarette' || o === this.smoke?.mesh || o === this.air?.group)); for (const o of this.solid) o.castShadow = this.here > 0.5; const key = `${t} ${pedal.toFixed(3)} ${this.here} ${this.part}`, moved = key !== this.last; this.last = key; if (moved) h.stir(); this.pedal = pedal; return moved || was !== this.here;
  }
  private pedal = 0; /** 1 with all of him, 0 with only his arms. */ part = 1;
  /** Bend the body to where the hands are, then bring the forearms to the elbows. Called by the hands with both skeletons set for the moment. */
  seat(t: number, sk: Skeleton[], tr: Track) {
    if (!this.man || this.here <= 0) return; const { P, R, at, id, man } = this, B = man.bones, q = new Q(), e = new THREE.Euler(), v = new V(), i = (n: string) => id.get(n)!;
    // Where the hands are about to be and have been: he leans with them, slowly.
    const o = Pianist.tmp, hold = [new V(), new V(), new V(), new V()]; let x = 0, z = 0, apart = 0, w = 0; for (let k = -5; k <= 5; k++) { const g = Math.exp(-k * k / 9), s = t + k * 0.22; pose(tr, 0, s, o); const a = o[0], c = o[2]; hold[0].x += g * a; hold[0].y += g * o[1]; hold[0].z += g * c; hold[1].x += g * o[3]; hold[1].y += g * o[4]; hold[1].z += g * o[5]; pose(tr, 1, s, o); hold[2].x -= g * o[0]; hold[2].y += g * o[1]; hold[2].z += g * o[2]; hold[3].x -= g * o[3]; hold[3].y += g * o[4]; hold[3].z -= g * o[5]; x += g * (a - o[0]) / 2; z += g * (c + o[2]) / 2; apart += g * (-o[0] - a); w += g; } x /= w; z /= w; apart /= w;
    // His whole body goes to where both hands have business for longer, so that neither arm has to reach across it.
    let mid = 0, much = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-k * k / 8), s = t + k * 0.7; pose(tr, 0, s, o); mid += g * o[0]; pose(tr, 1, s, o); mid -= g * o[0]; much += 2 * g; } mid /= much;
    const [nod, loud] = this.feel?.(t) ?? [0, 0], air = breath(this.smokes ?? [], t), chest = air.chest, sway = Math.sin(t * 0.61 + 1) * 0.6 + Math.sin(t * 0.37) * 0.8 + Math.sin(t * 1.07 + 2) * 0.35, side = Math.max(-1, Math.min(1, (x + 20) / 210)), over = 1.15 * Math.tanh(mid / 95), D = Math.PI / 180;
    const bow = -1.1 * loud + 0.35 * chest + 0.35 * Math.sin(t * 0.29) - 0.012 * (625 - z), turn: Record<string, V3> = { root: [0, 0, 0], spine05: [bow, side * -1.5, -over * 4.6 + sway * 0.5], spine04: [bow, side * -1.5, -over * 3.8 + sway * 0.4], spine03: [bow * 0.8, side * -1.2, -over * 2.4 + sway * 0.3], spine02: [bow * 0.6 + 0.4 * chest, side * -1, -over * 1], spine01: [bow * 0.4, 0, 0], neck01: [-2.2 * nod - 1 * loud + 3 * air.lift - 1.2 * air.pull, side * -3, sway * 0.9 + 3.2 + over * 2.4], neck02: [-1.6 * nod + 3 * air.lift, side * -3, sway * 0.8 + 2.4 + over * 2], head: [-1.5 * nod - 1.4 + 5 * air.lift, side * -3.5 + sway * 1.1 - 18, sway * 0.7 + 1.6 + over * 1.6] };
    const bone = (n: number, r: THREE.Quaternion | null) => { const p = B[n].parent; if (p < 0) { P[n].copy(at[n]); P[n].x += 38 * over; R[n].identity(); return; } P[n].copy(v.copy(at[n]).sub(at[p]).applyQuaternion(R[p])).add(P[p]); R[n].copy(R[p]); if (r) R[n].premultiply(r); };
    for (const [n, a] of Object.entries(turn)) bone(i(n), q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')));
    // Each limb: shoulder or hip from the trunk, the end where it has to be, the joint between them by length.
    const limb = (up: number, lo: number, end: THREE.Vector3, rest: THREE.Vector3, pole: THREE.Vector3) => { const l1 = at[up].distanceTo(at[lo]), l2 = at[lo].distanceTo(rest); joint(P[up], end, l1, l2, pole, P[lo]); const a = new V().copy(at[lo]).sub(at[up]).applyQuaternion(R[up]).normalize(), b = new V().copy(P[lo]).sub(P[up]).normalize(); R[up].premultiply(new Q().setFromUnitVectors(a, b)); };
    for (const [s, S] of [[0, 'L'], [1, 'R']] as const) {
      const m = s ? -1 : 1, k = sk[s], n = k.M.length - 1, flip = new M4().makeScale(m, 1, 1), W = k.P[0].clone().applyMatrix4(flip).applyMatrix4(this.toBody), rest = new V(...man.wrist[S]), c = i('clavicle.' + S), up = i('upperarm01.' + S), lo = i('lowerarm01.' + S), out = W.x * -m;
      bone(c, q.setFromEuler(e.set(0, m * 0.05 * soft(330, 150, out) - m * 0.1 * soft(260, 420, out), m * (0.02 * chest + 0.03 * loud), 'YXZ'))); bone(up, null); for (const h of [hold[s * 2], hold[s * 2 + 1]]) h.divideScalar(w); const slow = hold[s * 2].applyMatrix4(this.toBody), { x: ty, y: tx, z: tz } = hold[s * 2 + 1], held = new Q().setFromRotationMatrix(this.toBody).multiply(q.setFromAxisAngle(UP, ty)).multiply(q.setFromAxisAngle(RIGHT, tx)).multiply(q.setFromAxisAngle(NEAR, tz)); /* the elbow follows how the hand is held over a second or two, not every turn of it */
      const pole = elbow(P[up], slow, at[up].distanceTo(at[lo]), at[lo].distanceTo(rest), held, -m, (P[i('root')].x + P[i('spine01')].x * 2) / 3, new V()); limb(up, lo, W, rest, pole);
      // The forearm in the hand's own frame, from the wrist towards this elbow.
      const E = P[lo].clone().applyMatrix4(this.toHand).applyMatrix4(flip), r = k.R[n], a = ARM.clone().applyQuaternion(r), d = E.sub(k.P[n]).normalize(), to = new Q().setFromUnitVectors(a, d).multiply(r); r.slerp(to, ease(this.here)); k.M[n].compose(k.P[n], r, new V(1, 1, 1));
      this.bones[lo].matrixWorld.copy(this.toBody).multiply(flip).multiply(k.M[n]).multiply(flip).multiply(this.bind[S]!.back); this.arms.add(lo);
      const hip = i('upperleg01.' + S), kn = i('lowerleg01.' + S), an = i('foot.' + S), foot = at[an].clone(), { heel, ball } = this.sole[S]!, high = s ? this.toe[2] + (this.toe[3] - this.toe[2]) * this.pedal : 0, tilt = Math.asin(Math.min(0.7, high / Math.hypot(ball.y - heel.y, ball.z - heel.z))) - Math.atan2(ball.y - heel.y, heel.z - ball.z), turned = new Q().setFromAxisAngle(new V(1, 0, 0), tilt); foot.y = this.floor - v.copy(heel).applyQuaternion(turned).y; if (s) { foot.x = this.toe[0] - ball.x; foot.z = this.toe[1] - v.copy(ball).applyQuaternion(turned).z; } else foot.x = Math.min(foot.x, this.toe[0] - 128 - ball.x); // the heel on the floor, the ball of the right foot on the pedal
      bone(hip, null); limb(hip, kn, foot, at[an], new V(...man.knee[S])); P[an].copy(foot); R[an].copy(turned);
      R[kn].setFromUnitVectors(at[an].clone().sub(at[kn]).normalize(), foot.clone().sub(P[kn]).normalize());
    }
    const T = new M4(); this.bones.forEach((b, n) => { if (!this.arms.has(n)) b.matrixWorld.compose(P[n], R[n], ONE).multiply(T.makeTranslation(-at[n].x, -at[n].y, -at[n].z)); });
    // His lips push the cigarette up while he draws and let it hang when they open.
    const H = i('head'), G = this.bones[H].matrixWorld, m = new V(...man.mouth), along = new V(...man.along), up = new V(0, -man.face[2], man.face[1]), tilt = (9 * air.pull - 4 * air.part + 0.35 * chest) * D; this.stub.matrixWorld.copy(G).multiply(T.makeTranslation(m.x, m.y, m.z)).multiply(new M4().makeRotationAxis(new V().crossVectors(along, up).normalize(), tilt)).multiply(new M4().makeTranslation(-m.x, -m.y, -m.z));
    this.u.uGlow.value = 0.2 + 0.06 * Math.sin(t * 3.1) * Math.sin(t * 1.7) + 1.9 * air.glow; { const c = v.copy(along).multiplyScalar(BURN + 1).add(m).applyMatrix4(this.stub.matrixWorld).applyMatrix4(this.group.matrixWorld), k = 50 * this.group.scale.x; this.u.uCoal.value.set(c.x, c.y, c.z, this.dry ? 0 : k * k * this.here * (0.008 + 0.11 * air.glow * air.glow)); } this.lips.uDraw.value = air.pull; this.lips.uBlow.value = air.part;
    if (this.rest.value) { const s = this.smoke!, b = this.air!; if (this.playing !== this.smokes) { this.playing = this.smokes; b.play(this.smokes); } s.pulls(this.smokes, t); s.update(t, new V(...man.tip).applyMatrix4(this.stub.matrixWorld), G, this.dry ? 0 : this.rest.value, this.u.uDay.value);
      // He blows out of the free corner of his mouth, past the cigarette and over the keys.
      const free = -Math.sign(man.along[0]), F = new V(...man.face); b.update(t, new V(free * 5, m.y, m.z).addScaledVector(F, 1).applyMatrix4(G), F.multiplyScalar(0.62).addScaledVector(up, 0.6).add(v.set(free * 0.3, 0, 0)).transformDirection(G)); }
  }
  private playing: Draw[] | null = null; private arms = new Set<number>(); private static tmp = new Float32Array(64);
}
const ONE = new V(1, 1, 1), RIGHT = new V(1, 0, 0), UP = new V(0, 1, 0), NEAR = new V(0, 0, 1);
