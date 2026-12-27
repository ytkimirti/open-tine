// Renderer, studio light, painted backdrop and cameras.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { building as tine, type Pose } from './piano.ts'; import { building as reed } from './reed/piano.ts'; import { whole } from './slices.ts';
import { slot as tineSlot } from './parts.ts'; import { slot as reedSlot } from './reed/parts.ts'; import { KEYS, REED, STRING } from '../audio/engine.ts'; import * as piano from './piano.ts'; import type { Around } from '../string/lacquer.ts'; import type { Hollow } from './hollow.ts';
import { ZONES } from '../palette.ts'; import { FLIGHT, along, flight, fling, omit, type Move } from './flight.ts'; import { Fall } from './fall.ts'; import { Held } from './held.ts'; import { GROUND } from './floor.ts'; import { isBlack } from './parts.ts';

const slot = REED ? reedSlot : tineSlot;
/** Builds this kind of piano, piece by piece. */
export const building = (REED ? reed : tine) as unknown as typeof tine; type Piano = ReturnType<typeof piano.build>;
type View = { name: string; p: [number, number, number]; t: [number, number, number]; /** Where from on an upright screen. */ tall?: [number, number, number]; fov?: number; explode?: number; flip?: number; lift?: number };
export const VIEWS: Record<string, View> = STRING ? (piano as unknown as { VIEWS: Record<string, View> }).VIEWS : REED ? {
  hero: { name: 'Three-quarter', p: [-14.3, 9.9, 19.8], t: [0.2, -1.15, 0] },
  ringing: { name: 'Ringing reeds', p: [-5.2, 2.75, 1.5], t: [-2.35, 1.25, -1.05], fov: 27, flip: 1, lift: 1 },
  player: { name: 'Player', p: [0, 10.4, 15], t: [0, 0.5, -0.4] },
  reeds: { name: 'Over the reeds', p: [-2.9, 6.2, 3.2], t: [-1.2, 1.2, -0.85], fov: 30, flip: 1, lift: 1 },
  dampers: { name: 'Behind the action', p: [-6.6, 4.5, -7.4], t: [-1.7, 1.0, -1.1], fov: 28, lift: 1 },
  speakers: { name: 'Amplifier and speakers', p: [-6.4, 6.4, 9.2], t: [-0.6, 0.7, 0], fov: 30, lift: 1 },
  service: { name: 'Lid off', p: [-10.8, 8.4, 12.8], t: [0, 0.4, -0.3], lift: 1 },
  exploded: { name: 'Exploded', p: [-22, 11.6, 27], t: [0, 2, 0], explode: 1 },
} : {
  hero: { name: 'Three-quarter', p: [-14.9, 10.9, 19.8], t: [0.2, -0.5, 0] },
  ringing: { name: 'Ringing tines', p: [-5.3, 3.5, 1.1], t: [-1.7, 2.75, -1.5], fov: 27, flip: 1, lift: 1 },
  player: { name: 'Player', p: [0, 9.6, 13.6], t: [0, 0.7, -0.6] },
  harp: { name: 'Over the harp', p: [-3.6, 9.5, 5.2], t: [-0.8, 1.4, -0.5], lift: 1 },
  tines: { name: 'Under the harp', p: [-5.4, 4.6, 7.6], t: [-1.5, 3.0, -1.4], fov: 32, flip: 1, lift: 1 },
  pickups: { name: 'Pickup line', p: [-6.9, 3.5, -3.6], t: [-2.5, 1.5, -1.1], fov: 30, lift: 1 },
  service: { name: 'Service position', p: [-11.5, 8.8, 13.5], t: [0, 1.6, -0.6], flip: 1, lift: 1 },
  exploded: { name: 'Exploded', p: [-22.5, 11.5, 27], t: [0, 2.0, 0], explode: 1 },
};

