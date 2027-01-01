// Two hands that play the piece. Their whole movement was worked out beforehand (tools/hands), one set of joint angles every 1/60 s,
// together with when each key goes down and up under which finger. Here they are only posed and drawn.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'; import { LOW } from '../audio/engine.ts'; import { down, risen } from '../audio/touch.ts'; import { cloths, fading, measured, PLAIN, type Hand, type Wear, type Worn } from './wrists.ts'; import { dyed, fingers, point } from './playing.ts';
import { hair, mapSkin, cutSkin, skin, type SkinLight } from './skin.ts'; import { SHEEN } from './mirror.ts'; import { PANEL } from './panel.ts'; import { fileAt } from '../files.ts'; import { opened } from '../pack.ts'; import { afarBent } from './coarse.ts'; import { tidy } from './slim.ts'; import { bender, ride } from './reach.ts';
type Bone = { name: string; parent: number; at: number[]; axes: number[][] };
export type Body = { verts: number; index: number; bones: Bone[]; arm: number[]; dof: string[]; balls: number[][] };
/** key 0 to 87, hand 0 left 1 right, finger 1 to 5; seconds: starts down, lands, starts up, the finger is up, and the key after it. */
export type Touch = { i: number; hand: number; finger: number; s: number; b: number; e: number; u: number; r: number };
export type Track = { fps: number; frames: number; dims: number; q: [Float32Array, Float32Array]; touches: Touch[]; /** solved for black keys where they really are */ true: boolean; /** what still has to be done to a frame before it is shown, see reach.ts */ fix?: (hand: 0 | 1, frame: number) => void; /** When the song has the pedal down: from, to, from, to. Told by the page, which has its notes. */ pedal?: readonly number[] };

const ease = (x: number) => x * x * (3 - 2 * x), sat = (x: number) => Math.min(1, Math.max(0, x));
/** How far down a finger has its key at a moment of one touch. It was placed on a key moving exactly like this; the key itself takes longer to come up. */
export const depth = (n: Omit<Touch, 'r'>, t: number) => sat((t - n.s) / (n.b - n.s)) ** 1.7 * (1 - ease(sat((t - n.e) / (n.u - n.e))));

