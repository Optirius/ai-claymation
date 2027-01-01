import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, random} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Scene3D} from './Scene3D';
import {Captions, TitleCard} from './Captions';
import {beatPhase, shotAt, timeline, VideoScript} from './types';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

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
  const kind = idx === 0 && cutLocal === local ? 'none' : intoQuiet ? 'black' : ['slam', 'whip', 'tilt'][Math.floor(random(`cut${cutId}`) * 3)];
  const k = 1 - easeOut(cutLocal / 9);            // 1 at the cut → 0
  let tx = 0, rot = 0, zoom = 0, blur = 0;
  if (kind === 'slam') {zoom = 0.22 * k * k; blur = 8 * k;}
  if (kind === 'whip') {tx = (random(`wd${cutId}`) > 0.5 ? 1 : -1) * 260 * k * k; blur = 14 * k;}
  if (kind === 'tilt') {rot = (random(`td${cutId}`) > 0.5 ? 1 : -1) * 7 * k * k; zoom = 0.12 * k; blur = 5 * k;}

  // ---- beat punches: stronger on bar downbeats and in hype scenes, plus a dutch-angle kick
  const punchAmp = [0, 0.022, 0.05][energy] * (onBar ? 1.8 : 1);
  const punch = punchAmp * Math.exp(-since / 3);
  const dutch = energy === 2 ? (onBar ? 1 : 0.4) * Math.exp(-since / 5) * (beatIdx % 2 ? 1.4 : -1.4) : 0;
  const kick = energy === 2 && onBar ? Math.exp(-since / 2.5) * 16 : 0;
  const shx = kick * Math.sin(frame * 7.3), shy = kick * Math.cos(frame * 5.1);

  const flash = kind === 'slam' || kind === 'tilt' ? (cutLocal === local ? 0.8 : 0.35) * Math.pow(1 - clamp01(cutLocal / 6), 2) : 0;
  const black = kind === 'black' ? 1 - clamp01(cutLocal / 18) : 0;
  const fadeIn = Math.max(0, 1 - frame / 12), fadeOut = clamp01((frame - (durationInFrames - 24)) / 24);
  // letterbox bars slide in for quiet, emotional scenes
  const bars = energy === 0 && !sc.card ? easeOut(local / 20) * 150 : 0;
  const grade = energy === 2 ? 'contrast(1.16) saturate(1.12)' : energy === 0 ? 'contrast(1.08) saturate(0.9)' : 'contrast(1.1) saturate(1.05)';

  return (
    <AbsoluteFill style={{background: '#000'}}>
      {script.music && <Audio src={staticFile(script.music)} trimBefore={Math.round((script.musicOffset ?? 0) * fps)}
        volume={(f) => Math.min(1, (durationInFrames - f) / 30)} />}
      {script.sfx !== false && tl.map((s, i) => i === 0 ? null : (
        <Sequence key={i} from={Math.max(0, s.start - 6)} durationInFrames={45}>
          {(s.energy ?? 1) > 0 && <Audio src={staticFile('sfx/whoosh.wav')} volume={0.4} />}
          {s.energy === 2 && (tl[i - 1].energy ?? 1) !== 2 && <Sequence from={6}><Audio src={staticFile('sfx/impact.wav')} volume={0.55} /></Sequence>}
        </Sequence>
      ))}
      {sc.card ? <TitleCard card={sc.card} local={local} dur={dur} /> : (
        <AbsoluteFill style={{transform: `translate(${shx + tx}px, ${shy}px) rotate(${rot + dutch}deg) scale(${1.04 + punch + zoom})`,
          filter: `${grade}${blur ? ` blur(${blur.toFixed(1)}px)` : ''}`}}>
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
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
      <AbsoluteFill style={{background: '#000', opacity: Math.max(fadeIn, fadeOut, black)}} />
    </AbsoluteFill>
  );
};
