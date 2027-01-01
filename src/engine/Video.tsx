import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Scene3D} from './Scene3D';
import {Captions} from './Captions';
import {framesPerBeat, timeline, VideoScript} from './types';

export const ClayHistory: React.FC<{script: VideoScript}> = ({script}) => {
  const frame = useCurrentFrame();
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const tl = timeline(script, fps);
  const idx = Math.max(0, tl.findIndex((s) => frame >= s.start && frame < s.end));
  const sc = tl[idx];
  const local = frame - sc.start, dur = sc.end - sc.start;
  const fpb = framesPerBeat(script, fps);

  // --- edit: beat punch-zoom, cut "slam", shake, flash ---
  const beatPos = frame % fpb, onBar = Math.floor(frame / fpb) % 4 === 0;
  const energy = sc.energy ?? 1;
  const punch = energy ? [0, 0.018, 0.032][energy] * (onBar ? 1.7 : 1) * Math.exp(-beatPos / 3.2) : 0;
  const slam = local < 8 ? 0.12 * Math.pow(1 - local / 8, 2) : 0;
  const blur = local < 5 ? (1 - local / 5) * 7 : 0;
  const kick = energy === 2 && onBar ? Math.exp(-beatPos / 2.5) * 14 : 0;
  const shx = kick * Math.sin(frame * 7.3), shy = kick * Math.cos(frame * 5.1);
  const flash = idx > 0 && local < 6 ? 0.75 * Math.pow(1 - local / 6, 2) : 0;
  const fadeIn = Math.max(0, 1 - frame / 10), fadeOut = Math.max(0, (frame - (durationInFrames - 20)) / 20);

  return (
    <AbsoluteFill style={{background: '#000'}}>
      {script.music && <Audio src={staticFile(script.music)} trimBefore={Math.round((script.musicOffset ?? 0) * fps)}
        volume={(f) => Math.min(1, (durationInFrames - f) / 30)} />}
      {script.sfx !== false && tl.map((s, i) => i === 0 ? null : (
        <Sequence key={i} from={Math.max(0, s.start - 6)} durationInFrames={45}>
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.45} />
          {s.energy === 2 && (tl[i - 1].energy ?? 1) !== 2 && <Sequence from={6}><Audio src={staticFile('sfx/impact.wav')} volume={0.6} /></Sequence>}
        </Sequence>
      ))}
      <AbsoluteFill style={{transform: `translate(${shx}px, ${shy}px) scale(${1 + punch + slam})`, filter: blur ? `blur(${blur}px)` : undefined}}>
        <ThreeCanvas width={width} height={height} shadows camera={{fov: 38, near: 0.1, far: 400, position: [0, 3, 12]}}>
          <Scene3D sc={sc} script={script} local={local} dur={dur} fps={fps} frame={frame} />
        </ThreeCanvas>
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(255,170,90,0.06), rgba(40,10,60,0.10))', mixBlendMode: 'overlay'}} />
      <Captions lines={sc.captions} local={local} dur={dur} seed={idx} />
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
      <AbsoluteFill style={{background: '#000', opacity: Math.max(fadeIn, fadeOut)}} />
    </AbsoluteFill>
  );
};
