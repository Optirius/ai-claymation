# /// script
# requires-python = ">=3.11"
# dependencies = ["librosa", "soundfile", "numpy"]
# ///
"""Analyse a music track so scene cuts can follow it.
Usage: uv run tools/analyze_beats.py TRACK [--json OUT.json]
Prints tempo, first beat, and a bar-by-bar energy map (which bars are quiet / hype) plus the biggest hits.
With --json, also writes {bpm, first_beat, beats[], bars:[{bar,start,energy}], hits[]} for the agent to plan scenes."""
import sys, json
import numpy as np, librosa
path = sys.argv[1]
y, sr = librosa.load(path, sr=22050, mono=True)
tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr, tightness=120)
bpm = float(np.atleast_1d(tempo)[0])
beats = librosa.frames_to_time(beat_frames, sr=sr)
rms = librosa.feature.rms(y=y, hop_length=512)[0]; rt = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=512)
onset = librosa.onset.onset_strength(y=y, sr=sr)
ot = librosa.frames_to_time(np.arange(len(onset)), sr=sr)
dur = len(y) / sr
bars = []
for i in range(0, len(beats) - 1, 4):
    s = beats[i]; e = beats[i + 4] if i + 4 < len(beats) else dur
    m = (rt >= s) & (rt < e)
    bars.append({"bar": i // 4, "start": round(float(s), 3), "energy": float(rms[m].mean()) if m.any() else 0.0})
mx = max(b["energy"] for b in bars) or 1
for b in bars: b["energy"] = round(b["energy"] / mx, 2)
# exact kick grid: the beat tracker can lock onto off-beat hats, so fit a steady comb to the kick drums in the loud part
def kick_grid():
    from scipy.signal import butter, sosfiltfilt
    z = sosfiltfilt(butter(3, [110, 450], "band", fs=sr, output="sos"), y); e = np.sqrt(np.convolve(z ** 2, np.ones(132) / 132, "same"))[::22]; fr = sr / 22
    d = int(.02 * fr); o = np.zeros(len(e)); o[d:-d] = np.maximum(0, e[2 * d:] - e[:-2 * d])
    loud = [b["start"] for b in bars if b["energy"] > .85] or [bars[0]["start"]]; lo = loud[len(loud) // 4]; hi = min(dur - 1, lo + 32); best = (0, 0, 0)
    P0 = float(np.median(np.diff(beats)))
    for p in np.arange(P0 * .96, P0 * 1.04, .0003):
        K = int((hi - lo) / p); ph = np.arange(0, p, .004); ix = ((lo + ph[:, None] + np.arange(K) * p) * fr).astype(int)
        sc = np.sqrt(o[np.minimum(ix, len(o) - 1)]).mean(1); j = int(sc.argmax())
        if sc[j] > best[0]: best = (sc[j], p, lo + ph[j])
    _, p, a = best
    for _ in range(3):
        k = np.arange(int((hi - a) / p)); g = a + k * p; w = int(.05 * fr)
        pk = np.array([(int(t * fr) - w + np.argmax(o[max(0, int(t * fr) - w):int(t * fr) + w])) / fr for t in g]); ok = abs(pk - g) < .04; p, a = np.polyfit(k[ok], pk[ok], 1)
    return float(60 / p), float(a % p), float(ok.mean())
gb, gf, gok = kick_grid(); gp = 60 / gb
# biggest hits: onset peaks well above the local median
peaks = librosa.util.peak_pick(onset, pre_max=20, post_max=20, pre_avg=40, post_avg=40, delta=np.percentile(onset, 97) * 0.5, wait=40)
hits = sorted([(float(ot[p]), float(onset[p])) for p in peaks], key=lambda h: -h[1])[:12]
hits = sorted(round(h[0], 2) for h in hits)
print(f"bpm={bpm:.1f}  first_beat={beats[0]:.3f}s  duration={dur:.1f}s  beats={len(beats)}  bars={len(bars)}")
print("bar energy (0-1):")
for b in bars:
    print(f"  bar {b['bar']:>2} @ {b['start']:6.2f}s  {'#' * int(b['energy'] * 30):<30} {b['energy']:.2f}")
print(f"kick grid: bpm={gb:.3f} first={gf:.3f}s  ({gok:.0%} of kicks fit)  -> \"musicGrid\": {{\"bpm\": {gb:.3f}, \"first\": {gf:.3f}}}")
be = [float(rms[(rt >= gf + k * gp) & (rt < gf + (k + 1) * gp)].mean()) for k in range(int((dur - gf) / gp) - 1)]; bm = max(be)
print("energy per 4 grid beats (beat number: 0-9):", " ".join(f"{k}:{int(np.mean(be[k:k + 4]) / bm * 9.9)}" for k in range(0, len(be), 4)))
print("biggest hits (s):", ", ".join(f"{h:.2f}" for h in hits))
if "--json" in sys.argv:
    out = sys.argv[sys.argv.index("--json") + 1]
    json.dump({"bpm": round(bpm, 2), "first_beat": round(float(beats[0]), 3), "duration": round(dur, 2),
               "beats": [round(float(b), 3) for b in beats], "bars": bars, "hits": hits, "grid": {"bpm": round(gb, 3), "first": round(gf, 3)}}, open(out, "w"), indent=1)
    print("wrote", out)
