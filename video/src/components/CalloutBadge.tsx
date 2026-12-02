import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { BRAND } from '../theme'

export function CalloutBadge({
  text,
  delay = 20,
}: {
  text: string
  delay?: number
}): React.ReactElement {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const enter = spring({
    frame: frame - delay,
    fps,
    config: { damping: 16, stiffness: 140, mass: 0.7 },
  })
  const opacity = interpolate(enter, [0, 1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const y = interpolate(enter, [0, 1], [28, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        padding: '0 64px 72px',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          opacity,
          transform: `translateY(${y}px)`,
          background: BRAND.orange,
          color: BRAND.white,
          fontFamily: 'Outfit, Inter, system-ui, sans-serif',
          fontWeight: 700,
          fontSize: 28,
          letterSpacing: '-0.02em',
          padding: '16px 28px',
          borderRadius: 14,
          boxShadow: '0 18px 40px rgba(13, 27, 42, 0.35)',
          maxWidth: 720,
          lineHeight: 1.25,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  )
}
