#!/usr/bin/env node
// Clay video CLI: node scripts/cli.mjs <new|validate|sound|preview|render|publish|list|clean> [slug] [options]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {soundPlan, SFX, MUSIC_MODES} from './sound.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS = path.join(ROOT, 'drafts');
const EXAMPLES = path.join(ROOT, 'examples');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/engine/catalog.json'), 'utf8'));
const FPS = 30;

const [cmd, slug, ...rest] = process.argv.slice(2);
const flags = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => {const [k, v] = a.slice(2).split('='); return [k, v ?? true];}));
const die = (msg) => {console.error(`\n✖ ${msg}\n`); process.exit(1);};

// ---------- Facebook publishing (Graph API, Reels) ----------
function readEnv() {
  const p = path.join(ROOT, '.env');
  if (!fs.existsSync(p)) die('No .env file. Add FB_PAGE_ID and FB_PAGE_TOKEN (see README: Publishing).');
  return Object.fromEntries(fs.readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => /^\s*[A-Z_]+\s*=/.test(l))
    .map((l) => {const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];}));
}
const GRAPH = 'https://graph.facebook.com';
async function graph(method, p, params, token) {
  const body = new URLSearchParams({...params, access_token: token});
  const r = method === 'GET' ? await fetch(`${GRAPH}/${p}?${body}`) : await fetch(`${GRAPH}/${p}`, {method, body});
  const j = await r.json();
  if (j.error) {
    const hint = j.error.code === 190 ? ' (token expired or revoked: renew the Page token; see README: Publishing)'
      : j.error.code === 200 || j.error.code === 10 || j.error.code === 283 ? ' (missing permission on the token)' : '';
    throw new Error(`Facebook: ${j.error.message}${hint}`);
  }
  return j;
}
async function publish(loc, v) {
  const env = readEnv(), page = env.FB_PAGE_ID, token = env.FB_PAGE_TOKEN;
  if (!page || !token) die('.env needs FB_PAGE_ID and FB_PAGE_TOKEN.');
  const mp4 = path.join(loc.out, `${path.basename(loc.dir)}.mp4`);
  if (!fs.existsSync(mp4)) die(`No video yet: render it first (node scripts/cli.mjs render ${path.basename(loc.dir)}).`);
  const record = path.join(loc.out, 'published.json');
  if (fs.existsSync(record) && !flags.force) {
    const r = JSON.parse(fs.readFileSync(record, 'utf8'));
    die(`Already uploaded on ${r.at} as ${r.state} (video ${r.video_id}). Use --force to upload again.`);
  }
  const caption = v.post?.caption ?? v.title;
  let state = 'DRAFT', extra = {};
  if (flags.now) state = 'PUBLISHED';
  if (flags.schedule) {
    const t = Math.floor(new Date(flags.schedule).getTime() / 1000);
    if (!t || t < Date.now() / 1000 + 600) die('--schedule needs a future date/time at least 10 minutes ahead, e.g. --schedule=2027-01-05T18:00+06:00');
    state = 'SCHEDULED'; extra = {scheduled_publish_time: String(t)};
  }
  const me = await graph('GET', 'me', {fields: 'id,name'}, token);
  if (me.id !== page) die(`FB_PAGE_TOKEN belongs to "${me.name}", not page ${page}. Put the Page token (from me/accounts) in FB_PAGE_TOKEN.`);
  const size = fs.statSync(mp4).size;
  console.log(`→ ${me.name}: uploading ${path.basename(mp4)} (${(size / 1e6).toFixed(1)} MB) as ${state}`);
  if (flags['dry-run']) {console.log('  (dry run: token and files OK, nothing uploaded)\n  caption:\n' + caption.replace(/^/gm, '    ')); return;}
  const start = await graph('POST', `${page}/video_reels`, {upload_phase: 'start'}, token);
  const up = await fetch(start.upload_url ?? `https://rupload.facebook.com/video-upload/v23.0/${start.video_id}`, {
    method: 'POST', headers: {Authorization: `OAuth ${token}`, offset: '0', file_size: String(size)}, body: fs.readFileSync(mp4)});
  const uj = await up.json();
  if (!uj.success) throw new Error('Upload failed: ' + JSON.stringify(uj));
  await graph('POST', `${page}/video_reels`, {upload_phase: 'finish', video_id: start.video_id, video_state: state, description: caption, ...extra}, token);
  let status = null;
  for (let i = 0; i < 40; i++) {       // wait for Facebook to process the upload (up to ~4 min)
    status = (await graph('GET', start.video_id, {fields: 'status'}, token)).status;
    const ph = status?.processing_phase?.status, err = status?.processing_phase?.error ?? status?.publishing_phase?.error;
    if (err) throw new Error('Facebook processing error: ' + JSON.stringify(err));
    if (ph === 'complete' || status?.video_status === 'ready') break;
    await new Promise((r) => setTimeout(r, 6000));
  }
  const rec = {video_id: start.video_id, state, at: new Date().toISOString(), page: me.name, caption, ...(extra.scheduled_publish_time ? {scheduled_for: flags.schedule} : {}),
    link: `https://www.facebook.com/reel/${start.video_id}`, status: status?.video_status};
  fs.writeFileSync(record, JSON.stringify(rec, null, 2));
  console.log(`✔ ${state === 'DRAFT' ? 'saved as a draft — review and publish it in Meta Business Suite → Content' : state === 'SCHEDULED' ? 'scheduled for ' + flags.schedule : 'published'}\n  video id: ${start.video_id}\n  link: ${rec.link}\n  record: ${record}`);
}

