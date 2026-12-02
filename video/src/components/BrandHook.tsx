import React from 'react'
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { BRAND } from '../theme'

export function BrandHook(): React.ReactElement {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const markEnter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.65 },
  })
  const logoEnter = spring({
    frame: frame - 28,
    fps,
    config: { damping: 16, stiffness: 100, mass: 0.75 },
  })
  const textEnter = spring({
    frame: frame - 70,
    fps,
    config: { damping: 18, stiffness: 110, mass: 0.7 },
  })

  const markScale = interpolate(markEnter, [0, 1], [0.35, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const markOpacity = interpolate(frame, [0, 12, 55, 85], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const logoOpacity = interpolate(logoEnter, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const logoScale = interpolate(logoEnter, [0, 1], [0.88, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const textOpacity = interpolate(textEnter, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const textY = interpolate(textEnter, [0, 1], [24, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  // Subtle radial sweep
  const glow = interpolate(frame, [0, 120], [0.15, 0.35], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.navy }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 70% 55% at 50% 42%, rgba(242,84,27,${glow}) 0%, transparent 62%)`,
        }}
      />

      {/* LE monogram kinetic reveal — transparent SVG, no outline box */}
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          opacity: markOpacity,
          transform: `scale(${markScale})`,
        }}
      >
        <Img
          src={staticFile('brand/logo-mark-transparent.svg')}
          style={{
            width: 360,
            height: 310,
            objectFit: 'contain',
          }}
        />
      </AbsoluteFill>

      {/* Full interlocking dark-mode logo — transparent SVG */}
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          opacity: logoOpacity,
          transform: `scale(${logoScale}) translateY(${interpolate(logoEnter, [0, 1], [20, -36], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}px)`,
        }}
      >
        <Img
          src={staticFile('brand/logo-dark.svg')}
          style={{
            width: 520,
            height: 346,
            objectFit: 'contain',
          }}
        />
      </AbsoluteFill>

      {/* Kinetic headline */}
      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingBottom: 140,
          opacity: textOpacity,
          transform: `translateY(${textY}px)`,
        }}
      >
        <h1
          style={{
            margin: 0,
            color: BRAND.white,
            fontFamily: 'Outfit, Inter, system-ui, sans-serif',
            fontWeight: 800,
            fontSize: 56,
            letterSpacing: '-0.03em',
            textAlign: 'center',
            lineHeight: 1.15,
            maxWidth: 980,
          }}
        >
          Stop losing money to open loops.
        </h1>
        <div
          style={{
            marginTop: 18,
            width: 120,
            height: 6,
            background: BRAND.orange,
            borderRadius: 2,
            clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)',
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  )
}
