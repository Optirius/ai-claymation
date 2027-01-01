import React from 'react';
import {useThree} from '@react-three/fiber';
import {random} from 'remotion';
import * as THREE from 'three';
import {Part, clayTexture, mat} from './clay';
import {Figure} from './Figure';
import {FlightProp, FlightSet, Streaks, poseAt, poseQuat} from './Flight';
import catalog from './catalog.json';
import {resolveStyle, shotAt} from './types';
import type {Group, Prop, Scene, V3, VideoScript} from './types';

type Mood = {sky: string; fog: string; near: number; far: number; hs: string; hg: string; hemi: number; sun: number; sc: string; dir?: V3};
const MOODS: Record<string, Mood> = {
  interior: {sky: '#4a1d1d', fog: '#5a2420', near: 14, far: 55, hs: '#ffe4c0', hg: '#6a3020', hemi: 1.4, sun: 2.6, sc: '#ffd59a'},
  day:      {sky: '#9fd2ee', fog: '#cfe6f2', near: 25, far: 110, hs: '#f4f8ff', hg: '#6f8a4a', hemi: 1.5, sun: 2.8, sc: '#fff1d8'},
  warm:     {sky: '#f0c98e', fog: '#f0d2a0', near: 20, far: 95, hs: '#fff0d6', hg: '#8a6a4a', hemi: 1.4, sun: 3.0, sc: '#ffdcaa'},
  smoky:    {sky: '#c2b197', fog: '#bfae94', near: 8, far: 50, hs: '#ffe6c4', hg: '#5d4a38', hemi: 1.2, sun: 2.2, sc: '#ffcf96'},
  sunset:   {sky: '#f08a3c', fog: '#e9864a', near: 10, far: 60, hs: '#ffb37a', hg: '#4a2618', hemi: 1.1, sun: 3.0, sc: '#ff9a52'},
  fire:     {sky: '#2a0e08', fog: '#4d1c0c', near: 10, far: 55, hs: '#ff8d50', hg: '#230906', hemi: 0.9, sun: 1.1, sc: '#ff9a5a'},
  cold:     {sky: '#b5c5d6', fog: '#c8d5e2', near: 8, far: 55, hs: '#e4eefa', hg: '#8da3b8', hemi: 1.5, sun: 1.5, sc: '#d4e4ff'},
  night:    {sky: '#0e1430', fog: '#141c3a', near: 10, far: 55, hs: '#6f86c8', hg: '#0a0c18', hemi: 0.8, sun: 1.2, sc: '#9fb4ff'},
  predawn:  {sky: '#3f5c84', fog: '#4b688c', near: 12, far: 62, hs: '#c2d0ea', hg: '#3a4250', hemi: 1.5, sun: 2.4, sc: '#c4d6ff', dir: [-8, 12, 10]},
  storm:    {sky: '#6d7f86', fog: '#7c8d92', near: 9, far: 58, hs: '#dbe8ec', hg: '#6a7462', hemi: 2.1, sun: 2.3, sc: '#e8f1f5', dir: [-7, 11, -3]},
  mist:     {sky: '#cdd5cc', fog: '#d4dbd2', near: 4, far: 40, hs: '#f2f4ee', hg: '#6f7a5a', hemi: 1.5, sun: 1.5, sc: '#fff0d0'},
  memorial: {sky: '#0c1a12', fog: '#0c1a12', near: 9, far: 34, hs: '#a8c8b0', hg: '#1a2a1e', hemi: 1.9, sun: 4.5, sc: '#ffc46a', dir: [-4, 7, -10]},
  ops:      {sky: '#0a1214', fog: '#0a1214', near: 10, far: 50, hs: '#8fb8a8', hg: '#0c1412', hemi: 0.75, sun: 0.9, sc: '#bfe8d0', dir: [4, 12, 9]},
  glare:    {sky: '#8cc4ea', fog: '#d8e4e4', near: 45, far: 135, hs: '#f4f8ff', hg: '#a8946a', hemi: 1.5, sun: 3.2, sc: '#fff0d0', dir: [10, 16, 9]},
  dawn:     {sky: '#f4b36c', fog: '#f1c28a', near: 14, far: 90, hs: '#ffe2b8', hg: '#4f4430', hemi: 1.3, sun: 3.4, sc: '#ffc070', dir: [-12, 6, -12]},
};
const SET_DEFAULT: Record<string, string> = {palace: 'interior', field: 'day', snow: 'cold', city: 'warm', desert: 'warm', village: 'day', jungle: 'day', room: 'interior', paddy: 'day', lake: 'day', tea: 'day', river: 'day', engine: 'interior', mountain: 'day', airbase: 'warm', sky: 'day', badlands: 'warm', delta: 'day', ops: 'ops'};
const GROUND: Record<string, string> = {palace: '#cfae7c', field: '#86b04f', snow: '#edf2f7', city: '#b09a7c', desert: '#e2c289', village: '#8fae5a', jungle: '#557f34', room: '#8a5a3a', paddy: '#6f8a3e', lake: '#64813a', tea: '#5d7a38', river: '#6d7c40', engine: '#3c4043', mountain: '#8f8574', airbase: '#c9b184', sky: '#b9c9a0', badlands: '#dcbd88', delta: '#9a8d70', ops: '#20282a'};

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp3 = (a: V3, b: V3, p: number): V3 => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];

const CameraRig: React.FC<{pos: V3; look: V3; fov: number; shake: number; frame: number; up: V3; roll: number}> = ({pos, look, fov, shake, frame, up, roll}) => {
  const {camera} = useThree() as any;
  const f = frame / 30, sx = shake * 0.035 * (Math.sin(f * 13.1) + 0.6 * Math.sin(f * 29.3)), sy = shake * 0.035 * (Math.sin(f * 11.7 + 1) + 0.6 * Math.sin(f * 23.9));
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.up.set(up[0], up[1], up[2]); camera.lookAt(look[0], look[1], look[2]); if (roll) camera.rotateZ((roll * Math.PI) / 180);
  return null;
};

// ---------- props ----------
const Tree: React.FC<{at: [number, number]; s?: number; snowy?: boolean}> = ({at, s = 1, snowy}) => (
  <group position={[at[0], 0, at[1]]} scale={s}>
    <Part g="cyl" c="#6b4526" p={[0, 0.6, 0]} s={[0.2, 1.2, 0.2]} />
    {[0, 1, 2].map((i) => <React.Fragment key={i}>
      <Part g="cone" c={snowy ? '#35604a' : '#3f7a3a'} p={[0, 1.6 + i * 0.9, 0]} s={[1.3 - i * 0.32, 1.5, 1.3 - i * 0.32]} />
      {snowy && <Part g="cone" c="#f4f8fb" p={[0, 1.95 + i * 0.9, 0]} s={[0.85 - i * 0.22, 0.8, 0.85 - i * 0.22]} />}
    </React.Fragment>)}
  </group>
);
const Palm: React.FC<{at: [number, number]; s?: number; seed?: number}> = ({at, s = 1, seed = 0}) => {
  const lean = (random(`palm${seed}`) - 0.5) * 0.5;
  return (
    <group position={[at[0], 0, at[1]]} scale={s} rotation={[0, random(`palmr${seed}`) * 6, 0]}>
      {[0, 1, 2, 3, 4].map((i) => <Part key={i} g="cyl" c="#8a6a44" p={[lean * i * 0.35, 0.5 + i * 0.9, 0]} s={[0.2 - i * 0.02, 0.95, 0.2 - i * 0.02]} r={[0, 0, -lean * 0.3]} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => {const a = (i / 6) * Math.PI * 2;
        return <Part key={`l${i}`} g="sphere" c="#3f8a3a" p={[lean * 1.75 + Math.sin(a) * 0.9, 4.6, Math.cos(a) * 0.9]} s={[0.35, 0.08, 1.1]} r={[0.35, a, 0]} />;})}
    </group>
  );
};
const Hut: React.FC<{at: [number, number]; s?: number; facing?: number}> = ({at, s = 1, facing = 0}) => (
  <group position={[at[0], 0, at[1]]} scale={s} rotation={[0, (facing * Math.PI) / 180, 0]}>
    <Part g="box" c="#8a6240" p={[0, 0.9, 0]} s={[2.4, 1.8, 2]} />
    <Part g="roof" c="#5a3a22" p={[0, 2.5, 0]} s={[2.1, 1.4, 1.8]} r={[0, Math.PI / 4, 0]} />
    <Part g="box" c="#3a2416" p={[0, 0.6, 1.01]} s={[0.6, 1.1, 0.05]} />
  </group>
);
const Tent: React.FC<{at: [number, number]; s?: number}> = ({at, s = 1}) => (
  <group position={[at[0], 0, at[1]]} scale={s}>
    <Part g="roof" c="#e8dcc0" p={[0, 1.2, 0]} s={[1.8, 2.4, 1.8]} r={[0, Math.PI / 4, 0]} />
    <Part g="cyl" c="#6b4526" p={[0, 2.5, 0]} s={[0.04, 0.6, 0.04]} />
  </group>
);
const Fire: React.FC<{at: [number, number]; s?: number; t: number}> = ({at, s = 1, t}) => (
  <group position={[at[0], 0, at[1]]} scale={s}>
    {([['#ff4a12', 0.55, 1.5, 0], ['#ff8a1a', 0.4, 1.2, 1], ['#ffd34a', 0.22, 0.8, 2]] as const).map(([col, r, h, i]) => {
      const f = 1 + 0.25 * Math.sin(t * 19 + i * 2.1) + 0.12 * Math.sin(t * 31 + i);
      return <Part key={i} g="cone" c="#1a0500" e={col} o={i ? 0.9 : 0.7} p={[0.08 * Math.sin(t * 13 + i), (h * f) / 2, 0.02 * i]} s={[r, h * f, r]} shadow={false} />;
    })}
    {[0, 1, 2, 3].map((j) => {const a = j * 1.57 + 0.6, h = 0.75 + 0.25 * Math.sin(t * 17 + j * 1.9);   // side tongues, so it reads as flames and not one cone
      return <Part key={`s${j}`} g="cone" c="#1a0500" e={j % 2 ? '#ff7a1a' : '#ff5a14'} o={0.8} p={[Math.cos(a) * 0.38, h / 2, Math.sin(a) * 0.38]} s={[0.24, h, 0.24]} r={[Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]} shadow={false} />;})}
    <pointLight color="#ff7a2a" intensity={25 * s * (1 + 0.2 * Math.sin(t * 23))} distance={12 * s} decay={2} position={[0, 1.2, 0]} />
  </group>
);
const Smoke: React.FC<{at: [number, number]; s?: number; t: number}> = ({at, s = 1, t}) => (
  <group position={[at[0], 0, at[1]]} scale={s}>
    {Array.from({length: 10}).map((_, i) => {
      const life = (t * 0.3 + i / 10) % 1;
      return <Part key={i} g="sphere" c="#b8aea4" o={Math.round((0.3 * Math.sin(Math.PI * life)) * 20) / 20 + 0.001}
        p={[Math.sin(i * 2.3 + life * 3) * 0.6, 1.5 + life * 7, 0]} s={0.5 + life * 1.1} shadow={false} />;
    })}
  </group>
);
const Cannon: React.FC<{at: [number, number]; facing?: number; t: number}> = ({at, facing = 0, t}) => {
  const recoil = Math.max(0, Math.sin(t * 2.2)) ** 8 * 0.4;
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, (facing * Math.PI) / 180, 0]}>
      <Part g="cyl" c="#2a2a2e" p={[0, 0.75, 0.2 - recoil]} s={[0.26, 2.0, 0.26]} r={[Math.PI / 2 - 0.12, 0, 0]} />
      <Part g="box" c="#6b4526" p={[0, 0.45, -0.3]} s={[0.7, 0.35, 1.6]} />
      {[-1, 1].map((x) => <Part key={x} g="cyl" c="#5a3a22" p={[x * 0.5, 0.5, 0]} s={[0.5, 0.12, 0.5]} r={[0, 0, Math.PI / 2]} />)}
    </group>
  );
};
/** Cloth flag: a subdivided plane displaced by travelling waves each frame, with the design painted on a canvas texture.
 *  2 colours = field + disc (Bangladesh proportions 10:6, disc r = L/5 centred at 9/20 L), 3 = vertical tricolour. */
