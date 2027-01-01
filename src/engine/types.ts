import catalog from './catalog.json';

export type V3 = [number, number, number];
export type Action = string;   // see catalog.actions
export type Style = typeof catalog.styleDefaults & {plume: string | null; cape: string | null};

export type Group = {
  kind: string;                 // preset name (catalog.presets) or a key of script.characters
  count?: number;
  formation?: 'single' | 'line' | 'block' | 'scatter';
  cols?: number; spacing?: number; spread?: number;
  at: [number, number];         // x, z
  y?: number;                   // standing height (e.g. on a pedestal)
  facing?: number;              // degrees, 0 = towards +z (camera side)
  action: Action;
  move?: [number, number];      // dx, dz over the scene (or until `then.at`)
  then?: {at: number; action: Action};
  fallen?: number;              // fraction of members lying down
  silhouette?: boolean;         // black figures with glowing red eyes
};

export type Prop = {type: string; at: [number, number]; s?: number; facing?: number};

export type Scene = {
  beats: number;
  captions: [string, string?];  // white line, red line (red appears ~halfway)
  set: string; mood?: string;
  camera: {from: V3; to: V3; look: V3; lookTo?: V3; fov?: number};
  groups: Group[];
  props?: Prop[];
  particles?: string;
  energy?: 0 | 1 | 2;
  shake?: number;
};

export type VideoScript = {
  title: string;
  music: string;                // path under public/ (the CLI fills this in)
  musicOffset?: number;         // seconds to skip at the start of the track
  bpm: number;
  sfx?: boolean;                // whoosh/impact on cuts (default true)
  flagColors?: [string, string, string];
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
export const totalFrames = (s: VideoScript, fps: number) =>
  Math.round(s.scenes.reduce((a, sc) => a + sc.beats, 0) * framesPerBeat(s, fps));

export function timeline(s: VideoScript, fps: number) {
  const fpb = framesPerBeat(s, fps);
  let beat = 0;
  return s.scenes.map((sc) => {
    const start = Math.round(beat * fpb); beat += sc.beats;
    return {...sc, start, end: Math.round(beat * fpb)};
  });
}
