---
name: clay-video
description: Turn a prompt into a ~60 s vertical clay-figure history/story short (no voiceover, white+red captions, beat-synced cuts, music) rendered to MP4. Use when the user asks to make, draft, preview, render, edit or delete a video/short/reel about a historical event, person or story in this repo.
---

# Clay video: prompt → draft → MP4

The engine (`src/engine/`) is fixed. Each video is a **draft**: one folder `drafts/<slug>/` holding
`video.json` (the scene script) and, after rendering, `<slug>.mp4`, `cover.jpg`, `preview/`, `soundtrack.wav`.
Drafts are disposable; deleting one never affects the engine or other drafts.

## Workflow

1. **Understand the prompt.** Topic, tone, length (default 60 s), and any music the user gave.
2. **Get the facts right.** Research if you can (web search). Use only claims you are confident in. Prefer
   "most", "thousands" over shaky exact numbers. No gore: `fallen` figures are as far as it goes.
3. **Write the story as 12-16 beats of two caption lines**: line 1 (white) sets up, line 2 (red) is the punch.
   Scene 1 must hook ("1942. / She was a beauty queen."). The last scene is the payoff or "Follow for more history."
4. **Create the draft**: write `drafts/<slug>/video.json` directly (schema in [reference.md](reference.md)),
   or start from the example: `node scripts/cli.mjs new <slug>` and edit it. Slug: lowercase-dashes.
5. **Validate**: `node scripts/cli.mjs validate <slug>`. Fix every error it prints.
6. **Preview**: `node scripts/cli.mjs preview <slug>` renders one still per scene and
   `drafts/<slug>/preview/sheet.jpg`. **Look at the sheet** if you can view images. Check that characters
   are in frame, faces are not hidden behind captions or other figures, and the shots vary. Fix the cameras
   and re-preview just those scenes with `--scenes=3,7`.
7. **Render**: `node scripts/cli.mjs render <slug>` produces `drafts/<slug>/<slug>.mp4` (1080×1920, 30 fps) + `cover.jpg`.
   Takes about 1-3 min. Report the absolute MP4 path to the user.
8. **Iterate** on feedback by editing `video.json` and re-rendering. Never edit the engine for one video.

Other commands: `node scripts/cli.mjs sound <slug>` (sound only), `node scripts/cli.mjs list`, `node scripts/cli.mjs clean <slug>` (or `clean --all`)
deletes drafts. Only do that when the user asks.

## Sound

Every video gets one mixed soundtrack: music plus **story sounds that match what is on screen**, placed on the beat.
`scripts/sound.mjs` picks the sounds from the scenes, `tools/soundtrack.py` synthesises and mixes them (nothing to license).

**Rule: every sound must match the music's tempo, sync and beat style.** This applies to any sound, whether automatic, added by hand,
newly synthesised or a recording the user supplies:

- **Tempo:** repeating sounds (boots, gunfire, hooves, drums, heartbeat) repeat at a beat, half-beat or quarter-beat of the video's `bpm`, never at a
  speed of their own. Lengths are given in beats (`"beats"`), so they end on a beat too.
- **Sync:** the hit itself, not the start of the file, lands on the beat: main hits on whole beats, the biggest on the first beat of a bar or the drop,
  extra shots on 0.5 or 0.25 steps (`"beat": 1.5`). Trim silence from the start of recordings. Lead-in sounds (whoosh, riser, shell whistle, drumroll)
  *end* on the beat. If a sound belongs to something visible (a blast, a door), move the picture onto the beat as well, so all three meet.
- **Beat style:** it should feel like part of the track: short, punchy and percussive over hype scenes, soft and sparse in quiet ones. Tonal sounds
  (horn, bugle, ringing) should fit the track's key. Loud hits briefly duck the music; nothing masks the kick or runs through a `stop`.
- **Built in:** the planner snaps every cue to the nearest quarter beat and repeating effects take their speed from the beat. Only shot-cut whooshes and a
  `mortar` hit keep their exact picture time; choose the mortar's `delay` so it falls on a beat. New effects must use `BEAT` in `tools/soundtrack.py`.
- **Check it:** after `sound <slug>`, compare the cue times in `soundtrack.json` with its `beats` list. Fix or remove any hit that is off the beat
  without something on screen to explain it.

