import React from 'react';
import {random} from 'remotion';
import {Part} from './clay';
import {Hat, Weapon} from './Figure';
import type {Action, Style} from './types';

// "Human" build: believable proportions (≈7 heads tall, slightly exaggerated), knees + elbows, eyelids, nose, lips.
// Face centre stays at y ≈ 2.08 so camera recipes work for both builds.
type Face = 'neutral' | 'smug' | 'shocked' | 'happy' | 'angry' | 'worried' | 'determined' | 'pain';
type HP = {tL: number; tR: number; kL: number; kR: number; aLx: number; aLo: number; eL: number; aRx: number; aRo: number; eR: number;
  lean: number; dy: number; bob: number; jx: number; fwd: number; lie: boolean; wrot: number; weapon: boolean;
  headTilt: number; headYaw: number; face: Face; flash: boolean};

const HIP = 1.02, THIGH = 0.47, SHIN = 0.47;
const KNEEL = {tL: -1.5, kL: 1.5, tR: 0.05, kR: 1.6, dy: -0.46};
const CROUCH = {tL: -1.25, kL: 1.95, tR: -0.7, kR: 1.7, dy: -0.42};

function humanPose(a: Action, t: number, ph: number, armed: boolean): HP {
  const P: HP = {tL: 0, tR: 0, kL: 0.05, kR: 0.05, aLx: 0.05, aLo: 0.1, eL: -0.15, aRx: armed ? -0.35 : 0.05, aRo: 0.1, eR: armed ? -1.1 : -0.15,
    lean: 0, dy: 0, bob: 0.01 * Math.sin(t * 2.5 + ph), jx: 0, fwd: 0, lie: false, wrot: -2.15, weapon: armed,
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
    case 'kneel_aim': Object.assign(P, KNEEL); aimArms(); break;
    case 'kneel': Object.assign(P, KNEEL); P.lean = 0.3; P.headTilt = 0.35; P.aLx = -0.5; P.eL = -0.6; P.aRx = -0.2; P.eR = -0.3;
      P.weapon = false; P.face = 'pain'; P.bob = 0.008 * Math.sin(t * 2); break;
    case 'crouch': Object.assign(P, CROUCH); P.lean = 0.35; P.aRx = -0.8; P.eR = -0.9; P.aLx = -0.9; P.eL = -0.9; P.aLo = -0.2; P.wrot = -0.6;
      P.face = 'determined'; break;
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
    case 'fallen': P.lie = true; P.aLo = 1.2; P.aRo = 0.9; P.weapon = false; P.face = 'pain'; break;
  }
  return P;
}

// [brow lift, brow tilt, upper-lid droop]
const FACE: Record<Face, [number, number, number]> = {neutral: [0, 0.08, 0.2], smug: [0.02, -0.15, 0.45], shocked: [0.04, -0.2, 0],
  happy: [0.02, -0.1, 0.25], angry: [-0.02, 0.4, 0.35], worried: [0.02, -0.4, 0.3], determined: [-0.012, 0.25, 0.4], pain: [0, -0.35, 0.6]};