const Flag: React.FC<{at: [number, number]; s?: number; colors: string[]; t: number; facing?: number}> = ({at, s = 1, colors, t, facing = 0}) => {
  const L = 2.6, H = 1.56, SX = 48, SY = 28;
  const geom = React.useMemo(() => {const g = new THREE.PlaneGeometry(L, H, SX, SY); g.translate(L / 2, 0, 0); return g;}, []);
  const base = React.useMemo(() => Float32Array.from(geom.attributes.position.array as Float32Array), [geom]);
  const material = React.useMemo(() => {
    const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 600; const g2 = cv.getContext('2d')!;
    if (colors.length === 2) {g2.fillStyle = colors[0]; g2.fillRect(0, 0, 1000, 600); g2.fillStyle = colors[1];
      g2.beginPath(); g2.arc(450, 300, 200, 0, Math.PI * 2); g2.fill();}
    else colors.forEach((col, i) => {g2.fillStyle = col; g2.fillRect((i * 1000) / colors.length, 0, 1000 / colors.length + 1, 600);});
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return new THREE.MeshStandardMaterial({map: tex, side: THREE.DoubleSide, roughness: 0.85, bumpMap: clayTexture(), bumpScale: 0.4});
  }, [colors.join()]);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], u = x / L;
    const amp = 0.05 + 0.2 * Math.pow(u, 1.1);
    const z = amp * Math.sin(x * 2.6 - t * 4.2) + 0.05 * u * Math.sin(x * 5.3 + y * 1.8 - t * 6.1);
    pos.setXYZ(i, x - 0.04 * u * (1 + Math.sin(t * 4.2 - x * 2.6)), y - 0.06 * u * u, z);
  }
  pos.needsUpdate = true; geom.computeVertexNormals();
  return (
    <group position={[at[0], 0, at[1]]} scale={s} rotation={[0, (facing * Math.PI) / 180, 0]}>
      <Part g="cyl" c="#5a3c22" p={[0, 2.65, 0]} s={[0.045, 5.3, 0.045]} />
      <Part g="sphere" c="#d4a62a" p={[0, 5.35, 0]} s={0.085} />
      <Part g="cyl" c="#3a2a1a" p={[0, 0.2, 0]} s={[0.12, 0.4, 0.12]} />
      <mesh geometry={geom} material={material} position={[0.04, 4.45, 0]} castShadow receiveShadow />
    </group>
  );
};
/** design painted for flags and draped cloth */
function flagMaterial(colors: string[]) {
  const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 600; const q = cv.getContext('2d')!;
  if (colors.length === 2) {q.fillStyle = colors[0]; q.fillRect(0, 0, 1000, 600); q.fillStyle = colors[1]; q.beginPath(); q.arc(450, 300, 200, 0, Math.PI * 2); q.fill();}
  else colors.forEach((col, i) => {q.fillStyle = col; q.fillRect((i * 1000) / colors.length, 0, 1000 / colors.length + 1, 600);});
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({map: tex, side: THREE.DoubleSide, roughness: 0.85, bumpMap: clayTexture(), bumpScale: 0.4});
}
/** coffin on trestles, draped with the flag (long side along x at facing 0) */
const Coffin: React.FC<{at: [number, number]; s?: number; facing?: number; colors: string[]}> = ({at, s = 1, facing = 0, colors}) => {
  const m = React.useMemo(() => flagMaterial(colors), [colors.join()]);
  return <group position={[at[0], 0, at[1]]} scale={s} rotation={[0, (facing * Math.PI) / 180, 0]}>
    {[-0.85, 0.85].map((x) => <React.Fragment key={x}><Part g="box" c="#6b4a2e" p={[x, 0.3, 0]} s={[0.12, 0.6, 0.9]} /></React.Fragment>)}
    <Part g="box" c="#7a5434" p={[0, 0.85, 0]} s={[2.5, 0.55, 0.85]} />
    <Part g="box" c={colors[0]} p={[0, 0.98, 0]} s={[2.3, 0.46, 0.93]} />
    <mesh material={m} position={[0, 1.215, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[2.2, 0.86]} /></mesh>
    <mesh material={m} position={[0, 0.98, 0.472]} receiveShadow><planeGeometry args={[2.2, 0.4]} /></mesh>
  </group>;
};
/** machine-gun bunker: sandbag wall, firing slit, log roof under earth. Slit faces +z at facing 0; `off` = second at which the gun falls silent. */
const Bunker: React.FC<{p: Prop; t: number; i: number}> = ({p, t, i}) => {
  const live = p.off === undefined || t < p.off;
  return <group position={[p.at[0], 0, p.at[1]]} scale={p.s ?? 1} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]}>
    {[0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4, 5].map((j) => <Part key={`${row}${j}`} g="capsule" c={(row + j) % 3 ? '#a8966e' : '#9a8860'} p={[(j - 2.5 + (row % 2) * 0.3) * 0.72, 0.16 + row * 0.27, 1.25]} s={[0.32, 0.36, 0.42]} r={[0, 0, Math.PI / 2]} />))}
    {[-1, 1].flatMap((sd) => [0, 1, 2, 3, 4, 5, 6].flatMap((row) => [0, 1].map((j) => <Part key={`s${sd}${row}${j}`} g="capsule" c="#9a8860" p={[sd * 2.05, 0.16 + row * 0.27, 0.75 - j * 0.9]} s={[0.36, 0.5, 0.34]} r={[Math.PI / 2, 0, 0]} />)))}
    <Part g="box" c="#6a4426" e={live ? '#4a2208' : undefined} p={[0, 1, -0.9]} s={[4, 2, 0.3]} />
    {Array.from({length: 9}).map((_, j) => <Part key={`l${j}`} g="cyl" c={j % 2 ? '#5f4329' : '#6b4d30'} p={[-2.1 + j * 0.525, 2.02, 0.35]} s={[0.17, 2.7, 0.17]} r={[Math.PI / 2, 0, 0]} />)}
    <Part g="sphere" c="#5c5a30" p={[0, 2.1, 0.1]} s={[2.5, 0.62, 1.35]} />
    {[-1.3, -0.2, 1.1].map((x, j) => <Part key={`v${j}`} g="sphere" c={j % 2 ? '#4f7a34' : '#5d8a3c'} p={[x, 2.62 - Math.abs(x) * 0.1, 0.3]} s={[0.5, 0.25, 0.4]} />)}
    {live ? [-0.75, 0.7].map((x, j) => <group key={j} position={[x, -0.02, 0.1]}><Figure style={{...CREW, weapon: j ? 'rifle' : 'lmg'} as any} action="kneel_aim" t={t} ph={j * 2.2 + i} seed={950 + i * 7 + j} silhouette wobble={false} /></group>) : <Smoke at={[0, 1.1]} s={0.8} t={t} />}
    {live && ((t * 9) % 1) < 0.45 && <><Part g="sphere" c="#ffe2a0" e="#ffb040" p={[-0.9, 1.52, 1.7]} s={[0.16, 0.16, 0.32]} shadow={false} /><pointLight color="#ffb060" intensity={22} distance={9} position={[-0.9, 1.5, 2.1]} /></>}
  </group>;
};
/** hand grenade: flies from `at` to `to`, landing and exploding at second `delay` */
const Grenade: React.FC<{p: Prop; t: number}> = ({p, t}) => {
  const land = p.delay ?? 0.9, fl = 0.76, u = (t - land + fl) / fl, to = p.to ?? p.at, d = Math.hypot(to[0] - p.at[0], to[1] - p.at[1]);
  if (u < 0) return null;
  if (u >= 1) return <Mortar at={to} s={p.s ?? 0.7} t={t - land} />;
  return <Part g="sphere" c="#3c4a2a" p={[p.at[0] + (to[0] - p.at[0]) * u, 2.2 - 1.5 * u + Math.sin(Math.PI * u) * (0.8 + d * 0.16), p.at[1] + (to[1] - p.at[1]) * u]} s={[0.085, 0.11, 0.085]} r={[u * 14, 0, u * 9]} />;
};
const Cathedral: React.FC<{at: [number, number]; s?: number}> = ({at, s = 1}) => (
  <group position={[at[0], 0, at[1]]} scale={s}>
    {([[-3, '#d8262b'], [0, '#2f7a5a'], [3, '#2446a8'], [-1.5, '#d4a62a'], [1.5, '#d8262b']] as const).map(([x, col], i) => (
      <group key={i} position={[x, 0, i > 2 ? 2 : 0]}>
        <Part g="cyl" c="#e7d6b8" p={[0, 4, 0]} s={[1, 8 + (i % 2) * 2, 1]} />
        <Part g="sphere" c={col} p={[0, 9 + (i % 2) * 2, 0]} s={[1.4, 1.8, 1.4]} />
        <Part g="cone" c="#d4a62a" p={[0, 11 + (i % 2) * 2, 0]} s={[0.2, 1.2, 0.2]} />
      </group>))}
  </group>
);
/** Dirt kicked up by incoming fire: repeats every ~1.3 s. */
const Burst: React.FC<{at: [number, number]; s: number; t: number; seed: number; water?: boolean}> = ({at, s, t, seed, water}) => {
  const life = (t * 0.75 + random(`burst${seed}`)) % 1;
  if (life > 0.75) return null;
  const k = life / 0.75;
  if (water) return <group position={[at[0], 0, at[1]]} scale={s}>
    <Part g="cyl" c="#dfeef0" o={Math.round(0.8 * (1 - k) * 20) / 20 + 0.001} p={[0, 1.5 * Math.sin(Math.PI * Math.min(1, k * 1.1)), 0]} s={[0.28 + k * 0.25, 3 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + 0.01, 0.28 + k * 0.25]} shadow={false} />
    {Array.from({length: 12}).map((_, j) => {
      const a = (j / 12) * Math.PI * 2 + seed, v = 0.7 + random(`bv${seed}${j}`) * 0.8;
      return <Part key={j} g="sphere" c="#eef7f8" p={[Math.cos(a) * k * 1.1 * v, Math.max(0.03, 5.5 * v * k - 6 * k * k), Math.sin(a) * k * 1.1 * v]} s={0.13 * (1 - k * 0.5)} shadow={false} />;
    })}
    <Part g="cyl" c="#dfeef0" o={Math.round(0.5 * (1 - k) * 20) / 20 + 0.001} p={[0, 0.08, 0]} s={[0.4 + k * 1.8, 0.02, 0.4 + k * 1.8]} shadow={false} />
  </group>;
  return <group position={[at[0], 0, at[1]]} scale={s}>
    {k < 0.15 && <Part g="sphere" c="#ffd27a" e="#ff9a3a" p={[0, 0.2, 0]} s={0.35 * (1 - k * 4)} shadow={false} />}
    {Array.from({length: 9}).map((_, j) => {
      const a = (j / 9) * Math.PI * 2 + seed, v = 0.8 + random(`bv${seed}${j}`) * 0.8;
      return <Part key={j} g="sphere" c="#5a4028" p={[Math.cos(a) * k * 1.2 * v, Math.max(0.05, (3.2 * v * k - 4.5 * k * k)), Math.sin(a) * k * 1.2 * v]} s={0.09 * (1 - k * 0.6)} />;
    })}
    <Part g="sphere" c="#a08a6a" o={Math.round(0.45 * (1 - k) * 20) / 20 + 0.001} p={[0, 0.5 + k, 0]} s={0.4 + k * 1.3} shadow={false} />
  </group>;
};
/** One big mortar impact, `delay` seconds into the scene. */
const Mortar: React.FC<{at: [number, number]; s: number; t: number}> = ({at, s, t}) => {
  if (t < 0) return null;
  const k = Math.min(1, t / 2.2);
  return <group position={[at[0], 0, at[1]]} scale={s}>
    {k < 0.12 && <pointLight color="#ffb060" intensity={120 * (1 - k * 8)} distance={25} position={[0, 1.5, 0]} />}
    {k < 0.3 && <Part g="sphere" c="#ffcf6a" e="#ff7a1a" p={[0, 0.8, 0]} s={0.5 + k * 6} o={Math.round((1 - k / 0.3) * 20) / 20 + 0.001} shadow={false} />}
    {Array.from({length: 14}).map((_, j) => {
      const a = (j / 14) * Math.PI * 2, v = 0.7 + random(`mv${j}`) * 0.9;
      return <Part key={j} g="sphere" c="#4a3624" p={[Math.cos(a) * k * 3 * v, Math.max(0.05, 6 * v * k - 7 * k * k), Math.sin(a) * k * 3 * v]} s={0.14 * (1 - k * 0.5)} />;
    })}
    {[0, 1, 2, 3].map((j) => <Part key={`d${j}`} g="sphere" c="#8c7a62" o={Math.round(0.55 * (1 - k * 0.7) * 20) / 20}
      p={[Math.sin(j * 2) * k * 1.5, 0.8 + k * (2 + j), Math.cos(j * 2) * k * 1.2]} s={0.6 + k * (2.5 + j * 0.4)} shadow={false} />)}
  </group>;
};
/** River craft with a silhouetted crew on board. facing 0 = bow towards the camera; `move` like a group; `sink` = second at which it is hit, lists and goes down. */
/** hull outline seen from above (pointed bow towards +z), extruded upwards and flared a little */
function hullGeometry(L: number, W: number, H: number, F = H) {   // F: height the flare is measured over (a stripe passes its hull's height to follow it)
  const sh = new THREE.Shape(), w = W / 2, b = L / 2; sh.moveTo(-w * 0.85, b); sh.lineTo(w * 0.85, b); sh.lineTo(w, b - L * 0.1); sh.lineTo(w, -b * 0.35); sh.quadraticCurveTo(w * 0.85, -b * 0.8, 0, -b * 1.08); sh.quadraticCurveTo(-w * 0.85, -b * 0.8, -w, -b * 0.35); sh.lineTo(-w, b - L * 0.1); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: H, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 14}); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {const k = 0.78 + 0.22 * Math.max(0, Math.min(1, p.getY(i) / F)), z = p.getZ(i); p.setX(i, p.getX(i) * k); p.setZ(i, z * (z > 0 ? 0.88 + 0.12 * k : 1)); if (z > b * 0.5) p.setY(i, p.getY(i) + (p.getY(i) > F * 0.5 ? (z - b * 0.5) * 0.12 : 0));}
  g.computeVertexNormals(); return g;
}
const CREW = {...catalog.styleDefaults, ...(catalog.presets as any).ww2_soldier, hat: 'helmet', weapon: 'rifle'};
const Boat: React.FC<{p: Prop; t: number; prog: number; i: number}> = ({p, t, prog, i}) => {
  const big = p.type === 'launch', s = p.s ?? 1, hit = p.sink === undefined ? -1 : t - p.sink, k = Math.max(0, Math.min(1, hit / 3.2)), side = i % 2 ? 1 : -1;
  const x = p.at[0] + (p.move?.[0] ?? 0) * prog, z = p.at[1] + (p.move?.[1] ?? 0) * prog, moving = !!p.move && hit < 0;
  const L = big ? 11 : 5, W = big ? 3.2 : 1.7, H = big ? 1.5 : 0.85, hull = big ? '#4a5650' : '#3f4a44', dark = '#2b322e';
  const geom = React.useMemo(() => hullGeometry(L, W, H), [L, W, H]), stripe = React.useMemo(() => hullGeometry(L * 1.005, W * 1.02, 0.28), [L, W]);
  const crew: [number, number, number, string][] = big ? [[-0.8, H, 4.1, 'aim'], [0.8, H, 3.6, 'aim'], [-0.9, H + 2.3, 1, 'kneel_aim'], [0.9, H + 2.3, 0.4, 'kneel_aim'], [0, H + 2.3, -1.8, 'point']]
    : [[0, H - 0.25, 1.1, 'kneel_aim'], [-0.4, H - 0.25, -0.5, 'aim'], [0.45, H - 0.25, -1.4, 'crouch']];
  return <>
    <group position={[x, 0, z]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      <group position={[0, Math.sin(t * 1.7 + i) * 0.06 - k * k * (big ? 5.5 : 3.2), 0]} rotation={[(moving && !big ? -0.07 : -0.01) + Math.sin(t * 1.3 + i) * 0.015 + k * 0.45, 0, Math.sin(t * 1.1 + i * 2) * 0.025 + side * k * 0.6]}>
        <mesh geometry={geom} material={mat(hull)} position={[0, -0.1, 0]} castShadow receiveShadow />
        <mesh geometry={stripe} material={mat('#8a3a2a')} position={[0, -0.08, 0]} scale={[0.84, 1, 1]} />
        <Part g="box" c="#7a6a4c" p={[0, H, -L * 0.14]} s={[W * 0.88, 0.1, L * 0.66]} />
        {[-1, 1].map((sd) => <Part key={sd} g="box" c={dark} p={[sd * W * 0.47, H + 0.1, -L * 0.12]} s={[0.1, 0.24, L * 0.56]} />)}
        {big ? <>
          <Part g="box" c="#c9c2a8" p={[0, H + 1.05, -1]} s={[W * 0.78, 2.1, 5.2]} />
          <Part g="box" c="#5a6650" p={[0, H + 2.2, -1]} s={[W * 0.9, 0.2, 5.8]} />
          {[-1, 1].flatMap((sd) => [-2.6, -1.4, -0.2, 1].map((zz) => <Part key={`${sd}${zz}`} g="box" c="#20262a" p={[sd * W * 0.39, H + 1.3, zz - 0.2]} s={[0.06, 0.6, 0.7]} />))}
          <Part g="box" c="#20262a" p={[0, H + 1.4, 1.6]} s={[W * 0.5, 0.6, 0.06]} />
          <Part g="cyl" c={dark} p={[0, H + 3, -2.9]} s={[0.3, 1.6, 0.3]} />
        </> : <>
          <Part g="box" c="#20262a" p={[0, H + 0.3, 0.25]} s={[W * 0.8, 0.5, 0.08]} r={[-0.35, 0, 0]} />
          <Part g="box" c={dark} p={[0, H + 0.1, -2.5]} s={[0.5, 0.9, 0.5]} />
        </>}
        {crew.map(([cx, cy, cz, act], j) => k < 0.85 && <group key={j} position={[cx, cy, cz]}><Figure style={CREW} action={hit > 0.15 ? 'shocked' : act} t={t} ph={j * 1.7 + i} seed={900 + i * 10 + j} silhouette wobble={false} /></group>)}
        {hit > 0 && <group position={[0, H, 0]}><Fire at={[0, big ? 2.6 : -0.5]} s={(big ? 1.6 : 1.1) * (1 - k * 0.5)} t={t} /></group>}
      </group>
      {moving && [-1, 1].flatMap((sd) => [0, 1, 2, 3, 4].map((j) => <Part key={`w${sd}${j}`} g="sphere" c="#e6f1f1" o={Math.round((0.75 - j * 0.13) * 20) / 20} p={[sd * (W * 0.5 + j * 0.42), 0.08, L * 0.36 - j * L * 0.24 + Math.sin(t * 9 + j) * 0.1]} s={[0.22 + j * 0.09, 0.09, 0.75 + j * 0.12]} r={[0, sd * 0.3, 0]} shadow={false} />))}
    </group>
    {hit > 0 && <><Smoke at={[x, z]} s={big ? 1.6 : 1.1} t={t} /><Mortar at={[x, z]} s={big ? 1.3 : 0.9} t={hit} /></>}
  </>;
};
/** Converted tug used as a gunboat: 40 mm gun on the foredeck, wheelhouse, funnel, open aft deck. facing 0 = bow to the camera.
 *  Figures stand on it with y = 1.55; aft deck is 2.6-5.6 behind the centre. `sink` = second it is hit, burns and settles. */
const Gunboat: React.FC<{p: Prop; t: number; prog: number; i: number}> = ({p, t, prog, i}) => {
  const L = 13, W = 3.7, H = 1.5, hit = p.sink === undefined ? -1 : t - p.sink, k = Math.max(0, Math.min(1, hit / 6)), moving = !!p.move && hit < 0;
  const geom = React.useMemo(() => hullGeometry(L, W, H), []), stripe = React.useMemo(() => hullGeometry(L, W, 0.34, H), []);
  const grey = '#77838a', dk = '#3a4348', gun = (z: number, y: number, dir: number, s: number) => <group position={[0, y, z]} rotation={[0, dir, 0]} scale={s}>
    <Part g="cyl" c={dk} p={[0, 0.15, 0]} s={[0.75, 0.3, 0.75]} /><Part g="box" c="#56636a" p={[0, 0.65, 0]} s={[0.6, 0.8, 0.7]} />
    {[-1, 1].map((sd) => <Part key={sd} g="box" c={grey} p={[sd * 0.42, 0.95, 0.42]} s={[0.55, 0.95, 0.07]} r={[-0.15, sd * 0.25, 0]} />)}
    <group position={[0, 1.05, 0.2]} rotation={[-0.35, 0, 0]}><Part g="cyl" c="#2b3135" p={[0, 0, 1.15]} s={[0.07, 2.3, 0.07]} r={[Math.PI / 2, 0, 0]} /><Part g="cyl" c="#2b3135" p={[0, 0, 2.3]} s={[0.12, 0.28, 0.12]} r={[Math.PI / 2, 0, 0]} /><Part g="box" c="#2b3135" p={[0, 0, -0.1]} s={[0.24, 0.28, 0.8]} /></group></group>;
  return <group position={[p.at[0] + (p.move?.[0] ?? 0) * prog, 0, p.at[1] + (p.move?.[1] ?? 0) * prog]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={p.s ?? 1}>
    <group position={[0, Math.sin(t * 1.4 + i) * 0.02 - k * k * 1.5, 0]} rotation={[-k * 0.1, 0, Math.sin(t * 1.1 + i) * 0.006 + k * 0.2]}>
      <mesh geometry={geom} material={mat(grey)} position={[0, -0.02, 0]} castShadow receiveShadow />
      <mesh geometry={stripe} material={mat('#7a3328')} position={[0, 0.02, 0]} scale={[1.015, 1, 1.006]} />
      <Part g="box" c="#6a5c46" p={[0, H, -1.7]} s={[W * 0.9, 0.1, L * 0.64]} />
      {[-1, 1].flatMap((sd) => [0, 1, 2, 3, 4, 5].map((j) => <Part key={`r${sd}${j}`} g="cyl" c={dk} p={[sd * W * 0.47, H + 0.36, 2.2 - j * 1.35]} s={[0.03, 0.7, 0.03]} />))}
      {[-1, 1].flatMap((sd) => [0.38, 0.7].map((y) => <Part key={`rl${sd}${y}`} g="cyl" c={dk} p={[sd * W * 0.47, H + y, -1.2]} s={[0.022, 6.8, 0.022]} r={[Math.PI / 2, 0, 0]} />))}
      {[-1, 1].flatMap((sd) => [0, 1, 2].map((j) => <Part key={`ty${sd}${j}`} g="sphere" c="#23272a" p={[sd * W * 0.5, 0.85, 1.6 - j * 2.4]} s={[0.14, 0.36, 0.36]} />))}
      <Part g="box" c="#8d989d" p={[0, H + 1.1, 0.3]} s={[2.2, 2.2, 2.3]} /><Part g="box" c={dk} p={[0, H + 2.26, 0.3]} s={[2.5, 0.14, 2.7]} />
      {[-0.68, 0, 0.68].map((x) => <Part key={x} g="box" c="#1d262b" p={[x, H + 1.55, 1.46]} s={[0.52, 0.55, 0.05]} />)}
      {[-1, 1].flatMap((sd) => [-0.25, 0.75].map((z) => <Part key={`w${sd}${z}`} g="box" c="#1d262b" p={[sd * 1.11, H + 1.55, z]} s={[0.05, 0.55, 0.6]} />))}
      <Part g="cyl" c="#56636a" p={[0, H + 1.1, -1.75]} s={[0.42, 2.2, 0.42]} /><Part g="cyl" c="#23272a" p={[0, H + 2.1, -1.75]} s={[0.45, 0.35, 0.45]} />
      <Part g="cyl" c={dk} p={[0, H + 3.5, 0.1]} s={[0.05, 2.6, 0.05]} /><Part g="cyl" c={dk} p={[0, H + 4, 0.1]} s={[0.03, 1.3, 0.03]} r={[0, 0, Math.PI / 2]} />
      <group position={[0, H + 4.35, 0]} rotation={[0, Math.sin(t * 3) * 0.12, 0]}><Part g="box" c="#006a4e" p={[0, 0, -0.75]} s={[0.04, 0.78, 1.3]} /><Part g="cyl" c="#f42a41" p={[0, 0, -0.72]} s={[0.25, 0.06, 0.25]} r={[0, 0, Math.PI / 2]} /><Part g="sphere" c="#e8b53a" p={[0, 0, -0.72]} s={[0.05, 0.15, 0.1]} /></group>
      {gun(3.4, H + 0.05, 0, 1)}
      {hit > 0 && [[0, -2.4, 1.3], [0.7, -3.6, 0.9], [-0.6, 0.4, 1]].map(([x, z, s], j) => <group key={j} position={[0, H, 0]}><Fire at={[x, z]} s={s} t={t + j} /></group>)}
    </group>
    {moving && [-1, 1].flatMap((sd) => [0, 1, 2, 3, 4, 5].map((j) => <Part key={`w${sd}${j}`} g="sphere" c="#e6efe9" o={Math.round((0.6 - j * 0.09) * 20) / 20} p={[sd * (W * 0.34 + j * 0.34), 0.3, L * 0.42 - j * 2.3 + Math.sin(t * 9 + j) * 0.1]} s={[0.1 + j * 0.03, 0.05, 1.35]} r={[0, sd * 0.16, 0]} shadow={false} />))}
    {hit > 0 && <><Smoke at={[0, -2]} s={2} t={t} /></>}
  </group>;
};
/** Small swept-wing jet fighter. Flies from `at` by `move` over the scene at height y (default 9); nose follows the direction of flight. */
const Jet: React.FC<{p: Prop; t: number; prog: number}> = ({p, t, prog}) => {
  const [dx, dz] = p.move ?? [0, 0], c = '#a9b2b5', d = '#7f8a8e', disc = (x: number, y: number, z: number, up: number) => <group key={`${x}${y}`} position={[x, y, z]}>
    {['#2f8a3c', '#f4f2ea', '#f08a2c'].map((col, j) => <Part key={j} g="cyl" c={col} p={[0, up * 0.012 * j, 0]} s={[0.3 - j * 0.1, 0.02, 0.3 - j * 0.1]} shadow={false} />)}</group>;
  return <group position={[p.at[0] + dx * prog, 0, p.at[1] + dz * prog]} rotation={[0, dx || dz ? Math.atan2(dx, dz) : ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={p.s ?? 1}>
    <group rotation={[0.06, 0, Math.sin(t * 1.6 + p.at[0]) * 0.12]}>
      <Part g="sphere" c={c} p={[0, 0, 0.2]} s={[0.46, 0.5, 2.9]} /><Part g="cyl" c={d} p={[0, 0, -2.3]} s={[0.34, 0.9, 0.34]} r={[Math.PI / 2, 0, 0]} /><Part g="sphere" c="#ff9a3a" e="#ff7a1a" p={[0, 0, -2.8]} s={[0.24, 0.24, 0.35 + 0.08 * Math.sin(t * 40)]} shadow={false} />
      <Part g="sphere" c="#22343e" p={[0, 0.38, 1.35]} s={[0.25, 0.26, 0.7]} />
      {[-1, 1].map((sd) => <React.Fragment key={sd}><Part g="box" c={c} p={[sd * 1.35, 0.1, -0.45]} s={[2.3, 0.07, 1.15]} r={[0, sd * 0.55, sd * -0.05]} /><Part g="box" c={c} p={[sd * 0.65, 0.12, -2.25]} s={[1.05, 0.06, 0.55]} r={[0, sd * 0.5, 0]} />
        <Part g="sphere" c={d} p={[sd * 0.45, 0.02, 0.75]} s={[0.2, 0.3, 0.6]} /><Part g="capsule" c={d} p={[sd * 1.25, -0.25, -0.2]} s={[0.17, 0.5, 0.17]} r={[Math.PI / 2, 0, 0]} />{disc(sd * 1.8, 0.05, -0.75, -1)}</React.Fragment>)}
      <Part g="box" c={c} p={[0, 0.75, -2.15]} s={[0.07, 1, 0.8]} r={[-0.5, 0, 0]} />
    </group></group>;
};
const PropView: React.FC<{p: Prop; t: number; flag: string[]; i: number; prog: number; script?: VideoScript}> = ({p, t, flag, i, prog, script}) => {
  const at = p.at, s = p.s ?? 1;
  switch (p.type) {
    case 'fire': return <Fire at={at} s={s} t={t} />;
    case 'smoke': return <Smoke at={at} s={s} t={t} />;
    case 'hut': return <Hut at={at} s={s} facing={p.facing} />;
    case 'tent': return <Tent at={at} s={s} />;
    case 'cannon': return <Cannon at={at} facing={p.facing} t={t} />;
    case 'flag': return <Flag at={at} s={s} colors={flag} t={t} facing={p.facing} />;
    case 'tree': return <Tree at={at} s={s} />;
    case 'palm': return <Palm at={at} s={s} seed={i} />;
    case 'rock': return <Part g="sphere" c="#8d8a80" p={[at[0], 0.2 * s, at[1]]} s={[1.1 * s, 0.7 * s, 0.9 * s]} />;
    case 'cathedral': return <Cathedral at={at} s={s} />;
    case 'pyramid': return <Part g="roof" c="#d9b87a" p={[at[0], 5 * s, at[1]]} s={[9 * s, 10 * s, 9 * s]} r={[0, Math.PI / 4, 0]} />;
    case 'table': return <group position={[at[0], 0, at[1]]} scale={s}>
      <Part g="box" c="#7a4a2a" p={[0, 1.0, 0]} s={[2.2, 0.12, 1.2]} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => <Part key={`${x}${z}`} g="box" c="#5a3a22" p={[x * 0.95, 0.5, z * 0.45]} s={[0.12, 1, 0.12]} />)}
      <Part g="box" c="#efe2c0" p={[0.2, 1.08, 0]} s={[0.9, 0.02, 0.6]} r={[0, 0.2, 0]} />
    </group>;
    case 'bush': return <group position={[at[0], 0, at[1]]} scale={s}>
      {[[0, 0.5, 0, 0.8], [0.6, 0.35, 0.2, 0.55], [-0.55, 0.4, -0.1, 0.6]].map(([x, y, z, r], j) =>
        <Part key={j} g="sphere" c={j % 2 ? '#3d6e2a' : '#4a7f30'} p={[x, y, z]} s={[r, r * 0.85, r]} />)}</group>;
    case 'log': return <Part g="cyl" c="#6b4a2e" p={[at[0], 0.28 * s, at[1]]} s={[0.28 * s, 2.6 * s, 0.28 * s]} r={[0, ((p.facing ?? 0) * Math.PI) / 180, Math.PI / 2]} />;
    case 'sandbags': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      {[0, 1, 2].flatMap((row) => [0, 1, 2, 3].slice(0, 4 - row).map((j) => <Part key={`${row}${j}`} g="capsule" c="#b3a27a"
        p={[(j - (3 - row) / 2) * 0.62, 0.15 + row * 0.26, 0]} s={[0.3, 0.32, 0.36]} r={[0, 0, Math.PI / 2]} />))}</group>;
    case 'rifle': return <group position={[at[0], 0.06, at[1]]} rotation={[Math.PI / 2, 0, ((p.facing ?? 0) * Math.PI) / 180]} scale={s}>
      <Part g="box" c="#6b3f1f" p={[0, -0.2, 0]} s={[0.07, 0.6, 0.1]} /><Part g="cyl" c="#3a3d42" p={[0, -0.9, 0]} s={[0.03, 1.0, 0.03]} /></group>;
    case 'burst': return <Burst at={at} s={s} t={t} seed={i} />;
    case 'splash': return <Burst at={at} s={s} t={t} seed={i} water />;
    case 'speedboat': case 'launch': return <Boat p={p} t={t} prog={prog} i={i} />;
    case 'grave': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      <Part g="sphere" c="#7a5a3a" p={[0, 0.05, 0]} s={[0.62, 0.36, 1.25]} />
      {[-1, 1].flatMap((sd) => [0, 1, 2, 3, 4].map((j) => <Part key={`${sd}${j}`} g="cyl" c="#b09a62" p={[sd * 0.85, 0.35, -1.4 + j * 0.7]} s={[0.035, 0.7, 0.035]} />))}
      {[-1, 1].map((sd) => <Part key={sd} g="cyl" c="#a08a55" p={[sd * 0.85, 0.52, 0]} s={[0.028, 2.9, 0.028]} r={[Math.PI / 2, 0, 0]} />)}
      {[0, 1, 2].map((j) => <Part key={`f${j}`} g="sphere" c={['#f2efe2', '#e8b53a', '#f2efe2'][j]} p={[(j - 1) * 0.2, 0.41 - Math.abs(j - 1) * 0.03, 0.35 + (j % 2) * 0.15]} s={0.07} />)}
    </group>;
    case 'mine': return <Mortar at={at} s={s} t={t - (p.delay ?? 0)} />;
    case 'grenade': return <Grenade p={p} t={t} />;
    case 'bunker': return <Bunker p={p} t={t} i={i} />;
    case 'rowboat': {   // wooden country boat (nouka): crescent hull, plank deck; passengers stand or crouch on it with y 0.42
      const bx = at[0] + (p.move?.[0] ?? 0) * prog, bz = at[1] + (p.move?.[1] ?? 0) * prog;
      return <group position={[bx, 0, bz]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
        {Array.from({length: 13}).map((_, j) => {const u = (j - 6) / 6, w = 0.95 * Math.sqrt(Math.max(0.04, 1 - u * u * 0.97)); return <Part key={j} g="box" c={j % 2 ? '#4a3322' : '#553b27'} p={[0, 0.2 + 0.75 * u * u * Math.abs(u), u * 3.1]} s={[w * 1.25, 0.42, 0.62]} r={[-u * Math.abs(u) * 0.5, 0, 0]} />;})}
        <Part g="box" c="#8a6a45" p={[0, 0.4, 0]} s={[0.98, 0.06, 3.3]} />
        {p.move && [-1, 1].flatMap((sd) => [0, 1, 2].map((j) => <Part key={`${sd}${j}`} g="sphere" c="#e6efe9" o={Math.round((0.5 - j * 0.12) * 20) / 20} p={[sd * (0.55 + j * 0.2), 0.3, 1.5 - j * 1.5 + 0.1 * Math.sin(t * 6 + j)]} s={[0.07, 0.04, 0.8]} r={[0, sd * 0.18, 0]} shadow={false} />))}
      </group>;}
    case 'checkpoint': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      <Part g="box" c="#7d7a68" p={[-2.6, 1.2, 0]} s={[1.7, 2.4, 1.7]} /><Part g="box" c="#4b4a40" p={[-2.6, 2.5, 0]} s={[2.1, 0.2, 2.1]} /><Part g="box" c="#ffdf9a" e="#d89a3a" p={[-2.6, 1.5, 0.87]} s={[0.7, 0.6, 0.05]} shadow={false} />
      <Part g="box" c="#4a4f52" p={[-1.5, 0.6, 0.4]} s={[0.22, 1.2, 0.22]} />{Array.from({length: 8}).map((_, j) => <Part key={j} g="cyl" c={j % 2 ? '#e9e4d6' : '#b3252a'} p={[-1.2 + j * 0.55, 1.05, 0.4]} s={[0.06, 0.55, 0.06]} r={[0, 0, Math.PI / 2]} />)}
      {Array.from({length: 9}).flatMap((_, j) => [-1, 1].map((sd) => <React.Fragment key={`${j}${sd}`}><Part g="cyl" c="#4a3a2a" p={[sd * (3.9 + j * 1.5), 0.7, 0.3]} s={[0.05, 1.4, 0.05]} />{[0.4, 0.8, 1.2].map((y) => <Part key={y} g="cyl" c="#70757a" p={[sd * (4.6 + j * 1.5), y, 0.3]} s={[0.014, 1.5, 0.014]} r={[0, 0, Math.PI / 2]} shadow={false} />)}</React.Fragment>))}</group>;
    case 'searchlight': {const a = ((p.facing ?? 0) * Math.PI) / 180 + Math.sin(t * 0.9 + i * 2) * 0.55;   // tower lamp sweeping the ground in front of it
      return <group position={[at[0], 0, at[1]]} scale={s}>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => <Part key={`${x}${z}`} g="cyl" c="#3e362b" p={[x * 0.6, 2, z * 0.6]} s={[0.07, 4, 0.07]} />)}<Part g="box" c="#4a4234" p={[0, 4.05, 0]} s={[1.7, 0.14, 1.7]} /><Part g="box" c="#5a5242" p={[0, 5.9, 0]} s={[1.9, 0.14, 1.9]} />
        <group position={[0, 4.7, 0]} rotation={[0, a, 0]}><group rotation={[0.33, 0, 0]}><Part g="cyl" c="#2f3336" p={[0, 0, 0.55]} s={[0.34, 0.5, 0.34]} r={[Math.PI / 2, 0, 0]} /><Part g="sphere" c="#fff6d8" e="#ffe9a8" p={[0, 0, 0.82]} s={[0.3, 0.3, 0.1]} shadow={false} />
          {[0, 1, 2].map((j) => <mesh key={j} position={[0, 0, 7.8]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[2.1 - j * 0.55, 14, 28, 1, true]} /><meshBasicMaterial color="#fff0c0" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
          <spotLight color="#fff0c8" intensity={260} distance={26} angle={0.17} penumbra={0.5} position={[0, 0, 0.9]}><object3D attach="target" position={[0, 0, 12]} /></spotLight></group></group></group>;}
    case 'house': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>   {/* two-storey brick town house with a flat roof to stand on (y 4.6) */}
      <Part g="box" c={i % 2 ? '#c2a37c' : '#b88f74'} p={[0, 2.3, 0]} s={[5, 4.6, 4]} /><Part g="box" c="#8f7156" p={[0, 2.35, 2.02]} s={[5.1, 0.16, 0.12]} /><Part g="box" c="#9c7c60" p={[0, 4.85, 1.95]} s={[5.1, 0.6, 0.2]} />{[-1, 1].map((sd) => <Part key={sd} g="box" c="#9c7c60" p={[sd * 2.45, 4.85, 0]} s={[0.2, 0.6, 4]} />)}
      {[-1.6, 0, 1.6].flatMap((x) => [1.15, 3.4].map((y) => (y < 2 && x === 0) ? <Part key={`${x}${y}`} g="box" c="#3f2c1f" p={[0, 0.95, 2.02]} s={[0.95, 1.9, 0.08]} /> : <React.Fragment key={`${x}${y}`}><Part g="box" c="#22282c" p={[x, y, 2.02]} s={[0.8, 1.05, 0.06]} />{[-1, 1].map((sd) => <Part key={sd} g="box" c="#4a6a58" p={[x + sd * 0.55, y, 2.08]} s={[0.3, 1.05, 0.06]} />)}</React.Fragment>))}</group>;
    case 'mosque': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>   {/* Sultanate-period stone mosque: five arched doors, rows of low domes, corner towers */}
      <Part g="box" c="#7b7468" p={[0, 1.9, 0]} s={[11, 3.8, 6]} /><Part g="box" c="#8a8275" p={[0, 3.85, 0]} s={[11.3, 0.24, 6.3]} />
      {[-4, -2, 0, 2, 4].map((x) => <React.Fragment key={x}><Part g="box" c="#2c2823" p={[x, 1.1, 3.02]} s={[1.05, 2.2, 0.08]} /><Part g="cyl" c="#2c2823" p={[x, 2.2, 3.02]} s={[0.525, 0.08, 0.6]} r={[Math.PI / 2, 0, 0]} /><Part g="box" c="#958c7d" p={[x + 1, 1.8, 3.05]} s={[0.2, 3.3, 0.1]} />{[-1.8, 0, 1.8].map((z) => <Part key={z} g="sphere" c="#8f8778" p={[x, 3.9, z]} s={[0.88, 0.85, 0.82]} />)}</React.Fragment>)}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => <React.Fragment key={`${x}${z}`}><Part g="cyl" c="#857c6e" p={[x * 5.5, 2.1, z * 3]} s={[0.5, 4.2, 0.5]} /><Part g="sphere" c="#8f8778" p={[x * 5.5, 4.2, z * 3]} s={[0.55, 0.4, 0.55]} /></React.Fragment>)}</group>;
    case 'trench': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      <Part g="cyl" c="#2c2118" p={[0, 0.03, 0]} s={[1.25, 0.05, 0.85]} shadow={false} />
      {Array.from({length: 15}).map((_, j) => {const a = (j / 15) * Math.PI * 2, q = random(`tr${i}${j}`), back = Math.sin(a) < -0.5 ? 0.6 : 1;   // spoil heaped round the pit, lower at the back (-z)
        return <Part key={j} g="sphere" c={['#5e4730', '#6b5238', '#54402b'][j % 3]} p={[Math.cos(a) * 1.4, 0.06, Math.sin(a) * 1]} s={[0.42 + q * 0.14, (0.34 + q * 0.14) * back, 0.36 + q * 0.1]} />;})}
    </group>;
    case 'ring': return <group position={[at[0], 0, at[1]]} scale={s}>
      <Part g="box" c="#4a3a2c" p={[0, 0.22, 0]} s={[6.6, 0.44, 6.6]} /><Part g="box" c="#d9d2bf" p={[0, 0.46, 0]} s={[6.7, 0.08, 6.7]} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], j) => <React.Fragment key={j}><Part g="cyl" c="#3a3f42" p={[x * 3, 1.25, z * 3]} s={[0.07, 1.7, 0.07]} /><Part g="box" c={j % 3 ? '#b3252a' : '#1f5a3c'} p={[x * 2.9, 1.3, z * 2.9]} s={[0.2, 1.3, 0.2]} /></React.Fragment>)}
      {[0.95, 1.4, 1.85].flatMap((y, j) => [-1, 1].flatMap((sd) => [<Part key={`a${y}${sd}`} g="cyl" c={j === 1 ? '#b3252a' : '#efe9dc'} p={[0, y, sd * 3]} s={[0.03, 6, 0.03]} r={[0, 0, Math.PI / 2]} />, <Part key={`b${y}${sd}`} g="cyl" c={j === 1 ? '#b3252a' : '#efe9dc'} p={[sd * 3, y, 0]} s={[0.03, 6, 0.03]} r={[Math.PI / 2, 0, 0]} />]))}
    </group>;
    case 'rails': return <group position={[at[0], 0, at[1]]} rotation={[0, ((p.facing ?? 0) * Math.PI) / 180, 0]} scale={s}>
      <Part g="box" c="#6a5a40" p={[0, 0.35, 0]} s={[90, 0.8, 4.2]} /><Part g="box" c="#807462" p={[0, 0.78, 0]} s={[90, 0.14, 2.6]} />
      {Array.from({length: 75}).map((_, j) => <Part key={j} g="box" c="#4a3524" p={[-44 + j * 1.2, 0.88, 0]} s={[0.34, 0.1, 2.1]} shadow={false} />)}
      {[-0.65, 0.65].map((z) => <Part key={z} g="box" c="#8a8d8f" p={[0, 0.98, z]} s={[90, 0.12, 0.08]} />)}</group>;
    case 'pot': return <group position={[at[0], 0, at[1]]} scale={s}>
      <Part g="cyl" c="#a9adb0" p={[0, 0.2, 0]} s={[0.26, 0.36, 0.26]} /><Part g="cyl" c="#c3c7c9" p={[0, 0.39, 0]} s={[0.3, 0.04, 0.3]} /><Part g="sphere" c="#f4efe2" p={[0, 0.4, 0]} s={[0.25, 0.12, 0.25]} />
      <Part g="cyl" c="#b9bdbf" p={[0.55, 0.05, 0.2]} s={[0.22, 0.04, 0.22]} /><Part g="sphere" c="#f4efe2" p={[0.55, 0.08, 0.2]} s={[0.15, 0.08, 0.15]} /></group>;
    case 't33': case 'sabre': case 'car': case 'tower': case 'radar': return script ? <FlightProp p={p} t={t} prog={prog} script={script} /> : null;
    case 'coffin': return <Coffin at={at} s={s} facing={p.facing} colors={flag} />;
    case 'gunboat': return <Gunboat p={p} t={t} prog={prog} i={i} />;
    case 'jet': return <Jet p={p} t={t} prog={prog} />;
    case 'bomb': {const d = p.delay ?? 1, k = (d - t) / 0.9; return <>
      {k > 0 && k < 1 && <group position={[at[0] + k * 2.5, 12 * k * k + 0.3 * k, at[1] - k * 1.5]} rotation={[0, 0, -0.35 * k]} scale={s}><Part g="capsule" c="#33383a" p={[0, 0, 0]} s={[0.3, 0.55, 0.3]} /><Part g="box" c="#33383a" p={[0, 0.65, 0]} s={[0.55, 0.3, 0.05]} /><Part g="box" c="#33383a" p={[0, 0.65, 0]} s={[0.05, 0.3, 0.55]} /></group>}
      <Mortar at={at} s={s} t={t - d} /></>;}
    case 'mortar': return <Mortar at={at} s={s} t={t - (p.delay ?? 0)} />;
    case 'pedestal': return <group position={[at[0], 0, at[1]]}>
      <Part g="cyl" c="#e8dcc6" p={[0, 0.6 * s, 0]} s={[1.1, 1.2 * s, 1.1]} />
      <Part g="cyl" c="#d4c4a8" p={[0, 1.2 * s, 0]} s={[1.25, 0.12, 1.25]} /></group>;
    default: return null;
  }
};

