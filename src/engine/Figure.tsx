import React from 'react';
import {random} from 'remotion';
import {Part} from './clay';
import type {Action, Style} from './types';
import {HumanFigure} from './Human';

type Face = 'neutral' | 'smug' | 'shocked' | 'happy' | 'angry' | 'worried';
type Pose = {legL: number; legR: number; aLx: number; aLo: number; aRx: number; aRo: number; lean: number; bob: number;
  jx: number; fwd: number; lie: boolean; wrot: number; weapon: boolean; headTilt: number; face: Face};

const LONG = new Set(['musket', 'spear', 'staff']);

function pose(a: Action, t: number, ph: number, armed: boolean): Pose {
  const P: Pose = {legL: 0, legR: 0, aLx: 0, aLo: 0.12, aRx: armed ? -0.2 : 0, aRo: 0.12, lean: 0,
    bob: 0.015 * Math.sin(t * 2.5 + ph), jx: 0, fwd: 0, lie: false, wrot: Math.PI * 0.93, weapon: armed,
    headTilt: 0, face: 'neutral'};
  switch (a) {
    case 'march': {const s = Math.sin(t * 7 + ph); P.legL = -s * 0.55; P.legR = s * 0.55; P.aLx = s * 0.6;
      if (!armed) P.aRx = -s * 0.6; P.bob = Math.abs(s) * 0.07; break;}
    case 'run': {const s = Math.sin(t * 13 + ph); P.legL = -s * 0.9; P.legR = s * 0.9; P.aLx = s * 1.0;
      P.aRx = armed ? -0.7 : -s * 1.0; P.lean = 0.3; P.bob = Math.abs(s) * 0.14; P.face = 'worried'; break;}
    case 'fight': {const l = Math.max(0, Math.sin(t * 5 + ph)); P.legL = -0.45; P.legR = 0.35; P.aRx = -1.35;
      P.aLx = -1.25; P.aLo = -0.35; P.wrot = 0; P.lean = 0.1 + 0.2 * l; P.fwd = l * 0.35; P.face = 'angry'; break;}
    case 'shiver': P.aLx = P.aRx = -1.1; P.aLo = P.aRo = -0.8; P.jx = Math.sin(t * 90 + ph) * 0.035;
      P.lean = 0.12; P.bob = -0.04; P.weapon = false; P.face = 'worried'; P.headTilt = 0.15; break;
    case 'trudge': {const s = Math.sin(t * 3.5 + ph); P.legL = -s * 0.3; P.legR = s * 0.3; P.lean = 0.28;
      P.aLx = P.aRx = -0.9; P.aLo = P.aRo = -0.6; P.jx = Math.sin(t * 80 + ph) * 0.02; P.bob = Math.abs(s) * 0.04;
      P.weapon = false; P.face = 'worried'; P.headTilt = 0.2; break;}
    case 'cheer': {const w = t * 9 + ph; P.aLx = -2.9 + 0.25 * Math.sin(w); P.aRx = -2.9 + 0.25 * Math.sin(w + 1);
      P.aLo = P.aRo = 0.25; P.bob = Math.abs(Math.sin(w)) * 0.18; P.wrot = 0; P.face = 'happy'; P.headTilt = -0.1; break;}
    case 'wave': P.aRx = -2.6 + 0.3 * Math.sin(t * 10 + ph); P.aRo = 0.5 + 0.3 * Math.sin(t * 10 + ph); P.face = 'happy'; P.weapon = false; break;
    case 'point': P.aRx = -1.55; P.aRo = 0.1; P.aLx = -0.2; P.aLo = 0.55; P.face = 'smug'; P.weapon = false; break;
    case 'napoleon': P.aRx = -1.15; P.aRo = -0.95; P.aLx = 0.45; P.aLo = 0.1; P.face = 'smug'; P.headTilt = -0.08; P.weapon = false; break;
    case 'smug': P.aLo = P.aRo = 0.5; P.aLx = P.aRx = 0.15; P.face = 'smug'; P.headTilt = -0.1; P.weapon = false; break;
    case 'angry': P.aLx = P.aRx = -0.5; P.aLo = P.aRo = 0.35; P.lean = 0.12; P.face = 'angry'; P.jx = Math.sin(t * 40) * 0.015; break;
    case 'sad': P.aLo = P.aRo = 0.05; P.headTilt = 0.35; P.lean = 0.1; P.bob = -0.03; P.face = 'worried'; P.weapon = false; break;
    case 'shocked': P.aLx = P.aRx = -2.7; P.aLo = P.aRo = -0.35; P.lean = -0.12; P.jx = Math.sin(t * 60) * 0.02;
      P.weapon = false; P.face = 'shocked'; break;
    case 'aim': case 'kneel_aim': P.aRx = -1.35; P.aLx = -1.25; P.aLo = -0.35; P.wrot = 0; P.face = 'angry'; break;
    case 'kneel': case 'crouch': case 'crawl': case 'throw': P.lean = 0.3; P.bob = -0.25; P.headTilt = 0.3; P.face = 'worried'; P.weapon = false; break;
    case 'halt': P.aLx = -2.8; P.face = 'angry'; break;
    case 'salute': P.aRx = -2.2; P.aRo = 0.9; P.weapon = false; break;
    case 'determined': P.face = 'angry'; break;
    case 'fallen': P.lie = true; P.aLo = 1.2; P.aRo = 1.0; P.legL = 0.2; P.legR = -0.15; P.weapon = false; P.face = 'worried'; break;
  }
  return P;
}

