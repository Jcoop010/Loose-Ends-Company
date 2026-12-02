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

/** Values mirror the Ridgeway HVAC /demo sandbox at capture time (Command Center KPIs). */
const METRICS = [
  { label: 'Documented leaks', value: '$13,218', detail: 'Evidence-backed exposure' },
  { label: 'Workflow status', value: 'Approved', detail: 'Pending → Completed' },
  { label: 'Open loops', value: 'Closed', detail: 'Estimates · POs · Tasks' },
] as const

export function OutroScene(): React.ReactElement {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const cardsEnter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 100, mass: 0.8 },
  })

  const endCard = spring({
    frame: frame - 160,
    fps,
    config: { damping: 18, stiffness: 90, mass: 0.85 },
  })

  const cardsOpacity = interpolate(cardsEnter, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const cardsY = interpolate(cardsEnter, [0, 1], [40, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  // Crossfade into navy end card
  const endOpacity = interpolate(endCard, [0, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const summaryFade = interpolate(frame, [140, 190], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.navy }}>
      {/* Split-card ROI summary */}
      <AbsoluteFill
        style={{
          opacity: cardsOpacity * summaryFade,
          transform: `translateY(${cardsY}px)`,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 64,
          gap: 28,
          flexDirection: 'column',
        }}
      >
        <h2
          style={{
            margin: 0,
            color: BRAND.white,
            fontFamily: 'Outfit, Inter, system-ui, sans-serif',
            fontWeight: 800,
            fontSize: 44,
            letterSpacing: '-0.03em',
            textAlign: 'center',
          }}
        >
          From pending to closed — automatically.
        </h2>
        <div style={{ display: 'flex', gap: 22, marginTop: 28 }}>
          {METRICS.map((m, i) => {
            const delay = i * 10
            const local = spring({
              frame: frame - delay,
              fps,
              config: { damping: 14, stiffness: 120 },
            })
            const o = interpolate(local, [0, 1], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
            const y = interpolate(local, [0, 1], [30, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
            return (
              <div
                key={m.label}
                style={{
                  opacity: o,
                  transform: `translateY(${y}px)`,
                  width: 360,
                  background: 'rgba(226,232,240,0.06)',
                  border: '1px solid rgba(226,232,240,0.14)',
                  borderRadius: 18,
                  padding: '28px 26px',
                }}
              >
                <div
                  style={{
                    color: BRAND.orange,
                    fontFamily: 'Outfit, Inter, system-ui, sans-serif',
                    fontSize: 14,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                  }}
                >
                  {m.label}
                </div>
                <div
                  style={{
                    marginTop: 10,
                    color: BRAND.white,
                    fontFamily: 'Outfit, Inter, system-ui, sans-serif',
                    fontWeight: 800,
                    fontSize: 40,
                    letterSpacing: '-0.03em',
                  }}
                >
                  {m.value}
                </div>
                <div
                  style={{
                    marginTop: 8,
                    color: BRAND.slateMuted,
                    fontFamily: 'Outfit, Inter, system-ui, sans-serif',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                >
                  {m.detail}
                </div>
              </div>
            )
          })}
        </div>
      </AbsoluteFill>

      {/* End card */}
      <AbsoluteFill
        style={{
          opacity: endOpacity,
          backgroundColor: BRAND.navy,
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(ellipse 65% 50% at 50% 40%, rgba(242,84,27,0.22) 0%, transparent 60%)',
          }}
        />
        <Img
          src={staticFile('brand/logo-dark.svg')}
          style={{ width: 420, height: 280, objectFit: 'contain', zIndex: 1 }}
        />
        <h1
          style={{
            margin: 0,
            zIndex: 1,
            color: BRAND.white,
            fontFamily: 'Outfit, Inter, system-ui, sans-serif',
            fontWeight: 800,
            fontSize: 52,
            letterSpacing: '-0.03em',
            textAlign: 'center',
          }}
        >
          Operations, closed cleanly.
        </h1>
        <div
          style={{
            zIndex: 1,
            width: 100,
            height: 5,
            background: BRAND.orange,
            clipPath: 'polygon(0 0, 100% 0, 90% 100%, 0 100%)',
          }}
        />
        <p
          style={{
            zIndex: 1,
            margin: 0,
            marginTop: 8,
            color: BRAND.slate,
            fontFamily: 'Outfit, Inter, system-ui, sans-serif',
            fontWeight: 600,
            fontSize: 28,
            letterSpacing: '0.04em',
          }}
        >
          looseendsos.app
        </p>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}