// ---------- locating drafts ----------
function locate(s) {
  if (!s) die('Missing slug. Usage: node scripts/cli.mjs <command> <slug>');
  for (const [base, kind] of [[DRAFTS, 'draft'], [EXAMPLES, 'example']]) {
    const dir = path.join(base, s);
    if (fs.existsSync(path.join(dir, 'video.json'))) {
      const out = kind === 'draft' ? dir : path.join(ROOT, 'out', s);
      fs.mkdirSync(out, {recursive: true});
      return {dir, out, kind, file: path.join(dir, 'video.json')};
    }
  }
  die(`No draft "${s}" (looked for drafts/${s}/video.json and examples/${s}/video.json)`);
}
/** "track": "<name>" -> file, beat grid and arrangement from music/tracks.json: drop on the first hype scene, quiet part on the first calm scene after it */
function useTrack(v, loc) {
  if (!v.track) return v;
  const lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'music/tracks.json'), 'utf8')), t = lib[v.track];
  if (!t) die(`track "${v.track}" is not in music/tracks.json (known: ${Object.keys(lib).join(', ')})`);
  const file = path.join(ROOT, 'music', t.file);
  if (!fs.existsSync(file)) die(`track "${v.track}": audio file missing. Save ${t.title} as music/${t.file} (audio is not in the repo; see music/README.md), or remove "track" to use generated music.`);
  let beat = 0, hype = null, calm = null;
  for (const s of v.scenes ?? []) {if (s.energy === 2 && hype === null) hype = beat; if (s.energy === 0 && hype !== null && calm === null) calm = beat; beat += s.beats || 0;}
  const edit = [{beat: 0, from: t.drop === undefined || hype === null ? 0 : Math.max(0, t.drop - hype)}];
  if (hype > t.drop) edit.push({beat: hype, from: t.drop});              // opening longer than the track's build-up: jump to the drop
  if (calm !== null && t.quiet !== undefined) edit.push({beat: calm, from: t.quiet});
  return {...v, music: path.relative(loc.dir, file), musicGrid: t.grid, bpm: v.bpm ?? t.grid.bpm, musicEdit: v.musicEdit ?? edit};
}
function load(loc) {
  try {return useTrack(JSON.parse(fs.readFileSync(loc.file, 'utf8')), loc);}
  catch (e) {die(`${path.relative(ROOT, loc.file)} is not valid JSON: ${e.message}`);}
}

