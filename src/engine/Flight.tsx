import React from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Part, mat} from './clay';
import {Figure} from './Figure';
import {resolveStyle} from './types';
import type {Prop, V3, VideoScript} from './types';

// Everything that flies: aircraft on keyframed paths, scrolling terrain to fly over, airbase, operations room, clouds, speed streaks.
// Aircraft are modelled nose = +z, about 1.2 units per metre, centred on the wing.
const RAD = Math.PI / 180, q20 = (x: number) => Math.max(0.001, Math.round(x * 20) / 20);
const mod = (a: number, n: number) => ((a % n) + n) % n;

export type Pose = {pos: V3; pitch: number; yaw: number; roll: number};
/** path = [[u, x, y, z, pitch, yaw, roll], ...]: u 0-1 through the scene, angles in degrees (pitch + = nose up, yaw 0 = towards +z, roll + = right wing down) */
export function poseAt(p: Prop, prog: number, t: number): Pose {
  const K = p.path ?? [[0, p.at[0], 0, p.at[1], 0, p.facing ?? 0, 0], [1, p.at[0] + (p.move?.[0] ?? 0), 0, p.at[1] + (p.move?.[1] ?? 0), 0, p.facing ?? 0, 0]];
  let i = 0; while (i < K.length - 2 && prog > K[i + 1][0]) i++;
  const a = K[i], b = K[Math.min(K.length - 1, i + 1)], z = K[Math.max(0, i - 1)], c = K[Math.min(K.length - 1, i + 2)], h = Math.max(1e-6, b[0] - a[0]), u = Math.min(1, Math.max(0, (prog - a[0]) / h));
  const v = (k: number) => {   // smooth curve through the keys (cubic Hermite with per-key slopes)
    const A = a[k] ?? 0, B = b[k] ?? 0, m0 = i ? ((B - (z[k] ?? 0)) / Math.max(1e-6, b[0] - z[0])) * h : B - A, m1 = i + 2 < K.length ? (((c[k] ?? 0) - A) / Math.max(1e-6, c[0] - a[0])) * h : B - A;
    const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B + (u3 - u2) * m1;
  };
  const r = p.rock ?? 0, n = (f: number, s: number) => Math.sin(t * f + s) + 0.5 * Math.sin(t * f * 2.3 + s * 2);
  return {pos: [v(1) + r * 0.05 * n(5, 1), v(2) + r * 0.06 * n(6.3, 2), v(3)], pitch: v(4) + r * 1.3 * n(4.1, 0), yaw: v(5) + r * 0.7 * n(3.3, 3), roll: v(6) + r * 3.4 * n(3.7, 5)};
}
export const poseQuat = (o: Pose) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.pitch * RAD, o.yaw * RAD, o.roll * RAD, 'YXZ'));
const Posed: React.FC<{o: Pose; s?: number; children: React.ReactNode}> = ({o, s = 1, children}) => <group position={o.pos} quaternion={poseQuat(o)} scale={s}>{children}</group>;

// ---------- shapes ----------
const cache = new Map<string, THREE.BufferGeometry>();
const keep = (k: string, f: () => THREE.BufferGeometry) => {let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g;};
/** body of revolution along z from [z, radius] pairs */
const lathe = (k: string, pts: number[][]) => keep(k, () => {const c = new THREE.SplineCurve(pts.map(([z, r]) => new THREE.Vector2(Math.max(0.001, r), z))); const g = new THREE.LatheGeometry(c.getPoints(60).reverse(), 36); g.rotateX(Math.PI / 2); return g;});
/** flat surface (wing, fin) from [x, z] outline points */
const slab = (k: string, pts: number[][], th: number) => keep(k, () => {const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); const g = new THREE.ExtrudeGeometry(s, {depth: th, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2}); g.rotateX(Math.PI / 2); g.translate(0, th / 2, 0); return g;});
const M: React.FC<{g: THREE.BufferGeometry; c: string; p?: V3; r?: V3; s?: V3; o?: number}> = ({g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], o = 1}) => <mesh geometry={g} material={mat(c, undefined, o)} position={p} rotation={r} scale={s} castShadow={o === 1} receiveShadow />;
const dark = (sil: boolean | undefined, c: string) => (sil ? '#15171a' : c);
const Roundel: React.FC<{p: V3; r?: V3; s?: number}> = ({p, r = [0, 0, 0], s = 1}) => <group position={p} rotation={r} scale={s}><Part g="cyl" c="#1f6b3a" p={[0, 0, 0]} s={[0.42, 0.02, 0.42]} shadow={false} /><Part g="cyl" c="#f2f2ea" p={[0, 0.012, 0]} s={[0.24, 0.02, 0.24]} shadow={false} /></group>;
const Burner: React.FC<{z: number; r: number; t: number; hot?: number}> = ({z, r, t, hot = 1}) => <>
  <Part g="cyl" c="#2a2c2e" p={[0, 0, z + 0.12]} s={[r, 0.3, r]} r={[Math.PI / 2, 0, 0]} /><Part g="sphere" c="#ff9a3a" e="#ff7a1a" p={[0, 0, z - 0.02]} s={[r * 0.8, r * 0.8, (0.25 + 0.1 * Math.sin(t * 43)) * hot]} shadow={false} />
  <Part g="sphere" c="#ffd9a0" e="#ffb060" o={0.35} p={[0, 0, z - 0.5 * hot]} s={[r * 0.6, r * 0.6, (0.75 + 0.2 * Math.sin(t * 31)) * hot]} shadow={false} /></>;
