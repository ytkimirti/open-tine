# Thelonious Monk, Copenhagen, April 1966

How his figure is made. Nothing here runs in the page; what it writes is `static/pianist/monk/`. No photograph is in any of it, and no model of him was used: photographs were only measured, and looked at beside the pictures of him.

| What | From | Licence |
| --- | --- | --- |
| Head before it was shaped after him, lids, mouth | [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | MIT, © USC Institute for Creative Technologies |
| Body under the clothes and its bones | [MakeHuman](https://static.makehumancommunity.org) base mesh | CC0 |
| Hat, suit, shirt, tie, buttons, hair, beard, eyes, skin | these scripts | as the repository |
| Shoes and socks | `src/scene/shoe.ts`, built in the page | as the repository |

Set `WORK` to a folder for the steps in between, `ICT` to ICT-FaceKit's `FaceXModel`, `MAKEHUMAN` to MakeHuman's `data` and `MAKEHUMAN_ASSETS` to its system assets. Python needs numpy, scipy, numba, opencv, shapely, scikit-image and pymeshlab. Then, in this order:

```sh
cd tools/pianist/monk && export PYTHONPATH=.:..
python ../fit/load.py          # ICT-FaceKit in one file
python fit/fit.py 2.4 6        # his face as a mixture of the faces it knows, and a camera for every photograph
python fit/free.py             # the surface may leave that mixture to meet the outlines in the photographs
python body.py                 # body, bones, the way he sits. All is made at 1.80 m and grows to 1.91 m in pack.py
python head.py                 # the head; the modelling by hand is in sculpt.py
python hat.py                  # the hat, made round his own skull
python hair.py                 # curls, beard, brows, lashes; where the beard grows is in growth.py
python cut.py                  # patterns of jacket and trousers
python drape.py trousers       # cloth falls on the seated body
python drape.py jacket
python tailor.py               # edges, collar, lapels, flaps, buttons, folds; shirt and tie are in shirt.py
python person.py               # head, hair and hat on the body
python skin.py                 # colour, relief and shine
python pack.py                 # shade in the folds, and the files. RAYS=40 for a quick look, 220 for the page
```

`socks.json` holds points round both socks as `src/scene/shoe.ts` builds them, in millimetres from his ankle with the feet as he sits, so that the trousers can be kept outside them.

**The beard and the jaw.** In the page only skin has its own way of opening the mouth; strands of hair have none. The beard therefore moves by a formula in `src/scene/men/monk.ts` (`JAW`): how far each place goes, by its height and depth from the middle of the mouth. It was read off the modelled jaw (`sing` in `head.npz`) by a least squares fit. Its two numbers are that middle, 81.9 mm below and 24.9 mm in front of the eyes in `man.json`: when the head moves, they must move too.

**Likeness.** Hat, age, beard and suit follow the Danish television film of April 1966; the face follows sharp photographs of 1963 to 1969, compared from the same camera by the marks a face detector finds in both.
