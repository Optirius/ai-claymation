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
# biggest hits: onset peaks well above the local median
peaks = librosa.util.peak_pick(onset, pre_max=20, post_max=20, pre_avg=40, post_avg=40, delta=np.percentile(onset, 97) * 0.5, wait=40)
hits = sorted([(float(ot[p]), float(onset[p])) for p in peaks], key=lambda h: -h[1])[:12]
hits = sorted(round(h[0], 2) for h in hits)
print(f"bpm={bpm:.1f}  first_beat={beats[0]:.3f}s  duration={dur:.1f}s  beats={len(beats)}  bars={len(bars)}")
print("bar energy (0-1):")
for b in bars:
    print(f"  bar {b['bar']:>2} @ {b['start']:6.2f}s  {'#' * int(b['energy'] * 30):<30} {b['energy']:.2f}")
print("biggest hits (s):", ", ".join(f"{h:.2f}" for h in hits))
if "--json" in sys.argv:
    out = sys.argv[sys.argv.index("--json") + 1]
    json.dump({"bpm": round(bpm, 2), "first_beat": round(float(beats[0]), 3), "duration": round(dur, 2),
               "beats": [round(float(b), 3) for b in beats], "bars": bars, "hits": hits}, open(out, "w"), indent=1)
    print("wrote", out)
