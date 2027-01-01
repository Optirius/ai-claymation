# video.json reference

All option lists live in `src/engine/catalog.json` (the validator uses the same file).

```jsonc
{
  "title": "Caesar's Last Day",
  "bpm": 120,                       // optional (default 120); required with your own music
  "track": "versatile-hardstyle",   // optional: a track from music/tracks.json; sets music, musicGrid, bpm and musicEdit for you
  "music": "track.mp3",             // optional, file inside the draft folder
  "musicOffset": 0.0,               // optional, seconds skipped at the start of the track
  "beatsFile": "music_analysis.json", // optional, from analyze_beats.py --json: cuts follow the real beat grid
  "stopMotion": false,              // optional: stepped animation + wobble
  "musicSpeed": 1.15,               // optional with your own music: 15 % faster and higher (a "sped up" edit); beatsFile stays as analysed
  "musicGrid": {"bpm": 104.806, "first": 0.056}, // better with your own music: its exact kick grid (printed by analyze_beats.py). The track is
                                    // then played at the speed that fits "bpm", kicks exactly on the video's beats (no beatsFile/musicSpeed)
  "musicEdit": [{"beat": 0, "from": 80}, {"beat": 16, "from": 96}], // with musicGrid: from video beat N play the track from its beat M
  "musicGain": 0.62, "sfxGain": 0.85, // optional balance between music and story sounds
  "voiceGain": 0.35,                // optional level of people and animal sounds (crowd, shouts, cries, horse, birds); 0 = none
  "sfx": true,                      // false = music only, no story sounds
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
| `set` | `palace` `field` `snow` `city` `desert` `village` `jungle` `room` `paddy` `lake` `tea` `river` `engine` `mountain` `airbase` `sky` `badlands` `delta` `ops` | backdrop (`airbase`/`sky`/`badlands`/`delta`/`ops`: see Flying below; `mountain`: high bare valley with a dirt road along z (|x| < 2) and snow peaks; `river`: wide delta river, muddy near bank for z > 7, open water beyond, shipyard and palms on the far side; `crawl` in the water = swimming, `y` 0.05; `engine`: ship engine room, walkway |x| < 1.2 between two diesels, ladder at the back, emergency light in mood `fire`; `tea`: hill tea garden, bushes in rows with a flowing stream down the middle (|x| < 0.8): single figures placed in it get ripples, and splashes when they move; `lake`: hill-country lake, grassy bank for z > −4, open water beyond, so figures on the bank face 180; `paddy`: rural South-Asian fields, muddy path, palms, huts) |
| `mood` | `interior` `day` `warm` `smoky` `sunset` `fire` `cold` `night` `mist` `dawn` `memorial` | lighting/sky; `dawn` = golden backlight, `predawn` = readable blue night, `storm` = grey rain light (pair with `particles: rain`), `memorial` = dark with golden rim light |
| `camera` | `{from, to, look, lookTo?, fov?}` | eased move from → to while looking at look → lookTo; fov default 38 |
| `cameras` | camera[] | instead of `camera`: several shots cut evenly across the scene (quick cuts) |
| `speed` | number | animation speed, e.g. 0.4 = slow motion for an impact |
| `card` | `{title, subtitle?, color?}` | 2D title card instead of a 3D shot (no set/camera/captions needed); `\n` splits the title |
| `groups` | Group[] | figures |
| `props` | `{type, at:[x,z], s?, facing?}[]` | `fire smoke hut tent cannon pedestal flag tree palm rock table pyramid cathedral bush log sandbags rifle burst mortar splash speedboat launch grave mine grenade bunker coffin gunboat jet bomb trench ring rails pot rowboat checkpoint searchlight house mosque t33 sabre car tower radar`: the last five are described under Flying below; `rowboat` = wooden country boat (`facing`, `move`), passengers on it with `y: 0.42` and the same `move`; `checkpoint` = border post with barrier and wire; `searchlight` = tower with a sweeping beam (`facing` = middle of the sweep; use mood `predawn`, `night` hides faces); `house` = two-storey town house, figures on its roof with `y: 4.6` × `s`; `mosque` = old stone mosque with rows of domes; `trench` = dug-in pit, put a figure in it with `y: -0.72` and action `aim`/`cover`; `ring` = boxing ring, boxers on it with `y: 0.5` and action `box`, about 1.5 apart; `rails` = railway embankment along x (stand on it with `y: 0.95`); `pot` = pot of rice; every prop takes `y` to lift it; `gunboat` = armed tug (`facing`, `move`, `sink`), figures stand on it with `y: 1.55`, the open aft deck is 2.6-5.6 behind its centre; `jet` = fighter flying `at` → `move` at height `y` (default 9); `bomb` = falls and explodes at second `delay`; `burst` = repeating dirt hits from gunfire, `mortar` = one big blast (`delay` seconds), `mine` = ground blast at `delay`, `grenade` = flies from `at` to `to: [x, z]` and explodes at second `delay`, `bunker` = machine-gun post firing from its slit (`off` = second it falls silent), `coffin` = draped in `flagColors`, `splash` = shell hits on water, `speedboat`/`launch` = enemy boats with crew (`facing` 0 = bow to camera, `move: [dx, dz]`, `sink` = second it is hit and goes down; divide by nothing but the scene `speed`, and put it on a beat), `flag` waves in `flagColors` |
| `particles` | `confetti` `embers` `snow` `rain` | |
| `energy` | 0 / 1 / 2 | beat punch strength (see SKILL.md); also picks the music mode |
| `music` | `quiet` `muffled` `groove` `full` | override the music mode (default: 0 → quiet, 1 → muffled before the first drop, then groove, 2 → full) |
| `stop` | true or number | cut all sound for the last beat(s) of the scene, leaving one ringing clang: use right before a turn |
| `sfx` | (name or `{type, beat, beats?, gain?, pan?, far?}`)[] | extra story sounds; `beat` counts from the scene start (0.5 = half a beat), `beats` = length, `far` 0-1 = distance, `pan` -1…1 |
| `autoSfx` | false | turn off the automatic sounds for this scene |
| `shake` | number | camera shake, 0.3 subtle … 1 heavy |

## Group

| field | notes |
|---|---|
| `kind` | preset or key of `characters` |
| `action` | `idle march run fight shiver trudge cheer wave point napoleon smug angry sad shocked fallen aim kneel_aim kneel crouch halt salute determined crawl throw box cover pilot struggle climb` (`pilot`/`struggle`: seated at the controls, used by aircraft `crew`; `climb`: combine with the group field `lift` = metres risen over the scene; `box`: one punch a beat, give the character `gloves`; `cover`: gun levelled but not firing, for guarding prisoners or an empty gun; `crawl`: on the belly, combine with `move`; `throw`: a grenade every 3 beats, released 0.75 beat in, so let `grenade` props land on beats 2 and 5; `aim`/`kneel_aim` fire with muzzle flashes) |
| `at: [x, z]` | position; `y` to stand on something (pedestal top = 1.32) |
| `facing` | degrees: 0 faces the camera (+z), 90 faces right (+x), −90 left, 180 away |
| `count`, `formation` | `single` (default for 1), `block` (grid, `cols`, `spacing` 1.4), `line`, `scatter` (`spread`) |
| `move: [dx, dz]` | walks this far during the scene (or until `then.at`) |
| `then: {at, action}` | switch action at a fraction of the scene, e.g. march then `shocked` at 0.5 |
| `fallen` | fraction of members lying down (aftermath) |
| `silhouette` | black figures, glowing red eyes (for enemies) |
| `weapon` | override the character's weapon for this group (e.g. `lmg`) |

Presets: napoleon, french, russian, redcoat, officer, king, queen, knight, legionary, samurai, viking, pirate,
gentleman, peasant, woman, ww2_soldier, guerrilla, pharaoh, monk.

Character fields (all optional, override the preset): `coat front pants boots skin hair hatColor` (#rrggbb),
`plume cape gloves lungi` (#rrggbb or null; `lungi` = wrapped cotton skirt, mid-calf long in every pose, the cloth follows both legs, pair it with skin-coloured `pants`; `vest: true` = sleeveless vest; `gloves` = boxing gloves and a sleeveless vest), `hairStyle` (short long bun bald), `hat` (none bicorne tricorne shako crown
helmet roman_helmet knight_helmet viking_helmet kabuto cap tophat straw turban nemes beret flower sailor headcloth peaked flight_helmet), `weapon` (none
musket spear sword axe pistol torch staff rifle lmg smg), `belts buttons mustache beard dress` (bool; `dress: "frock"` = knee-length with short sleeves, for children), `scale` (1 = normal, 0.8 child),
`girth` (1 = normal, 1.15 stocky), `build` (`human` default, `chibi`). Give recurring people distinct skin/hair/moustache/hat so they stay recognisable.

## Coordinates and camera cookbook

x = right, y = up, z = toward the camera. Standing figures' **face is at y ≈ 2.08** (+1.32 on a pedestal; ≈ 1.55 when kneeling or crouching).

Figures default to the **human** build (realistic proportions, smaller head). Set `"build": "chibi"` on a character for the big-head cartoon look.
Human heads are small: keep close-ups **2.2-3 units** from the face (fov 32-38). Closer than ~1.6 shows only a nose.

| shot | from | to | look |
|---|---|---|---|
| face close-up (subject at 0,0, facing camera) | `[0.6, 2.2, 3.0]` | `[0.35, 2.15, 2.4]` | `[0, 1.85, 0]` (aim below the face so it sits above the captions) |
| close-up of someone facing 180 (kneeling/crouching) | `[0.8, 1.55, -2.5]` | `[0.65, 1.55, -2.1]` | `[0, 1.4, 0]`: camera on the −z side, at or below head height |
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

## Flying (aircraft, chases, cockpit shots)

Built in `src/engine/Flight.tsx`; worked example: a T-33 chase with a drop on the take-off.

- **Aircraft are props with a `path`**: `{"type":"t33","at":[0,0],"path":[[u,x,y,z,pitch,yaw,roll], ...]}`, `u` 0-1 through the scene, smoothly curved between keys,
  angles in degrees (pitch + = nose up, yaw 0 = towards +z, yaw 180 = away). Roll may pass 360 for a barrel roll. `t33` = two-seat trainer, `sabre` = F-86 fighter, `car` = small saloon.
  Options: `crew: [front, rear]` (characters, null = empty seat), `gear: true` (wheels down; on the ground y = 1.77), `canopy: "open" | "gone"`, `canopyOff` (second it tears away),
  `rock` (0-3, buffeting; above 1.5 the crew struggle), `hot` (exhaust), `trail` (#colour smoke), `silhouette`, `off` (second it disappears, e.g. at a `mortar` blast).
- **Sets**: `sky` (clouds, fly at y 30-42), `badlands` (dry scrub) and `delta` (river mouth) rush by under a plane that stays near z 0 and flies towards +z, at y 3-15.
  `"scroll": 0` stops the ground (crash site, a grave). `airbase`: runway |x| < 7 along z, taxiway x = -18, apron x = -33. `ops`: dark room for the `radar` prop. Moods `glare` (hard daylight) and `ops`.
- **Cameras**: `attach: n` rides along with prop n (from/to/look are offsets from it), `rigid: true` also tilts with it (cockpit shots), `track: n` stands still and follows prop n.
  `roll`/`rollTo` tilt the horizon, `fovTo` zooms. Close-ups that work in a `t33`: rear seat `from [0.34,1.6,1.96] look [0,1.16,0.95] fov 70`, front seat `from [-0.36,1.62,3.68] look [0,1.14,2.75] fov 80` (both sit inside the canopy frames, which otherwise block the face).
  Fast planes leave a static frame within a beat: use `track`, and check the still.
- `particles: "speed"` = air streaks. Characters: `glasses: true` (aviators), `tie` (#colour), hats `peaked` and `flight_helmet`.
- **Transitions** (scene field `transition`, plays on both sides of the cut into that scene): `flyby` (a jet wipes the screen) `clouds` `glitch` `spin` `zoom` `shutter`, or force a small one: `slam` `whip` `tilt` `black`.
  Save `flyby` for drops; do not use the same one twice in a row.
- **Sound** is automatic for aircraft, cockpit air, alarms, radar and transitions. Extra effects for `sfx`: `turbine roar rush radio siren ping alarm braam subdrop canopy glitch`; `braam` belongs on a drop.
- **Page sign-off**: a last scene `{"beats":4,"energy":1,"music":"full","card":{"logo":true,"title":"Revisiting Resources"}}` shows the RR logo and the page name, then cuts quickly to black.
- **Longer videos**: the publishing route takes 3-90 s. Above 62 s use `musicEdit` to reach the track's second drop (track beats: 63 drop, 127 quiet, 159 second drop).
