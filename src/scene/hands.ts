// Two hands that play the piece. Their whole movement was worked out beforehand (tools/hands), one set of joint angles every 1/60 s,
// together with when each key goes down and up under which finger. Here they are only posed and drawn.
import * as THREE from 'three'; import { K, X, Y, Z } from '../string/parts.ts';
type Bone = { name: string; parent: number; at: number[]; axes: number[][] };
type Body = { verts: number; index: number; bones: Bone[]; arm: number[]; dof: string[] };
/** key 0 to 87, hand 0 left 1 right, finger 1 to 5; seconds: starts down, lands, starts up, is up. */
export type Touch = { i: number; hand: number; finger: number; s: number; b: number; e: number; u: number };
export type Track = { fps: number; frames: number; dims: number; q: [Float32Array, Float32Array]; touches: Touch[] };

const ease = (x: number) => x * x * (3 - 2 * x), sat = (x: number) => Math.min(1, Math.max(0, x));
/** How far down a key is at a moment of one touch. The finger was placed on a key moving exactly like this. */
export const depth = (n: Touch, t: number) => sat((t - n.s) / (n.b - n.s)) ** 1.7 * (1 - ease(sat((t - n.e) / (n.u - n.e))));

/** Unpack a track: a line of JSON, then every joint's path as differences of differences, deflated. */
export async function unpack(buf: ArrayBuffer): Promise<Track> {
  const b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as { fps: number; frames: number; dims: number; pos: number; ang: number; touches: number[][] };
  const raw = new Uint8Array(await new Response(new Blob([b.subarray(4 + n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), { frames: F, dims: D } = h, all = F * D, q = [0, 1].map(k => {
    const o = new Float32Array(all), at = k * all * 2; for (let d = 0; d < D; d++) { let v = 0, s = 0; const step = d < 3 ? h.pos : h.ang; for (let f = 0; f < F; f++) { const p = d * F + f; s += (raw[at + p] | raw[at + all + p] << 8) << 16 >> 16; v += s; o[f * D + d] = v * step; } } return o;
  }) as [Float32Array, Float32Array];
  return { fps: h.fps, frames: F, dims: D, q, touches: h.touches.map(([i, hand, finger, s, b, e, u]) => ({ i, hand, finger, s: s / 1e4, b: b / 1e4, e: e / 1e4, u: u / 1e4 })) };
}

/** Every joint of one hand at a moment, on a smooth curve through the stored frames. */
export function pose(tr: Track, hand: 0 | 1, t: number, out: Float32Array) {
  const { frames: F, dims: D } = tr, q = tr.q[hand], x = Math.min(F - 1.001, Math.max(0, t * tr.fps)), f = Math.floor(x), k = x - f, a = Math.max(0, f - 1) * D, b = f * D, c = Math.min(F - 1, f + 1) * D, d = Math.min(F - 1, f + 2) * D;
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

type Skin = { p: Float32Array; nr: Float32Array; uv: Float32Array; si: Float32Array; sw: Float32Array; ix: Uint16Array };
/** Past the wrist the arm dissolves. Slices across it, laid between the rings of skin from wrist to elbow, keep it a soft solid: without them one would look into an empty skin. They are marked by a u above 2 and thin out seen from the side. Returns where the dissolving part starts. */
function fill(s: Skin): [Skin, number] {
  const p: number[] = [], nr: number[] = [], uv: number[] = [], si: number[] = [], sw: number[] = [], solid: number[] = [], base = s.p.length / 3, P = s.p, from = 16, to = 66, step = 1.25, rings: number[][] = Array.from({ length: Math.ceil((to - from) / step) }, () => []);
  for (let t = 0; t < s.ix.length; t += 3) { const l = [s.ix[t], s.ix[t + 1], s.ix[t + 2]], z = Math.max(...l.map(i => P[i * 3 + 2])); if (z < from) solid.push(...l); else rings[Math.min(rings.length - 1, Math.floor((z - from) / step))].push(...l); }
  const cuts = rings.map((_, n) => {
    const z = from + n * step, rim: { x: number; y: number; a: number }[] = [], ix: number[] = [];
    for (let t = 0; t < s.ix.length; t += 3) for (let e = 0; e < 3; e++) { const a = s.ix[t + e], b = s.ix[t + (e + 1) % 3], za = P[a * 3 + 2], zb = P[b * 3 + 2]; if (za < z && zb >= z) { const k = (z - za) / (zb - za); rim.push({ x: P[a * 3] + (P[b * 3] - P[a * 3]) * k, y: P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * k, a }); } }
    if (rim.length < 8) return ix; const cx = rim.reduce((a, r) => a + r.x, 0) / rim.length, cy = rim.reduce((a, r) => a + r.y, 0) / rim.length; rim.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    const at = base + p.length / 3, put = (x: number, y: number, f: number, n: number[]) => { p.push(x, y, z); nr.push(...n); uv.push(s.uv[rim[0].a * 2] + 2, s.uv[rim[0].a * 2 + 1]); for (let i = 0; i < 4; i++) { si.push(s.si[f * 4 + i]); sw.push(s.sw[f * 4 + i]); } };
    put(cx, cy, rim[0].a, [0, 0.8, 0.6]); for (const r of rim) put(r.x, r.y, r.a, [0, 1, 2].map(i => s.nr[r.a * 3 + i])); for (let i = 0; i < rim.length; i++) ix.push(at, at + 1 + i, at + 1 + (i + 1) % rim.length); return ix;
  });
  const join = (a: Float32Array, b: number[]) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return [{ p: join(s.p, p), nr: join(s.nr, nr), uv: join(s.uv, uv), si: join(s.si, si), sw: join(s.sw, sw), ix: Uint16Array.from([...solid, ...rings.flatMap((r, n) => [...cuts[n], ...r])]) }, solid.length];
}

export class Hands {
  readonly group = new THREE.Group(); track: Track | null = null; shown = 0; want = true; private sk: Skeleton[] = []; private bones: THREE.Bone[][] = []; readonly skin = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.42, transparent: true, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xff9d80) });
  private haze = this.skin; // the skin again, for the part of the arm that dissolves
  private q = new Float32Array(64); private last = -1; private loading: Promise<void> | null = null; private tracks = new Map<string, Promise<Track | null>>(); private seen = { value: 1 };
  constructor(private stamp = '') { this.group.visible = false; this.group.scale.setScalar(K); this.group.position.set(X(0), Y(0), Z(0)); }

  private ready() {
    return this.loading ??= (async () => {
      const get = (f: string) => fetch(`hands/${f}${this.stamp}`), [j, b] = await Promise.all([get('hand.json').then(r => r.json() as Promise<Body>), get('hand.bin').then(r => r.arrayBuffer())]), n = j.verts; let o = 0;
      const take = <T extends { length: number }>(A: { new(b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, k: number) => { const a = new A(b, o, k); o += k * A.BYTES_PER_ELEMENT; return a; };
      const p = Float32Array.from(take(Int16Array, n * 3), x => x * 0.008), nr = take(Int8Array, n * 3).slice(); if (o % 2) o++; const uv = take(Uint16Array, n * 2), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4); if (o % 2) o++; const ix = take(Uint16Array, j.index), g = new THREE.BufferGeometry();
      const [all, cut] = fill({ p, nr: Float32Array.from(nr, x => x / 127), uv: Float32Array.from(uv, x => x / 65535), si: Float32Array.from(si), sw: Float32Array.from(sw, x => x / 255), ix }); for (const [name, a, k] of [['position', all.p, 3], ['normal', all.nr, 3], ['uv', all.uv, 2], ['skinWeight', all.sw, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(all.si), 4)); g.setIndex(new THREE.BufferAttribute(all.ix.slice(0, cut), 1)); const end = new THREE.BufferGeometry(); Object.assign(end.attributes, g.attributes); end.setIndex(new THREE.BufferAttribute(all.ix.slice(cut), 1));
      const L = new THREE.TextureLoader(), tex = async (f: string, c = false) => { const t = await L.loadAsync(`hands/${f}.webp${this.stamp}`); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; }; [this.skin.map, this.skin.normalMap, this.skin.roughnessMap] = await Promise.all([tex('skin', true), tex('bumps'), tex('shine')]); this.skin.normalScale.set(1, 1);
      this.look(this.skin); this.look(this.haze = this.skin.clone()); this.haze.depthWrite = false;
      for (const side of [0, 1]) {
        const bones = [...j.bones.map(b => b.name), 'arm'].map(name => { const b = new THREE.Bone(); b.name = name; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), rig = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), h = new THREE.Group(); if (side) h.scale.x = -1; this.group.add(h); this.sk.push(new Skeleton(j)); this.bones.push(bones);
        const depthM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depthM.onBeforeCompile = s => { s.uniforms.uSeen = this.seen; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm=position.z;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm; uniform float uSeen;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vArm>44.||uSeen<.5) discard;'); };
        // The dissolving arm comes after the light on the keys, which would otherwise shine over it.
        for (const [geo, mat, order] of [[g, this.skin, 5], [end, this.haze, 9]] as const) { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = THREE.DetachedBindMode; m.bind(rig, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = order; m.customDepthMaterial = depthM; h.add(m); }
      }
    })();
  }
  /** Skin: light goes a little way in and comes out redder, most where the light turns away. The arm fades out behind the wrist. */
  private look(skin: THREE.MeshPhysicalMaterial) {
    skin.customProgramCacheKey = () => 'skin'; skin.onBeforeCompile = s => { s.uniforms.uSeen = this.seen;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm=position.z;');
      const phys = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 soak=vec3(.34,.13,.07); vec3 irradiance=clamp((dot(geometryNormal,directLight.direction)+soak)/(1.+soak),0.,1.); irradiance*=mix(irradiance,vec3(1.),.35)*directLight.color;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArm; uniform float uSeen;').replace('#include <lights_physical_pars_fragment>', phys)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vMapUv.x>1.5) normal=normalize(nonPerturbedNormal+1.3*normalize(vViewPosition)); // a slice has no texture of its own, and never faces away')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.66,.72,.74))*vec3(1.04,.98,.93); diffuseColor.a=uSeen*(1.-smoothstep(18.,66.,vArm)); if(vMapUv.x>1.5) diffuseColor.a*=smoothstep(.5,.95,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))); if(diffuseColor.a<.004) discard;');
    };
  }
  /** The hands for a piece, if they were worked out for it. If its notes have changed since, they would play the wrong keys, so they stay away. */
  async load(id: string | null, notes?: number) { const a = this.asked = id; let tr: Track | null = null; if (id) { let w = this.tracks.get(id); if (!w) this.tracks.set(id, w = fetch(`takes/${id}.hands${this.stamp}`).then(async r => r.ok && !(r.headers.get('content-type') ?? '').includes('html') ? unpack(await r.arrayBuffer()) : null).catch(() => null)); tr = await w; if (tr && notes && notes !== tr.touches.length) tr = null; if (tr) await this.ready(); } if (a === this.asked) { this.track = tr; this.last = -1; } return !!tr; }
  private asked: string | null = null;
  get on() { return this.want && !!this.track; }
  /** How far each key is down under the hands, 0 to 1, and which keys are being held. */
  keys(t: number, press: Float32Array, held: Uint8Array) { held.fill(0); press.fill(0); const l = this.track!.touches; for (let k = 0; k < l.length; k++) { const n = l[k]; if (n.s > t) break; if (n.u < t) continue; press[n.i] = Math.max(press[n.i], depth(n, t)); if (t < n.e) held[n.i] = 1; } }
  /** Pose both hands. `room` is how much of the piano is there to be played, 0 to 1. True if anything moved. */
  update(dt: number, t: number, room: number) {
    const goal = this.on && this.sk.length ? room : 0, was = this.shown; this.shown += (goal - this.shown) * Math.min(1, dt * 7); if (Math.abs(goal - this.shown) < 0.004) this.shown = goal; this.seen.value = this.shown; this.group.visible = this.shown > 0; if (!this.group.visible || !this.track) return was !== this.shown;
    if (t === this.last && was === this.shown) return false; this.last = t;
    for (const s of [0, 1] as const) { const sk = this.sk[s]; pose(this.track, s, t, this.q); this.q[1] += (1 - ease(this.shown)) * 60; sk.set(this.q); this.bones[s].forEach((b, i) => { b.matrixWorld.copy(sk.M[i]); }); }
    return true;
  }
}
