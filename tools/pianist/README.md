# The pianist

Bill Evans at the keys, for `src/scene/pianist.ts`. Built in Blender from MakeHuman's CC0 body, suit, shoes and skin; the hair, glasses, cigarette and pose are made here, by eye, from photographs and films (none are included). The pose, the suit, the hair and the bench are those of a [photograph from Kongsberg in 1970](https://commons.wikimedia.org/wiki/File:1970_Kongsberg_Jazz_-_Bill_Evans_Trio.tif), and so are the Kongsberg light and the pianist camera of the page; his hands stay on the keys.

1. `shape.py` says which of MakeHuman's morph targets make the body his, and which make the head his (`AGE`: put on above the neck only, so the suit still fits). `pose.py` sits it down: spine, neck, arms to the wrists, right foot to the pedal. The bends were fitted to that photograph: the line of the back, crown, brow, nose and chin land within a few centimetres of both.
2. `tailor.py` cuts the suit: longer than MakeHuman's, straight below the arm, open below the button, its vent sewn up, a wide pointed collar, trousers wider at the shoe. It is folded on an even net without collar, lapels or pockets (`even.py`), and those ride on the net afterwards as they were cut. So the folds are free and the collar stays a collar.
3. `drape.cpp` is the cloth. He stands, sits down and bends over with the suit on, and it settles for a second and a half. Blender's own cloth slips through arms and legs at this fineness; here each thread knows which limb it was cut for, and the nearest point of that limb says which side it belongs on. Two minutes a piece. The jacket lies on the trousers, and both on the bench. Compared with photographs of 1970 and 1978 that show him from the side: the skirt lies on the bench, folds run from the waist and the inside of the elbow, the trousers gather behind the knee.
4. `head.py` combs five thousand strands back from the parting and the bare temples, over a dark cap that stands for the hair beneath, works out how far the air round his head is from it (for the smoke, `src/scene/smoke.ts`), bends the glasses' arms to the ears, says where the cigarette goes, and paints brows and beard onto the skin.
5. `make.py` puts it together, sews the pocket flaps on, leaves out the cloth that lies hidden under other cloth, works out how much light reaches each point, and writes `static/pianist/`. A minute and a half.

`tailor.py` needs `uv` and `g++`. `-- jacket ease3=.1 tag=x` cuts only the jacket, with more room in the sleeves, into another file.

```sh
# in $EVANS (default ~/storage/evans): makehuman's data folder as mhsrc/makehuman/data, the CC0 system assets pack unpacked as mh/sys
blender -b -P tools/pianist/tailor.py && blender -b -P tools/pianist/make.py
```

`headlook.py` and `seat.py` render quick looks. The page only moves the bones: `src/scene/pianist.ts` leans him with the hands, brings the forearms from the wrists to the elbows, and lets the smoke rise. Now and then he draws on the cigarette, holds it and blows the smoke out: `src/scene/breath.ts`, which needs `mouth`, `along` and `face` from `man.json`. The cigarette itself is made on the page, and his lips are closed round it there: `src/scene/cigarette.ts`. The one in `man.bin` only holds its place.
