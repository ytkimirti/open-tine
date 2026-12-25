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

1. **Tine and tone bar.** A Rhodes note is a lopsided tuning fork: a thin wire pressed into a metal block, which is bolted under a heavy bar floating on two sprung rubber grommets. `src/model/beam.ts` solves all of that as one structure, so every vibration belongs to both legs and energy passes both ways. Tine lengths come from the cutting chart in the 1979 Rhodes service manual, to within 4 mm. The bars are sized so their lowest resonance is near where recordings of a 1977 Mark I put it, and at the ends of the keyboard where [Münster and Pfeifle](https://www.conforg.fr/isma2014/cdrom/data/articles/000062.pdf) measured it on another one. The tuning spring's mass is then solved so the pair is in tune, and its place on the wire so the second bending mode, the bell in the attack, is near its recorded pitch. `src/model/setup.json` then holds what each key's bell, bar and set-up measured.
2. **Hammer.** The tip is a nonlinear spring that stiffens under a hard blow, integrated at eight times the sample rate while it touches. It pushes on tine and bar together, and a tine that is already ringing changes how the next strike lands.
3. **Decay.** How long each note rings, and how long its bell and its tone bar do, was measured key by key. A wide swing also drags, with the square of its speed, so a hard note first falls faster than a soft one, and it runs a few cents flat. When the key comes up, the felt grips the wide swing well and the last of it hardly at all: the note drops about 25 dB at once and then lingers.
4. **Rails and frame.** Every tone generator pushes on the rails it is mounted to, so with the pedal down a struck note faintly stirs all the others. That is 30 to 50 dB below the note in the bass and fades out towards the treble, as on a piano recorded with its pedal down and up. The blow also reaches the frame that holds the pickups, which is the knock you hear in the attack of a real one even straight off the pickups. One set of 14 frame resonances, felt alike by every key, accounts for it. Three more are for the slap in the air. Keys landing, felt and the pedal are heard through the air instead. *Hammer knock* and *Key noise* in the Sound panel set the two.
5. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark. Its shape was found by working backwards from the recordings below: at every moment, one swing has to explain every harmonic. One curve and one gap turned out to fit all 73 keys, and every other pickup is wired the other way round. The coil and its cable ring at about 4.3 kHz. How high each tine sits and how worn its hammer tip is were read off the same recordings, key by key. *Age* in the Sound panel runs from factory fresh to well used.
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

The tine piano was tuned against Rhodes Classic in Spectrasonics Keyscape, an early-1970s Mark I recorded through its preamp, with Keyscape's own effects and mechanical noise turned off. All 73 keys were played at ten strengths. Only measurements were taken from it: no recording is included here or used to make a sound.

| Distance from the recordings, 35 Hz to 14 kHz | Version 1.1 | Now |
| --- | --- | --- |
| The first tenth of a second | 7.0 dB | 3.8 dB |
| From there to 2.2 seconds | 6.7 dB | 3.1 dB |
| Played phrases | 4.2 to 6.2 dB | 2.2 to 2.8 dB |

One level is shared by all 730 notes and no tone control is allowed for. The phrases were put together from the recorded notes and compared with the engine playing the same MIDI. For scale, two neighbouring strengths of the same key in Keyscape are 4.3 and 3.8 dB apart. The parts of the sound within 10 dB of the loudest are 1.7 dB off. Half of the strengths were kept out of the final tuning, and the model came as close to those (3.9 and 3.1 dB) as to the others (3.8 and 2.9 dB).

What is still missing: the top octave is 3 to 6 dB off, and the very hardest blows are less bright in the attack than they should be. Version 1.1 was tuned to [another Mark I, from 1977](https://github.com/sfzinstruments/jlearman.jRhodes3d), so part of its distance is the difference between two real pianos.

The reed piano was compared with an EP200 in the same spirit but less closely: usually 3.4 dB over the first ten harmonics.

The grand was tuned note by note against recordings of a sampled 7-foot grand at six strengths. Over third octaves it is usually 4.2 dB away in the attack and 5.6 dB after it. For scale, two neighbouring strengths of the recorded piano are 6.4 and 6.2 dB apart, and two neighbouring keys 4.4 and 7.6 dB. The top octave and a half is the weakest part.

The hammers' speed and weight, the grommets' stiffness, the rails' mass and the speakers are estimates chosen to match.

## Rebuild the data

| Command | Output |
| --- | --- |
| `bun run scale` | `src/model/scale.json`, the 73 tine and tone bar pairs, and `reeds.json`, the 64 reeds |
| `INSTRUMENT=reed bun tools/voice.ts` | `src/model/trim-reed.json`, even loudness from reed to reed |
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
