"""Transkun's network, opened up so several inputs and checkpoints can vote before notes are decoded.

Transkun scores every possible (start, end) interval per key and then picks the best set. Averaging
those scores over views of the same music (the piano stem, and the mix without bass and drums) lets a note
that one view lost or smeared survive; merging finished MIDI files cannot do that.
"""
import os, sys, tempfile, time
import numpy as np, torch
import torch.nn.functional as F

SR, SEG, HOP, EDGE = 44100, 16.0, 8.0, 4.0      # each 16 s window contributes the notes starting in its middle 8 s


def load(weights=None, conf=None):
    import moduleconf, transkun
    home = os.path.dirname(transkun.__file__) + '/pretrained'
    c = moduleconf.parseFromFile(conf or f'{home}/2.0.conf')['Model']
    net = c.module.TransKun(conf=c.config)
    state = torch.load(weights or f'{home}/2.0.pt', map_location='cpu', weights_only=False)
    net.load_state_dict(state.get('best_state_dict') or state['state_dict'], strict=False)
    return net.eval()


def features(net, audio, start):
    """Per-key context [90, frames, d] for the window that begins at `start` seconds."""
    from transkun.Util import makeFrame
    a, n = int(round(start * SR)), int(SEG * SR)
    x = np.zeros((2, n), np.float32)
    s, e = max(0, a), min(audio.shape[1], a + n)
    if e > s: x[:, s - a:e - a] = audio[:, s:e]
    f = makeFrame(torch.from_numpy(x)[None], net.hopSize, net.windowSize)
    f = (f - f.mean(dim=[1, 2, 3], keepdim=True)) / (f.std(dim=[1, 2, 3], keepdim=True) + 1e-8)
    f = net.framewiseFeatureExtractor(f).contiguous()
    return net.backbone(f.view(1, *f.shape[-3:]), outputIndices=torch.tensor(net.targetMIDIPitch))


def decode(views, bias=0.0):
    """views: [(net, ctx, weight)]. Returns [pitch, start, end, velocity, score, open_end] within the window."""
    from transkun import CRF
    total = sum(w for *_, w in views)
    S = sum(net.scorer(ctx)[0].flatten(-2, -1) * (w / total) for net, ctx, w in views)
    skip = torch.zeros(S.shape[0] - 1, S.shape[-1])
    path = CRF.NeuralSemiCRFInterval(S + bias, skip).decode()
    keys = views[0][0].targetMIDIPitch
    iv = [(k, b, e) for k, p in enumerate(path) for b, e in p]
    if not iv: return []
    k, b, e = (torch.tensor(v) for v in zip(*iv))
    vel = of = pres = 0
    for net, ctx, w in views:
        A, B = ctx[0, k, b], ctx[0, k, e]
        f = torch.cat([A, B, A * B], -1)
        v, p = net.refinedOFPredictor(f).chunk(2, -1)
        vel = vel + net.velocityPredictor(f).log_softmax(-1) * w / total
        of = of + ((torch.distributions.ContinuousBernoulli(logits=v).mean - .5) / .99).clamp(-.5, .5) * w / total
        pres = pres + p * w / total
    dt, last, out = views[0][0].hopSize / SR, S.shape[0] - 1, []
    for i, (kk, bb, ee) in enumerate(iv):
        if bb == 0 and pres[i, 0] <= 0: continue                         # began before this window
        t0 = (bb + float(of[i, 0])) * dt; t1 = max((ee + float(of[i, 1])) * dt, t0 + .01)
        out.append((keys[kk], t0, t1, int(vel[i].argmax()), float(S[ee, bb, kk]), bool(ee >= last - 1 and pres[i, 1] <= 0)))
    return out


def stitch(windows):
    """windows: {index: decode() output}. Window i starts at i*HOP - EDGE and owns onsets in [i*HOP, i*HOP + HOP)."""
    keep, tol = [], .05
    allabs = {i: [(p, a + i * HOP - EDGE, b + i * HOP - EDGE, v, s, o) for p, a, b, v, s, o in w] for i, w in windows.items()}
    for i, w in sorted(allabs.items()):
        lo, hi, nxt = i * HOP, (i + 1) * HOP, allabs.get(i + 1, [])
        for p, a, b, v, s, o in w:
            mine = lo <= a < hi
            if not mine and hi <= a < hi + tol:      # both windows gave it to the other one
                near = [n for n in nxt if n[0] == p and abs(n[1] - a) < tol]
                mine = bool(near) and all(n[1] < hi for n in near)
            if mine: keep.append([p, max(0, a), b, v, s, o])
    by = {}
    for n in sorted(keep, key=lambda n: (n[0], n[1])):
        prev = by.setdefault(n[0], [])
        if prev and n[1] - prev[-1][1] < .03: continue
        if prev and prev[-1][2] > n[1]: prev[-1][2] = n[1]
        prev.append(n)
    # a note still sounding at the end of its window ends where the next window says it does
    for p, ns in by.items():
        for n, nx in zip(ns, ns[1:] + [None]):
            if n[5]:
                i = int((n[1]) // HOP) + 1
                ends = [b for q, a, b, *_ in allabs.get(i, []) if q == p and a <= n[2] <= b]
                n[2] = max([n[2]] + ends)
                if nx: n[2] = min(n[2], nx[1])
    return sorted((n for ns in by.values() for n in ns), key=lambda n: n[1])


def write_midi(notes, path):
    import pretty_midi
    m = pretty_midi.PrettyMIDI(resolution=960); ins = pretty_midi.Instrument(0, name='Piano')
    for p, a, b, v, *_ in notes:
        if p > 0: ins.notes.append(pretty_midi.Note(max(1, min(127, int(v))), p, a, max(b, a + .02)))
        else: ins.control_changes += [pretty_midi.ControlChange(-p, max(1, int(v)), a), pretty_midi.ControlChange(-p, 0, b)]
    ins.control_changes.sort(key=lambda c: c.time); m.instruments.append(ins); m.write(path)


def fork_map(fn, items, jobs):
    """fn(item) for every item in forked single-thread workers; results come back through files."""
    import pickle
    torch.set_num_threads(int(os.environ.get("OMP_NUM_THREADS","1")))
    with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as tmp:
        kids = []
        for j in range(min(jobs, len(items))):
            pid = os.fork()
            if pid == 0:
                code = 1
                try:
                    with torch.inference_mode():
                        pickle.dump([(i, fn(items[i])) for i in range(j, len(items), jobs)], open(f'{tmp}/{j}', 'wb'))
                    code = 0
                except BaseException:
                    import traceback; traceback.print_exc()
                finally: os._exit(code)
            kids.append(pid)
        if any(os.waitpid(p, 0)[1] for p in kids): raise RuntimeError('a worker failed')
        got = dict(r for j in range(len(kids)) for r in pickle.load(open(f'{tmp}/{j}', 'rb')))
    return [got[i] for i in range(len(items))]
