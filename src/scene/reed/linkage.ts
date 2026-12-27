// The action as a flat linkage, in the pixels of figure 2 of the Wurlitzer 200 series service manual (0.495 mm each, y down).
// Every part is drawn at rest. Angles are turns away from there, counterclockwise as drawn, which is also a turn about the scene's x axis.
import kept from '../../model/linkage.json';
export type P = [number, number];
/** What each part turns on. White and black keys balance on their own rows of pins. */
export const PIVOT = { white: [755, 777.1], black: [793, 779.8], whip: [1189.5, 775], fly: [1117.5, 761], butt: [1156, 630], rail: [1146.5, 577], damper: [1173, 543], rod: [1241, 776.5], grommet: [1241, 542] } as const;
/** Key dip at the front is 3/8 inch. The hammer's blow is 1 5/64 inch, and it is let off 1/8 inch from the reed. */
export const DIP = 0.0544, SWING = 0.334, REED = 566.5, STRIKE = 1006, SLACK = 1.8;
/** Along the drawing's keys, which slope down towards the back. */
export const TILT = 0.0716;
export const spin = ([x, y]: readonly [number, number], [px, py]: readonly number[], a: number): P => { const u = x - px, v = y - py, c = Math.cos(a), s = Math.sin(a); return [px + u * c + v * s, py + v * c - u * s]; };
const turned = (q: readonly P[], at: readonly number[], a: number) => q.map(p => spin(p, at, a));
export const arc = (cx: number, cy: number, r: number, from: number, to: number, n = 8): P[] => Array.from({ length: n + 1 }, (_, k) => { const a = (from + (to - from) * k / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; });

/** Fly: toe with its felt, hub, and the finger whose tip pushes the butt. Its left side is the wedge that catches a falling hammer. */
export const FLY: P[] = [[1088, 739], [1108, 739.5], [1112, 733], [1118.5, 692], [1113.5, 674], [1113, 661], [1118, 652.5], [1121.5, 651.6], [1133.5, 651.3], [1135.5, 653], [1132.5, 664], [1131, 700], [1128, 745], ...arc(1117.5, 761, 9, 30, -150, 7), [1101, 757], [1088, 757]];
/** Butt: long arm, hub, the ceiling the fly pushes on, the hollow it escapes into and the tooth that checks. The felt stop keeps the fly from riding up to the hub. */
export const BUTT: P[] = [[998, 676.5], [1002, 675], [1143, 622.4], ...arc(1156, 630, 10.5, 118, -20, 8), [1164, 645], [1158, 651], [1132.8, 651], [1129.5, 648.8], [1112, 644], [1100, 645.5], [1097, 650], [1112, 673], [1107.5, 678], [1095, 682.6], [1015, 704], [1005, 700.5]];
export const STOP: P[] = [[1136.2, 651], [1147, 651], [1149, 663], [1142, 664]];
const FOOT: P[] = [[1034.5, 770.4], [1037, 771.2], [1039.5, 771.5], [1042, 771.2], [1044.5, 770.4]], PAD: [P, P] = [[1023, 771.5], [1061, 771.5]];
/** The let-off screw's domed foot, over the fly's toe. */
export const SCREW: P[] = [[1091.5, 717], [1103.5, 717], [1103.5, 729.4], [1101, 732.8], [1097.5, 733.6], [1094, 732.8], [1091.5, 729.4]];

const cross = (a: P, b: P, c: P, d: P) => { const o = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const inside = ([x, y]: P, q: readonly P[]) => { let on = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [c, d] = q[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
export const overlap = (a: readonly P[], b: readonly P[]) => { for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (cross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true; return inside(a[0], b) || inside(b[0], a); };
/** Smallest x in lo..hi for which `ok` holds, given that it holds from some point on. */
const least = (ok: (x: number) => boolean, lo: number, hi: number) => { if (ok(lo)) return lo; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; };

/** Turn of a white key, a black key (whose capstan rises just as far) and the whip, clockwise, for a key pressed by 0..1. */
export const whiteTurn = (press: number) => DIP * press, blackTurn = (press: number) => DIP * press * (1039.5 - PIVOT.white[0]) / (1039.5 - PIVOT.black[0]);
const whipOf = (press: number) => { const [a, b] = turned(PAD, PIVOT.white, whiteTurn(press)); return least(w => turned(FOOT, PIVOT.whip, -w).every(([x, y]) => y <= a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) + 1e-6), 0, 0.2); };
const flyAt = (whip: number, fly: number) => turned(turned(FLY, PIVOT.fly, fly), PIVOT.whip, -whip), buttAt = (h: number) => turned(BUTT, PIVOT.butt, -SWING * h), stopAt = (h: number) => turned(STOP, PIVOT.butt, -SWING * h);
/** How far the let-off screw holds the fly back. */
const toeOf = (whip: number) => least(d => !overlap(flyAt(whip, d), SCREW), 0, 0.4);
/** And how far the butt's stop does. */
const held = (whip: number, h: number) => least(d => !overlap(flyAt(whip, d), stopAt(h)), 0, 0.4);
const N = 48;
/** What the shapes above do to each other over a key's whole way down. It takes a while, so tools/reeds.ts keeps the answer in linkage.json. */
export function solve() {
  const WHIP = new Float64Array(N + 1), TOE = new Float64Array(N + 1), PUSH = new Float64Array(N + 1), CAUGHT = new Float64Array(N + 1), WEDGE = new Float64Array(N + 1);
  for (let n = 0; n <= N; n++) { const w = WHIP[n] = whipOf(n / N), d = TOE[n] = toeOf(w); let h = 1.02; while (h > 0 && !overlap(flyAt(w, Math.max(d, held(w, h - 0.004))), buttAt(h - 0.004))) h -= 0.004; PUSH[n] = Math.max(0, h); }
  // Once caught, the hammer follows the whip down with the fly in the hollow, until the fly slips back under.
  { let d = TOE[N], h = PUSH[N]; for (let n = N; n >= 0; n--) { for (let go = true; go && h > 0;) { go = false; for (const e of [0, -0.006, 0.006, -0.012, 0.012, 0.02, -0.02]) { const q = Math.max(TOE[n], Math.min(0.3, d + e)); if (!overlap(flyAt(WHIP[n], q), buttAt(h - 0.004)) && !overlap(flyAt(WHIP[n], q), stopAt(h - 0.004))) { d = q; h -= 0.004; go = true; break; } } } CAUGHT[n] = Math.min(PUSH[n], Math.max(0, h)); if (h >= PUSH[n]) d = Math.max(TOE[n], held(WHIP[n], h)); WEDGE[n] = d; } }
  return { WHIP, TOE, PUSH, CAUGHT, WEDGE };
}
const { WHIP, TOE, PUSH, CAUGHT, WEDGE } = kept;
const read = (t: readonly number[], press: number) => { const k = Math.min(1, Math.max(0, press)) * N, i = Math.min(N - 1, Math.floor(k)); return t[i] + (t[i + 1] - t[i]) * (k - i); };
/** The press at which the fly slips out from under the butt. */
export const LETOFF = (() => { let n = 1; while (n < N && PUSH[n + 1] > PUSH[n] - 0.02) n++; return n / N; })();
export type Turns = { white: number; black: number; whip: number; fly: number; butt: number; damper: number; rail: number };
/** Lowest the hammer can be: carried by the fly, or resting on it after a blow. */
export const floor = (press: number, caught: boolean) => read(caught || press > LETOFF ? CAUGHT : PUSH, press);
/** How high the fly has pushed the hammer. Past let-off it stays where the fly let go. */
export const pushed = (press: number) => read(PUSH, Math.min(press, LETOFF));
/** How far the pedal turns the damper rail. */
export const PEDAL = 0.075;
/** Everything's turn for a key at `press`, a hammer at `h` (1 is touching the reed) and the pedal. The levers ride on the rail, so their own turn comes on top of its. */
export function turns(press: number, h: number, pedal: number): Turns {
  const whip = read(WHIP, press), butt = buttAt(h), low = Math.max(read(TOE, press), held(whip, h)), caught = h < read(PUSH, press) - 0.01 || press > LETOFF && h < pushed(press) - 0.05; let fly = low;
  if (caught) { fly = Math.max(low, read(WEDGE, press)); if (h > read(CAUGHT, press) + 0.01) while (fly > low && !overlap(flyAt(whip, fly - 0.004), butt)) fly -= 0.004; }
  const rail = PEDAL * pedal, back = PIVOT.grommet[0], gone = spin(PIVOT.grommet, PIVOT.rail, -rail)[1] - PIVOT.grommet[1], pull = spin(PIVOT.rod, PIVOT.whip, -whip)[1] - PIVOT.rod[1] - SLACK - gone;
  return { white: whiteTurn(press), black: blackTurn(press), whip: -whip, fly, butt: -SWING * h, damper: -Math.max(0, pull) / (back - PIVOT.damper[0]), rail: -rail };
}
