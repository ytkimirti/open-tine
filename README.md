# Open Tine

Two electric pianos, a grand and an upright you can play, pull apart while they play, and watch from the inside. Every sound comes from a physical model running live. There are no samples.

- **[Rhodes](https://open-tine.vercel.app/?piano=rhodes)**: 73 keys. A rubber tip strikes a steel tine in front of a magnetic pickup.
- **[Wurlitzer](https://open-tine.vercel.app/?piano=wurlitzer)**: 64 keys, after the 200 series. A felt hammer strikes a steel reed that swings through a slot in a charged plate.
- **[Grand piano](https://open-tine.vercel.app/?piano=grand)**: 88 keys, after a concert-size grand. A felt hammer strikes one, two or three steel strings over a wooden soundboard. In the browser only for now.
- **[Upright piano](https://open-tine.vercel.app/?piano=upright)**: 88 keys and no front panel, so its whole action shows. The body is [OpenPiano](https://github.com/qiao/openpiano)'s; the strings, the sound and the hands are the grand's. In the browser only for now.

Play them in the browser, or **[download the plugin](https://github.com/ytkimirti/open-tine/releases/latest)** (VST3, Audio Unit and a standalone app, for macOS, Windows and Linux). It holds the two electric pianos and shows the same live 3D view.

| Rhodes | Wurlitzer | Grand piano | Upright piano |
| --- | --- | --- | --- |
| ![The tine piano](static/open-tine.jpg) | ![The reed piano](static/wurlitzer.jpg) | ![The grand piano](static/grand.jpg) | ![The upright piano](static/upright.jpg) |

Inspired by [Open Grand](https://github.com/o-zhu/open_grand), which does this for a concert grand.

## Instruments

Any song plays on any instrument. Pick the song and the piano next to each other at the bottom left; both lists can be searched and used with the arrow keys and Enter (/ opens the songs, P the pianos). A song from a record brings the piano that was tuned to it, and you can change it after that: a grand, an upright, a Rhodes or a Wurlitzer, as it was measured or tuned to a record. The piano changes in place: the song plays on and the camera stays where it is. The grand comes tuned to Bill Evans’s solo records and to Keith Jarrett, the reed piano to the electric piano in “For My Ladies”, and the tine piano to the Rhodes in Alfa Mist’s “Keep On” and Chick Corea’s “Crystal Silence”. A matched sound is a small file of numbers in `static/sounds` (tuning, the level and fade of every overtone, hammer, room, tape) that the same physical model plays with. It holds no audio.

Whoever a song belongs to sits at the piano: Bill Evans for his records and for every song that brings nobody else, Keith Jarrett for his, Sergei Rachmaninoff for his own music (the recordings are Nikolai Lugansky’s), and Glenn Gould, Frédéric Chopin and Thelonious Monk for theirs. Each has his own seat, clothes and way of playing. The view menu seats any of them for any song, and so does `?pianist=` in the address with `evans`, `gould`, `rachmaninoff`, `jarrett`, `monk` or `chopin`. Whoever made the record stays named under the title. A man whose figure is not in `static/pianist` yet is left out of the site, and Bill Evans sits there instead. How to add one: [src/scene/men/README.md](src/scene/men/README.md).

The figures are unofficial tributes, made by hand after photographs, films and portraits. Neither the musicians nor their estates are connected with this project or have approved it.

## Views

All of them are one 3D scene, and going from one to the next is one camera move. These are the tine piano's. The reed piano has the same three, with reeds, felt hammers and slots. In place of the pickup, the grand shows one string and the level and fade of every overtone.

| View | What it shows |
| --- | --- |
| **Piano** | The whole instrument in 3D. **Top view** (or T) shows the keys from above for learning a song, and a second press goes back. There are cameras for the whole piano, the hands, the works and the pianist, and a slider takes the piano apart. When a piece plays, its notes come down from above as slabs of coloured glass, stand on their keys, light up as they land and shine on the keys and the lacquer around them. The left hand is blue and the right hand yellow to orange, light for a white key and deep for a black one. They can be turned off in the view menu, or with N. The view menu also has eight lights: a lamp beside the keys, a studio, a concert stage, the evening sun, moonlight, a bright day, a jazz club, and a stage in Kongsberg, Norway, in black and white, after a [photograph of Bill Evans there in 1970](https://commons.wikimedia.org/wiki/File:1970_Kongsberg_Jazz_-_Bill_Evans_Trio.tif). The jazz club is a whole room, a basement in New York about 1961, with a velvet curtain, a bar, tables with candles and people who listen. You can turn and zoom in it as anywhere else: the camera stops at the walls, and whoever sits in the way is not there while it is. L goes to the next one. **Learn** is for reading a song: seen from so far away that nothing gets smaller with distance, the notes fall down a plain board like a piano roll, flat, each with its name, in a lane that goes up from its key and is darker for a black one. You look almost straight down on the keys, with plain dark gaps between them, and the hands are a little see-through. The keys and fingers that play the notes take on the same colours, and a second press goes back. |
| **Cinema** | A film of the performance in a jazz club, cut to the music (C). It is about the playing: most of it shows hands, keys, hammers and strings. The film reads the notes first and plans itself by them: a run gets a camera that goes along with it, chords are seen from above or at the hammers that strike them, and where a sound is left to ring you see what rings. The song is taken apart into acts of about half a minute, each with a light of its own (amber, blue, rose, gold), and each opened by a big move of the camera. Cuts wait for a note that begins something, and come in quick runs when much is going on. Where the song is at its fullest the piano floats apart while he goes on playing, and closes again. A long song has one act in black and white, as on television in 1965. It also has one in which sound is the only light: the lamps go out, every note sends out a wave that shows the piano in rings, bass like embers and treble like ice, his fingers leave threads of light, the strings of the grand are seen swinging, and sand gathers into the figures the notes make. The light comes up with the first notes, moves with how he plays, and goes down at the end. The same moment of a song is always the same picture. `src/scene/phrase.ts` reads what is played, `src/scene/cinema.ts` holds every shot and light, `src/scene/club.ts` the club, `src/scene/sound.ts` the light that sound makes. In the lights Concert, Evening and Night the club keeps their colours; in the bright ones there is no club. Falling notes stay away unless you press N. Drag to take the camera yourself; F fills the screen. |
| **Close up** | Six cameras that follow the hands. Near the keys the lamp comes down beside them, shadows are sharp where a finger touches and soft further away, the keys mirror the hands, light shines through the edges of the skin, and only the hands are in focus. |
| **Action** | The piano comes apart around one key, left standing with the rails that carry it and cut open at its pins, following whatever you play in real time. *Slow motion* replays each strike with contact force, tine position and pickup voltage. *Close-up* moves in on the tine, the block that holds it and the tone bar. |
| **Pickup** | On to the end of that key's tine in the magnet's field, at its true size, with the flux curve, the voltage and its harmonics beside it. Drag the tine to voice the piano. |

The metal moves the way the sound engine says it is moving. Every mode of every tine, and of its tone bar, keeps its real frequency and size, and is shown in real time. Anything too fast for the screen is blurred by how long the wire spends at each point, as a camera would see it. Small swings are enlarged up to eight times.

Colours always mean the same thing: the five hardness zones of the hammer tips, from soft rubber in the bass to wrapped wood in the treble.

Keys: `Space` plays or pauses, `C` starts and ends the film, `Z` and `X` go back and forward 2.5 seconds (hold them to run through the song), `Q` and `W` slow it down and speed it up. The notes stay in sight while it is stopped. In **Learn**, scrolling up and down on a touchpad moves through the song, sideways moves along the keys, and a pinch makes them wider or narrower. MIDI keyboards work, and connect by themselves once you have allowed it; the keys you hold glow green, even under the hands. You can drop a MIDI file on the page. While a song plays and the mouse rests, the controls fade away.

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
bun run dev      # http://localhost:4873
bun run test
bun run build    # static site in dist/. One page; src/kinds/ gives each piano its own copy of the shared code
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
4. **Rails and frame.** Every tone generator pushes on the rails it is mounted to, so with the pedal down a struck note faintly stirs all the others. That is 30 to 50 dB below the note in the bass and fades out towards the treble, as on a piano recorded with its pedal down and up. The blow also reaches the frame that holds the pickups, which is the knock you hear in the attack of a real one even straight off the pickups. One set of 14 frame resonances, felt alike by every key, accounts for it. Five more are for the short bright click of the hammer. *Hammer knock* in the Sound panel sets it.
5. **Pedal and mechanism.** Pressing the pedal lifts 73 pieces of felt off 73 tines, each with a small pluck, and letting go drops them back. That is most of what you hear of the pedal alone, together with a thump on the harp and the brush of felt. Keys landing, keys and dampers coming back and the pedal's own knocks are also heard through the air, by twelve resonances of the case. *Key noise* sets those.
6. **Pickup.** The voltage is the rate of change of the flux through the coil. That curve is what turns a nearly pure swing into bell and bark. Its shape was found by working backwards from recordings: at every moment, one swing has to explain every harmonic. One curve and one gap turned out to fit all 73 keys, and every other pickup is wired the other way round. The coil and its cable ring at about 4.3 kHz. How high each tine sits and how worn its hammer tip is were read off the same recordings, key by key. *Age* in the Sound panel runs from factory fresh to well used.
7. **Preamp, effects, speakers, room.** `src/audio/fx.ts`. The preamp has two uneven stages, so soft notes stay clean and loud ones lean over. The cabinet is heard by two microphones, and the room has separate first reflections before its tail.

### The reed piano

The same engine with different parts. Each reed is solved as a tapered steel strip with a pyramid of solder on its tip, and the solder is what tunes it. The reed is one side of a capacitor and the plate around it is the other, so the voltage follows how much of the reed is inside its slot. Working backwards from recordings gave a simple law: the capacitance climbs in a straight line while the reed rises into its slot, stays level while it fills it, and falls again as it leaves, with every corner rounded by the gap. Reeds rest just below the middle, so a soft note stays on the slope and sounds almost pure, and a hard one runs into the corners. That is what growls when you play hard. The five zones are the five sizes of steel blank.

Its action is drawn from figure 2 of the Series 200 service manual and really works: `src/scene/reed/linkage.ts` finds, for every key position, where the fly pushes the hammer, where it lets go (about 1/8 inch from the reed) and where it catches it again.

### The grand

`src/audio/grand.ts`, with its numbers in `src/model/strings.json` and `board.json`.

1. **Hammer.** The felt stiffens as it is squeezed, so a hard blow is shorter and brighter. The hammer meets the moving strings four times per sample.
2. **Strings.** They are stiff, so their overtones run sharp. Each overtone is three slightly different swings, which gives the quick first fall, the long tail and the slow beating of a real unison. A swinging string is also pulled longer twice a swing, so on a piano tuned to a record it rings at the sums of two overtones too. That is the metallic edge of a loud note.
3. **Board.** It decides how much of every overtone reaches each ear, and it knocks when the hammer lands.
4. **Pedal.** With the dampers up, all the other strings ring along with what you play. They leave and land one by one.

The swings run in WebAssembly, sixteen at a time.

#### A performance from a record

A song matched to a record comes with a second file, `static/takes/<id>.heard`, read by `src/match/heard.ts`. Below 2.2 kHz it takes over from the strings above:

- Each overtone of each key is four fading waves a little apart in pitch. The file says how strong, and at what point of its swing, each wave starts in every single blow, solved against the record itself, room included.
- The first 60 ms of a blow also have sounds that are not notes. They come from one small picture per key, 47 Hz by 5 ms, coloured in with noise.
- From one second after its blow a wave fades as slowly as the piano's own string does, so that long chords ring out as they should.

Above 2.2 kHz, and for anything you play yourself, the strings, board and room go on as before. The same happens when you change the piano, its age or the room, because the file only fits the sound as recorded.

Every control glides, so turning one while notes ring does not click.

### The upright

It plays the grand's model, note for note, so any record the grand is tuned to works here too. Only what you see is its own. `src/upright/` reads OpenPiano's parts and turns each key, wippen, hammer and damper about its own pin.

### How close it is

Both pianos were tuned against Spectrasonics Keyscape: the tine piano against Rhodes Classic, an early-1970s Mark I, and the reed piano against its Wurlitzer 140B, each with Keyscape's own effects turned off. Every key was played at ten strengths or more, and the pedal and the mechanism were recorded on their own. Only measurements were taken: no recording is included here or used to make a sound.

Six performances were then played by Keyscape and by this engine from the same MIDI, pedal and mechanical noise included. This is the average difference over 60 bands from 35 Hz to 14 kHz every 50 milliseconds, for everything within 57 dB of the loudest moment.

| | Version 1.1 | Now |
| --- | --- | --- |
| Tine piano | 4.4 to 7.3 dB | 2.5 to 4.0 dB |
| Reed piano | 5.3 to 8.1 dB | 3.5 to 4.8 dB |

What is still missing: loud bass notes keep a little too much of their nasal overtones, the top octave is the least accurate, and the soft swell of hiss after the reed piano's pedal goes down is not there.

The grand was tuned note by note against recordings of a sampled 7-foot grand at six strengths. Over third octaves it is usually 4.2 dB away in the attack and 5.6 dB after it. For scale, two neighbouring strengths of the recorded piano are 6.4 and 6.2 dB apart, and two neighbouring keys 4.4 and 7.6 dB. The top octave and a half is the weakest part.

The hammers' speed and weight, the grommets' stiffness, the rails' mass and the speakers are estimates chosen to match.

## Rebuild the data

| Command | Output |
| --- | --- |
| `bun run scale` | `src/model/scale.json`, the 73 tine and tone bar pairs, and `reeds.json`, the 64 reeds |
| `bun tools/plugin-data.ts` | `plugin/src/Data.h`, everything the C++ engine needs |
| `bun tools/music.ts` | `src/music/pieces.json`, the setlist |
| `bun tools/log.ts` | `usage/events.jsonl`, what everyone on the site played, pressed and pointed at, and how well it ran for them (`src/usage.ts`, `src/measure.ts`). `?log=off` on the page ends it in that browser, `?who=name` puts a name on it |
| `bun tools/report.ts` | The same in short: who, how fast it loads, late pictures by computer and view, the worst moments, waits, what is clicked and what never is. `--days 7`, `--who name`, `--version abc1234` |
| `bun tools/render.ts out` | Every piece as a WAV |
| `tools/hands` | `static/hands/*.hands`, how two hands play each piece on each of the three kinds of keyboard (the upright has the grand's), and the same for the takes; see its README |
| `tools/upright/export.py` | `static/upright/piano.bin`, the body of the upright, from a copy of [OpenPiano](https://github.com/qiao/openpiano) and Blender: the command is at its top |
| `tools/pianist` | `static/pianist/`, the men at the piano: Bill Evans in the folder itself, each of the others in one of his own; see its README |
| `tools/club` | `static/club/`, the jazz club: `people.py` seats and dresses its guests, `pictures.py` takes the photographs on its walls, `room.ts` builds the room after `plan.ts`, and `bake.py` works out where the light goes and whether anybody touches anything. The commands are at the top of each |
| `bun tools/first.ts` | `static/first/`, the pictures of each piano the page opens with until it can be drawn. Needs a graphics card. Take them again after changing how a piano, its first camera or its lamp looks |
| `bun tools/collide.ts` | A list of moving parts that pass through each other, if any do |

## Credits

- The pianists: Bill Evans’s head began as [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) (MIT, © USC Institute for Creative Technologies) and was shaped after photographs of Bill Evans; the body under his clothes and his shoes are [MakeHuman](https://static.makehumancommunity.org) (CC0). Clothes, hair, glasses and skin are made by the scripts in `tools/pianist`. What the others are made from is in `tools/pianist/<id>`.
- The people in the jazz club and what they wear: [MakeHuman](https://static.makehumancommunity.org) (CC0), posed and coloured by `tools/club/people.py`. The room and everything else in it is made by `tools/club/room.ts`.
- Mechanism drawings, tine lengths and hammer tip zones: Rhodes service manual (1979), via [fenderrhodes.com](https://www.fenderrhodes.com).
- The upright piano: [OpenPiano](https://github.com/qiao/openpiano) (MIT), all of its case, plate, keys and action. The keys were made as wide as the grand's here; the pedals and the strings below the keys were added.
- Tone bar resonances and high-speed camera observations: M. Münster and F. Pfeifle, *Non-Linear Behaviour in Sound Production of the Rhodes Piano*, ISMA 2014.
- Reed piano mechanism and circuit: Wurlitzer Series 200 service manual. Reed and pickup measurements gathered by [OpenWurli](https://github.com/hal0zer0/openwurli).
- Reference recordings, used for comparison only and not included: the electric piano of the [RWC Music Database](https://zenodo.org/records/17170844), CC BY-NC 4.0, [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, CC BY 4.0, and [E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos) by Greg Sullivan, CC BY 3.0.
- Satie, *Gymnopédie No. 1* (typeset by Evin Robertson), Debussy, *Clair de lune* (Keith OHara) and Bach, *Prelude BWV 847*: public domain editions from the [Mutopia Project](https://www.mutopiaproject.org). Timing, dynamics and pedal were added here.
- The hands: skin from [hand](https://sketchfab.com/3d-models/a43c9c9059b24e2aa4af08d1a76f0916) by kevinruiz, CC BY 4.0, re-rigged. How they move was learnt in part from [FürElise](https://for-elise.github.io) (R. Wang et al., 2024), CC BY-NC 4.0, whose films are not included. The `static/hands/*.hands` files made with it are therefore for non-commercial use too, and not under this repository's license.
- [three.js](https://threejs.org) (MIT). [JUCE](https://juce.com) (AGPLv3) in the plugin. Caprasimo and Figtree (SIL Open Font License).

Rhodes and Wurlitzer are trademarks of their owners. VST is a trademark of Steinberg Media Technologies GmbH. This project is not connected with them.

The code is under the MIT licence. The built plugin contains JUCE, so the plugin you download is under the AGPLv3.
