# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy"]
# ///
"""Synthesize a placeholder 'epic trap' beat that follows a video's structure.
Usage: uv run tools/make_beat.py OUT.wav [--bpm 120] [--bars 30] [--drops 2,20] [--outro 28] [--seed 7]
  drops: bar indexes where the beat hits hard (crash + boom); the bar before each drop gets a riser,
         and the last beat before every drop after the first is muted (a "break").
  start: bar where the full groove starts (default: first drop).
  quiet: bars inside the groove that drop to pad only (emotional pauses).
  outro: bar where the track calms down (kick + pad only)."""
import argparse, wave
import numpy as np
from scipy.signal import butter, lfilter

ap = argparse.ArgumentParser()
ap.add_argument("out"); ap.add_argument("--bpm", type=float, default=120); ap.add_argument("--bars", type=int, default=30)
ap.add_argument("--drops", default="2,20"); ap.add_argument("--outro", type=int, default=None); ap.add_argument("--start", type=int, default=None); ap.add_argument("--quiet", default=""); ap.add_argument("--seed", type=int, default=7)
a = ap.parse_args()
SR, BPM, BARS = 44100, a.bpm, a.bars
drops = sorted({int(x) for x in a.drops.split(",") if x.strip() != ""}) or [0]
quiet = {int(x) for x in a.quiet.split(",") if x.strip() != ""}
first = drops[0] if a.start is None else min(a.start, drops[0]); outro = a.outro if a.outro is not None else max(BARS - 2, first + 1)
beat = 60 / BPM; step = beat / 4; bar = beat * 4
N = int(round(BARS * bar * SR))
out = np.zeros(N + SR * 3)
rng = np.random.default_rng(a.seed)

def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.uniform(-1, 1, int(d * SR))
def filt(x, fc, kind="low", order=2):
    b, aa = butter(order, fc / (SR / 2), btype=kind); return lfilter(b, aa, x)
def place(t0, sig, g=1.0):
    s = int(round(t0 * SR)); e = min(s + len(sig), len(out)); out[s:e] += sig[: e - s] * g
def kick():
    t = tt(0.5); f = 42 + 120 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 6.5) + rng.uniform(-1, 1, len(t)) * np.exp(-t * 400) * 0.3
def bass(d, f):
    t = tt(d); env = np.minimum(1, t * 300) * np.exp(-t * 0.8) * np.clip((d - t) * 40, 0, 1)
    return np.tanh(np.sin(2 * np.pi * f * t) * 2.4) * env * 0.6
def clap():
    t = tt(0.4); n = filt(filt(noise(0.4), 1200, "high"), 5000)
    env = np.where(t < 0.03, np.exp(-(t % 0.01) * 250), np.exp(-(t - 0.03) * 14))
    return n * env * 1.2 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.35
def hat():
    t = tt(0.07); return filt(noise(0.07), 7000, "high") * np.exp(-t * 65) * 0.45
def crash(): t = tt(2.5); return filt(noise(2.5), 3000, "high") * np.exp(-t * 1.6) * 0.5
def boom():
    t = tt(2.0); ph = 2 * np.pi * np.cumsum(35 + 60 * np.exp(-t * 6)) / SR
    return np.tanh(np.sin(ph) * 2) * np.exp(-t * 1.4) * 0.8
def riser(d): t = tt(d); return filt(noise(d), 2000, "high") * (t / d) ** 2 * 0.35
def saw(f, t, ph0=0.0): x = f * t + ph0; return 2 * (x - np.floor(x + 0.5))
def pad(d, freqs, fc):
    t = tt(d)
    v = sum(saw(f * dt, t, rng.random()) for f in freqs for dt in (0.995, 1.005)) / (2 * len(freqs))
    return filt(v, fc) * np.minimum(1, t * 3) * np.clip((d - t) * 6, 0, 1) * 0.5
def pluck(f):
    t = tt(0.25); return filt(np.sign(np.sin(2 * np.pi * f * t)), 2500) * np.exp(-t * 10) * 0.16

CH = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [164.81, 207.65, 246.94]]  # Am F G E
ROOT = [55.0, 43.65, 49.0, 41.2]

for b in range(BARS):
    t0 = b * bar; ch = b % 4
    energetic = first <= b < outro and b not in quiet
    brk = (b + 1) in drops[1:]
    place(t0, pad(bar + 0.05, CH[ch], 3000 if energetic else min(3000, 500 + (b + 1) * 500)), 0.8)
    if b in drops: place(t0, crash()); place(t0, boom())
    if (b + 1) in drops: place(t0, riser(bar))
    if b + 1 == first:
        for i, s in enumerate(range(8, 16)): place(t0 + s * step, clap(), 0.3 + i * 0.08)
    if b < BARS - 1 and b not in quiet:
        for s in range(0, 16, 2):
            if brk and s >= 12: continue
            place(t0 + s * step, hat(), 0.7 if s % 4 else 1.0)
        if energetic and b % 4 == 3 and not brk:
            for s in np.arange(12, 16, 0.5): place(t0 + s * step, hat(), 0.6)
    if energetic:
        kicks = [0, 7, 10] if b % 2 == 0 else [0, 3, 10, 13]
        for i, s in enumerate(kicks):
            if brk and s >= 12: continue
            nxt = kicks[i + 1] if i + 1 < len(kicks) else 16
            place(t0 + s * step, kick()); place(t0 + s * step, bass((nxt - s) * step, ROOT[ch] * (2 if s == 13 else 1)))
        place(t0 + 8 * step, clap())
        for j, s in enumerate(range(0, 16, 2)):
            if brk and s >= 12: continue
            place(t0 + s * step, pluck(CH[ch][[0, 2, 1, 2, 0, 2, 1, 2][j]] * 2))
    elif b >= outro:
        place(t0, kick()); place(t0, bass(bar, ROOT[ch]))

mix = out[:N]; mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.6) / np.tanh(1.6) * 0.9
fade = int(min(2.0, BARS * bar / 4) * SR); mix[-fade:] *= np.linspace(1, 0, fade)
with wave.open(a.out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print(f"wrote {a.out}: {len(mix)/SR:.1f}s @ {BPM:g} BPM, drops={drops}, outro={outro}")
