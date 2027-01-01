import catalog from './catalog.json';

export type V3 = [number, number, number];
export type Action = string;   // see catalog.actions
export type Style = typeof catalog.styleDefaults & {plume: string | null; cape: string | null; gloves: string | null; lungi: string | null; tie: string | null};

export type Group = {
  kind: string;                 // preset name (catalog.presets) or a key of script.characters
  count?: number;
  formation?: 'single' | 'line' | 'block' | 'scatter';
  cols?: number; spacing?: number; spread?: number;
  at: [number, number];         // x, z
  y?: number;                   // standing height (e.g. on a pedestal)
  facing?: number;              // degrees, 0 = towards +z (camera side)
  action: Action;
  lift?: number;                // rises by this much over the scene (climbing)
  move?: [number, number];      // dx, dz over the scene (or until `then.at`)
  then?: {at: number; action: Action};
  fallen?: number;              // fraction of members lying down
  silhouette?: boolean;         // black figures with glowing red eyes
  weapon?: string;              // override the character's weapon for this group
};

export type Prop = {type: string; at: [number, number]; s?: number; facing?: number; delay?: number; move?: [number, number]; sink?: number; to?: [number, number]; off?: number; y?: number;
  path?: number[][]; crew?: (string | null)[]; canopy?: 'open' | 'gone'; canopyOff?: number; gear?: boolean; rock?: number; trail?: string; silhouette?: boolean; hot?: number};   // aircraft and cars, see Flight.tsx   // move/sink: boats
export type Camera = {from: V3; to: V3; look: V3; lookTo?: V3; fov?: number; fovTo?: number; roll?: number; rollTo?: number;
  track?: number;               // keep looking at scene prop number n (look/lookTo become offsets from it), from/to stay in the world
  attach?: number; rigid?: boolean};   // attach = ride on scene prop number n (from/to/look become offsets from it); rigid = also tilt with it

export type Scene = {
  beats: number;
  captions: [string, string?];  // white line, red line (red appears ~halfway)
  set?: string; mood?: string;
  camera?: Camera;
  cameras?: Camera[];           // several shots, cut evenly across the scene
  speed?: number;               // animation speed (0.35 = slow motion)
  card?: {logo?: boolean; title: string; subtitle?: string; color?: string; footer?: string};  // footer fades in last (e.g. "1 / 7" teaser)  // 2D title card instead of a 3D shot
  groups?: Group[];
  props?: Prop[];
  particles?: string;
  energy?: 0 | 1 | 2;
  music?: string; stop?: boolean | number; sfx?: unknown[]; autoSfx?: boolean;   // sound: read by scripts/sound.mjs, not by the engine
  shake?: number;
  scroll?: number;              // flight sets: how fast the ground rushes by (1 = jet speed, 0 = still)
  transition?: string;          // how this scene is entered, see catalog.transitions (default: picked at random)
};

export type VideoScript = {
  title: string;
  music: string;                // path under public/ (the CLI fills this in)
  musicOffset?: number;         // seconds to skip at the start of the track
  bpm: number;
  beatTimes?: number[];         // real beat times (s) from tools/analyze_beats.py; cuts follow these instead of a fixed tempo
  stopMotion?: boolean;         // step animation on twos + tiny wobble (off by default: smoother)
  sfx?: boolean;                // false = music only (default true); mixed by scripts/sound.mjs + tools/soundtrack.py
  flagColors?: string[];        // 3 = vertical tricolour, 2 = field + disc (e.g. Bangladesh, Japan)
  characters?: Record<string, Partial<Style> & {preset?: string}>;
  scenes: Scene[];
};

export function resolveStyle(script: VideoScript, kind: string): Style {
  const custom = script.characters?.[kind];
  const presets = catalog.presets as Record<string, Partial<Style>>;
  const base = custom?.preset ? presets[custom.preset] : presets[kind];
  return {...catalog.styleDefaults, ...(base ?? {}), ...(custom ?? {})} as Style;
}

export const framesPerBeat = (s: VideoScript, fps: number) => (60 / s.bpm) * fps;

/** Time in seconds of beat number b (fractional ok). Uses the track's real beat grid when present. */
export function beatTime(s: VideoScript, b: number): number {
  const bt = s.beatTimes, spb = 60 / s.bpm;
  if (!bt?.length) return b * spb;
  if (b <= 0) return 0;
  const i = Math.floor(b), f = b - i;
  const at = (k: number) => (k < bt.length ? bt[k] : bt[bt.length - 1] + (k - bt.length + 1) * spb);
  return at(i) + (at(i + 1) - at(i)) * f;
}
export const totalFrames = (s: VideoScript, fps: number) =>
  Math.round(beatTime(s, s.scenes.reduce((a, sc) => a + sc.beats, 0)) * fps);

export function timeline(s: VideoScript, fps: number) {
  let beat = 0;
  return s.scenes.map((sc) => {
    const start = Math.round(beatTime(s, beat) * fps); beat += sc.beats;
    return {...sc, start, end: Math.round(beatTime(s, beat) * fps)};
  });
}

/** Frames since the last beat, and that beat's index (for beat-synced punches). */
export function beatPhase(s: VideoScript, frame: number, fps: number) {
  const t = frame / fps;
  if (!s.beatTimes?.length) {const fpb = framesPerBeat(s, fps); return {since: frame % fpb, index: Math.floor(frame / fpb)};}
  let i = 0; while (i + 1 < s.beatTimes.length && s.beatTimes[i + 1] <= t) i++;
  if (t < s.beatTimes[0]) return {since: 99, index: -1};
  const spb = 60 / s.bpm, last = s.beatTimes[s.beatTimes.length - 1];
  if (t > last) {const k = Math.floor((t - last) / spb); return {since: (t - last - k * spb) * fps, index: s.beatTimes.length - 1 + k};}
  return {since: (t - s.beatTimes[i]) * fps, index: i};
}

/** Which camera shot is active at `local` frames into a scene, and how far through it we are. */
export function shotAt(sc: Scene, local: number, dur: number) {
  const cams = sc.cameras?.length ? sc.cameras : [sc.camera!];
  const n = cams.length, len = dur / n, idx = Math.min(n - 1, Math.floor(local / len));
  const shotLocal = local - idx * len;
  return {cam: cams[idx], idx, shotLocal, p: shotLocal / len};
}
