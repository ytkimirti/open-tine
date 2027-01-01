// How he smokes with both hands on the keys. Where the music leaves him room he draws on the cigarette, keeps it in for a moment, lifts his head a little and blows the smoke out past it, over the keys. In between he only breathes.
// When he does so follows from the notes, so the same moment of a song always looks the same.
import * as THREE from 'three'; import { LATTICE, VALUE } from './noise.ts'; import type { Track } from './hands.ts';
/** One draw: when it begins, and how many seconds he pulls, keeps it in and blows out. `deep`: about 1. */
export type Draw = { at: number; pull: number; hold: number; out: number; deep: number };
/** One cloud: when it begins to leave his lips, for how long, how thick and how fast. */
export type Cloud = { at: number; long: number; much: number; fast: number };
const sat = (x: number) => Math.min(1, Math.max(0, x)), soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Seconds a cloud can still be seen after the last of it has left him. */
export const LAST = 6.5;
/** All draws of a song. The first comes early; from one to the next it takes him a quarter of a minute to more than half, and he waits for a calm place. */
export function draws(t: Track): Draw[] {
  const end = t.frames / t.fps, on = t.touches.map(k => k.b).sort((a, b) => a - b), out: Draw[] = []; let seed = 1 + (on.length * 104729 + Math.round(end * 97)) % 2147483646; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; rnd();
  const busy = (a: number, b: number) => { let n = 0; for (const x of on) if (x >= a && x < b) n++; return n / (b - a); }, usual = on.length / Math.max(1, end); let from = 1.6, to = 4.5;
  while (true) {
    const deep = mix(0.8, 1.2, rnd()), d = { pull: mix(1.5, 2.2, rnd()), hold: mix(0.7, 1.5, rnd()), out: mix(2.3, 3.4, rnd()) * mix(0.9, 1.1, deep - 0.5), deep }, all = d.pull + d.hold + d.out; let best = from, least = 1e9;
    for (let a = from; a <= to; a += 0.25) { const v = busy(a, a + all) / (usual + 0.5) + rnd() * 0.25; if (v < least) { least = v; best = a; } } if (best + all + 1.5 > end) return out; out.push({ at: best, ...d }); from = best + all + mix(9, 15, rnd()); to = from + 14;
  }
}
/** What leaves his lips after a draw: the smoke itself, and the little that is left of it with the breath after. */
export const clouds = (d: Draw): Cloud[] => { const a = d.at + d.pull + d.hold; return [{ at: a, long: d.out, much: d.deep, fast: 1 }, { at: a + d.out + 1.5, long: 1.5, much: 0.26 * d.deep, fast: 0.62 }]; };
/** What it does to him at a moment. `chest`: how full it is, -1 to 1 in between draws. The others go from 0 to 1: `pull` at the cigarette, `glow` of its ember, `lift` of the head, `part` of the lips. */
export function breath(all: Draw[], t: number) {
  const o = { chest: Math.sin(t * 1.52), pull: 0, glow: 0, lift: 0, part: 0 };
  for (const d of all) {
    const s = t - d.at, a = d.pull, b = a + d.hold, c = b + d.out; if (s < -1.5 || s > c + 5) continue; const k = sat((s - b) / d.out), full = 2.7 * d.deep;
    // Out first, then in for as long as he pulls and a little on, then out: most of it early.
    const deep = s < b ? mix(-0.8, full, soft(-0.1, a + d.hold * 0.4, s)) : mix(full, -1.1, 1 - Math.pow(1 - soft(0, 1, k * 0.85 + 0.15 * k * k), 1.5)); o.chest = mix(o.chest, deep, soft(-1.4, -0.2, s) * (1 - soft(c + 0.1, c + 1.9, s)));
    o.pull = Math.max(o.pull, soft(0, 0.4, s) * (1 - soft(a - 0.25, a + 0.1, s))); o.glow = Math.max(o.glow, d.deep * soft(0.05, a * 0.75, s) * (s < a ? 1 : Math.exp((a - s) / 0.9))); o.lift = Math.max(o.lift, soft(a * 0.8, b + 0.3, s) * (1 - soft(c - 0.6, c + 1.8, s)));
    for (const [i, p] of clouds(d).entries()) o.part = Math.max(o.part, (i ? 0.35 : 1) * soft(p.at - 0.18, p.at + 0.12, t) * (1 - soft(p.at + p.long * 0.75, p.at + p.long + 0.2, t)));
  }
  return o;
}
/** How many sheets a cloud is cut into, from far to near. */
const SHEETS = 18;
/** How many places along a cloud its age is worked out for. */
const PLACES = 48, SLOW = 0.42, E = 0.018;
/** How long ago the smoke left him that is now `x` of the way along, from his lips to the front of the cloud: the root of its age. The end of a breath is slower than its start, so there is no formula for it, and guessing again from the last guess swings ever wider in an old cloud and cuts it into slices. Halved instead, once for every picture; between the places the shader draws straight lines. Returns how far the front is, millimetres. */
export function ages(now: number, long: number, fast: number, out: Float32Array | number[]) {
  const w = Math.sqrt(E), way = (r: number) => fast * (1 - SLOW * soft(0.45, 1, (now - r * r + E) / long)) * (r - w), first = Math.sqrt(Math.max(0, now - long) + E), last = Math.sqrt(now + E), end = way(last);
  for (let i = 0; i <= PLACES; i++) { let lo = first, hi = last; const x = end * i / PLACES; for (let k = 0; k < 22; k++) { const r = (lo + hi) / 2; if (way(r) > x) hi = r; else lo = r; } out[i] = (lo + hi) / 2; } return end;
}
// A breath is a jet: it slows down as it takes air along, so the way it has come goes with the root of the time, and it is as wide as a fixed share of that way. So a place in it says when that smoke left his lips, and what it looks like hangs on that: whirls travel with it, and grow as it slows.
const CLOUD = `precision highp float; precision highp sampler3D; ${VALUE}
  uniform vec3 uFrom0, uFrom1, uWay0, uWay1, uDrift; uniform float uAge, uLong, uThick, uFast, uSeed; const float E=${E}; uniform float uReach, uEnd, uWhen[${PLACES + 1}];
  float four(float x){ return x*x*(3.-2.*x); }
  /** How thick the smoke is at p, seen along e. deep: which way out of the middle it is, in widths, and how much there is of it. */
  float cloud(vec3 p, vec3 e, float step_, out vec4 deep){ deep=vec4(0.); float x=max(0.,dot(p-uFrom1,uWay1)); { vec3 o=p-uFrom1-uWay1*x; float far=(4.2+.2*x)*2.+uReach; if(dot(o,o)>far*far) return 0.; } float K=uFast, share=1., age=0., had=max(.02,min(uAge,uLong)); vec3 q=vec3(0.), A=uWay1;
    for(int i=0;i<3;i++){ float at=clamp(x/uEnd,0.,1.)*${PLACES}.; int n=min(int(at),${PLACES - 1}); float r=mix(uWhen[n],uWhen[n+1],at-float(n)); age=r*r-E; share=(uAge-age)/uLong; float g=clamp((uAge-age)/had,0.,1.); A=normalize(mix(uWay0,uWay1,g)); q=p-mix(uFrom0,uFrom1,g)-uDrift*age*age/(1.+age)-vec3(0.,12.*age*age/(1.+.3*age),0.); x=max(0.,dot(q,A)); }
    K*=1.-${SLOW}*smoothstep(.45,1.,share); if(share<=0.||share>=1.) return 0.; float along=dot(q,A); vec3 side=q-A*along; float R=4.2+.2*x+9.*age, r2=dot(side,side); if(r2>R*R*3.4||along<-6.) return 0.; /* nothing may be left where it is no longer looked for: that would be an edge */ float rest=smoothstep(3.4,2.,r2/(R*R))*smoothstep(0.,.08,share)*smoothstep(1.,.86,share);
    #ifdef PLAIN
    float g_=exp(-r2/(R*R)); deep.w=g_; return uThick*.6*g_/R*smoothstep(0.,.24,share)*(1.-smoothstep(.55,1.,share))*exp(-age/2.4);
    #else
    float wild=smoothstep(4.,80.,x)*(1.-.45*smoothstep(2.,5.5,age)), h=log2(max(.004,R/(.5*K/sqrt(age+E)+12.*age))), h0=floor(h), k=four(h-h0), b=(uAge-age)+uSeed; vec3 l=side/R; float a0=b*exp2(-h0), a1=a0*.5;
    vec4 n=mix(solidFour(l*.95+A*a0*.6+uSeed),solidFour(l*.95+A*a1*.6+uSeed),k)-.5; side+=n.xyz*R*1.5*wild; vec3 m=l*2.2+n.zxy*2.3; float nudge=n.w*1.1; vec4 f=mix(solidFour(m+A*(a0+nudge)*1.25),solidFour(m+A*(a1+nudge)*1.25),k)-.5; side+=f.xyz*R*.6*wild;
    // Where the sheets lie further apart than it is wide, each stands for all the smoke between it and the next.
    float z=dot(side,e), across=max(0.,dot(side,side)-z*z), R2=R*R, wide=R2+.3*step_*step_, g=exp(-across/R2-z*z/wide)*sqrt(R2/wide); 
    // Its front is round and ragged: what goes along the outside is slower.
    share=(uAge-age*(1.+.4*min(3.,r2/R2))-n.y*.5*wild*min(1.,age))/uLong; if(share<=0.) return 0.;
    // Full of holes and folds, more so the further it has come.
    float fold=.5+.75*n.w+.75*f.w+.3*f.x, torn=g*mix(1.,1.7*smoothstep(.12,.95,fold+.45*g-.12),wild); deep=vec4(side/R,torn); return rest*uThick*torn/R*smoothstep(0.,.24,share)*(1.-smoothstep(.55,1.,share))*exp(-age/2.4)*(1.-smoothstep(${(LAST - 2.5).toFixed(1)},${LAST.toFixed(1)},age))*smoothstep(-2.,12.,along)*(1.-smoothstep(290.,410.,x));
    #endif
  }`;
