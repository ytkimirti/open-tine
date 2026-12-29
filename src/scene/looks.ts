// The lights to choose from. Each is the same near and far: where the big lamp stands, the two that help it, what the room gives back, and how dark it is.
import * as THREE from 'three'; import type { Wash } from './club.ts';
export type Look = { name: string; say: string; /** Where the lamp stands from the keys. The first number counts away from the camera, for one that goes round to the far side of the hands. */ from: [number, number, number]; round?: boolean;
  lamp: number; power: number; /** From behind, */ rim: number; edge: number; /** and into the shadows. */ fill: number; soft: number; /** What shiny things mirror, and its colour. */ sky: number; air: number; /** The colour and brightness of the room. */ room: number; lit: number; glow: number; /** How much the haze of a film shows of the lamp. */ mist: number; day?: boolean; /** How much longer the picture is exposed: whites turn white, and the corners stay as light as the middle. */ expose?: number; /** A black and white picture, taken on the stage of hall.ts. */ grey?: boolean; /** It stands in the jazz club of club.ts, lit like this. */ wash?: Wash };
export const LOOKS: Record<string, Look> = {
  lamp: { name: 'Lamp', say: 'One warm lamp beside the keys, the room dark', from: [0.78, 0.6, 0.13], round: true, lamp: 0xffdfba, power: 5.4, rim: 0xeee4de, edge: 0.55, fill: 0xc4d4f0, soft: 0.3, sky: 0.42, air: 0xffffff, room: 0xffffff, lit: 0.28, glow: 0.14, mist: 0.009 },
  studio: { name: 'Studio', say: 'Big white softboxes, everything easy to see', from: [-9, 17, 11], lamp: 0xfff1df, power: 2.7, rim: 0xcddcf4, edge: 0.8, fill: 0xffe0c4, soft: 0.8, sky: 0.76, air: 0xffffff, room: 0xffffff, lit: 1, glow: 0.3, mist: 0.003 },
  concert: { name: 'Concert', say: 'A white spot from above, a cold edge from behind', from: [-0.42, 1, -0.28], lamp: 0xfff4e4, power: 3.9, rim: 0x9db8ff, edge: 1.5, fill: 0x8fa8ff, soft: 0.25, sky: 0.34, air: 0xe2eaff, room: 0xbccbff, lit: 0.5, glow: 0.15, mist: 0.012 },
  evening: { name: 'Evening', say: 'The last sun, low and golden', from: [-1, 0.5, 0.42], lamp: 0xffb574, power: 5.4, rim: 0xff8f56, edge: 0.9, fill: 0x8f9fe0, soft: 0.5, sky: 0.5, air: 0xffdcb8, room: 0xffbc8c, lit: 0.95, glow: 0.24, mist: 0.012 },
  night: { name: 'Night', say: 'Blue moonlight and one warm lamp far behind', from: [0.7, 0.8, 0.2], round: true, lamp: 0xb4caff, power: 4, rim: 0xffb87c, edge: 1.1, fill: 0x7f98dc, soft: 0.45, sky: 0.44, air: 0xb4caff, room: 0x7f9fee, lit: 0.8, glow: 0.24, mist: 0.012 },
  day: { name: 'Day', say: 'A bright room in the morning', from: [-9, 17, 11], lamp: 0xfff1df, power: 3.7, rim: 0xe6ecf6, edge: 0.5, fill: 0xffe6d0, soft: 0.7, sky: 0.98, air: 0xffffff, room: 0xffffff, lit: 0.95, glow: 0.1, mist: 0.0, day: true },
  showroom: { name: 'Showroom', say: 'A big window above, white keys and black lacquer like a mirror', from: [-0.3, 1, 0.07], lamp: 0xeef3ff, power: 5.8, rim: 0xe8eefc, edge: 0.3, fill: 0xfff4e6, soft: 0.2, sky: 0.3, air: 0xf4f7ff, room: 0xf2f6ff, lit: 0.17, glow: 0.01, mist: 0.0, expose: 2.3 },
  club: { name: 'Jazz club', say: 'A New York basement about 1961, with candles, a bar and people who listen', from: [0.62, 0.78, 0.16], round: true, lamp: 0xffd6a4, power: 5, rim: 0xc2cff0, edge: 0.9, fill: 0xb0a4b0, soft: 0.4, sky: 0.5, air: 0xffffff, room: 0xffffff, lit: 0.26, glow: 0.16, mist: 0.007, wash: { curtain: 0xd8201c, much: 0.75, stage: 0xffc890, spill: 0.6, house: 1, haze: 0x0c0807 } },
  kongsberg: { name: 'Kongsberg', say: 'Black and white, on stage in Norway in 1970', from: [0.9, 0.42, -0.1], lamp: 0xffffff, power: 3.6, rim: 0xffffff, edge: 0.5, fill: 0xffffff, soft: 0.5, sky: 0.42, air: 0xffffff, room: 0xffffff, lit: 3.4, glow: 0.1, mist: 0.0, grey: true },
};
export type LookName = keyof typeof LOOKS; export const FIRST = 'lamp';
const N = 23, c = new THREE.Color();
/** A light as a row of numbers, so that one can turn into another. */
export function numbers(l: Look): Float32Array {
  const o = new Float32Array(N), d = new THREE.Vector3(...l.from).normalize(), put = (i: number, hex: number, k = 1) => c.setHex(hex).multiplyScalar(k).toArray(o, i); put(0, l.lamp); put(3, l.rim); put(6, l.fill); put(9, l.air); put(12, l.room, l.lit); o.set([d.x, d.y, d.z, +!!l.round, l.power, l.edge, l.soft, l.sky], 15); return o;
}
/** The light of the moment, on its way to the one that was asked for. */
export class Mood {
  name = FIRST; private to = numbers(LOOKS[FIRST]); readonly at = this.to.slice(); glow = LOOKS[FIRST].glow; /** How much of the colour is gone. */ grey = +!!LOOKS[FIRST].grey; expose = LOOKS[FIRST].expose ?? 1; /** Counts every change. */ turn = 0;
  readonly lamp = new THREE.Color(); readonly rim = new THREE.Color(); readonly fill = new THREE.Color(); readonly air = new THREE.Color(); readonly room = new THREE.Color();
  constructor() { this.read(); }
  private own: Look | null = null; /** The light that was asked for, or the one a film makes of it. */ get look() { return this.own ?? LOOKS[this.name]; }
  /** A film lights every shot anew. Nothing gives the room its own light back. */
  direct(l: Look | null, now: boolean) { if (l === this.own) return; this.own = l; const name = this.name; this.choose(name, now); }
  choose(name: string, now = false) { this.name = name in LOOKS ? name : FIRST; this.to = numbers(this.look); if (now) { this.at.set(this.to); this.glow = this.look.glow; this.grey = +!!this.look.grey; this.expose = this.look.expose ?? 1; this.read(); } }
  take(o: Mood) { this.name = o.name; this.to = numbers(this.look); this.at.set(o.at); this.glow = o.glow; this.grey = o.grey; this.expose = o.expose; this.read(); }
  private read() { this.lamp.fromArray(this.at, 0); this.rim.fromArray(this.at, 3); this.fill.fromArray(this.at, 6); this.air.fromArray(this.at, 9); this.room.fromArray(this.at, 12); this.turn++; }
  /** True while it changes. */
  step(k: number) { let far = 0; for (let i = 0; i < N; i++) far = Math.max(far, Math.abs(this.to[i] - this.at[i])); if (!far) return false; if (far < 0.004) k = 1; for (let i = 0; i < N; i++) this.at[i] += (this.to[i] - this.at[i]) * k; this.glow += (this.look.glow - this.glow) * k; this.grey += (+!!this.look.grey - this.grey) * k; this.expose += ((this.look.expose ?? 1) - this.expose) * k; this.read(); return true; }
  get power() { return this.at[19]; } get edge() { return this.at[20]; } get soft() { return this.at[21]; } get sky() { return this.at[22]; }
  /** Where the lamp is, seen from the keys. `side` is -1 to 1, across from the camera, and `steep` how far down it looks: seen from above the lamp stands lower, or the backs of the hands would face it and go flat. */
  from(side: number, steep: number, out: THREE.Vector3) { const [x, y, z, r] = this.at.subarray(15, 19); return out.set(x * (1 - r + r * side), y + r * (0.35 * (1 - side ** 2) - 0.24 * steep), z).normalize(); }
}
