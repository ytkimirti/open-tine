// The man at the keys: a body bent over the hands that play, a cigarette in the corner of his mouth. Modelled after photographs and films of Bill Evans (tools/pianist).
// His frame is that of the hands, in millimetres, but stands upright where the keyboard slopes. Everything he does follows from the moment in the piece, so it is the same every time.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Smoke } from './smoke.ts'; import { pose, SOAK, type Hands, type Skeleton, type Track } from './hands.ts';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4; type V3 = [number, number, number];
type Part = { name: string; verts: number; index: number; pos: number; nor: number; uv: number; tag: number; bone: number; weight: number; ix: number };
type Man = { step: number; seat: number; floor: number; bones: { name: string; parent: number; at: V3 }[]; wrist: Record<'L' | 'R', V3>; pole: Record<'L' | 'R', V3>; knee: Record<'L' | 'R', V3>; tip: V3; mouth: V3; along: V3; face: V3; skull: V3; parts: Part[]; locks: { count: number; points: number; pos: number; lit: number; how: number }; air: { at: V3; step: number; size: V3; data: number; into: number[] } };
const sat = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => x * x * (3 - 2 * x), soft = (a: number, b: number, x: number) => ease(sat((x - a) / (b - a)));
/** Which way the forearm leaves the wrist, in the hand's own frame. */
const ARM = new V(-0.164, -0.082, 1).normalize();
/** What the piece asks of him: how loud it is around a moment, and a dip of the head on every stronger note. 30 a second. */
function feel(tr: Track) {
  const n = Math.ceil(tr.frames / tr.fps * 30) + 60, hit = new Float32Array(n); for (const k of tr.touches) hit[Math.min(n - 1, Math.max(0, Math.round(k.b * 30)))] += 0.25 + 0.6 * sat((0.075 - (k.b - k.s)) / 0.06);
  const blur = (a: Float32Array, s: number) => { let o = a; for (let r = 0; r < 3; r++) { const p = o; o = new Float32Array(n); const w = Math.max(1, Math.round(s * 30)); let sum = 0; for (let i = -w; i < n; i++) { sum += (p[i + w] ?? 0) - (p[i - w - 1] ?? 0); if (i >= 0) o[i] = sum / (2 * w + 1); } } return o; }, top = (a: Float32Array) => Float32Array.from(a).sort()[Math.floor(n * 0.96)] || 1;
  const nod = blur(hit, 0.07), slow = blur(hit, 1.1), a = top(nod), b = top(slow); for (let i = 0; i < n; i++) { nod[i] = Math.min(1.3, nod[i] / a); slow[i] = Math.min(1.2, slow[i] / b); }
  return (t: number) => { const x = Math.min(n - 2, Math.max(0, t * 30)), i = Math.floor(x), f = x - i; return [nod[i] + (nod[i + 1] - nod[i]) * f, slow[i] + (slow[i + 1] - slow[i]) * f] as const; };
}
/** Where a joint between two bones of known length goes, bending towards `pole`. */
function joint(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, out: THREE.Vector3) {
  const d = b.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.9995); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(a).addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
}
/** He comes and goes as a fine grain, so that nothing has to be sorted. The shade he casts on himself is stored with every point. */
const GRAIN = 'uniform float uHere; varying vec3 vTag; varying vec2 vMm;\n', FADE = 'if(uHere<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=uHere) discard;', NOISE = 'float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }\n';
const SHADE = (warm: string) => `#include <aomap_fragment>\n{ float a=vTag.x; vec3 t=pow(vec3(a),${warm}); reflectedLight.indirectDiffuse*=t; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=mix(vec3(1.),t,.5); reflectedLight.directSpecular*=mix(1.,a,.75); }`;