// ---------- sets ----------
function scatter(seed: string, n: number, keepOut: (x: number, z: number) => boolean) {
  const out: [number, number, number][] = [];
  for (let i = 0; out.length < n && i < n * 6; i++) {
    const x = (random(`${seed}x${i}`) - 0.5) * 90, z = -random(`${seed}z${i}`) * 80 + 14;
    if (!keepOut(x, z)) out.push([x, z, 0.8 + random(`${seed}s${i}`) * 0.8]);
  }
  return out;
}
const House: React.FC<{x: number; z: number; i: number; burnt?: boolean}> = ({x, z, i, burnt}) => {
  const cols = ['#e9d3a6', '#d8a47a', '#c9d6c2', '#e6c0a8', '#d6c9e6'];
  const h = 3 + random(`h${i}`) * 3, w = 3 + random(`w${i}`) * 1.5, side = Math.sign(x);
  return (
    <group position={[x, 0, z]}>
      <Part g="box" c={burnt ? '#5a4238' : cols[i % cols.length]} p={[0, h / 2, 0]} s={[w, h, 3.6]} />
      <Part g="roof" c={burnt ? '#2e2420' : '#8a3a2a'} p={[0, h + 0.7, 0]} s={[w * 0.78, 1.4, 2.6]} r={[0, Math.PI / 4, 0]} />
      {[0.25, 0.65].map((f) => <Part key={f} g="box" c="#2f2a35" p={[-side * (w / 2 + 0.01), h * f + 0.4, 0]} s={[0.05, 0.8, 0.6]} />)}
    </group>
  );
};
const keepCenter = (x: number, z: number) => Math.abs(x) < 10 && z > -30;