export const HumanFigure: React.FC<{style: Style; action: Action; t: number; ph?: number; seed?: number; silhouette?: boolean; wobble?: boolean}> =
  ({style: k, action, t, ph = 0, seed = 0, silhouette = false, wobble = false}) => {
  const armed = k.weapon !== 'none';
  const P = humanPose(action, t, ph, armed);
  const c = (x: string) => (silhouette ? '#161214' : x);
  const g = (k as any).girth ?? 1;
  const boil = wobble ? (random(`b${seed}-${Math.round(t * 15)}`) - 0.5) * 0.012 : 0;
  const [browY, browTilt, lid] = FACE[P.face];
  const lip = '#9a5a48';
  const coversHair = ['helmet', 'roman_helmet', 'knight_helmet', 'viking_helmet', 'kabuto', 'nemes', 'turban'].includes(k.hat);

  const shade = (hex: string, f: number) => {  // darker/lighter variant of a colour for seams, flaps, soles
    const n = parseInt(hex.slice(1), 16), ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
  };
  const military = k.belts;
  const leg = (s: 1 | -1, th: number, kn: number) => (
    <group position={[s * 0.125 * g, HIP, 0]} rotation={[th, 0, 0]}>
      <Part g="capsule" c={c(k.pants)} p={[0, -THIGH / 2 + 0.02, 0]} s={[0.2 * g, 0.26, 0.21 * g]} />
      <group position={[0, -THIGH, 0]} rotation={[kn, 0, 0]}>
        <Part g="sphere" c={c(k.pants)} p={[0, 0, 0.01]} s={[0.095, 0.09, 0.1]} />
        <Part g="capsule" c={c(k.pants)} p={[0, -0.16, 0]} s={[0.165, 0.17, 0.17]} />
        <Part g="cyl" c={c(k.boots)} p={[0, -SHIN + 0.13, 0]} s={[0.085, 0.2, 0.09]} />
        <Part g="cyl" c={c(shade(k.boots, 1.5))} p={[0, -SHIN + 0.235, 0]} s={[0.09, 0.025, 0.095]} />
        <Part g="box" c={c(k.boots)} p={[0, -SHIN + 0.035, 0.055]} s={[0.15, 0.09, 0.29]} />
        <Part g="box" c={c('#141010')} p={[0, -SHIN - 0.005, 0.055]} s={[0.155, 0.025, 0.3]} />
      </group>
    </group>
  );
  const arm = (s: 1 | -1, ax: number, ao: number, el: number) => (
    <group position={[s * 0.3 * g, 0.72, 0]} rotation={[ax, 0, s * ao]}>
      <Part g="capsule" c={c(k.coat)} p={[s * 0.005, -0.03, 0]} s={[0.14 * g, 0.12, 0.15]} r={[0, 0, s * 0.3]} />
      <Part g="capsule" c={c(k.coat)} p={[0, -0.17, 0]} s={[0.125, 0.18, 0.13]} />
      <group position={[0, -0.32, 0]} rotation={[el, 0, 0]}>
        <Part g="capsule" c={c(k.coat)} p={[0, -0.13, 0]} s={[0.11, 0.16, 0.11]} />
        <Part g="cyl" c={c(shade(k.coat, 0.85))} p={[0, -0.255, 0]} s={[0.06, 0.04, 0.06]} />
        <Part g="sphere" c={c(k.skin)} p={[0, -0.33, 0.01]} s={[0.052, 0.075, 0.04]} />
        <Part g="capsule" c={c(k.skin)} p={[0, -0.375, 0.02]} s={[0.05, 0.03, 0.03]} r={[0.4, 0, 0]} />
        <Part g="sphere" c={c(k.skin)} p={[-s * 0.042, -0.3, 0.03]} s={[0.02, 0.038, 0.02]} r={[0, 0, s * 0.4]} />
        {s === -1 && P.weapon && (
          <group position={[0, -0.32, 0.02]} rotation={[P.wrot - Math.PI / 2 - el, 0, 0]} scale={0.78}>
            <group rotation={[Math.PI / 2, 0, 0]}>
              <Weapon w={k.weapon} c={c} t={t} />
              {P.flash && <>
                <Part g="cone" c="#ffd27a" e="#ffb347" p={[0, k.weapon === 'lmg' ? -1.13 : k.weapon === 'rifle' ? -1.05 : -1.35, 0.015]} s={[0.1, 0.4, 0.1]} r={[Math.PI, 0, 0]} shadow={false} />
                {!silhouette && <pointLight color="#ffb060" intensity={10} distance={5} position={[0, -1.1, 0]} />}
              </>}
            </group>
          </group>
        )}
      </group>
    </group>
  );
  const eye = (s: 1 | -1) => (
    <group position={[s * 0.092, 0.025, 0]}>
      {!silhouette && <>
        <Part g="sphere" c={shade(k.skin, 0.82)} p={[0, 0.002, 0.218]} s={[0.062, 0.046, 0.03]} />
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
      <Part g="sphere" c={shade(k.skin, 0.9)} p={[0, y - 0.045, z - 0.012]} s={[0.05, 0.022, 0.02]} />
    </>;
  };
  const hair = () => {
    if (k.hairStyle === 'bald' || coversHair) return null;
    const hc = c(k.hair);
    return <>
      <Part g="sphere" c={hc} p={[0, 0.11, -0.05]} s={[0.262, 0.225, 0.27]} />
      <Part g="sphere" c={hc} p={[0, 0.02, -0.1]} s={[0.255, 0.23, 0.2]} />
      {/* side parting with a swept front */}
      <Part g="capsule" c={hc} p={[0.03, 0.235, 0.12]} s={[0.1, 0.13, 0.12]} r={[0.4, 0, Math.PI / 2 + 0.25]} />
      <Part g="box" c={c(shade(k.hair, 1.6))} p={[-0.08, 0.27, 0.06]} s={[0.012, 0.02, 0.18]} r={[0.3, 0, 0]} />
      {[-1, 1].map((sd) => <Part key={sd} g="capsule" c={hc} p={[sd * 0.222, 0.0, 0.1]} s={[0.018, 0.05, 0.03]} />)}
      {k.hairStyle === 'long' && <Part g="capsule" c={hc} p={[0, -0.25, -0.12]} s={[0.46, 0.34, 0.18]} />}
      {k.hairStyle === 'bun' && <Part g="sphere" c={hc} p={[0, 0.2, -0.24]} s={0.12} />}
    </>;
  };

  const body = (
    <group rotation={[0, 0, boil]} position={[0, P.dy, 0]}>
      {leg(1, P.tL, P.kL)}{leg(-1, P.tR, P.kR)}
      <Part g="box" c={c(k.pants)} p={[0, HIP + 0.05, 0]} s={[0.42 * g, 0.22, 0.27 * g]} />
      {k.dress && <Part g="cone" c={c(k.coat)} p={[0, 0.62, 0]} s={[0.5 * g, 1.15, 0.45 * g]} />}
      <group position={[0, HIP + 0.02, 0]} rotation={[P.lean, 0, 0]}>
        {/* V-shaped torso: broad chest, narrower waist */}
        <Part g="capsule" c={c(k.coat)} p={[0, 0.2, 0]} s={[0.46 * g, 0.18, 0.29 * g]} />
        <Part g="capsule" c={c(k.coat)} p={[0, 0.52, 0]} s={[0.58 * g, 0.24, 0.33 * g]} r={[0, 0, Math.PI / 2]} />
        <Part g="capsule" c={c(k.coat)} p={[0, 0.5, 0]} s={[0.54 * g, 0.28, 0.33 * g]} />
        <Part g="box" c={c(shade(k.front, 0.92))} p={[0, 0.45, 0.158 * g]} s={[0.05, 0.56, 0.02]} />
        {!silhouette && [0.66, 0.53, 0.4, 0.27].map((y) => <Part key={y} g="sphere" c={k.buttons ? '#d8ae2c' : shade(k.coat, 0.6)} p={[0, y, 0.165 * g]} s={0.013} />)}
        {/* collar */}
        {[-1, 1].map((sd) => <Part key={`col${sd}`} g="box" c={c(shade(k.coat, 0.95))} p={[sd * 0.065, 0.76, 0.11]} s={[0.1, 0.07, 0.03]} r={[0.35, 0, sd * 0.55]} />)}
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
        <Part g="cyl" c={c(k.skin)} p={[0, 0.84, -0.01]} s={[0.078, 0.17, 0.08]} />
        <group position={[0, 2.08 - HIP - 0.02, 0]} rotation={[P.headTilt, P.headYaw, 0]}>
          <Part g="sphere" c={c(k.skin)} s={[0.235, 0.285, 0.255]} />
          <Part g="sphere" c={c(k.skin)} p={[0, -0.12, 0.045]} s={[0.18, 0.165, 0.2]} />
          <Part g="sphere" c={c(k.skin)} p={[0, -0.2, 0.13]} s={[0.075, 0.06, 0.07]} />
          {[-1, 1].map((sd) => <Part key={`cb${sd}`} g="sphere" c={c(k.skin)} p={[sd * 0.115, -0.04, 0.15]} s={[0.07, 0.045, 0.06]} />)}
          <Part g="capsule" c={c(k.skin)} p={[0, 0.075, 0.2]} s={[0.05, 0.16, 0.05]} r={[0, 0, Math.PI / 2]} />
          {[-1, 1].map((sd) => <group key={`ear${sd}`} position={[sd * 0.232, 0, -0.01]}>
            <Part g="sphere" c={c(k.skin)} s={[0.035, 0.068, 0.045]} />
            {!silhouette && <Part g="sphere" c={shade(k.skin, 0.8)} p={[sd * 0.012, 0, 0.008]} s={[0.018, 0.04, 0.025]} />}
          </group>)}
          {hair()}
          {eye(1)}{eye(-1)}
          <Part g="capsule" c={c(k.skin)} p={[0, -0.03, 0.25]} s={[0.04, 0.065, 0.048]} r={[-0.35, 0, 0]} />
          <Part g="sphere" c={c(k.skin)} p={[0, -0.073, 0.27]} s={[0.034, 0.028, 0.03]} />
          {[-1, 1].map((sd) => <Part key={`nw${sd}`} g="sphere" c={c(k.skin)} p={[sd * 0.028, -0.078, 0.255]} s={[0.022, 0.02, 0.022]} />)}
          {!silhouette && [-1, 1].map((sd) => <Part key={`ns${sd}`} g="sphere" c="#3a2218" p={[sd * 0.014, -0.09, 0.27]} s={[0.008, 0.005, 0.008]} />)}
          {k.beard && <Part g="sphere" c={c(k.hair)} p={[0, -0.18, 0.07]} s={[0.2, 0.14, 0.2]} />}
          {(k.mustache || k.beard) && <>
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
        : <group position={[P.jx, P.bob, P.fwd]}>{body}</group>}
    </group>
  );
};