/** ribbon of smoke puffs left behind (ceremonial colour or a damaged engine) */
const Trail: React.FC<{c: string; t: number; z: number}> = ({c, t, z}) => <>{Array.from({length: 26}).map((_, i) => {const k = (i + mod(t * 9, 1)) / 26; return <Part key={i} g="sphere" c={c} o={q20(0.75 * (1 - k))} p={[Math.sin(i * 1.7) * k * 0.8, Math.cos(i * 2.1) * k * 0.8, z - k * 26]} s={0.35 + k * 1.5} shadow={false} />;})}</>;

/** T-33 fuselage with a real opening for the cockpit: the skin inside the opening is pushed down into an open tub */
const T33_BODY = [[6.75, 0], [6.55, 0.2], [5.9, 0.4], [4.8, 0.6], [3.4, 0.76], [1, 0.84], [-1.4, 0.84], [-3.4, 0.7], [-5.2, 0.48], [-6.4, 0.34]];
const openHalf = (z: number) => {const u = Math.abs((z - 2.05) / 1.8); return u >= 1 ? 0 : 0.47 * Math.sqrt(1 - Math.pow(u, 5));};
const t33Shell = (part: 'skin' | 'tub' | 'rim') => keep(`t33-${part}`, () => {
  const c = new THREE.SplineCurve(T33_BODY.map(([z, r]) => new THREE.Vector2(Math.max(0.001, r), z))), pts = c.getPoints(part === 'rim' ? 220 : 520).reverse();
  const radius = (z: number) => {let b = pts[0]; for (const p of pts) if (Math.abs(p.y - z) < Math.abs(b.y - z)) b = p; return b.x;};
  if (part === 'rim') {
    const ring = Array.from({length: 80}).map((_, i) => {const a = (i / 80) * Math.PI * 2, z = 2.05 + 1.8 * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.6), x = Math.sign(Math.sin(a)) * openHalf(z), r = radius(z); return new THREE.Vector3(x, Math.sqrt(Math.max(0, r * r - x * x)) + 0.01, z);});
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 200, 0.05, 8, true);
  }
  const g = new THREE.LatheGeometry(pts, 200); g.rotateX(Math.PI / 2);
  const P = g.attributes.position, ix = g.index!, inside = (i: number) => P.getY(i) > 0 && Math.abs(P.getX(i)) < openHalf(P.getZ(i)), idx: number[] = [];
  for (let k = 0; k < ix.count; k += 3) {const t = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)], open = t.some(inside); if (open === (part === 'tub')) idx.push(...t);}
  if (part === 'tub') for (let i = 0; i < P.count; i++) if (inside(i)) P.setXYZ(i, P.getX(i) * 0.94, -0.14, P.getZ(i));
  g.setIndex(idx); if (part === 'tub') g.computeVertexNormals(); return g;
});
const tubMat = Object.assign(mat('#59645f').clone(), {side: THREE.DoubleSide});

