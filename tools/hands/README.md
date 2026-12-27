# The hands

Works out, note by note, how two hands would play a piece, and writes a `.hands` file for `src/scene/hands.ts` to show: `static/hands/<piece>.<piano>.hands` for the setlist on each of the three pianos, `static/takes/<id>.hands` for a take on its own piano and `static/takes/<id>.<piano>.hands` on the two others. The page itself only poses and draws.

The three keyboards differ: `keys.py` holds where their keys lie, how high the black ones are and how far each goes down. A piece whose notes change has to be solved again; the page leaves the hands away when the number of notes no longer fits.

1. **Fingers.** `fingers-cli.ts` (`finger.ts`) searches for the cheapest way to share the notes between ten fingers: reach, crossings, leaps, one finger twice in a row, letting go too soon, a hand opened wide. `prior.py` leans it towards what filmed pianists do (`nn.py`).
2. **Movement.** `whole.py` solves every joint of both hands at 60 frames a second over the whole piece at once (`move.py`, `body.py`): the fingertip rides its key down and up, nothing passes through a key or another finger, joints stay in range, and motion stays smooth. Wrist height, turn, tilt and the lift of waiting fingers follow `style.py`, learnt from the same films. A hand opened wide, as for a tenth, leaves that habit: it lies flat and straight, thumb and little finger reach out to the sides, and the three fingers between spread like a fan over the keys. How far each joint opens was measured on photos of a real hand holding nine such chords (`OPEN` in `move.py`). No finger folds back under the hand. In a chord wider than any hand, one finger only comes close to its key, and before a leap no arm could make in time the fingers let go early. While the pedal is down nobody hears a key come up, so the hand stays on its keys until it is needed elsewhere or the pedal lifts.
   `plan` in `whole.py` decides what neither hand can know alone. Where both play the same keys, the one with more black keys goes over and further in. A waiting hand stays on its own side, and if it waits more than five seconds it rests on the player's thigh.
3. **Timing.** `fit.py` lets each key follow its finger, then the movement is solved once more. `audit.py`, `where.py` and `tests/hands.test.ts` check the result.

```sh
cd $WORK   # holds nn.pt, style.pt, weights.json, out/, fe/; Python with numpy, scipy, torch
bun $REPO/tools/hands/scores.ts out            # the setlist as each piano plays it, and the takes on the pianos they were not made for
$REPO/tools/hands/solve.sh clair.reed          # a piece of the setlist, on the reed piano
$REPO/tools/hands/solve.sh evans-alone string  # a take on its own piano
$REPO/tools/hands/solve.sh evans-alone.tine    # and on another
```

`weights.json` may be `{}`. To train again: `fe_get.py` and `fe_dump.py` fetch and label the films, then `nn.py 17` and `style.py 9` (minutes). `real.py <piece> <from> <to>` sets the solved hands beside the filmed ones. `scan.py`, `rig.py` (Blender), `skeleton.py` and `export_mesh.py` make `static/hands/` from the scan. Then `proportions.py` gives that hand the measures of the one in the photos: a slightly larger palm, longer ring and little fingers, and a web that folds in beside the thumb. The tracks only fit the hand they were solved for, so after changing it solve every piece again and publish them together.

The films are [FürElise](https://for-elise.github.io) (Wang et al., 2024), CC BY-NC 4.0. They are not included, but the two models learnt from them, so the `.hands` files are for non-commercial use. The skin is a hand by kevinruiz on Sketchfab, CC BY 4.0, re-rigged.