/** Where the ball of the right foot rests on the pedal: across, away from the keys' back end, and how high off the floor with the pedal up and down. Millimetres. */
export type Toe = [x: number, z: number, up: number, down: number];
export class Pianist {
  readonly group = new THREE.Group(); want = true; /** How much of him is there, 0 to 1. */ here = 0; private u = { uHere: { value: 0 }, uGlow: { value: 0.5 }, uDay: { value: 0 } }; private smoke: Smoke | null = null;
  private man: Man | null = null; private bones: THREE.Bone[] = []; private P: THREE.Vector3[] = []; private R: THREE.Quaternion[] = []; private at: THREE.Vector3[] = []; private id = new Map<string, number>(); private loading: Promise<void> | null = null; private feel: ReturnType<typeof feel> | null = null; private of: Track | null = null; private solid: THREE.Object3D[] = []; private bench = new THREE.Group(); private floor = 0; private toe: Toe = [90, 400, 0, 0]; private sole: Partial<Record<'L' | 'R', { heel: THREE.Vector3; ball: THREE.Vector3 }>> = {};
  private toBody = new M4(); private toHand = new M4(); private bind: Partial<Record<'L' | 'R', { back: THREE.Matrix4 }>> = {}; private last = ''; private line = [new V(), new V(), new V(), new V()];
  constructor(private hands: Hands, private stamp = '') { this.group.visible = false; hands.player = this; }

  /** Sit down: at the front edge of the white keys, feet on this floor (world height). */
  place(floor: number, toe: Toe) {
    this.toe = toe;
    const h = this.hands.group, u = h.scale.x, a = this.hands.spot(0, 50, 554); this.group.scale.setScalar(u); this.group.position.set(a[0], a[1] - 50 * u, a[2] - 554 * u); this.group.updateMatrixWorld(true); this.floor = (floor - this.group.position.y) / u;
    this.toBody.copy(this.group.matrixWorld).invert().multiply(h.matrixWorld); this.toHand.copy(this.toBody).invert();
  }
  spot(x: number, y: number, z: number): V3 { return new V(x, y, z).applyMatrix4(this.group.matrixWorld).toArray() as V3; }