/** Lockheed T-33: straight wings with tip tanks, cheek intakes, two seats in tandem under one long canopy */
const T33: React.FC<{p: Prop; t: number; o: Pose; script: VideoScript}> = ({p, t, o, script}) => {
  const c = dark(p.silhouette, '#b9c0c4'), d = dark(p.silhouette, '#8d969b'), lift = p.canopy === 'open' ? 0.75 : 0, off = p.canopyOff !== undefined && t > p.canopyOff ? t - p.canopyOff : 0;
  const glass = <><Part g="sphere" c="#cfe6ee" o={0.25} p={[0, 0.72, 2]} s={[0.6, 1.12, 2.45]} shadow={false} />
    {[3.75, 2.05, 0.35].map((z, i) => <mesh key={z} material={mat(d)} position={[0, 0.76, z]} scale={[1, i === 1 ? 1.55 : 1.3, 1]} castShadow><torusGeometry args={[i === 1 ? 0.6 : 0.46, 0.035, 8, 28, Math.PI]} /></mesh>)}{[-1, 1].map((sd) => <Part key={sd} g="cyl" c={d} p={[sd * 0.56, 0.78, 2]} s={[0.035, 3.6, 0.035]} r={[Math.PI / 2, 0, 0]} />)}</>;
  return <Posed o={o} s={p.s}>
    <M g={t33Shell('skin')} c={c} /><M g={t33Shell('rim')} c={d} /><mesh geometry={t33Shell('tub')} material={p.silhouette ? mat('#15171a') : tubMat} receiveShadow />
    <M g={lathe('t33n', [[6.82, 0], [6.6, 0.19], [6.2, 0.33], [5.9, 0.408]])} c={dark(p.silhouette, '#2b3034')} />
    {[-1, 1].map((sd) => <React.Fragment key={sd}>
      <Part g="sphere" c={c} p={[sd * 0.82, -0.05, 1.2]} s={[0.35, 0.5, 2.1]} /><Part g="sphere" c="#1d2124" p={[sd * 0.88, -0.05, 2.72]} s={[0.2, 0.34, 0.5]} />
      <M g={slab('t33w', [[0.5, 1.7], [6.3, 0.75], [6.3, -0.55], [0.5, -1.35]], 0.13)} c={c} p={[0, -0.3, 0]} s={[sd, 1, 1]} r={[0, 0, sd * 0.05]} />
      <M g={lathe('tank', [[2.5, 0], [2.3, 0.16], [1.5, 0.36], [0, 0.42], [-1.4, 0.33], [-2.3, 0.1], [-2.5, 0]])} c={dark(p.silhouette, '#c9472e')} p={[sd * 6.45, 0.02, 0.1]} />
      <M g={slab('t33t', [[0.15, 0.75], [2.5, 0.3], [2.5, -0.45], [0.15, -0.65]], 0.08)} c={c} p={[0, 0.5, -5.5]} s={[sd, 1, 1]} />
      {!p.silhouette && <><Roundel p={[sd * 4.4, 0.05, 0.1]} r={[0, 0, sd * 0.05]} s={1.3} /><Roundel p={[sd * 4.4, -0.21, 0.1]} r={[Math.PI, 0, -sd * 0.05]} s={1.3} /><Roundel p={[sd * 0.835, 0.02, -2]} r={[0, 0, -sd * Math.PI / 2]} /></>}
    </React.Fragment>)}
    <M g={slab('t33f', [[0.3, 1.5], [0.9, 0.7], [2.5, -0.1], [2.5, -0.95], [0.3, -1]], 0.1)} c={c} p={[0, 0, -5.3]} r={[0, 0, Math.PI / 2]} />
    {!p.silhouette && [-1, 1].map((sd) => <React.Fragment key={sd}><Part g="box" c="#1f6b3a" p={[sd * 0.08, 1.8, -5.45]} s={[0.05, 0.5, 0.6]} shadow={false} /><Part g="box" c="#f2f2ea" p={[sd * 0.08, 1.8, -5]} s={[0.05, 0.5, 0.24]} shadow={false} /></React.Fragment>)}
    <Burner z={-6.5} r={0.32} t={t} hot={p.hot ?? 1} />
    {/* cockpit: ejection seats, instrument panels; crew = [front seat, rear seat] */}
    {[3.0, 1.15].map((z, j) => <group key={z} position={[0, 0, z]}>
      <Part g="box" c="#2c3235" p={[0, 0.8, -0.4]} s={[0.46, 1.3, 0.12]} r={[-0.08, 0, 0]} /><Part g="box" c="#2c3235" p={[0, 0.2, -0.08]} s={[0.46, 0.14, 0.56]} /><Part g="box" c="#b3252a" p={[0, 1.52, -0.44]} s={[0.32, 0.16, 0.12]} />
      <Part g="box" c="#23282b" p={[0, 0.56, 0.62]} s={[0.66, 0.24, 0.08]} /><Part g="cyl" c="#15181a" p={[-0.1, 0.3, 0.36]} s={[0.025, 0.5, 0.025]} r={[0.2, 0, 0]} />
      {[-0.26, 0, 0.26].map((x) => <Part key={x} g="sphere" c="#9ee6a8" e="#3fae58" p={[x, 0.58, 0.57]} s={[0.075, 0.075, 0.02]} shadow={false} />)}
      {p.crew?.[j] && <group position={[0, -0.36, -0.12]} scale={0.82}><Figure style={resolveStyle(script, p.crew[j]!)} action={(p.rock ?? 0) > 1.5 ? 'struggle' : 'pilot'} t={t} ph={j * 2.1} seed={700 + j} silhouette={p.silhouette} /></group>}
    </group>)}
    {p.canopy === 'gone' ? null : off ? <group position={[off * 1.6, off * 7 - off * off * 1.5, -off * 22]} rotation={[-off * 7, off * 2, off * 3]}>{glass}</group> : <group position={[0, 0, -0.4]} rotation={[-lift, 0, 0]}><group position={[0, 0, 0.4]}>{glass}</group></group>}
    {p.gear && [[0, 4.6], [-1.5, -0.3], [1.5, -0.3]].map(([x, z]) => <group key={`${x}`} position={[x, 0, z]}><Part g="cyl" c={d} p={[0, -0.95, 0]} s={[0.07, 0.95, 0.07]} /><Part g="cyl" c="#1b1b1c" p={[0, -1.45, 0]} s={[0.32, 0.2, 0.32]} r={[0, 0, Math.PI / 2]} /><Part g="cyl" c="#a9b0b3" p={[0, -1.45, 0]} s={[0.15, 0.23, 0.15]} r={[0, 0, Math.PI / 2]} /></group>)}
    {p.trail && <Trail c={p.trail} t={t} z={-6.8} />}
  </Posed>;
};
export const GEAR_Y = 1.77;   // height of a T-33 standing on its wheels

