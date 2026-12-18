import React from 'react'

/**
 * Living octopus watermark behind the landing hero.
 *
 * The owner's traced octopus master (public/brand/loose-ends-octopus-mark-
 * transparent.svg) is never redrawn or distorted: it is layered as-is.
 *   - body     slow 7s breathing scale/float on the mantle
 *   - echoes   two staggered, slightly offset copies that drift out of phase,
 *              which reads as gentle tentacle undulation at the silhouette
 *   - pulse    a rotating burnt-orange conic gradient clipped by the octopus
 *              silhouette (mask), so energy glides along the tentacle contours
 *   - cursor   the same clip lit by a radial gradient that follows --hero-x/y
 *
 * Everything is transform/opacity only, pointer-events-none, and collapses to
 * a static watermark under prefers-reduced-motion.
 */
const OCTOPUS_MARK = '/brand/loose-ends-octopus-mark-transparent.svg'

export function LivingOctopusBackdrop(): React.ReactElement {
  return (
    <div aria-hidden="true" className="living-octopus">
      <img src={OCTOPUS_MARK} alt="" className="living-octopus__body" decoding="async" draggable={false} />
      <img
        src={OCTOPUS_MARK}
        alt=""
        className="living-octopus__echo living-octopus__echo--a"
        decoding="async"
        draggable={false}
      />
      <img
        src={OCTOPUS_MARK}
        alt=""
        className="living-octopus__echo living-octopus__echo--b"
        decoding="async"
        draggable={false}
      />
      <span className="living-octopus__pulse" />
      <span className="living-octopus__cursor" />
    </div>
  )
}
