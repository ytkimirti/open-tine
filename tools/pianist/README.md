# The man on the bench

These scripts make `static/pianist/`: Bill Evans as he looked about 1965 to 1970, seated, in the slim black suit of the films of 1964 to 1966, with the bones `src/scene/pianist.ts` moves. No photograph of him is in it, and no model of him was used: the shape of his head was found from marks on eight photographs, everything else is built here.

## What it is made from

| What | From | Licence |
| --- | --- | --- |
| Head before it was shaped after him, lids, mouth | [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | MIT, © USC Institute for Creative Technologies |
| Body under the clothes and its bones | [MakeHuman](https://static.makehumancommunity.org) base mesh | CC0 |
| The shade his shoes throw on the trousers | MakeHuman system assets, `shoes03` | CC0 |
| Hair, brows, lashes, glasses, eyes, skin, jacket, trousers, shirt, tie, buttons | these scripts | as the repository |
| Shoes, laces, socks | `src/scene/shoe.ts`, built in the page | as the repository |

The hands are the ones in `static/hands` (see `src/scene/hands.ts`).

## Making him again

Python 3 with `numpy scipy numba opencv-python-headless shapely mapbox-earcut scikit-image matplotlib pymeshlab`. Say where things are, then run the steps in this order. Each reads what the ones before left in `$WORK`.

```sh
export WORK=~/pianist ICT=~/ICT-FaceKit/FaceXModel MAKEHUMAN=~/makehuman/data MAKEHUMAN_ASSETS=~/makehuman-system-assets
cd tools/pianist
python fit/load.py          # ICT-FaceKit in one file
python fit/fit.py 2.4 6     # his face as a mixture of the faces it knows, and a camera for every photograph
python fit/free.py          # lets the surface leave that mixture to meet the outlines in the photographs
python body.py              # body, bones, the way he sits
python head.py              # the head; the modelling by hand is in sculpt.py
python glasses.py
python hair.py
python person.py            # head, hair and glasses on the body; the glasses are pushed on until they rest on his nose
python skin.py              # colour, relief and shine of the skin (a few minutes)
python cut.py 8             # patterns of jacket and trousers
python drape.py trousers    # cloth falls on the seated body (a few minutes each)
python drape.py jacket
python shoes.py             # stand-ins, only for the shade in pack.py
python tailor.py            # turned edges, collar, lapels, sleeve ends, flaps, buttons, crease; shirt and tie are in shirt.py
python pack.py              # shade in the folds, the air round his head for the smoke, and the files. RAYS=60 for a quick look, 220 for the page
python mend.py              # small repairs to the finished files, which need nothing of the above
```

`fit/marks.py` holds the points read off the photographs by eye, `fit/points.json` those a face detector found, `fit/corr.json` where these lie on the ICT head.

## The files

`man.json` says where everything lies in `man.bin`. Places are whole numbers of `step` millimetres. Per part: `pos`, `nor`, `uv`, `tag` (shade, and two numbers the material reads), `bone`, `weight`, `ix`. His frame is the one of the hands: x to his right, y up, z towards his back.
Cloth has no picture: `uv` is the place on it in tenths of a millimetre from -1000, and the materials in `pianist.ts` draw the weave and the seams from that; the black of the suit itself is in `src/scene/sleeve.ts`, which the hands without him share. Skin has three: `face.webp`, `relief.webp`, `shine.webp`. Hair is kept as locks of ten points; the page makes the strands.
