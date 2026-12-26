// The performance on its way down to the keys. Every note is a bar of light over its own key; it lands when the hammer does and sinks into the key for as long as it is held.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOW, zoneOf, type Ev } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES } from '../palette.ts';
export type Note = { i: number; a: number; b: number; v: number };
/** World units a note falls in a second of the score, and how many seconds ahead it comes into sight. */
export const SPEED = 2.3, AHEAD = 3.2; const TOP = SPEED * AHEAD, MOST = 512, SHORT = 0.09, GAP = 0.05;
export function notesOf(ev: readonly Ev[]): Note[] {
  const out: Note[] = [], held = new Map<number, Note>(); for (const e of ev) if (e.kind === 1) { const was = held.get(e.key), n = { i: e.key - LOW, a: e.t, b: Infinity, v: e.v }; if (was) was.b = e.t; held.set(e.key, n); out.push(n); } else if (e.kind === 0) { const n = held.get(e.key); if (n) { n.b = e.t; held.delete(e.key); } }
  for (const n of held.values()) n.b = n.a + 0.5; return out.sort((p, q) => p.a - q.a);
}
/** How far above its key a moment of the score is. */
export const height = (t: number, now: number) => (t - now) * SPEED;
/** The notes in sight at a moment, given in order of their start. */
export const seen = (notes: readonly Note[], now: number) => { const out: Note[] = []; for (const n of notes) { if (n.a >= now + AHEAD) break; if (n.b > now) out.push(n); } return out; };
/** Where a key is played: the middle of its top in its own space, near the front edge, and the width there. */
export function landing(cap: THREE.BufferGeometry, black: boolean) {
  cap.computeBoundingBox(); const b = cap.boundingBox!, x = (b.min.x + b.max.x) / 2, z = b.max.z - (b.max.z - b.min.z) * (black ? 0.36 : 0.17), hit = new THREE.Raycaster(new THREE.Vector3(x, b.max.y + 1, z), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(cap, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0]; return { at: new THREE.Vector3(x, hit ? hit.point.y : b.max.y, z), w: b.max.x - b.min.x };
}
export class Fall {
  readonly group = new THREE.Group(); /** Taken down while the piano is apart. */ gain = 1; /** While hands play, the bars come down behind the fingers: how much, 0 to 1, and the line they then keep to. */ back = 0; line = 0; shown: Note[] = []; private src: unknown = null; private notes: Note[] = []; private on = 0; private lands: ReturnType<typeof landing>[];
  private at = this.many(3); private box = this.many(4); private hue = this.many(3); private lit = this.many(3); private bars: THREE.InstancedBufferGeometry; private spot = this.many(4); private tint = this.many(4); private pools: THREE.InstancedBufferGeometry; private u = { uGain: { value: 0 }, uDay: { value: 0 } }; private v = new THREE.Vector3(); private hues = ZONES.map(c => new THREE.Color(c));
  private many(n: number) { return new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage); }
  constructor(readonly caps: THREE.Mesh[], isBlack: (i: number) => boolean) {
    this.lands = caps.map((c, i) => landing(c.geometry, isBlack(i)));
    const dress = (g: THREE.BufferGeometry, a: Record<string, THREE.InstancedBufferAttribute>) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k of ['position', 'normal']) o.setAttribute(k, g.attributes[k]); for (const [k, q] of Object.entries(a)) o.setAttribute(k, q); o.instanceCount = 0; return o; }, mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; this.group.add(o); };
    this.bars = dress(new RoundedBoxGeometry(2, 2, 2, 2, 0.5), { aAt: this.at, aBox: this.box, aHue: this.hue, aLit: this.lit }); this.pools = dress(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), { aSpot: this.spot, aTint: this.tint });
    mesh(this.pools, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 aSpot; attribute vec4 aTint; varying vec2 vP; varying vec4 vC; void main(){ vP=position.xz; vC=aTint; gl_Position=projectionMatrix*viewMatrix*vec4(aSpot.xyz+position*vec3(aSpot.w,0.,aSpot.w*1.25),1.); }',
      fragmentShader: 'varying vec2 vP; varying vec4 vC; uniform float uGain; uniform float uDay; void main(){ float r=dot(vP,vP), g=exp(-r*4.5)*(1.-smoothstep(.7,1.,r))*vC.a*uGain; gl_FragColor=vec4(vC.rgb*g*mix(1.5,1.,uDay),g*mix(.12,.8,uDay)); }' }), 7);
    mesh(this.bars, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec3 aAt; attribute vec4 aBox; attribute vec3 aHue; attribute vec3 aLit; varying vec3 vN; varying vec3 vE; varying float vH; varying vec3 vHue; varying vec3 vLit;
        void main(){ vec3 h=vec3(aBox.x,(aBox.w-aBox.z)*.5,aBox.y), p; float r=min(.022,min(h.x,min(h.y,h.z))); p=sign(position)*(h-r)+normal*r; p.y+=h.y+aBox.z; vH=p.y; vHue=aHue; vLit=aLit; vec4 w=vec4(aAt+p,1.); vN=normal; vE=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; varying float vH; varying vec3 vHue; varying vec3 vLit; uniform float uGain; uniform float uDay;
        void main(){ vec3 n=normalize(vN), e=normalize(vE); float f=pow(1.-abs(dot(n,e)),2.), up=.5+.5*n.y, side=.72+.28*max(0.,dot(n,normalize(vec3(-.5,.5,.8)))), far=1.-smoothstep(${(TOP * 0.5).toFixed(2)},${TOP.toFixed(2)},vH), foot=exp(-vH*3.2);
          vec3 night=vHue*(.34+.5*vLit.y)*side*(1.+.6*up)+vHue*f*.6+vLit.x*(vHue*(.55+1.5*foot)+vec3(1.,.9,.75)*foot*foot*.8), day=mix(vHue*vHue,vHue,.62)*(.62+.4*side)*(1.+.35*vLit.x);
          gl_FragColor=vec4(mix(night,day,uDay),far*far*uGain*mix(mix(.8,.95,f),.95,max(vLit.x,uDay*.7))); if(vLit.z>0.) gl_FragColor=vec4(mix(vHue*1.2,vHue*.7,uDay),uGain*vLit.z*mix(.45,.7,uDay)); }` }), 8);
    this.group.visible = false;
  }
  /** Returns whether there is anything to see. */
  update(dt: number, p: Player, day: boolean, eye: THREE.Vector3) {
    if (this.src !== p.events) { this.src = p.events; this.notes = notesOf(p.events); }
    this.on += ((p.playing ? 1 : 0) - this.on) * Math.min(1, dt * 7); if (!p.playing && this.on < 0.01) this.on = 0; const gain = this.u.uGain.value = this.on * this.gain; this.u.uDay.value = day ? 1 : 0; if (!(this.group.visible = gain > 0.004)) { this.shown = []; return false; }
    // Far ones first, so that each is drawn over what is behind it.
    const now = p.position, x = (n: Note) => Math.abs(this.v.copy(this.lands[n.i].at).applyMatrix4(this.caps[n.i].matrixWorld).x - eye.x), far = new Map<number, number>(); this.shown = seen(this.notes, now).slice(0, MOST / 2); for (const n of this.shown) if (!far.has(n.i)) far.set(n.i, x(n)); const list = [...this.shown].sort((a, b) => far.get(b.i)! - far.get(a.i)! || b.a - a.a); let k = 0, s = 0;
    for (const n of list) {
      const l = this.lands[n.i], c = this.hues[zoneOf(n.i + LOW)], on = n.a <= now, low = Math.max(0, height(n.a, now)), high = Math.min(TOP, Math.max(low + 0.02, height(Math.max(n.b, n.a + SHORT), now) - GAP)); this.v.copy(l.at).applyMatrix4(this.caps[n.i].matrixWorld);
      // A thread of light shows where the next ones will land.
      const z = this.v.z + (this.line - this.v.z) * this.back, soon = on ? 0 : 1 - (n.a - now) / 1.3; if (soon > 0 && low > 0.05 && k < MOST - 1) { this.at.setXYZ(k, this.v.x, this.v.y, z); this.box.setXYZW(k, 0.005, 0.005, 0, low); this.hue.setXYZ(k, c.r, c.g, c.b); this.lit.setXYZ(k, 0, n.v, soon); k++; }
      this.at.setXYZ(k, this.v.x, this.v.y, z); this.box.setXYZW(k, l.w * 0.43, Math.min(0.045, l.w * 0.3), low, high); this.hue.setXYZ(k, c.r, c.g, c.b); this.lit.setXYZ(k, on ? 1 : 0, n.v, 0); k++;
      // The key lights up under a note just before it lands, flashes, and stays lit while it is held.
      const glow = on ? 0.42 + 0.9 * Math.exp((n.a - now) / 0.13) : 0.3 * Math.max(0, 1 - (n.a - now) / 0.35) ** 2; if (glow > 0.01) { this.spot.setXYZW(s, this.v.x, this.v.y + 0.006, this.v.z, 0.24 + 0.22 * Math.min(1, glow)); this.tint.setXYZW(s, c.r, c.g, c.b, glow * (0.5 + 0.5 * n.v)); s++; }
    }
    this.bars.instanceCount = k; this.pools.instanceCount = s; for (const a of [this.at, this.box, this.hue, this.lit, this.spot, this.tint]) a.needsUpdate = true; return true;
  }
}
