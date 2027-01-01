# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Build a video's whole soundtrack (music + story sound effects) from a plan written by scripts/sound.mjs.
Usage: uv run tools/soundtrack.py PLAN.json OUT.wav        mix a soundtrack
       uv run tools/soundtrack.py --demo DIR               write every effect as its own WAV, to listen to
Everything is synthesised here, so there are no samples to license. The plan:
  {duration, beats:[s...], music: path|null, musicOffset, musicSpeed, sections:[{start,end,mode,stop}], cues:[{type,t,dur,gain,pan,far,seed}]}
Section modes: quiet (filtered, soft) | muffled (behind a wall) | groove (beat) | full (beat + lead). `stop` = cut the music at that time."""
import sys, json, os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly

BEAT = .5                                                                   # seconds per beat; mix() sets it, so repeating sounds follow the music
SR = 44100; rng = np.random.default_rng(1)
T = lambda d: np.arange(max(1, int(d * SR))) / SR
noise = lambda d: rng.uniform(-1, 1, max(1, int(d * SR)))
def flt(x, lo=None, hi=None, order=2):
    if lo and hi: s = butter(order, [lo, min(hi, 21000)], "band", fs=SR, output="sos")
    elif lo: s = butter(order, lo, "high", fs=SR, output="sos")
    else: s = butter(order, min(hi, 21000), "low", fs=SR, output="sos")
    return sosfilt(s, x, axis=0)
osc = lambda f: np.cumsum(np.broadcast_to(f, np.shape(f))) / SR            # phase (cycles) of a frequency curve
sine = lambda f: np.sin(2 * np.pi * osc(f))
saw = lambda f, p=0.0: 2 * ((osc(f) + p) % 1) - 1
def norm(x, g=1.0): return x / (np.max(np.abs(x)) + 1e-9) * g
def fade(x, a=0.004, r=0.02):
    x = x.copy(); n = min(len(x), int(a * SR)); m = min(len(x), int(r * SR)); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def add(buf, t, x, g=1.0):
    s = int(round(t * SR)); a = max(0, -s); e = min(len(buf), s + len(x))
    if e > s + a: buf[s + a:e] += x[a:e - s] * g
def formants(src, fs_, q=7): return sum(g * flt(src, f * (1 - .5 / q), f * (1 + .5 / q), 1) for f, g in fs_)

# ---------- effects: f(dur) -> mono array. Effects listed in LEAD end (rather than start) on their cue time ----------
def gunshot(d=0, lo=1.0):
    t = T(1.0); crack = flt(noise(1.0), 900) * np.exp(-t * 24) * .8 + noise(1.0) * np.exp(-t * 500) * 1.2
    body = flt(noise(1.0), 120, 1600) * np.exp(-t * 20) * 2.2; thump = sine(55 + 130 * np.exp(-t * 45)) * np.exp(-t * 17) * lo
    return norm(np.tanh((crack + body + thump) * 2.2) + flt(noise(1.0), 300, 2500) * np.exp(-t * 6) * .18)
def mg(d=.6):
    out = np.zeros(int((d + 1) * SR)); k = 0.0
    while k < d: add(out, k, gunshot(lo=.7), .8 + .2 * rng.random()); k += BEAT / 8     # 8 rounds a beat
    return norm(out)
def explosion(d=0):
    t = T(2.6); sub = np.tanh(sine(30 + 75 * np.exp(-t * 7)) * 2.5) * np.exp(-t * 1.9)
    blast = flt(noise(2.6), None, 900) * np.exp(-t * 3.2) * 3 + flt(noise(2.6), 900, 7000) * np.exp(-t * 11)
    deb = np.zeros_like(t)
    for _ in range(45): add(deb, .25 + rng.gamma(2, .28), flt(noise(.03), 1500) * np.exp(-T(.03) * 150), rng.random() * .35)
    return norm(np.tanh((sub + blast) * 1.6) + deb)
def shell(d=.9):                                                            # incoming shell: whistle falling 3600 -> 750 Hz
    d = d or .9; t = T(d); f = 3600 * (750 / 3600) ** ((t / d) ** 1.5) * (1 + .006 * np.sin(2 * np.pi * 27 * t))
    return fade(norm((sine(f) + .3 * sine(f * 1.5)) * (.25 + .75 * t / d) + flt(noise(d), 1500, 6000) * .12 * (t / d)), .05, .03)
def voices(d, n, f0, bend, vow, shout=False):
    """n people shouting: saw 'vocal cords' with jitter through vowel formants, plus breath noise."""
    t = T(d); out = np.zeros(len(t))
    for v in range(len(vow)):
        src = np.zeros(len(t))
        for _ in range(max(1, n // len(vow))):
            b = f0 * 2 ** rng.normal(0, .33 if n > 4 else .05); s0 = rng.random() * (.25 if n > 4 else 0); life = d - s0 if shout else d * rng.uniform(.5, 1)
            env = np.clip((t - s0) / .09, 0, 1) * np.clip((s0 + life - t) / .25, 0, 1)
            wob = 1 + .025 * np.sin(2 * np.pi * (rng.uniform(4, 7) * t + rng.random())) + np.interp(t, np.linspace(0, d, 24), rng.normal(0, .02, 24))
            src += saw(b * bend(t / d) * wob, rng.random()) * env * rng.uniform(.4, 1)
        out += formants(src + flt(noise(d), 500) * .25 * np.sqrt(n) * np.clip(t / .15, 0, 1), vow[v])
    return norm(np.tanh(norm(out) * 1.8))
AH, EH, OH = [(750, 1), (1250, .8), (2700, .35)], [(580, 1), (1850, .6), (2600, .3)], [(480, 1), (880, .8), (2500, .2)]
def crowd_cheer(d=3):
    d = d or 3; t = T(d); w = flt(noise(d), 1400, 3200) * .18 * (1 + .5 * np.sin(2 * np.pi * .9 * t))
    return fade(norm(voices(d, 66, 250, lambda u: .85 + .3 * np.sin(np.pi * np.clip(u * 1.3, 0, 1)), [AH, EH, AH]) + w) * np.clip(t / .25, 0, 1) * np.clip((d - t) / (d * .45), 0, 1) ** .8, .01, .05)
def battle_cry(d=1.6):  d = d or 1.6; return fade(voices(d, 36, 165, lambda u: .8 + .45 * np.clip(u * 3, 0, 1) - .2 * u, [AH, OH], True), .01, .2)
def shout(d=.6):        d = d or .6; return fade(voices(d, 2, 195, lambda u: .85 + .5 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)), [AH], True), .01, .08)
def gasp(d=0):          t = T(.55); return norm(sum(flt(noise(.55), f, f * 1.7) * np.exp(-((t - c) / .13) ** 2) for f, c in [(700, .15), (1300, .25), (2300, .35)]))
def murmur(d=3):        d = d or 3; t = T(d); return fade(voices(d, 40, 130, lambda u: 1 + 0 * u, [OH, AH]) * (.6 + .4 * np.interp(t, np.linspace(0, d, int(d * 7) + 2), rng.random(int(d * 7) + 2))), .3, .5)
def ring(partials, d, decay): t = T(d); return sum(a * np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t * decay * (1 + i * .25)) for i, (f, a) in enumerate(partials))
def clang(d=0):         # big iron hit that rings: used on its own over silence
    t = T(2.2); return norm(ring([(735, .7), (941, .8), (1478, 1), (1530, .7), (2960, .35), (3700, .25), (5100, .2)], 2.2, 2.0) + flt(noise(2.2), 400, 6000) * np.exp(-t * 45) * 1.5 + sine(70 + 60 * np.exp(-t * 30)) * np.exp(-t * 9))
def cell_door(d=0):     # bars slam, rattle, bolt
    out = np.zeros(int(2.2 * SR)); t = T(.6); add(out, 0, norm(sine(60 + 90 * np.exp(-t * 30)) * np.exp(-t * 9) * 1.4 + flt(noise(.6), 200, 3000) * np.exp(-t * 25)))
    add(out, 0, norm(ring([(412, 1), (693, .8), (1108, .7), (1719, .6), (2590, .45), (3871, .3)], 1.4, 5)), .8)
    for k in range(5): add(out, .07 + k * .055, norm(ring([(1300 + 210 * k, 1), (2900, .6), (4700, .4)], .12, 40)), .3 * .75 ** k)
    add(out, .48, bolt(), .8); return norm(out)
def bolt(d=0):          # rifle bolt / lock: two hard clicks
    out = np.zeros(int(.35 * SR))
    for at, f, g in [(0, 2300, .8), (.085, 1500, 1), (.1, 3400, .5)]: add(out, at, norm(ring([(f, 1), (f * 1.61, .7), (f * 2.4, .5)], .09, 55) + flt(noise(.09), 2500) * np.exp(-T(.09) * 110)), g)
    return norm(out)
def door(d=0):          t = T(.7); return norm(np.tanh(sine(48 + 110 * np.exp(-t * 35)) * np.exp(-t * 9) * 2) + flt(noise(.7), 200, 2400) * np.exp(-t * 28) * 1.6 + ring([(210, .5), (347, .4)], .7, 16))
def camera(d=0):        # flashbulb: pop, shutter, whine
    out = np.zeros(int(.6 * SR)); add(out, 0, flt(noise(.16), 3000) * np.exp(-T(.16) * 14), .7); add(out, 0, bolt(), .5); t = T(.5); add(out, .05, sine(5200 + 3000 * t) * np.exp(-t * 7), .06); return norm(out)
def horn(d=.9):         # low war horn, bending up into the note
    d = d or .9; t = T(d); f = 155.6 * (.93 + .07 * np.clip(t / .12, 0, 1)); x = sum(saw(f * c, rng.random()) for c in (.994, 1, 1.006, 1.5))
    return fade(norm(np.tanh(flt(x, None, 1900) * 1.2)) * np.clip(t / .05, 0, 1) * np.exp(-t * .8), .01, .15)
def bugle(d=0):         # four rising notes, solemn
    out = np.zeros(int(2.6 * SR))
    for at, f, l in [(0, 349.2, .28), (.3, 466.2, .28), (.6, 587.3, .3), (.92, 698.5, 1.5)]:
        t = T(l); x = sum(np.sin(2 * np.pi * osc(f * h * (1 + .004 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t * 3, 0, 1)))) / h ** .75 for h in range(1, 9)); add(out, at, fade(x * np.clip(t / .03, 0, 1) * np.exp(-t * .9), .01, .12))
    return norm(out)
def snare(): t = T(.22); return flt(noise(.22), 1100, 9000) * np.exp(-t * 22) + sine(185 + 60 * np.exp(-t * 60)) * np.exp(-t * 26) * .7
def drumroll(d=1.2):
    d = d or 1.2; out = np.zeros(int((d + .3) * SR)); k = 0.0
    while k < d: add(out, k, snare(), (.25 + .75 * (k / d) ** 1.3) * rng.uniform(.8, 1)); k += BEAT / 16
    return norm(out)
def march(d=2, div=2):      # boots in step, every half beat
    step = BEAT / div; d = d or 2; out = np.zeros(int((d + .3) * SR)); k = 0.0; t = T(.2)
    while k < d:
        for _ in range(7): add(out, max(0, k + rng.normal(.008, .008)), sine(75 + 60 * np.exp(-t * 60)) * np.exp(-t * 28) + flt(noise(.2), 500, 3500) * np.exp(-t * 32) * .8, rng.uniform(.5, 1))
        k += step
    return norm(out)
def run(d=2): return march(d, 4)
def thud(d=0): t = T(.6); return norm(sine(45 + 80 * np.exp(-t * 30)) * np.exp(-t * 10) + flt(noise(.6), 150, 1200) * np.exp(-t * 20))
def horse(d=0):         # whinny: shaky glide up, then down
    t = T(1.25); u = t / 1.25; f = np.interp(u, [0, .2, .45, .7, 1], [820, 1300, 1480, 1150, 560]) * (1 + .06 * np.sin(2 * np.pi * 13 * t) * np.clip(u * 4, 0, 1))
    x = sum(np.sin(2 * np.pi * h * osc(f)) / h ** .9 for h in range(1, 7)); return fade(norm(x + flt(noise(1.25), 900, 4000) * .5) * np.sin(np.pi * u) ** .5, .03, .2)
def hooves(d=2):
    d = d or 2; out = np.zeros(int((d + .3) * SR)); k = 0.0
    while k < d:
        for o in (0, BEAT / 4, BEAT / 2): t = T(.12); add(out, k + o, sine(140 + 120 * np.exp(-t * 90)) * np.exp(-t * 40) + flt(noise(.12), 600, 2500) * np.exp(-t * 60) * .6, rng.uniform(.6, 1))
        k += BEAT
    return norm(out)
def birds(d=3):
    d = d or 3; out = np.zeros(int((d + .4) * SR)); k = .1
    while k < d:
        b = rng.uniform(3200, 4600)
        for j in range(rng.integers(2, 6)): t = T(.09); add(out, k + j * .12, np.sin(2 * np.pi * osc(b + 700 * np.sin(2 * np.pi * (11 * t + .1 * j)))) * np.sin(np.pi * t / .09), rng.uniform(.3, 1))
        k += rng.uniform(.5, 1.1)
    return norm(out)
def crickets(d=3): d = d or 3; t = T(d); return fade(norm(np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 27 * t) > 0) * (((t * 1.7) % 1) < .55)), .3, .4)
def fire(d=3):
    d = d or 3; x = flt(noise(d), 60, 500) * .5
    for _ in range(int(d * 28)): add(x, rng.random() * d, flt(noise(.015), 1500) * np.exp(-T(.015) * 300), rng.random() ** 2 * 1.6)
    return fade(norm(x), .2, .4)
def wind(d=3): d = d or 3; t = T(d); return fade(norm(sum(flt(noise(d), f, f * 1.3) * (.55 + .45 * np.sin(2 * np.pi * (r * t + p))) for f, r, p in [(260, .23, 0), (480, .31, .3), (900, .17, .6)])), .4, .6)
def rain(d=3): d = d or 3; return fade(norm(flt(noise(d), 1200, 9000)), .3, .4)
def motor(d=3):         # boat engine: exhaust pops, eight to the beat
    d = d or 3; out = np.zeros(int((d + .3) * SR)); k = 0.0; t = T(.14); pop = np.tanh((sine(62 + 40 * np.exp(-t * 50)) + flt(noise(.14), 90, 700) * 1.2) * 2) * np.exp(-t * 26)
    while k < d: add(out, k, pop, rng.uniform(.75, 1)); k += BEAT / 8
    return fade(norm(out[:int(d * SR)] + flt(noise(len(out) / SR), 300, 1800)[:int(d * SR)] * .1), .15, .3)
def jet(d=1.8):         # jet fly-past: roar and a falling whine, trembling four to the beat
    d = d or 1.8; t = T(d); u = t / d; env = np.exp(-((u - .45) / .2) ** 2); w = 1 / (1 + np.exp((u - .47) * 14))
    return fade(norm((flt(noise(d), 180, 1500) + flt(noise(d), 1500, 6000) * .45 * w + .16 * sine(900 + 900 * w)) * env * (.8 + .2 * np.cos(2 * np.pi * t * 4 / BEAT))), .05, .15)
def turbine(d=2.4):     # jet engine spooling up, trembling four to the beat
    d = d or 2.4; t = T(d); u = t / d; f = 260 * 9 ** u; x = sine(f) * .5 + sine(f * 1.51) * .25 + flt(noise(d), 400, 5000) * (.15 + .6 * u ** 2)
    return fade(norm(x * (.2 + .8 * u ** 1.5) * (.85 + .15 * np.cos(2 * np.pi * t * 4 / BEAT))), .1, .25)
def roar(d=3):          # steady jet noise from outside, pulsing with the beat
    d = d or 3; t = T(d); x = flt(noise(d), 50, 700) * 1.3 + flt(noise(d), 700, 3500) * .25 + .1 * sine(1180 + 25 * np.sin(2 * np.pi * t / (BEAT * 4)))
    return fade(norm(x * (.72 + .28 * np.cos(2 * np.pi * t / BEAT) ** 2)), .08, .2)
def rush(d=2):          # air tearing past an open cockpit
    d = d or 2; t = T(d); return fade(norm(flt(noise(d), 500, 2600) * (.7 + .3 * np.sin(2 * np.pi * t * 2 / BEAT)) + flt(noise(d), 90, 400) * (.6 + .4 * np.sin(2 * np.pi * t / BEAT + 1))), .06, .15)
def radio(d=1.6):       # squelch, a clipped voice through a headset in eighth notes, squelch
    d = d or 1.6; t = T(d); gate = np.zeros_like(t); k = .09
    while k < d - .12: a = int(k * SR); gate[a:a + int(BEAT * rng.choice([.2, .3, .42]) * SR)] = rng.uniform(.6, 1); k += BEAT / 2
    f = 135 * (1 + .18 * np.interp(t, np.linspace(0, d, int(d * 9) + 2), rng.normal(0, 1, int(d * 9) + 2))); g = np.convolve(gate, np.ones(500) / 500, "same")
    v = formants(saw(f) + .2 * noise(d), [(620, 1), (1250, .9), (2400, .6)]) * g; x = np.tanh(flt(norm(v), 450, 2800) * 5) * .7 + flt(noise(d), 900, 3200) * .1
    for at in (0, d - .07): add(x, at, flt(noise(.06), 1200, 5000) * np.exp(-T(.06) * 30), 1.4)
    return fade(norm(x), .002, .02)
def siren(d=3):         # scramble siren: one swing every two beats
    d = d or 3; t = T(d); f = 430 + 330 * np.sin(np.pi * ((t / (2 * BEAT)) % 1)); return fade(norm(flt(np.tanh(saw(f) * 1.5 + .6 * saw(f * 1.01)), 300, 2600)), .05, .3)
def ping(d=0):          # radar / sonar ping with a half-beat echo
    t = T(2.0); x = np.sin(2 * np.pi * 1174.7 * t) * np.exp(-t * 5) + .3 * np.sin(2 * np.pi * 2349.3 * t) * np.exp(-t * 9); out = x.copy()
    for k in (1, 2, 3): add(out, k * BEAT / 2, x[:int((2 - k * BEAT / 2) * SR)], .38 ** k)
    return norm(out)
def alarm(d=1.2):       # cockpit warning: two tones in sixteenths
    d = d or 1.2; t = T(d); k = (t / (BEAT / 4)).astype(int); u = (t / (BEAT / 4)) % 1; return fade(norm(np.sign(np.sin(2 * np.pi * np.where(k % 2, 880, 1320) * t)) * (u < .7)), .002, .01)
def braam(d=0):         # huge low brass hit
    t = T(3.2); f = 43.65 * (1 - .02 * np.clip(t / 3, 0, 1)); x = sum(saw(f * m * c, rng.random()) / m ** .5 for m in (1, 2, 3, 4) for c in (.992, 1, 1.009)); env = np.clip(t / .03, 0, 1) * np.exp(-t * 1.25)
    return fade(norm(np.tanh(flt(x, None, 1500) * .9 * env * (1 + .6 * np.exp(-t * 6))) + sine(43.65 + 50 * np.exp(-t * 18)) * np.exp(-t * 2) * .7), .004, .4)
def subdrop(d=0):       t = T(1.7); return fade(norm(np.tanh(sine(30 + 120 * np.exp(-t * 2.6)) * 1.8) * np.exp(-t * 1.5)), .004, .2)
def canopy(d=0):        # bang, metal shriek, and the air rushes in
    t = T(2.4); x = norm(ring([(620, 1), (1187, .8), (2210, .6), (3140, .5)], 2.4, 6)) * .5 + flt(noise(2.4), 700, 5500) * np.exp(-t * 2) * .7; add(x, 0, door(), 1.2); return norm(x)
def glitch(d=0):        # digital stutter: four sixteenths of broken noise
    out = np.zeros(int(1.0 * SR)); s = BEAT / 8
    for k in range(6): tt = T(s * .8); add(out, k * s, np.sign(np.sin(2 * np.pi * rng.choice([180, 420, 960, 2200]) * tt)) * .6 + flt(noise(s * .8), 1500) * .6, 1 - k * .13)
    return norm(out)
def splash(d=0): t = T(1.1); return norm(flt(noise(1.1), 350, 5500) * np.clip(t / .03, 0, 1) * np.exp(-t * 5) + sine(60 + 60 * np.exp(-t * 20)) * np.exp(-t * 10) * .7)
def heartbeat(d=2):
    d = d or 2; out = np.zeros(int((d + .5) * SR)); k = 0.0; t = T(.25); b = sine(42 + 45 * np.exp(-t * 30)) * np.exp(-t * 16)
    while k < d: add(out, k, b); add(out, k + BEAT / 4, b, .65); k += BEAT
    return norm(np.tanh(out * 2))
def tinnitus(d=1.6):    d = d or 1.6; t = T(d); return fade(norm(np.sin(2 * np.pi * 3150 * t) + .4 * np.sin(2 * np.pi * 4730 * t)) * np.exp(-t * 1.3), .05, .3)
def shing(d=0):         t = T(.7); return norm(sum(np.sin(2 * np.pi * osc(f * (1 + .5 * np.clip(t / .25, 0, 1)))) for f in (2050, 3130, 4870)) * np.exp(-t * 6) + flt(noise(.7), 5000) * np.exp(-t * 14) * .6)
def flap(d=2):          # cloth flag
    d = d or 2; t = T(d); return fade(norm(flt(noise(d), 120, 900) * (.15 + np.abs(np.sin(2 * np.pi * (2.3 * t + .2 * np.sin(4 * t)))) ** 5)), .1, .4)
def whoosh(d=.35):      d = d or .35; t = T(d); u = t / d; return norm(sum(flt(noise(d), f, f * 2) * np.exp(-((u - c) / .22) ** 2) for f, c in [(300, .45), (800, .7), (2000, .95)]) * u ** 1.5)
def riser(d=2.4):       d = d or 2.4; t = T(d); u = t / d; return fade(norm(flt(noise(d), 1500) * u ** 2.2 + .5 * saw(110 * 4 ** u) * u ** 2 * .6), .05, .01)
def impact(d=0):        t = T(1.5); return norm(np.tanh(sine(36 + 95 * np.exp(-t * 10)) * 2.5) * np.exp(-t * 2.4) + flt(noise(1.5), 700, 7000) * np.exp(-t * 20) * .9)
def hit(d=0):           t = T(.5); return norm(np.tanh(sine(55 + 140 * np.exp(-t * 40)) * 2) * np.exp(-t * 11) + flt(noise(.5), 1500) * np.exp(-t * 40) * .9)
def boom(d=0):          t = T(3.6); return norm(np.tanh(sine(28 + 70 * np.exp(-t * 5)) * 2.6) * np.exp(-t * 1.1) + flt(noise(3.6), None, 1500) * np.exp(-t * 5) * 1.4)
FX = {f.__name__: f for f in (turbine, roar, rush, radio, siren, ping, alarm, braam, subdrop, canopy, glitch, gunshot, mg, explosion, shell, crowd_cheer, battle_cry, shout, gasp, murmur, clang, cell_door, bolt, door, camera, horn, bugle, drumroll, march, run, thud, horse, hooves, birds, crickets, fire, wind, rain, heartbeat, tinnitus, shing, flap, whoosh, riser, impact, hit, boom, motor, splash, jet)}
LEAD = {"shell", "whoosh", "riser", "drumroll"}
#        level in the mix, reverb send, ducking of the music (0-1), length of the duck (s)
MIX = {"gunshot": (.62, .22, .35, .12), "mg": (.55, .2, .35, 0), "explosion": (.68, .35, .55, .5), "shell": (.11, .25, .2, 0), "crowd_cheer": (.5, .35, .05, 0), "battle_cry": (.45, .3, .05, 0),
       "shout": (.42, .3, .05, 0), "gasp": (.4, .3, .05, .3), "murmur": (.22, .3, 0, 0), "clang": (.6, .45, .3, .5), "cell_door": (.8, .45, .5, .6), "bolt": (.5, .15, .2, .15), "door": (.75, .3, .4, .3), "camera": (.45, .1, .2, .2),
       "horn": (.42, .4, .15, 0), "bugle": (.3, .5, .2, 0), "drumroll": (.3, .2, 0, 0), "march": (.42, .15, .1, 0), "run": (.34, .12, 0, 0), "thud": (.6, .15, .2, .2), "horse": (.4, .3, .1, 0), "hooves": (.4, .15, .1, 0), "birds": (.11, .35, 0, 0),
       "crickets": (.05, .2, 0, 0), "fire": (.2, .05, 0, 0), "wind": (.16, .1, 0, 0), "rain": (.14, .05, 0, 0), "heartbeat": (.75, .05, .2, 0), "tinnitus": (.09, .1, 0, 0), "shing": (.3, .3, .1, 0), "flap": (.3, .05, 0, 0),
       "whoosh": (.28, .1, 0, 0), "riser": (.24, .15, 0, 0), "motor": (.3, .1, 0, 0), "jet": (.4, .25, .1, 0), "turbine": (.3, .2, .1, 0), "roar": (.11, .1, 0, 0), "rush": (.11, .1, 0, 0), "radio": (.42, .12, .25, 0), "siren": (.17, .4, .05, 0), "ping": (.34, .5, .15, .2), "alarm": (.07, .1, 0, 0),
       "braam": (.62, .45, .4, .7), "subdrop": (.6, .2, .3, .3), "canopy": (.6, .35, .4, .4), "glitch": (.34, .15, .3, .25), "splash": (.4, .25, .1, 0), "impact": (.7, .3, .35, .3), "hit": (.42, .12, .2, .12), "boom": (.6, .4, .5, .8)}

VOICES = {"crowd_cheer", "battle_cry", "shout", "gasp", "murmur", "horse", "birds", "crickets"}   # people and animals: kept low, under the music (plan.voiceGain)

# ---------- music bed: an original slow-hardstyle track laid on the beat grid (F minor, own melody) ----------
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
ROOTS = [29, 29, 25, 27]                                                     # F F Db Eb, one per bar
LEADS = [[65, None, 68, 72, None, 70, 68, None], [65, None, 68, 73, None, 72, 68, 67], [61, None, 65, 72, None, 70, 68, None], [63, None, 67, 70, 72, 70, 67, 63]]
def hkick(d):           # distorted kick with a pitched tail: the sound of the genre
    t = T(d); x = np.sin(2 * np.pi * osc(46 + 210 * np.exp(-t * 55) + 70 * np.exp(-t * 14))); x = np.tanh(x * 5 * np.exp(-t * 1.5)); return fade(flt(x, None, 3200) * np.exp(-t * 4.2) + flt(noise(d), 2500) * np.exp(-t * 260) * .8, .001, .03)
def rbass(d, f):        # off-beat "reverse" bass
    t = T(d); x = np.tanh((sine(f * np.ones_like(t)) + .5 * saw(f * 2 * np.ones_like(t))) * 2.4); return fade(flt(x, None, 1100) * np.clip(t / (d * .35), 0, 1), .005, .03)
def supersaw(d, f, fc): t = T(d); x = sum(saw(f * c * np.ones_like(t), rng.random()) for c in (.985, .993, 1, 1.007, 1.015)) + .6 * saw(f * 2.004 * np.ones_like(t)); return fade(np.tanh(flt(x, 180, fc) * .6), .006, .05) * np.exp(-t * 2)
def hat(o): d = .16 if o else .05; return flt(noise(d), 6500) * np.exp(-T(d) * (16 if o else 75))
def clap(): t = T(.28); return flt(noise(.28), 900, 7500) * (np.exp(-t * 17) + sum(np.exp(-np.abs(t - c) * 350) for c in (0, .012, .024)))
def pluck(f): t = T(.5); return flt(np.sign(np.sin(2 * np.pi * f * t)) + .5 * saw(f * np.ones_like(t)), None, 1700) * np.exp(-t * 6.5)
def make_bed(beats, sections, dur):
    """-> (drums+bass, melody) so each section can filter them separately."""
    L = np.zeros(int((dur + 1) * SR)); M = np.zeros_like(L); beats = list(beats) + [dur]
    mode = lambda t: next((s["mode"] for s in sections if s["start"] - .02 <= t < s["end"] - .02), sections[-1]["mode"])
    drops = {round(s["start"], 2) for i, s in enumerate(sections) if s["mode"] == "full" and i and sections[i - 1]["mode"] != "full"}
    K = {}
    for i in range(len(beats) - 1):
        t, d = beats[i], beats[i + 1] - beats[i]; m = mode(t); bar, q = divmod(i, 4); r = ROOTS[bar % 4]; lead = LEADS[bar % 4]
        if d < .2: continue
        pre = any(0 < x - t < d * 1.5 for x in drops)                        # the beat right before a drop: fill instead of groove
        if m in ("groove", "full"):
            add(L, t, hkick(d * .98), 1.0); add(L, t + d / 2, rbass(d * .46, NOTE(r)), .62)
            add(L, t + d / 2, hat(True), .3)
            for h in ((.25, .75) if m == "groove" else (.25, .375, .75, .875)): add(L, t + d * h, hat(False), .17)
            if q in (1, 3): add(L, t, clap(), .42)
            if pre:
                for h in range(8): add(L, t + d * h / 8, snare(), .12 + .05 * h)
            elif q == 3 and bar % 2: add(L, t + d * .75, hkick(d * .24), .8)  # extra kick: the "more beats" feel
        else: add(L, t, flt(hkick(d * .8), None, 220), .5 if m == "quiet" else .8)
        if m == "muffled": add(L, t + d / 2, hat(True), .12)
        for j in range(2):
            n = lead[q * 2 + j]
            if n is None: continue
            if m == "full": add(M, t + j * d / 2, supersaw(d * .48, NOTE(n), 6500), .3); add(M, t + j * d / 2, supersaw(d * .48, NOTE(n + 12), 9000), .1)
            else: add(M, t + j * d / 2, pluck(NOTE(n)), .2 if m != "groove" else .16)
        if q == 0:                                                           # one-bar chord pad
            b = (beats[min(i + 4, len(beats) - 1)] - t); tt = T(b); ch = [r + 24, r + 31, r + 36, r + (39 if bar % 4 < 2 else 40)]
            add(M, t, fade(flt(sum(saw(NOTE(n) * c * np.ones_like(tt), rng.random()) for n in ch for c in (.996, 1.004)), None, 1300), .12, .2), .035)
    return L, M
def load_track(p, off, speed, n):
    x, sr = sf.read(p, always_2d=True); x = x[int((off or 0) * sr):]; x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
    up, down = SR, int(round(sr * (speed or 1)))                             # faster = higher, like a sped-up edit
    g = np.gcd(up, down); up, down = up // g, down // g
    if max(up, down) > 2000: down = int(round(down / up * 1000)); up = 1000
    x = resample_poly(x, up, down, axis=0) if up != down else x; out = np.zeros((n, 2)); m = min(n, len(x)); out[:m] = x[:m]; return out

def arrange(plan, n):
    """Own track with a known kick grid: play it at the video's tempo and splice it on beats. musicEdit = [{beat (video), from (track beat)}]."""
    from fractions import Fraction
    g = plan["musicGrid"]; B = plan["beats"]; vp = (B[-1] - B[0]) / (len(B) - 1); tp = 60 / g["bpm"]; speed = tp / vp                 # <1 slower, >1 faster
    x, sr = sf.read(plan["music"], always_2d=True); x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
    fr = Fraction(SR / (sr * speed)).limit_denominator(600); x = resample_poly(x, fr.numerator, fr.denominator, axis=0); real = SR / (sr * float(fr))
    out = np.zeros((n, 2)); ed = sorted(plan.get("musicEdit") or [{"beat": 0, "from": 0}], key=lambda e: e["beat"]); k = int(.008 * SR); lead = int(.012 * SR)
    for i, e in enumerate(ed):
        a = int(B[e["beat"]] * SR) - lead; z = (int(B[ed[i + 1]["beat"]] * SR) - lead + k) if i + 1 < len(ed) else n
        s = int((g["first"] + e["from"] * tp) / real * SR) - lead; cut = max(0, -a, -s); a += cut; s += cut
        seg = x[s:s + z - a].copy(); seg[:k] *= np.linspace(0, 1, k)[:, None]; seg[-k:] *= np.linspace(1, 0, k)[:, None]; seg = seg[:n - a]; out[a:a + len(seg)] += seg
    print(f"  track played at {real:.3f}x speed ({g['bpm']:g} -> {60 / vp:.2f} BPM)")
    return out

