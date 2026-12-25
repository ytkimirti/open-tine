# Open Tine

Two electric pianos and a grand you can play, pull apart while they play, and watch from the inside. Every sound comes from a physical model running live. There are no samples.

- **[Open Tine](https://open-tine.vercel.app)**: 73 keys, after the Rhodes. A rubber tip strikes a steel tine in front of a magnetic pickup.
- **[Open Reed](https://open-tine.vercel.app/reed/)**: 64 keys, after the Wurlitzer 200. A felt hammer strikes a steel reed that swings through a slot in a charged plate.
- **[Open String](https://open-tine.vercel.app/string/)**: 88 keys, after a concert-size grand. A felt hammer strikes one, two or three steel strings over a wooden soundboard. In the browser only for now.

Play them in the browser, or **[download the plugin](https://github.com/ytkimirti/open-tine/releases/latest)** (VST3, Audio Unit and a standalone app, for macOS, Windows and Linux). It holds the two electric pianos and shows the same live 3D view.

| Open Tine | Open Reed | Open String |
| --- | --- | --- |
| ![The tine piano](static/open-tine.jpg) | ![The reed piano](static/open-reed.jpg) | ![The grand piano](static/open-string.jpg) |

Inspired by [Open Grand](https://github.com/o-zhu/open_grand), which does this for a concert grand.

## Views

These are the tine piano's. The reed piano has the same five, with reeds, felt hammers and slots. The grand shows its strings from above and, in place of the pickup, the level and fade of every overtone.

| View | What it shows |
| --- | --- |
| **Piano** | The whole instrument in 3D, playable with the mouse. Eight cameras, including one beside the ringing tines, an exploded view and the harp tilted up to its service position. |
| **Action** | One key taken out with the rails that carry it, cut open at its pins, following whatever you play in real time. *Slow motion* replays each strike with contact force, tine position and pickup voltage. *Close-up* moves in on the tine, the block that holds it and the tone bar. |
| **Harp** | All 73 tines, each fanned out by how far it is swinging, with the wire bending inside. |
| **Pickup** | The tine in the magnet's field, the flux curve, the voltage and its harmonics. Drag the tine to voice the piano. |
| **Score** | The performance as falling notes. |

The metal moves the way the sound engine says it is moving. Every mode of every tine, and of its tone bar, keeps its real frequency and size, and the **Vibration** slider runs that motion anywhere from real time, where it starts, down to 1/400. Anything still too fast for the screen is blurred by how long the wire spends at each point, as a camera would see it. Small swings are enlarged up to eight times.

Colours always mean the same thing: the five hardness zones of the hammer tips, from soft rubber in the bass to wrapped wood in the treble.

Keys: `A` to `K` play, `Z` and `X` change octave, `Shift` is the pedal, `Space` plays or pauses. MIDI keyboards work, and you can drop a MIDI file on the page.

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
bun run dev      # http://localhost:4873
bun run test
bun run build    # static site in dist/, the others in dist/reed/ and dist/string/
```

## Build the plugin

Needs CMake, a C++17 compiler and the web build, which goes inside the plugin. JUCE is downloaded for you.

```sh
bun install && bun run build
cmake -S plugin -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
```

The results land in `build/OpenTine_artefacts/Release`. On Linux you also need the packages listed in [`.github/workflows/plugin.yml`](.github/workflows/plugin.yml), which builds, validates and publishes all three systems when a `v*` tag is pushed.

The sound runs in C++ (`plugin/src/Engine.h` and `Fx.h`), a copy of the web engine. `tests/plugin.test.ts` plays the same notes through both and fails if they drift apart. After changing the engine's data, run `bun tools/plugin-data.ts`.

## How the sound works

1. **Tine and tone bar.** A Rhodes note is a lopsided tuning fork: a thin wire pressed into a metal block, which is bolted under a heavy bar floating on two sprung rubber grommets. `src/model/beam.ts` solves all of that as one structure, so every vibration belongs to both legs and energy passes both ways. Tine lengths come from the cutting chart in the 1979 Rhodes service manual, to within 4 mm. The bars are sized so their lowest resonance is where recordings of a 1977 Mark I put it, and at the ends of the keyboard where [Münster and Pfeifle](https://www.conforg.fr/isma2014/cdrom/data/articles/000062.pdf) measured it on another one. The tuning spring's mass is then solved so the pair is in tune, and its place on the wire so the second bending mode, the bell in the attack, has its recorded pitch.
2. **Hammer.** The tip is a nonlinear spring that stiffens under a hard blow, integrated at eight times the sample rate while it touches. It pushes on tine and bar together, and a tine that is already ringing changes how the next strike lands.
3. **Decay.** How long a note rings follows from how much of its motion reaches the rubber, plus the loss in the steel itself. That is why some notes sing longer than their neighbours. A wide swing also drags, with the square of its speed, so a hard note first falls two or three times as fast as a soft one. When the key comes up, the felt grips the wide swing well and the last of it hardly at all: the note drops 40 dB at once and then lingers.
4. **Rails and frame.** Every tone generator pushes on the rails it is mounted to, so with the pedal down a struck note faintly stirs all the others. That is 30 to 50 dB below the note in the bass and fades out towards the treble, as on a piano recorded with its pedal down and up. The blow also reaches the frame that holds the pickups, which is the knock you hear in the attack of a real one even straight off the pickups. The frame's 17 resonances were measured from the recordings below. Keys landing, felt and the pedal are heard through the air instead. *Hammer knock* and *Key noise* in the Sound panel set the two.
5. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark. Its shape was found by working backwards from 65 recorded notes: at every moment, one swing has to explain every harmonic. A long, sharp edge does, and a blunt pole does not. The frame's shaking moves the tines too, so it colours the note instead of only adding to it. How high each tine sits, how far it is from its pole and how worn its hammer tip is were read off the same recordings, key by key. *Age* in the Sound panel runs from factory fresh to well used.
6. **Preamp, effects, speakers, room.** `src/audio/fx.ts`. The preamp has two uneven stages, so soft notes stay clean and loud ones lean over. The cabinet is heard by two microphones, and the room has separate first reflections before its tail.

### The reed piano

The same engine with different parts. Each reed is solved as a tapered steel strip with a pyramid of solder on its tip, and the solder is what tunes it. The reed is one side of a capacitor and the plate around it is the other, so the voltage follows how much of the reed is still inside its slot. That is what growls when you play hard. The five zones are the five sizes of steel blank.

Its action is drawn from figure 2 of the Series 200 service manual and really works: `src/scene/reed/linkage.ts` finds, for every key position, where the fly pushes the hammer, where it lets go (about 1/8 inch from the reed) and where it catches it again.

### The grand

`src/audio/grand.ts`, with its numbers in `src/model/strings.json` and `board.json`.

1. **Hammer.** The felt stiffens as it is squeezed, so a hard blow is shorter and brighter. The hammer meets the moving strings four times per sample.
2. **Strings.** They are stiff, so their overtones run sharp. Each overtone is three slightly different swings, which gives the quick first fall, the long tail and the slow beating of a real unison.
3. **Board.** It decides how much of every overtone reaches each ear, and it knocks when the hammer lands.
4. **Pedal.** With the dampers up, all the other strings ring along with what you play. They leave and land one by one.

The swings run in WebAssembly, sixteen at a time.

Every control glides, so turning one while notes ring does not click.

### How close it is

The tine piano was tuned against [65 notes of a 1977 Mark I](https://github.com/sfzinstruments/jlearman.jRhodes3d), recorded straight from the pickups at up to five strengths. No recording is used to make a sound.

| Against the recordings | Version 1.0 | Now |
| --- | --- | --- |
| Whole sound, 35 Hz to 14 kHz, first 2.6 seconds | 4.6 dB | 3.1 dB |
| First ten harmonics, usual difference | 3.1 dB | 1.9 dB |
| How far a note falls in a second | 0.9 dB off | 0.4 dB off |

The whole-sound figure allows for one smooth tone curve shared by every note and takes the model's closest strength for each recording. For scale, it puts two real electric pianos of this kind 7.2 dB apart, and two neighbouring strengths of the same key on the same piano 5.2 dB apart. The pickup's shape was fitted on all 65 recordings, but 26 of them were kept out of the key-by-key tuning. It came within 3.2 dB of those and 3.1 dB of the others.

What is still missing is a faint bright tick in the first hundredth of a second, most of all in the top two octaves.

The reed piano was compared with an EP200 in the same spirit but less closely: usually 3.4 dB over the first ten harmonics.

The grand was tuned note by note against recordings of a sampled 7-foot grand at six strengths. Over third octaves it is usually 4.2 dB away in the attack and 5.6 dB after it. For scale, two neighbouring strengths of the recorded piano are 6.4 and 6.2 dB apart, and two neighbouring keys 4.4 and 7.6 dB. The top octave and a half is the weakest part.

The hammers' speed and weight, the grommets' stiffness, the rails' mass and the speakers are estimates chosen to match.

## Rebuild the data

| Command | Output |
| --- | --- |
| `bun run scale` | `src/model/scale.json`, the 73 tine and tone bar pairs, and `reeds.json`, the 64 reeds |
| `bun tools/voice.ts` | `src/model/trim.json`, even loudness from key to key. With `INSTRUMENT=reed`, `trim-reed.json` |
| `bun tools/plugin-data.ts` | `plugin/src/Data.h`, everything the C++ engine needs |
| `bun tools/music.ts` | `src/music/pieces.json`, the setlist |
| `bun tools/render.ts out` | Every piece as a WAV |
| `bun tools/collide.ts` | A list of moving parts that pass through each other, if any do |

## Credits

- Mechanism drawings, tine lengths and hammer tip zones: Rhodes service manual (1979), via [fenderrhodes.com](https://www.fenderrhodes.com).
- Tone bar resonances and high-speed camera observations: M. Münster and F. Pfeifle, *Non-Linear Behaviour in Sound Production of the Rhodes Piano*, ISMA 2014.
- Reed piano mechanism and circuit: Wurlitzer Series 200 service manual. Reed and pickup measurements gathered by [OpenWurli](https://github.com/hal0zer0/openwurli).
- Reference recordings, used for comparison only and not included: the electric piano of the [RWC Music Database](https://zenodo.org/records/17170844), CC BY-NC 4.0, [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, CC BY 4.0, and [E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos) by Greg Sullivan, CC BY 3.0.
- Satie, *Gymnopédie No. 1* (typeset by Evin Robertson), Debussy, *Clair de lune* (Keith OHara) and Bach, *Prelude BWV 847*: public domain editions from the [Mutopia Project](https://www.mutopiaproject.org). Timing, dynamics and pedal were added here.
- *Suitcase Weather*, *Rubber Grommet* and *After the Last Set* were written for this project.
- [three.js](https://threejs.org) (MIT). [JUCE](https://juce.com) (AGPLv3) in the plugin. Caprasimo and Figtree (SIL Open Font License).

Rhodes and Wurlitzer are trademarks of their owners. VST is a trademark of Steinberg Media Technologies GmbH. This project is not connected with them.

The code is under the MIT licence. The built plugin contains JUCE, so the plugin you download is under the AGPLv3.
