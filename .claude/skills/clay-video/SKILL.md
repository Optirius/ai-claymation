---
name: clay-video
description: Turn a prompt into a ~60 s vertical clay-figure history/story short (no voiceover, white+red captions, beat-synced cuts, music) rendered to MP4. Use when the user asks to make, draft, preview, render, edit or delete a video/short/reel about a historical event, person or story in this repo.
---

# Clay video: prompt → draft → MP4

The engine (`src/engine/`) is fixed. Each video is a **draft**: one folder `drafts/<slug>/` holding
`video.json` (the scene script) and, after rendering, `<slug>.mp4`, `cover.jpg`, `preview/`, `beat.wav`.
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

Other commands: `node scripts/cli.mjs list`, `node scripts/cli.mjs clean <slug>` (or `clean --all`)
deletes drafts. Only do that when the user asks.

## Music

- No `music` field → the CLI generates a placeholder trap beat that **drops where scenes have `energy: 2`**.
- User track: copy it into `drafts/<slug>/` and run
  `uv run tools/analyze_beats.py drafts/<slug>/<track> --json drafts/<slug>/music_analysis.json`.
  It prints the tempo, a **bar-by-bar energy map** (quiet intro / groove / peak / outro) and the **biggest hits**.
  Set `"music": "<track>"` and `"beatsFile": "music_analysis.json"`; cuts then follow the track's real beat times.
  Plan scenes against the map: put `energy: 2` scenes (and the story's turn) on the big hits and peak bars,
  `energy: 0` where the music goes quiet, and keep the total beats within the track length (the validator checks).
- To use a video's soundtrack, extract it with Remotion's bundled ffmpeg:
  `node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe -i <video> -vn -ac 2 -ar 44100 drafts/<slug>/audio.wav`.
- Only use music the user has the rights to; the placeholder is always safe.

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
