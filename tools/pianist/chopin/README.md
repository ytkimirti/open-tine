# Frédéric Chopin, Paris, 1846 to 1849

How his figure is made. Nothing here runs in the page; what it writes is `static/pianist/chopin/`. No photograph, mask or painting is in any of it: they were only measured, and looked at beside the pictures of him.

Set `WORK` to a folder for the steps in between, `ICT` to ICT-FaceKit's `FaceXModel` (MIT), `MAKEHUMAN` to MakeHuman's `data` (CC0). Python needs numpy, scipy, numba, opencv, shapely, scikit-image and pymeshlab.

| Step | What it does |
| --- | --- |
| `fit/` | Finds the camera of each picture and the shape of his head from points marked on them (`points.json`). |
| `head.py`, `sculpt.py` | The head from the fit, then modelled by hand: nose, brow, lids, lips, and the flesh that the mask has lost. |
| `hair.py` | Every lock grows from its root along a field of directions and rolls in at its end. Brows and lashes too. |
| `body.py` | MakeHuman's body as a slight man of 1.70 m with sloping shoulders, seated upright. |
| `person.py` | Head, eyes and hair on the body. |
| `skin.py 2048` | Colour, relief and shine of his skin, worked out from places on the face. |
| `cut.py 10` | Frock coat and trousers cut round the standing body. |
| `drape.py trousers`, `drape.py jacket` | Lets them fall and sits him down on his chair. |
| `tailor.py`, `shirt.py` | Seams, collar, lapels, buttons, cuffs; shirt, cravat with its bow, waistcoat. |
| `pack.py` | Light from all sides, and everything into `man.bin`. `RAYS=220` for the final one. |

On the page: `chopin.ts` has the materials and the camera, `chopin-chair.ts` and `chopin-boots.ts` what their names say, `chopin-moves.ts` how he plays.

## What rests on evidence

- **Skull, nose, brow:** the raw death mask, checked against the smoothed masks, the bust by Dantan (1841) and the profile by Winterhalter (1847). The nose is long and a little convex, its tip hangs below the nostrils.
- **Width of the face, eyes, mouth, fall of the hair:** the photograph by Bisson (1847 or 1849).
- **Parting on his left.** The photograph is known the other way round. Daguerreotypes are mirror images, and the mask, the bust and six portraits have the parting on his left. Turned round, the photograph agrees with the bust lock for lock. This is our reading, nobody has published it.
- **Hair:** dark brown with a warm light in it, as Scheffer painted it in 1847. The photographs make it nearly black, and the lock that survives is a lighter ash-brown. Hairline and parting are read off the photograph by Bisson through the camera found for it. That it is short, in loose curls that end about at the lobe of the ear, is from Scheffer and the photograph of 1846; the lifted lock in front is from Winterhalter's drawing. How the curls go on behind is made up.
- **Clothes:** a dark brown coat, open over the waistcoat, with a white shirt and a black bow, as in Scheffer's painting; the photograph of 1846 has the same shirt and bow. To his tailor he wrote of trousers "not striped, but plain", and of a "quiet black velvet waistcoat" with "very little and no loud pattern". Here the velvet is a deep bronze, because black on black could not be seen. A pupil says that he usually buttoned his coat up to the chin. The cut follows coats and waistcoats of these years in museums.
- **How he sits:** Götzenberger drew him in 1838: clear of the back of an ordinary chair, upper arms hanging, forearms nearly level. His own notes for a method ask for the elbow as high as the white keys and the right foot on the pedal. His pupils tell of loose elbows and supple wrists. Nobody tells of swaying, humming or tapping. In that drawing his back is upright, his head level, and he looks ahead. Here he bows his head over the keys and watches his hands, and looks up only at the beginning of some phrases: from across a room, that shows that it is he who plays.

## What is made up

- **The flesh.** The mask shows a man wasted by illness; what it has lost is given back, about half of it. His expression is not that of the mask.
- **The colour of his eyes:** his passport says grey-blue, a friend brown, painters mostly brown. Here they are light brown with some grey.
- **His skin**, the back of his head, and his ears, which no picture shows.
- **The pattern of the velvet**, a sprig of three leaves, the buttons, the lining, and everything of the coat that the photographs leave dark.
- **The chair.** No seat of his is known. Both drawings of him at a keyboard show an ordinary chair; this one is light mahogany with a curved open back.
- **When he moves.** `plan()` goes through the notes before the song begins. Where a phrase begins and on the strongest notes he breathes in, and head and eyes find another place; in between he is still. He leans a little with his hands at the ends of the keyboard, because without it his wrists would bend further than wrists do; his notes ask not to lean at all.
