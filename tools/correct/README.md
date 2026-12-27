# Correcting transcriptions

Solo keys recording in, corrected performance out. It keeps what [Transkun](https://github.com/Yujia-Yan/Transkun) wrote, adds notes it missed, drops false ones on electric pianos and moves note ends.

```sh
./setup.sh                                                # once: two Python environments and a second Transkun checkpoint. Needs uv and ffmpeg
env/bin/python correct.py song.wav my-song                # grand
env/bin/python correct.py song.wav my-song electric       # Rhodes or Wurlitzer
```

| Output | What it is |
| --- | --- |
| `out/my-song.mid` | The corrected notes and pedal. Drop it on the page to play it |
| `out/my-song.events.json` | The same as `[seconds, MIDI status, key or controller, value]` |
| `out/my-song.raw.mid` | Transkun untouched, to compare |
| `out/my-song.unsure.txt` | Spots to check by ear, least sure first |

`JOBS=2` needs about 6 GB of memory. Finished steps are kept in `cache` under the name you give, so use a new name for a new recording.

## How it works

Two Transkun checkpoints read the recording as it is, a semitone faster and a semitone slower. For electric pianos [Basic Pitch](https://github.com/spotify/basic-pitch) votes too. Two judges (LightGBM, in `models`) weigh the votes and what is around each note: is this note there, and where does it stop. They learned on performances whose notes are known exactly.

## How good it is

On pieces never used for learning, each set scored once:

| | Notes right (F1) | Notes right with the end as heard (F1) | Wrong notes (missed or false) |
| --- | --- | --- | --- |
| Grand, raw Transkun | 0.974 | 0.871 | 1240 of 24549 |
| Grand, corrected | 0.980 | 0.903 | 994 |
| Rhodes and Wurlitzer, raw Transkun | 0.902 | 0.654 | 1860 of 9344 |
| Rhodes and Wurlitzer, corrected | 0.942 | 0.794 | 1098 |

The grand test is [SMD](https://zenodo.org/records/24585449) and [MAESTRO](https://magenta.tensorflow.org/datasets/maestro) recordings, clean and through a simulated old record, and known notes played by this project's grands. The electric test is samples of a 1977 Rhodes and a Wurlitzer EP200 with random effects, and Keyscape playing short phrases. The electric judges learned only from this project's engines.

- It is for keys playing alone. Separate a band first.
- Pedal and strength are Transkun's, not better.
- On a grand, the moment the finger leaves a key is less right than before (0.775 against 0.810): with the pedal down the tool goes by the end you hear.
- Fitting a piano to the recording (`lab/hear.py`) and asking which notes explain it better helped far less than the votes.

`lab/learn.py`, `learnends.py` and `learnel.py` taught the judges. The performances they learned from are not included.

## Licences

The code is MIT like the rest. MAESTRO and SMD are for non-commercial use (CC BY-NC-SA), and the grand judges learned from them, so treat `models/*-grand.*` the same way.
