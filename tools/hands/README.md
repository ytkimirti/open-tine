# The hands

Works out, note by note, how two hands would play a take, and writes `static/takes/<id>.hands` for `src/scene/hands.ts` to show. The page itself only poses and draws.

1. **Fingers.** `fingers-cli.ts` (`finger.ts`) searches for the cheapest way to share the notes between ten fingers: reach, crossings, leaps, one finger twice in a row, letting go too soon. `prior.py` leans it towards what filmed pianists do (`nn.py`).
2. **Movement.** `whole.py` solves every joint of both hands at 60 frames a second over the whole piece at once (`move.py`, `body.py`): the fingertip rides its key down and up, nothing passes through a key or another finger, joints stay in range, and motion stays smooth. Wrist height, turn, tilt and the lift of waiting fingers follow `style.py`, learnt from the same films.
3. **Timing.** `fit.py` lets each key follow its finger, then the movement is solved once more. `audit.py`, `where.py` and `tests/hands.test.ts` check the result.

```sh
cd $WORK   # holds hand.json, nn.pt, style.pt, out/, fe/; Python with numpy, scipy, torch
python $REPO/tools/hands/prior.py evans-alone
bun $REPO/tools/hands/fingers-cli.ts $REPO/static/takes/evans-alone.json out/evans-alone.fing.json weights.json out/evans-alone.prior.json
python $REPO/tools/hands/whole.py evans-alone 13
```

`weights.json` may be `{}`. To train again: `fe_get.py` and `fe_dump.py` fetch and label the films, then `nn.py 17` and `style.py 9` (minutes). `real.py <piece> <from> <to>` sets the solved hands beside the filmed ones. `scan.py`, `rig.py` (Blender), `skeleton.py` and `export_mesh.py` make `static/hands/` from the scan.

The films are [FürElise](https://for-elise.github.io) (Wang et al., 2024), CC BY-NC 4.0. They are not included, but the two models learnt from them, so the `.hands` files are for non-commercial use. The skin is a hand by kevinruiz on Sketchfab, CC BY 4.0, re-rigged.
