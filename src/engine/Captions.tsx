import React from 'react';
import {AbsoluteFill, interpolate, random} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';
const {fontFamily} = loadFont();

const lineStyle = (color: string, len: number): React.CSSProperties => ({
  fontFamily, fontSize: Math.round(Math.max(70, Math.min(96, 96 * 24 / Math.max(len, 1)))), lineHeight: 1.02, textTransform: 'uppercase', color, letterSpacing: 0.5,
  WebkitTextStroke: '9px #120c0a', paintOrder: 'stroke fill', textShadow: '0 8px 18px rgba(0,0,0,0.55)',
});

/** Line 1 (white) pops in at scene start, line 2 (red) pops in at the halfway beat. */
export const Captions: React.FC<{lines: [string, string?]; local: number; dur: number; seed: number}> = ({lines, local, dur, seed}) => {
  const starts = [2, Math.round(dur * 0.45)];
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', top: 260}}>
      <div style={{width: '88%', textAlign: 'center'}}>
        {lines.map((text, i) => {
          if (!text) return null;
          const l = local - starts[i];
          const sc = interpolate(l, [0, 3, 6], [1.5, 0.94, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const rot = (random(`cap${seed}${i}`) - 0.5) * 3;
          return <div key={i} style={{...lineStyle(i === 0 ? '#ffffff' : '#ff2b2b', text.length), opacity: l < 0 ? 0 : 1,
            transform: `scale(${sc}) rotate(${rot}deg)`}}>{text}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};
