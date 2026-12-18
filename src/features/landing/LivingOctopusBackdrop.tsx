import React, { useEffect, useRef, useState } from 'react'

/**
 * Living octopus watermark behind the landing hero.
 *
 * One crisp silhouette of the owner's geometric octopus master
 * (public/brand/loose-ends-geometric-octopus-transparent.png), never redrawn:
 *   - body      subtle 1.0 -> 1.018 breathing, soft 28% base opacity
 *   - specular  diagonal brushed-copper light sweep masked to the silhouette
 *   - pulse     rotating burnt-orange conic gradient clipped by the silhouette
 *   - surge     850ms burnt-orange energy surge fired by the hero's Approve
 *   - cursor    radial sheen that follows --hero-x/--hero-y on fine pointers
 *
 * Transform/opacity only; collapses to a static watermark under
 * prefers-reduced-motion (including the surge).
 */
const OCTOPUS_MARK = '/brand/loose-ends-geometric-octopus-transparent.png'

export function LivingOctopusBackdrop({
  surgeSignal = 0,
}: {
  surgeSignal?: number
}): React.ReactElement {
  const [surging, setSurging] = useState(false)
  const timerRef = useRef<number | null>(null)
  const lastSignalRef = useRef(surgeSignal)

  useEffect(() => {
    if (surgeSignal === lastSignalRef.current) return undefined
    lastSignalRef.current = surgeSignal

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || typeof window.requestAnimationFrame !== 'function') return undefined

    setSurging(false)
    const raf = window.requestAnimationFrame(() => setSurging(true))
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setSurging(false), 850)
    return () => window.cancelAnimationFrame(raf)
  }, [surgeSignal])

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  return (
    <div aria-hidden="true" className={`living-octopus ${surging ? 'living-octopus--surge' : ''}`}>
      <div className="living-octopus__stage">
        <img
          src={OCTOPUS_MARK}
          alt=""
          className="living-octopus__body"
          decoding="async"
          draggable={false}
        />
        <span className="living-octopus__specular" />
        <span className="living-octopus__pulse" />
        <span className="living-octopus__surge" />
      </div>
      <span className="living-octopus__cursor" />
    </div>
  )
}
