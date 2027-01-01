import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig, random} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Scene3D} from './Scene3D';
import {Captions, LogoCard, TitleCard} from './Captions';
import {beatPhase, shotAt, timeline, VideoScript} from './types';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** the part of a big transition that is drawn over the picture */
const Overlay: React.FC<{kind: string; q: number; near: number; frame: number; id: number}> = ({kind, q, near, frame, id}) => {
  if (kind === 'flyby') {   // a jet crosses right in front of the lens, trailing a dark slipstream that hides the cut
    const dir = id % 2 ? 1 : -1, x = q * 2100;
    return <AbsoluteFill style={{overflow: 'hidden'}}><div style={{position: 'absolute', left: 540, top: 960, width: 0, height: 0, transform: `scaleX(${dir}) rotate(-14deg) translateX(${x}px)`}}>
      <div style={{position: 'absolute', left: -2500, top: -1500, width: 2900, height: 3000, filter: 'blur(26px)', background: 'linear-gradient(90deg, rgba(14,18,22,0) 0%, rgba(14,18,22,0.96) 38%, rgba(14,18,22,0.96) 74%, rgba(14,18,22,0) 100%)'}} />
      <svg width={2200} height={1400} viewBox="-1100 -700 2200 1400" style={{position: 'absolute', left: -900, top: -700, filter: 'blur(5px)'}}><path fill="#0b0e11" d="M1050 20 Q940 -60 700 -85 Q560 -190 330 -185 Q160 -180 60 -105 L-560 -80 L-800 -400 L-960 -400 L-900 -40 L-980 20 L-900 70 L-420 110 L-180 640 L60 640 L170 125 L700 105 Q950 85 1050 20Z" /></svg></div></AbsoluteFill>;
  }
  if (kind === 'clouds') return <AbsoluteFill style={{overflow: 'hidden'}}><AbsoluteFill style={{background: '#fff', opacity: Math.pow(near, 1.6)}} />{Array.from({length: 16}).map((_, i) => {const r = 380 + random(`or${i}`) * 420, s = 0.6 + near * 1.5, x = random(`ox${i}`) * 1080, y = random(`oy${i}`) * 1920 + q * 700; return <div key={i} style={{position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, transform: `scale(${s})`, opacity: Math.min(1, near * 1.7), background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(244,249,255,0.75) 35%, rgba(255,255,255,0) 70%)'}} />;})}</AbsoluteFill>;
  if (kind === 'glitch') return <AbsoluteFill style={{overflow: 'hidden'}}>{Array.from({length: 11}).map((_, i) => {const on = random(`gb${frame}${i}`) < near * 0.95; return on ? <div key={i} style={{position: 'absolute', left: (random(`gx${frame}${i}`) - 0.5) * 700, top: random(`gy${frame}${i}`) * 1920, width: 1080, height: 8 + random(`gz${frame}${i}`) * 130, opacity: 0.55, mixBlendMode: 'screen', background: ['#00e5ff', '#ff1744', '#ffffff', '#39ff88'][i % 4]}} /> : null;})}
    <AbsoluteFill style={{opacity: 0.5 * near, background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.75) 0 4px, rgba(0,0,0,0) 4px 9px)'}} /></AbsoluteFill>;
  if (kind === 'shutter') return <AbsoluteFill>{Array.from({length: 10}).map((_, i) => <div key={i} style={{position: 'absolute', left: 0, right: 0, top: i * 192, height: 194 * Math.min(1, near * 1.35), background: '#050607'}} />)}</AbsoluteFill>;
  return null;
};

export const ClayHistory: React.FC<{script: VideoScript}> = ({script}) => {
  const frame = useCurrentFrame();
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const tl = timeline(script, fps);
  const idx = Math.max(0, tl.findIndex((s) => frame >= s.start && frame < s.end));
  const sc = tl[idx], prev = tl[idx - 1];
  const local = frame - sc.start, dur = sc.end - sc.start;
  const energy = sc.energy ?? 1;
  const {since, index: beatIdx} = beatPhase(script, frame, fps);
  const onBar = beatIdx >= 0 && beatIdx % 4 === 0;

  // ---- which cut are we coming out of? (scene cut or shot cut inside a scene)
  const shot = sc.card ? null : shotAt(sc, local, dur);
  const cutLocal = shot ? shot.shotLocal : local;
  const cutId = idx * 10 + (shot?.idx ?? 0);
  const intoQuiet = energy === 0 && prev && (prev.energy ?? 1) > 0 && cutLocal === local;   // hype → quiet: dip to black
  const TR = sc.transition && cutLocal === local && idx ? sc.transition : null;
  const kind = TR && !['slam', 'whip', 'tilt', 'black'].includes(TR) ? TR : TR ?? (idx === 0 && cutLocal === local ? 'none' : intoQuiet ? 'black' : ['slam', 'whip', 'tilt'][Math.floor(random(`cut${cutId}`) * 3)]);
  const k = 1 - easeOut(cutLocal / 9);            // 1 at the cut → 0
  let tx = 0, rot = 0, zoom = 0, blur = 0;
  if (kind === 'slam') {zoom = 0.22 * k * k; blur = 8 * k;}
  if (kind === 'whip') {tx = (random(`wd${cutId}`) > 0.5 ? 1 : -1) * 260 * k * k; blur = 14 * k;}
  if (kind === 'tilt') {rot = (random(`td${cutId}`) > 0.5 ? 1 : -1) * 7 * k * k; zoom = 0.12 * k; blur = 5 * k;}

  // ---- big transitions: play on both sides of the cut. q = -1 (starting) → 0 (the cut) → 1 (over)
  const next = tl[idx + 1]?.transition, left = sc.end - frame, H = 9;
  const big = ['flyby', 'clouds', 'glitch', 'spin', 'zoom', 'shutter'], out = next && big.includes(next) && left <= H, tr = out ? next : TR && big.includes(TR) && local < H ? TR : null, q = tr ? (out ? -left / H : local / H) : 0, near = tr ? 1 - Math.abs(q) : 0;
  if (tr === 'spin') {rot = (q < 0 ? 1 : -1) * 95 * Math.pow(near, 2.2); zoom = 1.15 * Math.pow(near, 1.2); blur = 16 * near;}
  if (tr === 'zoom') {zoom = q < 0 ? 2.6 * Math.pow(near, 2.4) : 0.7 * Math.pow(near, 2); blur = 15 * near * near;}
  if (tr === 'glitch') {tx = near > 0.15 ? (random(`gt${frame}`) - 0.5) * 150 * near : 0; zoom = 0.1 * near;}

  // ---- beat punches: stronger on bar downbeats and in hype scenes, plus a dutch-angle kick
  const punchAmp = [0, 0.022, 0.05][energy] * (onBar ? 1.8 : 1);
  const punch = punchAmp * Math.exp(-since / 3);
  const dutch = energy === 2 ? (onBar ? 1 : 0.4) * Math.exp(-since / 5) * (beatIdx % 2 ? 1.4 : -1.4) : 0;
  const kick = energy === 2 && onBar ? Math.exp(-since / 2.5) * 16 : 0;
  const shx = kick * Math.sin(frame * 7.3), shy = kick * Math.cos(frame * 5.1);

  const flash = tr === 'spin' || tr === 'zoom' ? 0.45 * Math.pow(near, 3) : kind === 'slam' || kind === 'tilt' ? (cutLocal === local ? 0.8 : 0.35) * Math.pow(1 - clamp01(cutLocal / 6), 2) : 0;
  const black = kind === 'black' ? 1 - clamp01(cutLocal / 18) : 0;
  const fadeIn = Math.max(0, 1 - frame / 12), tail = sc.card?.logo ? 7 : 24, fadeOut = clamp01((frame - (durationInFrames - tail)) / (tail - 1));
  // letterbox bars slide in for quiet, emotional scenes
  const bars = energy === 0 && !sc.card ? easeOut(local / 20) * 150 : 0;
  const grade = energy === 2 ? 'contrast(1.16) saturate(1.12)' : energy === 0 ? 'contrast(1.08) saturate(0.9)' : 'contrast(1.1) saturate(1.05)';

  return (
    <AbsoluteFill style={{background: '#000'}}>
      {script.music && <Audio src={staticFile(script.music)} trimBefore={Math.round((script.musicOffset ?? 0) * fps)}
        volume={(f) => Math.min(1, (durationInFrames - f) / 30)} />}
      {sc.card?.logo ? <LogoCard title={sc.card.title} local={local} /> : sc.card ? <TitleCard card={sc.card} local={local} dur={dur} /> : (
        <AbsoluteFill style={{transform: `translate(${shx + tx}px, ${shy}px) rotate(${rot + dutch}deg) scale(${1.04 + punch + zoom})`,
          filter: `${grade}${tr === 'glitch' ? ` hue-rotate(${Math.round((random(`gh${frame}`) - 0.5) * 160 * near)}deg) saturate(${1 + 1.6 * near})` : ''}${blur ? ` blur(${blur.toFixed(1)}px)` : ''}`}}>
          <ThreeCanvas width={width} height={height} shadows camera={{fov: 38, near: 0.05, far: 400, position: [0, 3, 12]}}>
            <Scene3D sc={sc} script={script} local={local} dur={dur} fps={fps} frame={frame} />
          </ThreeCanvas>
        </AbsoluteFill>)}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.6) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(255,170,90,0.07), rgba(20,10,40,0.14))', mixBlendMode: 'overlay'}} />
      {/* film grain */}
      <AbsoluteFill style={{opacity: 0.07, mixBlendMode: 'overlay'}}>
        <svg width={width} height={height}><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 24} /></filter>
          <rect width="100%" height="100%" filter="url(#g)" /></svg>
      </AbsoluteFill>
      <AbsoluteFill><div style={{position: 'absolute', top: 0, left: 0, right: 0, height: bars, background: '#000'}} />
        <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: bars, background: '#000'}} /></AbsoluteFill>
      {sc.captions?.length ? <Captions lines={sc.captions} local={local} dur={dur} seed={idx} energy={energy} /> : null}
      {tr && <Overlay kind={tr} q={q} near={near} frame={frame} id={out ? idx + 1 : idx} />}
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
      <AbsoluteFill style={{background: '#000', opacity: Math.max(fadeIn, fadeOut, black)}} />
    </AbsoluteFill>
  );
};
