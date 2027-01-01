import React from 'react';
import {random} from 'remotion';
import * as THREE from 'three';
import {Part, mat} from './clay';
import {Hat, Weapon} from './Figure';
import type {Action, Style} from './types';

// "Human" build: believable proportions (≈7 heads tall, slightly exaggerated), knees + elbows, eyelids, nose, lips.
// Face centre stays at y ≈ 2.08 so camera recipes work for both builds.
type Face = 'neutral' | 'smug' | 'shocked' | 'happy' | 'angry' | 'worried' | 'determined' | 'pain';
type HP = {tL: number; tR: number; kL: number; kR: number; aLx: number; aLo: number; eL: number; aRx: number; aRo: number; eR: number;
  lean: number; dy: number; bob: number; jx: number; fwd: number; lie: boolean; prone: boolean; nade: boolean; wrot: number; weapon: boolean;
  headTilt: number; headYaw: number; face: Face; flash: boolean};

const HIP = 1.02, THIGH = 0.47, SHIN = 0.47;
const KNEEL = {tL: -1.5, kL: 1.5, tR: 0.05, kR: 1.6, dy: -0.46};
const CROUCH = {tL: -1.25, kL: 1.95, tR: -0.7, kR: 1.7, dy: -0.42};

/** Lungi: one wrapped cloth from waist to mid-calf, lofted round both legs, so it keeps its length and colour in every pose. */
const clothMats: Record<string, THREE.Material> = {};
const clothMat = (c: string) => clothMats[c] ??= Object.assign(mat(c).clone(), {side: THREE.DoubleSide});
const LUNGI_HEM = 0.3;   // how far down the shin it reaches
const Lungi: React.FC<{P: HP; g: number; c: string; band: string}> = ({P, g, c, band}) => {
  const build = (from: number, to: number, rows: number, grow: number) => {
    const N = 36, pos: number[] = [], idx: number[] = [];
    const at = (d: number, th: number, kn: number) => {   // d = distance down the leg from the hip (negative = waist): centre y, z and the cloth's front normal
      if (d < 0) return [HIP - d, 0, 0, 1];
      const bend = th + kn * THREE.MathUtils.smoothstep(d, THIGH - 0.12, THIGH + 0.12), q = Math.min(d, THIGH), e = Math.max(0, d - THIGH);
      const u = Math.min(1, d / 0.12);
      return [HIP - q * Math.cos(th) - e * Math.cos(th + kn), -q * Math.sin(th) - e * Math.sin(th + kn), -Math.sin(bend) * u, Math.cos(bend * u)];
    };
    for (let i = 0; i <= rows; i++) {
      const d = from + ((to - from) * i) / rows, L = at(d, P.tL, P.kL), R = at(d, P.tR, P.kR), v = Math.max(0, d) / (THIGH + LUNGI_HEM);
      const rx0 = (0.122 + 0.024 * v + grow) * g, rz = (0.16 + 0.02 * v + grow) * g;
      for (let j = 0; j < N; j++) {
        const a = (j / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), w = THREE.MathUtils.smoothstep(ca, -0.35, 0.35), m = (k: number) => R[k] + (L[k] - R[k]) * w;
        pos.push((w * 2 - 1) * 0.125 * g + rx0 * ca, m(0) + m(2) * rz * sa, m(1) + m(3) * rz * sa);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < N; j++) {const a = i * N + j, b = i * N + ((j + 1) % N); idx.push(a, b, a + N, b, b + N, a + N);}
    const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geom.setIndex(idx); geom.computeVertexNormals(); return geom;
  };
  const key = [P.tL, P.kL, P.tR, P.kR, g].join();
  const geoms = React.useMemo(() => [build(-0.13, THIGH + LUNGI_HEM, 26, 0), build(THIGH + LUNGI_HEM - 0.075, THIGH + LUNGI_HEM - 0.045, 2, 0.006), build(THIGH + LUNGI_HEM - 0.03, THIGH + LUNGI_HEM + 0.004, 2, 0.006)], [key]);
  React.useEffect(() => () => geoms.forEach((x) => x.dispose()), [geoms]);
  return <>{geoms.map((x, i) => <mesh key={i} geometry={x} material={clothMat(i ? band : c)} castShadow receiveShadow />)}</>;
};

function humanPose(a: Action, t: number, ph: number, armed: boolean): HP {
  const P: HP = {tL: 0, tR: 0, kL: 0.05, kR: 0.05, aLx: 0.05, aLo: 0.1, eL: -0.15, aRx: armed ? -0.35 : 0.05, aRo: 0.1, eR: armed ? -1.1 : -0.15,
    lean: 0, dy: 0, bob: 0.01 * Math.sin(t * 2.5 + ph), jx: 0, fwd: 0, lie: false, prone: false, nade: false, wrot: -2.15, weapon: armed,
    headTilt: 0, headYaw: 0, face: 'neutral', flash: false};
  const aimArms = () => {P.aRx = -1.3; P.eR = -0.35; P.aRo = -0.15; P.aLx = -1.35; P.aLo = -0.45; P.eL = -0.55; P.wrot = 0.05;
    P.face = 'determined'; P.headTilt = 0.08; P.flash = armed && ((t * 5 + ph) % 1) < 0.22; };
  switch (a) {
    case 'march': {const s = Math.sin(t * 6.5 + ph); P.tL = -s * 0.45; P.tR = s * 0.45; P.kL = Math.max(0.05, s * 0.7); P.kR = Math.max(0.05, -s * 0.7);
      P.aLx = s * 0.45; if (!armed) P.aRx = -s * 0.45; P.bob = Math.abs(s) * 0.05; P.face = armed ? 'determined' : 'neutral'; break;}
    case 'run': {const s = Math.sin(t * 12 + ph); P.tL = -s * 0.8; P.tR = s * 0.8; P.kL = Math.max(0.1, s * 1.3); P.kR = Math.max(0.1, -s * 1.3);
      P.aLx = s * 0.9; P.eL = -1.3; if (!armed) {P.aRx = -s * 0.9; P.eR = -1.3;} P.lean = 0.3; P.bob = Math.abs(s) * 0.1; P.face = 'worried'; break;}
    case 'fight': {const l = Math.max(0, Math.sin(t * 5 + ph)); P.tL = -0.45; P.tR = 0.35; P.kL = 0.3; aimArms(); P.flash = false;
      P.lean = 0.1 + 0.2 * l; P.fwd = l * 0.3; P.face = 'angry'; break;}
    case 'aim': P.tL = -0.25; P.tR = 0.2; P.kL = 0.15; aimArms(); break;
    case 'cover': P.tL = -0.25; P.tR = 0.2; P.kL = 0.15; aimArms(); P.flash = false; break;   // gun levelled, not firing
    case 'kneel_aim': Object.assign(P, KNEEL); aimArms(); break;
    case 'kneel': Object.assign(P, KNEEL); P.lean = 0.3; P.headTilt = 0.35; P.aLx = -0.5; P.eL = -0.6; P.aRx = -0.2; P.eR = -0.3;
      P.weapon = false; P.face = 'pain'; P.bob = 0.008 * Math.sin(t * 2); break;
    case 'crouch': Object.assign(P, CROUCH); P.lean = 0.35; P.aRx = -0.8; P.eR = -0.9; P.aLx = -0.9; P.eL = -0.9; P.aLo = -0.2; P.wrot = -0.6;
      P.face = 'determined'; break;
    case 'pilot': case 'struggle': {const q = a === 'struggle' ? 1 : 0, s = Math.sin(t * (q ? 9 : 2.1) + ph), s2 = Math.sin(t * (q ? 7.3 : 1.3) + ph * 2);   // seated, right hand on the stick, left on the throttle
      P.tL = P.tR = -1.5; P.kL = P.kR = 1.1; P.aRx = -0.75 + 0.1 * s + 0.1 * q * s2; P.eR = -0.95 - 0.12 * s2; P.aRo = -0.1; P.aLx = -0.6 - 0.2 * q * s2; P.eL = -1.1 + 0.15 * q * s; P.aLo = 0.05;
      P.weapon = false; P.jx = q * 0.05 * s; P.headYaw = (q ? 0.18 : 0.3) * s2; P.headTilt = q ? 0.08 * s : 0; P.lean = q * 0.12; P.face = q ? 'angry' : 'determined'; break;}
    case 'climb': {const s = Math.sin(t * 5 + ph); P.tL = -0.7 - 0.5 * s; P.kL = 1 + 0.4 * s; P.tR = -0.7 + 0.5 * s; P.kR = 1 - 0.4 * s; P.aLx = -2.2 - 0.4 * s; P.aRx = -2.2 + 0.4 * s; P.eL = P.eR = -0.5; P.lean = 0.2; P.weapon = false; P.face = 'determined'; break;}
    case 'halt': P.aLx = -2.75; P.aLo = 0.25; P.eL = -0.6; P.face = 'determined'; P.headYaw = 0.1; break;
    case 'salute': P.aRx = -1.05; P.aRo = 1.0; P.eR = -2.35; P.weapon = false; P.face = 'determined'; P.headTilt = -0.04; break;
    case 'determined': P.face = 'determined'; P.headTilt = -0.04; if (armed) {P.aRx = -0.5; P.eR = -1.2; P.aLx = -0.7; P.aLo = -0.3; P.eL = -1.0; P.wrot = -1.6;} break;
    case 'shiver': P.aLx = P.aRx = -0.9; P.aLo = P.aRo = -0.75; P.eL = P.eR = -1.6; P.jx = Math.sin(t * 9 + ph) * 0.012;
      P.lean = 0.12; P.weapon = false; P.face = 'worried'; P.headTilt = 0.15; break;
    case 'trudge': {const s = Math.sin(t * 3.5 + ph); P.tL = -s * 0.25; P.tR = s * 0.25; P.kL = Math.max(0.05, s * 0.4); P.kR = Math.max(0.05, -s * 0.4);
      P.lean = 0.25; P.aLx = P.aRx = -0.7; P.aLo = P.aRo = -0.6; P.eL = P.eR = -1.5; P.weapon = false; P.face = 'worried'; P.headTilt = 0.2; break;}
    case 'cheer': {const w = t * 9 + ph; P.aLx = -2.9 + 0.2 * Math.sin(w); P.aRx = -2.9 + 0.2 * Math.sin(w + 1); P.aLo = P.aRo = 0.25;
      P.eL = P.eR = -0.2; P.bob = Math.abs(Math.sin(w)) * 0.12; P.wrot = 0; P.face = 'happy'; break;}
    case 'wave': P.aRx = -2.5; P.aRo = 0.5 + 0.35 * Math.sin(t * 10 + ph); P.eR = -0.5; P.face = 'happy'; P.weapon = false; break;
    case 'point': P.aRx = -1.55; P.eR = -0.05; P.aLo = 0.45; P.eL = -1.2; P.face = 'smug'; P.weapon = false; break;
    case 'napoleon': P.aRx = -0.6; P.aRo = -0.6; P.eR = -1.6; P.aLx = 0.4; P.eL = -0.9; P.face = 'smug'; P.weapon = false; break;
    case 'smug': P.aLo = P.aRo = 0.35; P.eL = P.eR = -1.4; P.face = 'smug'; P.headTilt = -0.08; P.weapon = false; break;
    case 'angry': P.aLx = P.aRx = -0.4; P.eL = P.eR = -1.2; P.aLo = P.aRo = 0.2; P.lean = 0.1; P.face = 'angry'; break;
    case 'sad': P.headTilt = 0.35; P.lean = 0.08; P.face = 'worried'; P.weapon = false; break;
    case 'shocked': P.aLx = P.aRx = -2.5; P.aLo = P.aRo = -0.3; P.eL = P.eR = -1.6; P.lean = -0.1; P.weapon = false; P.face = 'shocked'; break;
    case 'crawl': {const s = Math.sin(t * 4.2 + ph); P.prone = true; P.weapon = false; P.lean = -0.28; P.headTilt = -0.95; P.headYaw = s * 0.08;   // flat on the belly, elbow over elbow
      P.aLx = -2.55 - s * 0.35; P.aRx = -2.55 + s * 0.35; P.eL = -0.75 + s * 0.35; P.eR = -0.75 - s * 0.35; P.aLo = P.aRo = 0.3;
      P.tL = -0.1 - Math.max(0, s) * 0.45; P.tR = -0.1 - Math.max(0, -s) * 0.45; P.kL = 0.15 + Math.max(0, s) * 0.7; P.kR = 0.15 + Math.max(0, -s) * 0.7; P.bob = 0.02 * Math.abs(s); P.fwd = s * 0.04; P.face = 'determined'; break;}
    case 'throw': {const u = (t % 1.8) / 1.8, k = (a0: number, b0: number) => {const q = Math.max(0, Math.min(1, (u - a0) / (b0 - a0))); return q * q * (3 - 2 * q);};   // grenade: wind up, release at a quarter of the 3-beat cycle, follow through
      const w = k(0, 0.16), r = k(0.18, 0.27), d = k(0.5, 0.95); P.weapon = false; P.tL = -0.45; P.kL = 0.35; P.tR = 0.4; P.kR = 0.25; P.dy = -0.06;
      P.aRx = -0.4 - 2.9 * w + 2.3 * r + 0.6 * d; P.eR = -1.5 * w + 1.3 * r - 0.3 * d; P.aRo = 0.25; P.aLx = -1.4 * w + 1.1 * r; P.eL = -0.3; P.lean = -0.22 * w + 0.6 * r - 0.3 * d; P.nade = u < 0.25; P.face = 'angry'; break;}
    case 'box': {const u = t / 0.6, n = Math.floor(u + 0.15), f = u + 0.15 - n, x = f < 0.15 ? f / 0.15 : Math.max(0, 1 - (f - 0.3) / 0.35), e = Math.min(1, x), r = (n + (ph > 3 ? 1 : 0)) % 2 === 0;   // one straight punch a beat, landing on it, left and right in turn
      P.weapon = false; P.tL = -0.4; P.kL = 0.35; P.tR = 0.35; P.kR = 0.3; P.dy = -0.05; P.bob = 0.03 * Math.abs(Math.sin(u * Math.PI * 2)); P.lean = 0.12 + 0.1 * e; P.fwd = 0.1 * e; P.face = 'determined'; P.headTilt = 0.1;
      P.aRx = -0.75 - 0.8 * (r ? e : 0); P.eR = -2.15 + 2 * (r ? e : 0); P.aLx = -0.75 - 0.8 * (r ? 0 : e); P.eL = -2.15 + 2 * (r ? 0 : e); P.aLo = P.aRo = -0.12; break;}
    case 'fallen': P.lie = true; P.aLo = 1.2; P.aRo = 0.9; P.weapon = false; P.face = 'pain'; break;
  }
  // aiming: solve the gun pitch so the barrel is level whatever the arm angle and body lean
  if (a === 'aim' || a === 'kneel_aim' || a === 'cover') P.wrot = -Math.PI / 2 - P.aRx - P.lean + 0.04;
  return P;
}

// ---- arm IK for aiming: the gun is held against the shoulder; the arms are solved to reach grip and forestock.
const UPPER = 0.35, HAND = [0, -0.34, 0.01];
type V3 = [number, number, number];
const rx = (v: V3, a: number): V3 => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];
const rz = (v: V3, a: number): V3 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
const ry = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
function handPos(s: number, g: number, ax: number, ao: number, el: number): V3 {
  const fore = rx(HAND as V3, el), loc: V3 = [fore[0], fore[1] - UPPER, fore[2]];
  const w = rx(rz(loc, s * ao), ax);
  return [s * 0.3 * g + w[0], 0.72 + w[1], w[2]];
}
const ikCache = new Map<string, [number, number, number]>();
function solveArm(s: number, g: number, target: V3): [number, number, number] {
  const key = s + '|' + g.toFixed(2) + '|' + target.map((x) => x.toFixed(3)).join(',');
  const hit = ikCache.get(key); if (hit) return hit;
  let q = [-1.2, 0, -0.8], step = 0.3;
  const lim = [[-3, 0.5], [-1.3, 1.3], [-2.5, 0]];
  const err = (p: number[]) => {const hp = handPos(s, g, p[0], p[1], p[2]);
    return (hp[0] - target[0]) ** 2 + (hp[1] - target[1]) ** 2 + (hp[2] - target[2]) ** 2 + 0.002 * p[1] * p[1];};
  let e = err(q);
  for (let it = 0; it < 400 && step > 1e-4; it++) {
    let improved = false;
    for (let i = 0; i < 3; i++) for (const d of [step, -step]) {
      const n = q.slice(); n[i] = Math.max(lim[i][0], Math.min(lim[i][1], n[i] + d)); const ne = err(n);
      if (ne < e) {q = n; e = ne; improved = true;}
    }
    if (!improved) step /= 2;
  }
  const out = q as [number, number, number]; ikCache.set(key, out); return out;
}
// gun geometry per weapon (scaled): butt length behind the trigger, forestock distance ahead of it, muzzle
const GUN: Record<string, {butt: number; fore: number; muzzle: number}> = {
  smg: {butt: 0.45, fore: 0.3, muzzle: -0.66}, rifle: {butt: 0.55, fore: 0.44, muzzle: -1.05}, slr: {butt: 0.5, fore: 0.4, muzzle: -0.98}, lmg: {butt: 0.52, fore: 0.2, muzzle: -1.13},
  musket: {butt: 0.5, fore: 0.45, muzzle: -1.35}, pistol: {butt: 0.1, fore: 0, muzzle: -0.3},
};
const GS = 0.78;