// ---------- validation ----------
function validate(v, loc) {
  const errors = [], warnings = [];
  const err = (w, m) => errors.push(`${w}: ${m}`), warn = (w, m) => warnings.push(`${w}: ${m}`);
  const oneOf = (w, val, list, name) => { if (val !== undefined && !list.includes(val)) err(w, `${name} "${val}" is not one of: ${list.join(', ')}`); };
  const vec = (w, val, n) => { if (!Array.isArray(val) || val.length !== n || val.some((x) => typeof x !== 'number')) err(w, `must be [${n} numbers]`); };
  const isColor = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

  if (typeof v.title !== 'string') err('title', 'required string');
  if (v.post !== undefined && (typeof v.post !== 'object' || typeof v.post.caption !== 'string')) err('post', 'must be {"caption": "..."} (the Reel caption used by publish)');
  if (v.bpm !== undefined && (typeof v.bpm !== 'number' || v.bpm < 60 || v.bpm > 200)) err('bpm', 'number 60-200');
  if (v.music && !fs.existsSync(path.join(loc.dir, v.music))) err('music', `file not found in ${path.relative(ROOT, loc.dir)}: ${v.music}`);
  if (v.beatsFile) {
    const bf = path.join(loc.dir, v.beatsFile);
    if (!fs.existsSync(bf)) err('beatsFile', `not found: ${v.beatsFile}`);
    else {const a = JSON.parse(fs.readFileSync(bf, 'utf8')); const sp = v.musicSpeed ?? 1; v.beatTimes = a.beats.map((b) => b / sp); v.bpm = v.bpm ?? a.bpm * sp; a.beats = v.beatTimes;
      const end = v.music ? a.duration / sp : Infinity, beats = (v.scenes ?? []).reduce((x, s) => x + (s.beats || 0), 0);
      const last = a.beats[a.beats.length - 1] + Math.max(0, beats - a.beats.length + 1) * 60 / v.bpm;
      if (beats > a.beats.length && last > end) err('scenes', `${beats} beats run past the end of the track (${end}s); the track has ~${a.beats.length} beats`);}
  }
  if (v.musicSpeed !== undefined && !(v.musicSpeed >= 0.5 && v.musicSpeed <= 2)) err('musicSpeed', 'number 0.5-2 (1.15 = 15 % faster and higher)');
  if (v.musicGrid && !(v.music && v.musicGrid.bpm > 0 && v.musicGrid.first >= 0)) err('musicGrid', 'needs "music" and {"bpm", "first"} as printed by tools/analyze_beats.py');
  if (v.musicEdit) {const nb = (v.scenes ?? []).reduce((a, s) => a + (s.beats || 0), 0); if (!v.musicGrid) err('musicEdit', 'needs "musicGrid"');
    if (!Array.isArray(v.musicEdit) || v.musicEdit.some((e) => !Number.isInteger(e.beat) || !Number.isInteger(e.from) || e.beat < 0 || e.beat >= nb || e.from < 0)) err('musicEdit', `must be [{"beat": 0-${nb - 1}, "from": track beat}], whole numbers`);}
  if (v.music && v.bpm === undefined) err('bpm', 'required when using your own music (or set beatsFile from: uv run tools/analyze_beats.py <track> --json <file>)');
  if (v.flagColors && (!Array.isArray(v.flagColors) || ![2, 3].includes(v.flagColors.length) || !v.flagColors.every(isColor))) err('flagColors', '3 colors (tricolour) or 2 (field + disc), "#rrggbb"');

  const kinds = new Set(Object.keys(catalog.presets));
  for (const [name, ch] of Object.entries(v.characters ?? {})) {
    const w = `characters.${name}`;
    if (ch.preset !== undefined) oneOf(w, ch.preset, Object.keys(catalog.presets), 'preset');
    oneOf(w, ch.hat, catalog.hats, 'hat'); oneOf(w, ch.build, catalog.builds, 'build'); oneOf(w, ch.hairStyle, catalog.hairStyles, 'hairStyle'); oneOf(w, ch.weapon, catalog.weapons, 'weapon');
    for (const k of Object.keys(ch)) if (k !== 'preset' && !(k in catalog.styleDefaults)) err(w, `unknown field "${k}" (allowed: preset, ${Object.keys(catalog.styleDefaults).join(', ')})`);
    for (const k of ['coat', 'front', 'pants', 'boots', 'skin', 'hair', 'hatColor']) if (ch[k] !== undefined && !isColor(ch[k])) err(`${w}.${k}`, 'must be "#rrggbb"');
    for (const k of ['plume', 'cape', 'gloves', 'lungi', 'tie']) if (ch[k] != null && !isColor(ch[k])) err(`${w}.${k}`, 'must be "#rrggbb" or null');
    kinds.add(name);
  }

  if (!Array.isArray(v.scenes) || !v.scenes.length) err('scenes', 'needs at least one scene');
  let beats = 0;
  (v.scenes ?? []).forEach((sc, i) => {
    const w = `scenes[${i}]`;
    if (typeof sc.beats !== 'number' || sc.beats <= 0) err(w, 'beats must be a positive number'); else beats += sc.beats;
    oneOf(w, sc.music, MUSIC_MODES, 'music'); if (sc.sfx !== undefined && !Array.isArray(sc.sfx)) err(`${w}.sfx`, 'must be an array');
    else (sc.sfx ?? []).forEach((c, j) => { const t = typeof c === 'string' ? c : c?.type; if (!SFX.includes(t)) err(`${w}.sfx[${j}]`, `"${t}" is not one of: ${SFX.join(', ')}`);
      if (c?.beat !== undefined && (typeof c.beat !== 'number' || c.beat < 0 || c.beat >= sc.beats)) err(`${w}.sfx[${j}].beat`, `must be 0 to ${sc.beats} (beats into the scene)`); });
    if (sc.card) { if (typeof sc.card.title !== 'string') err(`${w}.card`, 'title (string) is required'); return; }
    if (!Array.isArray(sc.captions) || sc.captions.length < 1 || sc.captions.length > 2) err(`${w}.captions`, '1-2 strings: [white line, red line]');
    else sc.captions.forEach((c) => { if (typeof c !== 'string') err(`${w}.captions`, 'strings only'); else if (c.length > 42) warn(`${w}.captions`, `"${c}" is long (${c.length} chars); aim for ≤ 30`); });
    oneOf(w, sc.transition, catalog.transitions, 'transition'); oneOf(w, sc.set, catalog.sets, 'set'); if (!sc.set) err(w, 'set is required (or use "card")');
    if (sc.speed !== undefined && (typeof sc.speed !== 'number' || sc.speed <= 0 || sc.speed > 3)) err(w, 'speed must be a number in (0, 3]');
    oneOf(w, sc.mood, catalog.moods, 'mood'); oneOf(w, sc.particles, catalog.particles, 'particles');
    if (sc.energy !== undefined && ![0, 1, 2].includes(sc.energy)) err(w, 'energy must be 0, 1 or 2');
    const cams = sc.cameras ?? (sc.camera ? [sc.camera] : []);
    if (!cams.length) err(w, 'camera (or cameras: [...]) is required');
    cams.forEach((cm, k) => { const cw = sc.cameras ? `${w}.cameras[${k}]` : `${w}.camera`;
      vec(`${cw}.from`, cm.from, 3); vec(`${cw}.to`, cm.to, 3); vec(`${cw}.look`, cm.look, 3); if (cm.lookTo) vec(`${cw}.lookTo`, cm.lookTo, 3);
      if (cm.track !== undefined && !(sc.props?.[cm.track])) err(cw, `track ${cm.track}: the scene has no such prop (numbered from 0)`);
      if (cm.attach !== undefined && !(sc.props?.[cm.attach])) err(cw, `attach ${cm.attach}: the scene has no such prop (numbered from 0)`); });
    if (cams.length > 1 && sc.beats / cams.length < 2) warn(w, 'shots shorter than 2 beats feel frantic');
    if (sc.groups !== undefined && !Array.isArray(sc.groups)) err(w, 'groups must be an array');
    (sc.groups ?? []).forEach((g, j) => {
      const gw = `${w}.groups[${j}]`;
      if (!kinds.has(g.kind)) err(gw, `kind "${g.kind}" is not a preset (${Object.keys(catalog.presets).join(', ')}) or a key of "characters"`);
      oneOf(gw, g.action, catalog.actions, 'action'); if (!g.action) err(gw, 'action is required');
      if (g.then) oneOf(`${gw}.then`, g.then.action, catalog.actions, 'action');
      vec(`${gw}.at`, g.at, 2); if (g.move) vec(`${gw}.move`, g.move, 2);
      oneOf(gw, g.formation, ['single', 'line', 'block', 'scatter'], 'formation'); oneOf(gw, g.weapon, catalog.weapons, 'weapon');
      if ((g.count ?? 1) > 60) warn(gw, `count ${g.count} is heavy; keep ≤ 60 per group`);
    });
    (sc.props ?? []).forEach((p, j) => { oneOf(`${w}.props[${j}]`, p.type, catalog.props, 'prop type'); vec(`${w}.props[${j}].at`, p.at, 2);
      if (p.path && (!Array.isArray(p.path) || p.path.length < 2 || p.path.some((k, n) => !Array.isArray(k) || k.length !== 7 || k.some((x) => typeof x !== 'number') || (n && k[0] <= p.path[n - 1][0])))) err(`${w}.props[${j}].path`, 'must be [[u, x, y, z, pitch, yaw, roll], ...] with u rising from 0 to 1');
      (p.crew ?? []).forEach((k) => {if (k !== null && !kinds.has(k)) err(`${w}.props[${j}].crew`, `"${k}" is not a preset or character`);}); });
  });
  const secs = v.beatTimes ? v.beatTimes[Math.min(beats, v.beatTimes.length - 1)] + Math.max(0, beats - v.beatTimes.length + 1) * 60 / v.bpm : (beats * 60) / (v.bpm ?? 120);
  if (secs < 20 || secs > 90) warn('duration', `${secs.toFixed(1)} s total; shorts work best at 45-65 s`);
  return {errors, warnings, secs};
}

