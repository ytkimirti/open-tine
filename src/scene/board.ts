// What stands behind the notes while a song is being learned: a plain board, as in a piano roll. Every black key has a darker lane going up from it, every octave a line, and every note has its name.
// Nothing else is behind the notes, so that they can be read as fast as a score.
import * as THREE from 'three';
/** How far down the camera looks at the board, and how much higher things on it have to be drawn to look right from there. */
export const TILT = 76 * Math.PI / 180, STRETCH = 1 / Math.cos(TILT);
/** On a tall screen the board goes on so far up that it would reach the camera. From here on it leans back instead, square to the way the camera looks, which looks the same from there. What comes nearer to the camera would still look a little larger, and lanes lean: `far` takes that back. */
const FOLD = 16; export const fold = `vec3 fold(vec3 w){ float h=max(0.,w.y-${FOLD}.)*${Math.cos(TILT).toFixed(6)}; float far=smoothstep(150.,400.,projectionMatrix[1][1]), up=min(w.y,${FOLD}.)*${Math.sin(TILT).toFixed(6)}; w.x+=(cameraPosition.x-w.x)*far*up/length(cameraPosition-w); return vec3(w.x,min(w.y,${FOLD}.)+h*${Math.cos(TILT).toFixed(6)},w.z-h*${Math.sin(TILT).toFixed(6)}); }`;
/** Night and day: the board, a black key's lane, the line at each C, the one between E and F, where notes land, and beside the keyboard. */
const TONES = [['#383838', '#262626', '#5c5c5c', '#464646', '#a88c55', '#262626'], ['#ebebeb', '#bdbdbd', '#8c8c8c', '#b4b4b4', '#a07a38', '#bdbdbd']].map(t => t.map(c => new THREE.Color(c)));
export type Key = { x: number; w: number; black: boolean; /** 0 is C. */ note: number };
/** The pieces of the board, as left, right, bottom, top and tone, one over the other. `level` is where notes land, `low` the top of the white keys. */
export function pieces(keys: readonly Key[], level: number, low: number, high: number): number[][] {
  const white = keys.filter(k => !k.black), w = Math.max(...white.map(k => k.w)), l = white[0].x - w / 2, r = white[white.length - 1].x + w / 2, out = [[l - 60, r + 60, low, high, 5], [l, r, low, high, 0]];
  for (const k of keys) if (k.black) out.push([k.x - k.w / 2, k.x + k.w / 2, low, high, 1]); for (const k of white) if (k !== white[0] && (k.note === 0 || k.note === 5)) { const x = k.x - w / 2, t = w * 0.022; out.push([x - t, x + t, low, high, k.note ? 3 : 2]); }
  out.push([l, r, level - w * 0.055 * STRETCH, level, 4]); return out;
}
export class Board {
  readonly mesh: THREE.Mesh; private u = { uGain: { value: 0 }, uDay: { value: 0 }, uNight: { value: TONES[0] }, uLight: { value: TONES[1] } };
  constructor(keys: readonly Key[], z: number, level: number, low: number) {
    const pos: number[] = [], tone: number[] = [], ix: number[] = []; pieces(keys, level, low, level + 400).forEach(([l, r, b, t, c]) => { for (const [from, to] of t > FOLD ? [[b, FOLD], [FOLD, t]] : [[b, t]]) { const k = pos.length / 3; pos.push(l, from, z, r, from, z, r, to, z, l, to, z); tone.push(c, c, c, c); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 1)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false /* all in one plane, each piece painted over the last */, uniforms: this.u,
      vertexShader: 'attribute float aTone; varying vec3 vC; uniform vec3 uNight[6]; uniform vec3 uLight[6]; uniform float uDay; ' + fold + ' void main(){ int t=int(aTone+.5); vC=mix(uNight[t],uLight[t],uDay); gl_Position=projectionMatrix*viewMatrix*vec4(fold((modelMatrix*vec4(position,1.)).xyz),1.); }',
      fragmentShader: 'varying vec3 vC; uniform float uGain; void main(){ gl_FragColor=vec4(vC,uGain); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7.5; /* over all of the piano, under the notes */ this.mesh.visible = false;
  }
  show(gain: number, day: number) { this.mesh.visible = gain > 0.004; this.u.uGain.value = gain; this.u.uDay.value = day; }
}

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], W = 128, H = 96;
/** The twelve names side by side, once the page has its letters. */
function sheet() {
  const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); c.width = W * 12; c.height = H; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  const draw = () => { const x = c.getContext('2d')!; x.clearRect(0, 0, c.width, H); x.fillStyle = '#fff'; x.textBaseline = 'middle'; NAMES.forEach((n, i) => { x.font = '700 80px Figtree, sans-serif'; const a = x.measureText(n[0]).width; const sharp = n.length > 1 ? 34 : 0, l = W * i + (W - a - sharp) / 2; x.textAlign = 'left'; x.fillText(n[0], l, H * 0.54); if (sharp) { x.font = '700 58px Figtree, sans-serif'; x.fillText('♯', l + a, H * 0.36, sharp); } }); t.needsUpdate = true; }; draw(); void document.fonts?.load('700 80px Figtree').then(draw, () => {}); return t;
}
export class Names {
  readonly mesh: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private look: THREE.InstancedBufferAttribute; private g = new THREE.InstancedBufferGeometry(); private u = { uGain: { value: 0 }, uDay: { value: 0 }, tName: { value: null as THREE.Texture | null } }; private n = 0;
  constructor(readonly most: number) {
    this.g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]); this.at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage); this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('aAt', this.at); this.g.setAttribute('aLook', this.look);
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec4 aAt; attribute vec2 aLook; varying vec2 vU; varying float vOn; ${fold} void main(){ vOn=aLook.y; vU=vec2((aLook.x+position.x+.5)/12.,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(fold(vec3(aAt.x+position.x*aAt.w*${(W / H).toFixed(4)},aAt.y+position.y*aAt.w*${STRETCH.toFixed(4)},aAt.z)),1.); }`,
      fragmentShader: 'varying vec2 vU; varying float vOn; uniform sampler2D tName; uniform float uGain, uDay; void main(){ float a=texture2D(tName,vU).a; vec3 dark=vec3(.012,.012,.02), pale=vec3(.8,.79,.76); gl_FragColor=vec4(mix(mix(pale,dark,uDay),dark,vOn),a*uGain); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  start() { this.n = 0; }
  /** Writes a name with its lower edge there, `size` high. `on` a note or on the board. */
  write(note: number, x: number, y: number, z: number, size: number, on: boolean) { if (this.n >= this.most) return; this.at.setXYZW(this.n, x, y, z, size); this.look.setXY(this.n++, note, on ? 1 : 0); }
  show(gain: number, day: number) { this.mesh.visible = gain > 0.004 && this.n > 0; if (!this.mesh.visible) return; if (typeof document !== 'undefined') this.u.tName.value ??= sheet(); this.u.uGain.value = gain; this.u.uDay.value = day; this.g.instanceCount = this.n; this.at.needsUpdate = this.look.needsUpdate = true; }
}
/** Between and under the keys there is wood, felt and steel. While a song is being learned that is only in the way: everything but the tops of the keys goes one plain dark, so that a gap is a line. */
export function plain(keys: THREE.Object3D, tops: ReadonlySet<THREE.Material>, much: { value: number }, /** What else there is, of which only what lies under the keys counts, and the keys to tell that by. */ rest?: THREE.Object3D, caps: readonly THREE.Object3D[] = []) {
  const all: THREE.Object3D[] = []; keys.traverse(o => { all.push(o); }); if (rest) { const over = new THREE.Box3(), b = new THREE.Box3(); for (const c of caps) over.expandByObject(c); rest.updateWorldMatrix(true, true); rest.traverse(o => { if ((o as THREE.Mesh).isMesh && b.makeEmpty().expandByObject(o).intersectsBox(over.clone().expandByVector(new THREE.Vector3(0, 1, 0))) && b.max.y < over.max.y) all.push(o); }); }
  const done = new Set<THREE.Material>(tops); for (const o of all) for (const m of [(o as THREE.Mesh).material ?? []].flat()) { if (done.has(m) || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue; done.add(m); const before = m.onBeforeCompile, id = m.customProgramCacheKey(); m.customProgramCacheKey = () => `plain-${id}`;
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uPlain = much; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPlain;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.006),uPlain);\n#include <opaque_fragment>'); }; m.needsUpdate = true; } return done.size - tops.size;
}
