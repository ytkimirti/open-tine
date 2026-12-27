// The performance on its way down to the keys, to be read like a score: every note is a slab of coloured glass as wide as its own key. It lights up when the hammer lands and
// burns down into the key for as long as it is held. It stops a hair above its key and gives way to fingers, so it never touches anything. What it shines on is in shine.ts.
import * as THREE from 'three'; import { BARS, beam, lit } from './shine.ts'; import { Board, Names, STRETCH, fold } from './board.ts'; import type { Hollow } from './hollow.ts';
import { LOW, type Ev } from '../audio/engine.ts'; import type { Player } from '../audio/player.ts'; import { hueOf, whose, type Sung } from './playing.ts'; import type { Touch } from './hands.ts';
export type Note = { i: number; a: number; b: number; v: number };
/** World units a note falls in a second of the score, and how many seconds ahead it comes into sight. */
export const SPEED = 2.3, AHEAD = 3.2; const TOP = SPEED * AHEAD, MOST = 256, SHORT = 0.09, GAP = 0.05; /** How far above its key a note ends; half its width as a share of its key, white and black, and half its depth as a share of a white key. */ export const HOVER = 0.01, WIDE = 0.44, WIDE_BLACK = 0.55, DEEP = 0.12;
export function notesOf(ev: readonly Ev[]): Note[] {
  const out: Note[] = [], held = new Map<number, Note>(); for (const e of ev) if (e.kind === 1) { const was = held.get(e.key), n = { i: e.key - LOW, a: e.t, b: Infinity, v: e.v }; if (was) was.b = e.t; held.set(e.key, n); out.push(n); } else if (e.kind === 0) { const n = held.get(e.key); if (n) { n.b = e.t; held.delete(e.key); } }
  for (const n of held.values()) n.b = n.a + 0.5; return out.sort((p, q) => p.a - q.a);
}
/** With the pedal down nobody hears when a key comes up, so a note then lasts as long as the hand can stay on it: until that hand is needed elsewhere, the string is struck again or the pedal comes up. The hands do the same (`stay` in tools/hands/whole.py). */
export function stay(notes: readonly Note[], hand: ArrayLike<number>, ev: readonly Ev[]) {
  const ped = ev.filter(e => e.kind === 2), of: Note[][] = [[], []], again = new Map<number, Note>(); let c = ped.length - 1; notes.forEach((n, k) => of[hand[k]].push(n)); const first = (l: readonly { a: number }[], t: number) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].a <= t) a = m + 1; else b = m; } return a; };
  const at = ped.map(e => ({ a: e.t })); return notes.map((n, k) => ({ n, k })).reverse().map(({ n, k }) => {
    const next = again.get(n.i); again.set(n.i, n); c = first(at, n.b + 0.05) - 1; if (c < 0 || ped[c].v <= 0.4) return n; let up = c + 1; while (up < ped.length && ped[up].v > 0.4) up++;
    let to = Math.min(n.a + 6, up < ped.length ? ped[up].t : n.b + 4); if (next) to = Math.min(to, next.a - 0.12); const l = of[hand[k]], j = first(l, Math.max(n.b - 0.05, n.a + 0.06)); if (j < l.length) { let far = 0; for (let q = j; q < Math.min(l.length, j + 5) && l[q].a < l[j].a + 0.05; q++) far = Math.max(far, Math.abs(l[q].i - n.i) * 13.74); to = Math.min(to, l[j].a - 0.09 - Math.max(0, far - 60) / 1000 * 0.8); }
    return to > n.b + 0.03 ? { ...n, b: to } : n; }).reverse();
}
/** How far above its key a moment of the score is. */
export const height = (t: number, now: number, speed = SPEED) => (t - now) * speed;
/** The notes in sight at a moment, given in order of their start. */
export const seen = (notes: readonly Note[], now: number, ahead = AHEAD) => { const out: Note[] = []; for (const n of notes) { if (n.a >= now + ahead) break; if (n.b > now) out.push(n); } return out; };
/** Where a key is played: the middle of its top in its own space, near the front edge, and the width there. */
export function landing(cap: THREE.BufferGeometry, black: boolean) {
  cap.computeBoundingBox(); const b = cap.boundingBox!, x = (b.min.x + b.max.x) / 2, z = b.max.z - (b.max.z - b.min.z) * (black ? 0.36 : 0.17), hit = new THREE.Raycaster(new THREE.Vector3(x, b.max.y + 1, z), new THREE.Vector3(0, -1, 0)).intersectObject(new THREE.Mesh(cap, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0]; return { at: new THREE.Vector3(x, hit ? hit.point.y : b.max.y, z), w: b.max.x - b.min.x };
}
/** A note that ends at `h` and has to make way up to `over`: only its lower part moves, so what is far above stays in step. */
export const yieldTo = (h: number, over: number) => h + over * Math.exp(-h / Math.max(0.9, over * 1.6));
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A flat slab with round corners and round edges, to be drawn out to any size: `position` is which corner a point belongs to and how far to the front it is, `normal` the way it leans out from there. */
function slab() {
  const pos: number[] = [], nor: number[] = [], ix: number[] = [], N = 6, M = 6, ring = 4 * (N + 1), corner = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let j = 0; j <= M; j++) { const f = (j / M - 0.5) * Math.PI; corner.forEach(([x, y], q) => { for (let i = 0; i <= N; i++) { const a = (q + i / N) * Math.PI / 2; pos.push(x, y, Math.sin(f)); nor.push(Math.cos(a), Math.sin(a), Math.cos(f)); } }); }
  for (let j = 0; j < M; j++) for (let i = 0; i < ring; i++) { const a = j * ring + i, b = j * ring + (i + 1) % ring; ix.push(a, b, a + ring, b, b + ring, a + ring); } for (const [at, z] of [[0, -1], [M * ring, 1]]) { const c = pos.length / 3; pos.push(0, 0, z); nor.push(0, 0, 0); for (let i = 0; i < ring; i++) { const a = at + i, b = at + (i + 1) % ring; if (z > 0) ix.push(c, a, b); else ix.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
/** One note as it stands: where its middle is, half its width and depth, from where to where, and how brightly it burns. */
export type Bar = { i: number; x: number; z: number; w: number; d: number; low: number; high: number; lit: number; /** Left 0, right 1. */ hand: number };
export class Fall {
  readonly group = new THREE.Group(); /** Taken down while the piano is apart. */ gain = 1; /** How much of the hands is there to make way for, 0 to 1. */ hands = 0; shown: Note[] = []; bars: Bar[] = []; /** Half their depth, and the level they end on. */ deep = 0.03; level = 0; readonly light = beam(); /** What performance to show. */ of: Player | null = null; /** How high a hand reaches over a place, for something that thick. */ over: ((x: number, z: number, r: number) => number) | null = null;
  /** A song is being learned: the notes are flat and quiet and have their names, on a board with a lane for every key, the keys that are down are coloured, and the fingers on them tinted. `aid` is how much of that is there just now. */ help = false; aid = { value: 0 };
  /** What the hands were worked out to do, if they were. */ touches: () => readonly Touch[] | null = () => null; private hand: Uint8Array = new Uint8Array(); private from: unknown = null; private sung!: Sung;
  /** The keys the song has down, in the colour of the hand that plays them. `press` is how far down each key is. */
  keys(press: ArrayLike<number>): Sung | undefined {
    const p = this.of; if (!p) return; this.read(p); if (!this.notes.length) return; const { level, hue } = this.sung, now = p.position, much = Math.max(this.aid.value, 1 - this.on * this.gain); /* without the notes there is nothing else to show what is played */ level.fill(0);
    for (let k = 0; k < this.notes.length; k++) { const n = this.notes[k]; if (n.a > now + 0.3) break; if (n.b + 0.4 < now || n.a > now && level[n.i]) continue; level[n.i] = Math.min(1, press[n.i] * 1.3) * much; hue[n.i] = hueOf(this.hand[k], this.black(n.i), this.help); } return this.sung;
  }
  private read(p: Player) { const t = this.touches(); if (this.src === p.events && this.from === t) return; const all = notesOf(p.events); this.src = p.events; this.from = t; this.was = ''; this.hand = whose(all, t, LOW); this.notes = stay(all, this.hand, p.events); this.side = new Map(this.notes.map((n, k) => [n, this.hand[k]])); const used = this.notes.map(n => n.i); this.span = used.length ? [used.reduce((a, b) => Math.min(a, b)), used.reduce((a, b) => Math.max(a, b))] : [0, this.caps.length - 1]; } private side = new Map<Note, number>();
  private src: unknown = null; private notes: Note[] = []; private on = 0; private lands: ReturnType<typeof landing>[]; private lines = [0, 0]; private rest = new THREE.Vector3();
  private at = this.many(3); private box = this.many(4); private hue = this.many(3); private lit = this.many(2); private glass = new THREE.InstancedBufferGeometry(); private u = { uGain: { value: 0 }, uDay: { value: 0 }, uFlat: this.aid, uTop: { value: TOP } }; private v = new THREE.Vector3();
  /** How far up notes are seen and how fast they fall, world units: while learning, as far as the picture goes. */ top = TOP; speed = SPEED; /** Whether there is room for their names. */ named = true; board: Board | null = null; private names = new Names(MOST);
  /** The first and the last key a song needs. */ span: [number, number] = [0, 0]; /** What a picture of the board has to hold: the keys from left to right, where notes land, and the front edge of the white keys. */ frame!: { keys: { x: number; w: number }[]; level: number; z: number; front: number; low: number };
  private many(n: number) { return new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage); }
  constructor(readonly caps: THREE.Mesh[], private black: (i: number) => boolean) {
    this.sung = { level: new Float32Array(caps.length), hue: caps.map((_, i) => hueOf(1, black(i))) }; this.lands = caps.map((c, i) => landing(c.geometry, black(i))); const one = slab(), g = this.glass; g.index = one.index; for (const [k, a] of Object.entries({ ...one.attributes, aAt: this.at, aBox: this.box, aHue: this.hue, aLit: this.lit })) g.setAttribute(k, a as THREE.BufferAttribute); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec3 aAt; attribute vec4 aBox; attribute vec3 aHue; attribute vec2 aLit; uniform float uFlat; varying vec3 vN; varying vec3 vE; varying float vH; varying vec2 vP; varying vec3 vSize; varying vec3 vHue; varying vec2 vLit;
        ${fold} void main(){ float tall=mix(1.,${STRETCH.toFixed(4)},uFlat); /* so that corners are round from up there */ vec2 h=vec2(aBox.x,(aBox.w-aBox.z)*.5/tall); float c=min(min(h.x*.55,.055),h.y), d=min(aBox.y,c); vec3 p=vec3(position.xy*(h-c)+normal.xy*(c-d+d*normal.z),position.z*d); vP=p.xy; vSize=vec3(h,c); vN=vec3(normal.xy*normal.z,position.z); vH=aBox.z+(h.y+p.y)*tall;
          vec3 w=aAt+vec3(p.x,vH,p.z); vE=cameraPosition-w; vHue=aHue; vLit=aLit; gl_Position=projectionMatrix*viewMatrix*vec4(fold(w),1.); }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; varying float vH; varying vec2 vP; varying vec3 vSize; varying vec3 vHue; varying vec2 vLit; uniform float uGain; uniform float uDay; uniform float uFlat; uniform float uTop;
        void main(){ vec3 n=normalize(vN), e=normalize(vE), r=reflect(-e,n); vec2 q=abs(vP)-vSize.xy+vSize.z; float in_=vSize.z-length(max(q,0.))-min(max(q.x,q.y),0.), rim=max(1e-4,min(vSize.x*.2,vSize.y*.4)), t=in_/rim, soft=max(.12,fwidth(t)), fill=smoothstep(1.-soft,1.+soft,t), mid=clamp(in_/vSize.x,0.,1.), far=1.-smoothstep(uTop*mix(.55,.97,uFlat),uTop*mix(.98,1.,uFlat),vH);
          float turn=1.-abs(dot(n,e)), lamp=smoothstep(.93,.985,dot(r,normalize(vec3(-9.,8.,11.))))+.4*smoothstep(.95,.99,dot(r,normalize(vec3(10.,4.,-3.)))), burn=vLit.x*(.85+.45*exp(-(vP.y+vSize.y)*2.6)), edge=1.-smoothstep(0.,.45,t);
          // Clear glass round a core of coloured light. The core is easy to read all the way down; when the note sounds it burns, and the glass round it fills with its light.
          vec3 shell=vHue*(.14+.4*edge)+vec3(1.,.97,.92)*(lamp*.6+turn*turn*.25)+vHue*burn*.8, still=vHue*(.5+.2*mid), fire=(vHue*(1.05+.55*mid)*burn+mix(vHue,vec3(1.,.9,.72),.18)*mid*mid*burn*.4)*mix(.85,.62,vLit.y); // a deep one stays deep
          vec3 night=mix(shell,mix(still,vHue*.3,min(1.,vLit.x))+fire+lamp*.12,fill), paint=mix(vHue*vHue,vHue,.55), day=mix(paint*(.8+.3*edge)+vHue*burn*.35+lamp*.6,paint*(.82+.2*mid)*(1.+.3*burn)+mix(vHue,vec3(1.),.2)*mid*burn*mix(.35,.15,vLit.y)+lamp*.15,fill);
          float line=smoothstep(.5,1.4,fwidth(t)), body=mix(mix(.35+.4*edge,.7,min(1.,vLit.x)),.95,fill); /* from far off it is all colour */ body=mix(max(body,min(1.,lamp)),.97,line); night=mix(night,vHue*(.6+1.2*burn),line); gl_FragColor=vec4(mix(night,day,uDay),far*uGain*mix(body,max(body,.75),uDay));
          if(uFlat>0.){ /* plain paper, a little lighter where it begins, and brighter while it sounds, still in its own colour */ vec3 c=mix(vHue,vHue*vHue*.9,uDay*.45); c=mix(c,mix(c,vec3(1.),.35),1.-smoothstep(vSize.x*.12,vSize.x*.2,vP.y+vSize.y)); float now=min(1.,max(0.,vLit.x-.22)*2.); c=mix(mix(c*mix(.8,1.,now),vHue*1.08+.05,now*.8),mix(c,vHue*vHue*.8,now*.8),uDay); gl_FragColor=mix(gl_FragColor,vec4(c,far*uGain),uFlat); } }` })); m.frustumCulled = false; m.renderOrder = 8; this.group.add(m, this.names.mesh); this.group.visible = false;
    this.deep = DEEP * Math.max(...this.lands.map(l => l.w));
  }
  /** Where the notes stand: along this line across the keyboard, far from the player and behind the fingers if there are hands, on one level just above the black keys, so that each can be as wide as its key. Those of the black keys come down in front of the others: a note and its neighbour a semitone off never share a place. The keys have to be at rest. */
  stand(line: number) { const b = new THREE.Box3(); this.level = -1e9; for (const c of this.caps) { c.updateWorldMatrix(true, false); this.level = Math.max(this.level, b.setFromObject(c, true).max.y + HOVER); } this.light.uThick.value = this.deep; this.lines = [line - this.deep * 1.9, line + this.deep * 0.9]; this.rest.setFromMatrixPosition(this.caps[0].matrixWorld);
    const at = this.caps.map((c, i) => this.v.copy(this.lands[i].at).applyMatrix4(c.matrixWorld).clone()), white = this.caps.findIndex((_, i) => !this.black(i)), low = at[white].y, z = this.lines[0] - this.deep * 1.1; this.frame = { keys: at.map((p, i) => ({ x: p.x, w: this.lands[i].w })), level: this.level, z, front: b.setFromObject(this.caps[white], true).max.z, low };
    this.board = new Board(at.map((p, i) => ({ x: p.x, w: this.lands[i].w, black: this.black(i), note: (i + LOW) % 12 })), z, this.level, low); this.group.add(this.board.mesh); }
  /** Everything close to the keys is lit by the notes: whatever of the piano comes near them, and the skin of the hands. */
  shine(all: THREE.Object3D, deep: Hollow, skin: THREE.MeshStandardMaterial) {
    const near = new THREE.Box3(), b = new THREE.Box3(), one = new THREE.Box3(); for (const c of this.caps) near.expandByObject(c); near.min.z -= 0.35; near.max.y += 1.2; near.expandByVector(new THREE.Vector3(0.3, 0, 0.1)); this.light.uHigh.value = deep.u.uHollow.value; this.light.uSunk = deep.u.uSunk; const keys = new Set<THREE.Object3D>(this.caps);
    all.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || !(m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return; m.updateWorldMatrix(true, false); if ((m as unknown as THREE.BatchedMesh).isBatchedMesh || (m as THREE.InstancedMesh).isInstancedMesh) { (m as THREE.InstancedMesh).computeBoundingBox(); one.copy((m as THREE.InstancedMesh).boundingBox!); } else { m.geometry.computeBoundingBox(); one.copy(m.geometry.boundingBox!); } if (b.copy(one).applyMatrix4(m.matrixWorld).intersectsBox(near)) lit(m.material as THREE.MeshStandardMaterial, this.light, keys.has(m) || (m as unknown as THREE.BatchedMesh).isBatchedMesh ? deep : null); }); lit(skin, this.light, null, 0.3, 'nail>.02');
  }
  /** Whether they stay in sight while the song is stopped, to be read. */ stay = true; private was = '';
  /** Returns whether the picture changes. The keys have to be where they are going to be drawn. */
  update(dt: number, day: number, eye: THREE.Vector3) {
    const p = this.of; if (!p) return false; this.read(p);
    const goal = p.playing || this.stay && this.notes.length ? 1 : 0; this.on += (goal - this.on) * Math.min(1, dt * 7); if (Math.abs(goal - this.on) < 0.01) this.on = goal; const aid = this.aid, want = +this.help; aid.value += (want - aid.value) * Math.min(1, dt * 9); if (Math.abs(want - aid.value) < 0.01) aid.value = want;
    const gain = this.u.uGain.value = this.on * this.gain, L = this.light; this.u.uDay.value = day; this.u.uTop.value = this.top; if (!(this.group.visible = gain > 0.004)) { this.shown = []; this.bars = []; L.uBars.value = 0; this.was = ''; return false; }
    // When the piano is opened up its keyboard moves, and the notes with it.
    this.caps[0].updateWorldMatrix(true, false); const { y: up, z: out } = this.v.setFromMatrixPosition(this.caps[0].matrixWorld).sub(this.rest), level = this.level + up;
    const now = p.position, foot = new Map<number, { x: number; y: number; z: number; w: number; over: number }>(), flat = aid.value, d = this.deep * (1 - 0.9 * flat), S = this.speed; this.shown = seen(this.notes, now, this.top / S).slice(0, MOST); this.bars = [];
    for (const i of new Set(this.shown.map(n => n.i))) {
      const c = this.caps[i], b = this.black(i), w = this.lands[i].w * (b ? WIDE_BLACK - 0.07 * flat : WIDE); c.updateWorldMatrix(true, false); const x = this.v.copy(this.lands[i].at).applyMatrix4(c.matrixWorld).x, z = this.lines[b ? 1 : 0] * (1 - flat) + ((this.frame?.z ?? 0) + this.deep * (b ? 0.3 : 0.2)) * flat + out, /* on the board, so that notes struck together are level */ f = { x, y: level, z, w, over: 0 }; foot.set(i, f);
      if (this.hands && this.over) for (let k = -2; k <= 2; k++) f.over = Math.max(f.over, (this.over(x + w * k / 2, z, Math.max(d, w / 4)) - level) * ease(0, 0.6, this.hands) * (1 - flat)); /* on the board they land on time, whatever the hand is doing */
    } this.board?.mesh.position.set(0, up, out); this.board?.show(gain * flat, day);
    for (const n of this.shown) {
      const f = foot.get(n.i)!;
      const on = n.a <= now, low = yieldTo(Math.max(0, height(n.a, now, S)), f.over), high = Math.min(this.top, Math.max(low, yieldTo(Math.max(0, height(Math.max(n.b, n.a + SHORT), now, S) - GAP * (1 + (0.3 * STRETCH - 1) * flat)), f.over))); if (high - low < 0.002) continue;
      // Struck, it flares and settles to a steady burn that slowly gives way, like the note. Just before, it begins to warm up.
      const t = Math.abs(now - n.a), lit = on ? 0.22 + (0.38 + 0.2 * Math.exp(-t / 0.9) + 0.6 * Math.exp(-t / 0.11)) * ease(0, 0.025, t) : 0.22 * Math.max(0, 1 - t / 0.5) ** 2; this.bars.push({ i: n.i, x: f.x, z: f.z, w: f.w, d, low: f.y + low, high: f.y + high, lit: lit * (0.65 + 0.35 * n.v), hand: this.side.get(n)! });
    }
    this.names.start(); if (flat && this.named) { const W = Math.max(...this.lands.map(l => l.w)); for (const q of this.bars) { const b = this.black(q.i), s = W * (b ? 0.5 : 0.62), inside = q.high - q.low > s * STRETCH * 1.05, y = inside ? q.low + s * 0.06 : q.high; if (y + s < this.level + up + this.top) this.names.write((q.i + LOW) % 12, q.x, y, q.z + this.deep * 0.4, s, inside); } } this.names.show(gain * flat, day);
    // Far ones first, so that each is drawn over what is behind it.
    this.bars.sort((a, b) => Math.abs(b.z - eye.z) - Math.abs(a.z - eye.z) || Math.abs(b.x - eye.x) - Math.abs(a.x - eye.x) || (eye.y > a.low ? a.low - b.low : b.low - a.low)); let k = 0;
    for (const q of this.bars) { const b = this.black(q.i), c = hueOf(q.hand, b, flat > 0.5), y = foot.get(q.i)!.y; this.at.setXYZ(k, q.x, y, q.z); this.box.setXYZW(k, q.w, q.d, q.low - y, q.high - y); this.hue.setXYZ(k, c.r, c.g, c.b); this.lit.setXY(k, q.lit, b ? 1 : 0); k++; } this.glass.instanceCount = k; for (const a of [this.at, this.box, this.hue, this.lit]) a.needsUpdate = true;
    const best = this.bars.filter(q => q.lit > 0.002).sort((a, b) => b.lit - a.lit).slice(0, BARS), s = L.uSpan.value.set(1e3, -1e3, 1e3, -1e3); L.uBars.value = best.length; best.forEach((q, j) => { const c = hueOf(q.hand, this.black(q.i)), w = q.lit * gain * Math.min(1, (q.high - q.low) / d) * (6.5 - 3 * day) * (1 - 0.85 * flat); L.uBar.value[j].set(q.x, q.z, q.low, q.high); L.uRay.value[j].set(c.r ** 1.7 * w, c.g ** 1.7 * w, c.b ** 1.7 * w, q.w); s.set(Math.min(s.x, q.x - 2.4), Math.max(s.y, q.x + 2.4), Math.min(s.z, q.z - 2.4), Math.max(s.w, q.z + 2.4)); });
    const is = [now, gain, flat, this.top, S, this.hands, day, up, out].join(), moved = p.playing || is !== this.was; this.was = is; return moved;
  }
}
