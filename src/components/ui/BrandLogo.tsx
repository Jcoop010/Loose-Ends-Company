import React from 'react'

/**
 * Loose Ends brand artwork.
 *
 * The owner supplies the transparent PNG masters; they are never redrawn,
 * recolored, stretched, or cropped. Files live in /public/brand:
 *   loose-ends-os-logo.png        full "Loose Ends OS" lockup (with OS badge)
 *   loose-ends-co-logo.png        "Loose Ends" lockup without the OS badge
 *   loose-ends-geometric-octopus-transparent.png   standalone octopus mark
 *
 * The lockup renders at `h-8 sm:h-9` on one line so sticky headers never clip.
 * The mark keeps the caller's pixel height for compact mobile / sidebar slots.
 */
export type BrandLogoVariant = 'full' | 'mark' | 'lockup' | 'auto' | 'light' | 'dark'
export type BrandLogoSurface = 'dark' | 'light' | 'orange'

export interface BrandLogoProps {
  /**
   * 'full'   full OS lockup. Sign-in and hero.
   * 'lockup' horizontal OS lockup. Headers and bars.
   * 'mark'   octopus only. Small spots and a collapsed rail.
   * 'auto' | 'light' | 'dark' are legacy aliases for the lockup.
   */
  variant?: BrandLogoVariant
  /** Accepted for compatibility; the supplied PNGs carry their own colors. */
  surface?: BrandLogoSurface
  /** Legacy alias for surface. */
  theme?: 'light' | 'dark'
  /** Height of the mark in pixels (lockups always render h-8 / sm:h-9). */
  height?: number
  /** Accessible label. */
  label?: string
  className?: string
}

export const BRAND_ASSETS = {
  osLockup: '/brand/loose-ends-os-logo.png',
  coLockup: '/brand/loose-ends-co-logo.png',
  mark: '/brand/loose-ends-geometric-octopus-transparent.png',
} as const

/** Square ratio of the standalone octopus mark. */
export const BRAND_LOGO_ASPECT = 1

/** Reusable Loose Ends brand logo. */
export function BrandLogo({
  variant = 'lockup',
  height = 36,
  label = 'Loose Ends OS',
  className = '',
}: BrandLogoProps): React.ReactElement {
  if (variant === 'mark') {
    return (
      <img
        src={BRAND_ASSETS.mark}
        alt={label}
        width={height}
        height={height}
        draggable={false}
        loading="eager"
        decoding="sync"
        className={`shrink-0 select-none opacity-100 ${className}`}
        style={{ height, width: height, objectFit: 'contain', opacity: 1 }}
      />
    )
  }

  return (
    <img
      src={BRAND_ASSETS.osLockup}
      alt={label}
      draggable={false}
      loading="eager"
      decoding="sync"
      className={`h-8 w-auto shrink-0 select-none opacity-100 sm:h-9 ${className}`}
      style={{ opacity: 1 }}
    />
  )
}