/** Clay water: a sheet displaced by slow travelling swells. */
const Water: React.FC<{t: number; z0: number; z1: number; c?: string}> = ({t, z0, z1, c = '#3d7480'}) => {
  const geom = React.useMemo(() => {const g = new THREE.PlaneGeometry(150, z0 - z1, 130, 80); g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g;}, [z0, z1]);
  const material = React.useMemo(() => new THREE.MeshStandardMaterial({color: c, roughness: 0.32, metalness: 0.1, bumpMap: clayTexture(), bumpScale: 0.5}), [c]);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {const x = pos.getX(i), z = pos.getZ(i), edge = Math.min(1, (z0 - z) / 4);
    pos.setY(i, 0.04 + edge * 0.2 + edge * (0.07 * Math.sin(x * 0.7 + z * 0.35 + t * 1.3) + 0.05 * Math.sin(z * 1.1 - x * 0.25 - t * 1.7)));}
  pos.needsUpdate = true; geom.computeVertexNormals();
  return <mesh geometry={geom} material={material} receiveShadow />;
};
/** Shallow stream running towards +z: travelling swells, drifting light streaks, foam curling round the bank stones. */
const STREAM_Y = 0.13;
const Stream: React.FC<{t: number}> = ({t}) => {
  const geom = React.useMemo(() => {const g = new THREE.PlaneGeometry(2.1, 90, 14, 420); g.rotateX(-Math.PI / 2); g.translate(0, 0, -20); return g;}, []);
  const material = React.useMemo(() => new THREE.MeshStandardMaterial({color: '#5b8a92', roughness: 0.22, metalness: 0.15, bumpMap: clayTexture(), bumpScale: 0.4}), []);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {const x = pos.getX(i), z = pos.getZ(i), q = z - t * 1.5;     // everything moves downstream at 1.5 units/s
    pos.setY(i, STREAM_Y + 0.03 * Math.sin(q * 3.1 + x * 1.7) + 0.022 * Math.sin(q * 5.3 - x * 3.4) + 0.014 * Math.sin(q * 9.7 + x * 5.1 + Math.sin(t * 2)));}
  pos.needsUpdate = true; geom.computeVertexNormals();
  return <>
    <mesh geometry={geom} material={material} receiveShadow />
    {Array.from({length: 70}).map((_, i) => {const sp = 1.2 + random(`sv${i}`) * 0.9, z = ((random(`sz${i}`) * 44 + t * sp) % 44) - 30, x = (random(`sx${i}`) - 0.5) * 1.5 + 0.08 * Math.sin(t * 2 + i), l = 0.16 + random(`sl${i}`) * 0.34;
      return <Part key={i} g="sphere" c={i % 3 ? '#b9dbe2' : '#e6f4f6'} o={i % 3 ? 0.55 : 0.8} p={[x, STREAM_Y + 0.045, z]} s={[0.022 + random(`sw${i}`) * 0.02, 0.008, l]} r={[0, 0.25 * Math.sin(t * 1.7 + i), 0]} shadow={false} />;})}
    {Array.from({length: 40}).map((_, i) => {const sd = i % 2 ? 1 : -1, b = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.9);
      return <Part key={`f${i}`} g="sphere" c="#e9f4f4" o={0.7} p={[sd * (0.78 + random(`fx${i}`) * 0.16), STREAM_Y + 0.03 + b * 0.02, 12 - i * 1.05]} s={[0.035 + b * 0.025, 0.015, 0.12 + b * 0.07]} shadow={false} />;})}
  </>;
};
/** rings, a wake and droplets around someone moving in the stream */
const Wade: React.FC<{x: number; z: number; t: number; dir: number; low: boolean; still: boolean; seed: number; y?: number}> = ({x, z, t, dir, low, still, seed, y = STREAM_Y + 0.05}) => <group position={[x, y, z]} rotation={[0, dir, 0]}>
  {[0, 1, 2].map((i) => {const k = (t * 1.1 + i / 3) % 1, r = (low ? 0.45 : 0.22) + k * 0.75;
    return <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005 * i, low ? 0.55 : 0]}><ringGeometry args={[r, r + 0.035 + 0.03 * (1 - k), 40]} /><meshStandardMaterial color="#e3f2f4" transparent opacity={0.7 * (1 - k)} depthWrite={false} roughness={0.4} /></mesh>;})}
  {!still && Array.from({length: low ? 16 : 10}).map((_, j) => {const k = (t * 1.9 + random(`wd${seed}${j}`)) % 1, a = random(`wa${seed}${j}`) * Math.PI * 2, v = 0.35 + random(`wv${seed}${j}`) * 0.5, sd = j % 2 ? 1 : -1;
    return <Part key={`d${j}`} g="sphere" c="#eef8fa" p={[(low ? sd * 0.42 : 0) + Math.cos(a) * k * v * 0.6, 1.7 * v * k - 1.9 * v * k * k, (low ? 0.75 : 0.1) + Math.sin(a) * k * v * 0.6]} s={0.032 * (1 - k * 0.5)} shadow={false} />;})}
  {low && [-1, 1].flatMap((sd) => [0, 1, 2, 3].map((j) => <Part key={`k${sd}${j}`} g="sphere" c="#e3f2f4" o={Math.round((0.7 - j * 0.15) * 20) / 20} p={[sd * (0.3 + j * 0.13), 0.01, 0.5 - j * 0.5 + 0.05 * Math.sin(t * 8 + j)]} s={[0.05, 0.02, 0.26]} r={[0, sd * -0.25, 0]} shadow={false} />))}
