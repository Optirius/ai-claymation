# Music library

`tracks.json` describes the tracks this generator knows how to edit to. **The audio files are not in the repo** (they are
git-ignored): they belong to their owners, and this repo is public. Get the file yourself, check that you may use it where you
publish, and save it here under the name in `"file"`.

## Use a track

One line in `video.json`:

```json
"track": "versatile-hardstyle"
```

The generator then plays it at the track's own tempo (or at `"bpm"` if you set one), puts every kick on a beat of the video, lands the **drop** on
the first `energy: 2` scene, and moves to the **quiet** part at the first `energy: 0` scene after that. To arrange it yourself, add
`"musicEdit": [{"beat": 0, "from": 50}]` (from video beat 0, play the track from its beat 50). `cli.mjs sound <slug>` mixes it in seconds.

## Add a track

1. Save the file here and run `uv run tools/analyze_beats.py music/<file>`.
2. Copy the printed `musicGrid` into `"grid"`.
3. Read "energy per 4 grid beats": `"drop"` is the beat where it jumps up, `"quiet"` a beat where a calm part starts (both counted in track beats).
   The line is coarse; the exact drop can be a beat or so either side, so listen once and adjust.