/** The room without its stripes: grey by night and by day. */
const GREY = [new THREE.Color(0x1c1c1d), new THREE.Color(0xc8c5c0)], PAPER = new THREE.Color();
/** The falling notes stay away while lids and rails move past the place they stand in: 1 at either end of a movement, 0 on the way. */
const still = (x: number) => Math.min(1, Math.max(0, 1 - x * 25, x * 10 - 9));
export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200); controls: OrbitControls;
  private composer: EffectComposer; private bloom: UnrealBloomPass; private key: THREE.DirectionalLight; private fill: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private cyc: THREE.ShaderMaterial; private wall!: THREE.Mesh; private paper = [new THREE.Color(0x21161a), new THREE.Color(0xd9c096), new THREE.Color(0.0065, 0.0038, 0.0045)];
  private move: Move | null = null; private rise: [THREE.Object3D, number][] = []; private left = -1;
  /** The one key that stays when the rest leaves: a second piano, of which only that key is ever drawn. `apart` is how far the way there has gone, `near` how close the picture is to the metal, 0 to 1. */
  private lone: Piano | null = null; get one() { return this.lone ?? this.second(whole(building())); }
  second(p: Piano) { if (this.lone) return this.lone; if (STRING) this.gild(p, this.gilt[0].envMap!); p.setSolo(0); p.all.visible = false; this.scene.add(p.all); return this.lone = p; } get twice() { return !!this.lone; }
  apart = 0; private goal = 0; near = 0; /** Moves the single key against what stays put, world units. */ nudge = new THREE.Vector3(); /** Groups of the single key moved out of the way, world units up. */ moved: Record<string, number> = {}; readonly fall: Fall; /** The keys you hold yourself, and whether to show them. */ readonly held: Held; mine = true;
  shape = [0, 0, 0]; view = 'hero'; zones = new Float32Array(5); lights = 0; private lit = 0; coverOff = false; awake = 0; lost = false;
  fixedDpr = 0; private gilt: THREE.MeshStandardMaterial[] = []; private back = new THREE.Color(); private stale = true; private posed = ''; /** The light the picture of the plate was last taken in. */ private seen = -1;

  constructor(readonly canvas: HTMLCanvasElement, readonly piano: Piano) {
    this.fall = new Fall(piano.caps, isBlack); this.held = new Held(piano.caps);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; /* the soft one is gone from three.js, and asking for it makes every shader twice */ r.shadowMap.autoUpdate = false; r.setClearColor(0x120c10);
    this.envs = [this.studio(), this.studio(true)]; this.env = this.blank(); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.62;
    if (STRING) this.gild(this.piano, this.dome());
    this.key = new THREE.DirectionalLight(0xffe7c8, 2.6); this.key.position.set(-9, 17, 11); this.key.castShadow = true;
    const s = this.key.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 4, far: 46 }); s.bias = -0.0006; s.normalBias = 0.03; s.radius = 5;
    this.rim = new THREE.DirectionalLight(0xd0dcf2, 1.5); this.rim.position.set(10, 8, -12); this.fill = new THREE.DirectionalLight(0xffd6b8, 0.7); this.fill.position.set(12, 3, 9);
    if (STRING) this.key.color.setHex(0xfff1df);
    this.scene.add(this.key, this.key.target, this.rim, this.fill, this.piano.all, this.fall.group, this.held.group);
    this.piano.layout(1, 0, 0); this.rise = Object.values(this.piano.groups).map(g => [g, g.position.y]);
    this.cyc = this.backdrop();
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, stencilBuffer: true, samples: new URLSearchParams(location.search).has('still') ? 0 : 4 });
    this.composer = new EffectComposer(r, target); this.composer.addPass(new RenderPass(this.scene, this.camera)); // Keep pinpoint reflections, and points darker than black, from flooding the bloom.
    this.composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=max(texture2D(tDiffuse,u).rgb,0.); if(!(c.r+c.g+c.b<1e5)) c=vec3(0.); float m=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*(min(m,1.45)/max(m,1e-4)),1.); }' }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.0); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.controls = new OrbitControls(this.camera, canvas); Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 2.2, maxDistance: 75, maxPolarAngle: 1.68, zoomSpeed: 0.8 });
    this.controls.addEventListener('change', () => this.wake()); this.controls.addEventListener('start', () => { this.move = null; this.untouched = false; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.lit0 = -1; this.wake(); });
    this.jump('hero'); this.resize();
  }
  wake(s = 0.6) { this.awake = Math.max(this.awake, s); }

  private envs: THREE.Texture[] = [];
  private gild(p: Piano, sky: THREE.Texture) { for (const m of (p as unknown as { gilt: THREE.MeshStandardMaterial[] }).gilt) { m.envMap = sky; this.gilt.push(m); } }
  /** What only the bronze of the grand sees: a wide warm ceiling that falls off to a dark horizon, with a soft lamp behind each place people look from. Metal is nothing but what it reflects. */
  private dome() {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 64, 40), p = g.attributes.position, c = new Float32Array(p.count * 3), d = new THREE.Vector3(), lamp = (x: number, y: number, z: number, k: number, n: number) => k * Math.max(0, d.dot(new THREE.Vector3(x, y, z).normalize())) ** n;
    for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const v = 0.07 + 0.55 * Math.max(0, d.y) ** 2.4 + lamp(-0.3, 1, -0.24, 0.62, 16) + lamp(-0.55, 0.62, 0.72, 0.35, 5) + lamp(-0.62, 0.55, 0.66, 1.7, 50) + lamp(0.3, 0.5, -0.85, 0.35, 5) + lamp(0.3, 0.42, -0.85, 0.9, 50) + lamp(0.1, 0.12, 1, 0.4, 8); c.set([v, v * 0.965, v * 0.89], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const pm = new THREE.PMREMGenerator(this.renderer), t = pm.fromScene(s).texture; pm.dispose(); g.dispose(); return t;
  }
  private studio(close = false) { // softboxes, baked into an environment map; the single key gets big ones on the viewer's side
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer); s.background = new THREE.Color(0x15100f);
    const panel = (c: number, i: number, w: number, h: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    if (close) { s.background = new THREE.Color(0x24211f); panel(0xfff8f0, 1.5, 12, 9, 12, -1, 0); panel(0xfff8f0, 3.4, 8, 5, 10, 8, -4); panel(0xffffff, 5, 1, 8, 9, 4, 8); panel(0xfff6ea, 3.6, 9, 6, 1, 11, 1); panel(0xf0f3fb, 3.4, 10, 2.2, -11, 6, -2); panel(0xffffff, 6, 7, 0.5, -4, 9, 6); panel(0x5a5250, 1.2, 30, 30, 0, -9, 0); } else if (STRING) { // a grand is black and gold: plain white boxes, high ones for the lid and the plate, low ones for the sides
    s.background = new THREE.Color(0x1a1a1b); panel(0xfff6ea, 8, 9, 3, -5, 9, 4); panel(0xffffff, 4, 1.4, 9, -11, 3, 3); panel(0xfff2e2, 3.6, 3, 8, 11, 2, 5); panel(0xf6f7fb, 3.6, 13, 2.8, 1, 9.6, -10); panel(0xf4f6fa, 3, 4, 6, 10, 1.5, -8); panel(0xfffaf4, 2.2, 12, 1.4, 0, 1.5, 13); panel(0x6a6663, 1.2, 30, 30, 0, -12, 0); panel(0xffffff, 6, 6, 1, 5, 10, 1); panel(0xfff8ee, 0.35, 16, 16, 0, 15, 0.1); } else {
    panel(0xfff0dc, 9, 9, 3, -5, 9, 4); panel(0xffffff, 5, 1.2, 9, -11, 3, 3); panel(0xffd6b4, 4, 1.4, 8, 11, 2, 5); panel(0xe2e9f6, 4, 10, 1.4, 3, 7, -10); panel(0xfff4e6, 2.2, 12, 1, 0, 1.5, 13); panel(0x5a3a2c, 1.4, 30, 30, 0, -12, 0); panel(0xffffff, 6, 5, 0.6, 5, 10, 1); }
    const t = pm.fromScene(s, STRING ? 0.008 : 0.02, 0.1, 100, { size: STRING ? 512 : 256 }).texture; pm.dispose(); return t;
  }
  /** A cyclorama, plain or with the five zone stripes painted down the wall and across the floor. */
  private backdrop() {
    const pts: [number, number, number][] = [], R = 9, back = -15, floor = this.piano.floor; let len = 0;
    for (let i = 0; i <= 12; i++) pts.push([30 - (30 - back) * i / 12, floor, 0]);
    for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push([back - Math.sin(a) * R, floor + R - Math.cos(a) * R, 0]); }
    pts.push([back - R, floor + 44, 0]); for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); pts[i][2] = len; }
    const pos: number[] = [], uv: number[] = [], idx: number[] = []; pts.forEach(([z, y, s], i) => { for (const x of [-60, 60]) { pos.push(x, y, z); uv.push(x, s); } if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uZone: { value: ZONES.map(c => new THREE.Color(c)) }, uE: { value: new Float32Array(5) }, uDay: { value: 0 }, uBand: { value: 0 }, uAway: { value: 0 }, uPaper: { value: new THREE.Color() }, uFoot: { value: new THREE.Vector2(...((this.piano as { foot?: number[] }).foot ?? [4.6, 1.6])) } }]), lights: true, side: THREE.DoubleSide,
      vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\nvarying vec2 vS; varying vec3 vW;
        void main(){ vS=uv; vec3 objectNormal=normal; vec3 transformedNormal=normalMatrix*normal; vec4 worldPosition=modelMatrix*vec4(position,1.); vW=worldPosition.xyz; gl_Position=projectionMatrix*viewMatrix*worldPosition;\n#include <shadowmap_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nvarying vec2 vS; varying vec3 vW; uniform float uAway; uniform vec3 uPaper;\n${GROUND}
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ float sh=mix(1.,getShadowMask(),.85), wall=smoothstep(-13.,-24.,vW.z), glow=exp(-pow(length(vec2(vW.x+3.,(vW.y-2.)*1.2))/17.,2.))*wall;
          vec3 lit=ground(vS,vW.xz,fwidth(band(vS)),sh,wall,glow); lit+=(hash(gl_FragCoord.xy)-.5)*.004; // without the stripes the room has no edges: the floor and the wall thin out into the grey behind them
          float end=max(max(smoothstep(12.,29.,vW.z),smoothstep(30.,58.,abs(vW.x))),smoothstep(12.,34.,vW.y))*(1.-uBand); gl_FragColor=vec4(mix(lit,uPaper,max(uAway,end)),1.); }`,
    });
    const o = this.wall = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); return m;
  }
  /** The light the scene sees: a mix of the two rooms, made side by side and level by level, since a filtered environment is a cube with a blurrier copy of itself on every level. */
  private env!: THREE.WebGLCubeRenderTarget; private quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, face: { value: 0 }, lod: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'varying vec2 u; uniform samplerCube a, b; uniform float k, lod; uniform int face; void main(){ vec3 d=face==0?vec3(1.,-u.y,-u.x):face==1?vec3(-1.,-u.y,u.x):face==2?vec3(u.x,1.,u.y):face==3?vec3(u.x,-1.,-u.y):face==4?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.); gl_FragColor=mix(textureLod(a,d,lod),textureLod(b,d,lod),k); }', depthTest: false, depthWrite: false }));
  private blank() { const pm = new THREE.PMREMGenerator(this.renderer), t = pm.fromScene(new THREE.Scene(), 0, 0.1, 100, { size: STRING ? 512 : 256 }) as THREE.WebGLCubeRenderTarget; pm.dispose(); return t; }
  private blend(k: number) { const u = (this.quad.material as THREE.ShaderMaterial).uniforms, r = this.renderer, was = r.getRenderTarget(), n = this.env.texture.mipmaps!.length; u.a.value = this.envs[0]; u.b.value = this.envs[1]; u.k.value = k; for (let l = 0; l < n; l++) for (let f = 0; f < 6; f++) { u.lod.value = l; u.face.value = f; r.setRenderTarget(this.env, f, l); this.quad.render(r); } r.setRenderTarget(was); }
  private lit0 = -1; private lit1 = '';
  /** The room at k = 0, and at 1 the light of the single key: from over the viewer's shoulder, with the shadow map drawn in tight around it. */
  private relight(k: number) {
    if (k !== this.lit0) { this.lit0 = k; this.blend(k); }
    const x = k && this.lone ? slot(this.lone.solo) : 0, n = this.near, was = this.lit1; if ((this.lit1 = [k, x, n].join()) === was) return; const m = (a: number, b: number) => a + (b - a) * k, s = this.key.shadow, c = s.camera, w = m(11, 3.3 - 2.2 * n), t = this.controls.target;
    this.key.target.position.set(x * k + (t.x - x) * n, m(0, 0.8) + (t.y - 0.8) * n, t.z * n); for (const l of [this.rim, this.fill]) l.target.position.set(x * k, m(0, 0.8), 0); for (const l of [this.key, this.rim, this.fill]) l.target.updateMatrixWorld();
    this.key.position.set(m(-9, x + 7.5), m(17, 11), m(11, 5.5)); if (REED) this.key.position.lerp(this.eye.set(x + 5, 8, -9), n); this.rim.position.set(m(10, x - 7), 8, m(-12, -8)); this.fill.position.set(m(12, x + 9), m(3, 2), m(9, -6)); this.rim.color.setHex(STRING ? 0xcddcf4 : 0xd0dcf2).lerp(this.tint.setHex(0xe4eaff), k); this.fill.color.setHex(STRING ? 0xffe0c4 : 0xffd6b8).lerp(this.tint.setHex(0xffe2c4), k);
    Object.assign(c, { left: -w, right: w, top: m(11, 2.4 - 1.3 * n), bottom: -m(11, 2.4 - 1.3 * n), near: 4, far: m(46, 26) }); c.updateProjectionMatrix(); s.bias = m(-0.0006, -0.0004); s.normalBias = m(0.03, 0.008); s.radius = m(5, 4); this.stale = true;
  }
  private tint = new THREE.Color(); private eye = new THREE.Vector3();
  /** Whether the five stripes are painted on the floor. */ rainbow = false; private band = 0;
  setLights(day: boolean) { this.lights = day ? 1 : 0; this.wake(1.5); }

  private target(name: string) {
    const v = VIEWS[name], aspect = this.camera.aspect, wide = Math.min(1, aspect / 1.55), t = new THREE.Vector3(...v.t), p = new THREE.Vector3(...(aspect < 1 && v.tall || v.p)).sub(t).multiplyScalar(1 / Math.max(0.24, wide)).add(t);
    return { p, t, f: v.fov ?? 28, l: [v.explode ?? 0, v.flip ?? 0, v.lift ?? (this.coverOff ? 1 : 0)] };
  }
  /** Stand exactly where another piano's stage stands: same camera round the keyboard, same light, as much taken apart. `at` and `was` are the front edge of the white keys and the size of a millimetre, here and there. */
  take(o: Stage, at: { p: number[]; u: number }, was: { p: number[]; u: number }) {
    const k = at.u / was.u, to = (v: THREE.Vector3) => new THREE.Vector3(...v.toArray().map((x, i) => at.p[i] + (x - was.p[i]) * k)); this.move = null; this.goal = this.apart = this.near = 0; this.nudge.set(0, 0, 0); this.moved = {};
    if (!o.apart) { this.camera.position.copy(to(o.camera.position)); this.controls.target.copy(to(o.controls.target)); this.camera.fov = o.camera.fov; this.untouched = o.untouched; this.view = o.view in VIEWS ? o.view : 'hero'; this.shape = [...o.shape]; } else this.jump(o.view in VIEWS ? o.view : 'hero');
    this.camera.updateProjectionMatrix(); this.controls.update(); this.coverOff = o.coverOff; this.lights = o.lights; this.lit = o.lit; this.rainbow = o.rainbow; this.band = o.band; this.reshadow();
  }
  /** Has the graphics card make ready all it needs for this, without anyone waiting: the shaders for the picture the light and the glow are added to. */
  async ready(o: THREE.Object3D = this.scene) { const r = this.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.composer.readBuffer); const w = r.compileAsync(o, this.camera, this.scene); r.setRenderTarget(was); await w; }
  /** For the first pictures of this piano, which nobody sees: shows a few of its things at a time, so that no single picture takes long. */
  *parts(): Generator<void> {
    if (STRING) (this.piano as unknown as { seen(eye: THREE.Vector3): boolean }).seen(this.camera.position);
    const all: THREE.Object3D[] = [], seen = new Set<string>(); this.scene.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) all.push(o); }); const by = all.filter(o => { const k = [(o as THREE.Mesh).material].flat().map(m => m.uuid).join(); return !seen.has(k) && seen.add(k); }); this.dug = true;
    try { for (let k = 0; k < by.length; k += 4) { const on = new Set(by.slice(k, k + 4)); for (const o of all) o.visible = on.has(o); this.reshadow(); yield; } } finally { for (const o of all) o.visible = true; this.dug = false; this.reshadow(); }
  }
  /** Let go of the big pictures while another piano is on the page. */
  park() { this.renderer.setPixelRatio(1); this.renderer.setSize(8, 8, false); this.composer.setPixelRatio(1); this.composer.setSize(8, 8); this.parked = true; } parked = false;
  jump(name: string) { this.view = name; const v = this.target(name); this.camera.position.copy(v.p); this.controls?.target.copy(v.t); this.camera.fov = v.f; this.shape = v.l; this.camera.lookAt(v.t); this.camera.updateProjectionMatrix(); this.wake(); }
  /** To one of the cameras. From a single key, the piano comes together on the way. */
  go(name: string, d = 1.9) { this.view = name; this.untouched = true; const v = this.target(name), back = this.apart > 0; this.goal = 0; this.glide(v.p, v.t, v.f, v.l, back ? Math.max(1.2, this.apart * FLIGHT) : d, back ? -1 : undefined); }
  /** Where the camera is, to come back to later: one of the cameras, or wherever it was moved to by hand. */
  get spot() { return { view: this.view, untouched: this.untouched, p: this.camera.position.clone(), t: this.controls.target.clone(), f: this.camera.fov, l: [...this.shape] }; }
  restore(s: Stage['spot']) { if (s.untouched) return this.go(s.view); this.view = s.view; this.untouched = false; this.glide(s.p, s.t, s.f, s.l, 1.9); }
  /** Bring out key i. The camera is sent along with `focus`. */
  open(i: number) { if (this.one.solo !== i) this.one.setSolo(i); this.goal = 1; this.reshadow(); }
  private glide(p: THREE.Vector3, t: THREE.Vector3, f: number, l: number[], d: number, way?: number) { this.move = { a: this.camera.position.clone(), b: p, ta: this.controls.target.clone(), tb: t, fa: this.camera.fov, fb: f, la: [...this.shape], lb: l, t: 0, d, way }; this.wake(d + 1); }
  /** Frame a set of points, given relative to key i, from a direction, inside a clear part of the picture (pixels from each edge). */
  focus(i: number, pts: THREE.Vector3[], from: THREE.Vector3, clear: { l: number; r: number; t: number; b: number }, d = 1.2) {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, cam = new THREE.PerspectiveCamera(22.5, w / h, 0.1, 200), t = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), dir = from.clone().normalize(), at = new THREE.Vector3(slot(i), 0, 0), v = new THREE.Vector3(), tan = Math.tan(22.5 * Math.PI / 360); let far = 6; t.add(at);
    for (let n = 0; n < 12; n++) {
      cam.position.copy(dir).multiplyScalar(far).add(t); cam.lookAt(t); cam.updateMatrixWorld(); const b = new THREE.Box2(); for (const p of pts) { v.copy(p).add(at).project(cam); b.expandByPoint(new THREE.Vector2((v.x + 1) / 2 * w, (1 - v.y) / 2 * h)); }
      const k = Math.max((b.max.x - b.min.x) / (w - clear.l - clear.r), (b.max.y - b.min.y) / (h - clear.t - clear.b)), px = 2 * tan * far / h, dx = (b.min.x + b.max.x) / 2 - (clear.l + w - clear.r) / 2, dy = (b.min.y + b.max.y) / 2 - (clear.t + h - clear.b) / 2;
      t.addScaledVector(v.setFromMatrixColumn(cam.matrixWorld, 0), dx * px).addScaledVector(v.setFromMatrixColumn(cam.matrixWorld, 1), -dy * px); far *= 1 + (k - 1) * 0.9;
    }
    const way = this.apart < 1 ? 1 : 0; this.glide(dir.multiplyScalar(far).add(t), t, 22.5, [...this.shape], way ? Math.max(1.2, (1 - this.apart) * FLIGHT) : d, way);
  }
  /** Step sideways with the picture unchanged, from one key to another. */
  follow(d: THREE.Vector3) { this.camera.position.add(d); this.controls.target.add(d); if (this.move) for (const v of [this.move.a, this.move.b, this.move.ta, this.move.tb]) v.add(d); this.controls.update(); this.stale = true; this.wake(); }
  get gliding() { return !!this.move || this.apart !== this.goal; }
  reshadow() { this.stale = true; this.wake(); }
  toggleCover() { this.coverOff = !this.coverOff; this.glide(this.camera.position.clone(), this.controls.target.clone(), this.camera.fov, [this.shape[0], this.shape[1], this.coverOff ? 1 : 0], 1); return this.coverOff; }
  setShape(k: number, v: number) { this.move = null; this.shape[k] = v; this.wake(); }

  untouched = true; private slowFrames = 0; private scale = 1;
  /** Drop the render resolution a step if the machine keeps missing frames. */
  private pace(dt: number) { this.slowFrames = dt > 0.026 && dt < 0.099 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5); if (this.slowFrames > 45 && this.scale > 0.5) { this.scale *= 0.8; this.slowFrames = 0; this.resize(); } }
  /** Finish any camera move, light change or shift at once. */
  settle() { if (this.move) this.move.t = 0.999999; this.apart = this.goal; this.lit = this.lights; }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, dpr = this.fixedDpr || Math.min(devicePixelRatio, w * h > 1.6e6 ? 1.5 : 2) * this.scale;
    this.parked = false; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.tall = h * dpr; this.camera.updateProjectionMatrix(); if (this.untouched && !this.move && !this.apart) this.jump(this.view); this.wake();
  }
  private tall = 900;
  private ray = (() => { const r = new THREE.Raycaster(); r.layers.enableAll(); return r; })(); private xy = new THREE.Vector2();
  pick(e: { clientX: number; clientY: number }) {
    const b = this.canvas.getBoundingClientRect(); this.xy.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); this.ray.setFromCamera(this.xy, this.camera);
    const h = this.ray.intersectObjects((this.apart > 0.5 ? this.one : this.piano).caps.filter(c => c.visible), false)[0]; if (!h) return null;
    const front = h.object.worldToLocal(h.point.clone()).z; return { key: h.object.userData.key as number, v: Math.min(1, Math.max(0.25, 0.35 + front * 0.22)) };
  }
  /** `lone` is how the single key stands. */
  frame(dt: number, pose: Pose, lone: Pose) {
    if (this.lost) return false;
    if (this.move) { const m = this.move; m.t = Math.min(1, m.t + dt / m.d); const k = along(m, this.camera.position, this.controls.target); this.camera.fov = m.fa + (m.fb - m.fa) * k; this.camera.updateProjectionMatrix(); this.shape = m.la.map((a, i) => a + (m.lb[i] - a) * k); if (m.t === 1) this.move = null; this.wake(); }
    if (this.apart !== this.goal) { const d = dt / FLIGHT; this.apart = this.goal ? Math.min(1, this.apart + d) : Math.max(0, this.apart - d); this.stale = true; this.wake(); } const s = this.apart, f = flight(s), one = this.lone; this.fall.gain = f.notes * still(this.shape[0]) * still(this.shape[1]);
    this.controls.minDistance = s ? 0.2 : 2.2; this.controls.update(); this.lit += (this.lights - this.lit) * Math.min(1, dt * 4); if (Math.abs(this.lights - this.lit) > 0.002) this.wake();
    let moved = false; if (this.piano.all.visible = f.away < 1) {
      const [e, flip, off] = this.shape, stay = f.grow === 1 && one ? one.solo : -1; if (this.left >= 0 && this.left !== stay) this.piano.setSolo(-1); this.left = stay;
      this.piano.layout(e + (1 - e) * f.open, flip, off); this.rise.forEach(([g, y], n) => fling(g, y, n, f.away)); moved = this.piano.pose(pose, dt); if (stay >= 0) omit(this.piano.all, stay, KEYS);
    }
    if (one) { one.all.visible = s > 0; if (s > 0) { one.layout(0, 0, 1); for (const [k, y] of Object.entries(this.moved)) (one.groups as Record<string, THREE.Object3D>)[k].position.y += y; moved = one.pose(lone, dt) || moved; const w = Math.max(0.02, f.grow); one.all.scale.x = w; one.all.position.set(slot(one.solo) * (1 - w), 0, 0).add(this.nudge); one.cloth.opacity = f.light; } }
    const layout = this.shape.join() + this.nudge.toArray().join(); if (moved) { this.wake(0.3); this.stale = true; } if (layout !== this.posed) { this.posed = layout; this.stale = true; }
    if (this.fall.update(dt, this.lit, this.camera.position)) this.wake(0.1); if (this.mine && this.fall.of && this.held.update(dt, this.fall.of.heldLive, f.notes, this.lit)) this.wake(0.2);
    if (this.awake <= 0) return false; this.awake -= dt;
    const d = this.lit, l = f.light, u = this.cyc.uniforms, mix = (a: number, b: number) => a + (b - a) * l; u.uDay.value = d; const n = this.band += (+this.rainbow - this.band) * Math.min(1, dt * 6); if (Math.abs(+this.rainbow - n) < 0.004) this.band = +this.rainbow; u.uBand.value = this.band; for (let i = 0; i < 5; i++) u.uE.value[i] += (this.zones[i] - u.uE.value[i]) * Math.min(1, dt * 9);
    this.relight(l); this.wall.visible = l < 1; this.back.copy(this.paper[2]).lerp(PAPER.copy(GREY[0]).lerp(this.paper[0], this.band), l).lerp(PAPER.copy(GREY[1]).lerp(this.paper[1], this.band), d); this.scene.background = this.back; u.uAway.value = l; u.uPaper.value.copy(this.back); one?.cloth.color.setHex(0x34262a).lerp(PAPER, d);
    this.key.intensity = mix(2.5 + d * 1.1, 2.9 - d * 0.8); this.rim.intensity = mix(0.8 - d * 0.3, 1.1 - d * 0.5) * (STRING ? 1 : 0.8); this.fill.intensity = mix(0.8, 0.5) * (STRING ? 1 : 0.65); this.scene.environmentIntensity = mix(0.78 + d * 0.3, 0.8 + d * 0.12); if (REED) { this.key.intensity *= 1 - 0.72 * this.near; this.fill.intensity *= 1 - 0.6 * this.near; this.scene.environmentIntensity *= 1 - (0.62 - d * 0.3) * this.near; } /* the field in the slot shows against the dark */ this.bloom.strength = 0.3 - d * 0.2; for (const m of this.gilt) m.envMapIntensity = 1 + d * 0.15; this.renderer.toneMappingExposure = 1.14 - d * 0.1;
    this.deep.u.uSunk.value = this.dug && !s ? Math.max(0, 1 - 12 * Math.max(this.shape[0], ...(STRING ? [] : this.shape))) : 0;
    if (STRING) { const m = (this.piano as unknown as { around: Around }).around.u; m.uDay.value = d; m.uBand.value = this.band; m.uE.value = u.uE.value; m.uWhole.value = Math.max(0, 1 - this.shape[0] * 12) * (s ? 0 : 1); m.uKeyLit.value = 1.4 + 0.3 * d; m.uScreen.value = 1.4 + 0.4 * d; if ((this.piano as unknown as { seen(eye: THREE.Vector3): boolean }).seen(this.camera.position)) this.stale = true; }
    for (const p of [this.piano, one]) if (p) { p.pixel.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / this.tall; p.fanMat.uniforms.uGain.value = (1 - d * 0.35) * (p === one ? 1 - 0.8 * this.near : 1); }
    if (this.stale) { this.renderer.shadowMap.needsUpdate = true; this.stale = false; } this.pace(dt); this.composer.render(dt); this.dig(); if (STRING) this.mirror(); return true;
  }
  /** Whatever stands in the room besides the piano and the lights: the backdrop, falling notes, the single key, hands. */
  private others() { return this.scene.children.filter(o => o !== this.piano.all && !(o instanceof THREE.Light)); }
  private dug = false; private get deep() { return (this.piano as unknown as { deep: Hollow }).deep; }
  /** Takes the heights of the piano from above, once, as soon as it stands there whole. Of the grand only what lies in the case. */
  private dig() {
    if (this.dug || this.apart || this.shape.some(v => v > 0.001)) return; this.dug = true; const low = new Set(['plate', 'board', 'dampers', 'keys', 'case']), off = [...(STRING ? Object.entries(this.piano.groups).filter(([k]) => !low.has(k)).map(([, g]) => g) : []), ...this.others()], was = off.map(o => o.visible);
    this.deep.take(this.renderer, this.scene, on => off.forEach((o, n) => { o.visible = on ? false : was[n]; })); this.deep.u.uSunk.value = 1; this.wake(0.1);
  }
  /** Lacquer mirrors what stands round it. The plate and its strings are photographed from above whenever the light in the room has changed. */
  private mirror() {
    const a = (this.piano as unknown as { around: Around }).around, d = Math.round(this.lit * 8); if (this.apart || this.shape.some(v => v > 0.001) || d === this.seen) return; if (this.seen < 0) a.veneer(this.renderer); this.seen = d;
    const keep = new Set<string>(['strings', 'plate', 'board', 'dampers']), off = [...Object.entries(this.piano.groups).filter(([k]) => !keep.has(k)).map(([, g]) => g), ...this.others()], was = off.map(o => o.visible);
    a.look(this.renderer, this.scene, on => off.forEach((o, n) => { o.visible = on ? false : was[n]; })); this.wake(0.1);
  }
}