type Head = { fps: number; frames: number; dims: number; pos: number; ang: number; true?: number; touches: number[][]; /** How many touches there are, in a file that was laid out anew. */ laid?: number };
/** Unpack a track: a line of JSON, then every joint's path as differences of differences, deflated. The site has them laid out anew by tools/pack.ts: differences once more, and the touches in columns. */
export async function unpack(buf: ArrayBuffer): Promise<Track> {
  const b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as Head, { frames: F, dims: D } = h, all = F * D, step = (d: number) => d < 3 ? h.pos : h.ang; let q: [Float32Array, Float32Array];
  if (h.laid !== undefined) {
    const N = h.laid, at = 4 + n, W = 7, body = at + N * W * 4; h.touches = Array.from({ length: N }, () => new Array<number>(W)); for (let k = 0, i = 0; k < W; k++) for (let t = 0, was = 0; t < N; t++, i++) { const z = b[at + i] | b[at + N * W + i] << 8 | b[at + 2 * N * W + i] << 16 | b[at + 3 * N * W + i] << 24, x = z >>> 1 ^ -(z & 1), T = h.touches[t]; T[k] = k < 3 ? x : k === 3 ? was += x : x + T[3]; }
    q = [0, 1].map(k => { const o = new Float32Array(all); for (let d = 0; d < D; d++) { let v = 0, s = 0, c = 0; const u = step(d); for (let f = 0, p = body + k * all + d * F; f < F; f++, p++) { const z = b[p] | b[p + 2 * all] << 8; c = c + (z >>> 1 ^ -(z & 1)) << 16 >> 16; s += c; v += s; o[f * D + d] = v * u; } } return o; }) as [Float32Array, Float32Array];
  } else {
    const raw = new Uint8Array(await new Response(new Blob([b.subarray(4 + n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    q = [0, 1].map(k => { const o = new Float32Array(all), at = k * all * 2; for (let d = 0; d < D; d++) { let v = 0, s = 0; const u = step(d); for (let f = 0; f < F; f++) { const p = d * F + f; s += (raw[at + p] | raw[at + all + p] << 8) << 16 >> 16; v += s; o[f * D + d] = v * u; } } return o; }) as [Float32Array, Float32Array];
  }
  return { fps: h.fps, frames: F, dims: D, q, true: !!h.true, touches: risen(h.touches.map(([i, hand, finger, s, b, e, u]) => ({ i, hand, finger, s: s / 1e4, b: b / 1e4, e: e / 1e4, u: u / 1e4 })), n => n.u) };
}

/** Every joint of one hand at a moment, on a smooth curve through the stored frames. */
export function pose(tr: Track, hand: 0 | 1, t: number, out: Float32Array) {
  const { frames: F, dims: D } = tr, q = tr.q[hand], x = Math.min(F - 1.001, Math.max(0, t * tr.fps)), f = Math.floor(x), k = x - f, a = Math.max(0, f - 1) * D, b = f * D, c = Math.min(F - 1, f + 1) * D, d = Math.min(F - 1, f + 2) * D; if (tr.fix) for (let j = a; j <= d; j += D) tr.fix(hand, j / D);
  const w0 = ((-k + 2) * k - 1) * k / 2, w1 = ((3 * k - 5) * k * k + 2) / 2, w2 = ((-3 * k + 4) * k + 1) * k / 2, w3 = (k - 1) * k * k / 2;
  for (let i = 0; i < D; i++) out[i] = q[a + i] * w0 + q[b + i] * w1 + q[c + i] * w2 + q[d + i] * w3; return out;
}

const V = THREE.Vector3, Q = THREE.Quaternion, AX = new V(1, 0, 0), AY = new V(0, 1, 0), AZ = new V(0, 0, 1);
/** The skeleton. Rotations are changes from the pose the skin was scanned in, so they are also what moves the skin. */
export class Skeleton {
  readonly R: THREE.Quaternion[]; readonly P: THREE.Vector3[]; readonly M: THREE.Matrix4[]; private at: THREE.Vector3[]; private axes: [THREE.Vector3, number, number][][]; private q = new Q(); private v = new V(); private one = new V(1, 1, 1);
  constructor(readonly body: Body) { const n = body.bones.length + 1; this.R = Array.from({ length: n }, () => new Q()); this.P = this.R.map(() => new V()); this.M = this.R.map(() => new THREE.Matrix4()); this.at = body.bones.map(b => new V(...b.at as [number, number, number])); this.axes = body.bones.map(b => b.axes.map(([x, y, z, d, g]) => [new V(x, y, z).normalize(), d + 6, g])); }
  set(a: ArrayLike<number>) {
    const { R, P, M, at, q, v } = this, B = this.body.bones; P[0].set(a[0], a[1], a[2]); R[0].setFromAxisAngle(AY, a[3]).multiply(q.setFromAxisAngle(AX, a[4])).multiply(q.setFromAxisAngle(AZ, a[5]));
    for (let i = 1; i < B.length; i++) { const p = B[i].parent; P[i].copy(v.copy(at[i]).sub(at[p]).applyQuaternion(R[p])).add(P[p]); R[i].copy(R[p]); for (const [ax, d, g] of this.axes[i]) R[i].multiply(q.setFromAxisAngle(ax, a[d] * g)); }
    // The forearm comes from an elbow that hangs beside the body: it turns less than the hand and slopes gently.
    const n = B.length; P[n].copy(P[0]); R[n].setFromAxisAngle(AY, a[3] * 0.62).multiply(q.setFromAxisAngle(AX, -Math.atan2(a[1] - 66, 270) * 0.9)).multiply(q.setFromAxisAngle(AZ, a[5] * 0.6));
    for (let i = 0; i <= n; i++) { const o = i < n ? at[i] : ORIGIN; M[i].compose(v.copy(o).negate().applyQuaternion(R[i]).add(P[i]), R[i], this.one); }
  }
}
const ORIGIN = new V();

/** Balls that stand in for a hand where it keeps light off the keys and off itself: which bone each rides on, where, how big. Millimetres. */
export function balls(body: Body): [number, THREE.Vector3, number][] {
  const o: [number, THREE.Vector3, number][] = [], at = (name: string) => { const i = body.bones.findIndex(b => b.name === name); return [i, new V(...body.bones[i].at as [number, number, number])] as const; };
  body.balls.forEach(([bone, x, y, z, r], f) => { const n = FINGERS[f], [a, p] = at(n + '0'), [b, q] = at(n + '1'), [c, u] = at(n + '2'); o.push([a, p.clone().lerp(q, 0.5), f ? 9.5 : 12], [b, q.clone().lerp(u, 0.12), f ? 9 : 10.5], [c, u, f ? 7.8 : 10], [bone, new V(x, y, z), r]); if (f) o.push([0, new V(0, -4, -4).lerp(p, 0.55), 13]); });
  return o;
}
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'], PER = 24;
/** How much of the light from all around still reaches a point, with the hands' balls in the way. World space. */
const SHADE = `uniform vec4 uBalls[${PER * 2}]; uniform vec4 uReach[2];
  float handShade(vec3 p, vec3 n){ float a=1.; for(int h=0;h<2;h++){ vec3 e=uReach[h].xyz-p; if(dot(e,e)>uReach[h].w*uReach[h].w) continue;
    for(int i=0;i<${PER};i++){ vec4 b=uBalls[h*${PER}+i]; vec3 d=b.xyz-p; float l=length(d), q=l/b.w, c=dot(n,d)/l; if(q<1.02||q>7.) continue; float o=q*c>1.?c/(q*q):pow(clamp(.5*(q*c+1.),0.,1.),1.5)*max(0.,c+.35)/(1.35*q*q); a*=1.-.8*clamp(o,0.,1.); } } return a; }`;
/** The part of the keyboard's frame that `cast` covers, millimetres. */
const BED = { x: 640, z0: 396, z1: 566 }, LOWER = 48, UPPER = 61;
/** After the lights are summed up: less of all of it where a hand is close. What is left is tinted by the skin it came past. */
const APPLY = (from: string, warm: string) => `#include <aomap_fragment>
  { float a=${from}; vec3 t=pow(vec3(a),${warm}); reflectedLight.indirectDiffuse*=t; reflectedLight.indirectSpecular*=a; reflectedLight.directDiffuse*=mix(vec3(1.),t,.55); reflectedLight.directSpecular*=mix(1.,a,.7);
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect*=a;
  #endif
  }`;

/** Light that lands on skin goes a little way in and comes out redder, most where the surface turns away from it; the shine stays on top. */
export const SOAK = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 soak=vec3(.36,.12,.06); vec3 irradiance=clamp((dot(geometryNormal,directLight.direction)+soak)/(1.+soak),0.,1.); irradiance*=mix(irradiance,vec3(1.),.3)*directLight.color;').replace('reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += dotNL * directLight.color *');

/** How much shows through the hands while a song is being learned: the keys under them, and which of them are down. */
const VEIL = 0.3;
export class Hands {
  readonly group = new THREE.Group(); track: Track | null = null; shown = 0; want = true; private sk: Skeleton[] = []; private bones: THREE.Bone[][] = []; private arms: { o: THREE.Mesh; of: Worn; bone: number }[][] = [[], []]; private balls: ReturnType<typeof balls> = [];
  readonly skin = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, transparent: true, specularIntensity: 0.8, ior: 1.42, envMapIntensity: 0.85 });
  private skins: THREE.Mesh[] = []; private bends: ReturnType<typeof bender>[] = [];
  /** Once they are all there, hands are as solid as anything: what lies behind them need not be drawn. The shaders stay the same. */
  private solid(on: boolean) { if (this.skin.transparent === !on) return; for (const m of [this.skin, ...this.arms.flat().filter(a => !a.of.alone).map(a => a.of.m)]) { m.transparent = !on; m.blending = on ? THREE.NoBlending : THREE.NormalBlending; } }
  private q = new Float32Array(64); private last = -1; private loading: Promise<void> | null = null; private tracks = new Map<string, Promise<Track | null>>(); private seen = { value: 1 }; private uBalls = { value: Array.from({ length: PER * 2 }, () => new THREE.Vector4(0, -1e3, 0, 1)) }; private uReach = { value: [0, 1].map(() => new THREE.Vector4(0, -1e3, 0, 0)) }; private v = new V();
  /** Whoever the hands belong to. He is asked, with both hands set for the moment, where the forearms come from. */
  player: { here: number; seat(t: number, sk: Skeleton[], tr: Track): void; /** How a hand with nothing to play is held. */ free?(hand: 0 | 1, t: number, q: Float32Array, tr: Track): void } | null = null; private alone = { value: 1 };
  /** What the skin has to know of the lamp and of how close the camera is. */ readonly light: SkinLight = { uLampDeep: { value: 42 }, uLampWide: { value: 22 }, uLampTall: { value: 1 }, uMm: { value: 0.0058 }, uSkinNear: { value: 0 }, uTone: { value: new THREE.Color(1, 1, 1) }, uPalm: { value: new THREE.Color(1, 1, 1) }, uNail: { value: new THREE.Color(1, 1, 1) }, uFuzz: { value: new THREE.Color(1, 1, 1) } }; /** Height of the picture in pixels, for hair. */ private tall = { value: 1080 }; private fuzz: THREE.SkinnedMesh[] = [];
  /** Tells the hands how the picture is being taken. */
  watch(near: number, lamp: THREE.OrthographicCamera, tall: number) { this.light.uSkinNear.value = near; this.light.uLampDeep.value = lamp.far - lamp.near; this.light.uLampWide.value = lamp.right - lamp.left; this.light.uLampTall.value = (lamp.right - lamp.left) / (lamp.top - lamp.bottom); this.tall.value = tall; for (const f of this.fuzz) f.visible = near > 0.02; }
  private wears: Wear = PLAIN; private hand: Hand | null = null; private sides: THREE.Group[] = [];
  /** Dresses wrists and fingers, and gives the skin its colour, for whoever the hands belong to now. */
  wear(w: Wear = PLAIN) { if (this.wears === w) return; this.wears = w; if (this.hand) this.put(); }
  private put() {
    for (const s of this.arms) for (const { o } of s.splice(0)) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } const { tone: t, on } = this.wears, L = this.light, names = this.sk[0].body.bones.map(b => b.name), white = [1, 1, 1] as const; L.uTone.value.setRGB(...t?.back ?? white); L.uPalm.value.setRGB(...t?.palm ?? t?.back ?? white); L.uNail.value.setRGB(...t?.nail ?? t?.back ?? white); L.uFuzz.value.setRGB(...t?.hair ?? white); this.skin.specularIntensity = 0.8 * (t?.shine ?? 1);
    for (const of of (on ?? (h => h.cloths()))(this.hand!)) for (const s of [0, 1] as const) { if (of.hand !== undefined && of.hand !== s) continue; const o = new THREE.Mesh(of.g, of.m), bone = of.bone ? names.indexOf(of.bone) : names.length; if (bone < 0) throw new Error(`no bone called ${of.bone}`); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = 9; /* after the light on the keys, which would otherwise shine over the part that fades */ o.userData.front = 0; o.layers.enable(SHEEN); o.layers.enable(PANEL); const on = !this.skin.transparent; if (!of.alone) { of.m.transparent = !on; of.m.blending = on ? THREE.NoBlending : THREE.NormalBlending; } this.sides[s].add(o); this.arms[s].push({ o, of, bone }); }
    this.last = -1;
  }
  /** Where the middle of a hand is, in the room: the knuckle of its middle finger. */
  palm(s: 0 | 1, out: THREE.Vector3) { const k = this.sk[s]; if (!k) return out.set(0, -1e3, 0); out.copy(k.P[k.body.bones.findIndex(b => b.name === 'middle0')]); if (s) out.x = -out.x; return out.applyMatrix4(this.group.matrixWorld); }
  /** Where all ten fingertips are at any moment of the song, from his left thumb to his right little finger: across, up, towards him in the room's directions, millimetres from `spot(0, 0, 0)`, and how far down each has its key. */
  tips(t: number, out: Float32Array, o = 0) { const tr = this.track, B = this.sk[0]?.body; if (!tr || !B) { out.fill(0, o, o + 40); return; } const sk = this.other ??= new Skeleton(B), q = this.q2, v = this.v; for (const s of [0, 1] as const) { pose(tr, s, t, q); sk.set(q); B.balls.forEach(([b, x, y, z], f) => { v.set(x - B.bones[b].at[0], y - B.bones[b].at[1], z - B.bones[b].at[2]).applyQuaternion(sk.R[b]).add(sk.P[b]); if (s) v.x = -v.x; v.applyQuaternion(this.group.quaternion); const a = o + (s * 5 + f) * 4; out[a] = v.x; out[a + 1] = v.y; out[a + 2] = v.z; out[a + 3] = 0; }); }
    const l = tr.touches; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].s <= t) a = m + 1; else b = m; } for (let i = a; --i >= 0 && i > a - 60;) { const n = l[i], k = o + (n.hand * 5 + n.finger - 1) * 4 + 3; if (n.u > t) out[k] = Math.max(out[k], depth(n, t)); } }
  private other: Skeleton | null = null; private q2 = new Float32Array(64);
  constructor() { this.group.visible = false; }
  /** Which of the 88 keys are black. */ black: (i: number) => boolean = () => false; readonly play = fingers();
  /** Draw again even if the moment is the same. */
  stir() { this.last = -1; }

  /** Set the hands to a keyboard at rest: millimetres in the frame they learned on, where white keys are 23.56 wide, end at z = 554 and lie level at y = 50. The electric pianos' keys slope a little, and the hands with them. */
  place(caps: THREE.Mesh[], isBlack: (i: number) => boolean) {
    const box = (c: THREE.Mesh) => { c.geometry.computeBoundingBox(); return c.geometry.boundingBox!; }, white = caps.filter((_, i) => !isBlack(i)), a = white[0], b = white[white.length - 1], x = (c: THREE.Mesh) => box(c).getCenter(new V()).applyMatrix4(c.matrix).x;
    for (const c of caps) if (c.matrixAutoUpdate) c.updateMatrix(); const u = (x(b) - x(a)) / (white.length - 1) / 23.56, k = box(a);
    a.matrix.decompose(this.group.position, this.group.quaternion, this.group.scale); this.group.scale.setScalar(u); this.group.position.add(this.v.set(0, k.max.y - 50 * u, k.max.z - 554 * u).applyQuaternion(this.group.quaternion)); this.group.position.x = (x(a) + x(b)) / 2; this.group.updateMatrixWorld(true); this.light.uMm.value = u;
  }
  /** What the hands stand over gets less light under them. */
  under(m: THREE.MeshStandardMaterial) { const before = m.onBeforeCompile, id = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `under-${id}`; m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, { uCast: this.uCast, uBed: this.uBed }); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uCast; uniform mat4 uBed;
      float kept(vec3 p, vec3 n){ p=(uBed*vec4(p,1.)).xyz; vec4 c=texture2D(uCast,vec2(p.x/${(2 * BED.x).toFixed(1)}+.5,(p.z-${BED.z0.toFixed(1)})/${(BED.z1 - BED.z0).toFixed(1)})); vec3 w=n*n; return mix(c.r,c.g,clamp((p.y-${LOWER.toFixed(1)})/${(UPPER - LOWER).toFixed(1)},0.,1.))*w.y+c.b*w.z+c.a*w.x; }`).replace('#include <aomap_fragment>', APPLY('kept(cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz,inverseTransformDirection(nonPerturbedNormal,viewMatrix))', 'vec3(.92,1.,1.06)')); }; m.needsUpdate = true; }
  private bed = new THREE.WebGLRenderTarget(448, 60, { type: THREE.HalfFloatType, depthBuffer: false }); private uCast = { value: this.bed.texture }; private uBed = { value: new THREE.Matrix4() }; private quad: FullScreenQuad | null = null; private empty = false;
  /** Draws what `under` needs, seen from above the keyboard: how much light the hands leave the white keys, the black ones, fronts and sides. Worked out there and not by every point of every key. */
  cast(r: THREE.WebGLRenderer) {
    const gone = !this.group.visible || !this.uReach.value.some(v => v.w > 0); if (gone && this.empty) return; this.empty = gone; this.uBed.value.copy(this.group.matrixWorld).invert();
    this.quad ??= new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uBalls: this.uBalls, uReach: this.uReach, uOut: { value: this.group.matrixWorld } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 u; uniform mat4 uOut; ${SHADE}
      float at(float y, vec3 n){ return handShade((uOut*vec4(mix(-${BED.x.toFixed(1)},${BED.x.toFixed(1)},u.x),y,mix(${BED.z0.toFixed(1)},${BED.z1.toFixed(1)},u.y),1.)).xyz,normalize(mat3(uOut)*n)); } void main(){ vec3 up=vec3(0.,1.,0.); gl_FragColor=vec4(at(${LOWER.toFixed(1)},up),at(${UPPER.toFixed(1)},up),at(44.,vec3(0.,0.,1.)),.5*(at(52.,vec3(1.,0.,0.))+at(52.,vec3(-1.,0.,0.)))); }` })); const was = r.getRenderTarget(); r.setRenderTarget(this.bed); this.quad.render(r); r.setRenderTarget(was);
  }
  /** A place in the hands' own millimetres, in the room. */
  spot(x: number, y: number, z: number): [number, number, number] { const p = this.v.set(x, y, z).applyMatrix4(this.group.matrixWorld); return [p.x, p.y, p.z]; }
  /** Skin has points enough to work it out at each of them, and not in between. */
  private shade(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, warm: string) {
    s.uniforms.uBalls = this.uBalls; s.uniforms.uReach = this.uReach; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying float vHand; ${SHADE}`).replace('#include <project_vertex>', '#include <project_vertex>\nvHand=handShade((modelMatrix*vec4(transformed,1.)).xyz,normalize(mat3(modelMatrix)*objectNormal));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHand;').replace('#include <aomap_fragment>', APPLY('vHand', warm)); }

  /** Asked to make a thing ready to be drawn before it is shown. */ prepare: ((o: THREE.Object3D) => Promise<void>) | null = null;
  private ready() {
    return this.loading ??= (async () => {
      const get = (f: string) => fetch(fileAt(`hands/${f}`), { priority: 'low' }), [j, b] = await Promise.all([get('hand.json').then(r => r.json() as Promise<Body>), get('hand.pack').then(opened)]), n = j.verts; let o = 0;
      const take = <T extends { length: number }>(A: { new(b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, k: number) => { const a = new A(b, o, k); o += k * A.BYTES_PER_ELEMENT; return a; };
      const p = Float32Array.from(take(Int16Array, n * 3), x => x * 0.008), nr = take(Int8Array, n * 3).slice(); if (o % 2) o++; const uv = take(Uint16Array, n * 2), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4); if (o % 2) o++; const ix = take(Uint16Array, j.index), g = new THREE.BufferGeometry();
      const n3 = Float32Array.from(nr, x => x / 127), uvs = Float32Array.from(uv, x => x / 65535); g.setAttribute('aCut', new THREE.BufferAttribute(cutSkin(p, uvs), 1)); g.setAttribute('aSkin', new THREE.BufferAttribute(mapSkin(p, n3, si, sw, j.bones, j.balls), 4)); for (const [name, a, k] of [['position', p, 3], ['normal', n3, 3], ['uv', uvs, 2], ['skinWeight', Float32Array.from(sw, x => x / 255), 4], ['skinIndex', Uint16Array.from(si), 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k));
      const keep: number[] = []; for (let t = 0; t < ix.length; t += 3) if (Math.min(p[ix[t] * 3 + 2], p[ix[t + 1] * 3 + 2], p[ix[t + 2] * 3 + 2]) < 42) keep.push(ix[t], ix[t + 1], ix[t + 2]); g.setIndex(new THREE.BufferAttribute(tidy(keep, n), 1)); // the rest of the arm is inside the sleeve
      const L = new THREE.TextureLoader(), tex = async (f: string, c = false) => { const t = await L.loadAsync(fileAt(`hands/${f}.webp`)); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; t.wrapS = THREE.RepeatWrapping; return t; }; [this.skin.map, this.skin.normalMap, this.skin.roughnessMap] = await Promise.all([tex('skin', true), tex('bumps'), tex('shine')]); this.skin.normalScale.set(1.35, 1.35);
      skin(this.skin, this.seen, this.light, s => this.shade(s, 'vec3(.62,.86,.95)')); dyed(this.skin, this.play); this.among?.(this.skin); const [fuzz, fine] = hair(g, this.seen, this.light); this.tall = (fine as THREE.ShaderMaterial).uniforms.uTall; this.balls = balls(j); const far = afarBent(g, j.bones.map(b => new THREE.Vector3(...b.at)), [0.15, 0.3, 0.6, 1.2, 2.4]);
      for (const side of [0, 1]) {
        const bones = [...j.bones.map(b => b.name), 'arm'].map(name => { const b = new THREE.Bone(); b.name = name; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), rig = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), h = new THREE.Group(); if (side) h.scale.x = -1; this.group.add(h); this.sk.push(new Skeleton(j)); this.bones.push(bones);
        const m = new THREE.SkinnedMesh(g, this.skin); m.bindMode = THREE.DetachedBindMode; m.bind(rig, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 5; m.userData.front = 0; void far.then(f => f(m, bones[0])); h.add(m); this.skins.push(m); this.sides.push(h); const f = new THREE.SkinnedMesh(fuzz, fine); f.bindMode = THREE.DetachedBindMode; f.bind(rig, new THREE.Matrix4()); f.frustumCulled = false; f.renderOrder = 6; h.add(f); this.fuzz.push(f);
      }
      const main = Uint8Array.from({ length: n }, (_, i) => { let k = 0; for (let c = 1; c < 4; c++) if (sw[i * 4 + c] > sw[i * 4 + k]) k = c; return si[i * 4 + k]; }); this.hand = { finger: measured(p, main, j.bones.map(b => b.at), j.bones.map(b => b.name)), fades: fading(this.seen), cloths: cloths(this.seen, this.alone, this.light.uMm) }; this.put();
      this.group.updateMatrixWorld(true); this.group.traverse(o => { if (!this.fuzz.includes(o as THREE.SkinnedMesh)) { o.layers.enable(SHEEN); o.layers.enable(PANEL); } }); await this.prepare?.(this.group);
    })();
  }
  /** The hands for a piece, if they were worked out for it. If its notes have changed since, they would play the wrong keys, so they stay away. */
  /** Fetch how a song is played, also ahead of time. */
  ask(id: string, folder = 'takes') { let w = this.tracks.get(id); if (!w) this.tracks.set(id, w = fetch(fileAt(`${folder}/${id}.hands`), { priority: 'low' }).then(async r => r.ok && !(r.headers.get('content-type') ?? '').includes('html') ? unpack(await r.arrayBuffer()) : null).catch(() => null)); return w; }
  async load(id: string | null, notes?: number, folder = 'takes', pedal?: readonly number[]) { if (this.asked !== id) this.track = null; /* they do not play one song to the notes of another */ const a = this.asked = id; let tr: Track | null = null; if (id) { tr = await this.ask(id, folder); if (tr && notes && notes !== tr.touches.length) tr = null; if (tr) { await this.ready(); this.settle?.(tr, this.sk[0].body); tr.pedal = pedal ?? tr.pedal; } } if (a === this.asked) { this.track = tr; this.last = -1; } return !!tr; }
  /** Tells the skin of the keys round it. */ among: ((m: THREE.MeshPhysicalMaterial) => void) | null = null;
  private asked: string | null = null; /** Fit a track to the keys that are here. */ settle: ((tr: Track, body: Body) => void) | null = null;
  get on() { return this.want && !!this.track; }
  /** How far each key is down under the hands, 0 to 1, and which keys are being held. */
  keys(t: number, press: Float32Array, held: Uint8Array) { down(this.track!.touches, t, 21 - LOW, press, held); }
  /** Pose both hands. `room` is how much of the piano is there to be played, 0 to 1. True if anything moved. */
  private ball(s: 0 | 1) {
    const { M } = this.sk[s], u = this.group.scale.x, all = this.uBalls.value, near = this.uReach.value[s];
    this.balls.forEach(([bone, at, r], i) => { const p = this.v.copy(at).applyMatrix4(M[bone]); if (s) p.x = -p.x; p.applyMatrix4(this.group.matrixWorld); all[s * PER + i].set(p.x, p.y, p.z, r * u); });
    const p = this.v.set(0, -20, -75).applyMatrix4(M[0]); if (s) p.x = -p.x; p.applyMatrix4(this.group.matrixWorld); near.set(p.x, p.y, p.z, this.shown > 0.02 ? 190 * u : 0);
  }
  /** How high the hands reach over a place on the keyboard, with room for something `r` thick to stand there. It falls off steeply but evenly beside a finger, so that what stands on it can slide off. */
  over(x: number, z: number, r: number) {
    let top = -1e3; const all = this.uBalls.value, u = this.group.scale.x, B = this.balls; if (!this.group.visible) return top;
    for (const s of [0, 1]) { const n = this.uReach.value[s]; if (Math.abs(x - n.x) > n.w || !n.w) continue; for (let i = 1; i < B.length; i++) { if (B[i][0] === 0) continue; /* the palm is no finger */ const b = all[s * PER + i], prev = B[i - 1][0] === 0 ? null : all[s * PER + i - 1], steps = prev && Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z) < 70 * u ? 6 : 1;
      for (let k = 0; k < steps; k++) { const f = k / steps, q = prev ?? b, w = b.w + (q.w - b.w) * f + r + 4 * u, d = Math.hypot(b.x + (q.x - b.x) * f - x, b.z + (q.z - b.z) * f - z), y = b.y + (q.y - b.y) * f; top = Math.max(top, d < w ? y + Math.sqrt(w * w - d * d) : y - (d - w) * 4); } } } return top;
  }
  update(dt: number, t: number, room: number) {
    const goal = this.on && this.sk.length ? room : 0, was = this.shown; this.shown += (goal - this.shown) * Math.min(1, dt * 7); if (Math.abs(goal - this.shown) < 0.004) this.shown = goal; this.seen.value = this.shown * (1 - VEIL * this.play.uAid.value); this.solid(this.seen.value === 1); for (const s of this.skins) s.renderOrder = this.play.uAid.value > 0.5 ? 8.5 : 5; /* the board and the notes show through too */ this.group.visible = this.shown > 0; if (!this.group.visible || !this.track) { for (const r of this.uReach.value) r.w = 0; return was !== this.shown; }
    if (t === this.last && was === this.shown) return false; this.last = t;
    for (const s of [0, 1] as const) { pose(this.track, s, t, this.q); this.player?.free?.(s, t, this.q, this.track); this.sk[s].set(this.q); if (ride(this.track, s, t, this.q, this.sk[s], this.bends[s] ??= bender(this.sk[s].body, this.sk[s])) || this.shown < 1) { this.q[1] += (1 - ease(this.shown)) * 60; this.sk[s].set(this.q); } }
    point(this.play, this.sk[0].body.bones, this.track.touches, t, depth, this.black); this.player?.seat(t, this.sk, this.track); this.alone.value = 1 - (this.player?.here ?? 0);
    for (const s of [0, 1] as const) { const sk = this.sk[s]; this.bones[s].forEach((b, i) => { b.matrixWorld.copy(sk.M[i]); }); for (const { o, of, bone } of this.arms[s]) { if (of.alone) o.visible = this.alone.value > 0; o.matrix.copy(sk.M[bone]); o.matrixWorldNeedsUpdate = true; } this.ball(s); }
    return true;
  }
}
