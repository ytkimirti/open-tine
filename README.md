# Open Tine

A 73-key tine electric piano in the browser. Play it, pull it apart while it plays, and watch every tine swing past its pickup. Every sound comes from a physical model running live. There are no samples.

Inspired by [Open Grand](https://github.com/o-zhu/open_grand), which does this for a concert grand.

## Views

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
bun run build    # static site in dist/
```

## How the sound works

1. **Tine and tone bar.** A Rhodes note is a lopsided tuning fork: a thin wire pressed into a metal block, which is bolted under a heavy bar floating on two sprung rubber grommets. `src/model/beam.ts` solves all of that as one structure, so every vibration belongs to both legs and energy passes both ways. Tine lengths come from the cutting chart in the 1979 Rhodes service manual, to within 4 mm. The bars are sized so their lowest resonance matches eight of the nine that [Münster and Pfeifle](https://www.conforg.fr/isma2014/cdrom/data/articles/000062.pdf) measured on a Mark I. The tuning spring's mass is then solved so the pair is in tune.
2. **Hammer.** The tip is a nonlinear spring that stiffens under a hard blow, integrated at eight times the sample rate while it touches. It pushes on tine and bar together, and a tine that is already ringing changes how the next strike lands.
3. **Decay.** How long a note rings follows from how much of its motion reaches the rubber, plus the loss in the steel itself. That is why some notes sing longer than their neighbours.
4. **Rails and frame.** Every tone generator pushes on the rails it is mounted to, so with the pedal down a struck note faintly stirs all the others. In the model that is 35 to 50 dB below the note. The blow also reaches the frame that holds the pickups, which is the knock you hear in the attack of a real one even straight off the pickups. The frame's 14 resonances were measured from the recordings below. Keys landing, felt and the pedal are heard through the air instead. *Hammer knock* and *Key noise* in the Sound panel set the two.
5. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark.
6. **Preamp, effects, cabinet, room.** `src/audio/fx.ts`.

Every control glides, so turning one while notes ring does not click.

`tools/fit.sh` compares the model with recordings of a 1977 Mark I. Decay rates and the first few harmonics track it across most of the keyboard. The knock is within about 10 dB on most keys. The second octave is brighter than the recordings when played hard, and the fourth harmonic is too weak in quiet notes. The hammer's speed and weight, the grommets' stiffness, the rails' mass, the pole's width and the pickup settings are estimates chosen to match.

## Rebuild the data

| Command | Output |
| --- | --- |
| `bun tools/scale.ts` | `src/model/scale.json`, the 73 tine and tone bar pairs |
| `bun tools/voice.ts` | `src/model/trim.json`, even loudness from key to key |
| `bun tools/music.ts` | `src/music/pieces.json`, the setlist |
| `bun tools/render.ts out` | Every piece as a WAV |
| `bun tools/collide.ts` | Nothing, or a list of moving parts that pass through each other |

## Credits

- Mechanism drawings, tine lengths and hammer tip zones: Rhodes service manual (1979), via [fenderrhodes.com](https://www.fenderrhodes.com).
- Tone bar resonances and high-speed camera observations: M. Münster and F. Pfeifle, *Non-Linear Behaviour in Sound Production of the Rhodes Piano*, ISMA 2014.
- Reference recordings, used for comparison only and not included: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, CC BY 4.0.
- Satie, *Gymnopédie No. 1* (typeset by Evin Robertson), Debussy, *Clair de lune* (Keith OHara) and Bach, *Prelude BWV 847*: public domain editions from the [Mutopia Project](https://www.mutopiaproject.org). Timing, dynamics and pedal were added here.
- *Suitcase Weather*, *Rubber Grommet* and *After the Last Set* were written for this project.
- [three.js](https://threejs.org) (MIT). Caprasimo and Figtree (SIL Open Font License).

Rhodes is a trademark of its owner. This project is not connected with it.

MIT licence.
