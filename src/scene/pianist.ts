// The place at the piano, and whoever sits there. One man at a time is there in full (figure.ts, src/scene/men/); while the next one is put together the first plays on, and then one picture dissolves into the other.
import * as THREE from 'three'; import { Figure } from './figure.ts'; import type { Picture } from './picture.ts'; import { summon } from './men/index.ts'; import { fileAt } from '../files.ts'; import { FIRST, MEN, type Id } from './men/who.ts'; import type { Man, V3 } from './men/man.ts'; import type { Treadle } from './shoe.ts'; import type { Hands, Skeleton, Track } from './hands.ts';
const V = THREE.Vector3;
export class Pianist {
  readonly group = new THREE.Group(); want = true; /** How much of him is there, 0 to 1. */ here = 0; /** 1 with all of him, 0 with only his arms. */ part = 1; /** Only his arms are wanted, for a close view of the hands. */ bare = false; /** He does not smoke just now. */ dry = false; /** The camera was put where he belongs in the picture: he does not make way. */ posed = false;
  /** Who is to sit here. */ who: Id = FIRST; /** Who sits here now, or nobody yet. */ now: Figure | null = null; private coming: { who: Id; f: Figure | null; done: Promise<void> } | null = null; private spot_: { floor: number; treadle: Treadle; into: number } | null = null; private last = '';
  constructor(private hands: Hands, private send: (who: Id) => Promise<Man> = summon) { this.group.visible = false; hands.player = this; }

  /** Sit down: at the front edge of the white keys, feet on this floor (world height), the ball of the right one `into` millimetres behind the end of the pedal. */
  place(floor: number, treadle: Treadle, into: number) { const u = this.hands.group.scale.x, a = this.hands.spot(0, 50, 554); this.group.scale.setScalar(u); this.group.position.set(a[0], a[1] - 50 * u, a[2] - 554 * u); this.group.updateMatrixWorld(true); this.spot_ = { floor, treadle, into }; }
  spot(x: number, y: number, z: number): V3 { return new V(x, y, z).applyMatrix4(this.group.matrixWorld).toArray() as V3; }

  /** Sit where the one at another piano sat, without coming in again. */ take(o: { here: number; part: number }) { this.here = this.now ? o.here : 0; this.part = o.part; this.last = ''; }
  /** Asked to make a thing ready to be drawn before it is shown. */ prepare: ((o: THREE.Object3D, pictures: Picture[]) => Promise<void>) | null = null; /** What comes before him: until then other threads may work on him, but not the page. */ after: Promise<void> = Promise.resolve();
  /** Called when somebody else is about to sit here in the middle of a picture (`seen`), and once he does. */ change: ((when: 'before' | 'after', seen: boolean) => void) | null = null;
  finer() { return this.now?.finer() ?? Promise.resolve(); }
  /** Somebody else is to sit here. Nothing happens until he is wanted, see `update`; whoever sits here stays until he has come. */
  sit(who: Id) { if (who === this.who) return; this.who = who; this.last = ''; if (this.coming && this.coming.who !== who) { this.coming.f?.leave(); this.coming = null; } if (this.failed.has(who)) this.failed.delete(who); }
  private failed = new Set<Id>();
  /** Somebody will sit here soon: his files are fetched into the browser's own store, and nothing is made of them yet. */
  ask(who: Id) { if (who === this.now?.who || this.asked.has(who)) return; this.asked.add(who); const folder = MEN[who].folder, get = (f: string) => fetch(fileAt(`${folder}/${f}`), { priority: 'low' }).then(r => r.arrayBuffer()); void this.send(who).then(m => Promise.all(['man.json', 'man.pack', ...Object.keys(m.pictures).map(k => k + '.webp')].map(get))).catch(() => this.asked.delete(who)); } private asked = new Set<Id>();
  /** Sends for whoever is to sit here. Done once he could be shown. If he cannot be had, whoever is here stays. */
  ready(): Promise<void> {
    const who = this.who; if (this.now?.who === who || this.failed.has(who)) return this.now ? Promise.resolve() : who === FIRST ? Promise.reject(new Error('nobody came')) : (this.who = FIRST, this.ready()); return this.fetch(who);
  }
  /** Gets somebody ready, hidden, for when it is his turn. */
  private fetch(who: Id): Promise<void> {
    if (this.coming?.who === who) return this.coming.done; this.coming?.f?.leave(); const me = this.coming = { who, f: null as Figure | null, done: Promise.resolve() }; me.done = (async () => {
      try { const m = await this.send(who); if (this.coming !== me) return; const f = me.f = this.figure(who, m); this.group.add(f.group); await f.load(this.prepare, this.after); if (this.coming === me && f.done) { if (this.who === who) { f.hear(this.hands.track); if (!this.now) this.enter(); } } }
      catch (e) { me.f?.leave(); if (this.coming === me) { this.coming = null; this.failed.add(who); setTimeout(() => this.failed.delete(who), 20e3); /* then he is asked once more */ } if (!this.now && this.who === who && who !== FIRST) { this.who = FIRST; return this.ready(); } throw e; }
    })(); me.done.catch(() => {}); return me.done;
  }
  /** Somebody will be next here: he is got ready while the other plays on, and takes his place the moment he is to. Nobody: whoever was expected is not needed after all. */
  expect(who: Id | null) { if (who === this.now?.who) who = null; if (who === (this.coming?.who ?? null) || who && this.failed.has(who)) return; if (!this.now || this.now.who !== this.who) return; /* he himself is still on his way */ if (who) void this.fetch(who).catch(() => {}); else { this.coming?.f?.leave(); this.coming = null; } }
  /** One who sits at this piano, with his files still to come. */
  figure(who: Id, m: Man) { const f = new Figure(who, MEN[who].folder, m, this.hands.light.uMm), { floor, treadle, into } = this.spot_!; f.place(this.group.position, this.group.scale.x, this.hands.group.matrixWorld, floor, treadle, into); return f; }
  /** The next one takes his place. */
  private enter() {
    const was = this.now, f = this.coming?.f; if (!f?.done || this.coming!.who !== this.who) return; const seen = !!was && this.here > 0.02; this.change?.('before', seen); this.now = f; this.coming = null; f.dry = this.dry; this.last = ''; this.hands.wear(f.man.wear); this.hands.stir(); was?.leave(); this.change?.('after', seen);
  }
  /** Lets go of him, at a piano nobody looks at. */
  clear() { this.coming?.f?.leave(); this.coming = null; this.now?.leave(); this.now = null; this.here = 0; this.last = ''; }