// [brow lift, brow tilt, upper-lid droop]
const FACE: Record<Face, [number, number, number]> = {neutral: [0, 0.08, 0.06], smug: [0.02, -0.15, 0.3], shocked: [0.04, -0.2, 0],
  happy: [0.02, -0.1, 0.25], angry: [-0.02, 0.4, 0.2], worried: [0.02, -0.4, 0.3], determined: [-0.014, 0.22, 0.16], pain: [0, -0.35, 0.6]};

/** dress cut as two smooth shapes that meet under a sash */
const dressGeo: Record<string, THREE.BufferGeometry> = {};
const dressPart = (k: 'bodice' | 'long' | 'frock') => dressGeo[k] ??= (() => {
  const P: Record<string, number[][]> = {bodice: [[0.215, 0.06], [0.215, 0.12], [0.25, 0.3], [0.295, 0.48], [0.3, 0.6], [0.26, 0.7], [0.17, 0.765], [0.08, 0.79]],
    long: [[0.43, 0.05], [0.41, 0.2], [0.34, 0.55], [0.29, 0.85], [0.25, 1], [0.21, 1.07]], frock: [[0.42, 0.5], [0.415, 0.53], [0.36, 0.72], [0.29, 0.92], [0.235, 1.03], [0.21, 1.07]]};
  return new THREE.LatheGeometry(new THREE.SplineCurve(P[k].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(30), 40);
})();

export const HumanFigure: React.FC<{style: Style; action: Action; t: number; ph?: number; seed?: number; silhouette?: boolean; wobble?: boolean}> =
  ({style: k, action, t, ph = 0, seed = 0, silhouette = false, wobble = false}) => {
  const armed = k.weapon !== 'none';
  const P = humanPose(action, t, ph, armed);
  const c = (x: string) => (silhouette ? '#161214' : x);
  const g = (k as any).girth ?? 1;
  const boil = wobble ? (random(`b${seed}-${Math.round(t * 15)}`) - 0.5) * 0.012 : 0;
  const [browY, browTilt, lid] = FACE[P.face];
  const lip = '#9a5a48';
  const longFace = k.face === 'long', thinMo = k.mustache === 'thin';
  const coversHair = ['helmet', 'roman_helmet', 'knight_helmet', 'viking_helmet', 'kabuto', 'nemes', 'turban', 'flight_helmet'].includes(k.hat);

  const shade = (hex: string, f: number) => {  // darker/lighter variant of a colour for seams, flaps, soles
    const n = parseInt(hex.slice(1), 16), ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
  };
  const military = k.belts, bare = k.gloves || k.vest, frock = (k.dress as any) === 'frock', sleeve = bare ? k.skin : k.coat, fore = frock ? k.skin : sleeve, legC = frock ? k.skin : k.pants;   // boxing gloves = sleeveless vest
  const gun = GUN[k.weapon] ?? GUN.rifle;
  const gunNode = <>
    <Weapon w={k.weapon} c={c} t={t} />
    {P.flash && <>
      <Part g="cone" c="#ffd27a" e="#ffb347" p={[0, gun.muzzle - 0.08, 0.015]} s={[0.1, 0.4, 0.1]} r={[Math.PI, 0, 0]} shadow={false} />
      {!silhouette && <pointLight color="#ffb060" intensity={10} distance={5} position={[0, gun.muzzle - 0.1, 0]} />}
    </>}
  </>;
  // aiming: butt in the right shoulder pocket, torso bladed (left shoulder forward), gun level and pointing straight ahead
  const aimRig = P.weapon && (action === 'aim' || action === 'kneel_aim' || action === 'cover') && k.weapon !== 'pistol' ? (() => {
    const tw = -0.55;
    const dir = ry(rx([0, 0, 1], -P.lean), -tw);            // world-forward expressed in the torso frame
    const butt: V3 = [-0.14 * g, 0.84, 0.12];
    const along = (d: number, drop: number): V3 => [butt[0] + dir[0] * d, butt[1] + dir[1] * d - drop, butt[2] + dir[2] * d];
    const trig = along(gun.butt * GS, 0), fore = along((gun.butt + gun.fore) * GS, 0.03);
    const R = solveArm(-1, g, [trig[0], trig[1] - 0.045, trig[2]]), L = solveArm(1, g, [fore[0], fore[1] - 0.05, fore[2]]);
    return {tw, trig, R, L};
  })() : null;
  // submachine gun at the ready: both hands on it, held across the waist
  const lowRig = P.weapon && k.weapon === 'smg' && ['determined', 'crouch', 'idle'].includes(action) ? (() => {
    const yaw = 0.95, dir = ry(rx([0, 0, 1], -P.lean), yaw), butt: V3 = [-0.24 * g, 0.34, 0.2];
    const along = (d: number, drop: number): V3 => [butt[0] + dir[0] * d, butt[1] + dir[1] * d - drop, butt[2] + dir[2] * d];
    const trig = along(gun.butt * GS * 0.5, 0), fore = along((gun.butt * 0.5 + gun.fore) * GS, 0.03);
    return {yaw, trig, R: solveArm(-1, g, [trig[0], trig[1] - 0.045, trig[2]]), L: solveArm(1, g, [fore[0], fore[1] - 0.05, fore[2]])};
  })() : null;
  if (lowRig) {[P.aRx, P.aRo, P.eR] = lowRig.R; [P.aLx, P.aLo, P.eL] = lowRig.L;}
  const thighC = k.lungi ?? k.pants;
  if (aimRig) {[P.aRx, P.aRo, P.eR] = aimRig.R; [P.aLx, P.aLo, P.eL] = aimRig.L;}
  const leg = (s: 1 | -1, th: number, kn: number) => (
    <group position={[s * 0.125 * g, HIP, 0]} rotation={[th, 0, 0]}>
      {!k.lungi && <Part g="capsule" c={c(legC)} p={[0, -THIGH / 2 + 0.02, 0]} s={[0.2 * g, 0.26, 0.21 * g]} />}
      <group position={[0, -THIGH, 0]} rotation={[kn, 0, 0]}>
        {k.lungi   // the cloth is the whole surface: only the shin below the hem shows
          ? <Part g="cyl" c={c(k.pants)} p={[0, -LUNGI_HEM, 0]} s={[0.07, 0.1, 0.075]} />
          : <><Part g="sphere" c={c(legC)} p={[0, 0, 0.01]} s={[0.095, 0.09, 0.1]} /><Part g="capsule" c={c(legC)} p={[0, -0.16, 0]} s={[0.165, 0.17, 0.17]} /></>}
        <Part g="cyl" c={c(frock ? '#efe8da' : k.boots)} p={[0, -SHIN + 0.13, 0]} s={[0.085, 0.2, 0.09]} />
        <Part g="cyl" c={c(frock ? '#efe8da' : shade(k.boots, 1.5))} p={[0, -SHIN + 0.235, 0]} s={[0.09, 0.025, 0.095]} />
        <Part g="box" c={c(k.boots)} p={[0, -SHIN + 0.035, 0.055]} s={[0.15, 0.09, 0.29]} />
        <Part g="box" c={c('#141010')} p={[0, -SHIN - 0.005, 0.055]} s={[0.155, 0.025, 0.3]} />
      </group>
    </group>
  );
  const arm = (s: 1 | -1, ax: number, ao: number, el: number) => (
    <group position={[s * 0.3 * g, 0.72, 0]} rotation={[ax, 0, s * ao]}>
      <Part g="sphere" c={c(sleeve)} p={[-s * 0.02, -0.01, 0]} s={[0.088 * g, 0.085, 0.1]} />
      <Part g="capsule" c={c(sleeve)} p={[0, -0.175, 0]} s={[0.135 * g, 0.21, 0.14]} />
      <group position={[0, -UPPER, 0]} rotation={[el, 0, 0]}>
        <Part g="sphere" c={c(fore)} s={[0.068, 0.068, 0.07]} />
        <Part g="capsule" c={c(fore)} p={[0, -0.12, 0]} s={frock ? [0.11, 0.17, 0.11] : [0.13, 0.17, 0.13]} />
        <Part g="cyl" c={c(k.gloves ?? (bare || frock ? k.skin : shade(k.coat, 0.88)))} p={[0, -0.25, 0]} s={k.gloves ? [0.078, 0.11, 0.078] : [0.066, 0.05, 0.066]} />
        {k.gloves && <><Part g="sphere" c={c(k.gloves)} p={[0, -0.39, 0.02]} s={[0.115, 0.125, 0.12]} /><Part g="sphere" c={c(k.gloves)} p={[-s * 0.09, -0.35, 0.05]} s={[0.05, 0.075, 0.055]} /></>}
        <Part g="cyl" c={c(k.skin)} p={[0, -0.285, 0.005]} s={[0.04, 0.05, 0.036]} />
        <Part g="box" c={c(k.skin)} p={[0, -0.34, 0.01]} s={[0.085, 0.1, 0.05]} />
        <Part g="capsule" c={c(k.skin)} p={[0, -0.395, 0.022]} s={[0.078, 0.028, 0.045]} r={[0.5, 0, Math.PI / 2]} />
        <Part g="capsule" c={c(k.skin)} p={[-s * 0.045, -0.315, 0.03]} s={[0.026, 0.035, 0.026]} r={[0.3, 0, s * 0.55]} />
        {s === -1 && P.nade && <Part g="sphere" c={c('#3c4a2a')} p={[0, -0.42, 0.05]} s={[0.065, 0.085, 0.065]} />}
        {s === -1 && P.weapon && !aimRig && (
          <group position={[0, -0.32, 0.02]} rotation={[P.wrot - Math.PI / 2 - el, 0, 0]} scale={GS}>
            <group rotation={[Math.PI / 2, 0, 0]}>{gunNode}</group>
          </group>
        )}
      </group>
    </group>
  );
  const eye = (s: 1 | -1) => (
    <group position={[s * 0.092, 0.025, 0]}>
      {!silhouette && <>
        <Part g="sphere" c={shade(k.skin, 0.92)} p={[0, 0.002, 0.218]} s={[0.062, 0.046, 0.03]} />
        <Part g="sphere" c="#f4efe6" p={[0, 0, 0.228]} s={[0.05, 0.034, 0.03]} />
        <Part g="sphere" c="#2a1a10" p={[0, -0.002, 0.252]} s={P.face === 'shocked' ? [0.021, 0.023, 0.012] : [0.026, 0.029, 0.013]} />
        <Part g="sphere" c="#050505" p={[0, -0.002, 0.262]} s={[0.012, 0.014, 0.008]} />
        <Part g="sphere" c="#ffffff" e="#ffffff" p={[0.009, 0.011, 0.267]} s={0.006} shadow={false} />
        <Part g="capsule" c={shade(k.skin, 0.88)} p={[0, -0.03, 0.238]} s={[0.012, 0.045, 0.012]} r={[0, 0, Math.PI / 2]} />
      </>}
      {silhouette && <Part g="sphere" c="#ff2a12" e="#ff2a12" p={[0, 0, 0.24]} s={[0.03, 0.02, 0.02]} />}
      <Part g="sphere" c={c(k.skin)} p={[0, 0.03 - lid * 0.024, 0.232]} s={[0.056, 0.028, 0.034]} />
      {/* two-segment eyebrow: thick inner end, tapered outer end */}
      <group position={[0, 0.085 + browY, 0.25]} rotation={[0, 0, s * browTilt * (P.face === 'smug' && s === -1 ? -0.4 : 1)]}>
        <Part g="capsule" c={c(k.hairStyle === 'bald' ? '#4a3424' : k.hair)} p={[-s * 0.022, 0, 0]} s={[0.026, 0.045, 0.026]} r={[0, 0, Math.PI / 2]} />
        <Part g="capsule" c={c(k.hairStyle === 'bald' ? '#4a3424' : k.hair)} p={[s * 0.03, -0.005, -0.004]} s={[0.018, 0.04, 0.018]} r={[0, 0, Math.PI / 2 - s * 0.25]} />
      </group>
    </group>
  );
  const mouth = () => {
    if (silhouette) return null;
    const y = -0.14, z = 0.258;
    if (P.face === 'shocked') return <Part g="sphere" c="#3a0f0c" p={[0, y - 0.01, z]} s={[0.04, 0.05, 0.02]} />;
    if (P.face === 'happy') return <><Part g="torus" c={lip} p={[0, y + 0.01, z]} s={[0.055, 0.04, 0.03]} r={[0, 0, Math.PI]} />
      <Part g="sphere" c="#f4efe6" p={[0, y - 0.005, z - 0.004]} s={[0.045, 0.015, 0.01]} /></>;
    if (P.face === 'pain') return <Part g="box" c="#4a1a14" p={[0, y, z]} s={[0.075, 0.022, 0.02]} />;
    if (P.face === 'smug') return <Part g="torus" c={lip} p={[0.02, y + 0.012, z]} s={[0.045, 0.03, 0.03]} r={[0, 0, Math.PI + 0.3]} />;
    return <>
      <Part g="capsule" c={shade(lip, 0.9)} p={[0, y + 0.008, z]} s={[0.017, P.face === 'determined' || P.face === 'angry' ? 0.068 : 0.058, 0.017]} r={[0, 0, Math.PI / 2]} />
      <Part g="capsule" c={lip} p={[0, y - 0.013, z - 0.004]} s={[0.021, 0.048, 0.021]} r={[0, 0, Math.PI / 2]} />
    </>;
  };
  const hair = () => {
    if (k.hairStyle === 'bald' || coversHair) return null;
    const hc = c(k.hair);
    return <>
      <Part g="sphere" c={hc} p={[0, 0.11, -0.05]} s={[0.262, 0.225, 0.27]} />
      <Part g="sphere" c={hc} p={[0, 0.02, -0.1]} s={[0.255, 0.23, 0.2]} />
      {/* side parting with a swept front */}
      {k.hat !== 'beret' && <Part g="capsule" c={hc} p={[0.03, 0.235, 0.12]} s={[0.1, 0.13, 0.12]} r={[0.4, 0, Math.PI / 2 + 0.25]} />}
      {k.hat !== 'beret' && <Part g="box" c={c(shade(k.hair, 1.6))} p={[-0.08, 0.27, 0.06]} s={[0.012, 0.02, 0.18]} r={[0.3, 0, 0]} />}
      {[-1, 1].map((sd) => <Part key={sd} g="capsule" c={hc} p={[sd * 0.222, 0.0, 0.1]} s={[0.018, 0.05, 0.03]} />)}
      {k.hairStyle === 'long' && <Part g="capsule" c={hc} p={[0, -0.25, -0.12]} s={[0.46, 0.34, 0.18]} />}
      {k.hairStyle === 'bun' && <Part g="sphere" c={hc} p={[0, 0.2, -0.24]} s={0.12} />}
    </>;
  };

  const body = (
    <group rotation={[0, 0, boil]} position={[0, P.dy, 0]}>
      {!(k as any).noLegs && <>{leg(1, P.tL, P.kL)}{leg(-1, P.tR, P.kR)}</>}
      {!k.dress && <Part g="box" c={c(thighC)} p={[0, HIP + 0.05, 0]} s={[0.42 * g, 0.22, 0.27 * g]} />}
      {k.lungi && <Lungi P={P} g={g} c={c(k.lungi)} band={c(shade(k.lungi, 1.9))} />}
      {k.dress && <mesh geometry={dressPart(frock ? 'frock' : 'long')} material={clothMat(c(k.coat))} scale={[g, 1, 0.78 * g]} castShadow receiveShadow />}
      <group position={[0, HIP + 0.02, 0]} rotation={[P.lean, aimRig ? aimRig.tw : 0, 0]}>
        {/* V-shaped torso: broad chest, narrower waist */}
        {k.dress ? <><mesh geometry={dressPart('bodice')} material={clothMat(c(k.coat))} scale={[g, 1, 0.66 * g]} castShadow receiveShadow />
          <Part g="cyl" c={c(shade(k.coat, 0.72))} p={[0, 0.1, 0]} s={[0.235 * g, 0.075, 0.18 * g]} /></> : <>
        <Part g="capsule" c={c(k.coat)} p={[0, 0.2, 0]} s={[0.46 * g, 0.18, 0.29 * g]} />
        <Part g="capsule" c={c(k.coat)} p={[0, 0.52, 0]} s={[0.58 * g, 0.24, 0.33 * g]} r={[0, 0, Math.PI / 2]} />
        <Part g="capsule" c={c(k.coat)} p={[0, 0.5, 0]} s={[0.54 * g, 0.28, 0.33 * g]} /></>}
        {!bare && !k.dress && <Part g="box" c={c(shade(k.front, 0.92))} p={[0, 0.45, 0.158 * g]} s={[0.05, 0.56, 0.02]} />}
        {!silhouette && !bare && !k.dress && [0.66, 0.53, 0.4, 0.27].map((y) => <Part key={y} g="sphere" c={k.buttons ? '#d8ae2c' : shade(k.coat, 0.6)} p={[0, y, 0.165 * g]} s={0.013} />)}
        {k.tie && <><Part g="box" c={c(k.tie)} p={[0, 0.56, 0.172 * g]} s={[0.075, 0.36, 0.03]} /><Part g="box" c={c(k.tie)} p={[0, 0.745, 0.15 * g]} s={[0.07, 0.06, 0.05]} /></>}
        {/* collar */}
        {!bare && !k.dress && [-1, 1].map((sd) => <Part key={`col${sd}`} g="box" c={c(shade(k.coat, 0.95))} p={[sd * 0.065, 0.76, 0.11]} s={[0.1, 0.07, 0.03]} r={[0.35, 0, sd * 0.55]} />)}
        {military && <>
          <Part g="box" c={c('#3b2f22')} p={[0, 0.13, 0]} s={[0.5 * g, 0.065, 0.32 * g]} />
          <Part g="box" c={c('#c9a95a')} p={[0, 0.13, 0.163 * g]} s={[0.07, 0.055, 0.02]} />
          {[-1, 1].map((sd) => <Part key={`pch${sd}`} g="box" c={c('#4a3a28')} p={[sd * 0.19 * g, 0.13, 0.12 * g]} s={[0.08, 0.09, 0.06]} />)}
          <Part g="box" c={c('#3b2f22')} p={[0, 0.45, 0.16 * g]} s={[0.045, 0.6, 0.025]} r={[0, 0, 0.6]} />
          {[-1, 1].map((sd) => <React.Fragment key={`pk${sd}`}>
            <Part g="box" c={c(k.coat)} p={[sd * 0.13, 0.55, 0.162 * g]} s={[0.11, 0.11, 0.025]} />
            <Part g="box" c={c(shade(k.coat, 0.85))} p={[sd * 0.13, 0.605, 0.172 * g]} s={[0.115, 0.035, 0.02]} />
            <Part g="box" c={c(shade(k.coat, 0.9))} p={[sd * 0.26 * g, 0.755, 0]} s={[0.13, 0.02, 0.09]} r={[0, 0, -sd * 0.22]} />
          </React.Fragment>)}
        </>}
        {k.cape && <Part g="box" c={c(k.cape)} p={[0, 0.25, -0.2]} s={[0.66, 1.2, 0.05]} r={[0.1, 0, 0]} />}
        {arm(1, P.aLx, P.aLo, P.eL)}{arm(-1, P.aRx, P.aRo, P.eR)}
        {aimRig && <group position={aimRig.trig} rotation={[0, -aimRig.tw, 0]}>
          <group rotation={[-P.lean - Math.PI / 2, 0, 0]} scale={GS}>{gunNode}</group>
        </group>}
        {lowRig && <group position={lowRig.trig} rotation={[0, lowRig.yaw, 0]}><group rotation={[-P.lean - Math.PI / 2, 0, 0]} scale={GS}>{gunNode}</group></group>}
        <Part g="cyl" c={c(k.skin)} p={[0, 0.84, -0.01]} s={[0.092, 0.2, 0.092]} />
        <group position={[0, 2.08 - HIP - 0.03, 0]} rotation={[P.headTilt + (aimRig ? 0.16 : 0), P.headYaw - (aimRig ? aimRig.tw * 0.9 : 0), aimRig ? 0.12 : 0]} scale={0.92}>
          <Part g="head" c={c(k.skin)} p={[0, -0.02, 0.01]} s={longFace ? [0.225, 0.3, 0.255] : [0.238, 0.29, 0.26]} />
          <Part g="capsule" c={c(k.skin)} p={[0, 0.075, 0.2]} s={[0.05, 0.16, 0.05]} r={[0, 0, Math.PI / 2]} />
          {[-1, 1].map((sd) => <group key={`ear${sd}`} position={[sd * 0.232, 0, -0.01]}>
            <Part g="sphere" c={c(k.skin)} s={[0.035, 0.068, 0.045]} />
            {!silhouette && <Part g="sphere" c={shade(k.skin, 0.8)} p={[sd * 0.012, 0, 0.008]} s={[0.018, 0.04, 0.025]} />}
          </group>)}
          {hair()}
          {eye(1)}{eye(-1)}
          {k.glasses && <>{[-1, 1].map((sd) => <React.Fragment key={`gl${sd}`}><Part g="sphere" c={c('#b89a4a')} p={[sd * 0.095, 0.005, 0.262]} s={[0.088, 0.075, 0.018]} r={[0, sd * 0.22, -sd * 0.12]} /><Part g="sphere" c={c('#14181a')} p={[sd * 0.095, 0.005, 0.27]} s={[0.079, 0.066, 0.02]} r={[0, sd * 0.22, -sd * 0.12]} /><Part g="box" c={c('#b89a4a')} p={[sd * 0.2, 0.03, 0.13]} s={[0.012, 0.014, 0.27]} r={[0, sd * 0.16, 0]} /></React.Fragment>)}<Part g="box" c={c('#b89a4a')} p={[0, 0.035, 0.285]} s={[0.07, 0.014, 0.014]} /></>}
          <Part g="capsule" c={c(k.skin)} p={[0, -0.03, 0.25]} s={[0.04, 0.065, 0.048]} r={[-0.35, 0, 0]} />
          <Part g="sphere" c={c(k.skin)} p={[0, -0.073, 0.27]} s={[0.034, 0.028, 0.03]} />
          {[-1, 1].map((sd) => <Part key={`nw${sd}`} g="sphere" c={c(k.skin)} p={[sd * 0.028, -0.078, 0.255]} s={[0.022, 0.02, 0.022]} />)}
          {!silhouette && [-1, 1].map((sd) => <Part key={`ns${sd}`} g="sphere" c="#3a2218" p={[sd * 0.014, -0.09, 0.27]} s={[0.008, 0.005, 0.008]} />)}
          {k.beard && <Part g="sphere" c={c(k.hair)} p={[0, -0.18, 0.07]} s={[0.2, 0.14, 0.2]} />}
          {thinMo && !k.beard && <>
            <Part g="capsule" c={c(k.hair)} p={[0.032, -0.108, 0.27]} s={[0.011, 0.05, 0.011]} r={[0, 0, 1.38]} />
            <Part g="capsule" c={c(k.hair)} p={[-0.032, -0.108, 0.27]} s={[0.011, 0.05, 0.011]} r={[0, 0, -1.38]} />
          </>}
          {((k.mustache && !thinMo) || k.beard) && <>
            <Part g="capsule" c={c(k.hair)} p={[0.03, -0.106, 0.268]} s={[0.024, 0.042, 0.022]} r={[0, 0, 1.3]} />
            <Part g="capsule" c={c(k.hair)} p={[-0.03, -0.106, 0.268]} s={[0.024, 0.042, 0.022]} r={[0, 0, -1.3]} />
            <Part g="sphere" c={c(k.hair)} p={[0.062, -0.12, 0.255]} s={[0.016, 0.02, 0.016]} />
            <Part g="sphere" c={c(k.hair)} p={[-0.062, -0.12, 0.255]} s={[0.016, 0.02, 0.016]} />
          </>}
          {mouth()}
          <group scale={0.6} position={[0, 0.03, 0]}><Hat s={k} c={c} R={0.46} sil={silhouette} /></group>
        </group>
      </group>
    </group>
  );

  return (
    <group scale={k.scale}>
      {P.lie
        ? <group position={[0, 0.2, 0.9]} rotation={[-Math.PI / 2, 0, 0.3]}>{body}</group>
        : P.prone ? <group position={[0, 0.17 + P.bob, -1.1 + P.fwd]} rotation={[Math.PI / 2, 0, 0]}>{body}</group>
        : <group position={[P.jx, P.bob, P.fwd]}>{body}</group>}
    </group>
  );
};
