import React, { useEffect, useState } from 'react'

/**
 * Whisper-quiet executive signal topology behind the workspace shell.
 *
 * Thin orthogonal routing lines in deep steel-navy with one or two slow
 * burnt-orange signal dots. Decorative only: the whole layer sits at 12%
 * opacity and the dots stop under prefers-reduced-motion.
 */
const ROUTE_A = 'M -20 140 H 240 V 260 H 520 V 180 H 860 V 320 H 1180 V 220 H 1460'
const ROUTE_B = 'M -20 560 H 180 V 680 H 460 V 600 H 760 V 740 H 1060 V 640 H 1460'

export function SignalTopologyBackdrop(): React.ReactElement {
  const [animate, setAnimate] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = (): void => setAnimate(!mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return (
    <div aria-hidden="true" className="signal-topology">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <g fill="none" stroke="#16304F" strokeWidth="1">
          <path d={ROUTE_A} />
          <path d={ROUTE_B} />
          <path d="M 240 260 H 380 V 140" opacity="0.7" />
          <path d="M 860 320 H 980 V 460" opacity="0.7" />
          <path d="M 460 600 H 620 V 680" opacity="0.6" />
          <path d="M 180 680 H 60 V 560" opacity="0.6" />
        </g>
        {animate ? (
          <g fill="#F97316">
            <circle r="3">
              <animateMotion dur="22s" repeatCount="indefinite" path={ROUTE_A} />
            </circle>
            <circle r="2.5" opacity="0.75">
              <animateMotion dur="30s" begin="4s" repeatCount="indefinite" path={ROUTE_B} />
            </circle>
          </g>
        ) : (
          <g fill="#F97316">
            <circle cx="520" cy="180" r="3" opacity="0.7" />
            <circle cx="760" cy="600" r="2.5" opacity="0.55" />
          </g>
        )}
      </svg>
    </div>
  )
}
