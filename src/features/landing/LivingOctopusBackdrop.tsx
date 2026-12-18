import React from 'react'

/**
 * Living octopus watermark behind the landing hero.
 *
 * The owner's geometric octopus master (public/brand/loose-ends-geometric-
 * octopus-transparent.png) is never redrawn or distorted: it is layered as-is.
 *   - stage    fills the hero behind both columns, centered just below the header
 *   - body     slow breathing scale/float on the mantle, warm orange edge glow
 *   - echoes   two staggered, offset copies that sway out of phase, which reads
 *              as fluid tentacle undulation at the silhouette
 *   - pulse    a rotating burnt-orange conic gradient clipped by the octopus
 *              silhouette (mask), so energy sweeps visibly down the tentacles
 *   - cursor   the same clip lit by a radial gradient that follows --hero-x/y
 *
 * Transform/opacity only, pointer-events-none, and a static watermark under
 * prefers-reduced-motion.
 */
const OCTOPUS_MARK = '/brand/loose-ends-geometric-octopus-transparent.png'

export function LivingOctopusBackdrop(): React.ReactElement {
  return (
    <div aria-hidden="true" className="living-octopus">
      <div className="living-octopus__stage">
        <img
          src={OCTOPUS_MARK}
          alt=""
          className="living-octopus__body"
          decoding="async"
          draggable={false}
        />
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
      </div>
      <span className="living-octopus__cursor" />
    </div>
  )
}
