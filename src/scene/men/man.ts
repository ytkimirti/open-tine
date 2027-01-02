// What a man brings to the piano. Everything else, bones, arms that follow the hands, feet, loading, fading in and out, is the same for all of them: src/scene/figure.ts. See README.md in this folder.
import type * as THREE from 'three'; import type { Palette } from '../paint.ts'; import type { Grow } from '../locks.ts'; import type { Seat } from '../seats.ts'; import type { Track } from '../hands.ts'; import type { Wear } from '../wrists.ts'; import type { breath } from '../breath.ts';
export type V3 = [number, number, number]; export type Side = 'L' | 'R';
/** One thing in man.bin. All but the last few are there for every part. */
export type Part = { name: string; verts: number; index: number; pos: number; nor: number; uv: number; tag: number; bone: number; weight: number; ix: number;
  /** How the lids travel when they close, Int8 x 3, tenths of a millimetre. */ lid?: number; /** How the mouth travels when it opens, Int8 x 3, quarters of a millimetre. */ jaw?: number; /** Which way the hair is combed, Int8 x 3. */ tan?: number;
  /** `head`: rides on his skull and does not bend; it has no `bone` and `weight`. `seat`: stands with what he sits on. Hair, eyes, frame, lens and hat are on the head anyway. */ on?: 'head' | 'seat';
  /** Its `uv` is a place on a picture, 0 to 65535, and not millimetres. The skin's always is. */ picture?: boolean };
/** man.json, as tools/pianist/pack.py writes it. Millimetres in the frame of the hands: x to his right, y up, z towards his back. */
export type File = { step: number; /** Where he sits, and the middle of what he sits on. */ seat: number; bench: number; bones: { name: string; parent: number; at: V3 }[]; wrist: Record<Side, V3>; /** Which way his knees point. */ knee: Record<Side, V3>; mouth: V3; /** Which way is down in his face: across, up, back. */ face: V3; /** The middle of his skull. */ skull: V3; eyes: V3[]; parts: Part[];
  /** Hair, in groups: how many locks each has. */ locks?: { count: number[]; points: number; pos: number; lit: number };
  /** Only for a smoker: the end of the cigarette, the way it points, and the air round his head. */ tip?: V3; along?: V3; air?: { at: V3; step: number; size: V3; data: number; into: number[] } };
