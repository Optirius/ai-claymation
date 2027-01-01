# Clay Video: prompt → 60 s history short

Code-made vertical videos: clay figures (three.js in Remotion), white/red two-line captions, beat-synced cuts,
music and story sounds (gunfire, crowds, explosions...) placed on the beat. An AI agent turns a prompt into a draft script and renders it.

## Use it with an agent
Ask: *"Make a video about the fall of Constantinople."* The agent follows `.claude/skills/clay-video/SKILL.md`
(Claude Code picks it up as the `clay-video` skill; other agents read `AGENTS.md`).

## Use it by hand
```
npm install                                  # once
node scripts/cli.mjs new my-video            # drafts/my-video/video.json from the example
node scripts/cli.mjs validate my-video
node scripts/cli.mjs preview my-video        # drafts/my-video/preview/sheet.jpg
node scripts/cli.mjs sound my-video          # soundtrack only, in seconds (also laid over the last render)
node scripts/cli.mjs render my-video         # drafts/my-video/my-video.mp4 + cover.jpg
node scripts/cli.mjs clean my-video          # delete the draft
npm run studio                               # live editor (shows the example)
```
Requires Node 20+ and [uv](https://docs.astral.sh/uv/) (Python helpers: soundtrack synthesis and mixing, tempo detection, contact sheets).

## Layout
- `src/engine/` is the renderer (figures, sets, captions, edit effects). `catalog.json` lists every option and preset.
- `examples/` holds reference scripts. `drafts/` holds your videos (git-ignored, disposable).
- `music/` is the track library: `tracks.json` and how-to are shared, audio files are not (git-ignored).
- `scripts/cli.mjs` has the commands; `scripts/sound.mjs` decides which sound lands on which beat. `tools/*.py` are the uv-run Python helpers.

## Sound and music

Sounds are picked from what each scene shows and synthesised, so there is nothing to license. For music, either leave it out (an original track is
generated), or save a track's file in `music/` and name it in `video.json`:

```json
"track": "versatile-hardstyle"
```

Its tempo is matched, and its drop lands on the first `energy: 2` scene. See [music/README.md](music/README.md) to use or add tracks.

## Publishing

Create a git-ignored `.env` with `FB_PAGE_ID` and `FB_PAGE_TOKEN` (a Facebook Page access token with `pages_manage_posts` and `publish_video`), then:

```
node scripts/cli.mjs publish <slug> --dry-run     # check token and files
node scripts/cli.mjs publish <slug>               # upload as a private draft Reel to review
node scripts/cli.mjs publish <slug> --schedule=2027-01-05T18:00+06:00
node scripts/cli.mjs publish <slug> --now
```