const VERT = `uniform vec3 uMid; uniform float uWide; varying vec3 vP, vV, vE; varying float vStep;
  #ifdef LIT
  uniform vec3 uFrom[2]; flat out vec3 vLamp[2];
  #endif
  void main(){ float big=length(modelViewMatrix[0].xyz), z=(float(gl_InstanceID)+.5)/${SHEETS}.*2.-1.; vec4 e=modelViewMatrix*vec4(uMid,1.); e.xyz+=vec3(position.xy*sqrt(max(0.,1.-z*z)+.06),z)*uWide*big; mat4 back=inverse(modelViewMatrix); vP=(back*e).xyz; vE=vP-back[3].xyz;
    #ifdef LIT
    for(int i=0;i<2;i++) vLamp[i]=normalize(mat3(back)*uFrom[i]);
    #endif
    vV=e.xyz; vStep=2.*uWide/${SHEETS}.; gl_Position=projectionMatrix*e; }`;
const SEEN = 'float seen(out vec4 deep){ vec3 v=normalize(vV); float s=vStep/max(.3,-v.z); return 1.-exp(-cloud(vP,normalize(vE),s,deep)*s); }';
/** What a cloud needs to know of the light: the same as the thread of smoke. */
export type Light = { uHere: { value: number }; uDay: { value: number }; uFrom: { value: THREE.Vector3[] }; uLamp: { value: THREE.Color[] } };
/** One cloud of breath in the air. */
class Puff {
  private u; readonly mesh: THREE.Mesh; readonly sharp: THREE.ShaderMaterial; private of: Cloud | null = null; private last = NaN;
  constructor(light: Light) {
    const v = () => ({ value: new THREE.Vector3() }), n = (value = 0) => ({ value }); this.u = { ...LATTICE, uHere: light.uHere, uDay: light.uDay, uFrom: light.uFrom, uLamp: light.uLamp, uFrom0: v(), uFrom1: v(), uWay0: v(), uWay1: v(), uDrift: v(), uMid: v(), uWide: n(1), uAge: n(), uLong: n(1), uThick: n(), uFast: n(300), uSeed: n(), uReach: n(), uEnd: n(1), uWhen: { value: new Float32Array(PLACES + 1) } };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = SHEETS;
    // It has lain in his lungs: greyer and duller than the blue thread from the ember. The side towards a lamp shades the other.
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { LIT: 1 }, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader: VERT, fragmentShader: `${CLOUD} uniform float uHere, uDay; uniform vec3 uFrom[2], uLamp[2]; varying vec3 vP, vV, vE; varying float vStep; flat in vec3 vLamp[2]; ${SEEN}
        void main(){ vec4 deep; float a=seen(deep); if(a<.0008) discard; vec3 e=normalize(vV), c=vec3(.1,.108,.12); for(int i=0;i<2;i++){ float m=dot(e,uFrom[i]); c+=uLamp[i]*(.075+.19/pow(1.36-1.2*m,1.5)*.3)*clamp(.95+.5*dot(deep.xyz,vLamp[i])-.42*deep.w,.3,1.35); } gl_FragColor=vec4(mix(c*vec3(.95,.97,1.),vec3(.285,.285,.29),uDay),min(1.,a*(1.+1.2*uDay))*uHere);
          #include <colorspace_fragment>
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.visible = false; this.mesh.userData.haze = this;
    this.sharp = new THREE.ShaderMaterial({ defines: { PLAIN: 1 }, uniforms: { ...this.u, tShape: { value: null as THREE.Texture | null }, uClip: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uFocus: { value: 6 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, toneMapped: false, vertexShader: VERT, fragmentShader: `${CLOUD} uniform float uHere, uFocus; uniform sampler2D tShape; uniform vec2 uClip, uPx; varying vec3 vP, vV, vE; varying float vStep; ${SEEN}
        void main(){ float z=-vV.z, d=texture2D(tShape,gl_FragCoord.xy*uPx).x; if(uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x))<z) discard; vec4 deep; gl_FragColor=vec4(0.,0.,0.,uHere*min(1.,seen(deep)*2.5)*(1.-min(1.,abs(1.-uFocus/z)*1.25))); }` });
  }
  /** There is nothing to work out before it is drawn. */ step() {}
  /** `lips` and `way`: where his mouth is and which way he blows, in his millimetres. */
  update(c: Cloud | null, t: number, lips: THREE.Vector3, way: THREE.Vector3) {
    const age = c ? t - c.at : -1; if (!c || age <= 0 || age >= c.long + LAST) { this.mesh.visible = false; this.of = null; return; } const u = this.u, new_ = c !== this.of || Math.abs(t - this.last) > 0.5; this.of = c; this.last = t; this.mesh.visible = true;
    // What has left him stays where it was blown to while he moves on.
    if (new_) { u.uFrom0.value.copy(lips); u.uWay0.value.copy(way); } if (new_ || age <= c.long) { u.uFrom1.value.copy(lips); u.uWay1.value.copy(way); } u.uAge.value = age; u.uLong.value = c.long; u.uFast.value = 205 * c.fast; u.uEnd.value = Math.max(1e-3, ages(age, c.long, 205 * c.fast, u.uWhen.value)); u.uThick.value = 0.62 * c.much; u.uSeed.value = c.at % 13; u.uDrift.value.set(9 * Math.sin(c.at * 1.7), 0, 8 * Math.sin(c.at * 2.3 + 1));
    const far = u.uFast.value * Math.sqrt(age + 0.018), wide = 4.2 + 0.2 * far + 9 * age, up = 12 * age * age / (1 + 0.3 * age), a = u.uFrom1.value; u.uMid.value.copy(u.uWay0.value).add(u.uWay1.value).normalize().multiplyScalar(far / 2).add(a); u.uMid.value.y += up * 0.5; u.uReach.value = up + 12 * age + 24 + u.uFrom0.value.distanceTo(a) + far * u.uWay0.value.distanceTo(u.uWay1.value); u.uWide.value = Math.hypot(far / 2, up / 2) + wide * 1.7 + 8;
  }
}
/** What he breathes out, for as long as it can be seen. */
export class Breath {
  readonly group = new THREE.Group(); private puffs: Puff[]; private list: Cloud[][] = [[], []];
  /** Lets go of what they take on the graphics card. */ dispose() { for (const p of this.puffs) { p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); p.sharp.dispose(); } }
  constructor(light: Light) { this.puffs = [0, 1].map(() => new Puff(light)); this.group.add(...this.puffs.map(p => p.mesh)); }
  play(all: Draw[]) { this.list = [0, 1].map(i => all.map(d => clouds(d)[i])); }
  update(t: number, lips: THREE.Vector3, way: THREE.Vector3) { this.puffs.forEach((p, i) => p.update(this.list[i].find(c => t > c.at && t < c.at + c.long + LAST) ?? null, t, lips, way)); }
}