/** What happens at a moment of the song. All of it follows from the notes, so the same moment always looks the same: never use the clock or Math.random. */
export type Moment = {
  /** Seconds into the song, and how long it is. */ t: number; end: number; /** A dip on every stronger note, 0 to 1.3. */ nod: number; /** How loud it is around here, 0 to 1.2. */ loud: number; /** How he breathes, and smokes if he does: see breath.ts. `chest` is there for everyone. */ air: ReturnType<typeof breath>;
  /** Where his hands are about to be and have been: across from the middle of the keys, and how deep. */ x: number; z: number; /** How far apart they are. */ apart: number; /** To which side they are, -1 to 1. */ side: number; /** The same over several seconds, for the whole body: -1.15 to 1.15. */ over: number;
  /** The pedal, 0 to 1. */ pedal: number; /** Where the ball of a foot on the pedal is: across and deep. */ treadle: [number, number]; /** How high the floor is, in his millimetres. */ floor: number; /** Where his feet are if nothing else is said: his ankles, the height counted from the floor. */ feet: Record<Side, V3>; /** What each hand is doing: left, right. */ hands: [Gap, Gap]; /** The same of the pedal: how long the song has not used it and when it will again. */ foot: Gap;
};
/** A hand between two notes, or a foot between two uses of the pedal. */
export type Gap = { hand: 0 | 1; t: number; /** Seconds since it let go and until it is needed again; both 0 while it plays. */ since: number; until: number; /** Goes up to 1 after it is free and is back at 0 when it is needed: in so many seconds each. Stays low if there is no time. */ up: (rise: number, fall: number) => number };
/** Where a foot is instead of on the pedal or the floor. */
export type Foot = { /** The ankle, the height counted from the floor. */ at: V3; /** Degrees: toes up, toes outwards, rolled. */ turn?: V3; /** How far the toes bend up, degrees. */ bend?: number; /** How much of this and how much of the usual place, 0 to 1. */ much?: number };
/** How he sits at a moment. `move` fills it in; it comes with everything at rest. */
export type Pose = {
  /** How far his hips are from where they are in his file, millimetres, and how they are turned. */ shift: V3; hips: V3;
  /** By bone, from the bottom up: nod, turn, tilt in degrees, against the bone below. Spine05 is the lowest, then 04 to 01, neck01, neck02, head, and whatever bones of his own his file has. */ turn: Record<string, V3>;
  /** More for each shoulder, degrees. */ shoulder: Record<Side, V3>; foot: Partial<Record<Side, Foot>>; /** Which way a knee points, if not as in his file. */ knee: Partial<Record<Side, V3>>;
  /** Where he looks, in the frame of his skull, and his lids: 0 open, 1 shut. Comes filled in with eyes that go from hand to hand. */ gaze: THREE.Vector3; lid: number; /** How far his mouth is open, 0 to 1, if his skin has `jaw`. */ mouth: number;
};
/** A part of him that is there already, by its name, its points as they lie in his file. */
export type Parts = (name: string) => THREE.Mesh | undefined;
/** What `build` gets to put more on him than his file has: glasses, a watch chain, a cushion. */
export type Build = { file: File; /** All of man.bin, for what only his own code reads. */ bin: ArrayBuffer; paint: Record<string, THREE.Material>; /** A part that is there already, to give it more: shapes it can take, for example. */ part: Parts; /** `body` bends with the bones and needs skinIndex and skinWeight. */ put: (g: THREE.BufferGeometry, name: string, on: 'head' | 'body' | 'seat') => THREE.Mesh };
export type View = { /** From where and to where the camera called Pianist looks, in his millimetres. */ eye: V3; look: V3; /** From where on an upright screen. */ tall?: V3; fov: number };
export type Man = {
  /** Pictures in his folder (`<name>.webp`), and whether they are colour. */ pictures: Record<string, 'colour' | 'data'>;
  /** A material for every part of his file, by its name, and for his hair. `sleeves` is for the sleeves of the part named in `sleeves`. */ dress: (p: Palette, pictures: Record<string, THREE.Texture>) => Record<string, THREE.Material>;
  /** Makes his hair from the locks in his file, or grows it himself on a part of his head. */ hair?: (grow: Grow, count: number[], part: Parts) => void;
  build?: (b: Build) => void;
  /** Builds what he sits on. */ sit: (s: Seat) => void;
  /** The part whose sleeves stay in a close view of the hands, where the rest of him goes. */ sleeves?: string;
  /** What his wrists and fingers wear, and the colour of his hands. Nothing: a white cuff and a black sleeve. */ wear?: Wear;
  smokes?: true;
  /** His feet: how long against the 300 mm of Bill's shoes, how many millimetres thicker the soles, and whether his file has the shoes (a part called `shoes`, held by foot.L, toe.L and so on) or he wears Bill's. */ shoes?: { size?: number; sole?: number; own?: true; /** Laced boots up round the ankle instead of low shoes. */ boot?: true };
  /** How far his elbows stay from the middle of his body, millimetres, and how much they want to hang down. Bill: 168 and 2.2. */ elbows?: { near?: number; low?: number };
  /** Where his hand lies when it rests in his lap: how far along his leg from hip to knee, 0 to 1, and how high his wrist is over the bone, millimetres. Bill: 0.35 and 141. Further along for a man who sits bent or close. */
  lap?: { along: number; over: number };
  /** For each piano, where he is best seen from. `grand` and `upright` have a case that hides some of him. */ camera: (kind: 'grand' | 'upright' | 'tine' | 'reed') => View;
  /** Called once for every song, before the first moment of it. Whatever he plans ahead (when he gets up, which hand conducts) is worked out here. */ listen?: (song: Track) => void;
  /** Says how he sits at a moment. It may be asked about any moment in any order, also one that is not shown, so it changes nothing but `p`. */ move: (m: Moment, p: Pose) => void;
  /** Called for the moment that is drawn, after `move`: for what else of him moves, such as uniforms of his own materials. */ after?: (m: Moment, p: Pose) => void;
  /** Called once every bone stands where it will be drawn. `bone` gives what a bone does with the points it holds, from how they lie in his file: for what follows from a limb, such as the folds at an elbow. */ posed?: (bone: (name: string) => THREE.Matrix4, m: Moment, p: Pose) => void;
  /** Changes how a free hand is held. `q` is the hand as solved: 0 to 2 where the wrist is (x across from the middle of the keys: less is further out on his own side, for both hands; y up; z towards him), 3 to 5 how it is turned (sideways, up and down, rolled; radians), then the fingers, as `dof` in static/hands/hand.json names them: q[6 + k]. The same numbers are the same gesture for both hands. Multiply every change with `g.up(...)`, so that the hand is back in time. */ hand?: (g: Gap, q: Float32Array) => void;
};
const sat = (x: number) => Math.min(1, Math.max(0, x));
/** From 0 at a to 1 at b, without a corner. */ export const soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A number from 0 to 1 that belongs to n: for what should look like chance. */ export const chance = (n: number) => { const x = Math.sin(n * 91.17) * 43758.5453; return x - Math.floor(x); };
/** Adds to a bone's turn. */ export const add = (p: Pose, bone: string, nod: number, turn = 0, tilt = 0) => { const a = p.turn[bone] ??= [0, 0, 0]; a[0] += nod; a[1] += turn; a[2] += tilt; };
