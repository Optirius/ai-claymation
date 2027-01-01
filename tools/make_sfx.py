# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy"]
# ///
"""Synthesize the cut sound effects: uv run tools/make_sfx.py public/sfx"""
import sys, os, wave
import numpy as np
from scipy.signal import butter, lfilter
SR = 44100; rng = np.random.default_rng(3)
def save(path, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], btype="band"); return lfilter(b, a, x)
out = sys.argv[1] if len(sys.argv) > 1 else "public/sfx"; os.makedirs(out, exist_ok=True)
# whoosh: band-passed noise sweeping up, swelling toward the cut (at 0.2 s)
d = 0.45; t = np.arange(int(d * SR)) / SR; n = rng.uniform(-1, 1, len(t))
env = np.where(t < 0.2, (t / 0.2) ** 2, np.exp(-(t - 0.2) * 14))
sweep = sum(bp(n, f, f * 2.2) * np.exp(-((t - c) / 0.08) ** 2) for f, c in [(300, 0.08), (700, 0.16), (1500, 0.24)])
save(f"{out}/whoosh.wav", sweep * env)
# impact: sub drop + noise crack
d = 1.4; t = np.arange(int(d * SR)) / SR
ph = 2 * np.pi * np.cumsum(38 + 90 * np.exp(-t * 9)) / SR
imp = np.tanh(np.sin(ph) * 2.5) * np.exp(-t * 2.2) + bp(rng.uniform(-1, 1, len(t)), 800, 6000) * np.exp(-t * 18) * 0.6
save(f"{out}/impact.wav", imp)
print("wrote", out)