  /** Sit where the one at another piano sat, without coming in again. */ take(o: { here: number }) { this.here = this.man ? o.here : 0; this.last = ''; }
  /** Asked to make a thing ready to be drawn before it is shown. */ prepare: ((o: THREE.Object3D) => Promise<void>) | null = null;
  ready() {
    return this.loading ??= (async () => {
      const get = (f: string) => fetch(`pianist/${f}${this.stamp}`, { priority: 'low' }), [j, b] = await Promise.all([get('man.json').then(r => r.json() as Promise<Man>), get('man.bin').then(r => r.arrayBuffer())]), L = new THREE.TextureLoader(), tex = async (f: string) => { const t = await L.loadAsync(`pianist/${f}.webp${this.stamp}`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const [face, suit, shoes] = await Promise.all(['face', 'suit', 'shoes'].map(tex)); this.at = j.bones.map(b => new V(...b.at)); this.P = this.at.map(a => a.clone()); this.R = this.at.map(() => new Q()); j.bones.forEach((b, i) => this.id.set(b.name, i));
      this.bones = j.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }); const rig = new THREE.Skeleton(this.bones, this.bones.map(() => new M4())), paint = this.paints(face, suit, shoes);
      for (const p of j.parts) {
        const g = new THREE.BufferGeometry(), n = p.verts, set = (name: string, a: THREE.TypedArray, k: number, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm)), hair = p.name === 'hair';
        set('position', Float32Array.from(new Int16Array(b, p.pos, n * 3), x => x * j.step), 3); set('normal', new Int8Array(b, p.nor, n * 3), 3, true); set('uv', Float32Array.from(new Uint16Array(b, p.uv, n * 2), x => hair ? x / 40 - 700 : x / 65535), 2); set('tag', new Uint8Array(b, p.tag, n * 3), 3, true); set('skinIndex', new Uint8Array(b, p.bone, n * 4), 4); set('skinWeight', new Uint8Array(b, p.weight, n * 4), 4, true);
        g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b, p.ix, p.index) : new Uint16Array(b, p.ix, p.index), 1)); const m = new THREE.SkinnedMesh(g, paint[p.name]); m.name = p.name; m.bindMode = THREE.DetachedBindMode; m.bind(rig, new M4()); m.frustumCulled = false; m.castShadow = p.name !== 'lens'; m.receiveShadow = p.name !== 'lens'; m.renderOrder = p.name === 'lens' ? 7 : 4; this.group.add(m); if (m.castShadow) this.solid.push(m);
      }
      for (const s of ['L', 'R'] as const) { const e = this.at[this.id.get('lowerarm01.' + s)!], w = new V(...j.wrist[s]), m = s === 'L' ? 1 : -1, d = e.clone().sub(w).normalize(); d.x *= m; const q = new Q().setFromUnitVectors(ARM, d); this.bind[s] = { back: new M4().compose(new V(w.x * m, w.y, w.z), q, new V(1, 1, 1)).premultiply(new M4().makeScale(m, 1, 1)).multiply(new M4().makeScale(m, 1, 1)).invert() }; }
      const shoe = this.group.getObjectByName('shoes') as THREE.Mesh, sp = shoe.geometry.attributes.position; for (const s of ['L', 'R'] as const) { const a = this.at[this.id.get('foot.' + s)!], low = (from: number, to: number) => { const o = new V(0, 1e9, 0), p = new V(); for (let i = 0; i < sp.count; i++) { p.fromBufferAttribute(sp, i).sub(a); if (Math.abs(p.x) < 90 && p.z > from && p.z < to && p.y < o.y) o.copy(p); } return o; }; this.sole[s] = { heel: low(15, 90), ball: low(-160, -125) }; }
      this.stool(j.seat); this.strands(b, j, paint.strands, rig); this.smoke = new Smoke(j.air, new Int8Array(b, j.air.data, j.air.size[0] * j.air.size[1] * j.air.size[2])); this.group.add(this.smoke.mesh); await this.prepare?.(this.group); this.man = j;
    })();
  }
  /** A plain black bench, its legs as long as this piano needs. */
  private stool(seat: number) {
    const dust = (m: THREE.MeshPhysicalMaterial, id: string, bump = '') => { m.customProgramCacheKey = () => id; m.onBeforeCompile = s => { s.uniforms.uHere = this.u.uHere; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHere; varying vec3 vP;\n' + NOISE).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump); }; return m; };
    const hide = dust(new THREE.MeshPhysicalMaterial({ color: 0x14110f, roughness: 0.46, envMapIntensity: 0.8 }), 'hide', 'float fn=1.-smoothstep(.2,.9,fwidth(vP.x*.6)+fwidth(vP.z*.6)); normal=normalize(normal+fn*.09*(vec3(n2(vP.xz*.6),n2(vP.zx*.6+9.),n2(vP.xy*.6))-.5));'), wood = dust(new THREE.MeshPhysicalMaterial({ color: 0x0b0a0a, roughness: 0.28, envMapIntensity: 0.9 }), 'wood');
    const g = this.bench, add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); this.solid.push(o); return o; }, z = 1028;
    const top = new RoundedBoxGeometry(640, 62, 350, 5, 22), p = top.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const x = p.getX(i) / 320, w = p.getZ(i) / 175; p.setY(i, p.getY(i) + 9 * (1 - x * x) * (1 - w * w) - 7 * Math.exp(-((x * 320) ** 2 + (w * 175) ** 2) / 26000)); } top.computeVertexNormals();
    add(top, hide, 0, seat - 33, z); add(new RoundedBoxGeometry(590, 56, 300, 2, 4), wood, 0, seat - 90, z); const foot = this.floor, h = seat - 112 - foot; for (const x of [-262, 262]) for (const y of [-118, 118]) add(new THREE.CylinderGeometry(19, 13, h, 20), wood, x, foot + h / 2, z + y); this.group.add(g);
  }
  private paints(face: THREE.Texture, suit: THREE.Texture, shoes: THREE.Texture): Record<string, THREE.Material> {
    const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o), make = (id: string, m: THREE.MeshPhysicalMaterial, warm: string, edit: (f: string) => string = f => f) => { m.customProgramCacheKey = () => 'man-' + id; m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tag; varying vec3 vTag; varying vec2 vMm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag=tag; vMm=uv;'); s.fragmentShader = edit(s.fragmentShader.replace('#include <common>', '#include <common>\n' + GRAIN + NOISE).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE).replace('#include <aomap_fragment>', SHADE(warm))); }; return m; };
    const skin = make('skin', P({ map: face, roughness: 0.52, specularIntensity: 0.7, ior: 1.42, envMapIntensity: 0.8 }), 'vec3(.6,.86,.96)', f => f.replace('#include <lights_physical_pars_fragment>', SOAK).replace('float a=vTag.x;','float a=.2+.8*vTag.x;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 q=vMm*760.; float fn=1.-smoothstep(.25,.9,fwidth(q.x)+fwidth(q.y)); vec3 du=normalize(dFdx(vViewPosition)), dv=normalize(dFdy(vViewPosition)); normal=normalize(normal+fn*.2*(du*(n2(q)-n2(q+vec2(.4,0.)))+dv*(n2(q+7.)-n2(q+vec2(7.,7.4))))); }'));
    const wool = make('wool', P({ map: suit, roughness: 0.92, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x3a3f4c), envMapIntensity: 0.7, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <map_fragment>', '#include <map_fragment>\n{ float tw=(vMm.x*.8+vMm.y)*5200., tf=1.-smoothstep(.3,1.2,fwidth(tw)), dk=1.-smoothstep(.03,.12,diffuseColor.g); diffuseColor.rgb*=1.+tf*dk*.24*sin(tw); vec2 q=vMm*vec2(1500.,1100.); float hf=1.-smoothstep(.3,1.3,fwidth(q.x)+fwidth(q.y)); diffuseColor.rgb*=1.+dk*(.55*hf*(n2(q)-.5)+.12*(n2(q*.23)-.5)); }'));
    // Under the strands, hair too deep to tell apart: dark, dull, and frayed at the hairline.
    const hair = make('hair', P({ color: 0x080504, roughness: 0.95, specularIntensity: 0.15, envMapIntensity: 0.4, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <map_fragment>', 'float edge=vTag.y*63.75-10.; if(edge<8.*n2(vec2(vMm.x*2.2,vMm.y*.4))-.5) discard;'));
    // A strand shines along rings round it, not in a spot: once off its surface, once more, wider and in its own colour, through it. Each a little off from its neighbours.
    const comb = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/void RE_Direct_Physical\([\s\S]*?\n}\n/, `void RE_Direct_Physical(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
      vec3 T=material.anisotropyT, L=directLight.direction, h=normalize(L+geometryViewDir); float nl=dot(geometryNormal,L), lit=clamp((nl+.25)/1.25,0.,1.), tl=dot(T,L);
      float a=dot(normalize(T+geometryNormal*(gShift-.09)),h), b=dot(normalize(T+geometryNormal*(gShift+.13)),h), r=pow(max(0.,1.-a*a),70.), s=pow(max(0.,1.-b*b),11.);
      reflectedLight.directDiffuse+=directLight.color*lit*sqrt(max(0.,1.-tl*tl))*material.diffuseColor*.42; reflectedLight.directSpecular+=directLight.color*lit*gDeep*(r*.028*gGlint+s*material.diffuseColor*.95); }
`), strands = make('strands', P({ color: 0xffffff, roughness: 0.62, anisotropy: 0.8, specularIntensity: 0.5, envMapIntensity: 0.55, side: THREE.DoubleSide }), 'vec3(1.)', f => f.replace('#include <lights_physical_pars_fragment>', 'float gShift=0., gDeep=1., gGlint=1.;\n' + comb).replace('#include <map_fragment>', `float id=floor(vMm.x*.25), across=(vMm.x-id*4.)*.5*5., fine=1.-smoothstep(.5,1.4,fwidth(across)), fi=min(4.,floor(across)), r0=h1(vec2(id,fi)), r1=h1(vec2(fi+7.,id)), bend=across-fi-.5+.22*sin(vMm.y*.12+r0*30.); float tip=vTag.z;
      if(tip>.66+.34*r1) discard; if(abs(bend)>mix(.6,.44-.2*tip,fine)) discard; float wide=h1(vec2(id*.37,3.)); gShift=(mix(.5,r0,fine)-.5)*.16+(wide-.5)*.1; gDeep=(.25+.75*vTag.y)*smoothstep(-.05,.35,tip); gGlint=mix(1.,.35+1.3*r1,fine);
      diffuseColor.rgb=mix(vec3(.0125,.0078,.0054),vec3(.034,.0215,.0145),.55*wide+.45*mix(.5,r1,fine))*(.45+.55*vTag.y)*(.6+.4*smoothstep(0.,.3,tip));`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=gDeep*.6;'));
    const horn = make('horn', P({ color: 0x0d0908, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }), 'vec3(1.)'), lens = make('lens', P({ color: 0xdfe6e4, roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide }), 'vec3(1.)');
    const smoke = make('cigarette', P({ roughness: 0.85, envMapIntensity: 0.7 }), 'vec3(1.)', f => f.replace('uniform float uHere;', 'uniform float uHere; uniform float uGlow;').replace('#include <map_fragment>', `float tone=vTag.y*4.25, along=vTag.z*127.5-10.; vec3 paper=vec3(.78,.76,.71)*(1.-.12*step(.93,fract(along*.5))), cork=mix(vec3(.5,.26,.1),vec3(.62,.36,.16),n2(vMm*60.+along)), ash=mix(vec3(.12),vec3(.5,.49,.47),n2(vec2(along*1.9,gl_FragCoord.x*.0)+vTag.xx*9.)); float hot=smoothstep(57.6,58.4,along)*(1.-smoothstep(59.6,61.5,along));
      diffuseColor.rgb=along<13.02?cork:mix(paper,ash,smoothstep(57.,58.6,along)); diffuseColor.rgb*=1.-.75*smoothstep(55.2,57.6,along)*(1.-smoothstep(58.4,60.,along));`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(3.4,.62,.09)*hot*uGlow;'));
    return { skin, hair, strands, horn, lens, cigarette: smoke, jacket: wool, trousers: wool, shoes: make('shoes', P({ map: shoes, roughness: 0.36, envMapIntensity: 0.9 }), 'vec3(1.)') };
  }
  /** His hair: some thousand flat strips, each a few hairs side by side, following the comb. */
  private strands(b: ArrayBuffer, j: Man, m: THREE.Material, rig: THREE.Skeleton) {
    const { count: n, points: k } = j.locks, p = new Int16Array(b, j.locks.pos, n * k * 3), lit = new Uint8Array(b, j.locks.lit, n * k), how = new Uint8Array(b, j.locks.how, n * 3), N = n * k * 2, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), tan = new Float32Array(N * 4), uv = new Float32Array(N * 2), tag = new Float32Array(N * 3), si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4), ix = new Uint32Array(n * (k - 1) * 6), C = new V(...j.skull), at = (i: number, o: THREE.Vector3) => o.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).multiplyScalar(j.step), P = new V(), T = new V(), U = new V(), S = new V(), H = this.id.get('head')!; let q = 0;
    for (let i = 0; i < n; i++) for (let g = 0; g < k; g++) {
      const o = i * k + g, f = g / (k - 1), wide = how[i * 3 + 1] / 100 * (0.75 + 0.25 * Math.min(1, f * 4)) * (1 - 0.5 * f * f); at(o, P); at(i * k + Math.min(k - 1, g + 1), T).sub(at(i * k + Math.max(0, g - 1), U)).normalize(); U.copy(P).sub(C).normalize(); S.crossVectors(T, U).normalize(); U.crossVectors(S, T);
      for (const s of [-1, 1]) { const v = (o * 2 + (s + 1) / 2); P.clone().addScaledVector(S, s * wide).toArray(pos, v * 3); U.clone().addScaledVector(S, s * 0.35).normalize().toArray(nor, v * 3); T.toArray(tan, v * 4); tan[v * 4 + 3] = 1; uv[v * 2] = i * 4 + 1 + s; uv[v * 2 + 1] = f * how[i * 3 + 2] / 2; tag[v * 3] = lit[o] / 255; tag[v * 3 + 1] = how[i * 3] / 255; tag[v * 3 + 2] = f; si[v * 4] = H; sw[v * 4] = 255; }
      if (g < k - 1) { const v = o * 2; ix.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], q); q += 6; }
    }
    const g = new THREE.BufferGeometry(); for (const [name, a, w, norm] of [['position', pos, 3, false], ['normal', nor, 3, false], ['tangent', tan, 4, false], ['uv', uv, 2, false], ['tag', tag, 3, false], ['skinIndex', si, 4, false], ['skinWeight', sw, 4, true]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, w, norm)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const o = new THREE.SkinnedMesh(g, m); o.name = 'strands'; o.bindMode = THREE.DetachedBindMode; o.bind(rig, new M4()); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 4; this.group.add(o);
  }

  /** Whether the view is meant for the keys and he sits in the way of it. */
  private blocks(eye: THREE.Vector3, look: THREE.Vector3) {
    if (!this.man) return false; const inv = this.group.matrixWorld.clone().invert(), a = eye.clone().applyMatrix4(inv), b = look.clone().applyMatrix4(inv), L = this.line, at = (n: string) => this.P[this.id.get(n)!]; L[0].copy(at('root')); L[1].copy(at('spine02')); L[2].copy(at('neck01')); L[3].copy(at('head')).add(new V(0, 10, -70));
    let near = 1e9, end = 1e9; for (let k = 0; k < 3; k++) for (let i = 0; i <= 6; i++) { const p = L[k].clone().lerp(L[k + 1], i / 6), d = b.clone().sub(a), t = sat(p.clone().sub(a).dot(d) / d.lengthSq()); near = Math.min(near, a.clone().addScaledVector(d, t).distanceTo(p)); end = Math.min(end, b.distanceTo(p)); }
    return end > 260 && near < (this.away ? 250 : 190);
  }
  private away = false;
  /** Before the hands are drawn: true if he has changed. */
  update(dt: number, t: number, pedal: number, day: number, eye: THREE.Vector3, look: THREE.Vector3) {
    const h = this.hands, near = h.shown > 0.02 && this.want; if (near && !this.loading) void this.ready().then(() => { this.last = ''; }); if (h.track !== this.of) { this.of = h.track; this.feel = h.track ? feel(h.track) : null; this.last = ''; }
    this.away = this.blocks(eye, look); const goal = near && this.man && !this.away ? Math.min(1, h.shown) : 0, was = this.here; this.here += (goal - this.here) * Math.min(1, dt * 7); if (Math.abs(goal - this.here) < 0.006) this.here = goal;
    this.u.uHere.value = this.here; this.u.uDay.value = day; this.group.visible = this.here > 0; for (const o of this.solid) o.castShadow = this.here > 0.5; const key = `${t} ${pedal.toFixed(3)} ${this.here}`, moved = key !== this.last; this.last = key; if (moved) h.stir(); this.pedal = pedal; return moved || was !== this.here;
  }
  private pedal = 0;
  /** Bend the body to where the hands are, then bring the forearms to the elbows. Called by the hands with both skeletons set for the moment. */
  seat(t: number, sk: Skeleton[], tr: Track) {
    if (!this.man || this.here <= 0) return; const { P, R, at, id, man } = this, B = man.bones, q = new Q(), e = new THREE.Euler(), v = new V(), i = (n: string) => id.get(n)!;
    // Where the hands are about to be and have been: he leans with them, slowly.
    const o = Pianist.tmp; let x = 0, z = 0, apart = 0, w = 0; for (let k = -5; k <= 5; k++) { const g = Math.exp(-k * k / 9), s = t + k * 0.22; pose(tr, 0, s, o); const a = o[0], c = o[2]; pose(tr, 1, s, o); x += g * (a - o[0]) / 2; z += g * (c + o[2]) / 2; apart += g * (-o[0] - a); w += g; } x /= w; z /= w; apart /= w;
    const [nod, loud] = this.feel?.(t) ?? [0, 0], breath = Math.sin(t * 1.52), sway = Math.sin(t * 0.61 + 1) * 0.6 + Math.sin(t * 0.37) * 0.8 + Math.sin(t * 1.07 + 2) * 0.35, side = Math.max(-1, Math.min(1, (x + 20) / 210)), D = Math.PI / 180;
    const bow = -1.1 * loud + 0.35 * breath + 0.35 * Math.sin(t * 0.29) - 0.012 * (625 - z), turn: Record<string, V3> = { root: [0, 0, 0], spine05: [bow, side * -1.5, -side * 2.6 + sway * 0.5], spine04: [bow, side * -1.5, -side * 2.2 + sway * 0.4], spine03: [bow * 0.8, side * -1.2, -side * 1.6 + sway * 0.3], spine02: [bow * 0.6 + 0.4 * breath, side * -1, -side * 1.0], spine01: [bow * 0.4, 0, 0], neck01: [-2.2 * nod - 1 * loud, side * -3, sway * 0.9 + 3.2], neck02: [-1.6 * nod, side * -3, sway * 0.8 + 2.4], head: [-1.5 * nod + 0.8, side * -3.5 + sway * 1.1, sway * 0.7 + 1.6] };
    const bone = (n: number, r: THREE.Quaternion | null) => { const p = B[n].parent; if (p < 0) { P[n].copy(at[n]); R[n].identity(); return; } P[n].copy(v.copy(at[n]).sub(at[p]).applyQuaternion(R[p])).add(P[p]); R[n].copy(R[p]); if (r) R[n].premultiply(r); };
    for (const [n, a] of Object.entries(turn)) bone(i(n), q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')));
    // Each limb: shoulder or hip from the trunk, the end where it has to be, the joint between them by length.
    const limb = (up: number, lo: number, end: THREE.Vector3, rest: THREE.Vector3, pole: THREE.Vector3) => { const l1 = at[up].distanceTo(at[lo]), l2 = at[lo].distanceTo(rest); joint(P[up], end, l1, l2, pole, P[lo]); const a = new V().copy(at[lo]).sub(at[up]).applyQuaternion(R[up]).normalize(), b = new V().copy(P[lo]).sub(P[up]).normalize(); R[up].premultiply(new Q().setFromUnitVectors(a, b)); };
    for (const [s, S] of [[0, 'L'], [1, 'R']] as const) {
      const m = s ? -1 : 1, k = sk[s], n = k.M.length - 1, flip = new M4().makeScale(m, 1, 1), W = k.P[0].clone().applyMatrix4(flip).applyMatrix4(this.toBody), rest = new V(...man.wrist[S]), c = i('clavicle.' + S), up = i('upperarm01.' + S), lo = i('lowerarm01.' + S), out = W.x * -m;
      bone(c, q.setFromEuler(e.set(0, m * 0.05 * soft(330, 150, out) - m * 0.1 * soft(260, 420, out), m * (0.02 * breath + 0.03 * loud), 'YXZ'))); bone(up, null); const pole = new V(...man.pole[S]).add(new V(-m * 0.5 * soft(120, -40, out), -0.35 * soft(200, 380, out), 0)); limb(up, lo, W, rest, pole);
      // The forearm in the hand's own frame, from the wrist towards this elbow.
      const E = P[lo].clone().applyMatrix4(this.toHand).applyMatrix4(flip), r = k.R[n], a = ARM.clone().applyQuaternion(r), d = E.sub(k.P[n]).normalize(), to = new Q().setFromUnitVectors(a, d).multiply(r); r.slerp(to, ease(this.here)); k.M[n].compose(k.P[n], r, new V(1, 1, 1));
      this.bones[lo].matrixWorld.copy(this.toBody).multiply(flip).multiply(k.M[n]).multiply(flip).multiply(this.bind[S]!.back); this.arms.add(lo);
      const hip = i('upperleg01.' + S), kn = i('lowerleg01.' + S), an = i('foot.' + S), foot = at[an].clone(), { heel, ball } = this.sole[S]!, high = s ? this.toe[2] + (this.toe[3] - this.toe[2]) * this.pedal : 0, tilt = Math.asin(Math.min(0.7, high / Math.hypot(ball.y - heel.y, ball.z - heel.z))) - Math.atan2(ball.y - heel.y, heel.z - ball.z), turned = new Q().setFromAxisAngle(new V(1, 0, 0), tilt); foot.y = this.floor - v.copy(heel).applyQuaternion(turned).y; if (s) { foot.x = this.toe[0] - ball.x; foot.z = this.toe[1] - v.copy(ball).applyQuaternion(turned).z; } else foot.x = Math.min(foot.x, this.toe[0] - 128 - ball.x); // the heel on the floor, the ball of the right foot on the pedal
      bone(hip, null); limb(hip, kn, foot, at[an], new V(...man.knee[S])); P[an].copy(foot); R[an].copy(turned);
      R[kn].setFromUnitVectors(at[an].clone().sub(at[kn]).normalize(), foot.clone().sub(P[kn]).normalize());
    }
    const T = new M4(); this.bones.forEach((b, n) => { if (!this.arms.has(n)) b.matrixWorld.compose(P[n], R[n], ONE).multiply(T.makeTranslation(-at[n].x, -at[n].y, -at[n].z)); });
    const H = i('head'); this.smoke!.update(t, new V(...man.tip).applyMatrix4(this.bones[H].matrixWorld), this.bones[H].matrixWorld, this.here, this.u.uDay.value); const drag = Math.pow(Math.max(0, Math.sin(t * 0.33 + 0.6)), 24); this.u.uGlow.value = 0.42 + 0.1 * Math.sin(t * 3.1) * Math.sin(t * 1.7) + 1.1 * drag;
  }
  private arms = new Set<number>(); private static tmp = new Float32Array(64);
}
const ONE = new V(1, 1, 1);