- **Work on sound alone** with `node scripts/cli.mjs sound <slug>` (about 10 s). It writes `soundtrack.wav`, `soundtrack.json` (every
  cue and its time) and, if the video was rendered before, `<slug>-sound.mp4`: the last render with the new sound.
- **Automatic:** `aim`/`kneel_aim` → gunfire (an `lmg` fires bursts), `burst`/`cannon`/`mortar` → explosions (a mortar gets a falling whistle,
  then ringing ears and a heartbeat), `cheer`/`flag`/cards → crowd, `march`/`run` → boots, `fire`, `salute` in a quiet scene → bugle,
  calm outdoor scenes → birds or crickets, cuts → whooshes, a jump to `energy: 2` → riser and impact, the red line → a hit.
- **Add by hand** (`"sfx"` on a scene) what the engine cannot know: `cell_door` for a prison, `door`, `bolt` when a gun is picked up, `shout` for
  an order, `battle_cry` for a charge, `horse`/`hooves`, `horn` for an arriving army, `camera` for fame, `drumroll`, `shing` for a blade or a prop reveal.
  One or two per scene is enough: each sound should answer something visible.
- **Keep people and animals low:** crowds, cries and shouts sit under the music (`voiceGain`, default 0.35). Guns, explosions and metal lead.
- **Use silence once or twice:** `"stop": true` on the scene *before* the biggest turn (ambush, death, betrayal).
- Shape: quiet intro → muffled build → drop on the turn → stop before the climax → quiet for the loss → crowd on the last card.
- Sound follows the picture, so time the picture to the words: a `mortar` `delay` is divided by the scene's `speed`; land the blast before the
  caption that describes its result (the red line appears 42 % into the scene).
- Hear every effect: `uv run tools/soundtrack.py --demo <folder>`. An agent cannot hear: check levels and timing, and ask the user to judge the sound.

### Music

- **Library track (first choice when its file is there):** `"track": "versatile-hardstyle"`. That one line sets tempo and beat grid, lands the drop on the
  first `energy: 2` scene and the quiet part on the first `energy: 0` scene after it. So plan the story's turn as the first `energy: 2` scene.
  Tracks are listed in `music/tracks.json`; how to add one is in `music/README.md`. Audio files are git-ignored: never commit them.
  If the file is missing, tell the user which file to add, or drop the field to use generated music.
