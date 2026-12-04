import React from 'react'

/**
 * Official Loose Ends logo.
 *
 * The artwork is the striped, interlocking "LE" logotype supplied by the brand owner,
 * vectorised from the master file with no redraw, so the stripe rhythm, proportions and
 * colours are exactly as designed (white "oose", orange "nds", navy ground).
 *
 * Files live in /public/brand:
 *   logo-full*.svg  complete logotype (with the "oose" / "nds" lettering)
 *   logo-mark*.svg  the same stripes without lettering, for slim bars and icons
 *   *-light.svg     white ink recoloured to app navy, for light surfaces
 *   *-navy.svg      pre-composited on the brand navy ground
 *
 * Surfaces:
 *   'dark'   (default) navy or other dark ground: official white + orange artwork, transparent.
 *   'light'  white or light ground: white ink swapped for navy so it never disappears.
 *   'orange' the #F2541B brand bars: artwork sits on the navy brand chip so the orange stripes
 *            and white ink keep their exact colours and full contrast.
 *
 * Legibility rule: the lettering inside the full logotype is about 10% of its height, so it
 * is only used from ~64px tall upward. Below that use `mark` or `lockup`.
 */
export type BrandLogoVariant = 'full' | 'mark' | 'lockup' | 'auto' | 'light' | 'dark'
export type BrandLogoSurface = 'dark' | 'light' | 'orange'

export interface BrandLogoProps {
  /**
   * 'full'   complete logotype with lettering (use at 64px tall or more).
   * 'mark'   striped LE mark, no lettering (slim bars, icons).
   * 'lockup' mark plus a "Loose Ends" wordmark, for slim bars that need the name.
   * 'auto' | 'light' | 'dark' are legacy aliases kept for older call sites (lockup / full / full).
   */
  variant?: BrandLogoVariant
  /** Surface the logo sits on. Defaults to 'dark'. */
  surface?: BrandLogoSurface
  /** Legacy: theme="dark" means a dark surface, theme="light" a light surface. Overridden by `surface`. */
  theme?: 'light' | 'dark'
  /** Height of the artwork in pixels; width follows the logo's native aspect ratio. */
  height?: number
  /** Accessible label */
  label?: string
  className?: string
}

/** Native aspect ratio (width / height) of the official artwork, tight crop. */
export const BRAND_LOGO_ASPECT = 416 / 340
const BRAND_NAVY = '#101B2D'
const WORDMARK_FONT =
  "'Inter Variable', Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

function assetFor(kind: 'full' | 'mark', surface: BrandLogoSurface): string {
  const suffix = surface === 'light' ? '-light' : ''
  return `/brand/logo-${kind}${suffix}.svg`
}

function Art({
  kind,
  surface,
  height,
}: {
  kind: 'full' | 'mark'
  surface: BrandLogoSurface
  height: number
}): React.ReactElement {
  return (
    <img
      src={assetFor(kind, surface)}
      width={Math.round(height * BRAND_LOGO_ASPECT)}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      className="block shrink-0 select-none"
      style={{ width: Math.round(height * BRAND_LOGO_ASPECT), height }}
    />
  )
}

/** Reusable Loose Ends brand logo. No borders, outlines or shadows are ever drawn around the art. */
export function BrandLogo({
  variant = 'lockup',
  surface,
  theme,
  height = 36,
  label = 'Loose Ends',
  className = '',
}: BrandLogoProps): React.ReactElement {
  const resolvedSurface: BrandLogoSurface = surface ?? (theme === 'light' ? 'light' : 'dark')
  const kind: 'full' | 'mark' =
    variant === 'full' || variant === 'light' || variant === 'dark' ? 'full' : 'mark'
  const withWordmark = variant === 'lockup' || variant === 'auto'

  // Orange bars: the art always sits on the navy brand chip.
  const onChip = resolvedSurface === 'orange'
  const artSurface: BrandLogoSurface = onChip ? 'dark' : resolvedSurface
  const chipPad = Math.max(4, Math.round(height * 0.16))

  const art = <Art kind={kind} surface={artSurface} height={height} />
  const framed = onChip ? (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{
        backgroundColor: BRAND_NAVY,
        padding: `${chipPad}px ${Math.round(chipPad * 1.15)}px`,
        borderRadius: Math.max(8, Math.round(height * 0.34)),
      }}
    >
      {art}
    </span>
  ) : (
    art
  )

  if (!withWordmark) {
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
  const wordColor =
    resolvedSurface === 'light' ? '#0D1B2A' : '#EA580C'
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center ${className}`}
      style={{ gap: Math.max(8, Math.round(height * 0.34)) }}
      role="img"
      aria-label={label}
    >
      {framed}
      <span
        className="whitespace-nowrap"
        style={{
          color: wordColor,
          fontFamily: WORDMARK_FONT,
          fontSize: `${wordSize}px`,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          lineHeight: 1,
        }}
      >
        Loose Ends
      </span>
    </span>
  )
}
