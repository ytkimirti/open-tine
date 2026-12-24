# Open Tine

Two electric pianos you can play, pull apart while they play, and watch from the inside. Every sound comes from a physical model running live. There are no samples.

- **[Open Tine](https://open-tine.vercel.app)**: 73 keys, after the Rhodes. A rubber tip strikes a steel tine in front of a magnetic pickup.
- **[Open Reed](https://open-tine.vercel.app/reed/)**: 64 keys, after the Wurlitzer 200. A felt hammer strikes a steel reed that swings through a slot in a charged plate.

Play them in the browser, or **[download the plugin](https://github.com/ytkimirti/open-tine/releases/latest)** (VST3, Audio Unit and a standalone app, for macOS, Windows and Linux). It holds both pianos and shows the same live 3D view.

| Open Tine | Open Reed |
| --- | --- |
| ![The tine piano](static/open-tine.jpg) | ![The reed piano](static/open-reed.jpg) |

![Open Reed](static/open-reed.jpg)

Inspired by [Open Grand](https://github.com/o-zhu/open_grand), which does this for a concert grand.

## Views

These are the tine piano's. The reed piano has the same five, with reeds, felt hammers and slots.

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
bun run build    # static site in dist/, the reed piano in dist/reed/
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

1. **Tine and tone bar.** A Rhodes note is a lopsided tuning fork: a thin wire pressed into a metal block, which is bolted under a heavy bar floating on two sprung rubber grommets. `src/model/beam.ts` solves all of that as one structure, so every vibration belongs to both legs and energy passes both ways. Tine lengths come from the cutting chart in the 1979 Rhodes service manual, to within 4 mm. The bars are sized so their lowest resonance matches eight of the nine that [Münster and Pfeifle](https://www.conforg.fr/isma2014/cdrom/data/articles/000062.pdf) measured on a Mark I. The tuning spring's mass is then solved so the pair is in tune.
2. **Hammer.** The tip is a nonlinear spring that stiffens under a hard blow, integrated at eight times the sample rate while it touches. It pushes on tine and bar together, and a tine that is already ringing changes how the next strike lands.
3. **Decay.** How long a note rings follows from how much of its motion reaches the rubber, plus the loss in the steel itself. That is why some notes sing longer than their neighbours.
4. **Rails and frame.** Every tone generator pushes on the rails it is mounted to, so with the pedal down a struck note faintly stirs all the others. In the model that is 35 to 50 dB below the note. The blow also reaches the frame that holds the pickups, which is the knock you hear in the attack of a real one even straight off the pickups. The frame's 14 resonances were measured from the recordings below. Keys landing, felt and the pedal are heard through the air instead. *Hammer knock* and *Key noise* in the Sound panel set the two.
5. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark. How high each tine sits, how far it is from its pole and how worn its hammer tip is were read off the recordings, key by key. *Age* in the Sound panel runs from factory fresh to well used.
6. **Preamp, effects, speakers, room.** `src/audio/fx.ts`. The preamp has two uneven stages, so soft notes stay clean and loud ones lean over. The cabinet is heard by two microphones, and the room has separate first reflections before its tail.

### The reed piano

The same engine with different parts. Each reed is solved as a tapered steel strip with a pyramid of solder on its tip, and the solder is what tunes it. The reed is one side of a capacitor and the plate around it is the other, so the voltage follows how much of the reed is still inside its slot. That is what growls when you play hard. The five zones are the five sizes of steel blank.

Its action is drawn from figure 2 of the Series 200 service manual and really works: `src/scene/reed/linkage.ts` finds, for every key position, where the fly pushes the hammer, where it lets go (about 1/8 inch from the reed) and where it catches it again.

Every control glides, so turning one while notes ring does not click.

### How close it is

Both pianos were compared with recordings of real ones: a 1977 Mark I and an EP200. Over the first ten harmonics, at every recorded loudness, the usual difference is 2.7 dB for the tine piano and 3.4 dB for the reed piano, with outliers that bring the RMS to 6.7 and 7.5 dB. Notes usually die away within 1 dB per second of the right rate.

The hammers' speed and weight, the grommets' stiffness, the rails' mass, the pole's width, the pickup settings and the speakers are estimates chosen to match.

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
- Reference recordings, used for comparison only and not included: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, CC BY 4.0, and [E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos) by Greg Sullivan, CC BY 3.0.
- Satie, *Gymnopédie No. 1* (typeset by Evin Robertson), Debussy, *Clair de lune* (Keith OHara) and Bach, *Prelude BWV 847*: public domain editions from the [Mutopia Project](https://www.mutopiaproject.org). Timing, dynamics and pedal were added here.
- *Suitcase Weather*, *Rubber Grommet* and *After the Last Set* were written for this project.
- [three.js](https://threejs.org) (MIT). [JUCE](https://juce.com) (AGPLv3) in the plugin. Caprasimo and Figtree (SIL Open Font License).

Rhodes and Wurlitzer are trademarks of their owners. VST is a trademark of Steinberg Media Technologies GmbH. This project is not connected with them.

The code is under the MIT licence. The built plugin contains JUCE, so the plugin you download is under the AGPLv3.
