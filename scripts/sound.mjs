// Sound director: reads the scenes and decides which story sounds land on which beat (mixed by tools/soundtrack.py).
// Rules come from measuring popular clay-history shorts: one on-screen sound per shot, always on a beat; gunfire adds
// half/quarter-beat shots; the music is filtered when quiet, cut for a beat before a turn, and a crowd closes the video.
import {random} from 'remotion';

/** effects that can be used in a scene's "sfx" list */
export const SFX = ['gunshot', 'mg', 'explosion', 'shell', 'crowd_cheer', 'battle_cry', 'shout', 'gasp', 'murmur', 'clang', 'cell_door', 'bolt', 'door', 'camera', 'horn', 'bugle',
  'drumroll', 'march', 'run', 'thud', 'horse', 'hooves', 'birds', 'crickets', 'fire', 'wind', 'rain', 'heartbeat', 'tinnitus', 'shing', 'flap', 'whoosh', 'riser', 'impact', 'hit', 'boom', 'motor', 'splash', 'jet',
  'turbine', 'roar', 'rush', 'radio', 'siren', 'ping', 'alarm', 'braam', 'subdrop', 'canopy', 'glitch'];
export const MUSIC_MODES = ['quiet', 'muffled', 'groove', 'full'];

export function soundPlan(v, time) {
  const cues = [], sections = [];
  let beat = 0, seed = 1, dropped = false;
  const scenes = v.scenes.map((sc) => {const b = beat; beat += sc.beats; return {sc, b, end: beat, t0: time(b), t1: time(beat)};});
  const cue = (type, t, o = {}) => cues.push({type, t: Math.max(0, +t.toFixed(3)), seed: seed++, ...o});

  scenes.forEach(({sc, b, end, t0, t1}, i) => {
    const e = sc.energy ?? 1, len = t1 - t0, prev = scenes[i - 1]?.sc, last = i === scenes.length - 1;
    // ---- music
    if (e === 2) dropped = true;
    const mode = sc.music ?? (e === 0 || (sc.card && i === scenes.length - 1) ? 'quiet' : e === 2 ? 'full' : dropped ? 'groove' : 'muffled');
    sections.push({start: t0, end: t1, mode, ...(sc.stop ? {stop: time(end - (sc.stop === true ? 1 : sc.stop))} : {})});
    if (sc.stop) cue('clang', time(end - (sc.stop === true ? 1 : sc.stop)), {gain: 0.9});

    // ---- the edit: cuts, drops, red line
    if (i && e > 0) cue('whoosh', t0, {gain: 0.9, pan: i % 2 ? -0.4 : 0.4});
    if (i && e === 2 && (prev.energy ?? 1) !== 2) {cue('impact', t0); if (!prev.stop) cue('riser', t0, {dur: Math.min(2.4, t0 - scenes[i - 1].t0), gain: 0.9});}
    const TR = i ? sc.transition : null;   // big transitions have their own sound, peaking exactly on the cut
    if (TR === 'flyby') {const d = (60 / v.bpm) * 3; cue('jet', t0 - d * 0.45, {cut: true, dur: d, gain: 1.5, pan: i % 2 ? 0.2 : -0.2});}
    if (TR === 'glitch') cue('glitch', t0, {gain: 1});
    if (TR === 'clouds') cue('rush', t0 - 0.3, {cut: true, dur: 1.2, gain: 1});
    if (TR === 'spin' || TR === 'zoom') {cue('whoosh', t0 + 0.06, {cut: true, dur: 0.5, gain: 1.5}); cue('subdrop', t0, {gain: 0.8});}
    if (TR === 'shutter') cue('door', t0, {gain: 0.7});
    const shots = sc.cameras?.length ?? 1;
    for (let k = 1; k < shots; k++) cue('whoosh', t0 + (len * k) / shots, {cut: true, gain: 0.55, dur: 0.22});
    if (sc.captions?.[1] && e > 0) cue('hit', t0 + len * 0.42 + 0.06, {gain: e === 2 ? 1 : 0.8});
    if (sc.card?.logo) cue('boom', t0); else if (sc.card) {cue('boom', t0); cue('crowd_cheer', t0 + 0.1, {dur: Math.min(len, 3.5), gain: 0.95});}
    (sc.sfx ?? []).forEach((c) => {const {type, beat: at = 0, beats, ...o} = typeof c === 'string' ? {type: c} : c;
      cue(type, time(b + at), {...o, ...(beats ? {dur: time(b + at + beats) - time(b + at)} : {})});});
    if (sc.autoSfx === false || sc.card) return;

    // ---- what is on screen
    const groups = sc.groups ?? [], props = sc.props ?? [], spd = sc.speed ?? 1, used = new Set();
    const act = (names) => groups.flatMap((g) => {const cut = g.then ? t0 + len * g.then.at : t1, out = [];
      if (names.includes(g.action)) out.push({g, from: t0, to: cut}); if (g.then && names.includes(g.then.action)) out.push({g, from: cut, to: t1}); return out;});
    const size = (l) => l.reduce((a, x) => a + (x.g.count ?? 1), 0), panOf = (x) => Math.max(-0.8, Math.min(0.8, x / 6));
    const inside = (x, t) => t >= x.from - 0.02 && t < x.to - 0.05;
    if (act(['box']).length) for (let k = 0; k < end - b; k++) cue('thud', time(b + k), {gain: k % 2 ? 0.55 : 0.75, pan: k % 2 ? 0.2 : -0.2});   // punches
    const mortars = props.filter((p) => p.type === 'mortar' || p.type === 'bomb');
    if (sc.set === 'tea') for (const x of act(['crawl'])) if (Math.abs(x.g.at[0]) < 0.85 && (x.g.count ?? 1) === 1) for (let k = 0; k < end - b; k++) if (inside(x, time(b + k))) cue('splash', time(b + k), {gain: 0.28});   // elbows in the stream

    // gunfire: near shooters crack on the beat plus half/quarter beats; far ones sit back in the mix
    for (const x of act(['aim', 'kneel_aim'])) {
      const far = x.g.silhouette || x.g.at[1] < -5 ? 0.55 : 0, gun = x.g.weapon ?? v.characters?.[x.g.kind]?.weapon, n = x.g.count ?? 1;
      if (far && used.has('far')) continue; used.add(far ? 'far' : 'near');
      for (let k = 0; k < end - b; k++) {
        if (gun === 'lmg' && !far) {if (k % 2 === 0 && inside(x, time(b + k))) cue('mg', time(b + k), {dur: 0.5, pan: panOf(x.g.at[0])}); continue;}
        const steps = far ? (k % 2 ? (n > 6 ? [0.5, 0.75] : [0.5]) : []) : [[0, 0.45], [0], [0, 0.27, 0.6], []][k % 4];
        for (const s of steps) if (inside(x, time(b + k + s))) cue('gunshot', time(b + k + s), {gain: (far ? 0.7 : s ? 0.75 : 1) * (0.85 + 0.3 * random(`g${i}${k}${s}`)), far, pan: far ? random(`p${i}${k}${s}`) * 1.4 - 0.7 : panOf(x.g.at[0])});
      }
    }
    // explosions: when each dirt burst really goes off, at most one a beat
    let lastBoom = -9;
    props.map((p, j) => ({p, j})).filter(({p}) => p.type === 'burst' || p.type === 'splash').flatMap(({p, j}) => {
      const ph = random(`burst${j}`), out = []; for (let k = ph > 0.75 ? 1 : Math.ceil(ph) || 1; ; k++) {const t = t0 + (k - ph) / 0.75 / spd; if (t > t1 - 0.2) break; out.push({t, p});} return out;
    }).sort((a, c) => a.t - c.t).forEach(({t, p}) => {if (t - lastBoom > 60 / v.bpm * 1.4) {lastBoom = t; cue('explosion', t, {gain: 0.5, far: p.at[1] < -5 ? 0.7 : 0.4, pan: panOf(p.at[0])}); if (p.type === 'splash') cue('splash', t, {gain: 0.8, pan: panOf(p.at[0])});}});
    if (sc.set === 'river') for (const x of act(['crawl'])) for (let k = 0; k < end - b; k++) if (inside(x, time(b + k))) cue('splash', time(b + k), {gain: 0.28});   // swimming strokes
    if (props.some((p) => p.type === 'rowboat' && p.move)) for (let k = 0; k < end - b; k += 2) cue('splash', time(b + k), {gain: 0.3, pan: k % 4 ? 0.3 : -0.3});   // oars
    const jets = props.filter((p) => p.type === 'jet' && p.move);
    if (jets.length) for (let k = 0; k < end - b - 1; k += 3) cue('jet', time(b + k), {dur: (60 / v.bpm) * 3, gain: k ? 0.8 : 1, pan: k % 2 ? 0.3 : -0.3});
    // aircraft: engine bed for the whole scene, a fly-past on every outside shot, air blast and alarms when the camera is in the cockpit
    const planes = props.filter((p) => (p.type === 't33' || p.type === 'sabre') && p.path && !(p.gear && p.path[0][3] === p.path[p.path.length - 1][3])), cams = sc.cameras ?? [sc.camera], aloft = ['sky', 'badlands', 'delta'].includes(sc.set), beatS = 60 / v.bpm;
    if (planes.length) {
      const stopAt = Math.min(t1, ...planes.filter((p) => p.off !== undefined).map((p) => t0 + p.off / spd));
      if (aloft) cue('roar', t0, {dur: stopAt - t0, gain: e === 2 ? 0.9 : 0.6});
      cams.forEach((c, k) => {const at = t0 + (len * k) / cams.length; if (at > stopAt - 0.5) return; if (c?.rigid) cue('rush', at, {dur: Math.min(len / cams.length, stopAt - at), gain: 0.7}); else cue('jet', at, {dur: Math.min(beatS * 3, stopAt - at), gain: e === 2 ? 0.6 : 0.4, pan: k % 2 ? 0.35 : -0.35});});
      if (planes.some((p) => (p.rock ?? 0) >= 2.5)) for (let k = 0; k < (planes.some((p) => p.canopyOff !== undefined) ? 1 : end - b); k += 2) cue('alarm', time(b + k), {dur: beatS, gain: 0.8});
      for (const p of planes) if (p.canopyOff !== undefined) cue('canopy', t0 + p.canopyOff / spd, {seen: true, gain: 1.1});
    }
    if (props.some((p) => p.type === 'car' && p.path)) cue('motor', t0, {dur: len, gain: 0.8});
    if (props.some((p) => p.type === 'radar')) for (let k = 0; k < end - b; k += 2) cue('ping', time(b + k), {gain: 1});
    if (sc.set === 'engine' && sc.mood !== 'fire') cue('motor', t0, {dur: len, gain: 0.8, far: 0.1});
    const boats = props.filter((p) => p.type === 'launch' || p.type === 'speedboat' || (p.type === 'gunboat' && p.move));
    if (boats.length) cue('motor', t0, {dur: len, gain: Math.min(1.2, 0.7 + 0.1 * boats.length), far: Math.min(...boats.map((p) => Math.abs(p.at[1]))) > 20 ? 0.5 : 0.2});
    for (const p of boats) if (p.sink !== undefined) {const t = t0 + p.sink / spd; if (t < t1 - 0.1) {cue('explosion', t, {seen: true, gain: 1, far: 0.2, pan: panOf(p.at[0])}); cue('splash', t, {seen: true, pan: panOf(p.at[0])});}}
    for (const p of props.filter((p) => p.type === 'mine')) {const t = t0 + (p.delay ?? 0) / spd; cue('explosion', t, {seen: true, gain: 1.1, pan: panOf(p.at[0])}); cue('tinnitus', t, {seen: true, dur: 1.8});}
    for (const p of props.filter((p) => p.type === 'grenade')) {const t = t0 + (p.delay ?? 0.9) / spd; if (t - 1.2 >= t0 - 0.1) cue('bolt', t - 1.2, {gain: 0.7}); cue('explosion', t, {seen: true, gain: 0.95, far: 0.15, pan: panOf(p.to?.[0] ?? 0)});}
    for (const p of props.filter((p) => p.type === 'bunker')) for (let k = 0; k < end - b; k++) if (k % 4 !== 3 && (p.off === undefined || time(b + k) < t0 + p.off / spd - 0.05)) cue('mg', time(b + k), {dur: 0.5, far: 0.3, gain: 0.8, pan: panOf(p.at[0])});
    for (const p of mortars) {const t = t0 + (p.delay ?? 0) / spd;
      cue('shell', t, {seen: true, dur: Math.min(0.95, Math.max(0.35, t - t0 + 0.3)), pan: panOf(p.at[0])}); cue('explosion', t, {seen: true, gain: 1.15, pan: panOf(p.at[0])}); cue('tinnitus', t, {seen: true, dur: 1.8}); cue('heartbeat', t + 0.7, {dur: Math.max(0.5, t1 - t - 1.2)});}
    if (props.some((p) => p.type === 'cannon')) for (let k = 0; k < end - b; k += 2) cue('explosion', time(b + k), {gain: 0.7, far: 0.3});

    // people
    const cheer = act(['cheer']), marchers = act(['march', 'trudge']), runners = act(['run', 'fight']);
    if (cheer.length) cue('crowd_cheer', Math.min(...cheer.map((x) => x.from)) + 0.05, {dur: Math.min(3.5, len), gain: size(cheer) > 3 ? 1 : 0.75});
    if (marchers.length) {const x = marchers[0]; cue('march', x.from, {dur: x.to - x.from - 0.2, gain: size(marchers) > 3 ? 1 : 0.7});}
    if (runners.length) {const x = runners[0]; cue('run', x.from, {dur: x.to - x.from - 0.2, gain: 0.8});}
    if (act(['shocked']).length) cue('gasp', t0 + len * 0.3, {gain: 0.8});
    for (const x of groups.filter((g) => g.then?.action === 'fallen')) cue('thud', t0 + len * x.then.at);
    if (act(['salute']).length) e === 0 ? cue('bugle', time(b + 1)) : cue('thud', t0 + 0.05, {gain: 0.6});
    // place and weather
    const has = (t) => props.some((p) => p.type === t);
    if (has('fire')) cue('fire', t0, {dur: len, gain: Math.min(1.4, 0.6 + 0.3 * props.filter((p) => p.type === 'fire').length)});
    if (has('flag')) {cue('flap', t0, {dur: len}); cue('crowd_cheer', t0 + 0.15, {dur: Math.min(len, 3.2), gain: 1});}
    if (sc.particles === 'rain') cue('rain', t0, {dur: len});
    if (sc.particles === 'confetti') {cue('camera', time(b + 1)); cue('crowd_cheer', t0, {dur: Math.min(3, len), gain: 0.7});}
    if (sc.set === 'snow' || sc.mood === 'cold' || sc.mood === 'mist' || sc.mood === 'memorial' || sc.set === 'mountain') cue('wind', t0, {dur: len});
    const calm = !has('burst') && !has('splash') && !boats.length && !jets.length && !mortars.length && !has('mine') && !has('grenade') && !has('bunker') && !act(['aim', 'kneel_aim', 'fight']).length && ['village', 'field', 'paddy', 'jungle', 'lake', 'tea', 'river'].includes(sc.set);
    if (calm && (mode === 'quiet' || mode === 'muffled')) cue(sc.mood === 'night' || sc.mood === 'predawn' ? 'crickets' : 'birds', t0, {dur: Math.min(len, 2.5)});
  });
  // everything sits on the quarter-beat grid, except sounds tied to an exact picture moment (shot cuts, a mortar hit)
  const grid = []; for (let q = 0; q <= beat * 4; q++) grid.push(time(q / 4));
  for (const c of cues) {if (!c.cut && !c.seen) c.t = +grid.reduce((a, g) => (Math.abs(g - c.t) < Math.abs(a - c.t) ? g : a)).toFixed(3); delete c.cut; delete c.seen;}
  const stops = sections.filter((s) => s.stop !== undefined);   // nothing new starts in a stop, except its clang
  const hushed = (c) => c.type !== 'clang' && stops.some((s) => c.t >= s.stop - 0.05 && c.t < s.end - 0.05);
  const duration = time(beat), beats = []; for (let k = 0; k < beat; k++) beats.push(time(k));
  return {duration, beats, sections, cues: cues.filter((c) => c.t < duration - 0.05 && !hushed(c)).sort((a, c) => a.t - c.t)};
}