OWN = ({"quiet": .85, "muffled": .9, "groove": .95, "full": 1.0}, {"quiet": 9000, "muffled": 9000, "groove": 20000, "full": 20000})   # a real track already has quiet and loud parts
LEVEL = {"quiet": .38, "muffled": .8, "groove": .85, "full": 1.0}; CUT = {"quiet": 2600, "muffled": 1500, "groove": 20000, "full": 20000}
def curve(sections, key, n, ramp=.05):
    g = np.zeros(n); 
    for s in sections: g[int(s["start"] * SR):] = key[s["mode"]]
    k = int(ramp * SR); c = np.cumsum(np.concatenate([np.full(k, g[0]), g])); return (c[k:] - c[:-k])[:n] / k
def mix(plan):
    global BEAT; b_ = plan["beats"]; BEAT = (b_[-1] - b_[0]) / (len(b_) - 1)
    dur = plan["duration"]; n = int(dur * SR); sec = plan["sections"]
    LEVEL, CUT = OWN if plan.get("musicGrid") else (globals()["LEVEL"], globals()["CUT"])
    if plan.get("musicGrid"): music = norm(arrange(plan, n), .9)
    elif plan.get("music"): music = norm(load_track(plan["music"], plan.get("musicOffset"), plan.get("musicSpeed"), n), .9)
    else:
        L, M = make_bed(plan["beats"], sec, dur); L, M = L[:n], M[:n]; pump = np.ones(n)
        for i, b in enumerate(plan["beats"]):
            a = int(b * SR); e = min(n, a + int(.3 * SR)); 
            if a < n: pump[a:e] = np.minimum(pump[a:e], .25 + .75 * np.linspace(0, 1, int(.3 * SR))[:e - a])   # melody breathes around the kick
        M = M * pump; w = int(.011 * SR); side = flt(M, 400); music = norm(np.stack([L + M + .35 * np.roll(side, w), L + M + .35 * np.roll(side, 2 * w)], 1), .9)
        music = np.tanh(music * 1.9) / np.tanh(1.9)
    wet = {m: (music if CUT[m] > 15000 else flt(music, None, CUT[m], 4)) for m in {s["mode"] for s in sec}}        # section filters, cross-faded
    music = sum(wet[m] * curve(sec, {k: float(k == m) for k in LEVEL}, n)[:, None] for m in wet) * curve(sec, LEVEL, n)[:, None]
    gate = np.ones(n)
    for s in sec:
        if s.get("stop") is not None: gate[int(s["stop"] * SR):int(s["end"] * SR)] = 0
    k = int(.006 * SR); gate = np.convolve(gate, np.ones(k) / k, "same")
    hush = .06 + .94 * gate                                                  # a stop silences the world too; only what starts inside it is heard
    dry = np.zeros((n, 2)); send = np.zeros((n, 2)); duck = np.ones(n); global rng
    for c in plan["cues"]:
        rng = np.random.default_rng(c.get("seed", 0)); x = FX[c["type"]](c.get("dur") or 0) if c.get("dur") else FX[c["type"]]()
        lv, rv, dk, dl = MIX[c["type"]]; g = lv * c.get("gain", 1) * (plan.get("voiceGain", .35) if c["type"] in VOICES else 1); far = c.get("far", 0); pan = np.clip(c.get("pan", 0), -1, 1); t0 = c["t"] - (len(x) / SR if c["type"] in LEAD else 0)
        if far: x = flt(x, None, 6000 * (1 - far) + 700); g *= 1 - .55 * far; rv = min(1, rv + .5 * far); dk *= 1 - far
        st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414 * g
        a = max(0, int(round(t0 * SR))); inside = gate[min(n - 1, int(c["t"] * SR) + 900)] < .5
        if not inside: h = hush[a:a + len(st)]; st = st[-len(st):].copy(); o = int(round(t0 * SR)); o = max(0, -o); st[o:o + len(h)] *= h[:len(st) - o, None]
        add(dry, t0, st); add(send, t0, st, rv)
        if dk:
            a = max(0, int(t0 * SR)); m = int((dl or len(x) / SR) * SR); r = int(.18 * SR); e = np.concatenate([np.full(m, 1 - dk), np.linspace(1 - dk, 1, r)])[:max(0, n - a)]; duck[a:a + len(e)] = np.minimum(duck[a:a + len(e)], e)
    k = int(.008 * SR); duck = np.convolve(np.pad(duck, k, "edge"), np.ones(k) / k, "same")[k:-k]
    r0 = np.random.default_rng(5); t = T(1.5); ir = np.stack([flt(r0.normal(size=len(t)), 250, 5500) * np.exp(-t * 4.2) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0))
    rev = np.stack([fftconvolve(send[:, i], ir[:, i])[:n] for i in range(2)], 1) * .8
    fx = dry + rev; out = music * (gate * duck)[:, None] * plan.get("musicGain", .62) + fx * plan.get("sfxGain", .85)
    out = flt(out, 24); out = np.tanh(out * 1.45) * .96                                              # glue + safety limit
    f = int(1.0 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None] ** .7
    return out, music, fx

if __name__ == "__main__":
    if sys.argv[1] == "--demo":
        os.makedirs(sys.argv[2], exist_ok=True)
        for k, f in FX.items(): rng = np.random.default_rng(2); sf.write(os.path.join(sys.argv[2], k + ".wav"), f() * .9, SR)
        print(f"wrote {len(FX)} effects to {sys.argv[2]}"); sys.exit()
    plan = json.load(open(sys.argv[1], encoding="utf8")); out, *_ = mix(plan); sf.write(sys.argv[2], out, SR, subtype="PCM_16")
    print(f"♪ soundtrack: {plan['duration']:.1f}s, {len(plan['cues'])} sound effects, {'own track' if plan.get('music') else 'generated music'}")
