# Keith Jarrett, 1975

How his figure is made. Nothing here runs in the page; what it writes is `static/pianist/jarrett/` and `src/scene/men/jarrett-body.ts`. No photograph is in any of it: photographs were only measured and looked at beside the pictures.

Set `WORK` to a folder for the steps in between, `ICT` to ICT-FaceKit's `FaceXModel` (MIT), `MAKEHUMAN` to MakeHuman's `data` (CC0) and `MAKEHUMAN_ASSETS` to its system assets (CC0). Python needs numpy, scipy, numba, opencv, shapely, scikit-image and pymeshlab.

| Step | What it does |
| --- | --- |
| `fit/` | Finds the camera of each photograph and the shape of his face from points marked on them (`corr.json`). |
| `ball.py` | The outside of his hair: a smooth ball whose outline meets three photographs. |
| `head.py`, `sculpt.py` | The head from the fit, modelled further by hand, and what it does when he sings, frowns, winces and shuts his eyes. |
| `hair.py`, `curls.py` | A dark core, some nine thousand small bent leaves on it, and single hairs for moustache, brows, lashes, the hairline and the loose ones round the ball. `curls.py` paints the tufts. |
| `skin.py 2048` | Colour, relief and shine of his skin, worked out from places on the face. |
| `body.py` | The body of MakeHuman in his size, its bones, and five poses: seated, bent to the keys, leaning back, hips off the bench, standing bent over. |
| `sheet.py`, `cut.py` | Shirt and jeans as even triangles round the standing body. |
| `shoes.ts` | The shoes as points, so that the jeans hang over them. |
| `drape.py jeans`, `drape.py shirt` | Lets them fall, sits him down, and takes him into the other poses. The jeans know the floor and his shoes, which are open underneath: with soles, the hem is caught under them and stretched. |
| `crease.py jeans`, `crease.py shirt` | Folds: every point stays near its place and the cloth is a little longer than its way, so it has to fold there. |
| `person.py`, `tailor.py` | Head and hair on the body; hems, collar, front with snaps, pockets, belt. |
| `pack.py` | Light from all sides, for the jeans seated and standing, and everything into `man.bin`. |

On the page: `jarrett.ts` has the materials and the bench, `jarrett-hair.ts` the hair, `jarrett-moves.ts` how he plays.

## Hair

A ball of curls three millimetres wide cannot be drawn hair by hair, and painted tufts look like leaves. So the curls are worked out in the shader from the place in the hair: every leaf cuts through the same curls, and the leaves melt into one ball with a soft edge. Near by the painted hairs come through.

## Movement

After films of 1972 (Molde) and 1974 (Oslo, Perugia, Hannover), timed frame by frame:

- On a strong note the head dives to the keys and is flung back after it, after one second or after eight: sometimes he stays down for a phrase, or back with long arms. In quiet music whole phrases pass with no more than a small bow.
- Where the music stays strong his hips slide forward off the bench, for one to three seconds. At the strongest he stands, bent over the keys, the left foot a step back, and then sits down again.
- His eyes are shut in strong music; he sings along with the right hand, brows together. In quiet music he bends over the keys and watches one hand, then the other, and about one time in seven he looks up (`watch` and `look` in `jarrett-moves.ts`). How often he does that is made up.
- When he looks down his upper lids come down with his eyes, and the lower ones give way (the shape `look`).
- In quiet music he sits back with long arms.

`plan()` works all of this out from the notes before the song begins: how strong the music is by itself (not against the rest of the song), where the strong notes are, and where he gets up. Then the arms have to reach, the head stays out of the piano, and the legs are no longer than they are.

His clothes know four shapes besides the seated one. Trunk and sleeves are blended by themselves, from how his back and each elbow are bent.

## Skin

Two colour photographs of 1975 in daylight, against a white wall, gave the first tone: of the red that comes back, green about .72 and blue .62. Drawn by the page's lights that was chalk. He is tanned now, green .62 and blue .42 of the red, and no spot of it may turn green: the noise goes between red and brown only. A little light in the hollows under jaw and hair (`lively` in `jarrett.ts`) is left: shirt and keys throw it up at him. His hands are tinted to match (`wear.tone`).