/** F-86 Sabre: nose intake, bubble canopy, swept wings and tail */
const Sabre: React.FC<{p: Prop; t: number; o: Pose}> = ({p, t, o}) => {
  const c = dark(p.silhouette, '#a3aaad'), d = dark(p.silhouette, '#7d868a');
  return <Posed o={o} s={p.s}>
    <M g={lathe('f86', [[5.5, 0.4], [5.3, 0.5], [4, 0.68], [1.5, 0.84], [-1, 0.84], [-3.5, 0.66], [-5.4, 0.4]])} c={c} /><Part g="sphere" c="#111315" p={[0, 0, 5.42]} s={[0.42, 0.42, 0.16]} />
    <Part g="sphere" c={p.silhouette ? '#15171a' : '#22343e'} p={[0, 0.8, 1.9]} s={[0.42, 0.55, 1.25]} />
    {[-1, 1].map((sd) => <React.Fragment key={sd}>
      <M g={slab('f86w', [[0.5, 1.9], [5.6, -2], [5.6, -3], [0.5, -0.9]], 0.12)} c={c} p={[0, -0.3, 0]} s={[sd, 1, 1]} r={[0, 0, sd * 0.05]} /><M g={slab('f86t', [[0.2, 0.7], [2.1, -0.7], [2.1, -1.2], [0.2, -0.5]], 0.07)} c={c} p={[0, 0.35, -4.3]} s={[sd, 1, 1]} />
      <M g={lathe('drop', [[1.5, 0], [1.3, 0.14], [0.5, 0.3], [-0.8, 0.26], [-1.5, 0]])} c={d} p={[sd * 2.7, -0.7, 0]} />{!p.silhouette && <Roundel p={[sd * 4, 0.04, -1.5]} r={[0, 0, sd * 0.05]} s={1.2} />}</React.Fragment>)}
    <M g={slab('f86f', [[0.4, 1.2], [2.5, -0.6], [2.5, -1.4], [0.4, -0.8]], 0.09)} c={c} p={[0, 0, -4]} r={[0, 0, Math.PI / 2]} /><Burner z={-5.5} r={0.38} t={t} hot={1.4} />
    {p.trail && <Trail c={p.trail} t={t} z={-5.8} />}
  </Posed>;
};