function checked(loc) {
  const v = load(loc), {errors, warnings, secs} = validate(v, loc);
  warnings.forEach((w) => console.warn(`  ⚠ ${w}`));
  if (errors.length) die(`Draft has ${errors.length} error(s):\n  - ${errors.join('\n  - ')}`);
  console.log(`✔ ${path.relative(ROOT, loc.file)} is valid: ${v.scenes.length} scenes, ${secs.toFixed(1)} s`);
  return v;
}

// ---------- tools ----------
function findUv() {
  const tryRun = (bin) => spawnSync(bin, ['--version'], {encoding: 'utf8'}).status === 0;
  if (tryRun('uv')) return 'uv';
  const cands = [path.join(os.homedir(), '.local/bin/uv.exe'), path.join(os.homedir(), '.local/bin/uv'), path.join(os.homedir(), '.cargo/bin/uv')];
  const wg = path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft/WinGet/Packages');
  if (fs.existsSync(wg)) for (const d of fs.readdirSync(wg)) if (d.startsWith('astral-sh.uv')) cands.unshift(path.join(wg, d, 'uv.exe'));
  const hit = cands.find((c) => fs.existsSync(c) && tryRun(c));
  if (!hit) die('uv not found. Install it: https://docs.astral.sh/uv/ (Windows: winget install astral-sh.uv)');
  return hit;
}
function uv(args) {
  const r = spawnSync(findUv(), ['run', '-q', ...args], {cwd: ROOT, stdio: 'inherit'});
  if (r.status !== 0) die(`uv run ${args.join(' ')} failed`);
}

