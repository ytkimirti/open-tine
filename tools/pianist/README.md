# Bill Evans at the keys

The seated pose, side part, browline frames and pale stage suit follow the supplied portraits, television stills and the 1970 Kongsberg photograph. The photographs are visual references only.

## Sources

The head and neck use the CC0 [MakeHuman base and targets](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) and the portion of the skin map for the head from the CC0 [MakeHuman system assets](https://static.makehumancommunity.org), `skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png`. See the licence headers in the OBJ, target files and matching material. The eyes, brows, glasses, hairstyle, garments and shoes are built here. The original captured hands and their motion live separately.

## Rebuild

Run from the repository root with Python 3.12 and uv. Set `MH_DATA` to the directory containing `3dobjs/base.obj` and `targets`, and `MH_SYS` to the directory containing `skins`.

```sh
uv run --python 3.12 --with numpy==2.5.5 --with scipy==1.18.1 --with pillow==13.0.0 --with embreex==4.4.0.post1 python tools/pianist/build.py
bun run build
```

The first command replaces the three generated files in `static/pianist`. For a quick iteration, set `RAYS=12` to reduce the visibility samples. The default is 64.

* `portrait.py` sculpts the head, subdivides the skin, fits the eyes and spectacles and traces individual brows onto the brow ridge.
* `comb.py` samples the cranium, builds a cap around a swept part and interpolates guide strokes for the strands.
* `tailor.py` cuts the jacket, sleeves, shirt and trousers over the seated skeleton. The cuffs and buttons meet the existing hand rig. Each shoe has a separate sole and heel so its contact points can be found on load.
* `mesh.py` defines the rig in keyboard millimetres. It casts short rays for contact shading, samples the smoke collision volume and writes indexed meshes, skin weights and hair guides to `man.bin`. The offsets and joint positions live in `man.json`.
* `src/scene/pianist.ts` builds the adjustable bench, expands the strands, shades the materials and poses the skeleton against the recorded wrists and the instrument's pedal. The cigarette fits the lip groove at load time in `src/scene/cigarette.ts`.