/** small 1960s saloon */
const Car: React.FC<{p: Prop; t: number; o: Pose; prog: number; script: VideoScript}> = ({p, t, o, prog, script}) => {
  const c = '#d8cfb4', a = poseAt(p, Math.max(0, prog - 0.01), t), v = Math.hypot(o.pos[0] - a.pos[0], o.pos[2] - a.pos[2]), fast = v > 0.03;
  return <Posed o={o} s={p.s}><group position={[0, fast ? 0.03 * Math.sin(t * 31) : 0, 0]}>
    <Part g="box" c={c} p={[0, 0.72, 0]} s={[1.95, 0.72, 4.9]} /><Part g="box" c={c} p={[0, 1.96, -0.35]} s={[1.6, 0.12, 2]} />
    {[[-0.75, 0.62, -0.28], [0.75, 0.62, -0.28], [-0.75, -1.3, 0.25], [0.75, -1.3, 0.25]].map(([x, z, r], i) => <Part key={i} g="cyl" c={c} p={[x, 1.5, z]} s={[0.05, 0.98, 0.05]} r={[r, 0, 0]} />)}
    <Part g="box" c="#bfe0ea" o={0.15} p={[0, 1.5, -0.32]} s={[1.58, 0.84, 2.1]} shadow={false} /><Part g="box" c="#2b2724" p={[0, 1.12, -0.95]} s={[1.5, 0.42, 0.3]} />
    <Part g="box" c="#2b2724" p={[0, 1.07, -0.25]} s={[1.56, 0.05, 1.7]} /><mesh material={mat("#1b1d1f")} position={[0.38, 1.27, 0.2]} rotation={[-0.45, 0, 0]}><torusGeometry args={[0.17, 0.02, 8, 28]} /></mesh>{p.crew?.[0] && <group position={[0.38, -0.06, -0.42]} scale={0.76}><Figure style={{...resolveStyle(script, p.crew[0]!), noLegs: true} as any} action="pilot" t={t} seed={690} /></group>}
    <Part g="box" c="#c9ced0" p={[0, 0.5, 2.5]} s={[1.95, 0.16, 0.14]} /><Part g="box" c="#c9ced0" p={[0, 0.5, -2.5]} s={[1.95, 0.16, 0.14]} /><Part g="box" c="#3a3d3f" p={[0, 0.8, 2.43]} s={[1, 0.24, 0.08]} />
    {[-0.74, 0.74].map((x) => <React.Fragment key={x}><Part g="sphere" c="#fff2c8" e="#ffdf90" p={[x, 0.82, 2.42]} s={[0.17, 0.17, 0.08]} shadow={false} /><Part g="sphere" c="#c0261f" e="#8a120c" p={[x, 0.82, -2.45]} s={[0.12, 0.12, 0.06]} shadow={false} />
      {[1.5, -1.5].map((z) => <group key={z} position={[x * 1.28, 0.42, z]}><Part g="cyl" c="#1b1b1c" s={[0.42, 0.26, 0.42]} r={[0, 0, Math.PI / 2]} /><Part g="cyl" c="#c9ced0" p={[Math.sign(x) * 0.03, 0, 0]} s={[0.2, 0.26, 0.2]} r={[0, 0, Math.PI / 2]} /></group>)}</React.Fragment>)}</group>
    {fast && Array.from({length: 12}).map((_, i) => {const k = mod(t * 1.3 + i / 12, 1); return <Part key={i} g="sphere" c="#cbb994" o={q20(0.5 * (1 - k))} p={[(random(`cd${i}`) - 0.5) * 2.2 * (1 + k), 0.3 + k * 1.3, -2.6 - k * 5]} s={0.3 + k * 0.9} shadow={false} />;})}
  </Posed>;
};

const Tower: React.FC<{p: Prop; t: number}> = ({p, t}) => <group position={[p.at[0], 0, p.at[1]]} scale={p.s ?? 1} rotation={[0, (p.facing ?? 0) * RAD, 0]}>
  <Part g="box" c="#e3dcc8" p={[0, 4, 0]} s={[4, 8, 4]} /><Part g="box" c="#b3252a" p={[0, 7.6, 0]} s={[4.1, 0.5, 4.1]} /><Part g="box" c="#8a9aa0" p={[0, 8.2, 0]} s={[6, 0.3, 6]} />
  <Part g="box" c="#22343e" e="#1b3a48" p={[0, 9.4, 0]} s={[5, 2, 5]} />{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Part key={`${x}${z}`} g="cyl" c="#e3dcc8" p={[x * 2.5, 9.4, z * 2.5]} s={[0.1, 2, 0.1]} />))}<Part g="box" c="#e3dcc8" p={[0, 10.6, 0]} s={[5.8, 0.35, 5.8]} />
  <Part g="cyl" c="#5a5f62" p={[0, 12, 0]} s={[0.06, 2.6, 0.06]} /><Part g="sphere" c="#ff3a2a" e={Math.sin(t * 10.3) > 0 ? '#ff2010' : '#3a0804'} p={[0, 13.3, 0]} s={0.24} shadow={false} />{Math.sin(t * 10.3) > 0 && <pointLight color="#ff3020" intensity={60} distance={20} position={[0, 13, 2]} />}
  {[1.8, 4.6].flatMap((y) => [-1, 1].map((x) => <Part key={`${x}${y}`} g="box" c="#2f3c42" p={[x, y, 2.02]} s={[0.9, 1, 0.06]} />))}</group>;