- No `music` or `track` field → an original slow-hardstyle track is generated on the beat grid, following the scene energies.
- User track: copy it into `drafts/<slug>/` and run
  `uv run tools/analyze_beats.py drafts/<slug>/<track> --json drafts/<slug>/music_analysis.json`.
  It prints the tempo, a **bar-by-bar energy map** (quiet intro / groove / peak / outro) and the **biggest hits**.
  Set `"music": "<track>"` and `"beatsFile": "music_analysis.json"`; cuts then follow the track's real beat times.
  Plan scenes against the map: put `energy: 2` scenes (and the story's turn) on the big hits and peak bars,
  `energy: 0` where the music goes quiet, and keep the total beats within the track length (the validator checks).
- **Preferred for a track with a steady beat:** use the `musicGrid` line the analyser prints instead of `beatsFile` (the beat tracker can lock onto
  off-beat hats), set `"bpm"` to the tempo you want, and arrange with `musicEdit`: make the track's real drop (a jump in "energy per 4 grid
  beats") land on the scene where the story turns, and its quiet intro on the loss. Splice at multiples of 4 track beats, ideally right after a `stop`.
- To use a video's soundtrack, extract it with Remotion's bundled ffmpeg:
  `node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe -i <video> -vn -ac 2 -ar 44100 drafts/<slug>/audio.wav`.
- Do not use a soundtrack taken from another video as the music: its effects are baked in and will not match the new pictures. Use a clean track
  (set `"musicSpeed"` to speed it up) or the generated one.
- A Reel's video and music cannot be changed after publishing: get the user's OK on the sound first (send them a small preview).
- Only use music the user has the rights to; the generated track is always safe.

## Directing rules of thumb

- The edit is automatic: cuts rotate between zoom-slams, whip-pans and tilt-kicks; hype scenes get bigger beat punches,
  a slight tilt kick and fast-then-settling camera moves; a jump from hype to an `energy: 0` scene dips to black and adds
  letterbox bars. So **energy is your main editing control**.
- Figures animate smoothly. `"stopMotion": true` brings back stepped, stop-motion animation with a slight wobble.
- Mystery structure works well for unknown heroes: keep the hero unnamed ("a soldier", "he"), reveal the name after the
  climax in a quiet scene, and end with a `card` saying what he means to his country.

- 8 beats per scene (4 s at 120 BPM); 15 scenes ≈ 60 s. Use 6 beats for quick hits and 12 for slow endings.
- Alternate **wide** (establishing, armies) and **close-up** (faces reacting) shots. Close-ups carry emotion:
  `shocked`, `smug`, `sad`, `angry` faces.
- `energy`: 0 = calm intro (no beat punches), 1 = normal, 2 = hype/drop scenes (punch + shake + impact SFX).
  Put 2 on the scene where the story turns (invasion, betrayal, battle).
- Enemies/ominous groups can be `"silhouette": true` (black with glowing red eyes) at `sunset`/`fire`/`night`.
- Pick presets first, then make custom `characters` for named people (colors, hat, hair, beard, weapon, dress, cape).
- Keep the action in the centre corridor (|x| < 8, z between −20 and 5); sets put scenery outside it.
- Captions: ≤ 30 characters per line, no emoji (the font lacks them). Latin text is upper-cased automatically; Bengali text switches to a Bengali font automatically.
- A detailed storyboard from the user maps onto scenes: convert its times to beats (2 beats = 1 s at 120 BPM), use its character descriptions for `characters`, its shot list for `cameras`, and its emotional arc for `energy` (0 for quiet moments, which also quiet the generated music). Ignore its audio notes: music always comes from this skill.
- End with a `card` scene for a name/date title when the story calls for one.

## Changing models, props or the engine: generate → screenshot → verify → then move on

Never trust model code by reading it. Every change to a figure, weapon, hat, prop, set or edit effect is checked visually
before anything else builds on it:

1. **Generate**: make the change in `src/engine/`.
2. **Screenshot**: render stills of just that thing with a throwaway test draft (e.g. `drafts/_modeltest/video.json`:
   one scene per item, `cameras` giving a **front close-up, a side view and a full-body** shot; weapons from the side in
   `aim`, `kneel_aim` and carry poses), then `node scripts/cli.mjs preview _modeltest`.
3. **Verify**: open `drafts/_modeltest/preview/sheet.jpg` and check it like a viewer would: gaps between parts, parts
   floating or poking through (hair through hats), wrong direction (guns must point at the target), odd proportions,
   blobby or "makeup" faces, colours merging (a black hat on black hair reads as hair). Compare with any reference image.
4. **Fix and repeat** steps 1–3 until it looks right. Only then re-render real videos.
5. Also preview every scene of a video before the final render; check that the subject of each shot is actually
   visible (no smoke, burst or figure blocking the lens, no empty frames) and the contact sheet after it.

Delete the test draft when done (`node scripts/cli.mjs clean _modeltest`).

## Publishing to Facebook

- Credentials live in the git-ignored `.env`: `FB_PAGE_ID`, `FB_PAGE_TOKEN` (a **Page** token from `me/accounts`, with
  `pages_manage_posts`, `publish_video`, `pages_read_engagement`, `pages_show_list`) and `FB_USER_TOKEN` (used to re-derive it).
  Never print or commit tokens.
- Put the Reel caption in the draft: `"post": {"caption": "hook line...\n\n#hashtags"}`. Don't give away a twist (e.g. a
  hidden name) in the caption.
- `node scripts/cli.mjs publish <slug> --dry-run`: checks the token, page and MP4 without uploading.
- `node scripts/cli.mjs publish <slug>`: uploads as a private **draft** (the default) to review in Meta Business Suite → Content.
  `--schedule=2027-01-05T18:00+06:00` schedules it; `--now` publishes immediately. **Only publish or schedule when the user
  asks for it.** The result is recorded in `drafts/<slug>/published.json`, which blocks duplicate uploads unless `--force` is given.
- If Facebook says the token expired (error 190, or about every 90 days for data access), renew: new user token in the
  Graph API Explorer, then `GET me/accounts`, then the Page's `access_token` goes into `FB_PAGE_TOKEN`.

## Python

Always run Python helpers with **uv** (`uv run tools/<script>.py`). They declare their own dependencies. Never use bare `python`/`pip`.