const BROWS: Record<Face, [number, number]> = {neutral: [0.02, 0.12], smug: [0.06, -0.2], shocked: [0.09, -0.25], happy: [0.06, -0.15], angry: [-0.02, 0.45], worried: [0.05, -0.45]};

export const Weapon: React.FC<{w: string; c: (x: string) => string; t: number}> = ({w, c, t}) => {
  switch (w) {
    case 'musket': return <>
      <Part g="cyl" c={c('#6b3f1f')} p={[0, -0.35, 0]} s={[0.045, 1.5, 0.045]} />
      <Part g="cyl" c={c('#555a60')} p={[0, -0.9, 0]} s={[0.03, 0.5, 0.03]} />
      <Part g="cone" c={c('#b9c0c8')} p={[0, -1.3, 0]} s={[0.03, 0.35, 0.03]} r={[Math.PI, 0, 0]} /></>;
    case 'spear': return <>
      <Part g="cyl" c={c('#7a5230')} p={[0, -0.6, 0]} s={[0.04, 2.4, 0.04]} />
      <Part g="cone" c={c('#c0c6cc')} p={[0, -1.95, 0]} s={[0.07, 0.35, 0.03]} r={[Math.PI, 0, 0]} /></>;
    case 'staff': return <Part g="cyl" c={c('#7a5230')} p={[0, -0.5, 0]} s={[0.05, 2.2, 0.05]} />;
    case 'sword': return <>
      <Part g="box" c={c('#d9a62a')} p={[0, -0.12, 0]} s={[0.28, 0.05, 0.08]} />
      <Part g="box" c={c('#d3d9df')} p={[0, -0.6, 0]} s={[0.08, 0.9, 0.025]} /></>;
    case 'axe': return <>
      <Part g="cyl" c={c('#7a5230')} p={[0, -0.45, 0]} s={[0.04, 1.1, 0.04]} />
      <Part g="box" c={c('#9aa2aa')} p={[0.12, -0.9, 0]} s={[0.28, 0.24, 0.04]} /></>;
    case 'rifle': {  // Lee-Enfield No.4 style: wooden full stock, steel receiver, box magazine. Hand = trigger at y 0, muzzle at -y, top = +z.
      const wood = c('#7a4a26'), wood2 = c('#8a5630'), steel = c('#2f3236');
      return <>
        <Part g="box" c={wood} p={[0, 0.34, -0.03]} s={[0.056, 0.4, 0.115]} r={[0.06, 0, 0]} />
        <Part g="box" c={c('#3a2a1e')} p={[0, 0.545, -0.045]} s={[0.058, 0.02, 0.125]} />
        <Part g="box" c={wood} p={[0, 0.12, -0.022]} s={[0.05, 0.3, 0.08]} />
        <Part g="box" c={steel} p={[0, -0.1, 0.012]} s={[0.054, 0.3, 0.07]} />
        <Part g="cyl" c={steel} p={[0.045, -0.02, 0.04]} s={[0.012, 0.05, 0.012]} r={[0, 0, Math.PI / 2]} />
        <Part g="sphere" c={steel} p={[0.072, -0.02, 0.035]} s={0.018} />
        <Part g="box" c={steel} p={[0, -0.13, -0.055]} s={[0.04, 0.11, 0.07]} />
        <Part g="box" c={steel} p={[0, 0.02, -0.065]} s={[0.012, 0.07, 0.04]} />
        <Part g="box" c={wood2} p={[0, -0.48, 0.0]} s={[0.056, 0.6, 0.062]} />
        <Part g="box" c={wood} p={[0, -0.46, 0.04]} s={[0.042, 0.44, 0.026]} />
        {[-0.3, -0.72].map((y) => <Part key={y} g="box" c={steel} p={[0, y, 0.005]} s={[0.06, 0.025, 0.075]} />)}
        <Part g="cyl" c={steel} p={[0, -0.87, 0.02]} s={[0.015, 0.26, 0.015]} />
        <Part g="box" c={steel} p={[0, -0.96, 0.045]} s={[0.012, 0.03, 0.03]} />
        <Part g="box" c={steel} p={[0, -0.04, 0.06]} s={[0.03, 0.04, 0.02]} />
      </>;
    }
    case 'smg': return <>   {/* Sten pattern: tube body, perforated jacket, magazine out to the left, skeleton stock. Trigger at y 0, muzzle at -y. */}
      <Part g="cyl" c={c('#2b2f33')} p={[0, -0.2, 0.02]} s={[0.032, 0.62, 0.032]} /><Part g="cyl" c={c('#1d2023')} p={[0, -0.56, 0.02]} s={[0.018, 0.2, 0.018]} />
      <Part g="box" c={c('#22262a')} p={[0.17, -0.26, 0.02]} s={[0.3, 0.075, 0.035]} /><Part g="box" c={c('#2b2f33')} p={[0, 0, -0.06]} s={[0.035, 0.05, 0.13]} />
      <Part g="cyl" c={c('#2b2f33')} p={[0, 0.27, -0.01]} s={[0.014, 0.36, 0.014]} /><Part g="box" c={c('#2b2f33')} p={[0, 0.45, -0.03]} s={[0.03, 0.025, 0.15]} />
    </>;
    case 'slr': {  // 7.62 self-loading rifle (FN FAL pattern): wooden stock/handguard, black receiver, carry handle, box magazine, flash hider.
      const wood = c('#6e4424'), blk = c('#222427');
      return <>
        <Part g="box" c={wood} p={[0, 0.3, -0.02]} s={[0.052, 0.4, 0.1]} r={[0.04, 0, 0]} />
        <Part g="box" c={c('#1a1a1a')} p={[0, 0.51, -0.03]} s={[0.054, 0.02, 0.11]} />
        <Part g="box" c={blk} p={[0, 0.02, -0.09]} s={[0.04, 0.09, 0.05]} r={[0.35, 0, 0]} />
        <Part g="box" c={blk} p={[0, -0.08, 0.012]} s={[0.058, 0.42, 0.078]} />
        <Part g="box" c={blk} p={[0, -0.12, -0.075]} s={[0.04, 0.13, 0.08]} r={[-0.12, 0, 0]} />
        <Part g="box" c={blk} p={[0, -0.1, 0.085]} s={[0.018, 0.16, 0.02]} />
        <Part g="box" c={blk} p={[0, -0.03, 0.065]} s={[0.018, 0.02, 0.04]} />
        <Part g="box" c={blk} p={[0, -0.17, 0.065]} s={[0.018, 0.02, 0.04]} />
        <Part g="box" c={wood} p={[0, -0.42, 0.01]} s={[0.06, 0.34, 0.072]} />
        <Part g="cyl" c={blk} p={[0, -0.72, 0.02]} s={[0.016, 0.34, 0.016]} />
        <Part g="box" c={blk} p={[0, -0.78, 0.05]} s={[0.012, 0.04, 0.035]} />
        <Part g="cyl" c={blk} p={[0, -0.92, 0.02]} s={[0.022, 0.08, 0.022]} />
      </>;
    }
    case 'lmg': {  // Bren gun: curved top magazine, carry handle, conical flash hider, bipod.
      const gun = c('#353a33'), dark = c('#24272a');
      return <>
        <Part g="box" c={dark} p={[0, 0.32, -0.01]} s={[0.058, 0.38, 0.11]} />
        <Part g="box" c={dark} p={[0, 0.52, -0.01]} s={[0.06, 0.03, 0.13]} />
        <Part g="box" c={c('#4a3424')} p={[0, 0.02, -0.08]} s={[0.04, 0.1, 0.055]} r={[0.35, 0, 0]} />
        <Part g="box" c={gun} p={[0, -0.1, 0]} s={[0.072, 0.52, 0.1]} />
        <Part g="box" c={gun} p={[0, -0.06, 0.13]} s={[0.03, 0.08, 0.16]} r={[-0.15, 0, 0]} />
        <Part g="box" c={gun} p={[0, -0.13, 0.19]} s={[0.03, 0.09, 0.12]} r={[-0.45, 0, 0]} />
        <Part g="box" c={dark} p={[0, -0.4, 0.085]} s={[0.02, 0.1, 0.04]} />
        <Part g="cyl" c={gun} p={[0, -0.55, -0.035]} s={[0.02, 0.42, 0.02]} />
        <Part g="cyl" c={dark} p={[0, -0.72, 0.015]} s={[0.019, 0.56, 0.019]} />
        {[-0.5, -0.56, -0.62].map((y) => <Part key={y} g="cyl" c={dark} p={[0, y, 0.015]} s={[0.028, 0.02, 0.028]} />)}
        <Part g="cone" c={dark} p={[0, -1.03, 0.015]} s={[0.034, 0.1, 0.034]} />
        <Part g="box" c={dark} p={[0, -0.9, 0.05]} s={[0.012, 0.035, 0.03]} />
        <Part g="cyl" c={dark} p={[0.06, -0.78, -0.18]} s={[0.011, 0.34, 0.011]} r={[-0.5, 0, -0.35]} />
        <Part g="cyl" c={dark} p={[-0.06, -0.78, -0.18]} s={[0.011, 0.34, 0.011]} r={[-0.5, 0, 0.35]} />
      </>;
    }
    case 'pistol': return <>
      <Part g="box" c={c('#5a3a22')} p={[0, -0.05, 0.02]} s={[0.07, 0.16, 0.07]} />
      <Part g="cyl" c={c('#444')} p={[0, -0.22, 0.02]} s={[0.025, 0.28, 0.025]} /></>;
    case 'torch': {const f = 1 + 0.2 * Math.sin(t * 20);
      return <>
        <Part g="cyl" c={c('#6b3f1f')} p={[0, 0.2, 0]} s={[0.04, 0.7, 0.04]} />
        <Part g="cone" c="#ff8a1a" e="#ff6a10" p={[0, 0.65, 0]} s={[0.1, 0.3 * f, 0.1]} shadow={false} />
        <pointLight color="#ff8a3a" intensity={6} distance={5} position={[0, 0.7, 0]} /></>;}
    default: return null;
  }
};

