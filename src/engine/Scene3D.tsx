import React from 'react';
import {useThree} from '@react-three/fiber';
import {random} from 'remotion';
import * as THREE from 'three';
import {Part, clayTexture} from './clay';
import {Figure} from './Figure';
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
  mist:     {sky: '#cdd5cc', fog: '#d4dbd2', near: 4, far: 40, hs: '#f2f4ee', hg: '#6f7a5a', hemi: 1.5, sun: 1.5, sc: '#fff0d0'},
  memorial: {sky: '#0c1a12', fog: '#0c1a12', near: 9, far: 34, hs: '#a8c8b0', hg: '#1a2a1e', hemi: 1.1, sun: 4.5, sc: '#ffc46a', dir: [-4, 7, -10]},
  dawn:     {sky: '#f4b36c', fog: '#f1c28a', near: 14, far: 90, hs: '#ffe2b8', hg: '#4f4430', hemi: 1.3, sun: 3.4, sc: '#ffc070', dir: [-12, 6, -12]},
};
const SET_DEFAULT: Record<string, string> = {palace: 'interior', field: 'day', snow: 'cold', city: 'warm', desert: 'warm', village: 'day', jungle: 'day', room: 'interior', paddy: 'day'};
const GROUND: Record<string, string> = {palace: '#cfae7c', field: '#86b04f', snow: '#edf2f7', city: '#b09a7c', desert: '#e2c289', village: '#8fae5a', jungle: '#557f34', room: '#8a5a3a', paddy: '#6f8a3e'};

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp3 = (a: V3, b: V3, p: number): V3 => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];

const CameraRig: React.FC<{pos: V3; look: V3; fov: number; shake: number; frame: number}> = ({pos, look, fov, shake, frame}) => {
  const {camera} = useThree() as any;
  const f = frame / 30, sx = shake * 0.035 * (Math.sin(f * 13.1) + 0.6 * Math.sin(f * 29.3)), sy = shake * 0.035 * (Math.sin(f * 11.7 + 1) + 0.6 * Math.sin(f * 23.9));
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.lookAt(look[0], look[1], look[2]);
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
      return <Part key={i} g="cone" c={col} e={col} p={[0.08 * Math.sin(t * 13 + i), (h * f) / 2, 0]} s={[r, h * f, r]} shadow={false} />;
    })}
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
const Burst: React.FC<{at: [number, number]; s: number; t: number; seed: number}> = ({at, s, t, seed}) => {
  const life = (t * 0.75 + random(`burst${seed}`)) % 1;
  if (life > 0.75) return null;
  const k = life / 0.75;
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
const PropView: React.FC<{p: Prop; t: number; flag: string[]; i: number}> = ({p, t, flag, i}) => {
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

const SetView: React.FC<{set: string; burning: boolean; flag: string[]}> = ({set, burning, flag}) => {
  switch (set) {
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
    return <group key={i} position={[m.x + (moving ? mx : 0), g.y ?? 0, m.z + (moving ? mz : 0)]}
      rotation={[0, ((g.facing ?? 0) * Math.PI) / 180 + m.yaw * (act === 'fallen' ? 8 : 1), 0]}>
      <Figure style={style} action={act} t={t} ph={m.ph} seed={gi * 100 + i} silhouette={g.silhouette} wobble={!!script.stopMotion} />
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
  const cam = lerp3(C.from, C.to, ce), look = lerp3(C.look, C.lookTo ?? C.look, ce);
  const L = C.look, D = m.dir ?? [9, 16, 12];
  return <>
    <CameraRig pos={cam} look={look} fov={C.fov ?? 38} shake={sc.shake ?? 0} frame={frame} />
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
    <SetView set={sc.set ?? 'field'} burning={burning} flag={flag} />
    {sc.props?.map((pr, i) => <PropView key={i} p={pr} t={t} flag={flag} i={i} />)}
    {(sc.groups ?? []).map((g, i) => <GroupView key={i} g={g} gi={i} t={t} p={p} script={script} />)}
    {sc.particles && <Particles type={sc.particles} t={t} center={L} cam={cam} />}
  </>;
};
