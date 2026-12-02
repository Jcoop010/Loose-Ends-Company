import React from 'react';
import {Composition} from 'remotion';
import {DURATION_FRAMES, FPS, HEIGHT, LaunchPromo, WIDTH} from './LaunchPromo';

export const Root: React.FC = () => (
  <Composition
    id="LaunchPromo"
    component={LaunchPromo}
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_FRAMES}
  />
);
