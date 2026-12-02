import React from 'react'
import { Composition } from 'remotion'
import { LaunchPromo } from './LaunchPromo'
import { DURATION_FRAMES, FPS, HEIGHT, WIDTH } from './theme'

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="LaunchPromo"
        component={LaunchPromo}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
    </>
  )
}