/** Mixes music + story sounds into drafts/<slug>/soundtrack.wav and hands the engine that one file. */
function prepareMusic(v, loc, s) {
  const pubDir = path.join(ROOT, 'public/_drafts', s);
  fs.rmSync(pubDir, {recursive: true, force: true}); fs.mkdirSync(pubDir, {recursive: true});
  v = {...v, bpm: v.bpm ?? 120};
  const plan = soundPlan(v, beatClock(v)), out = path.join(loc.out, 'soundtrack.wav'), pf = path.join(loc.out, 'soundtrack.json');
  if (v.sfx === false) plan.cues = [];
  Object.assign(plan, {music: v.music ? path.join(loc.dir, v.music) : null, musicOffset: v.musicOffset, musicSpeed: v.musicSpeed, musicGain: v.musicGain, sfxGain: v.sfxGain, voiceGain: v.voiceGain, musicGrid: v.musicGrid, musicEdit: v.musicEdit});
  fs.writeFileSync(pf, JSON.stringify(plan, null, 1));
  uv(['tools/soundtrack.py', pf, out]);
  fs.copyFileSync(out, path.join(pubDir, 'soundtrack.wav'));
  return {...v, music: `_drafts/${s}/soundtrack.wav`, musicOffset: 0, sfx: false};   // effects are already in the mix
}

