// One of the four pianos with all that belongs to it: its sound, its body, its views and whoever plays it.
// tools/build.ts makes a copy of this file and of everything it uses for each kind, and the page keeps one of each once it has been asked for.
import { Club } from './scene/club.ts'; import { hosted } from './audio/hosted.ts'; import { FACTORY, KEYS, LOW, REED, STRING, UPRIGHT } from './audio/engine.ts'; import { flat } from './audio/fx.ts'; import { reach } from './scene/reach.ts'; import { Player } from './audio/player.ts'; import { building, Stage, VIEWS } from './scene/stage.ts'; import { FINISHES as TINE_LIDS } from './scene/piano.ts'; import { FINISHES as REED_LIDS } from './scene/reed/piano.ts';
import type * as THREE from 'three'; import { plain } from './scene/board.ts'; import { PickupView } from './views/pickup.ts'; import { ActionView } from './views/action.ts'; import { setDay } from './views/canvas.ts'; import type { Kind } from './match/sounds.ts'; import { Hands } from './scene/hands.ts'; import { Pianist } from './scene/pianist.ts'; import { Hall } from './scene/hall.ts'; import { isBlack } from './scene/parts.ts';
export { FACTORY, KEYS, LOW, REED, STRING, VIEWS, flat, setDay, building };
const GRAND = STRING && !UPRIGHT;
export const KIND: Kind = UPRIGHT ? 'upright' : STRING ? 'string' : REED ? 'reed' : 'tine', FINISHES: Record<string, string> = REED ? REED_LIDS : TINE_LIDS, /** Where this kind's own files are. */ HOME = STRING ? 'string/' : REED ? 'reed/' : '';
/** Its own part of the page. */
export type Room = { room: HTMLElement; stage: HTMLCanvasElement; pickup: HTMLCanvasElement; graph: HTMLCanvasElement; labels: HTMLElement };
/** Puts the piano together. It stops between the pieces, see scene/slices.ts. */
export function* make(at: Room, ctx: AudioContext | null) {
  const p = new Player(ctx); yield; const body = yield* building(); yield;
  const stage = new Stage(at.stage, body); yield; const pickup = new PickupView(at.pickup, p, stage), action = new ActionView(p, stage, at.graph, at.labels, at.labels.querySelector('svg')!); action.pickup = pickup; yield;
  // Hands play every piece, as worked out for this keyboard (tools/hands).
  const hands = new Hands(); stage.scene.add(hands.group); p.hands = hands;
  stage.piano.pose({ press: p.press, hammer: p.hammer, damp: p.damp, glow: p.glow, pedal: 0, motion: p.motion }, 0); hands.place(stage.piano.caps, isBlack);
  stage.piano.layout(0, 0, 0); /* clear of the grand's lid when it is shut */ stage.fall.stand(hands.spot(0, 50, STRING ? 430 : 421)[2], hands.spot(0, 50, STRING && !UPRIGHT ? 417 : STRING ? 412 : REED ? 415 : 408)[2]); stage.fall.of = p; hands.play.uAid = stage.fall.aid; stage.fall.touches = () => hands.track?.touches ?? null; hands.black = i => isBlack(i + 21 - LOW); stage.fall.stay = stage.mine = !hosted; stage.fall.over = (x, z, r) => hands.over(x, z, r); stage.fall.shine(stage.piano.all, stage.piano.deep, hands.skin); plain(stage.piano.groups.keys, new Set<THREE.Material>([...stage.piano.ivories, ...stage.piano.caps.map(c => c.material as THREE.Material)]), stage.fall.aid, stage.piano.groups.case, stage.piano.caps); VIEWS.hands = { name: 'Hands', p: hands.spot(17, 801, 1306), t: hands.spot(0, 51, 418), tall: hands.spot(17, 991, 944), ...(GRAND ? { lift: 1 } : {}) };
  // And the man they belong to, on a bench at this piano, his right foot at its pedal.
  if (!STRING) hands.settle = (tr, body) => reach(tr, body, REED ? 'reed' : 'tine');
  const man = new Pianist(hands); stage.scene.add(man.group); man.place(stage.piano.floor, UPRIGHT ? [58, 281, 71, 61] : STRING ? [58, 302, 71, 61] : REED ? [-50, 512, 38, 28] : [90, 462, 24, 15]);
  /* From his right, low and from far off, as he was photographed in Kongsberg in 1970: so far to the side that the grand's cheek leaves his face free. */ VIEWS.bill = { name: 'Bill Evans', p: man.spot(8980, -137, -480), t: STRING ? man.spot(0, 170, 420) : man.spot(0, 60, 600), tall: man.spot(8980, 0, 300), fov: 13.2, ...(GRAND ? { lift: 1 } : {}) };
  const hall = stage.hall = new Hall((stage.piano.floor - man.group.position.y) / man.group.scale.x); hall.group.position.copy(man.group.position); hall.group.scale.copy(man.group.scale); stage.scene.add(hall.group); stage.build = () => Club.load((stage.piano.floor - man.group.position.y) / man.group.scale.x, man.group);
  stage.who = man; stage.meet(hands); stage.oncut = () => { man.bare = stage.arms; man.posed = stage.filming; man.update(1, p.clock, p.pedal, stage.lights, stage.camera.position, stage.controls.target); };
  // The keys from above and a little in front, to see which ones are played, and the works with the lid out of the way.
  const far = 480 + 12.8 * KEYS, tilt = 59 * Math.PI / 180; VIEWS.top = { name: 'Top view', p: hands.spot(0, 50 + far * Math.sin(tilt), 385 + far * Math.cos(tilt)), t: hands.spot(0, 50, 385) }; VIEWS.learn = { name: 'Learn', p: VIEWS.top.p, t: VIEWS.top.t }; VIEWS.inside = VIEWS[STRING ? 'bent' : REED ? 'reeds' : 'harp'];
  if (!new URLSearchParams(location.search).has('still')) hands.prepare = man.prepare = o => stage.ready(o);
  return { p, stage, pickup, action, hands, man, at, /** The middle of the keys' front edge, and the size of a millimetre there. */ edge: { p: [...hands.spot(0, 50, 554)], u: hands.group.scale.x }, /** The id of the record it is tuned to, or nothing. */ tuned: '', /** Its sound was changed by hand, or belongs to a project in a music program. */ mine: false, preset: '', tap: -1, finish: Object.keys(FINISHES)[0] };
}