/** big round radar scope: sweep once every two beats; `off` = no contact for the aircraft being hunted, otherwise blips */
const Radar: React.FC<{p: Prop; t: number; bpm: number}> = ({p, t, bpm}) => {
  const a = -t * (bpm / 60) * Math.PI, R = 2.5;
  return <group position={[p.at[0], p.y ? 0 : 2.9, p.at[1]]} scale={p.s ?? 1}>
    <Part g="cyl" c="#3a4246" p={[0, 0, -0.15]} s={[R + 0.35, 0.3, R + 0.35]} r={[Math.PI / 2, 0, 0]} /><Part g="cyl" c="#06180d" e="#04160a" p={[0, 0, 0]} s={[R, 0.1, R]} r={[Math.PI / 2, 0, 0]} />
    {[0.8, 1.6, 2.4].map((r) => <mesh key={r} position={[0, 0, 0.07]}><torusGeometry args={[r, 0.014, 6, 64]} /><meshBasicMaterial color="#2f9a50" /></mesh>)}{[0, 1].map((k) => <mesh key={k} position={[0, 0, 0.07]} rotation={[0, 0, (k * Math.PI) / 2]}><boxGeometry args={[R * 2, 0.014, 0.01]} /><meshBasicMaterial color="#1f6b38" /></mesh>)}
    {Array.from({length: 14}).map((_, i) => <mesh key={i} position={[0, 0, 0.09]} rotation={[0, 0, a + i * 0.075]}><circleGeometry args={[R * 0.98, 6, 0, 0.078]} /><meshBasicMaterial color="#5dff8a" transparent opacity={0.55 * Math.pow(1 - i / 14, 1.6)} depthWrite={false} /></mesh>)}
    {[[1.15, 0.7], [1.5, 0.5], [1.25, 2.5], [1.6, 2.65]].map(([r, an], i) => {const g = mod(an - a, Math.PI * 2) / (Math.PI * 2), x = r + 0.05 * Math.sin(t + i); return <mesh key={i} position={[Math.cos(an) * x, Math.sin(an) * x, 0.11]}><circleGeometry args={[0.075, 16]} /><meshBasicMaterial color="#c8ffd6" transparent opacity={Math.pow(1 - g, 2)} /></mesh>;})}
    <pointLight color="#5dff8a" intensity={26} distance={12} position={[0, 0, 2.2]} /></group>;
};

export const FLYERS = ['t33', 'sabre', 'car'];
export const FlightProp: React.FC<{p: Prop; t: number; prog: number; script: VideoScript}> = ({p, t, prog, script}) => {
  if (p.off !== undefined && t > p.off) return null;
  const o = poseAt(p, prog, t);
  switch (p.type) {
    case 't33': return <T33 p={p} t={t} o={o} script={script} />;
    case 'sabre': return <Sabre p={p} t={t} o={o} />;
    case 'car': return <Car p={p} t={t} o={o} prog={prog} script={script} />;
    case 'tower': return <Tower p={p} t={t} />;
    case 'radar': return <Radar p={p} t={t} bpm={script.bpm ?? 100} />;
    default: return null;
  }
};

