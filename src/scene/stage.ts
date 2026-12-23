// Renderer, studio light, painted backdrop and cameras.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { build, type Pose } from './piano.ts';
import { K, barEnd, root, slot, tip, Y, Z } from './parts.ts';
import { ZONES } from '../palette.ts';

type View = { name: string; p: [number, number, number]; t: [number, number, number]; fov?: number; explode?: number; flip?: number; lift?: number };
export const VIEWS: Record<string, View> = {
  hero: { name: 'Three-quarter', p: [-14.2, 9.2, 18.8], t: [0.2, -2.1, 0] },
  ringing: { name: 'Ringing tines', p: [-5.3, 3.5, 1.1], t: [-1.7, 2.75, -1.5], fov: 27, flip: 1, lift: 1 },
  player: { name: 'Player', p: [0, 9.6, 13.6], t: [0, 0.7, -0.6] },
  harp: { name: 'Over the harp', p: [-3.6, 9.5, 5.2], t: [-0.8, 1.4, -0.5], lift: 1 },
  tines: { name: 'Under the harp', p: [-5.4, 4.6, 7.6], t: [-1.5, 3.0, -1.4], fov: 32, flip: 1, lift: 1 },
  pickups: { name: 'Pickup line', p: [-6.9, 3.5, -3.6], t: [-2.5, 1.5, -1.1], fov: 30, lift: 1 },
  service: { name: 'Service position', p: [-11.5, 8.8, 13.5], t: [0, 1.6, -0.6], flip: 1, lift: 1 },
  exploded: { name: 'Exploded', p: [-22.5, 11.5, 27], t: [0, 2.0, 0], explode: 1 },
};
const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200); controls: OrbitControls; piano = build();
  private composer: EffectComposer; private bloom: UnrealBloomPass; private key: THREE.DirectionalLight; private fill: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private cyc: THREE.ShaderMaterial; private wall!: THREE.Mesh; private paper = [new THREE.Color(0x1c1217), new THREE.Color(0xd9c096), new THREE.Color(0.0065, 0.0038, 0.0045)];
  private move: { a: THREE.Vector3; b: THREE.Vector3; ta: THREE.Vector3; tb: THREE.Vector3; fa: number; fb: number; la: number[]; lb: number[]; t: number; d: number } | null = null;
  shape = [0, 0, 0]; view = 'hero'; zones = new Float32Array(5); lights = 0; private lit = 0; coverOff = false; awake = 0; lost = false;
  fixedDpr = 0; private back = new THREE.Color(); private stale = true; private posed = '';

  constructor(readonly canvas: HTMLCanvasElement) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0x120c10);
    this.scene.environment = this.studio(); this.scene.environmentIntensity = 0.62;
    this.key = new THREE.DirectionalLight(0xffe7c8, 2.6); this.key.position.set(-9, 17, 11); this.key.castShadow = true;
    const s = this.key.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 4, far: 46 }); s.bias = -0.0006; s.normalBias = 0.03; s.radius = 5;
    this.rim = new THREE.DirectionalLight(0x8fb6ff, 1.5); this.rim.position.set(10, 8, -12); this.fill = new THREE.DirectionalLight(0xff9a5a, 0.7); this.fill.position.set(12, 3, 9);
    this.scene.add(this.key, this.key.target, this.rim, this.fill, this.piano.all);
    this.cyc = this.backdrop();
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: new URLSearchParams(location.search).has('still') ? 0 : 4 });
    this.composer = new EffectComposer(r, target); this.composer.addPass(new RenderPass(this.scene, this.camera)); // Keep pinpoint reflections from flooding the bloom.
    this.composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float m=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*(min(m,1.45)/max(m,1e-4)),1.); }' }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.0); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.controls = new OrbitControls(this.camera, canvas); Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 2.2, maxDistance: 75, maxPolarAngle: 1.68, zoomSpeed: 0.8 });
    this.controls.addEventListener('change', () => this.wake()); this.controls.addEventListener('start', () => { this.move = null; this.untouched = false; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.wake(); });
    this.jump('hero'); this.resize();
  }
  wake(s = 0.6) { this.awake = Math.max(this.awake, s); }

  private studio() { // softboxes, baked into an environment map
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer); s.background = new THREE.Color(0x15100f);
    const panel = (c: number, i: number, w: number, h: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel(0xfff0dc, 9, 9, 3, -5, 9, 4); panel(0xffffff, 5, 1.2, 9, -11, 3, 3); panel(0xffb27a, 4, 1.4, 8, 11, 2, 5); panel(0x9dbdff, 5, 10, 1.4, 3, 7, -10); panel(0xfff4e6, 2.2, 12, 1, 0, 1.5, 13); panel(0x5a3a2c, 1.4, 30, 30, 0, -12, 0); panel(0xffffff, 6, 5, 0.6, 5, 10, 1);
    const t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
  }
  /** A cyclorama with the five zone stripes painted down the wall and across the floor. */
  private backdrop() {
    const pts: [number, number, number][] = [], R = 9, back = -15, floor = this.piano.floor; let len = 0;
    for (let i = 0; i <= 12; i++) pts.push([30 - (30 - back) * i / 12, floor, 0]);
    for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push([back - Math.sin(a) * R, floor + R - Math.cos(a) * R, 0]); }
    pts.push([back - R, floor + 44, 0]); for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); pts[i][2] = len; }
    const pos: number[] = [], uv: number[] = [], idx: number[] = []; pts.forEach(([z, y, s], i) => { for (const x of [-60, 60]) { pos.push(x, y, z); uv.push(x, s); } if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uZone: { value: ZONES.map(c => new THREE.Color(c)) }, uE: { value: new Float32Array(5) }, uDay: { value: 0 } }]), lights: true, side: THREE.DoubleSide,
      vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\nvarying vec2 vS; varying vec3 vW;
        void main(){ vS=uv; vec3 objectNormal=normal; vec3 transformedNormal=normalMatrix*normal; vec4 worldPosition=modelMatrix*vec4(position,1.); vW=worldPosition.xyz; gl_Position=projectionMatrix*viewMatrix*worldPosition;\n#include <shadowmap_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nvarying vec2 vS; varying vec3 vW; uniform vec3 uZone[5]; uniform float uE[5]; uniform float uDay;
        // Distance across the band: down the wall on the right, a wide turn under the piano, off to the left.
        float band(vec2 p){ vec2 c=vec2(-3.,37.5); float r=13.; vec2 d=p-c; if(d.x>0.&&d.y<0.) return length(d)-r; if(d.x<=0.) return -d.y-r; return d.x-r; }
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 p=vS; float d=band(p), w=1.55; float k=d/w+2.5; int i=int(floor(k)); float aa=fwidth(k);
          vec3 night=vec3(.026,.015,.018), day=vec3(.80,.66,.47); vec3 base=mix(night,day,uDay); float on=step(0.,k)*step(k,5.); vec3 z=vec3(0.); float e=0.; for(int j=0;j<5;j++) if(j==i){ z=uZone[j]; e=uE[j]; }
          float f=fract(k), edge=smoothstep(0.,aa,f)*smoothstep(0.,aa,1.-f)*on; vec3 c=mix(base,mix(z*.12,z*.86,uDay),edge); 
          float sh=mix(1.,getShadowMask(),.85); vec2 q=vW.xz-vec2(-1.,0.); float wall=smoothstep(-13.,-24.,vW.z); float pool=exp(-dot(q,q)/mix(420.,900.,wall))*mix(1.,.55,wall);
          float glow=exp(-pow(length(vec2(vW.x+3.,(vW.y-2.)*1.2))/17.,2.))*wall;
          float contact=1.-.55*exp(-pow(max(0.,length(max(abs(vW.xz)-vec2(4.6,1.6),0.))),2.)/5.)*(1.-wall);
          vec3 lit=c*(mix(.27,.62,uDay)+mix(2.1,.52,uDay)*pool*sh+mix(1.1,.35,uDay)*glow)*contact; lit+=edge*z*e*mix(.5,.12,uDay)*(.35+pool+glow);
          lit+=(hash(gl_FragCoord.xy)-.5)*.004; gl_FragColor=vec4(lit,1.); }`,
    });
    const o = this.wall = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); return m;
  }
  setLights(day: boolean) { this.lights = day ? 1 : 0; this.wake(1.5); }

  private target(name: string) {
    const v = VIEWS[name], aspect = this.camera.aspect, wide = Math.min(1, aspect / 1.55), t = new THREE.Vector3(...v.t), p = new THREE.Vector3(...v.p).sub(t).multiplyScalar(1 / Math.max(0.24, wide)).add(t);
    return { p, t, f: v.fov ?? 28, l: [v.explode ?? 0, v.flip ?? 0, v.lift ?? (this.coverOff ? 1 : 0)] };
  }
  jump(name: string) { this.view = name; const v = this.target(name); this.camera.position.copy(v.p); this.controls?.target.copy(v.t); this.camera.fov = v.f; this.shape = v.l; this.camera.lookAt(v.t); this.camera.updateProjectionMatrix(); this.wake(); }
  go(name: string, d = 1.9) { this.view = name; this.untouched = true; const v = this.target(name); this.glide(v.p, v.t, v.f, v.l, d); }
  private glide(p: THREE.Vector3, t: THREE.Vector3, f: number, l: number[], d: number) { this.move = { a: this.camera.position.clone(), b: p, ta: this.controls.target.clone(), tb: t, fa: this.camera.fov, fb: f, la: [...this.shape], lb: l, t: 0, d }; this.wake(d + 1); }
  /** Bring one key's mechanism up close, side on. */
  focusKey(i: number, d = 1.4) { const x = slot(i), narrow = Math.max(1, 1.25 / this.camera.aspect); this.glide(new THREE.Vector3(x + 9.6 * narrow, 1.9, Z(700) + 2.0), new THREE.Vector3(x, 0.5 - 0.5 * (narrow - 1), Z(645)), 22.5, [0, 0, 1], d); }
  /** Closer still, on the tine, its block and the tone bar, whatever their length. */
  focusFork(i: number, d = 1.1) {
    const from = root(i) - 128, to = Math.max(barEnd(i), tip(i) + 40) + 14, wide = (to - from) * K, a = this.camera.aspect, far = Math.max(2.8, wide * 1.32 / (0.398 * a)), t = new THREE.Vector3(slot(i), Y(104) - far * (a > 1 ? 0.082 : 0.05), Z((from + to) / 2));
    this.glide(new THREE.Vector3(0.95, 0.24, 0.24).normalize().multiplyScalar(far).add(t), t, 22.5, [0, 0, 1], d);
  }
  reshadow() { this.stale = true; this.wake(); }
  toggleCover() { this.coverOff = !this.coverOff; this.glide(this.camera.position.clone(), this.controls.target.clone(), this.camera.fov, [this.shape[0], this.shape[1], this.coverOff ? 1 : 0], 1); return this.coverOff; }
  setShape(k: number, v: number) { this.move = null; this.shape[k] = v; this.wake(); }

  private untouched = true; private slowFrames = 0; private scale = 1;
  /** Drop the render resolution a step if the machine keeps missing frames. */
  private pace(dt: number) { this.slowFrames = dt > 0.026 && dt < 0.099 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5); if (this.slowFrames > 45 && this.scale > 0.5) { this.scale *= 0.8; this.slowFrames = 0; this.resize(); } }
  /** Finish any camera move, light change or shift at once. */
  settle() { if (this.move) this.move.t = 0.999999; this.lit = this.lights; this.shifted = this.shift; this.frameShift(); }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, dpr = this.fixedDpr || Math.min(devicePixelRatio, w * h > 1.6e6 ? 1.5 : 2) * this.scale;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.tall = h * dpr; this.frameShift(); if (this.untouched && !this.move && this.piano.solo < 0) this.jump(this.view); this.wake();
  }
  /** Slide the picture left to make room for a panel, as a fraction of the width. */
  shift = 0; private shifted = 0; private tall = 900;
  private frameShift() { const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; if (Math.abs(this.shifted) > 1e-4) this.camera.setViewOffset(w, h, this.shifted * w, 0, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  /** Screen position of a drawing point on key i, for labels. */
  project(i: number, sx: number, sy: number) { const v = new THREE.Vector3(slot(i), Y(sy), Z(sx)).project(this.camera); return [(v.x + 1) / 2 * this.canvas.clientWidth, (1 - v.y) / 2 * this.canvas.clientHeight]; }
  private ray = new THREE.Raycaster(); private xy = new THREE.Vector2();
  pick(e: { clientX: number; clientY: number }) {
    const b = this.canvas.getBoundingClientRect(); this.xy.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); this.ray.setFromCamera(this.xy, this.camera);
    const h = this.ray.intersectObjects(this.piano.caps, false)[0]; if (!h) return null;
    const front = h.object.worldToLocal(h.point.clone()).z; return { key: h.object.userData.key as number, v: Math.min(1, Math.max(0.25, 0.35 + front * 0.22)) };
  }
  frame(dt: number, pose: Pose) {
    if (this.lost) return false;
    if (this.move) { const m = this.move; m.t = Math.min(1, m.t + dt / m.d); const k = ease(m.t); this.camera.position.lerpVectors(m.a, m.b, k); this.controls.target.lerpVectors(m.ta, m.tb, k); this.camera.fov = m.fa + (m.fb - m.fa) * k; this.camera.updateProjectionMatrix(); this.shape = m.la.map((a, i) => a + (m.lb[i] - a) * k); if (m.t === 1) this.move = null; this.wake(); }
    if (Math.abs(this.shift - this.shifted) > 1e-4) { const n = Math.abs(this.shift - this.shifted); this.shifted = n < 0.002 || dt === 0 ? this.shift : this.shifted + (this.shift - this.shifted) * Math.min(1, dt * 7); this.frameShift(); this.wake(); }
    this.controls.update(); this.lit += (this.lights - this.lit) * Math.min(1, dt * 4); if (Math.abs(this.lights - this.lit) > 0.002) this.wake();
    this.piano.layout(this.shape[0], this.shape[1], this.shape[2]);
    const layout = this.shape.join(); if (this.piano.pose(pose, dt)) { this.wake(0.3); this.stale = true; } if (layout !== this.posed) { this.posed = layout; this.stale = true; }
    if (this.awake <= 0) return false; this.awake -= dt;
    const d = this.lit, u = this.cyc.uniforms; u.uDay.value = d; for (let i = 0; i < 5; i++) u.uE.value[i] += (this.zones[i] - u.uE.value[i]) * Math.min(1, dt * 9);
    const solo = this.piano.solo >= 0; this.wall.visible = !solo; this.back.copy(this.paper[solo ? 0 : 2]).lerp(this.paper[1], d); this.scene.background = this.back; this.fill.position.set(12, solo ? 9 : 3, 9);
    this.key.intensity = 2.5 + d * 1.1; this.rim.intensity = 0.8 - d * 0.3; this.fill.intensity = solo ? 1.9 : 0.8; this.fill.color.setHex(solo ? 0xfff0dc : 0xff9a5a); this.scene.environmentIntensity = 0.78 + d * 0.3; this.bloom.strength = 0.3 - d * 0.2; this.piano.fanMat.uniforms.uGain.value = 1 - d * 0.35; this.renderer.toneMappingExposure = 1.14 - d * 0.1;
    this.piano.pixel.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / this.tall;
    if (this.stale) { this.renderer.shadowMap.needsUpdate = true; this.stale = false; } this.pace(dt); this.composer.render(dt); return true;
  }
}
