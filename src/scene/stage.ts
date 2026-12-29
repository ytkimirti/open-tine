// Renderer, studio light, painted backdrop and cameras.
import { ahead, quadAhead, shades } from './ahead.ts'; import * as THREE from 'three'; import { LAMP, spread } from './shade.ts'; import { KeyShade } from './keyshade.ts'; // before any material is made
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { building as tine, type Pose } from './piano.ts'; import { building as reed } from './reed/piano.ts'; import { whole } from './slices.ts';
import { slot as tineSlot } from './parts.ts'; import { slot as reedSlot } from './reed/parts.ts'; import { KEYS, REED, STRING, UPRIGHT } from '../audio/engine.ts'; import * as piano from './piano.ts'; import type { Around } from '../string/lacquer.ts'; import type { Hollow } from './hollow.ts';
import { ZONES } from '../palette.ts'; import { FLIGHT, along, flatten, flight, fling, omit, type Move } from './flight.ts'; import { AHEAD, Fall, SPEED } from './fall.ts'; import { Mood } from './looks.ts'; import type { Hall } from './hall.ts'; import { TILT } from './board.ts'; import { Held } from './held.ts'; import { GROUND } from './floor.ts'; import { isBlack } from './parts.ts'; import { Film } from './lens.ts'; import { Unseen } from './unseen.ts'; import { Pace } from './pace.ts'; import { Mirror, polish, SHEEN } from './mirror.ts'; import { PANEL, type Panel } from './panel.ts'; import { SHOTS, along as beside, path, stand, type Path } from './shots.ts'; import { direct, EMBER, FACE, frame, held, place as rail, pull, swing, TAKES, type Cut, type On, type Other, type Sharp, type Take, type V3 } from './cinema.ts'; import type { Hands, Track } from './hands.ts';

