// Seats a man at a piano without a page: the same code as in the room, with nothing drawn. For the tests of every pianist (src/scene/men/README.md).
import * as THREE from 'three'; import { pose, Skeleton, unpack, type Track } from '../src/scene/hands.ts'; import { Figure } from '../src/scene/figure.ts'; import type { File, Man } from '../src/scene/men/man.ts'; import type { Treadle } from '../src/scene/shoe.ts';
import { TREADLE as grand } from '../src/string/case.ts'; import { TREADLE as upright } from '../src/upright/parts.ts'; import { TREADLE as reed } from '../src/scene/reed/case.ts'; import { TREADLE as tine } from '../src/scene/parts.ts';
const top = `${import.meta.dir}/../static`, V = THREE.Vector3;
/** Of each piano: its pedal, how far he puts his foot on it, the height of the floor, where his millimetres begin in the room and how large they are: read off the page. `into` as in instrument.ts. */
export const PIANOS: Record<'grand' | 'upright' | 'reed' | 'tine', [Treadle, number, number, [number, number, number], number]> = { grand: [grand, 6, -4.292, [0, -0.348, 4.524], 0.0058], upright: [upright, 6, -4.4428, [0, -0.348, -1.566], 0.0058], reed: [reed, -6, -6.55, [0, 0.1817, -3.443], 0.0099744], tine: [tine, 8, -6.2, [0, 0.26193, -2.83007], 0.0099728] };
export const hand = await Bun.file(`${top}/hands/hand.json`).json();
/** A man's files: `folder` is where they are under static/. */
export const files = async (folder: string) => ({ file: await Bun.file(`${top}/${folder}/man.json`).json() as File & Record<string, any>, bin: await Bun.file(`${top}/${folder}/man.bin`).arrayBuffer() });
/** The hands of a song: `gymnopedie`, `clair`, `prelude`, or one of static/takes, for a piano with this kind of keys. */
export const song = async (id: string, keys: 'string' | 'tine' | 'reed' = 'string', from = 'hands') => unpack(await Bun.file(`${top}/${from}/${id}.${keys}.hands`).arrayBuffer());
/** What is private on a figure, for looking at how he sits. */
export type Open = { bones: THREE.Bone[]; /** Where each bone is, millimetres, */ P: THREE.Vector3[]; /** and how it is turned. */ R: THREE.Quaternion[]; id: Map<string, number>; floor: number; treads: { toe: number[]; step: (d: number, o: any) => any }; face: Record<string, { value: any }> };
/** Sits him down. `at(t, pedal)` is how he sits then; `bone(name)` is where one of his bones is. */
export function sit(who: string, man: Man, file: File, tr: Track, piano: keyof typeof PIANOS = 'grand') {
  const [treadle, into, ground, from, u] = PIANOS[piano], f = new Figure(who, '', man, { value: u }), at = new V(...from); f.place(at, u, new THREE.Matrix4().compose(at, new THREE.Quaternion(), new V(u, u, u)), ground, treadle, into); f.know(structuredClone(file)); f.hear(tr);
  const sk = [new Skeleton(hand), new Skeleton(hand)], o = new Float32Array(64), he = f as unknown as Open; return { f, he, sk, u, from, at(t: number, pedal = 0) { for (const h of [0, 1] as const) { pose(tr, h, t, o); f.free(h, t, o); sk[h].set(o); } f.pedal = pedal; f.seat(t, sk, tr, 1); }, bone: (n: string) => he.P[he.id.get(n)!], /** Where the wrist is that an arm has to reach. */ wrist: (s: 'L' | 'R') => { const p = sk[s === 'L' ? 0 : 1].P[0].clone(); if (s === 'R') p.x *= -1; return p; } };
}