</group>;
const Leafy: React.FC<{x: number; z: number; s: number; i: number}> = ({x, z, s, i}) => <group position={[x, 0, z]} scale={s}>
  <Part g="cyl" c="#5a3e26" p={[0, 1.2, 0]} s={[0.2, 2.4, 0.2]} /><Part g="sphere" c={i % 3 === 0 ? '#3f6f2c' : i % 3 === 1 ? '#4d7f34' : '#56883a'} p={[0, 3.2, 0]} s={[1.7, 1.6, 1.7]} />
  <Part g="sphere" c="#467530" p={[0.8, 2.7, 0.3]} s={[1, 0.9, 1]} /></group>;

const SetView: React.FC<{set: string; burning: boolean; flag: string[]; t: number; scroll?: number}> = ({set, burning, flag, t, scroll}) => {
  switch (set) {
    case 'airbase': case 'sky': case 'badlands': case 'delta': case 'ops': return <FlightSet set={set} t={t} scroll={scroll} />;
    case 'tea':   // hill-country tea garden: clipped bushes in rows, shade trees, a shallow stream down the middle (|x| < 0.8)
      return <>
        <Part g="box" c="#5f4a30" p={[0, 0.01, -20]} s={[3.1, 0.03, 90]} shadow={false} />
        <Stream t={t} />
        {Array.from({length: 46}).map((_, i) => {const sd = i % 2 ? 1 : -1; return <Part key={`bk${i}`} g="sphere" c={i % 3 ? '#6b5436' : '#77715f'} p={[sd * (1.02 + random(`tb${i}`) * 0.32), 0.1, 13 - i * 1.05]} s={[0.35 + random(`tc${i}`) * 0.2, 0.13, 0.5]} shadow={false} />;})}
        {Array.from({length: 24}).flatMap((_, r) => [-1, 1].flatMap((sd) => Array.from({length: 9}).map((__, j) => {const q = random(`te${r}${sd}${j}`);
          return <Part key={`t${r}${sd}${j}`} g="sphere" c={q < 0.33 ? '#3f7a34' : q < 0.66 ? '#4a8a3a' : '#437f38'} p={[sd * (2.5 + j * 1.28) + (q - 0.5) * 0.2, 0.34, 12 - r * 1.75]} s={[0.68, 0.42 + q * 0.1, 0.6]} />;})))}
        {scatter('teatree', 20, (x, z) => Math.abs(x) < 4.5 || z > 9).map(([x, z, s], i) => <group key={`st${i}`} position={[x, 0, z]} scale={s}>
          <Part g="cyl" c="#7a6a52" p={[0, 2.3, 0]} s={[0.12, 4.6, 0.12]} /><Part g="sphere" c={i % 2 ? '#4f7f3c' : '#5a8a44'} p={[0, 4.9, 0]} s={[1.9, 0.65, 1.8]} /><Part g="sphere" c="#548440" p={[0.7, 4.5, 0.3]} s={[1.1, 0.45, 1]} /></group>)}
        {Array.from({length: 13}).map((_, i) => <Part key={`th${i}`} g="sphere" c={['#3f6b34', '#4a7a3c', '#456f38'][i % 3]} p={[-60 + i * 10, -3, -48 - random(`tg${i}`) * 10]} s={[10, 9 + random(`tk${i}`) * 7, 9]} shadow={false} />)}
        {Array.from({length: 11}).map((_, i) => <Part key={`tn${i}`} g="sphere" c={i % 2 ? '#456f38' : '#3f6b34'} p={[-50 + i * 10, -3, 34 + (i % 3) * 3]} s={[9, 8 + (i % 4) * 2, 8]} shadow={false} />)}
      </>;
    case 'lake':   // hill-country lake: grassy bank for z > -4, open water behind it, forested hills all round
      return <>
        <Water t={t} z0={-4} z1={-80} />
        {Array.from({length: 34}).map((_, i) => <Part key={`m${i}`} g="sphere" c={i % 3 ? '#6b5436' : '#7a6240'} p={[-34 + i * 2.05, 0, -3.9 + (random(`lm${i}`) - 0.5) * 0.7]} s={[1.5, 0.22, 0.9]} shadow={false} />)}
        {Array.from({length: 70}).map((_, i) => {const x = (random(`rx${i}`) - 0.5) * 50; if (Math.abs(x) < 2.6) return null; const h = 0.7 + random(`rh${i}`) * 0.8;
          return <Part key={`r${i}`} g="cone" c={i % 2 ? '#8fae4a' : '#789a3e'} p={[x, h / 2, -3.6 - random(`rz${i}`) * 1.3]} s={[0.07, h, 0.07]} r={[0, 0, (random(`rr${i}`) - 0.5) * 0.3]} shadow={false} />;})}
        {Array.from({length: 90}).map((_, i) => {const x = (random(`gx${i}`) - 0.5) * 40, z = -2.8 + random(`gz${i}`) * 16, h = 0.18 + random(`gh${i}`) * 0.2;
          return <Part key={`g${i}`} g="cone" c={i % 2 ? '#86a848' : '#769a3e'} p={[x, h / 2, z]} s={[0.1, h, 0.1]} shadow={false} />;})}
        {Array.from({length: 22}).map((_, i) => {const sd = i % 2 ? 1 : -1; return <Leafy key={`t${i}`} i={i} x={sd * (7.5 + random(`tx${i}`) * 22)} z={-1 + random(`tz${i}`) * 14} s={0.9 + random(`ts${i}`) * 0.6} />;})}
        {Array.from({length: 16}).map((_, i) => <Leafy key={`b${i}`} i={i} x={-26 + i * 3.5} z={17 + random(`bz${i}`) * 5} s={1.1 + random(`bs${i}`) * 0.6} />)}
        {Array.from({length: 9}).map((_, i) => <Part key={`bh${i}`} g="sphere" c={i % 2 ? '#4c7432' : '#557d38'} p={[-44 + i * 11, -1, 32 + (i % 3) * 3]} s={[10, 7 + (i % 4) * 2, 8]} />)}
        {Array.from({length: 15}).map((_, i) => <Part key={`h${i}`} g="sphere" c={['#47703a', '#527a40', '#3f6638'][i % 3]} p={[-66 + i * 9.4, -2, -62 - random(`hz${i}`) * 12]} s={[10 + random(`hw${i}`) * 4, 9 + random(`hh${i}`) * 9, 9]} shadow={false} />)}
        {[[-30, -30, 9, 6], [32, -36, 10, 7], [-19, -46, 6, 4], [16, -52, 5, 3.4]].map(([x, z, w, h], i) => <group key={`is${i}`}>
          <Part g="sphere" c={i % 2 ? '#557d3c' : '#4a7236'} p={[x, -0.4, z]} s={[w, h, w * 0.7]} />
          {[0, 1, 2, 3].map((j) => <Leafy key={j} i={i + j} x={x + (j - 1.5) * w * 0.38} z={z + w * 0.55} s={0.9} />)}</group>)}
      </>;
    case 'field': case 'snow': {
      const snowy = set === 'snow';
      return <>{scatter(set, 38, keepCenter).map(([x, z, s], i) => <Tree key={i} at={[x, z]} s={s} snowy={snowy} />)}
        {scatter(`${set}r`, 14, (x) => Math.abs(x) < 6).map(([x, z, s], i) =>
          <Part key={`r${i}`} g="sphere" c={snowy ? '#e2e9f0' : '#8d8a80'} p={[x, 0.1, z]} s={[0.7 * s, 0.4 * s, 0.6 * s]} />)}</>;
    }
    case 'desert':
      return <>{scatter('dune', 16, keepCenter).map(([x, z, s], i) =>
          <Part key={i} g="sphere" c="#dcb979" p={[x, -1.5 * s, z]} s={[6 * s, 3 * s, 5 * s]} />)}
        {scatter('dpalm', 6, keepCenter).map(([x, z, s], i) => <Palm key={`p${i}`} at={[x, z]} s={s} seed={i} />)}</>;
    case 'jungle':
      return <>{scatter('jpalm', 34, (x, z) => Math.abs(x) < 7 && z > -25).map(([x, z, s], i) => <Palm key={i} at={[x, z]} s={s * 1.1} seed={i} />)}
        {scatter('jbush', 30, (x, z) => Math.abs(x) < 5 && z > -20).map(([x, z, s], i) =>
          <Part key={`b${i}`} g="sphere" c={i % 2 ? '#3f7a2a' : '#4f8f34'} p={[x, 0.4 * s, z]} s={[1.2 * s, 0.9 * s, 1.1 * s]} />)}</>;
    case 'village':
      return <>{scatter('vhut', 12, (x, z) => Math.abs(x) < 8 && z > -30).map(([x, z, s], i) => <Hut key={i} at={[x, z]} s={s} facing={x > 0 ? -60 : 60} />)}
        {scatter('vtree', 20, keepCenter).map(([x, z, s], i) => <Tree key={`t${i}`} at={[x, z]} s={s} />)}</>;
    case 'city':
      return <>{Array.from({length: 9}).map((_, i) => <React.Fragment key={i}>
        <House x={-7} z={4 - i * 5} i={i} burnt={burning} /><House x={7} z={2 - i * 5} i={i + 4} burnt={burning} /></React.Fragment>)}</>;
    case 'paddy':
      return <>
        {/* muddy path + wet patches */}
        <Part g="box" c="#6e5436" p={[0, 0.012, -20]} s={[3.0, 0.02, 90]} shadow={false} />
        {scatter('puddle', 10, (x) => Math.abs(x) > 1.4).map(([x, z, s2], i) =>
          <Part key={`w${i}`} g="cyl" c="#4e3e2a" p={[x * 0.03, 0.024, z]} s={[0.3 * s2, 0.006, 0.5 * s2]} shadow={false} />)}
        {/* patchy fields either side (paddy plots with dividing ridges) */}
        {Array.from({length: 7}).flatMap((_, r) => [-1, 1].map((side) =>
          <Part key={`f${r}${side}`} g="box" c={(r + (side > 0 ? 1 : 0)) % 2 ? '#7a9a44' : '#8aae4e'} p={[side * 9, 0.01, 8 - r * 9]} s={[14, 0.02, 8.6]} shadow={false} />))}
        {Array.from({length: 8}).flatMap((_, r) => [-1, 1].map((side) =>
          <Part key={`rd${r}${side}`} g="box" c="#6a5a3a" p={[side * 9, 0.05, 12.5 - r * 9]} s={[14, 0.1, 0.3]} shadow={false} />))}
        {/* dense rice/grass tufts */}
        {Array.from({length: 22}).flatMap((_, r) => [-1, 1].flatMap((side) => Array.from({length: 9}).map((__, j) => {
          const jx = (random(`gx${r}${side}${j}`) - 0.5) * 0.5, h = 0.35 + random(`gh${r}${side}${j}`) * 0.3;
          return <Part key={`t${r}${side}${j}`} g="cone" c={(r + j) % 3 ? '#8fbf4a' : '#a4cc5a'} p={[side * (1.9 + j * 0.75) + jx, h / 2, 8 - r * 1.9]} s={[0.14, h, 0.14]} shadow={false} />;
        })))}
        {/* path-edge weeds and bushes */}
        {scatter('edge', 24, (x) => Math.abs(x) < 1.6 || Math.abs(x) > 3.2).map(([x, z, s2], i) =>
          <Part key={`e${i}`} g="sphere" c={i % 2 ? '#4f7f32' : '#5e8f3a'} p={[x, 0.25 * s2, z]} s={[0.45 * s2, 0.35 * s2, 0.45 * s2]} />)}
        {/* bamboo fence along part of the path */}
        {Array.from({length: 12}).map((_, i) => <React.Fragment key={`fn${i}`}>
          <Part g="cyl" c="#a08a55" p={[-2.2, 0.45, -6 - i * 1.1]} s={[0.05, 0.9, 0.05]} />
          {i < 11 && <Part g="cyl" c="#b09a62" p={[-2.2, 0.6, -6.55 - i * 1.1]} s={[0.03, 1.1, 0.03]} r={[Math.PI / 2, 0, 0]} />}
        </React.Fragment>)}
        {/* banana plants */}
        {scatter('banana', 16, (x, z) => Math.abs(x) < 4.5 || (Math.abs(x) < 9 && z > -8)).map(([x, z, s2], i) => <group key={`b${i}`} position={[x, 0, z]} scale={s2}>
          <Part g="cyl" c="#7f8f4a" p={[0, 0.8, 0]} s={[0.14, 1.6, 0.14]} />
          {[0, 1, 2, 3, 4].map((j) => {const a = j * 1.26 + i;
            return <Part key={j} g="sphere" c={j % 2 ? '#4f8f34' : '#5fa03c'} p={[Math.sin(a) * 0.55, 1.75, Math.cos(a) * 0.55]} s={[0.22, 0.06, 0.75]} r={[0.5, a, 0]} />;})}
        </group>)}
        {/* bamboo clumps */}
        {scatter('bamboo', 7, (x, z) => Math.abs(x) < 7 || z > -10).map(([x, z, s2], i) => <group key={`bb${i}`} position={[x, 0, z]} scale={s2}>
          {Array.from({length: 9}).map((_, j) => {const a = j * 0.7, r = 0.2 + (j % 3) * 0.15, h = 4 + (j % 4);
            return <Part key={j} g="cyl" c={j % 2 ? '#8aa04a' : '#9cb257'} p={[Math.sin(a) * r, h / 2, Math.cos(a) * r]} s={[0.06, h, 0.06]} r={[Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08]} />;})}
          <Part g="sphere" c="#6f9a3a" p={[0, 5, 0]} s={[1.3, 1.1, 1.3]} />
        </group>)}
        {/* palms and broad shade trees */}
        {scatter('ppalm', 18, (x, z) => Math.abs(x) < 8 && z > -40).map(([x, z, s2], i) => <Palm key={`p${i}`} at={[x, z]} s={s2 * 1.15} seed={i} />)}
        {scatter('ptree', 26, (x, z) => Math.abs(x) < 9).map(([x, z, s2], i) => <group key={`r${i}`} position={[x, 0, z]} scale={s2}>
          <Part g="cyl" c="#5a3e26" p={[0, 1.2, 0]} s={[0.22, 2.4, 0.22]} />
          <Part g="sphere" c={i % 3 === 0 ? '#3f6f2c' : i % 3 === 1 ? '#4d7f34' : '#56883a'} p={[0, 3.2, 0]} s={[1.8, 1.5, 1.8]} />
          <Part g="sphere" c="#4a7a30" p={[0.8, 2.8, 0.3]} s={[1.0, 0.9, 1.0]} /></group>)}
        {/* distant tree line closing the horizon */}
        {Array.from({length: 30}).map((_, i) => {const x = -60 + i * 4.1 + (random(`tl${i}`) - 0.5) * 2, h = 3 + random(`th${i}`) * 3;
          return <Part key={`tl${i}`} g="sphere" c={i % 2 ? '#3c632c' : '#466f32'} p={[x, h * 0.6, -48 - random(`tz${i}`) * 6]} s={[3.2, h, 3]} shadow={false} />;})}
        {/* village: thatched huts + haystacks */}
        {scatter('phut', 7, (x, z) => Math.abs(x) < 10 || z > -14).map(([x, z, s2], i) => <Hut key={`h${i}`} at={[x, z]} s={s2} facing={x > 0 ? -50 : 50} />)}
        {scatter('hay', 8, (x, z) => Math.abs(x) < 5).map(([x, z, s2], i) => <group key={`hy${i}`} position={[x, 0, z]} scale={s2 * 0.9}>
          <Part g="cone" c="#c9a85a" p={[0, 1.1, 0]} s={[0.9, 2.2, 0.9]} /><Part g="cyl" c="#6b4a2e" p={[0, 2.3, 0]} s={[0.04, 0.5, 0.04]} /></group>)}
      </>;
    case 'mountain':   // high bare valley: dirt road cut along it (|x| < 2), boulders, scree, snow-capped peaks all round
      return <>
        <Part g="box" c="#a3937b" p={[0, 0.02, -20]} s={[4, 0.04, 90]} shadow={false} />{[-0.75, 0.75].map((x) => <Part key={x} g="box" c="#8d7d67" p={[x, 0.045, -20]} s={[0.4, 0.02, 90]} shadow={false} />)}
        {Array.from({length: 60}).map((_, i) => {const sd = i % 2 ? 1 : -1, q = random(`mr${i}`); return <Part key={`r${i}`} g="sphere" c={['#7a7266', '#8a8174', '#6c655b'][i % 3]} p={[sd * (2.5 + random(`mx${i}`) * (i < 24 ? 1 : 16)), 0.1, 12 - random(`mz${i}`) * 55]} s={[0.25 + q * 0.7, 0.2 + q * 0.5, 0.3 + q * 0.6]} r={[0, q * 3, 0]} />;})}
        {Array.from({length: 22}).map((_, i) => {const a = (i / 22) * Math.PI * 2, h = 17 + random(`mh${i}`) * 17, d = 40 + random(`md${i}`) * 14, x = Math.sin(a) * d, z = -8 - Math.cos(a) * d, w = 11 + random(`mw${i}`) * 5;
          return <group key={`p${i}`} position={[x, 0, z]} rotation={[0, i * 1.3, 0]}><Part g="roof" c={['#6f6a66', '#7c7368', '#655f5c'][i % 3]} p={[0, h / 2 - 1, 0]} s={[w, h, w]} shadow={false} /><Part g="roof" c="#eef3f6" p={[0, h * 0.82 - 1, 0]} s={[w * 0.38, h * 0.37, w * 0.38]} shadow={false} /></group>;})}
        {Array.from({length: 12}).map((_, i) => <Part key={`s${i}`} g="sphere" c={i % 2 ? '#857a69' : '#7a7061'} p={[(i % 2 ? 1 : -1) * (13 + random(`sl${i}`) * 6), -1.5, 10 - i * 6]} s={[7, 5 + random(`sh${i}`) * 4, 7]} shadow={false} />)}
      </>;
    case 'river':   // wide tidal river in flat delta country: muddy near bank for z > 7, open water behind it, palms and a shipyard on the far side
      return <>
        <Water t={t} z0={7} z1={-46} c="#5f7f78" />
        {Array.from({length: 34}).map((_, i) => <Part key={`m${i}`} g="sphere" c={i % 3 ? '#6e5a3e' : '#7d6747'} p={[-34 + i * 2.05, 0, 7.3 + (random(`rm${i}`) - 0.5) * 0.7]} s={[1.6, 0.24, 1.1]} shadow={false} />)}
        {Array.from({length: 110}).map((_, i) => {const x = (random(`rgx${i}`) - 0.5) * 44, z = 9 + random(`rgz${i}`) * 15, h = 0.2 + random(`rgh${i}`) * 0.3;
          return <Part key={`g${i}`} g="cone" c={i % 2 ? '#86a848' : '#769a3e'} p={[x, h / 2, z]} s={[0.1, h, 0.1]} shadow={false} />;})}
        {Array.from({length: 12}).map((_, i) => <Palm key={`np${i}`} at={[-30 + i * 5.4 + random(`rpx${i}`) * 2, 19 + random(`rpz${i}`) * 7]} s={1.1 + random(`rps${i}`) * 0.4} seed={i} />)}
        {Array.from({length: 18}).map((_, i) => <Leafy key={`nb${i}`} i={i} x={-36 + i * 4.2} z={25 + random(`rnz${i}`) * 6} s={1.2} />)}
        <Part g="box" c="#6b6a3c" p={[0, 0.2, -54]} s={[170, 0.9, 18]} shadow={false} />
        {Array.from({length: 46}).map((_, i) => <Part key={`fb${i}`} g="sphere" c={['#47703a', '#527a40', '#3f6638'][i % 3]} p={[-76 + i * 3.4, 1, -50 - random(`rfz${i}`) * 7]} s={[2.9, 2.2 + random(`rfh${i}`) * 2.2, 2.4]} shadow={false} />)}
        {Array.from({length: 12}).map((_, i) => <Palm key={`fp${i}`} at={[-60 + i * 11 + random(`rqx${i}`) * 5, -47]} s={1.7} seed={i + 20} />)}
        {[-21, 17].map((x, j) => <group key={x} position={[x, 0, -46.5]}>
          {[0, 1, 2].map((n) => <React.Fragment key={n}><Part g="box" c={['#8c8f8a', '#9a7f68', '#7f8a8e'][n]} p={[n * 5.2, 2.2, 0]} s={[4.8, 3.6, 3]} /><Part g="roof" c="#5d4a42" p={[n * 5.2, 4.7, 0]} s={[3.5, 1.4, 2.3]} r={[0, Math.PI / 4, 0]} /></React.Fragment>)}
          <Part g="box" c="#8a5a34" p={[-4, 5, 0.5]} s={[0.5, 10, 0.5]} /><Part g="box" c="#8a5a34" p={[-4 + (j ? -2 : 2), 9.6, 0.5]} s={[8, 0.4, 0.4]} /><Part g="cyl" c="#3a3a3a" p={[-4 + (j ? -5.4 : 5.4), 8, 0.5]} s={[0.05, 3, 0.05]} /></group>)}
      </>;
    case 'engine':   // ship's engine room: two diesels either side of a plate walkway, pipes, gauges, ladder up to the hatch
      return <>
        <Part g="box" c="#59656a" p={[0, 3, -6]} s={[12, 7, 0.3]} />{[-1, 1].map((sd) => <Part key={sd} g="box" c="#4f5a5f" p={[sd * 4.6, 3, 0]} s={[0.3, 7, 22]} />)}
        <Part g="box" c="#434c50" p={[0, 5.2, 0]} s={[12, 0.3, 22]} shadow={false} />
        {Array.from({length: 9}).map((_, i) => <Part key={`pl${i}`} g="box" c={i % 2 ? '#565d60' : '#4b5255'} p={[0, 0.02, 7 - i * 1.5]} s={[2.5, 0.05, 1.42]} shadow={false} />)}
        {Array.from({length: 7}).flatMap((_, i) => [-1, 1].map((sd) => <Part key={`fr${i}${sd}`} g="box" c="#3f484c" p={[sd * 4.35, 3, 7 - i * 2]} s={[0.3, 7, 0.22]} shadow={false} />))}
        {[-1, 1].map((sd) => <group key={`e${sd}`} position={[sd * 2.9, 0, -1.6]}>
          <Part g="box" c="#3f5a4c" p={[0, 0.75, 0]} s={[1.7, 1.5, 6.4]} /><Part g="box" c="#2f4439" p={[0, 0.12, 0]} s={[2, 0.25, 6.8]} /><Part g="box" c="#4b6a59" p={[0, 1.58, 0]} s={[1.3, 0.2, 6.1]} />
          {[0, 1, 2, 3, 4, 5].map((j) => <React.Fragment key={j}><Part g="cyl" c="#6a7478" p={[0, 1.9, 2.5 - j]} s={[0.34, 0.5, 0.34]} /><Part g="sphere" c="#b8863a" p={[0, 2.2 + (burning ? 0 : 0.07 * Math.sin(t * 20 + j * 1.05)), 2.5 - j]} s={[0.2, 0.14, 0.2]} />
            <Part g="cyl" c="#a8552f" p={[-sd * 0.6, 1.95, 2.5 - j]} s={[0.05, 0.9, 0.05]} r={[0, 0, sd * 0.9]} /><Part g="sphere" c="#22282a" p={[-sd * 0.87, 0.85, 2.5 - j]} s={[0.05, 0.27, 0.27]} /></React.Fragment>)}
          <Part g="cyl" c="#8a4a30" p={[sd * 0.5, 2.55, 0]} s={[0.24, 6.6, 0.24]} r={[Math.PI / 2, 0, 0]} /></group>)}
        {[[3.9, '#a8552f'], [4.25, '#7a8488'], [4.6, '#8c7a3a']].map(([y, col], j) => <React.Fragment key={j}><Part g="cyl" c={col as string} p={[0, y as number, -5.5]} s={[0.1, 9, 0.1]} r={[0, 0, Math.PI / 2]} />{[-1, 1].map((sd) => <Part key={sd} g="cyl" c={col as string} p={[sd * (3.9 - j * 0.3), y as number, 0]} s={[0.1, 18, 0.1]} r={[Math.PI / 2, 0, 0]} shadow={false} />)}</React.Fragment>)}
        {[-1, 1].map((sd) => <Part key={`ld${sd}`} g="cyl" c="#b9a23c" p={[sd * 0.42, 2.4, -5.3]} s={[0.05, 5, 0.05]} r={[-0.12, 0, 0]} />)}{Array.from({length: 9}).map((_, i) => <Part key={`ru${i}`} g="cyl" c="#b9a23c" p={[0, 0.5 + i * 0.5, -5.06 - i * 0.06]} s={[0.035, 0.84, 0.035]} r={[0, 0, Math.PI / 2]} />)}
        {[-1.5, -1, 1, 1.5].map((x, j) => <group key={`ga${x}`} position={[x, 2.9, -5.75]}><Part g="cyl" c="#2a2f31" p={[0, 0, 0]} s={[0.24, 0.12, 0.24]} r={[Math.PI / 2, 0, 0]} /><Part g="cyl" c="#efe9d6" p={[0, 0, 0.06]} s={[0.19, 0.05, 0.19]} r={[Math.PI / 2, 0, 0]} /><Part g="box" c="#b3252a" p={[0, 0.05, 0.1]} s={[0.03, 0.16, 0.02]} r={[0, 0, burning ? 1.9 + 0.2 * Math.sin(t * 30 + j) : -0.6 + j * 0.4 + 0.08 * Math.sin(t * 9 + j)]} /></group>)}
        {[-1.9, 1.9].map((x) => <group key={`v${x}`} position={[x, 2, -5.6]}><mesh rotation={[0, 0, t * 0.2]}><torusGeometry args={[0.26, 0.05, 10, 24]} /><meshStandardMaterial color="#b3252a" roughness={0.6} /></mesh><Part g="box" c="#b3252a" p={[0, 0, 0]} s={[0.5, 0.05, 0.05]} /><Part g="box" c="#b3252a" p={[0, 0, 0]} s={[0.05, 0.5, 0.05]} /></group>)}
        {[2, -3].map((z, j) => <React.Fragment key={`lm${z}`}><Part g="sphere" c={burning ? '#ff5a3a' : '#ffe9b0'} e={burning ? '#ff2a10' : '#ffd070'} p={[0, 4.9, z]} s={[0.2, 0.14, 0.2]} shadow={false} /><pointLight color={burning ? '#ffc08a' : '#ffdca0'} intensity={(burning ? 22 : 30) * (burning ? 0.75 + 0.25 * Math.sin(t * 7 + j) : 1)} distance={14} position={[0, 4.4, z]} /></React.Fragment>)}
      </>;
    case 'room':
      return <>
        <Part g="box" c="#c9a57a" p={[0, 4, -5]} s={[20, 8, 0.4]} />
        <Part g="box" c="#b8946a" p={[-6, 4, 0]} s={[0.4, 8, 20]} />
        <Part g="box" c="#fff2c8" e="#ffe8a8" p={[2.5, 3.6, -4.75]} s={[1.8, 2.2, 0.1]} shadow={false} />
        <Part g="box" c="#6b4526" p={[2.5, 3.6, -4.7]} s={[0.1, 2.2, 0.12]} />
        <Part g="box" c="#6b4526" p={[2.5, 3.6, -4.7]} s={[1.8, 0.1, 0.12]} />
      </>;
    default: // palace
      return <>
        <Part g="box" c="#8c2a28" p={[0, 6, -9]} s={[30, 12, 1]} />
        <Part g="box" c="#d4a62a" p={[0, 9.5, -8.4]} s={[30, 0.4, 0.3]} />
        <Part g="box" c="#b3252a" p={[0, 0.03, 0]} s={[3.2, 0.06, 30]} shadow={false} />
        {[-4.5, 4.5].flatMap((x) => [-2, -7].map((z) => <group key={`${x}${z}`} position={[x, 0, z]}>
          <Part g="cyl" c="#f2e8d4" p={[0, 4.5, 0]} s={[0.6, 9, 0.6]} />
          <Part g="box" c="#e6d8bc" p={[0, 0.3, 0]} s={[1.5, 0.6, 1.5]} />
          <Part g="box" c="#e6d8bc" p={[0, 9, 0]} s={[1.5, 0.5, 1.5]} /></group>))}
        {[-8, 8].map((x) => <group key={x} position={[x, 3, -8.3]}>
          {flag.map((col, i) => <Part key={i} g="box" c={col} p={[(i - 1) * 1.1, 2, 0]} s={[1.1, 6, 0.1]} />)}</group>)}
      </>;
  }
};