/** Lies open to the sky under a lid, black and gold. */
const GRAND = STRING && !UPRIGHT;
const slot = REED ? reedSlot : tineSlot;
/** Builds this kind of piano, piece by piece. */
export const building = (REED ? reed : tine) as unknown as typeof tine; type Piano = ReturnType<typeof piano.build>;
type View = { name: string; p: [number, number, number]; t: [number, number, number]; /** Where from on an upright screen. */ tall?: [number, number, number]; fov?: number; explode?: number; flip?: number; lift?: number; /** Follows the hands (shots.ts). */ shot?: string; /** A film of the performance (cinema.ts). */ film?: boolean };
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
  private film: Film; private sheen = new Mirror(); private odd = false; private unseen: Unseen; private pacer = new Pace(); private key: THREE.DirectionalLight; private fill: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private cyc: THREE.ShaderMaterial; private wall!: THREE.Mesh; private paper = [new THREE.Color(0x21161a), new THREE.Color(0xd9c096), new THREE.Color(0.0065, 0.0038, 0.0045)];
  private move: Move | null = null; private rise: [THREE.Object3D, number][] = []; private left = -1;
  /** The one key that stays when the rest leaves: a second piano, of which only that key is ever drawn. `apart` is how far the way there has gone, `near` how close the picture is to the metal, 0 to 1. */
  private lone: Piano | null = null; get one() { return this.lone ?? this.second(whole(building())); }
  second(p: Piano) { if (this.lone) return this.lone; if (STRING) this.gild(p, this.gilt[0].envMap!); p.setSolo(0); p.all.visible = false; this.scene.add(p.all); return this.lone = p; } get twice() { return !!this.lone; }
  apart = 0; private goal = 0; near = 0; /** Moves the single key against what stays put, world units. */ nudge = new THREE.Vector3(); /** Groups of the single key moved out of the way, world units up. */ moved: Record<string, number> = {}; readonly fall: Fall; /** The keys you hold yourself, and whether to show them. */ readonly held: Held; mine = true;
  shape = [0, 0, 0]; view = 'hero'; zones = new Float32Array(5); lights = 0; private lit = 0; /** Which light it stands in. */ readonly mood = new Mood(); coverOff = false; awake = 0; lost = false;
  fixedDpr = 0; private gilt: THREE.MeshStandardMaterial[] = []; private back = new THREE.Color(); private stale = true; private posed = ''; /** The light the picture of the plate was last taken in. */ private seen = -1;

  /** How close the camera is to keys that are being played, 0 to 1. Light, lens and keys all go by it. */ close = 0; private lamp = -1; private lampOn = false;
  /** The hands that play, their way along the keyboard, and the moment in the piece. */ private hands: Hands | null = null; private of: Track | null = null; private way: Path | null = null; private cuts: Cut[] = []; private cut = -1; private scene_ = ''; /** Who plays: he can be told where to look for in a film. */ who: { want: boolean; dry: boolean; here: number; spot: (x: number, y: number, z: number) => [number, number, number]; point: (what: 'face' | 'ember' | 'foot', out: THREE.Vector3) => boolean; mirrored: (f: () => void) => void } | null = null; /** Whether he is there, and not only his hands. */ man = false; private face = new THREE.Vector3(...FACE); private ember = new THREE.Vector3(...EMBER); private foot = new THREE.Vector3(); /** On which side the lamp stands in this take. */ private lit_ = 1; /** How much of a film this is just now: the frame, the lens and the room's haze come and go with it. */ private cine = 0; private dark = 0; private hazy = false; /** The picture goes dark before the film begins. */ private entering = false; /** The falling notes stay away in a film unless they are asked for. */ notes = false; private now = 0; private stood: { p: THREE.Vector3; t: THREE.Vector3 } | null = null; /** Called when the camera has jumped somewhere else, before the picture is taken. */ oncut = () => {}; filming = false; /** The camera is somewhere else at once: nothing glides there. */ private fresh = true;
  /** The light between the keys. */ private between: KeyShade | null = null;
  /** Lets the keys be seen from close by, with these hands on them. */
  meet(h: Hands) {
    this.hands = h; const u = h.group.scale.x, up = new THREE.Vector3(0, 1, 0).applyQuaternion(h.group.quaternion); this.sheen.lie(h.spot(0, 50, 500), up, u); this.film.unit = u; if (GRAND) this.sheen.u.uWall.value.fromArray((this.piano as unknown as { wall: [number, number] }).wall); this.fingers(); for (const m of (this.piano as unknown as { ivories: THREE.MeshStandardMaterial[] }).ivories) { h.under(m); polish(m, this.sheen); }
    this.piano.all.updateMatrixWorld(true); const k = this.between = new KeyShade(this.piano.caps, isBlack, h.group.matrixWorld, STRING ? [404, 70] : REED ? [404, 12] : [404, 26]); for (const m of (this.piano as unknown as { ivories: THREE.MeshStandardMaterial[] }).ivories) k.keys(m); h.among = m => k.among(m); k.flatten(this.piano.groups.keys); { const own = new Set<unknown>([...(this.piano as unknown as { ivories: THREE.Material[] }).ivories, ...this.piano.caps.map(c => c.material)]); this.piano.groups.keys.traverse(o => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshStandardMaterial && !own.has(m)) { own.add(m); k.under(m); } }); }
    const lift = GRAND ? { lift: 1 } : {}, fresh = Object.fromEntries(Object.entries(SHOTS).map(([k, s]) => [k, { name: s.name, p: [0, 0, 0], t: [0, 0, 0], fov: s.fov, shot: k, ...lift } as View])); Object.assign(VIEWS, { film: { name: 'Cinema', p: [0, 0, 0], t: [0, 0, 0], film: true }, ...fresh });
  }
  /** Black keys are mirrored in the white ones. */
  private fingers() { for (const c of this.piano.caps) if (isBlack(c.userData.key)) c.layers.enable(SHEEN); for (const l of [this.key, this.rim, this.fill]) { l.layers.enable(SHEEN); l.layers.enable(PANEL); } }
  private place(shot: string) { const h = this.hands!, s = stand(SHOTS[shot], this.way, this.now, this.camera.aspect < 1); return { p: new THREE.Vector3(...h.spot(...s.eye)), t: new THREE.Vector3(...h.spot(...s.look)) }; }
  /** Which shot the camera is in, if it follows the hands. */
  private get shot() { const v = VIEWS[this.view]; return !this.hands || this.goal || this.apart ? undefined : v?.shot; }
  /** A film goes on once he and his hands are there: seconds waited, or -1. */ private unready = -1; /** The screen is black. */ get unseen_() { return this.filming && this.dark === 1; }
  /** What is on in a film. */
  private get onair(): Take | null { return this.filming && !this.goal && !this.apart ? TAKES[this.cuts[this.cut]?.take] ?? null : null; }
  /** A close view of the hands was asked for: nothing but his arms belongs in it. */
  get arms() { const k = this.onair; return k ? k.who === 'arms' : this.learning || !!this.shot && this.close > 0.12; }
  /** Before anything else is worked out for a picture: moves the camera with the hands, or on with the film. True if it has jumped somewhere else. */
  lead(dt: number, t: number): boolean {
    const h = this.hands; if (!h) return false; const jump = Math.abs(t - this.now) > 0.4; this.now = t; const who = `${this.man}`; if (h.track !== this.of || who !== this.scene_) { const same = h.track === this.of; this.of = h.track; this.scene_ = who; if (!same) this.way = this.of && path(this.of); this.cuts = direct(this.of, this.way, UPRIGHT ? 'upright' : STRING ? 'grand' : REED ? 'reed' : 'tine', this.man); this.cut = -1; if (!same && this.filming) { this.unready = 0; this.dark = 1; } }
    if (this.unready >= 0 && ((this.unready += dt) > 2.5 || h.track && h.shown === 1 && (!this.man || !this.who?.want || this.who.here === 1))) this.unready = -1;
    if (this.entering && (this.dark = Math.min(1, this.dark + dt / 0.32)) === 1) { this.entering = false; this.filming = true; this.cut = -1; this.move = null; this.cine = 1; this.unready = 0; }
    if (this.filming && !this.goal && !this.apart) return this.roll_(dt, t, jump);
    const s = this.shot; if (!s) { this.stood = null; return false; } const w = this.place(s); if (this.stood) { const k = Math.min(1, dt * 2.2 + (dt > 0.3 ? 1 : 0)), dp = w.p.sub(this.stood.p).multiplyScalar(k), d = w.t.sub(this.stood.t).multiplyScalar(k); this.stood.p.add(dp); this.stood.t.add(d); if (d.lengthSq() + dp.lengthSq() > 1e-10) { this.camera.position.add(dp); this.controls.target.add(d); if (this.move) { this.move.b.add(dp); this.move.tb.add(d); } this.wake(0.2); } } else this.stood = w; return false;
  }
  /** One picture of the film: which take it is in, how far that has come, and where that puts the camera. */
  private roll_(dt: number, t: number, jump: boolean) { this.move = null;
    let i = this.cuts.length - 1; while (i > 0 && this.cuts[i].at > t) i--; const cut = i !== this.cut || jump, c = this.cuts[i], s = TAKES[c.take]; if (cut && !jump && c.soft && i === this.cut + 1 && this.stood) this.film.keep(this.renderer, c.soft); else if (cut) this.film.old = 0; this.cut = i; { const v = this.aside, now = cut || dt > 0.3; for (const [what, to, or] of [['face', this.face, FACE], ['ember', this.ember, EMBER], ['foot', this.foot, [60, -640, 440]]] as const) if (this.who?.point(what, v)) to.lerp(v, now ? 1 : 1 - Math.exp(-dt * (what === 'ember' ? 2 : 1.1))); else to.set(...or as [number, number, number]); }
    const at = this.frameOf(s, Math.max(0, (t - c.at) / Math.max(1, c.end - c.at)), t, c.other); this.camera.position.copy(at.p); this.controls.target.copy(at.t); if (Math.abs(this.camera.fov - at.f) > 1e-4) { this.camera.fov = at.f; this.camera.updateProjectionMatrix(); } if (this.pulled !== at.k) { this.pulled = at.k; this.wake(0.1); }
    if (!cut) { if (at.p.distanceToSquared(this.stood?.p ?? at.p) > 1e-12) this.wake(0.2); (this.stood ??= { p: at.p, t: at.t }).p.copy(at.p); return false; } this.shape = at.l; this.camera.lookAt(at.t); this.stood = { p: at.p, t: at.t }; this.fresh = true; this.stale = true; this.oncut(); this.wake(); return true;
  }
  private aside = new THREE.Vector3(); private pulled = 0; private spot_(x: number, y: number, z: number) { return new THREE.Vector3(...(this.who ?? this.hands!).spot(x, y, z)); }
  private frameOf(s: Take, k: number, t: number, other?: Other) {
    const w = this.way, apart = w && s.on === 'hands' && s.size !== 'works' && s.size !== 'wide' ? Math.min(1.45, Math.max(1, (beside(w, 3, t) + 235) / 465)) : 1, { eye, look, fov } = rail(s, k, this.camera.aspect < 1.25, apart > 1 ? { turn: 0, high: 1, back: false, ...other, near: (other?.near ?? 1) * apart } : other), /* hands far apart are seen from further away */
      by = (on: On): V3 => on === 'face' ? this.face.toArray().map((v, i) => v - FACE[i]) as V3 : on === 'ember' ? this.ember.toArray().map((v, i) => v - EMBER[i]) as V3 : on === 'foot' ? this.foot.toArray() as V3 : [w && on !== 'room' ? beside(w, on === 'left' ? 1 : on === 'right' ? 2 : 0, t) : 0, 0, 0], from = by(s.on), at = s.to && by(s.to), go = at ? from.map((v, i) => v + (at[i] - v) * swing(k)) : from, x = go[0], u = this.film.unit, V = THREE.Vector3; let p: THREE.Vector3, l: THREE.Vector3;
    if (s.world) { p = new V(...eye).add(this.aside.set(x * u, 0, 0)); l = new V(...look).add(this.aside); } else { p = this.spot_(eye[0] + go[0], eye[1] + go[1], eye[2] + go[2]); l = this.spot_(look[0] + go[0], look[1] + go[1], look[2] + go[2]); }
    const far = p.distanceTo(l), shake = far * (s.size === 'wide' ? 0.0011 : 0.0021); p.add(this.aside.set(held(t, 1), held(t, 2), held(t, 3)).multiplyScalar(shake * 0.5)); l.add(this.aside.set(held(t, 4), held(t, 5), held(t, 6)).multiplyScalar(shake));
    return { p, t: l, f: Math.atan(Math.tan(fov * Math.PI / 360) * frame(this.camera.aspect).high) * 360 / Math.PI, l: [0, s.parts?.[0] ?? 0, s.parts?.[1] ?? (GRAND || this.coverOff ? 1 : 0)], k: pull(k) };
  }
  /** Where something that is to be sharp is, in the room. */
  private sharp(what: Sharp | V3, out: THREE.Vector3) {
    if (typeof what !== 'string') return out.set(...(this.who ?? this.hands!).spot(...what));
    if (what === 'look') return out.copy(this.controls.target); if (what === 'face' || what === 'ember' || what === 'foot') { if (this.man && this.who?.point(what, out)) return out.set(...this.who.spot(out.x, out.y, out.z)); return out.copy(this.controls.target); }
    const h = this.hands!; if (h.shown < 0.3) return out.copy(this.controls.target); const u = this.film.unit, one = (k: 0 | 1, v: THREE.Vector3) => { h.palm(k, v); v.y -= 18 * u; v.z -= 34 * u; return v; }; if (what !== 'hands') return one(what === 'left' ? 0 : 1, out); one(0, out); const b = one(1, new THREE.Vector3()), c = this.camera.position; return out.distanceTo(c) < b.distanceTo(c) ? out.lerp(b, 0.25) : out.lerp(b, 0.75);
  }
  /** The lamp stands across the keys from the camera, so that hands are lit from beyond and their near side falls into shadow. */
  private wanted() { const d = this.camera.position.x - this.controls.target.x, u = this.film.unit * 90; return d > u ? -1 : d < -u ? 1 : this.lamp < 0 ? -1 : 1; }
  /** How far down the camera looks, 0 to 1. Seen from above, the lamp stands lower: the backs of the hands would face it and go flat. */ private steep = 0;
  private board = new THREE.Box3();
  private approach(dt: number) {
    const h = this.hands; if (!h) return; const u = this.film.unit, e = this.shape, was = this.close; const film = this.onair; if (this.board.isEmpty()) for (const c of this.piano.caps) this.board.expandByObject(c); const soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    this.close = this.apart ? 0 : (1 - soft(820, 1750, this.board.distanceToPoint(this.camera.position) / u)) * (1 - soft(130, 420, this.board.distanceToPoint(this.controls.target) / u)) * Math.max(0, 1 - 12 * Math.max(e[0], GRAND ? e[1] : 0)); if (film) this.close = film.size === 'wide' || film.size === 'works' || film.sharp === 'foot' ? 0 : 1; if (this.close < 0.004) this.close = 0; if (!was && this.close) this.fingers();
    const now = this.fresh || !was, first = !this.lampOn; this.lampOn = true; const cut = this.fresh || first; if (this.fresh) { this.odd = false; this.behindOn = -1; } this.fresh = false; const side = film ? cut ? this.lit_ = this.wanted() : this.lit_ : this.wanted(), old = this.lamp; this.lamp += (side - old) * (cut ? 1 : Math.min(1, dt * 2.4)); if (Math.abs(side - this.lamp) < 0.004) this.lamp = side; if (old !== this.lamp) this.wake(0.2); this.steep = Math.round(soft(0.45, 0.8, -this.eye.set(0, 0, -1).transformDirection(this.camera.matrixWorld).y) * 200) / 200;
    // Sharp are the hands, the nearer one a little more, or whatever stands in the middle where there are none.
    const c = this.camera, ahead = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), v = new THREE.Vector3(), s = this.shot ? SHOTS[this.shot] : undefined, d = h.shown > 0.3 ? ([0, 1] as const).filter(k => s?.hand === undefined || s.hand === k).map(k => { h.palm(k, v); v.y -= 18 * u; v.z -= 34 * u; return v.sub(c.position).dot(ahead); }).filter(x => x > 60 * u).sort((a, b) => a - b) : [], mid = v.copy(this.controls.target).sub(c.position).dot(ahead), want = d.length ? d[0] + ((d[1] ?? d[0]) - d[0]) * 0.2 : mid, f = this.film;
    f.cine = this.cine; if (film) { const [a, b] = Array.isArray(film.sharp) ? film.sharp : [film.sharp, film.sharp], z = this.sharp(a, v).sub(c.position).dot(ahead), y = a === b ? z : this.sharp(b, v).sub(c.position).dot(ahead); f.focus += (Math.max(40 * u, z + (y - z) * this.pulled) - f.focus) * (now ? 1 : Math.min(1, dt * 6)); } else f.focus += (Math.min(want, mid + 260 * u) - f.focus) * (now ? 1 : Math.min(1, dt * 5)); const open = film?.open ?? s?.open ?? 13 - 10 * this.windowed; f.open += (open - f.open) * (now ? 1 : Math.min(1, dt * 4)); f.near = this.close; f.day = this.lit;
    this.deep.u.uSun.value = 1 - this.close; h.watch(this.close, this.key.shadow.camera, this.tall);
  }

  constructor(readonly canvas: HTMLCanvasElement, readonly piano: Piano) {
    this.fall = new Fall(piano.caps, isBlack); this.held = new Held(piano.caps);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' })! /* only the finished picture is put on it, and nothing shows through */ });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; /* the soft one is gone from three.js, and asking for it makes every shader twice */ r.shadowMap.autoUpdate = false; r.setClearColor(0x120c10);
    this.envs = [this.studio(), this.studio(true)]; this.env = this.blank(); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.62;
    if (STRING) this.gild(this.piano, this.dome());
    this.key = new THREE.DirectionalLight(0xffe7c8, 2.6); this.key.position.set(-9, 17, 11); this.key.castShadow = true;
    const s = this.key.shadow; s.mapSize.set(2048, matchMedia('(pointer: coarse)').matches ? 2048 : 4096); Object.assign(s.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 4, far: 46 }); s.bias = -0.0006; s.normalBias = 0.03; s.radius = spread(22, 42);
    this.rim = new THREE.DirectionalLight(0xd0dcf2, 1.5); this.rim.position.set(10, 8, -12); this.fill = new THREE.DirectionalLight(0xffd6b8, 0.7); this.fill.position.set(12, 3, 9);
    if (STRING) this.key.color.setHex(0xfff1df);
    this.scene.add(this.key, this.key.target, this.rim, this.fill, this.piano.all, this.fall.group, this.held.group);
    this.piano.layout(1, 0, 0); this.rise = Object.values(this.piano.groups).map(g => [g, g.position.y]);
    this.cyc = this.backdrop();
    this.film = new Film(r, this.scene, this.camera, this.key);
    const inside = new Set(['strings', 'plate', 'board', 'action', 'dampers', 'harp', 'hammers', 'amp']); this.unseen = new Unseen(r, Object.entries(this.piano.groups).filter(([k]) => inside.has(k)).map(([, g]) => g)); this.film.shaped = c => this.unseen.ask(c);
    // What stands in front is drawn first, so that nothing behind it is worked out for nothing. Only a key held down has to be marked before the hands cover it.
    const tops = new Set<unknown>((this.piano as unknown as { ivories: THREE.Material[] }).ivories); this.wall.userData.front = 9; this.piano.all.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && tops.has(m)) o.userData.front = 2; else if (m?.customProgramCacheKey?.().includes('lacquer') || m?.customProgramCacheKey?.().includes('veneer')) o.userData.front = 3; });
    r.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || (this.held.on ? 0 : (a.object.userData.front ?? 5) - (b.object.userData.front ?? 5)) || a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
    this.controls = new OrbitControls(this.camera, canvas); Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 2.2, maxDistance: 75, maxPolarAngle: 1.68, zoomSpeed: 0.8 });
    this.controls.addEventListener('change', () => this.wake()); this.controls.addEventListener('start', () => { this.move = null; this.untouched = false; this.filming = this.entering = false; });
    this.renderer.info.autoReset = false; /* a picture is made in several goes, and all of them count */ canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.film.anew(); this.lit0 = ''; this.wake(); });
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
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uZone: { value: ZONES.map(c => new THREE.Color(c)) }, uE: { value: new Float32Array(5) }, uDay: { value: 0 }, uBand: { value: 0 }, uAway: { value: 0 }, /** 1 lays the wall down: the stage in hall.ts has its own. */ uLaid: { value: 0 }, uRoom: { value: new THREE.Color(1, 1, 1) }, uPaper: { value: new THREE.Color() }, uFoot: { value: new THREE.Vector2(...((this.piano as { foot?: number[] }).foot ?? [4.6, 1.6])) } }]), lights: true, side: THREE.DoubleSide,
      vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\nvarying vec2 vS; varying vec3 vW; uniform float uLaid;
        void main(){ vS=uv; vec3 objectNormal=mix(normal,vec3(0.,1.,0.),uLaid); vec3 transformedNormal=normalMatrix*objectNormal; vec4 worldPosition=modelMatrix*vec4(mix(position,vec3(position.x,${floor.toFixed(5)},30.-uv.y),uLaid),1.); vW=worldPosition.xyz; gl_Position=projectionMatrix*viewMatrix*worldPosition;\n#include <shadowmap_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nvarying vec2 vS; varying vec3 vW; uniform float uAway, uLaid; uniform vec3 uPaper, uRoom;\n${GROUND}
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ float sh=mix(1.,getShadowMask(),.85), wall=smoothstep(-13.,-24.,vW.z)*(1.-uLaid), glow=exp(-pow(length(vec2(vW.x+3.,(vW.y-2.)*1.2))/17.,2.))*wall;
          vec3 lit=ground(vS,vW.xz,fwidth(band(vS)),sh,wall,glow); lit+=(hash(gl_FragCoord.xy)-.5)*(.004+lit*.03); /* or the film would show its steps */ // without the stripes the room has no edges: the floor and the wall thin out into the grey behind them
          float end=max(max(smoothstep(12.,29.,vW.z),smoothstep(30.,58.,abs(vW.x))),smoothstep(12.,34.,vW.y))*(1.-uBand); gl_FragColor=vec4(mix(lit,uPaper,max(uAway,end))*uRoom,1.); }`,
    });
    const o = this.wall = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); return m;
  }
  /** The light the scene sees: a mix of the two rooms, made side by side and level by level, since a filtered environment is a cube with a blurrier copy of itself on every level. */
  private env!: THREE.WebGLCubeRenderTarget; private quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, air: { value: new THREE.Color(1, 1, 1) }, face: { value: 0 }, lod: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'varying vec2 u; uniform samplerCube a, b; uniform float k, lod; uniform vec3 air; uniform int face; void main(){ vec3 d=face==0?vec3(1.,-u.y,-u.x):face==1?vec3(-1.,-u.y,u.x):face==2?vec3(u.x,1.,u.y):face==3?vec3(u.x,-1.,-u.y):face==4?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.); gl_FragColor=mix(textureLod(a,d,lod),textureLod(b,d,lod),k)*vec4(air,1.); }', depthTest: false, depthWrite: false }));
  private blank() { const pm = new THREE.PMREMGenerator(this.renderer), t = pm.fromScene(new THREE.Scene(), 0, 0.1, 100, { size: STRING ? 512 : 256 }) as THREE.WebGLCubeRenderTarget; pm.dispose(); return t; }
  private blend(k: number) { const u = (this.quad.material as THREE.ShaderMaterial).uniforms, r = this.renderer, was = r.getRenderTarget(), n = this.env.texture.mipmaps!.length; u.a.value = this.envs[0]; u.b.value = this.envs[1]; u.k.value = k; for (let l = 0; l < n; l++) for (let f = 0; f < 6; f++) { u.lod.value = l; u.face.value = f; this.env.viewport.set(0, 0, this.env.width >> l, this.env.width >> l); /* or a smaller level gets no more than the corner of its picture */ r.setRenderTarget(this.env, f, l); this.quad.render(r); } r.setRenderTarget(was); }
  private lit0 = ''; private lit1 = '';
  /** The room at k = 0, and at 1 the light of the single key: from over the viewer's shoulder, with the shadow map drawn in tight around it. */
  private relight(k: number) {
    const own = (1 - k) * (1 - this.fall.aid.value), M = this.mood, A = (this.quad.material as THREE.ShaderMaterial).uniforms.air.value as THREE.Color; A.setRGB(1, 1, 1).lerp(M.air, own); const room = [k, A.r, A.g, A.b].join(); if (room !== this.lit0) { this.lit0 = room; this.blend(k); }
    const x = k && this.lone ? slot(this.lone.solo) : 0, n = this.near, near = this.close, was = this.lit1; if ((this.lit1 = [k, x, n, near, this.lamp, near * this.steep, M.turn, own, this.onair?.who].join()) === was) return; const m = (a: number, b: number) => a + (b - a) * k, s = this.key.shadow, c = s.camera, w = m(11, 3.3 - 2.2 * n), t = this.controls.target;
    this.key.target.position.set(x * k + (t.x - x) * n, m(0, 0.8) + (t.y - 0.8) * n, t.z * n); for (const l of [this.rim, this.fill]) l.target.position.set(x * k, m(0, 0.8), 0); for (const l of [this.key, this.rim, this.fill]) l.target.updateMatrixWorld();
    this.key.position.set(m(-9, x + 7.5), m(17, 11), m(11, 5.5)); if (REED) this.key.position.lerp(this.eye.set(x + 5, 8, -9), n); this.rim.position.set(m(10, x - 7), 8, m(-12, -8)); this.fill.position.set(m(12, x + 9), m(3, 2), m(9, -6)); this.rim.color.setHex(STRING ? 0xcddcf4 : 0xd0dcf2).lerp(this.tint.setHex(0xe4eaff), k).lerp(M.rim, own); this.fill.color.setHex(STRING ? 0xffe0c4 : 0xffd6b8).lerp(this.tint.setHex(0xffe2c4), k).lerp(M.fill, own); this.key.color.setHex(STRING ? 0xfff1df : 0xffe7c8).lerp(M.lamp, own); { const v = this.eye, far = this.key.position.distanceTo(this.key.target.position), e = this.lamp; this.key.position.lerp(M.from(e, near * this.steep, v).multiplyScalar(far).add(this.key.target.position), own); this.rim.position.lerp(v.set(-e * 7, 6, -9), own); this.fill.position.lerp(v.set(-e * 6, 7, 12), own); }
    Object.assign(c, { left: -w, right: w, top: m(11, 2.4 - 1.3 * n), bottom: -m(11, 2.4 - 1.3 * n), near: 4, far: m(46, 26) }); c.updateProjectionMatrix(); s.bias = m(-0.0006, -0.0004); s.normalBias = m(0.03, 0.008); s.radius = spread(2 * w, c.far - c.near); this.stale = true; if (near) this.lean(near);
  }
  /** Up close the lamp is a wide soft one, and its shadow map is drawn in around the keys. */
  private lean(k: number) {
    const h = this.hands!, u = this.film.unit, l = this.key, s = l.shadow, c = s.camera, mix = (a: number, b: number) => a + (b - a) * k, goal = new THREE.Vector3(...h.spot(0, 90, 560)), z = this.mood.from(this.lamp, k * this.steep, new THREE.Vector3()), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], v = new THREE.Vector3(), far = 1700 * u;
    for (const px of [-760, 760]) for (const py of [-60, this.onair?.who === 'man' ? 620 : 330]) for (const pz of [330, this.onair?.who === 'man' ? 1180 : 900]) { v.set(...h.spot(px, py, pz)).sub(goal); [x, y, z].forEach((a, i) => { const d = v.dot(a); b[i * 2] = Math.min(b[i * 2], d); b[i * 2 + 1] = Math.max(b[i * 2 + 1], d); }); }
    l.target.position.lerp(goal, k); l.target.updateMatrixWorld(); l.position.lerp(v.copy(goal).addScaledVector(z, far), k); Object.assign(c, { left: mix(c.left, b[0]), right: mix(c.right, b[1]), bottom: mix(c.bottom, b[2]), top: mix(c.top, b[3]), near: mix(c.near, Math.max(0.1, far - b[5] - 900 * u)), far: mix(c.far, far - b[4] + 40 * u) }); c.updateProjectionMatrix();
    s.bias = mix(s.bias, -0.0002); s.normalBias = mix(s.normalBias, 0.6 * u); s.radius = spread(Math.max(c.right - c.left, c.top - c.bottom), c.far - c.near, mix(0.055, 0.12));
  }
  private tint = new THREE.Color(); private eye = new THREE.Vector3();
  /** Whether the five stripes are painted on the floor. */ rainbow = false; private band = 0;
  setLight(name: string, now = false) { this.mood.choose(name, now); this.lights = this.mood.look.day ? 1 : 0; if (now) this.lit = this.lights; this.wake(1.5); }

  /** The whole song is in front of you: the keys below, and the board going up from them, seen from so far that every lane is upright and equally wide. */
  private roll() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, F = this.fall, { keys, level, z, front, low } = F.frame, wide = Math.max(...keys.map(k => k.w)), [a, b] = F.span, spare = Math.max(0, 29 - (b - a)) / 2, from = Math.max(0, Math.floor(a - spare)), to = Math.min(keys.length - 1, Math.ceil(b + spare)), l = keys[from].x - wide * 1.2, r = keys[to].x + wide * 1.2;
    const unit = (r - l) / w, up = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)), edge = (low - level) * up.y + (front - z) * up.z, foot = (document.querySelector('footer')?.offsetHeight ?? 88) + 12, mid = edge + (h / 2 - foot) * unit, f = 0.2, t = new THREE.Vector3((l + r) / 2, level, z).addScaledVector(up, mid);
    F.top = Math.max(1, (mid + h / 2 * unit) / up.y); F.speed = Math.max(0.77 / up.y, F.top / 6); F.named = wide / unit > 13; this.spanned = F.span.join(); return { p: new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)).multiplyScalar(h / 2 * unit / Math.tan(f * Math.PI / 360)).add(t), t, f, l: [0, 0, this.coverOff ? 1 : 0] };
  }
  private spanned = ''; /** Whether a song is being learned. */ get learning() { return this.view === 'learn' && !this.goal; }
  private target(name: string) {
    this.filming = this.entering = false; if (name === 'learn') return this.roll();
    const v = VIEWS[name]; if (v.film && this.hands) { this.filming = true; this.cine = 1; this.cut = -1; const c = this.cuts.filter(c => c.at <= this.now).pop(); return this.frameOf(TAKES[c?.take ?? 'room'], c ? (this.now - c.at) / (c.end - c.at) : 0, this.now, c?.other); } if (v.shot && this.hands) { const s = v.shot, w = this.place(s), a = this.camera.aspect, far = Math.min(1.9, Math.max(1, 1.45 / a)); return { p: w.p.sub(w.t).multiplyScalar(a < 1 ? 1 + (far - 1) * 0.5 : far).add(w.t), t: w.t, f: SHOTS[s].fov * (a < 1 ? 1.35 : 1), l: [0, 0, v.lift ?? (this.coverOff ? 1 : 0)] }; }
    const aspect = this.camera.aspect, wide = Math.min(1, aspect / 1.55), t = new THREE.Vector3(...v.t), p = new THREE.Vector3(...(aspect < 1 && v.tall || v.p)).sub(t).multiplyScalar(1 / Math.max(0.24, wide)).add(t);
    return { p, t, f: v.fov ?? 28, l: [v.explode ?? 0, v.flip ?? 0, v.lift ?? (this.coverOff ? 1 : 0)] };
  }
  /** Stand exactly where another piano's stage stands: same camera round the keyboard, same light, as much taken apart. `at` and `was` are the front edge of the white keys and the size of a millimetre, here and there. */
  take(o: Stage, at: { p: number[]; u: number }, was: { p: number[]; u: number }) {
    const k = at.u / was.u, to = (v: THREE.Vector3) => new THREE.Vector3(...v.toArray().map((x, i) => at.p[i] + (x - was.p[i]) * k)); this.move = null; this.goal = this.apart = this.near = 0; this.nudge.set(0, 0, 0); this.moved = {};
    if (!o.apart) { this.camera.position.copy(to(o.camera.position)); this.controls.target.copy(to(o.controls.target)); this.camera.fov = o.camera.fov; this.untouched = o.untouched; this.view = o.view in VIEWS ? o.view : 'hero'; this.shape = [...o.shape]; } else this.jump(o.view in VIEWS ? o.view : 'hero');
    this.camera.updateProjectionMatrix(); this.controls.update(); this.coverOff = o.coverOff; this.lights = o.lights; this.lit = o.lit; this.mood.take(o.mood); this.rainbow = o.rainbow; this.band = o.band; this.filming = o.filming; this.entering = o.entering; this.cine = o.cine; this.dark = o.dark; this.notes = o.notes; this.pacer.take(o.pacer); this.cut = -1; this.stood = null; this.fresh = true; this.reshadow();
  }
  /** Has the graphics card make ready all it needs for this, without anyone waiting. For the whole room that is what can be seen from here, its shadows, and every step from there to the screen. */
  async ready(o: THREE.Object3D = this.scene) {
    const r = this.renderer, all: THREE.Object3D[] = [], whole = o === this.scene; o[whole ? 'traverseVisible' : 'traverse'](x => { if ((x as THREE.Mesh).material) all.push(x); });
    const seen = this.film.film; await Promise.all([...(whole ? [quadAhead(r, this.env, this.quad)] : []), ahead(r, seen, this.scene, this.camera, all, this.shades), ...this.film.ahead(r, all, whole), ahead(r, seen, this.scene, this.camera, all)]);
  }
  private shades = shades();
  /** For the first pictures of this piano, which nobody sees: shows a few of its things at a time, so that no single picture takes long. */
  *parts(): Generator<void> {
    if (GRAND) (this.piano as unknown as { seen(eye: THREE.Vector3): boolean }).seen(this.camera.position);
    const all: THREE.Object3D[] = [], seen = new Set<string>(); this.scene.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) all.push(o); }); const by = all.filter(o => { const k = [(o as THREE.Mesh).material].flat().map(m => m.uuid).join(); return !seen.has(k) && seen.add(k); }); this.dug = this.parting = true;
    try { for (let k = 0; k < by.length; k += 4) { const on = new Set(by.slice(k, k + 4)); for (const o of all) o.visible = on.has(o); this.reshadow(); yield; } } finally { for (const o of all) o.visible = true; this.dug = this.parting = false; this.reshadow(); }
  }
  /** Let go of the big pictures while another piano is on the page. */
  park() { this.renderer.setPixelRatio(1); this.renderer.setSize(8, 8, false); this.film.setSize(8, 8); this.parked = true; } parked = false;
  jump(name: string) { this.view = name; this.stood = null; this.fresh = true; const v = this.target(name); this.camera.position.copy(v.p); this.controls?.target.copy(v.t); this.camera.fov = v.f; this.shape = v.l; this.camera.lookAt(v.t); this.camera.updateProjectionMatrix(); this.oncut(); this.wake(); }
  /** To one of the cameras. From a single key, the piano comes together on the way. */
  go(name: string, d = 1.9) { this.pacer.anew(); this.view = name; this.stood = null; this.untouched = true; if (VIEWS[name].film && this.hands && !this.apart) { this.goal = 0; if (!this.filming) this.entering = true; this.wake(2); return; } const v = this.target(name), back = this.apart > 0; this.goal = 0; this.glide(v.p, v.t, v.f, v.l, back ? Math.max(1.2, this.apart * FLIGHT) : d, back ? -1 : undefined); }
  /** Where the camera is, to come back to later: one of the cameras, or wherever it was moved to by hand. */
  get spot() { return { view: this.view, untouched: this.untouched, p: this.camera.position.clone(), t: this.controls.target.clone(), f: this.camera.fov, l: [...this.shape] }; }
  restore(s: Stage['spot']) { if (s.untouched) return this.go(s.view); this.filming = this.entering = false; this.pacer.anew(); this.view = s.view; this.stood = null; this.untouched = false; this.glide(s.p, s.t, s.f, s.l, 1.9); }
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
  /** The song is playing. */ running = false; /** How high the dark bars of a film are, as a share of the page. */ get bars() { return (1 - frame(this.camera.aspect).part) / 2 * this.cine; }
  get gliding() { return !!this.move || this.apart !== this.goal; }
  reshadow() { this.stale = true; this.wake(); }
  toggleCover() { this.coverOff = !this.coverOff; this.glide(this.camera.position.clone(), this.controls.target.clone(), this.camera.fov, [this.shape[0], this.shape[1], this.coverOff ? 1 : 0], 1); return this.coverOff; }
  setShape(k: number, v: number) { this.move = null; this.shape[k] = v; this.wake(); }

  untouched = true; /** The stage of the black and white light. */ hall: Hall | null = null;
  /** Finish any camera move, light change or shift at once. */
  settle() { this.fresh = true; if (this.move) this.move.t = 0.999999; this.apart = this.goal; this.lit = this.lights; this.mood.choose(this.mood.name, true); }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, own = Math.min(devicePixelRatio, 2), full = Math.min(own, w * h > 1.6e6 ? 1.5 : 2), /* a large page is drawn with fewer points, but what is made of them has every point of the screen */ dpr = this.fixedDpr || (w * h * own * own < 9e6 ? own : full), k = this.fixedDpr ? 1 : (this.pacer.scale = Math.max(this.pacer.scale, this.pacer.least = this.floor(full))) * full / dpr, a = Math.round(w * dpr * k), b = Math.round(h * dpr * k);
    this.parked = false; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.film.setSize(a, b, k < 1); this.sheen.size(a, b); this.camera.aspect = w / h; this.tall = b; this.camera.updateProjectionMatrix(); if (this.untouched && !this.move && !this.apart && !this.filming) this.jump(this.view); /* a film finds its place by itself for every picture: put there anew, it would start its shot again */ this.wake();
  }
  /** The fewest points worth looking at. A film is better sharp and shown at every second beat of a quick screen: it has no buttons that have to follow a finger. */
  private floor(full: number) { return this.filming && this.pacer.beat < 0.012 ? 0.85 : Math.min(0.8, Math.max(0.55, 1.1 / full)); }
  private tall = 900;
  /** What the last picture took, for the log (src/measure.ts). */
  get cost() { const { render: r, memory: m, programs } = this.renderer.info, p = this.pacer; return { beat: p.beat, every: p.every, scale: p.scale, take: this.filming ? this.cuts[this.cut]?.take : undefined, calls: r.calls, tris: r.triangles, programs: programs?.length ?? 0, textures: m.textures, geometries: m.geometries, w: this.canvas.width, h: this.canvas.height }; }
  /** `lone` is how the single key stands. */
  frame(dt: number, pose: Pose, lone: Pose): boolean {
    if (this.lost) return false; this.renderer.info.reset();
    if (this.move) { const m = this.move; m.t = Math.min(1, m.t + dt / m.d); const far = Math.max(m.fa / m.fb, m.fb / m.fa) > 6; let k: number; if (far) [this.camera.fov, k] = flatten(m, this.camera.position, this.controls.target); else { k = along(m, this.camera.position, this.controls.target); this.camera.fov = m.fa + (m.fb - m.fa) * k; } this.camera.updateProjectionMatrix(); this.shape = m.la.map((a, i) => a + (m.lb[i] - a) * k); if (m.t === 1) this.move = null; this.wake(); }
    if (this.apart !== this.goal) { const d = dt / FLIGHT; this.apart = this.goal ? Math.min(1, this.apart + d) : Math.max(0, this.apart - d); this.stale = true; this.wake(); } const s = this.apart, f = flight(s), one = this.lone; { const to = +this.filming, was = this.cine; this.cine += (to - this.cine) * (this.fresh ? 1 : Math.min(1, dt * 5)); if (Math.abs(to - this.cine) < 0.004) this.cine = to; const over = this.filming && this.cuts.length && this.of && this.now > this.cuts[this.cuts.length - 1].end - 3.2 && this.running; if (this.filming && this.unready >= 0) this.dark = 1; else if (!this.entering) this.dark = over ? Math.min(1, this.dark + dt / 3) : Math.max(0, this.dark - dt / 0.9); if (was !== this.cine || this.dark) this.wake(0.1); this.film.dark = this.dark; if (this.film.old > 0) { this.film.old = this.filming ? Math.max(0, this.film.old - dt / this.film.over) : 0; this.wake(0.1); } this.film.part = frame(this.camera.aspect).part; const M = this.film.haze_, u = this.film.unit, goal = this.mood.look.mist * (this.onair?.size === 'wide' ? 2 : 1); M.much += (goal - M.much) * (this.fresh ? 1 : Math.min(1, dt * 4)); M.wide = 620 * u; M.t = this.now; if (this.hands && !this.hazy) { this.hazy = true; M.at = this.hands.spot(-40, 160, 640); } } const hush = this.notes ? 1 : 1 - this.cine; this.fall.quiet = this.cine > 0.5; this.fall.gain = f.notes * still(this.shape[0]) * still(this.shape[1]) * hush;
    const learn = this.learning, C = this.controls; if (learn && !this.move && this.spanned !== this.fall.span.join()) this.go('learn', 0.8); this.fall.help = learn; if (!learn && !this.fall.aid.value) { this.fall.top = SPEED * AHEAD; this.fall.speed = SPEED; } C.enableRotate = C.enableZoom = C.enablePan = !learn; C.maxDistance = learn || this.move ? 1e5 : 75; C.maxPolarAngle = this.filming ? 3 : Math.max(1.68, Math.min(C.maxPolarAngle, C.getPolarAngle() + 1e-3));
    this.controls.minDistance = s || this.filming ? 0.2 : 2.2 - 1.3 * this.close; this.controls.update(); { const c = this.camera, d = c.position.distanceTo(C.target), near = d > 60 ? d - 40 : 0.1, end = d > 60 ? d + 60 : 200; if (Math.abs(c.near - near) > 0.01) { c.near = near; c.far = end; c.updateProjectionMatrix(); } } this.camera.updateMatrixWorld(); this.approach(dt); this.lit += (this.lights - this.lit) * Math.min(1, dt * 4); if (this.mood.step(Math.min(1, dt * 4))) this.wake(0.3); this.film.faded = this.mood.grey * (1 - this.apart); if (this.hall?.show(this.film.faded)) this.reshadow(); this.hall?.seen(this.camera.position); this.cyc.uniforms.uLaid.value = +(this.film.faded > 0.5); if (this.who) this.who.dry = this.film.faded > 0.5; if (Math.abs(this.lights - this.lit) > 0.002) this.wake();
    let moved = false; if (this.piano.all.visible = f.away < 1) {
      const [e, flip, off] = this.shape, stay = f.grow === 1 && one ? one.solo : -1; if (this.left >= 0 && this.left !== stay) this.piano.setSolo(-1); this.left = stay;
      this.piano.layout(e + (1 - e) * f.open, flip, off); this.rise.forEach(([g, y], n) => fling(g, y, n, f.away)); moved = this.piano.pose(pose, dt); if (stay >= 0) omit(this.piano.all, stay, KEYS);
    }
    if (one) { one.all.visible = s > 0; if (s > 0) { one.layout(0, 0, 1); for (const [k, y] of Object.entries(this.moved)) (one.groups as Record<string, THREE.Object3D>)[k].position.y += y; moved = one.pose(lone, dt) || moved; const w = Math.max(0.02, f.grow); one.all.scale.x = w; one.all.position.set(slot(one.solo) * (1 - w), 0, 0).add(this.nudge); one.cloth.opacity = f.light; } }
    const layout = this.shape.join() + this.nudge.toArray().join(); if (moved) { this.wake(0.3); this.stale = true; } if (layout !== this.posed) { this.posed = layout; this.stale = true; }
    if (this.fall.update(dt, this.lit, this.camera.position)) this.wake(0.1); if (this.mine && this.fall.of && this.held.update(dt, this.fall.of.heldLive, f.notes, this.lit)) this.wake(0.2);
    if (this.awake <= 0) { this.pacer.idle(dt); return false; } this.awake -= dt;
    const d = this.lit, l = f.light, u = this.cyc.uniforms, mix = (a: number, b: number) => a + (b - a) * l; u.uDay.value = d; const n = this.band += (+this.rainbow - this.band) * Math.min(1, dt * 6); if (Math.abs(+this.rainbow - n) < 0.004) this.band = +this.rainbow; u.uBand.value = this.band; for (let i = 0; i < 5; i++) u.uE.value[i] += (this.zones[i] - u.uE.value[i]) * Math.min(1, dt * 9);
    this.relight(l); if (this.between) { const k = this.between, on = s ? 0 : Math.max(0, 1 - 12 * this.shape[0]); if (on !== k.u.uKeyOn.value) { k.u.uKeyOn.value = on; this.stale = true; } if (on) { k.pose(); k.lamps([this.key, this.rim, this.fill], [LAMP + (0.12 - LAMP) * this.close, 0.2, 0.3]); } } this.wall.visible = l < 1; this.back.copy(this.paper[2]).lerp(PAPER.copy(GREY[0]).lerp(this.paper[0], this.band), l).lerp(PAPER.copy(GREY[1]).lerp(this.paper[1], this.band), d); this.scene.background = this.back; u.uAway.value = l; u.uPaper.value.copy(this.back); one?.cloth.color.setHex(0x34262a).lerp(PAPER, d);
    this.key.intensity = mix(2.5 + d * 1.1, 2.9 - d * 0.8); this.rim.intensity = mix(0.8 - d * 0.3, 1.1 - d * 0.5) * (STRING ? 1 : 0.8); this.fill.intensity = mix(0.8, 0.5) * (STRING ? 1 : 0.65); this.scene.environmentIntensity = mix(0.78 + d * 0.3, 0.8 + d * 0.12); if (REED) { this.key.intensity *= 1 - 0.72 * this.near; this.fill.intensity *= 1 - 0.6 * this.near; this.scene.environmentIntensity *= 1 - (0.62 - d * 0.3) * this.near; } /* the field in the slot shows against the dark */ this.film.glow = (0.3 - d * 0.2) * (1 - 0.55 * this.close); for (const m of this.gilt) m.envMapIntensity = 1 + d * 0.15; this.renderer.toneMappingExposure = (1.14 - d * 0.1) * (this.onair?.bright ?? 1); { const M = this.mood, c = (1 - l) * (1 - this.fall.aid.value), to = (a: number, b: number) => a + (b - a) * c, R = u.uRoom.value as THREE.Color; R.setRGB(1, 1, 1).lerp(M.room, c * (1 - 0.8 * this.band)); this.back.multiply(R); this.key.intensity = to(this.key.intensity, M.power); this.rim.intensity = to(this.rim.intensity, M.edge); this.fill.intensity = to(this.fill.intensity, M.soft); this.scene.environmentIntensity = to(this.scene.environmentIntensity, M.sky); this.film.glow = to(this.film.glow, M.glow); this.film.expose = to(1, M.expose); this.renderer.toneMappingExposure *= this.film.expose; }
    this.deep.u.uSunk.value = this.dug && !s ? Math.max(0, 1 - 12 * Math.max(this.shape[0], ...(GRAND ? [] : this.shape))) : 0;
    if (GRAND) { const m = (this.piano as unknown as { around: Around }).around.u; m.uDay.value = d; m.uWorn.value = (0.45 + 0.55 * this.film.faded) * (1 - 0.85 * this.windowed); m.uRoom.value.copy(u.uRoom.value as THREE.Color); m.uBand.value = this.band; m.uE.value = u.uE.value; m.uWhole.value = Math.max(0, 1 - this.shape[0] * 12) * (s ? 0 : 1); m.uKeyLit.value = 1.4 + 0.3 * d; m.uScreen.value = 1.4 + 0.4 * d; m.uWindow.value = 24 + 120 * (this.mood.expose - 1);
      /* A big window burns the keys out to white, leaves the inside in the shade, and he is not to burn out with them. */ const w = Math.min(1, Math.max(0, (this.mood.expose - 1) / 1.3)); if (w !== this.windowed) { this.windowed = w; this.stale = true; m.uShow.value = this.sheen.u.uShow.value = w; this.deep.u.uPit.value = w; for (const i of (this.piano as unknown as { ivories: THREE.MeshStandardMaterial[] }).ivories) i.color.setRGB(1 + 0.1 * w, 1 + 0.12 * w, 1 + 0.14 * w); } this.shaded(w); if ((this.piano as unknown as { seen(eye: THREE.Vector3): boolean }).seen(this.camera.position)) this.stale = true; }
    for (const p of [this.piano, one]) if (p) { p.pixel.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / this.tall; p.fanMat.uniforms.uGain.value = (1 - d * 0.35) * (p === one ? 1 - 0.8 * this.near : 1); }
    if (this.unseen.update(this.camera.position, !s && !this.shape[0] && !this.parting)) { this.stale = true; this.wake(0.1); }
    if (this.stale) { this.renderer.shadowMap.needsUpdate = true; this.stale = false; } this.pacer.least = this.floor(Math.min(devicePixelRatio, this.canvas.clientWidth * this.canvas.clientHeight > 1.6e6 ? 1.5 : 2)); if (this.pacer.next(dt) && !this.fixedDpr) this.resize(); this.odd = !this.odd; const both = this.pacer.beat * this.pacer.every > 0.012; /* on a fast screen what the keys mirror and the shade on them may be a picture old, and take turns */ if (both || this.odd) this.film.plain(() => this.sheen.draw(this.renderer, this.scene, this.camera, this.close)); if (both || !this.odd) this.hands?.cast(this.renderer); if (GRAND) this.behind(s ? 0 : Math.max(0, 1 - 12 * this.shape[0])); this.film.render(this.renderer); this.unseen.all(() => { this.dig(); if (GRAND) this.mirror(); }); return true;
  }
  private behindAt = new THREE.Vector3(1e9); private behindOn = -1;
  /** The board behind the keys mirrors them, the hands and him. So dim a picture may be one old: it is drawn every other time, and at once when the camera has jumped. */
  private behind(on: number) { const at = this.camera.position, jump = at.distanceTo(this.behindAt) > 0.5 || on !== this.behindOn; if (this.odd && !jump) return; this.behindAt.copy(at); this.behindOn = on; const m = (this.piano as unknown as { mirror: Panel }).mirror, draw = () => this.film.plain(() => m.draw(this.renderer, this.scene, this.camera, this.tall, this.apart ? 0 : on)); if (this.who) this.who.mirrored(draw); else draw(); }
  /** Whatever stands in the room besides the piano and the lights: the backdrop, falling notes, the single key, hands. */
  private others() { return this.scene.children.filter(o => o !== this.piano.all && !(o instanceof THREE.Light)); }
  private windowed = 0; private shade = 0; /** Takes light off his skin and clothes, 0 to 1: most off his hands, which lie right under the window, least off his face, which is bent away from it. */
  private shaded(w: number) { if (!w && !this.shade) return; this.shade = w; const him = (this.who as unknown as { group?: THREE.Object3D } | null)?.group; for (const g of [this.hands?.group, him]) g?.traverse(o => { const k = 1 - w * (g !== him ? 0.55 : o.name === 'skin' || o.name === 'hair' ? 0.15 : 0.58); for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.MeshStandardMaterial[]) if (m.color && (m.userData.shaded ?? 1) !== k) { m.color.copy(m.userData.own ??= m.color.clone()).multiplyScalar(k); m.userData.shaded = k; } }); }
  private dug = false; /** Things are shown a few at a time. */ private parting = false; private get deep() { return (this.piano as unknown as { deep: Hollow }).deep; }
  /** Takes the heights of the piano from above, once, as soon as it stands there whole. Of the grand only what lies in the case. */
  private dig() {
    if (this.dug || this.apart || this.shape.some(v => v > 0.001)) return; this.dug = true; const low = new Set(['plate', 'board', 'dampers', 'keys', 'case']), off = [...(GRAND ? Object.entries(this.piano.groups).filter(([k]) => !low.has(k)).map(([, g]) => g) : []), ...this.others()], was = off.map(o => o.visible);
    this.deep.take(this.renderer, this.scene, on => off.forEach((o, n) => { o.visible = on ? false : was[n]; })); this.deep.u.uSunk.value = 1; this.wake(0.1);
  }
  /** Lacquer mirrors what stands round it. The plate and its strings are photographed from above whenever the light in the room has changed. */
  private mirror() {
    const a = (this.piano as unknown as { around: Around }).around, d = Math.round(this.lit * 8); if (this.apart || this.shape.some(v => v > 0.001) || d === this.seen) return; if (this.seen < 0) a.veneer(this.renderer); this.seen = d;
    const keep = new Set<string>(['strings', 'plate', 'board', 'dampers']), off = [...Object.entries(this.piano.groups).filter(([k]) => !keep.has(k)).map(([, g]) => g), ...this.others()], was = off.map(o => o.visible);
    a.look(this.renderer, this.scene, on => off.forEach((o, n) => { o.visible = on ? false : was[n]; })); this.wake(0.1);
  }
}
