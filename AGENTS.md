# Agent instructions

This repo makes clay-figure history shorts from prompts. **Read `.claude/skills/clay-video/SKILL.md` and follow it**
for any request to make, preview, render, change or delete a video. Schema and camera cookbook: `.claude/skills/clay-video/reference.md`.

- Videos live in `drafts/<slug>/` (disposable). The engine in `src/engine/` and `examples/` are not edited for a single video.
- CLI: `node scripts/cli.mjs <new|validate|preview|render|list|clean> <slug>`.
- Python: always `uv run tools/<script>.py` (never bare python/pip).
