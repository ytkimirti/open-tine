# Open Tine

A 73-key tine electric piano in the browser. Play it, pull it apart while it plays, and watch every tine swing past its pickup. Every sound comes from a physical model running live. There are no samples.

Inspired by [Open Grand](https://github.com/o-zhu/open_grand), which does this for a concert grand.

## Views

| View | What it shows |
| --- | --- |
| **Piano** | The whole instrument in 3D, playable with the mouse. Seven cameras, including an exploded view and the harp tilted up to its service position. |
| **Action** | One key taken out and slowed down, with contact force, tine position and pickup voltage. |
| **Harp** | All 73 tines, each fanned out by how far it is swinging. Slow replay shows a frozen moment at 1/160 speed. |
| **Pickup** | The tine in the magnet's field, the flux curve, the voltage and its harmonics. Drag the tine to voice the piano. |
| **Score** | The performance as falling notes. |

Colours always mean the same thing: the five hardness zones of the hammer tips, from soft rubber in the bass to wrapped wood in the treble.

Keys: `A` to `K` play, `Z` and `X` change octave, `Shift` is the pedal, `Space` plays or pauses. MIDI keyboards work, and you can drop a MIDI file on the page.

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
bun run dev      # http://localhost:4873
bun run test
bun run build    # static site in dist/
```

## How the sound works

1. **Tine.** `src/model/beam.ts` solves each tine as a tapered steel cantilever with the tuning spring as a point mass. Lengths come from the cutting chart in the 1979 Rhodes service manual, to within 4 mm. The spring's mass is solved so the note is in tune.
2. **Hammer.** The rubber tip is a nonlinear spring, integrated at eight times the sample rate while it touches the tine. A tine that is already ringing changes how the next strike lands.
3. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark.
4. **Preamp, effects, cabinet, room.** `src/audio/fx.ts`.

`tools/fit.sh` compares the model with recordings of a 1977 Mark I. Decay rates and the first few harmonics track it across most of the keyboard. The lowest octave is brighter than the recordings when played hard. The hammer's weight, the pole's width and the pickup settings are estimates chosen to match.

## Rebuild the data

| Command | Output |
| --- | --- |
| `bun tools/scale.ts` | `src/model/scale.json`, the 73 tines |
| `bun tools/voice.ts` | `src/model/trim.json`, even loudness from key to key |
| `bun tools/music.ts` | `src/music/pieces.json`, the setlist |
| `bun tools/render.ts out` | Every piece as a WAV |

## Credits

- Mechanism drawings, tine lengths and hammer tip zones: Rhodes service manual (1979), via [fenderrhodes.com](https://www.fenderrhodes.com).
- Reference recordings, used for comparison only and not included: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, CC BY 4.0.
- Satie, *Gymnopédie No. 1* (typeset by Evin Robertson), Debussy, *Clair de lune* (Keith OHara) and Bach, *Prelude BWV 847*: public domain editions from the [Mutopia Project](https://www.mutopiaproject.org). Timing, dynamics and pedal were added here.
- *Suitcase Weather*, *Rubber Grommet* and *After the Last Set* were written for this project.
- [three.js](https://threejs.org) (MIT). Caprasimo and Figtree (SIL Open Font License).

Rhodes is a trademark of its owner. This project is not connected with it.

MIT licence.