// ---------- places ----------
const Cloud: React.FC<{i: number; p: V3; s: number; o?: number}> = ({i, p, s, o = 0.9}) => <group position={p} scale={s}>{[0, 1, 2, 3, 4].map((j) => <Part key={j} g="sphere" c="#ffffff" o={o} p={[(j - 2) * 1.5, random(`cy${i}${j}`) * 0.9, random(`cz${i}${j}`) * 1.4]} s={[1.5 + random(`cs${i}${j}`), 0.9 + random(`ct${i}${j}`) * 0.7, 1.3]} shadow={false} />)}</group>;
/** terrain rushing towards -z under aircraft that fly towards +z */
export const FlightSet: React.FC<{set: string; t: number; scroll?: number}> = ({set, t, scroll = 1}) => {
  const V = 62 * scroll, L = 260, z = (k: number, v = V) => mod(k * L - v * t, L) - 110;   // scroll 0 = the ground stands still
  if (set === 'sky') return <>{Array.from({length: 34}).map((_, i) => {const x = (random(`kx${i}`) - 0.5) * 150; return <Cloud key={i} i={i} p={[x, (Math.abs(x) < 16 ? 20 : 26) + random(`ky${i}`) * (Math.abs(x) < 16 ? 5 : 26), z(random(`kz${i}`), 38)]} s={1.2 + random(`ks${i}`) * 2} />;})}</>;
  if (set === 'badlands') return <>   {/* dry scrub country outside the city */}
    {Array.from({length: 26}).map((_, i) => <Part key={`d${i}`} g="sphere" c={i % 2 ? '#d9b57c' : '#cba468'} p={[(i % 2 ? 1 : -1) * (16 + random(`dx${i}`) * 45), -0.8, z(random(`dz${i}`))]} s={[9 + random(`da${i}`) * 9, 2 + random(`db${i}`) * 4.5, 8]} r={[0, random(`dr${i}`) * 3, 0]} shadow={false} />)}
    {Array.from({length: 90}).map((_, i) => {const x = (random(`bx${i}`) - 0.5) * 90; return <Part key={`b${i}`} g="sphere" c={['#7f8a4a', '#94984f', '#6c7a42'][i % 3]} p={[x, 0.3, z(random(`bz${i}`))]} s={[0.9, 0.7 + random(`bh${i}`) * 0.6, 0.9]} />;})}
    {Array.from({length: 30}).map((_, i) => {const sd = i % 2 ? 1 : -1, s = 0.9 + random(`ts${i}`) * 0.7; return <group key={`t${i}`} position={[sd * (8.5 + random(`tx${i}`) * 26), 0, z(random(`tz${i}`))]} scale={s}><Part g="cyl" c="#7a5a3a" p={[0, 1.3, 0]} s={[0.18, 2.6, 0.18]} /><Part g="sphere" c={i % 3 ? '#6d8040' : '#5d7238'} p={[0, 3.2, 0]} s={[2.1, 1, 2.1]} /><Part g="sphere" c="#7c8c48" p={[0.9, 2.7, 0.4]} s={[1.2, 0.7, 1.2]} /></group>;})}
    {Array.from({length: 22}).map((_, i) => <Part key={`r${i}`} g="sphere" c="#a88a62" p={[(random(`rx${i}`) - 0.5) * 60, 0.1, z(random(`rz${i}`))]} s={[1.2, 0.6, 1]} />)}</>;
  if (set === 'delta') return <>   {/* river mouth: grey mud, channels shining between mangroves */}
    {Array.from({length: 34}).map((_, i) => <Part key={`w${i}`} g="sphere" c={i % 2 ? '#7fa3a8' : '#6f959c'} p={[(random(`wx${i}`) - 0.5) * 90, 0.02, z(random(`wz${i}`))]} s={[7 + random(`wa${i}`) * 12, 0.05, 3 + random(`wb${i}`) * 5]} r={[0, (random(`wr${i}`) - 0.5) * 0.8, 0]} shadow={false} />)}
    {Array.from({length: 76}).map((_, i) => {const x = (random(`gx${i}`) - 0.5) * 84, k = Math.abs(x) < 7 ? 0.5 : 1; return <Part key={`g${i}`} g="sphere" c={['#4f6b3a', '#5f7a42', '#466236'][i % 3]} p={[x, 0.4 * k, z(random(`gz${i}`))]} s={[(1.6 + random(`ga${i}`) * 1.6) * k, (0.9 + random(`gb${i}`)) * k, 1.7 * k]} />;})}
    {Array.from({length: 40}).map((_, i) => <Part key={`m${i}`} g="sphere" c="#8f8266" p={[(random(`mx${i}`) - 0.5) * 70, 0, z(random(`mz${i}`))]} s={[4, 0.2, 1.6]} shadow={false} />)}</>;
  if (set === 'ops') return <>   {/* dark operations room */}
    <Part g="box" c="#1f2a2c" p={[0, 4, -6]} s={[30, 10, 0.4]} />{[-1, 1].map((sd) => <Part key={sd} g="box" c="#1a2325" p={[sd * 8, 4, 0]} s={[0.4, 10, 20]} />)}
    {[-4.4, 4.4].map((x) => <group key={x} position={[x, 0, -3.6]}><Part g="box" c="#3a4649" p={[0, 0.9, 0]} s={[2.6, 1.8, 1.2]} /><Part g="box" c="#2c3638" p={[0, 2, -0.2]} s={[2.6, 1.2, 0.8]} r={[-0.3, 0, 0]} />{[-0.8, -0.3, 0.2, 0.7].map((q, j) => <Part key={q} g="sphere" c={j % 2 ? '#ffb040' : '#ff4a30'} e={Math.sin(t * 6 + j * 2 + x) > 0 ? (j % 2 ? '#ff9010' : '#ff2010') : '#200a04'} p={[q, 2.1, 0.28]} s={0.07} shadow={false} />)}</group>)}</>;
  // airbase: runway along z (|x| < 7), taxiway at x = -18, apron with hangars beyond it
  return <>
    <Part g="box" c="#6d6f70" p={[0, 0.02, 0]} s={[14, 0.05, 290]} shadow={false} /><Part g="box" c="#77797a" p={[-18, 0.02, 0]} s={[7, 0.05, 290]} shadow={false} /><Part g="box" c="#85878a" p={[-33, 0.015, -8]} s={[22, 0.05, 90]} shadow={false} /><Part g="box" c="#77797a" p={[-9, 0.018, 34]} s={[18, 0.05, 8]} shadow={false} />
    {Array.from({length: 24}).map((_, i) => <Part key={i} g="box" c="#f0eee4" p={[0, 0.06, 138 - i * 12]} s={[0.35, 0.03, 6]} shadow={false} />)}{[-6.6, 6.6].map((x) => <Part key={x} g="box" c="#f0eee4" p={[x, 0.06, 0]} s={[0.2, 0.03, 288]} shadow={false} />)}<Part g="box" c="#e0b43a" p={[-18, 0.06, 0]} s={[0.18, 0.03, 288]} shadow={false} />
    {[20, -4, -28].map((z0, i) => <group key={z0} position={[-52, 0, z0]} rotation={[0, Math.PI / 2, 0]}><Part g="box" c={i % 2 ? '#8f9a86' : '#9aa38e'} p={[0, 3.2, 0]} s={[20, 6.4, 16]} /><mesh material={mat('#747f6c')} position={[0, 6.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10.1, 1, 3.6]} castShadow><cylinderGeometry args={[1, 1, 16.4, 28]} /></mesh><Part g="box" c="#2c312c" p={[0, 2.7, 8]} s={[14, 5.4, 0.2]} /></group>)}
    {Array.from({length: 70}).map((_, i) => {const k = i % 3, x = k === 0 ? 10 + random(`ax${i}`) * 40 : k === 1 ? -12.5 + random(`ax${i}`) * 3 : 9 + random(`ax${i}`) * 12; return <Part key={`s${i}`} g="sphere" c={['#93984f', '#7f8a4a', '#a39a5c'][i % 3]} p={[x, 0.25, 90 - random(`az${i}`) * 190]} s={[0.9, 0.6 + random(`ah${i}`) * 0.5, 0.9]} />;})}
    <group position={[11, 0, 24]}><Part g="cyl" c="#e9e4d6" p={[0, 2.2, 0]} s={[0.07, 4.4, 0.07]} />{[0, 1, 2, 3].map((j) => <Part key={j} g="cyl" c={j % 2 ? '#f2efe4' : '#e0592a'} p={[0.35 + j * 0.55, 4.2 + 0.06 * Math.sin(t * 7 + j) - j * 0.05, 0]} s={[0.3 - j * 0.045, 0.56, 0.3 - j * 0.045]} r={[0, 0, Math.PI / 2 - 0.1]} />)}</group></>;
};
/** air rushing past the lens: thin streaks along z */
export const Streaks: React.FC<{t: number; c: V3}> = ({t, c}) => <>{Array.from({length: 60}).map((_, i) => {const a = random(`la${i}`) * Math.PI * 2, r = 3.2 + random(`lr${i}`) * 9; return <Part key={i} g="cyl" c="#ffffff" o={0.5} p={[c[0] + Math.cos(a) * r, Math.max(0.3, c[1] + Math.sin(a) * r), c[2] + 30 - mod(t * (95 + random(`lv${i}`) * 50) + random(`lz${i}`) * 60, 60)]} s={[0.022, 2.2 + random(`ll${i}`) * 2.6, 0.014]} r={[Math.PI / 2, 0, 0]} shadow={false} />;})}</>;