export const Hat: React.FC<{s: Style; c: (x: string) => string; R: number; sil: boolean}> = ({s, c, R, sil}) => {
  const hc = c(s.hatColor);
  switch (s.hat) {
    case 'bicorne': return <group position={[0, R + 0.08, -0.02]}>
      <Part g="sphere" c={hc} s={[0.6, 0.25, 0.2]} />
      <Part g="box" c={hc} p={[0, -0.1, 0]} s={[0.52, 0.1, 0.4]} />
      {!sil && <><Part g="cyl" c="#2446a8" p={[0.24, 0.05, 0.17]} s={[0.075, 0.02, 0.075]} r={[Math.PI / 2, 0, 0]} />
        <Part g="cyl" c="#f4f4f4" p={[0.24, 0.05, 0.182]} s={[0.05, 0.02, 0.05]} r={[Math.PI / 2, 0, 0]} />
        <Part g="cyl" c="#d8262b" p={[0.24, 0.05, 0.194]} s={[0.026, 0.02, 0.026]} r={[Math.PI / 2, 0, 0]} /></>}
    </group>;
    case 'tricorne': return <group position={[0, R - 0.02, 0]}>
      <Part g="cyl" c={hc} p={[0, 0.02, 0]} s={[0.5, 0.06, 0.5]} />
      <Part g="sphere" c={hc} p={[0, 0.1, 0]} s={[0.36, 0.2, 0.36]} />
      {[0, 2.1, 4.2].map((a) => <Part key={a} g="box" c={hc} p={[Math.sin(a) * 0.38, 0.1, Math.cos(a) * 0.38]} s={[0.5, 0.16, 0.05]} r={[0, a, 0]} />)}
    </group>;
    case 'shako': return <group position={[0, R, 0]}>
      <Part g="cyl" c={hc} p={[0, 0.12, 0]} s={[0.34, 0.44, 0.34]} />
      <Part g="box" c={hc} p={[0, -0.08, 0.3]} s={[0.4, 0.04, 0.22]} r={[0.25, 0, 0]} />
      {!sil && <Part g="box" c="#d4a62a" p={[0, 0.1, 0.34]} s={[0.16, 0.18, 0.03]} />}
      {s.plume && <Part g="sphere" c={c(s.plume)} p={[0, 0.42, 0.22]} s={[0.09, 0.12, 0.09]} />}
    </group>;
    case 'crown': return <group position={[0, R - 0.02, 0]}>
      <Part g="cyl" c={hc} p={[0, 0.06, 0]} s={[0.34, 0.14, 0.34]} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {const a = (i / 8) * Math.PI * 2;
        return <Part key={i} g="cone" c={hc} p={[Math.sin(a) * 0.32, 0.2, Math.cos(a) * 0.32]} s={[0.06, 0.16, 0.06]} />;})}
      {!sil && <Part g="sphere" c="#d8262b" p={[0, 0.07, 0.34]} s={0.045} />}
    </group>;
    case 'helmet': return <group position={[0, R * 0.35, 0]}>
      <Part g="sphere" c={hc} s={[0.52, 0.42, 0.54]} />
      <Part g="cyl" c={hc} p={[0, -0.02, 0]} s={[0.6, 0.04, 0.62]} />
    </group>;
    case 'roman_helmet': return <group position={[0, R * 0.35, 0]}>
      <Part g="sphere" c={hc} s={[0.5, 0.42, 0.52]} />
      {[-1, 1].map((x) => <Part key={x} g="box" c={hc} p={[x * 0.4, -0.3, 0.12]} s={[0.06, 0.32, 0.22]} />)}
      {s.plume && <Part g="box" c={c(s.plume)} p={[0, 0.5, 0]} s={[0.08, 0.2, 0.6]} />}
    </group>;
    case 'knight_helmet': return <group position={[0, R * 0.3, 0]}>
      <Part g="sphere" c={hc} s={[0.52, 0.46, 0.54]} />
      <Part g="box" c={hc} p={[0, -0.2, 0.44]} s={[0.05, 0.3, 0.05]} />
      {s.plume && <Part g="sphere" c={c(s.plume)} p={[0, 0.5, -0.05]} s={[0.1, 0.16, 0.1]} />}
    </group>;
    case 'viking_helmet': return <group position={[0, R * 0.32, 0]}>
      <Part g="sphere" c={hc} s={[0.5, 0.46, 0.52]} />
      <Part g="box" c={hc} p={[0, -0.18, 0.46]} s={[0.06, 0.3, 0.05]} />
      <Part g="cyl" c={c('#6b4526')} p={[0, -0.02, 0]} s={[0.52, 0.05, 0.54]} />
    </group>;
    case 'kabuto': return <group position={[0, R * 0.35, 0]}>
      <Part g="sphere" c={hc} s={[0.5, 0.42, 0.52]} />
      <Part g="cone" c={hc} p={[0, -0.18, -0.05]} s={[0.72, 0.3, 0.7]} />
      {!sil && <><Part g="box" c="#d4a62a" p={[-0.14, 0.38, 0.38]} s={[0.05, 0.4, 0.03]} r={[0, 0, 0.5]} />
        <Part g="box" c="#d4a62a" p={[0.14, 0.38, 0.38]} s={[0.05, 0.4, 0.03]} r={[0, 0, -0.5]} /></>}
    </group>;
    case 'cap': return <group position={[0, R * 0.55, 0]}>
      <Part g="sphere" c={hc} s={[0.47, 0.25, 0.48]} />
      <Part g="box" c={hc} p={[0, -0.05, 0.42]} s={[0.4, 0.04, 0.24]} r={[0.2, 0, 0]} />
    </group>;
    case 'peaked': return <group position={[0, R * 0.5, 0]} rotation={[-0.06, 0, 0]}>   {/* officer's peaked cap: band, wide crown, gloss visor, badge */}
      <Part g="cyl" c={hc} p={[0, 0, 0]} s={[0.475, 0.2, 0.5]} /><Part g="sphere" c={hc} p={[0, 0.17, 0.02]} s={[0.62, 0.15, 0.64]} r={[-0.12, 0, 0]} />
      <Part g="sphere" c={sil ? hc : '#0c0d0e'} p={[0, -0.1, 0.42]} s={[0.4, 0.035, 0.24]} r={[0.38, 0, 0]} /><Part g="cyl" c={sil ? hc : '#c9a95a'} p={[0, -0.06, 0.02]} s={[0.482, 0.025, 0.505]} />
      {!sil && <><Part g="sphere" c="#d8b45a" p={[0, 0.1, 0.55]} s={[0.07, 0.1, 0.04]} />{[-1, 1].map((x) => <Part key={x} g="sphere" c="#d8b45a" p={[x * 0.1, 0.13, 0.53]} s={[0.09, 0.03, 0.03]} r={[0, 0, x * 0.35]} />)}<Part g="sphere" c="#b3252a" p={[0, 0.1, 0.585]} s={[0.03, 0.04, 0.02]} /></>}
    </group>;
    case 'flight_helmet': return <group position={[0, R * 0.12, -0.02]}>   {/* 1960s jet helmet: white shell, raised visor, oxygen mask and hose */}
      <Part g="sphere" c={hc} p={[0, 0.12, -0.15]} s={[0.56, 0.54, 0.52]} /><Part g="sphere" c={sil ? hc : '#1a2226'} p={[0, 0.45, 0.08]} s={[0.44, 0.17, 0.4]} r={[-0.35, 0, 0]} /><Part g="sphere" c={hc} p={[0, 0.34, 0.16]} s={[0.47, 0.1, 0.34]} />
      {[-1, 1].map((x) => <Part key={x} g="sphere" c={hc} p={[x * 0.47, -0.12, 0.02]} s={[0.12, 0.26, 0.26]} />)}
      <Part g="sphere" c={sil ? hc : '#3a4a3e'} p={[0, -0.3, 0.42]} s={[0.25, 0.23, 0.22]} /><Part g="cyl" c={sil ? hc : '#2a332c'} p={[0, -0.52, 0.5]} s={[0.07, 0.34, 0.07]} r={[-0.25, 0, 0]} />{[-1, 1].map((x) => <Part key={x} g="box" c={sil ? hc : '#22282a'} p={[x * 0.36, -0.25, 0.25]} s={[0.05, 0.06, 0.4]} r={[0, -x * 0.5, 0]} />)}
    </group>;
    case 'headcloth': return <group position={[0, R * 0.42, -0.02]} rotation={[-0.12, 0, 0]}>   {/* cotton cloth tied round the head, knot at the back */}
      <Part g="cyl" c={hc} p={[0, 0, 0]} s={[0.475, 0.15, 0.49]} /><Part g="cyl" c={sil ? hc : '#f1e6d4'} p={[0, 0.03, 0]} s={[0.48, 0.025, 0.495]} />
      <Part g="sphere" c={hc} p={[0, 0, -0.5]} s={[0.1, 0.09, 0.08]} /><Part g="box" c={hc} p={[0.07, -0.18, -0.52]} s={[0.1, 0.32, 0.04]} r={[0.15, 0, 0.2]} />
    </group>;
    case 'sailor': return <group position={[0, R * 0.62, -0.03]} rotation={[-0.1, 0, 0.05]}>
      <Part g="cyl" c={sil ? hc : '#1d2433'} p={[0, 0, 0]} s={[0.43, 0.11, 0.45]} />
      <Part g="sphere" c={hc} p={[0, 0.11, 0]} s={[0.52, 0.1, 0.52]} />
    </group>;
    case 'tophat': return <group position={[0, R + 0.02, 0]}>
      <Part g="cyl" c={hc} p={[0, 0, 0]} s={[0.52, 0.04, 0.52]} />
      <Part g="cyl" c={hc} p={[0, 0.3, 0]} s={[0.32, 0.6, 0.32]} />
    </group>;
    case 'straw': return <group position={[0, R * 0.6, 0]}>
      <Part g="cone" c={hc} p={[0, 0.12, 0]} s={[0.85, 0.3, 0.85]} />
      <Part g="sphere" c={hc} p={[0, 0.02, 0]} s={[0.45, 0.2, 0.45]} />
    </group>;
    case 'turban': return <group position={[0, R * 0.5, 0]}>
      <Part g="sphere" c={hc} s={[0.52, 0.34, 0.52]} />
      {!sil && <Part g="sphere" c="#d8262b" p={[0, 0.05, 0.48]} s={0.05} />}
    </group>;
    case 'nemes': return <group position={[0, R * 0.2, 0]}>
      <Part g="sphere" c={hc} s={[0.5, 0.5, 0.5]} p={[0, 0.02, -0.04]} />
      {[-1, 1].map((x) => <Part key={x} g="box" c={hc} p={[x * 0.42, -0.5, 0.05]} s={[0.18, 0.7, 0.14]} />)}
      {!sil && [-0.1, 0.1].map((y) => <Part key={y} g="box" c="#2446a8" p={[0, 0.15 + y, 0.46]} s={[0.7, 0.04, 0.05]} />)}
    </group>;
    case 'beret': {  // soft cap, pulled down over the wearer's right ear (-x), badge over the left eye
      const rim = c(s.hatColor === '#151515' ? '#1c1d1e' : s.hatColor);
      return <group position={[0, R * 0.7, -0.02]} rotation={[-0.14, 0, 0.32]}>
        <Part g="sphere" c={hc} s={[0.53, 0.14, 0.5]} p={[-0.1, 0.03, -0.02]} />
        <Part g="sphere" c={hc} s={[0.3, 0.1, 0.32]} p={[-0.36, -0.02, 0]} r={[0, 0, 0.35]} />
        <Part g="cyl" c={rim} p={[0, -0.05, 0]} s={[0.41, 0.05, 0.43]} />
        {!sil && <Part g="box" c="#c9a24a" e="#3a2a00" p={[0.17, -0.0, 0.39]} s={[0.075, 0.09, 0.025]} r={[0, 0.4, 0]} />}
      </group>;
    }
    case 'flower': return <Part g="sphere" c={c(s.hatColor === '#151515' ? '#e0262b' : s.hatColor)} p={[0.34, R * 0.55, 0.12]} s={[0.12, 0.12, 0.06]} />;
    default: return null;
  }
};