async function renderer() {
  const {bundle} = await import('@remotion/bundler');
  const r = await import('@remotion/renderer');
  console.log('… bundling');
  const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), rootDir: ROOT, publicDir: path.join(ROOT, 'public')});
  const chromiumOptions = process.platform === 'win32' ? {gl: 'angle'} : {gl: 'angle-egl'};
  return {serveUrl, chromiumOptions, ...r};
}

/** beat number -> seconds (same rule as the engine's beatTime) */
function beatClock(v) {
  const spb = 60 / v.bpm, bt = v.beatTimes;
  const at = (k) => (k < bt.length ? bt[k] : bt[bt.length - 1] + (k - bt.length + 1) * spb);
  return (b) => {if (!bt?.length) return b * spb; if (b <= 0) return 0; const i = Math.floor(b); return at(i) + (at(i + 1) - at(i)) * (b - i);};
}
function sceneFrames(v) {
  const time = beatClock(v);
  let beat = 0;
  return v.scenes.map((sc) => {const start = Math.round(time(beat) * FPS); beat += sc.beats; return {start, end: Math.round(time(beat) * FPS)};});
}

// ---------- commands ----------
async function main() {
  switch (cmd) {
    case 'new': {
      if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die('Usage: new <slug>  (lowercase letters, digits, dashes)');
      const dir = path.join(DRAFTS, slug);
      if (fs.existsSync(dir)) die(`drafts/${slug} already exists`);
      fs.mkdirSync(dir, {recursive: true});
      const from = flags.from ?? 'napoleon-1812';
      fs.copyFileSync(path.join(EXAMPLES, from, 'video.json'), path.join(dir, 'video.json'));
      console.log(`✔ created drafts/${slug}/video.json (copied from examples/${from}); edit it, then: node scripts/cli.mjs preview ${slug}`);
      break;
    }
    case 'validate': checked(locate(slug)); break;
    case 'sound': {          // soundtrack only (seconds, not minutes); also laid over the last render when there is one
      const loc = locate(slug); prepareMusic(checked(loc), loc, slug);
      const wav = path.join(loc.out, 'soundtrack.wav'), mp4 = path.join(loc.out, `${slug}.mp4`), out = path.join(loc.out, `${slug}-sound.mp4`);
      console.log(`✔ soundtrack: ${wav}`);
      if (fs.existsSync(mp4)) {
        const ff = fs.readdirSync(path.join(ROOT, 'node_modules/@remotion')).filter((d) => d.startsWith('compositor-')).flatMap((d) => ['ffmpeg.exe', 'ffmpeg'].map((x) => path.join(ROOT, 'node_modules/@remotion', d, x))).find((p) => fs.existsSync(p));
        const r = spawnSync(ff, ['-v', 'error', '-y', '-i', mp4, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', out], {stdio: 'inherit', cwd: path.dirname(ff)});
        if (r.status !== 0) die('ffmpeg could not combine the soundtrack with the last render');
        console.log(`✔ last render with the new sound: ${out}`);
      }
      break;
    }
    case 'preview': {
      const loc = locate(slug), v = prepareMusic(checked(loc), loc, slug);
      const {serveUrl, chromiumOptions, selectComposition, renderStill} = await renderer();
      const inputProps = {script: v};
      const composition = await selectComposition({serveUrl, id: 'ClayVideo', inputProps, chromiumOptions, logLevel: 'error'});
      const pdir = path.join(loc.out, 'preview'); if (!flags.scenes) fs.rmSync(pdir, {recursive: true, force: true});   // with --scenes the other stills stay, so several previews can run side by side fs.mkdirSync(pdir, {recursive: true});
      const only = flags.scenes ? String(flags.scenes).split(',').map(Number) : null;
      const files = [];
      for (const [i, f] of sceneFrames(v).entries()) {
        if (only && !only.includes(i)) continue;
        const n = v.scenes[i].cameras?.length || 1, len = (f.end - f.start) / n;
        for (let k = 0; k < n; k++) {   // one still per shot, 75 % into it (both caption lines visible in the last one)
          const frame = f.start + Math.round(len * k + len * 0.75);
          const output = path.join(pdir, `scene-${String(i).padStart(2, '0')}${n > 1 ? String.fromCharCode(97 + k) : ''}.jpg`);
          await renderStill({composition, serveUrl, output, frame, inputProps, chromiumOptions, imageFormat: 'jpeg', jpegQuality: 80, logLevel: 'error'});
          files.push(output);
        }
        process.stdout.write(`  scene ${i} ✔\n`);
      }
      const sheet = path.join(pdir, only ? `sheet-${only.join('-')}.jpg` : 'sheet.jpg');
      uv(['tools/tile_images.py', sheet, '--cols', '5', ...files]);
      console.log(`✔ preview: ${sheet}`);
      break;
    }
    case 'render': {
      const loc = locate(slug), v = prepareMusic(checked(loc), loc, slug);
      const {serveUrl, chromiumOptions, selectComposition, renderMedia, renderStill} = await renderer();
      const inputProps = {script: v};
      const composition = await selectComposition({serveUrl, id: 'ClayVideo', inputProps, chromiumOptions, logLevel: 'error'});
      const outputLocation = path.join(loc.out, `${slug}.mp4`);
      let last = -1;
      // upload-quality master: near-lossless frames, standard yuv420p colour, high-quality H.264 + 320k AAC (Facebook/Instagram re-encode from this)
      await renderMedia({composition, serveUrl, codec: 'h264', outputLocation, inputProps, chromiumOptions, imageFormat: 'jpeg', jpegQuality: 95,
        pixelFormat: 'yuv420p', colorSpace: 'bt709', crf: 16, audioBitrate: '320k', x264Preset: 'slow', logLevel: 'error',
        onProgress: ({progress}) => {const p = Math.floor(progress * 10); if (p !== last) {last = p; process.stdout.write(`  ${p * 10}%\n`);}}});
      const f0 = sceneFrames(v)[0];
      await renderStill({composition, serveUrl, output: path.join(loc.out, 'cover.jpg'), frame: f0.end - 3, inputProps, chromiumOptions, imageFormat: 'jpeg', logLevel: 'error'});
      console.log(`✔ video: ${outputLocation}\n✔ cover: ${path.join(loc.out, 'cover.jpg')}`);
      break;
    }
    case 'publish': {
      const loc = locate(slug); const v = checked(loc); await publish(loc, v); break;
    }
    case 'list': {
      const ls = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => fs.existsSync(path.join(d, x, 'video.json'))) : []);
      console.log('drafts:  ', ls(DRAFTS).join(', ') || '(none)');
      console.log('examples:', ls(EXAMPLES).join(', '));
      break;
    }
    case 'clean': {
      const targets = slug === '--all' || flags.all ? (fs.existsSync(DRAFTS) ? fs.readdirSync(DRAFTS).filter((x) => x !== '.gitkeep') : []) : [slug];
      if (!targets[0]) die('Usage: clean <slug> | clean --all');
      for (const t of targets) {
        const d = path.join(DRAFTS, t);
        if (!fs.existsSync(d)) {console.warn(`  (no drafts/${t})`); continue;}
        fs.rmSync(d, {recursive: true, force: true}); fs.rmSync(path.join(ROOT, 'public/_drafts', t), {recursive: true, force: true});
        console.log(`✔ removed drafts/${t}`);
      }
      break;
    }
    default:
      console.log(`Usage: node scripts/cli.mjs <command> [slug]
  new <slug> [--from=<example>]   create drafts/<slug>/video.json from an example
  validate <slug>                 check a draft against the catalog
  sound <slug>                    mix only the soundtrack (seconds) and lay it over the last render
  preview <slug> [--scenes=0,3]   render one still per scene + drafts/<slug>/preview/sheet.jpg
  render <slug>                   render drafts/<slug>/<slug>.mp4 and cover.jpg
  publish <slug> [--now | --schedule=<ISO time>] [--dry-run] [--force]
                                  upload the video as a Facebook Reel (default: a private draft to review)
  list                            list drafts and examples
  clean <slug> | clean --all      delete draft folder(s)`);
  }
}
main().catch((e) => die(e.stack ?? String(e)));