// ---------- particles ----------
const Particles: React.FC<{type: string; t: number; center: V3; cam: V3}> = ({type, t, center, cam}) => {
  const n = type === 'snow' ? 220 : type === 'confetti' ? 140 : type === 'rain' ? 260 : 90;
  const cols = ['#d8262b', '#f4f4f4', '#2446a8', '#f2c230'];
  return <>{Array.from({length: n}).map((_, i) => {
    const rx = random(`px${i}`), rz = random(`pz${i}`), ry = random(`py${i}`);
    const x = center[0] + (rx - 0.5) * 22, z = center[2] + (rz - 0.5) * 22;
    if (Math.hypot(x - cam[0], z - cam[2]) < 3) return null;   // never right in front of the lens
    if (type === 'embers') {
      const life = (t * 0.25 + ry) % 1;
      return <Part key={i} g="sphere" c="#ffb347" e="#ff7a1a" p={[x + Math.sin(t * 2 + i) * 0.5, life * 12, z]} s={0.05} shadow={false} />;
    }
    if (type === 'rain') {
      const y = 14 - ((t * 14 + ry * 14) % 14);
      return <Part key={i} g="cyl" c="#b8c8e0" p={[x, y, z]} s={[0.012, 0.5, 0.012]} shadow={false} />;
    }
    const fall = type === 'snow' ? 1.6 : 2.2, y = 14 - ((t * fall + ry * 14) % 14);
    if (type === 'snow') return <Part key={i} g="sphere" c="#ffffff" p={[x + Math.sin(t + i) * 0.4, y, z]} s={0.05 + (i % 3) * 0.02} shadow={false} />;
    return <Part key={i} g="box" c={cols[i % 4]} p={[x + Math.sin(t * 2 + i) * 0.3, y, z]} s={[0.16, 0.02, 0.1]}
      r={[t * 4 + i, t * 3 + i * 2, 0]} shadow={false} />;
  })}</>;
};

