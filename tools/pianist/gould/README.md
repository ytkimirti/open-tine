# Glenn Gould, March 1956

How his figure is made. Nothing here runs in the page; what it writes is `static/pianist/gould/`. No photograph is in any of it: photographs were only measured and looked at beside the pictures, and no model of him was used.

| What | From | Licence |
| --- | --- | --- |
| Head before it was shaped after him | [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | MIT, © USC Institute for Creative Technologies |
| Body under the clothes and its bones | [MakeHuman](https://static.makehumancommunity.org) base mesh | CC0 |
| Hair, brows, lashes, eyes, skin, shirt, vest, trousers, buttons, chair | these scripts and `src/scene/men/gould-*.ts` | as the repository |
| Shoes, laces, socks | `src/scene/shoe.ts`, built in the page | as the repository |

Set `WORK` to a folder for the steps in between, `ICT` to ICT-FaceKit's `FaceXModel`, `MAKEHUMAN` to MakeHuman's `data` and `MAKEHUMAN_ASSETS` to its system assets. Python needs numpy, scipy, numba, opencv, scikit-image, matplotlib and pymeshlab. Run the steps in this order; each reads what the ones before left in `$WORK`.

| Step | What it does |
| --- | --- |
| `fit/load.py`, `fit/fit.py`, `fit/free.py` | Finds the camera of each photograph and the shape of his face from points marked on them (`corr.json`, `marks.py`). |
| `body.py` | The body in his size, sat down as in the photograph of March 1956: the seat 40 cm high, the back round, the chin over the keys. |
| `head.py`, `sculpt.py`, `neck.py` | The head from the fit, modelled further by hand, and the neck it goes over into: one skin from behind his ears down into the open shirt, as thick as the body's and with its muscles. How his jaw goes down a little to sing, and the inside of his lips. He never opens them so far that one sees more than that. |
| `hair.py` | Locks, single hairs, brows and lashes. |
| `person.py`, `skin.py` | Head and hair on the body; colour, relief and shine of the skin. |
| `shoes.ts $WORK/shoes.json` | The shoes of the page as points, so that the trousers hang over them (`bun`). |
| `cut.py 9` | Trousers, vest and shirt as even triangles round the standing body. |
| `drape.py trousers`, `drape.py vest`, `drape.py shirt` | Lets them fall and sits him down, in this order: each lies on the ones before. |
| `tailor.py` | Collar, placket, cuffs, ribs, pleats, turned edges. It needs `person.npz`. |
| `pack.py` | Light from all sides, and everything into `man.bin`. `RAYS=60` for a quick look, 220 for the page. |
| `show.py`, `person_look.py` | Pictures of the steps in between. |

On the page: `gould.ts` has his materials, `gould-cloth.ts` the knitting and the cotton, `gould-cuffs.ts` the cuffs that go with his hands, `gould-chair.ts` the folding chair his father cut down, measured from photographs, and `gould-moves.ts` how he plays.

What was measured and where it came from: the seat and the chair from a photograph of the recording sessions of 1956 and the sizes the University of Ottawa gives for the chair (74.5 cm high, 47 cm wide, 35 cm at the front legs); the line of his back, his collar, elbow and knee from the same photograph; his face from portraits of 1956.
