# video.json reference

All option lists live in `src/engine/catalog.json` (the validator uses the same file).

```jsonc
{
  "title": "Caesar's Last Day",
  "bpm": 120,                       // optional (default 120); required with your own music
  "music": "track.mp3",             // optional, file inside the draft folder
  "musicOffset": 0.0,               // optional, seconds skipped at the start of the track
  "sfx": true,                      // optional whoosh/impact on cuts
  "flagColors": ["#b3252a", "#d4a62a", "#b3252a"],  // palace banners + flag props
  "characters": {                   // optional custom looks, referenced by key in groups[].kind
    "caesar": {"preset": "king", "coat": "#f4efe0", "front": "#6a1f7a", "dress": true, "hat": "crown", "hatColor": "#3f7a3a", "beard": false}
  },
  "scenes": [ /* see below */ ]
}
```

## Scene

| field | type | notes |
|---|---|---|
| `beats` | number | length in beats (8 = 4 s at 120 BPM) |
| `captions` | `[white, red?]` | red line pops in ~45 % through the scene |
| `set` | `palace` `field` `snow` `city` `desert` `village` `jungle` `room` | backdrop |
| `mood` | `interior` `day` `warm` `smoky` `sunset` `fire` `cold` `night` | lighting/sky; default depends on set |
| `camera` | `{from, to, look, lookTo?, fov?}` | eased move from → to while looking at look → lookTo; fov default 38 |
| `groups` | Group[] | figures |
| `props` | `{type, at:[x,z], s?, facing?}[]` | `fire smoke hut tent cannon pedestal flag tree palm rock table pyramid cathedral` |
| `particles` | `confetti` `embers` `snow` `rain` | |
| `energy` | 0 / 1 / 2 | beat punch strength (see SKILL.md) |
| `shake` | number | camera shake, 0.3 subtle … 1 heavy |

## Group

| field | notes |
|---|---|
| `kind` | preset or key of `characters` |
| `action` | `idle march run fight shiver trudge cheer wave point napoleon smug angry sad shocked fallen` |
| `at: [x, z]` | position; `y` to stand on something (pedestal top = 1.32) |
| `facing` | degrees: 0 faces the camera (+z), 90 faces right (+x), −90 left, 180 away |
| `count`, `formation` | `single` (default for 1), `block` (grid, `cols`, `spacing` 1.4), `line`, `scatter` (`spread`) |
| `move: [dx, dz]` | walks this far during the scene (or until `then.at`) |
| `then: {at, action}` | switch action at a fraction of the scene, e.g. march then `shocked` at 0.5 |
| `fallen` | fraction of members lying down (aftermath) |
| `silhouette` | black figures, glowing red eyes |

Presets: napoleon, french, russian, redcoat, officer, king, queen, knight, legionary, samurai, viking, pirate,
gentleman, peasant, woman, ww2_soldier, guerrilla, pharaoh, monk.

Character fields (all optional, override the preset): `coat front pants boots skin hair hatColor` (#rrggbb),
`plume cape` (#rrggbb or null), `hairStyle` (short long bun bald), `hat` (none bicorne tricorne shako crown
helmet roman_helmet knight_helmet viking_helmet kabuto cap tophat straw turban nemes flower), `weapon` (none
musket spear sword axe pistol torch staff), `belts buttons mustache beard dress` (bool), `scale` (1 = normal, 0.8 child).

## Coordinates and camera cookbook

x = right, y = up, z = toward the camera. A figure is ~2.7 units tall; its **face is at y ≈ 2.05** (+1.32 on a pedestal).

| shot | from | to | look |
|---|---|---|---|
| face close-up (subject at 0,0) | `[0.8, 2.2, 3.6]` | `[0.3, 2.15, 2.6]` | `[0, 1.78, 0]` (aim below the face so it sits above the captions) |
| medium, 2-3 people | `[0, 2.2, 7]` | `[0, 2.2, 5.5]` | `[0, 1.9, 0]` |
| wide group push-in | `[0, 3.2, 15]` | `[0, 2.2, 9.5]` | `[0, 1.5, 0]` |
| crane-up army reveal | `[1.5, 1.4, 8]` | `[0, 15, 20]` | `[0, 2, 0]` → lookTo `[0, 0, -8]` |
| side tracking (figures facing 90, move [14,0]) | `[-5, 2.3, 11]` | `[6, 2.6, 11]` | `[-4, 1.6, 0]` → `[6, 1.6, -1]` |
| orbit around subject | `[3.5, 1.7, 6.5]` | `[-3.5, 2, 6]` | `[0, 2, 0]` |
| high aftermath | `[5, 7, 13]` | `[2.5, 4, 9]` | `[0, 0.5, -3]` |
| pull-back ending | `[0, 2.2, 4.5]` | `[0, 4.5, 16]` | `[0, 2, 0]` |

Two armies clashing: two `line` groups at `[-2.2, 0]` facing 90 and `[2.2, 0]` facing −90, action `fight`,
cannons at `[±8, -2]`, smoke behind, camera `[0,3.5,14]→[0,2.2,8.5]`, `shake: 1`.

Full worked example: `examples/napoleon-1812/video.json`.