// ---------- figures ----------
function layout(g: Group, gi: number) {
  const n = g.count ?? 1, sp = g.spacing ?? 1.4, f = ((g.facing ?? 0) * Math.PI) / 180;
  const out: {x: number; z: number; ph: number; yaw: number; fallen: boolean}[] = [];
  const cols = g.formation === 'line' ? n : g.cols ?? Math.ceil(Math.sqrt(n * 1.4));
  for (let i = 0; i < n; i++) {
    let lx = 0, lz = 0;
    if (g.formation === 'scatter') {
      const sp2 = g.spread ?? 4;
      lx = (random(`g${gi}x${i}`) - 0.5) * 2 * sp2; lz = (random(`g${gi}z${i}`) - 0.5) * 2 * sp2;
    } else if (n > 1) {
      const c = i % cols, r = Math.floor(i / cols), rows = Math.ceil(n / cols);
      lx = (c - (cols - 1) / 2) * sp + (random(`g${gi}j${i}`) - 0.5) * 0.35;
      lz = -(r - (rows - 1) / 2) * sp + (random(`g${gi}k${i}`) - 0.5) * 0.35;
    }
    out.push({x: g.at[0] + lx * Math.cos(f) + lz * Math.sin(f), z: g.at[1] - lx * Math.sin(f) + lz * Math.cos(f),
      ph: random(`g${gi}p${i}`) * 6, yaw: (random(`g${gi}y${i}`) - 0.5) * 0.3,
      fallen: random(`g${gi}f${i}`) < (g.fallen ?? 0)});
  }
  return out;
}

