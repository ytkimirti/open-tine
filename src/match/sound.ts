// A sound: what makes one recorded piano, in one room, on one tape, differ from the measured grand. Only numbers, no audio.
export type Sound = {
  name: string;
  /** Per key from A0: tuning in cents, and stiffness in doublings. */
  cents: number[]; stiff: number[];
  /** Per key and overtone: level for the left and right microphone in dB, how much faster the quick and slow fades are (doublings), and the right microphone's phase in radians (null where the recording did not say). */
  level: [number, number][][]; quick: number[][]; slow: number[][]; phase: (number | null)[][];
  /** Felt hardness, and how the strength of a key press maps onto the hammer: at 64, and how much it spreads. */
  hard: number; touch: [number, number]; damper: number;
  /** How the dampers stop a string, in place of the measured grand's: extra fade per second at first, for good, how long the first lasts, and more for each overtone. */
  dampers?: [number, number, number, number];
  /** Curves over frequency: `hz` holds the first and last knot, evenly spaced in pitch. */
  hz: [number, number]; wide: [number, number];
  /** The blow itself, a slow thump and a quick tick: level per area of the keyboard (three are its thirds, more are spread evenly and blend) and ear, fade per second, and how it grows with strength. */
  knock: { level: [number[], number[]][]; fade: number[]; power: number }[];
  /** Per key, how far its strings have drifted apart against the measured grand's. */
  drift: number[];
  /** Per key, how much louder or softer its strings ring along with other notes than its own tone's level says, dB: one number, or one for its lowest swing and each overtone. */
  kin?: (number | number[])[];
  /** Per key, tones at the sum of two overtones, which the pull along the string adds: which overtone they come to together, the level for the left and right microphone in dB, how much faster than the string's own they fade (doublings), and the lower of the two, unless they are neighbours. And how much more than an overtone they grow with strength, dB per step of 127. */
  sums?: [n: number, left: number, right: number, fade: number, low?: number][][]; grow?: number;
  /** And per overtone on top of that: how much faster or slower it beats. */
  beat?: number[][];
  /** How far every overtone lies from where the key's tuning and stiffness put it, Hz. */
  stray?: number[][];
  /** Where in its swing every overtone starts for the left and right microphone, as a turn in radians on top of all the above: which overtones add up and which cancel. */
  turn?: ([number, number] | null)[][];
  /** How the three swings of an overtone share it differently from the measured grand's, per ear: what the first and the last gain, as a point in the plane, against the whole. The middle one gives it up. */
  mix?: (number[] | null)[][];
  /** What the room of this recording does differently from the made-up echo below, for each ear, worked out from the recording: as it would be at 48 kHz, kept at `rate` as 16-bit numbers in base64, times `size`. Added to it. */
  echo?: { rate: number; size: number; ears: string[] };
  room: { level: number[]; seconds: number[] }[];
  /** How long the piano's body and the nearest walls take to pass a sound on, ms over frequency: a blow builds up instead of being there at once. */
  bloom?: number[];
  floor: [number[], number[]];
  /** Tape noise that rides on the music: level against it in dB, and how far it spreads around every overtone, Hz. */
  grain?: [number, number] | null;
  /** How hard the record's tape was driven: how much the square of the sound bends it. Digital recordings have none. */
  tape?: number;
  /** How much louder than on its record it is played here, dB. */
  gain?: number;
  /** How alike the room is in both ears, 0 to 1. */
  alike?: number;
  /** How much louder the room is in the second ear than its own direct sound asks for, dB: a piano to one side, its room all around. */
  far?: number;
  /** Where the recording itself runs out of treble, Hz: above it everything falls away. */
  top?: number;
  /** The microphones' and tape's tone for each ear, dB: what the piano's body and its rods are heard through. */
  tone: [number[], number[]];
  /** How much brighter it gets as it is played harder than the measured grand does: dB for 20 steps of strength, over frequency. */
  edge?: number[];
  /** The same for five parts of the keyboard, an octave apart from C2 up. */
  edges?: number[][];
  /** How much more or less than the measured grand's its open strings ring along, dB. */
  along: number[];
};
/** What is left of a frequency under a recording's ceiling. */
export const under = (top: number | undefined, f: number) => top ? 1 / (1 + (f / top) ** 4) : 1;
/** Value of a curve at a frequency. */
export const curve = (k: number[], [a, b]: [number, number], f: number) => { const x = Math.min(k.length - 1.0001, Math.max(0, Math.log(f / a) / Math.log(b / a) * (k.length - 1))), i = Math.floor(x); return k[i] + (k[i + 1] - k[i]) * (x - i); };
