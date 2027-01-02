# Sergei Rachmaninoff, about 1921

How his figure is made: 48 years old, 1.95 m tall, cropped hair, a dark double-breasted suit, bent over the keys. Nothing here runs in the page; what it writes is `static/pianist/rachmaninoff/`. No photograph is in any of it: photographs were only measured and looked at beside the pictures.

| What | From | Licence |
| --- | --- | --- |
| Head before it was shaped after him, lids | [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | MIT, © USC Institute for Creative Technologies (`../ICT-FaceKit-LICENSE`) |
| Body under the clothes and its bones | [MakeHuman](https://static.makehumancommunity.org) base mesh | CC0 |
| The shape his shoes have for the trousers to hang over | MakeHuman system assets, `shoes03` | CC0 |

Everything else, clothes, hair, skin, chair and cuffs, is worked out by these files and the ones in `src/scene/men/`.

## Settings

| Variable | For |
| --- | --- |
| `WORK` | A folder for the steps in between. Every step reads and writes there. |
| `ICT` | ICT-FaceKit's `FaceXModel` |
| `MAKEHUMAN` | MakeHuman's `data` |
| `MAKEHUMAN_ASSETS` | MakeHuman's system assets |
| `RAYS` | For `pack.py`: how many directions light is taken from at every point. 220 if nothing is said, 60 for a quick look. |
| `ITER` | For `drape.py`: how often a cloth is pulled back into its lengths at every step. |
| `TUNE` | For `drape.py`: numbers for how much the cloth gives, to try others than those in the file. |

Python needs numpy, scipy, numba, opencv, shapely, scikit-image and pymeshlab.

## Steps, in order

| Step | What it does |
| --- | --- |
| `fit/load.py` | Gathers ICT-FaceKit into one file. |
| `fit/fit.py 2.4 6`, `fit/free.py` | Find the camera of each photograph and the shape of his head, from points read off the photographs by eye (`fit/marks.py`, `fit/points.json`, `fit/corr.json`). First as a mixture of the faces ICT-FaceKit knows, then freely. |
| `head.py` | The head as he looks in 1921 and 1922. `sculpt.py` is the modelling itself and is run by it; `fit/lines.py` has the folds, bags and lids, and `fit/lift.py` carries them from a photograph over to the head. |
| `hair.py` | The skin his hair grows on: how long, how grey and which way it lies at every place. The single hairs are set by the page. Brows and lashes are hairs of their own. |
| `body.py` | The body, lean, sat down deep on the chair, the back bowed from the shoulders, the knees wide apart. |
| `shoes.py` | Shoes for the trousers to hang over. |
| `cut.py 8` | Jacket and trousers as even triangles round the standing body. |
| `drape.py trousers`, then `drape.py jacket` | Lets them fall and sits him down. By far the longest step. |
| `person.py` | Head, eyes and hair put on the body. |
| `skin.py 2048` | Colour, relief and shine of his skin, worked out from places on the face. 1024 for a quick look. |
| `tailor.py` | Turned edges, collar and lapels, sleeve ends, pockets, buttons. `shirt.py`, shirt, collar and tie, is run by it. |
| `pack.py` | How much light reaches every point, and everything into `man.json`, `man.bin` and the pictures. |

After a change to the face: `head.py`, `hair.py`, `person.py`, `skin.py`, `tailor.py`, `pack.py`. After a change to collar, lapels or buttons only the last two.

`common.py` has the folders and a few tools for meshes, `fit/ras.py` a small renderer for looking at one.

Measures: millimetres, x to his right, y up, z towards his back. The clothes are cut for a man of 1.80 m, and `pack.py` makes him 1.0833 times larger. Head and hair are in centimetres with x to his left and z forwards.

## On the page

| File in `src/scene/men/` | What it has |
| --- | --- |
| `rachmaninoff.ts` | Materials, camera, and how the movement is laid on his bones. |
| `rachmaninoff-moves.ts` | When he moves, worked out from the notes before the song begins. |
| `rachmaninoff-hair.ts` | Sets the cropped hairs on his scalp, thinner, shorter and lighter towards the hairline, and a thick shell round them that only the lens sees: without it his hair would be as blurred at its edge as the wall behind him. |
| `rachmaninoff-chair.ts`, `rachmaninoff-cuffs.ts` | The chair, and double cuffs with links. |

**Cloth.** Charcoal wool with fine pale flecks. The flecks fade before they are smaller than a dot of the screen, so that they do not glitter from afar. By day he sits against the light, and the room gives the cloth a little more back, or lapels and folds would be lost.

**Movement.** No film shows him at a piano. Witnesses tell of a man who sat down, brooded over the keys and moved as little as possible. So he holds still for 5 to 15 seconds, and where a phrase ends the head sinks or turns once, slowly. He breathes by himself, deeper before something large and the longer he has held still. Only heavy chords reach his shoulders.

## Not in the repository

The photographs, the cuts of the heads that `fit/marks.py` counts its points on (`f/` in `WORK`), everything else in `WORK`, ICT-FaceKit and MakeHuman. Without the cuts the fit still runs from the marks.

**Skin and eyes.** The colour is that of his hands, with blood in cheeks, nose, ears and lips, and no grey in the shade. The lit keys lie right before his eyes: they make the small bright spot under his lids.