const GroupView: React.FC<{g: Group; gi: number; t: number; p: number; script: VideoScript}> = ({g, gi, t, p, script}) => {
  const style = g.weapon ? {...resolveStyle(script, g.kind), weapon: g.weapon} : resolveStyle(script, g.kind);
  const moveEnd = g.then?.at ?? 1, mp = Math.min(1, p / moveEnd);
  const mx = (g.move?.[0] ?? 0) * mp, mz = (g.move?.[1] ?? 0) * mp;
  const action = g.then && p >= g.then.at ? g.then.action : g.action;
  return <>{layout(g, gi).map((m, i) => {
    const act = m.fallen ? 'fallen' : action;
    const moving = !m.fallen;
    return <group key={i} position={[m.x + (moving ? mx : 0), (g.y ?? 0) + (g.lift ?? 0) * mp, m.z + (moving ? mz : 0)]}
      rotation={[0, ((g.facing ?? 0) * Math.PI) / 180 + m.yaw * (act === 'fallen' ? 8 : 1), 0]}>
      <Figure style={style} action={act} t={act === 'throw' || act === 'box' ? (t * (script.bpm ?? 100)) / 100 : t} ph={m.ph} seed={gi * 100 + i} silhouette={g.silhouette} wobble={!!script.stopMotion} />
    </group>;
  })}</>;
};

export const Scene3D: React.FC<{sc: Scene; script: VideoScript; local: number; dur: number; fps: number; frame: number}> =
  ({sc, script, local, dur, fps, frame}) => {
  const t = ((script.stopMotion ? Math.floor(local / 2) * 2 : local) / fps) * (sc.speed ?? 1);  // smooth by default; stopMotion steps "on twos"
  const p = local / dur;
  const m = MOODS[sc.mood ?? SET_DEFAULT[sc.set ?? 'field'] ?? 'day'] ?? MOODS.day;
  const burning = sc.mood === 'fire';
  const flag = script.flagColors ?? ['#2446a8', '#f4f4f4', '#d8262b'];
  const shot = shotAt(sc, local, dur), C = shot.cam;
  const ce = (sc.energy ?? 1) === 2 ? 1 - Math.pow(1 - shot.p, 4) : ease(shot.p);  // hype shots: fast move that settles (speed-ramp feel)
  let cam = lerp3(C.from, C.to, ce), look = lerp3(C.look, C.lookTo ?? C.look, ce), up: V3 = [0, 1, 0];
  const host = C.attach !== undefined ? sc.props?.[C.attach] : undefined;
  if (host) {const o = poseAt(host, p, t), q = C.rigid ? poseQuat(o) : new THREE.Quaternion(), on = (v: V3): V3 => {const w = new THREE.Vector3(...v).applyQuaternion(q); return [w.x + o.pos[0], w.y + o.pos[1] + (host.y ?? 0), w.z + o.pos[2]];};
    cam = on(cam); look = on(look); const w = new THREE.Vector3(0, 1, 0).applyQuaternion(q); up = [w.x, w.y, w.z];}
  const prey = C.track !== undefined ? sc.props?.[C.track] : undefined;
  if (prey) {const o = poseAt(prey, p, t); look = [look[0] + o.pos[0], look[1] + o.pos[1] + (prey.y ?? 0), look[2] + o.pos[2]];}
  const L = host || prey ? look : C.look, D = m.dir ?? [9, 16, 12];
  return <>
    <CameraRig pos={cam} look={look} fov={(C.fov ?? 38) + ((C.fovTo ?? C.fov ?? 38) - (C.fov ?? 38)) * ce} shake={sc.shake ?? 0} frame={frame} up={up} roll={(C.roll ?? 0) + ((C.rollTo ?? C.roll ?? 0) - (C.roll ?? 0)) * ce} />
    <color attach="background" args={[m.sky]} />
    <fog attach="fog" args={[m.fog, m.near, m.far]} />
    <hemisphereLight args={[m.hs, m.hg, m.hemi]} />
    <directionalLight castShadow position={[L[0] + D[0], D[1], L[2] + D[2]]} intensity={m.sun} color={m.sc}
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
      shadow-camera-left={-25} shadow-camera-right={25} shadow-camera-top={25} shadow-camera-bottom={-25} shadow-camera-far={80}>
      <object3D attach="target" position={[-D[0], -D[1], -D[2]]} />
    </directionalLight>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[300, 300]} />
      <meshStandardMaterial color={GROUND[sc.set ?? 'field'] ?? '#86b04f'} roughness={0.95} />
    </mesh>
    <SetView set={sc.set ?? 'field'} burning={burning} flag={flag} t={t} scroll={sc.scroll} />
    {sc.props?.map((pr, i) => <group key={i} position={[0, pr.y ?? (pr.type === 'jet' ? 9 : 0), 0]}><PropView p={pr} t={t} flag={flag} i={i} prog={p} script={script} /></group>)}
    {sc.set === 'river' && (sc.groups ?? []).filter((g) => g.action === 'crawl' && !(g.then && p >= g.then.at)).map((g, i) => {
      const mp = Math.min(1, p / (g.then?.at ?? 1)), z = g.at[1] + (g.move?.[1] ?? 0) * mp;
      return z > 6.6 ? null : <Wade key={`swim${i}`} x={g.at[0] + (g.move?.[0] ?? 0) * mp} z={z} y={0.34} still={false} t={t} dir={((g.facing ?? 0) * Math.PI) / 180} low seed={i} />;})}
    {sc.set === 'tea' && (sc.groups ?? []).flatMap((g, i) => {
      const act = g.then && p >= g.then.at ? g.then.action : g.action, mp = Math.min(1, p / (g.then?.at ?? 1)), x = g.at[0] + (g.move?.[0] ?? 0) * mp, z = g.at[1] + (g.move?.[1] ?? 0) * mp;
      return (g.count ?? 1) > 1 || g.y || Math.abs(x) > 0.85 || act === 'fallen' ? [] : [<Wade key={`wade${i}`} x={x} z={z} still={!['crawl', 'run', 'fight', 'march', 'throw'].includes(act)} t={['crawl', 'run', 'fight', 'march', 'throw'].includes(act) ? t : t * 0.5} dir={((g.facing ?? 0) * Math.PI) / 180} low={act === 'crawl'} seed={i} />];})}
    {(sc.groups ?? []).map((g, i) => <GroupView key={i} g={g} gi={i} t={t} p={p} script={script} />)}
    {sc.particles === 'speed' && <Streaks t={t} c={cam} />}
    {sc.particles && sc.particles !== 'speed' && <Particles type={sc.particles} t={t} center={L} cam={cam} />}
  </>;
};
