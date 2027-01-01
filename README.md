# Clay Video: prompt → 60 s history short

Code-made vertical videos: clay figures (three.js in Remotion), white/red two-line captions, beat-synced cuts,
music + SFX. An AI agent turns a prompt into a draft script and renders it.

## Use it with an agent
Ask: *"Make a video about the fall of Constantinople."* The agent follows `.claude/skills/clay-video/SKILL.md`
(Claude Code picks it up as the `clay-video` skill; other agents read `AGENTS.md`).

## Use it by hand
```
npm install                                  # once
node scripts/cli.mjs new my-video            # drafts/my-video/video.json from the example
node scripts/cli.mjs validate my-video
node scripts/cli.mjs preview my-video        # drafts/my-video/preview/sheet.jpg
node scripts/cli.mjs render my-video         # drafts/my-video/my-video.mp4 + cover.jpg
node scripts/cli.mjs clean my-video          # delete the draft
npm run studio                               # live editor (shows the example)
```
Requires Node 20+ and [uv](https://docs.astral.sh/uv/) (Python helpers: beat/SFX synthesis, tempo detection, contact sheets).

## Layout
- `src/engine/` is the renderer (figures, sets, captions, edit effects). `catalog.json` lists every option and preset.
- `examples/` holds reference scripts. `drafts/` holds your videos (git-ignored, disposable).
- `scripts/cli.mjs` has the commands. `tools/*.py` are the uv-run Python helpers.

## Publishing

Create a git-ignored `.env` with `FB_PAGE_ID` and `FB_PAGE_TOKEN` (a Facebook Page access token with `pages_manage_posts` and `publish_video`), then:

```
node scripts/cli.mjs publish <slug> --dry-run     # check token and files
node scripts/cli.mjs publish <slug>               # upload as a private draft Reel to review
node scripts/cli.mjs publish <slug> --schedule=2027-01-05T18:00+06:00
node scripts/cli.mjs publish <slug> --now
```
