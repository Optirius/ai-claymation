import React from 'react';
import {Composition} from 'remotion';
import {ClayHistory} from './engine/Video';
import {totalFrames, VideoScript} from './engine/types';
import example from '../examples/napoleon-1812/video.json';

// One reusable composition. Drafts are passed in as input props by scripts/cli.mjs.
const FPS = 30;
const fallback = {...(example as unknown as VideoScript), music: ''};
export const RemotionRoot: React.FC = () => (
  <Composition id="ClayVideo" component={ClayHistory as any} fps={FPS} width={1080} height={1920}
    durationInFrames={totalFrames(fallback, FPS)} defaultProps={{script: fallback}}
    calculateMetadata={({props}: any) => ({durationInFrames: totalFrames(props.script, FPS)})} />
);
