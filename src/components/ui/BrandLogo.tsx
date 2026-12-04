import React from 'react'

/**
 * Official Loose Ends octopus logo.
 *
 * The artwork is the owner's traced vector master. It is never redrawn, recolored,
 * stretched, or cropped. Files in /public/brand keep the supplied canvas:
 *   loose-ends-octopus-lockup*       octopus with the LOOSE ENDS wordmark below (square)
 *   loose-ends-octopus-horizontal*    mark on the left, wordmark on the right (3:1)
 *   loose-ends-octopus-mark*          octopus only (square; the animal itself is ~1.25:1)
 *   *-transparent.svg                 white wordmark and white highlights, no plate
 *   *-on-white.svg                    navy wordmark and peach highlights, white plate
 *
 * Surfaces:
 *   'dark'   navy or other dark ground: transparent artwork (white ink).
 *   'light'  white or light ground: the on-white master.
 *   'orange' brand-orange bars: the dark artwork sits on a navy chip so the
 *            orange octopus stays legible. The chip is #101B2D, the navy the
 *            eye cutouts were drawn against.
 */
export type BrandLogoVariant = 'full' | 'mark' | 'lockup' | 'auto' | 'light' | 'dark'
export type BrandLogoSurface = 'dark' | 'light' | 'orange'

export interface BrandLogoProps {
  /**
   * 'full'   stacked lockup (octopus over the wordmark). Sign-in and hero.
   * 'mark'   octopus only. Small spots and a collapsed rail.
   * 'lockup' horizontal lockup. Slim headers and bars.
   * 'auto' | 'light' | 'dark' are legacy aliases (horizontal / stacked / stacked).
   */
  variant?: BrandLogoVariant
  /** Surface the logo sits on. Defaults to 'dark'. */
  surface?: BrandLogoSurface
  /** Legacy: theme="dark" is a dark surface, theme="light" a light one. Overridden by `surface`. */
  theme?: 'light' | 'dark'
  /** Height of the artwork file in pixels. Width follows that file's native aspect. */
  height?: number
  /** Accessible label */
  label?: string
  className?: string
}

type ArtworkKind = 'full' | 'mark' | 'horizontal'

/** Native file aspect (width / height). The canvases include the master's padding. */
export const BRAND_LOGO_ASPECTS: Record<ArtworkKind, number> = {
  full: 2048 / 2048,
  mark: 2048 / 2048,
  horizontal: 3600 / 1200,
}

/** Square mark/lockup file ratio. Horizontal bars use BRAND_LOGO_ASPECTS.horizontal. */
export const BRAND_LOGO_ASPECT = BRAND_LOGO_ASPECTS.mark

const BRAND_NAVY = '#101B2D'

const FILES: Record<ArtworkKind, string> = {
  full: 'loose-ends-octopus-lockup',
  mark: 'loose-ends-octopus-mark',
  horizontal: 'loose-ends-octopus-horizontal',
}

function kindFor(variant: BrandLogoVariant): ArtworkKind {
  if (variant === 'mark') return 'mark'
  if (variant === 'lockup' || variant === 'auto') return 'horizontal'
  return 'full'
}

function assetFor(kind: ArtworkKind, surface: 'dark' | 'light'): string {
  const suffix = surface === 'light' ? '-on-white' : '-transparent'
  return `/brand/${FILES[kind]}${suffix}.svg`
}

function Art({
  kind,
  surface,
  height,
}: {
  kind: ArtworkKind
  surface: 'dark' | 'light'
  height: number
}): React.ReactElement {
  const width = Math.round(height * BRAND_LOGO_ASPECTS[kind])
  return (
    <img
      src={assetFor(kind, surface)}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className="block shrink-0 select-none"
      style={{ width, height, maxWidth: 'none', objectFit: 'contain' }}
    />
  )
}

/** Reusable Loose Ends brand logo. The artwork is never outlined or shadowed. */
export function BrandLogo({
  variant = 'lockup',
  surface,
  theme,
  height = 36,
  label = 'Loose Ends',
  className = '',
}: BrandLogoProps): React.ReactElement {
  const resolvedSurface: BrandLogoSurface = surface ?? (theme === 'light' ? 'light' : 'dark')
  const kind = kindFor(variant)
  const onChip = resolvedSurface === 'orange'
  const artSurface: 'dark' | 'light' = onChip || resolvedSurface === 'dark' ? 'dark' : 'light'
  const chipPadY = Math.max(6, Math.round(height * 0.16))
  const chipPadX = Math.max(8, Math.round(height * (kind === 'horizontal' ? 0.22 : 0.16)))

  // Keep main's octopus mark; render "Loose Ends" wordmark next to it in burnt orange on dark surfaces.
  const showWordmark = kind !== 'mark'
  const markHeight = showWordmark ? height : height
  const art = <Art kind="mark" surface={artSurface} height={markHeight} />
  const framed = onChip ? (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{
        backgroundColor: BRAND_NAVY,
        padding: `${chipPadY}px ${chipPadX}px`,
        borderRadius: Math.max(10, Math.round(height * 0.28)),
      }}
    >
      {art}
    </span>
  ) : (
    art
  )

  if (!showWordmark) {
    return (
      <span
        className={`inline-flex shrink-0 select-none items-center ${className}`}
        role="img"
        aria-label={label}
      >
        {framed}
      </span>
    )
  }

  const wordSize = Math.max(15, Math.round(height * 0.62))
  const wordColor = resolvedSurface === 'light' ? '#0D1B2A' : '#EA580C'

  return (
    <span
      className={`inline-flex shrink-0 select-none items-center gap-2.5 ${className}`}
      role="img"
      aria-label={label}
    >
      {framed}
      <span
        style={{
          color: wordColor,
          fontSize: `${wordSize}px`,
          lineHeight: 1,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
        }}
      >
        Loose Ends
      </span>
    </span>
  )
}