  private away = false;
  /** Where something of him is, in his millimetres. */
  point(what: 'face' | 'ember' | 'foot', out: THREE.Vector3) { return !!this.now && this.here > 0 && this.now.point(what, out); }
  /** Where the middle of his skull will be at a moment of the song. */
  head(t: number, out: THREE.Vector3) { return !!this.now && this.now.head(t, out); }
  /** The same for anybody but the first, for whom the film was made and needs nothing. */
  guest(t: number, out: THREE.Vector3) { return !!this.now && this.now.who !== FIRST && this.now.head(t, out); }
  get settled() { return this.here === 1 && (this.now?.who === this.who || this.failed.has(this.who)); }
  /** Before the hands are drawn: true if he has changed. */
  update(dt: number, t: number, pedal: number, day: number, eye: THREE.Vector3, look: THREE.Vector3) {
    const h = this.hands, near = h.shown > 0.02 && this.want; if (near && this.now?.who !== this.who && this.coming?.who !== this.who && !this.failed.has(this.who)) void this.ready().then(() => { this.last = ''; }, () => {}); if (this.coming?.f?.done) this.enter();
    const f = this.now, was = this.here; if (f) { if (h.track !== this.of) { this.of = h.track; this.last = ''; } f.hear(h.track); f.dry = this.dry; f.pedal = pedal; }
    this.away = !this.posed && !!f?.blocks(eye, look); const goal = near && f && !this.away ? Math.min(1, h.shown) : 0; this.here += (goal - this.here) * Math.min(1, dt * 7); if (Math.abs(goal - this.here) < 0.006) this.here = goal; const all = this.bare ? 0 : 1, part = this.part; this.part += (all - part) * Math.min(1, dt * 7); if (Math.abs(all - this.part) < 0.006) this.part = all;
    this.group.visible = this.here > 0; f?.show(this.here, this.here * this.part, day); const key = `${t} ${pedal.toFixed(3)} ${this.here} ${this.part}`, moved = key !== this.last; this.last = key; if (moved) h.stir(); return moved || was !== this.here;
  }
  private of: Track | null = null;
  /** While `f` draws what the piano mirrors, all of him is there, also when only his arms are wanted in the picture. */
  mirrored(f: () => void) { if (this.now) this.now.mirrored(this.here, f); else f(); }
  /** Called by the hands with both skeletons set for the moment. */
  seat(t: number, sk: Skeleton[], tr: Track) { if (this.now && this.here > 0) this.now.seat(t, sk, tr, this.here); }
  free(hand: 0 | 1, t: number, q: Float32Array) { if (this.now && this.here > 0) this.now.free(hand, t, q); }
}
