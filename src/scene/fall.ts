// The performance on its way down to the keys. Every note is a glass rod over its own key: it lights up when the hammer lands and burns down into the key for as long as
// it is held. A rod is slimmer than the room it has, stops a hair above its key and gives way to fingers, so it never touches anything. What it shines on is in rods.ts.
import * as THREE from 'three'; import { RODS, beam, lit } from './rods.ts'; import type { Hollow } from './hollow.ts';
import { LOW, zoneOf, type Ev } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { ZONES } from '../palette.ts';
export type Note = { i: number; a: number; b: number; v: number };
/** World units a note falls in a second of the score, and how many seconds ahead it comes into sight. */
export const SPEED = 2.3, AHEAD = 3.2; const TOP = SPEED * AHEAD, MOST = 256, SHORT = 0.09, GAP = 0.05; /** How far above its key a rod ends, and half its thickness as a share of the way to the next one. */ export const HOVER = 0.01, SLIM = 0.45;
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
/** The room there is on top of a key at one depth, in its own space: how far it goes to the left and right, and how high it is. */
export function room(cap: THREE.BufferGeometry, z: number): [left: number, right: number, y: number] {
  const p = cap.attributes.position, ix = cap.index, n = ix ? ix.count : p.count, at = (k: number) => ix ? ix.getX(k) : k, hit: [number, number][] = []; let y = -1e9;
  for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) { const a = at(t + e), b = at(t + (e + 1) % 3), za = p.getZ(a) - z, zb = p.getZ(b) - z; if (za * zb > 0 || za === zb) continue; const k = za / (za - zb), h = p.getY(a) + (p.getY(b) - p.getY(a)) * k; hit.push([p.getX(a) + (p.getX(b) - p.getX(a)) * k, h]); y = Math.max(y, h); }
  const top = hit.filter(h => h[1] > y - 0.012).map(h => h[0]); return [Math.min(...top), Math.max(...top), y];
}
/** A rod that ends at `low` and has to make way up to `over`: only its lower part moves, so what is far above stays in step. */
export const yieldTo = (h: number, over: number) => h + over * Math.exp(-h / Math.max(0.9, over * 1.6));
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A ball cut at its middle: `normal.x` says which half a point is in, so the halves can be drawn apart into a rod with round ends. */
function pill() {
  const pos: number[] = [], half: number[] = [], ix: number[] = [], N = 28, M = 7; for (let j = 0; j <= 2 * M + 1; j++) { const low = j <= M, a = (low ? j - M : j - M - 1) / M * Math.PI / 2; for (let i = 0; i <= N; i++) { const t = i / N * 2 * Math.PI; pos.push(Math.cos(a) * Math.cos(t), Math.sin(a), Math.cos(a) * Math.sin(t)); half.push(low ? -1 : 1, 0, 0); } }
  for (let j = 0; j <= 2 * M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(half, 3)); g.setIndex(ix); return g;
}
/** One rod as it stands: where, how thick, from where to where, and how brightly it burns. */
export type Rod = { i: number; x: number; z: number; r: number; low: number; high: number; lit: number };
export class Fall {
  readonly group = new THREE.Group(); /** Taken down while the piano is apart. */ gain = 1; /** While hands play, the rods come down behind the fingers: how much, 0 to 1. */ back = 0; shown: Note[] = []; rods: Rod[] = []; /** How thick they are, half across, and the level they end on behind the fingers. */ thick = 0.03; level = 0; readonly light = beam(); /** What performance to show. */ of: Player | null = null; /** How high a hand reaches over a place, for a rod of that thickness. */ over: ((x: number, z: number, r: number) => number) | null = null;
  /** How much a key that is down is coloured by itself: not at all while a rod lights it. */ get dye() { return 1 - this.u.uGain.value; }
  private src: unknown = null; private notes: Note[] = []; private on = 0; private lands: ReturnType<typeof landing>[]; private far: THREE.Vector3[];
  private at = this.many(3); private box = this.many(3); private hue = this.many(3); private lit = this.many(2); private bars = new THREE.InstancedBufferGeometry(); private u = { uGain: { value: 0 }, uDay: { value: 0 } }; private v = new THREE.Vector3(); private hues = ZONES.map(c => new THREE.Color(c));
  private many(n: number) { return new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage); }
  constructor(readonly caps: THREE.Mesh[], isBlack: (i: number) => boolean) {
    this.lands = caps.map((c, i) => landing(c.geometry, isBlack(i))); this.far = this.lands.map(l => l.at); const ball = pill(), g = this.bars; g.index = ball.index; for (const [k, a] of Object.entries({ ...ball.attributes, aAt: this.at, aBox: this.box, aHue: this.hue, aLit: this.lit })) g.setAttribute(k, a as THREE.BufferAttribute); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec3 aAt; attribute vec3 aBox; attribute vec3 aHue; attribute vec2 aLit; varying vec3 vN; varying vec3 vE; varying float vH; varying float vUp; varying vec3 vHue; varying vec2 vLit;
        void main(){ float mid=normal.x<0.?aBox.y+aBox.x:aBox.z-aBox.x; vec3 p=aAt+vec3(0.,mid,0.)+position*aBox.x; vN=position; vE=cameraPosition-p; vH=mid+position.y*aBox.x; vUp=vH-aBox.y; vHue=aHue; vLit=aLit; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; varying float vH; varying float vUp; varying vec3 vHue; varying vec2 vLit; uniform float uGain; uniform float uDay;
        void main(){ vec3 n=normalize(vN), e=normalize(vE), side=normalize(vec3(e.x,e.y*abs(n.y),e.z)+1e-5), r=reflect(-e,n); float mu=clamp(dot(n,side),0.,1.), far=1.-smoothstep(${(TOP * 0.45).toFixed(2)},${(TOP * 0.97).toFixed(2)},vH);
          float s=sqrt(1.-mu*mu), lamp=smoothstep(.93,.985,dot(r,normalize(vec3(-9.,8.,11.))))+.4*smoothstep(.95,.99,dot(r,normalize(vec3(10.,4.,-3.)))), burn=vLit.x*(.8+.5*exp(-vUp*2.6)), v=.6+.4*vLit.y, soft=max(.06,fwidth(s)), wire=1.-smoothstep(.56-soft,.56+soft,s), edge=smoothstep(.8,1.,s);
          // A clear glass tube with a thinner rod of coloured gas in it. Until the note sounds the gas only takes the light of the room; then it burns, whitest in the middle, and the glass round it fills with its light.
          vec3 tube=vHue*(.1+.42*edge)+vec3(1.,.97,.92)*(lamp*.75+edge*edge*.1), still=vHue*(.26+.4*mu)*v, fire=vHue*(.9+1.2*mu)*burn+mix(vHue,vec3(1.,.9,.72),.45)*smoothstep(.82,1.,mu)*burn*.75, haze=vHue*burn*(.5+.55*(1.-s));
          vec3 night=mix(tube+haze,still+fire+lamp*.5,wire), paint=mix(vHue*vHue,vHue,.5), day=mix(paint*(.75+.3*edge)+vHue*burn*.35+lamp*.7,paint*(.6+.5*mu)*(1.+.35*burn)+mix(vHue,vec3(1.),.55)*smoothstep(.75,1.,mu)*burn*.45+lamp*.5,wire);
          float body=mix(mix(.3+.45*edge,.62,min(1.,vLit.x)),.96,wire); body=max(body,min(1.,lamp)); /* from far off, where a rod is a line, it is all colour */ float line=smoothstep(.35,1.1,fwidth(s)); body=mix(body,1.,line); night=mix(night,vHue*(.62+1.5*burn)*v,line); gl_FragColor=vec4(mix(night,day,uDay),far*uGain*mix(body,max(body,.7),uDay)); }` })); m.frustumCulled = false; m.renderOrder = 8; this.group.add(m); this.group.visible = false;
  }
  /** Where the rods stand while hands play: on this line across the keyboard, each over the part of its key that shows between the black ones. There is no room down there for a rod, so they all end on one level just above the black keys. The keys have to be at rest. */
  stand(line: number) {
    this.level = -1e9; this.far = this.caps.map((c, i) => { c.updateWorldMatrix(true, false); const z = c.worldToLocal(this.v.copy(this.lands[i].at).applyMatrix4(c.matrixWorld).setZ(line)).z, [a, b, y] = room(c.geometry, z), p = new THREE.Vector3((a + b) / 2, y, z); this.v.copy(p).applyMatrix4(c.matrixWorld); this.level = Math.max(this.level, this.v.y + HOVER, this.v.copy(this.lands[i].at).applyMatrix4(c.matrixWorld).y + HOVER); return p; });
    const x = this.far.map((p, i) => this.v.copy(p).applyMatrix4(this.caps[i].matrixWorld).x); this.thick = this.light.uThick.value = SLIM * Math.min(...x.slice(1).map((v, i) => v - x[i]));
  }
  /** Everything close to the keys is lit by the rods: whatever of the piano comes near them, and the skin of the hands. */
  shine(all: THREE.Object3D, deep: Hollow, skin: THREE.MeshStandardMaterial) {
    const near = new THREE.Box3(), b = new THREE.Box3(), one = new THREE.Box3(); for (const c of this.caps) near.expandByObject(c); near.min.z -= 0.35; near.max.y += 1.2; near.expandByVector(new THREE.Vector3(0.3, 0, 0.1)); this.light.uHigh.value = deep.u.uHollow.value; this.light.uSunk = deep.u.uSunk; const keys = new Set<THREE.Object3D>(this.caps);
    all.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || !(m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return; m.updateWorldMatrix(true, false); if ((m as unknown as THREE.BatchedMesh).isBatchedMesh || (m as THREE.InstancedMesh).isInstancedMesh) { (m as THREE.InstancedMesh).computeBoundingBox(); one.copy((m as THREE.InstancedMesh).boundingBox!); } else { m.geometry.computeBoundingBox(); one.copy(m.geometry.boundingBox!); } if (b.copy(one).applyMatrix4(m.matrixWorld).intersectsBox(near)) lit(m.material as THREE.MeshStandardMaterial, this.light, keys.has(m) || (m as unknown as THREE.BatchedMesh).isBatchedMesh ? deep : null); }); lit(skin, this.light, null, 0.3);
  }
  /** Returns whether there is anything to see. The keys have to be where they are going to be drawn. */
  update(dt: number, day: number, eye: THREE.Vector3) {
    const p = this.of; if (!p) return false; if (this.src !== p.events) { this.src = p.events; this.notes = notesOf(p.events); }
    this.on += ((p.playing ? 1 : 0) - this.on) * Math.min(1, dt * 7); if (!p.playing && this.on < 0.01) this.on = 0; const gain = this.u.uGain.value = this.on * this.gain, L = this.light; this.u.uDay.value = day; if (!(this.group.visible = gain > 0.004)) { this.shown = []; this.rods = []; L.uRods.value = 0; return false; }
    // On the way back a rod first rises over the black keys, then moves along above them.
    const now = p.position, side = ease(0, 0.25, this.back), deep = ease(0.25, 1, this.back), foot = new Map<number, { x: number; y: number; z: number; over: number }>(), r = this.thick; this.shown = seen(this.notes, now).slice(0, MOST); this.rods = [];
    for (const n of this.shown) {
      let f = foot.get(n.i); if (!f) { const a = this.lands[n.i].at, b = this.far[n.i], c = this.caps[n.i]; c.updateWorldMatrix(true, false); this.v.set(a.x + (b.x - a.x) * side, a.y + (b.y - a.y) * deep, a.z + (b.z - a.z) * deep).applyMatrix4(c.matrixWorld); const y = this.v.y + HOVER + (this.level - this.v.y - HOVER) * side, over = this.back > 0.02 && this.over ? Math.max(0, this.over(this.v.x, this.v.z, r) - y) * side : 0; foot.set(n.i, f = { x: this.v.x, y, z: this.v.z, over }); }
      const on = n.a <= now, low = yieldTo(Math.max(0, height(n.a, now)), f.over), high = Math.min(TOP, Math.max(low, yieldTo(Math.max(0, height(Math.max(n.b, n.a + SHORT), now) - GAP), f.over))), thin = Math.min(r, (high - low) / 2); if (thin < r * 0.02) continue;
      // Struck, it flares and settles to a steady burn that slowly gives way, like the note. Just before, it begins to warm up.
      const t = Math.abs(now - n.a), lit = on ? 0.22 + (0.28 + 0.25 * Math.exp(-t / 0.9) + 0.75 * Math.exp(-t / 0.11)) * ease(0, 0.025, t) : 0.22 * Math.max(0, 1 - t / 0.5) ** 2; this.rods.push({ i: n.i, x: f.x, z: f.z, r: thin, low: f.y + low, high: f.y + high, lit: lit * (0.55 + 0.45 * n.v) });
    }
    // Far ones first, so that each is drawn over what is behind it.
    const off = (q: Rod) => (q.x - eye.x) ** 2 + (q.z - eye.z) ** 2; this.rods.sort((a, b) => off(b) - off(a) || (eye.y > a.low ? a.low - b.low : b.low - a.low)); let k = 0;
    for (const q of this.rods) { const c = this.hues[zoneOf(q.i + LOW)], y = foot.get(q.i)!.y; this.at.setXYZ(k, q.x, y, q.z); this.box.setXYZ(k, q.r, q.low - y, q.high - y); this.hue.setXYZ(k, c.r, c.g, c.b); this.lit.setXY(k, q.lit, 1); k++; } this.bars.instanceCount = k; for (const a of [this.at, this.box, this.hue, this.lit]) a.needsUpdate = true;
    const best = this.rods.filter(q => q.lit > 0.002).sort((a, b) => b.lit - a.lit).slice(0, RODS), s = L.uSpan.value.set(1e3, -1e3, 1e3, -1e3); L.uRods.value = best.length; best.forEach((q, j) => { const c = this.hues[zoneOf(q.i + LOW)], w = q.lit * gain * q.r / r * (6.5 - 3 * day); L.uRod.value[j].set(q.x, q.z, q.low, q.high); L.uRay.value[j].set(c.r ** 1.7, c.g ** 1.7, c.b ** 1.7).multiplyScalar(w); s.set(Math.min(s.x, q.x - 2.4), Math.max(s.y, q.x + 2.4), Math.min(s.z, q.z - 2.4), Math.max(s.w, q.z + 2.4)); });
    return true;
  }
}
