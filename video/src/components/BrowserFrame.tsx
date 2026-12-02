import React from 'react'
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { BRAND } from '../theme'

export function BrowserFrame({
  videoSrc,
  stillFallback,
  urlLabel,
  delay = 0,
  zoomTarget = 1.12,
  preferStill = false,
}: {
  videoSrc: string
  stillFallback?: string
  urlLabel: string
  delay?: number
  zoomTarget?: number
  preferStill?: boolean
}): React.ReactElement {
  const frame = useCurrentFrame()
  const { fps, durationInFrames } = useVideoConfig()

  const enter = spring({
    frame: frame - delay,
    fps,
    config: { damping: 18, stiffness: 90, mass: 0.85 },
  })

  const opacity = interpolate(enter, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const rotateX = interpolate(enter, [0, 1], [18, 4], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const scale = interpolate(enter, [0, 1], [0.82, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const y = interpolate(enter, [0, 1], [80, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  // Slow camera zoom into UI after settle
  const zoom = interpolate(frame, [delay + 40, durationInFrames - 10], [1, zoomTarget], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        perspective: 1600,
        opacity,
      }}
    >
      <div
        style={{
          width: 1580,
          height: 920,
          transform: `translateY(${y}px) rotateX(${rotateX}deg) scale(${scale})`,
          transformOrigin: '50% 70%',
          borderRadius: 18,
          overflow: 'hidden',
          background: BRAND.navyDeep,
          boxShadow: '0 40px 100px rgba(0,0,0,0.45), 0 0 0 1px rgba(226,232,240,0.08)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Chrome bar */}
        <div
          style={{
            height: 44,
            background: '#131f33',
            borderBottom: '1px solid rgba(226,232,240,0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '0 16px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 7 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#F87171' }} />
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#FBBF24' }} />
            <span style={{ width: 10, height: 10, borderRadius: 999, background: '#34D399' }} />
          </div>
          <div
            style={{
              flex: 1,
              marginLeft: 12,
              height: 26,
              borderRadius: 8,
              background: 'rgba(13,27,42,0.85)',
              border: '1px solid rgba(226,232,240,0.12)',
              color: BRAND.slateMuted,
              fontFamily: 'Outfit, Inter, system-ui, sans-serif',
              fontSize: 13,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              padding: '0 12px',
              letterSpacing: '0.01em',
            }}
          >
            {urlLabel}
          </div>
        </div>

        {/* Viewport — still under video so missing/short clips never blank */}
        <div
          style={{
            flex: 1,
            overflow: 'hidden',
            position: 'relative',
            background: BRAND.navy,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              transform: `scale(${zoom})`,
              transformOrigin: '30% 20%',
            }}
          >
            {stillFallback ? (
              <Img
                src={staticFile(stillFallback)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            ) : null}
            {!preferStill ? (
              <OffthreadVideo
                src={staticFile(videoSrc)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
                muted
              />
            ) : null}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}