export const Figure: React.FC<{style: Style; action: Action; t: number; ph?: number; seed?: number; silhouette?: boolean; wobble?: boolean}> =
  (props) => {
  if ((props.style as any).build !== 'chibi') return <HumanFigure {...props} />;
  const {style: k, action, t, ph = 0, seed = 0, silhouette = false, wobble = false} = props;
  const armed = k.weapon !== 'none';
  const P = pose(action, t, ph, armed);
  const c = (x: string) => (silhouette ? '#161214' : x);
  const boil = wobble ? (random(`b${seed}-${Math.round(t * 15)}`) - 0.5) * 0.025 : 0;
  const R = 0.46, HY = 2.05;
  const [browY, browTilt] = BROWS[P.face];
  const coversHair = ['helmet', 'roman_helmet', 'knight_helmet', 'viking_helmet', 'kabuto', 'nemes', 'turban'].includes(k.hat);
  const arm = (s: 1 | -1, ax: number, ao: number) => (
    <group position={[s * 0.4, 0.8, 0]} rotation={[ax, 0, s * ao]}>
      <Part g="capsule" c={c(k.coat)} p={[0, -0.27, 0]} s={[0.2, 0.3, 0.2]} />
      <Part g="cyl" c={c(k.front)} p={[0, -0.48, 0]} s={[0.11, 0.06, 0.11]} />
      <Part g="sphere" c={c(k.skin)} p={[0, -0.58, 0]} s={0.1} />
      {s === -1 && P.weapon && (
        <group position={[0, -0.58, 0]} rotation={[LONG.has(k.weapon) || P.wrot === 0 ? P.wrot : Math.PI * 0.6, 0, 0]}>
          <Weapon w={k.weapon} c={c} t={t} />
        </group>
      )}
    </group>
  );
  const leg = (s: 1 | -1, rx: number) => (
    <group position={[s * 0.17, 0.75, 0]} rotation={[rx, 0, 0]}>
      <Part g="capsule" c={c(k.pants)} p={[0, -0.28, 0]} s={[0.25, 0.3, 0.25]} />
      <Part g="capsule" c={c(k.boots)} p={[0, -0.6, 0.05]} s={[0.27, 0.18, 0.32]} r={[Math.PI / 2, 0, 0]} />
    </group>
  );
  const eye = (s: 1 | -1) => (
    <group position={[s * 0.16, 0.04, 0]}>
      {!silhouette && <Part g="sphere" c="#fbfaf6" p={[0, 0, 0.385]} s={[0.12, 0.15, 0.08]} />}
      <Part g="sphere" c={silhouette ? '#ff2a12' : '#5b3a1e'} e={silhouette ? '#ff2a12' : undefined}
        p={[0, -0.01, 0.445]} s={P.face === 'shocked' ? [0.06, 0.07, 0.035] : [0.078, 0.092, 0.04]} />
      {!silhouette && <Part g="sphere" c="#0c0c0c" p={[0, -0.01, 0.475]} s={P.face === 'shocked' ? 0.022 : [0.04, 0.05, 0.02]} />}
      {!silhouette && <Part g="sphere" c="#ffffff" e="#ffffff" p={[0.028, 0.03, 0.49]} s={0.02} shadow={false} />}
      <Part g="box" c={c(k.hairStyle === 'bald' ? '#6b4a2b' : k.hair)} p={[0, 0.17 + browY + (P.face === 'smug' && s === -1 ? -0.05 : 0), 0.42]}
        s={[0.17, 0.04, 0.05]} r={[0, 0, s * browTilt * (P.face === 'smug' && s === -1 ? -0.3 : 1)]} />
    </group>
  );
  const mouth = () => {
    const y = -0.21, z = 0.415;
    if (silhouette) return null;
    if (P.face === 'shocked') return <Part g="sphere" c="#3a0c0c" p={[0, y - 0.02, z]} s={[0.075, 0.1, 0.04]} />;
    if (P.face === 'happy') return <Part g="sphere" c="#3a0c0c" p={[0, y, z]} s={[0.12, 0.08, 0.04]} />;
    if (P.face === 'smug') return <Part g="torus" c="#8a2a22" p={[0.04, y + 0.03, z]} s={[0.09, 0.06, 0.06]} r={[0, 0, Math.PI + 0.25]} />;
    if (P.face === 'worried') return <Part g="torus" c="#8a2a22" p={[0, y - 0.05, z]} s={[0.07, 0.05, 0.06]} />;
    if (P.face === 'angry') return <Part g="box" c="#3a0c0c" p={[0, y - 0.02, z]} s={[0.16, 0.06, 0.04]} />;
    return <Part g="capsule" c="#8a2a22" p={[0, y, z]} s={[0.035, 0.11, 0.035]} r={[0, 0, Math.PI / 2]} />;
  };
  const hair = () => {
    if (k.hairStyle === 'bald' || coversHair) return null;
    const hc = c(k.hair);
    return <>
      <Part g="sphere" c={hc} p={[0, 0.1, -0.06]} s={[0.47, 0.36, 0.44]} />
      {k.hairStyle === 'long' && <Part g="capsule" c={hc} p={[0, -0.3, -0.2]} s={[0.78, 0.55, 0.3]} />}
      {k.hairStyle === 'bun' && <Part g="sphere" c={hc} p={[0, 0.32, -0.32]} s={0.2} />}
    </>;
  };

  const body = (
    <group rotation={[0, 0, boil]}>
      {leg(1, P.legL)}{leg(-1, P.legR)}
      {k.dress && <Part g="cone" c={c(k.coat)} p={[0, 0.62, 0]} s={[0.62, 1.05, 0.56]} />}
      <group position={[0, 0.75, 0]} rotation={[P.lean, 0, 0]}>
        <Part g="capsule" c={c(k.coat)} p={[0, 0.45, 0]} s={[0.8, 0.5, 0.62]} />
        {!k.dress && <Part g="box" c={c(k.coat)} p={[0, 0.12, -0.24]} s={[0.62, 0.45, 0.12]} />}
        <Part g="box" c={c(k.front)} p={[0, 0.58, 0.27]} s={[0.32, 0.42, 0.08]} />
        {k.cape && <Part g="box" c={c(k.cape)} p={[0, 0.25, -0.34]} s={[0.9, 1.3, 0.06]} r={[0.12, 0, 0]} />}
        {k.belts && !silhouette && <>
          <Part g="box" c="#f3f1ea" p={[0, 0.42, 0.31]} s={[0.08, 0.95, 0.04]} r={[0, 0, 0.62]} />
          <Part g="box" c="#f3f1ea" p={[0, 0.42, 0.315]} s={[0.08, 0.95, 0.04]} r={[0, 0, -0.62]} />
        </>}
        {k.buttons && !silhouette && [0.72, 0.58, 0.44].map((y) => <Part key={y} g="sphere" c="#d8ae2c" p={[0.19, y, 0.29]} s={0.035} />)}
        {arm(1, P.aLx, P.aLo)}{arm(-1, P.aRx, P.aRo)}
        <group position={[0, HY - 0.75, 0]} rotation={[P.headTilt, 0, 0]}>
          <Part g="sphere" c={c(k.skin)} s={R} />
          <Part g="sphere" c={c(k.skin)} p={[R - 0.02, 0, 0]} s={[0.07, 0.11, 0.06]} />
          <Part g="sphere" c={c(k.skin)} p={[-R + 0.02, 0, 0]} s={[0.07, 0.11, 0.06]} />
          {hair()}
          {eye(1)}{eye(-1)}
          <Part g="sphere" c={c(k.skin)} p={[0, -0.06, 0.46]} s={[0.06, 0.07, 0.06]} />
          {!silhouette && <>
            <Part g="sphere" c="#f29c8a" p={[0.27, -0.1, 0.36]} s={[0.07, 0.045, 0.03]} />
            <Part g="sphere" c="#f29c8a" p={[-0.27, -0.1, 0.36]} s={[0.07, 0.045, 0.03]} />
          </>}
          {k.beard && <Part g="sphere" c={c(k.hair)} p={[0, -0.38, 0.18]} s={[0.32, 0.18, 0.24]} />}
          {(k.mustache || k.beard) && <Part g="capsule" c={c(k.hair)} p={[0, -0.14, 0.43]} s={[0.05, 0.16, 0.05]} r={[0, 0, Math.PI / 2]} />}
          {mouth()}
          <Hat s={k} c={c} R={R} sil={silhouette} />
        </group>
      </group>
    </group>
  );

  return (
    <group scale={k.scale}>
      {P.lie
        ? <group position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0.4]}>{body}</group>
        : <group position={[P.jx, P.bob, P.fwd]}>{body}</group>}
    </group>
  );
};
