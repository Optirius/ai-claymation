import React from 'react';
import {AbsoluteFill, Img, interpolate, random} from 'remotion';
// @ts-ignore bundled image
import logo from '../../branding/rr-logo-green-flag.png';
import {loadFont} from '@remotion/google-fonts/Anton';
import {loadFont as loadBangla} from '@remotion/google-fonts/AnekBangla';
const {fontFamily: latin} = loadFont();
const {fontFamily: bangla} = loadBangla('normal', {weights: ['800'], subsets: ['bengali', 'latin']});

const isBangla = (s: string) => /[\u0980-\u09FF]/.test(s);
const fontFor = (s: string) => (isBangla(s) ? `${bangla}, ${latin}` : latin);

const lineStyle = (color: string, text: string): React.CSSProperties => {
  const bn = isBangla(text), len = Math.max(text.length * (bn ? 0.8 : 1), 1);
  return {
    fontFamily: fontFor(text), fontWeight: bn ? 800 : 400,
    fontSize: Math.round(Math.max(70, Math.min(bn ? 92 : 96, 96 * 24 / len))), lineHeight: bn ? 1.25 : 1.02,
    textTransform: 'uppercase', color, letterSpacing: bn ? 0 : 0.5,
    WebkitTextStroke: '9px #120c0a', paintOrder: 'stroke fill', textShadow: '0 8px 18px rgba(0,0,0,0.55)',
  };
};

/** Line 1 (white) slams in at scene start, line 2 (red) slams in ~halfway; hype scenes shake the red line. */
export const Captions: React.FC<{lines: [string, string?]; local: number; dur: number; seed: number; energy?: number}> = ({lines, local, dur, seed, energy = 1}) => {
  const starts = [2, lines[0] && lines[1] ? Math.round(dur * 0.42) : 2];
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', top: 260}}>
      <div style={{width: '88%', textAlign: 'center'}}>
        {lines.map((text, i) => {
          if (!text) return null;
          const l = local - starts[i];
          const sc = interpolate(l, [0, 2, 5, 8], [2.2, 0.9, 1.04, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const bl = interpolate(l, [0, 3], [6, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const rot = (random(`cap${seed}${i}`) - 0.5) * 3;
          const shake = i === 1 && energy === 2 && l >= 0 && l < 10 ? Math.sin(l * 2.7) * (10 - l) * 0.9 : 0;
          const red = i === 1 || !lines[1];
          return <div key={i} style={{...lineStyle(red && lines[1] ? '#ff2b2b' : '#ffffff', text), opacity: l < 0 ? 0 : 1,
            filter: `blur(${bl}px)${red && lines[1] ? ' drop-shadow(0 0 18px rgba(255,40,40,0.45))' : ''}`,
            transform: `translateX(${shake}px) scale(${sc}) rotate(${rot}deg)`}}>{text}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Full-screen end/title card: big title + optional subtitle on a dark colour. */
/** page sign-off: the RR logo, the page name, then a quick cut to black */
export const LogoCard: React.FC<{title: string; local: number}> = ({title, local}) => {
  const pop = interpolate(local, [0, 5, 9], [1.35, 0.97, 1], {extrapolateRight: 'clamp'}), name = interpolate(local, [10, 17], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{background: '#000', alignItems: 'center'}}>
    <Img src={logo} style={{position: 'absolute', top: 360, width: 1080, transform: `scale(${pop})`, opacity: Math.min(1, local / 3 + 0.3)}} />
    <div style={{position: 'absolute', top: 1215, width: '100%', textAlign: 'center', fontFamily: fontFor(title), fontSize: 92, letterSpacing: 3, color: '#fff', opacity: name, transform: `translateY(${(1 - name) * 26}px)`}}>{title}</div>
  </AbsoluteFill>;
};

export const TitleCard: React.FC<{card: {title: string; subtitle?: string; color?: string; footer?: string}; local: number; dur: number}> = ({card, local}) => {
  const bg = card.color ?? '#0b2a1c';
  const a = interpolate(local, [0, 12], [0, 1], {extrapolateRight: 'clamp'});
  const sc = interpolate(local, [0, 90], [1.08, 1], {extrapolateRight: 'clamp'});
  const sub = interpolate(local, [14, 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const foot = interpolate(local, [40, 54], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, ${bg} 0%, #020805 100%)`, justifyContent: 'center', alignItems: 'center'}}>
      <div style={{width: '86%', textAlign: 'center', opacity: a, transform: `scale(${sc})`}}>
        {card.title.split('\n').map((line, i) => (
          <div key={i} style={{fontFamily: fontFor(line), fontWeight: isBangla(line) ? 800 : 400, fontSize: i === 0 && card.title.includes('\n') ? 84 : 118,
            lineHeight: 1.2, color: i === 0 && card.title.includes('\n') ? '#e8c15a' : '#ffffff', textShadow: '0 0 40px rgba(232,193,90,0.35), 0 8px 20px rgba(0,0,0,0.6)'}}>{line}</div>
        ))}
        {card.subtitle && <div style={{whiteSpace: 'pre-line', lineHeight: 1.35, marginTop: 40, fontFamily: fontFor(card.subtitle), fontWeight: 600, fontSize: 46, color: '#d8e6dc', opacity: sub}}>{card.subtitle}</div>}
      </div>
      {card.footer && <div style={{position: 'absolute', bottom: 260, width: '86%', textAlign: 'center', whiteSpace: 'pre-line', opacity: foot,
        transform: `translateY(${(1 - foot) * 20}px)`, fontFamily: fontFor(card.footer), fontSize: 50, letterSpacing: 2, color: '#e8c15a', lineHeight: 1.3}}>{card.footer}</div>}
    </AbsoluteFill>
  );
};
