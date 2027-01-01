# The men at the piano

Each pianist is one file here and one folder under `static/`. What all of them share is in `src/scene/`: `figure.ts` puts a man together and moves him, `pianist.ts` is the place at the piano and changes one for another, `paint.ts` makes materials, `locks.ts` hair, `seats.ts` a bench, `wrists.ts` what goes with the hands. Please do not change those for one man: if something is missing, ask for it to be added to the interface.

## To add one

His id is one of those in `who.ts`: `gould`, `rachmaninoff`, `jarrett`, `monk`, `chopin`. He is there as soon as both of these are:

- `static/pianist/<id>/man.json` and `man.bin`, with his pictures next to them (`face.webp`, `relief.webp`, `shine.webp` or whatever he names), written by `tools/pianist/pack.py`.
- `src/scene/men/<id>.ts` with `export const man = (): Man => ({ ... })`. Helpers of his own go into `<id>-*.ts`.

Nothing has to be registered. The build finds him, packs `man.bin` into `man.pack`, makes his code a file of its own and puts him in the menu. A man without his figure is left out of the site and Bill Evans sits there instead. Only the man who plays is ever downloaded.

Look at him with `bun run dev` and `?pianist=<id>&camera=pianist`, with any song and any of the four pianos. `evans.ts` is the example, and every field is explained in `man.ts`.

## What he has to say

| Field | For |
| --- | --- |
| `pictures`, `dress` | Textures, and a material for every part of his file by name. The palette has `skin`, `eyes`, `cloth`, `silk`, `horn`, `glass`, `shoes`, `hair`, `strands`, `soft`, `cigarette`, and `make` for anything else. Every material must come from it: that is how he fades. |
| `hair` | Grows his hair from the locks in his file. Short hair can be grown here instead: `part('hair')` is his scalp, and the last argument of `grow` takes hairs of your own. |
| `build` | Puts on more than his file has: a hat (`on: 'head'`), a coat skirt (`'body'`), a cushion (`'seat'`). It also gets the parts that are there (`part`, as in `hair`) and all of man.bin (`bin`), so a part can be given other shapes as three.js morph targets. |
| `sit` | Builds his seat. `bench(s, {...})` is the bench; for a chair use `s.add` and give every material `s.dust(...)`. `s.height` and `s.z` come from his file, `s.floor` from the piano. |
| `sleeves`, `wear` | The part whose sleeves stay in a close view of the hands. What his wrists and fingers wear, and the tone of his hands. |
| `smokes` | Only for those who do. His file then needs `tip`, `along` and `air`. |
| `shoes`, `elbows` | Size and soles, laced boots instead of low shoes (`boot`), or shoes of his own. How near his elbows stay and how much they hang. |
| `camera` | Where he is best seen from at each piano. |
| `listen`, `move`, `after`, `posed`, `hand` | How he plays, below. `posed` comes last, when every bone stands: for what follows from a limb. |

## His file

As `pack.py` writes it: millimetres, x to his right, y up, z towards his back, zero where the hands have it. The bones keep Bill's names, because the arms, legs and feet are found by them: `root`, `spine05` (lowest) to `spine01`, `neck01`, `neck02`, `head`, `clavicle.L`, `upperarm01.L`, `lowerarm01.L`, `upperleg01.L`, `lowerleg01.L`, `foot.L`, `toe.L`, and the same with `.R`. A limb may have more bones along it that go with their parent. Bones of his own (a coat skirt, a beard) hang on any of these and turn with `move`, by name.

A part rides on his skull if it is called `hair`, `eyes`, `frame`, `lens` or `hat`, or has `on: 'head'`. One with `on: 'seat'` stands still. Everything else bends. A skin with `jaw` can open its mouth.

His proportions are his own: a longer upper arm or a lower seat in the file is enough, and his hands still meet the keys. The hands themselves are always the same scanned pair.

## How he plays

`listen(song)` is called once for a song: plan there when he gets up or which hand conducts. `move(m, p)` is asked for any moment in any order, also ahead of time by the film's camera, and may only change `p`. `m` is what the music does at that moment (a nod on each strong note, how loud it is, where the hands are, how high the floor is, what each hand is doing until its next note). The same moment must always look the same, so no clock and no `Math.random`; `chance(n)` is there for what should look like chance.

- **Hips**: `p.shift` in millimetres and `p.hips` in degrees. Standing up is a shift up and forward with the spine bent over. The feet and hands stay where they are and the legs follow, as far as they are long.
- **Spine and head**: `p.turn.spine03 = [nod, turn, tilt]` in degrees, each against the bone below. `add(p, 'head', -4)` adds to it. Nod is negative forwards.
- **Shoulders**: `p.shoulder.L = [nod, turn, tilt]`.
- **Feet**: by themselves the left is on the floor and the right on the pedal. `p.foot.R = { at, turn, bend, much }` puts one elsewhere: crossed under the chair, or up for a stamp. Start from `m.feet.R` and `m.treadle`. Take the right foot off the pedal only as far as `m.foot.up(rise, fall)` says: it is 0 while the song needs the pedal and up to 1 where it does not.
- **Knees**: `p.knee.L` is the way a knee points; his file has the usual one.
- **Hands**: `hand(g, q)` changes only how a hand is held between notes. Multiply every change by `g.up(rise, fall)`, seconds to lift and to come back, so that it is always on the key in time.
- **Face**: `p.gaze`, `p.lid`, `p.mouth`.

## Rings and the colour of the hands

`wear: { tone: { back: [.45, .3, .22], palm, nail, shine, hair }, on: h => [...h.cloths({ coat, shirt }), ring] }`. The tone is what the colour of the scanned hand is multiplied with. `h.cloths()` is the cuff and sleeve; leave it out for bare wrists. A ring: make a torus lying in the xz plane, `const { at, wide, high } = h.finger('ring0', 0.55)`, scale it to those half sizes, `g.applyMatrix4(at)`, and return `{ g, m: h.fades(material, 'gold'), bone: 'ring0', hand: 0 }`. `ring0` is the bone from the knuckle to the next joint, where a ring sits, and `hand` is 0 for the left.

## Tests

`tests/men-<id>.test.ts`. `tests/sit.ts` sits him at any piano without a browser: `const s = sit('gould', man(), file, await song('prelude'), 'grand'); s.at(12, 0.3)`, then `s.bone('head')` is where his head is. `tests/pianist.test.ts` has the checks each of them should pass: arms that reach every note, no broken points, wrists that bend no further than real ones.

`tests/through.test.ts` finds by itself whoever goes through the piano, his seat, the floor or himself, and cloth that comes out through what lies over it. It puts every man together whole (`tests/whole.ts`) and looks where three songs bend him most. For one man: `bun test tests/through.test.ts -t Monk`, and once more with `INSTRUMENT=reed` for the Wurlitzer. Each fault says how deep it is, and in which song and second to open the page to see it. Something that only its material puts in its place, such as a hem laid over a shoe, says so with `mesh.userData.laid`.
