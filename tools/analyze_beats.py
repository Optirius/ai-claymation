# /// script
# requires-python = ">=3.11"
# dependencies = ["librosa", "soundfile"]
# ///
"""Find the tempo + first downbeat of a music track so scene cuts land on the beat.
Usage: uv run tools/analyze_beats.py public/music/track.mp3
Put the printed bpm into your video script; trim the track so it starts on the first beat (offset)."""
import sys, librosa
y, sr = librosa.load(sys.argv[1], sr=None, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr)
times = librosa.frames_to_time(beats, sr=sr)
bpm = float(tempo[0] if hasattr(tempo, "__len__") else tempo)
print(f"bpm={bpm:.1f}  first_beat={times[0]:.3f}s  duration={len(y)/sr:.1f}s  beats={len(times)}")
