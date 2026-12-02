import React, { useEffect, useRef, useState } from 'react'

export type BrandLogoVariant = 'auto' | 'light' | 'dark' | 'mark'

export interface BrandLogoProps {
  /**
 * Reusable Loose Ends brand logo.
 * Finalized interlocking wordmark (L + oose / E + nds), matching public/brand/logo-dark.jpg:
 * - Dark surfaces (theme="dark"): #FFFFFF "L" + "nds", #F2541B "oose" + "E" on navy.
 * - Light surfaces (theme="light"): #0D1B2A "L" + "nds", #F2541B "oose" + "E" on white.
 * - Compact mark (<120px or variant="mark"): interlocking L + E monogram, same inks, no plate.
 *
 * Never wrap any variant in a border, outline box, or drop shadow.
 * Padding on all sides is at least the E crossbar height (generous negative space).
 * Full wordmark for headers, hero, splash/end cards, social, and large tiles.
 * LE mark for favicons, tiny badges, and collapsed sidebars.
 */
  variant?: BrandLogoVariant
  /** Background surface context: 'light' uses #0D1B2A navy ink, 'dark' uses #FFFFFF white ink */
  theme?: 'light' | 'dark'
  /** Height of the logo in pixels (width scales proportionally) */
  height?: number
  /** Accessible label */
  label?: string
  className?: string
}

const ORANGE = '#F2541B'
const NAVY = '#0D1B2A'
const WHITE = '#FFFFFF'

/**
 * Reusable Loose Ends brand logo.
 * Finalized interlocking wordmark (L + oose / E + nds), matching public/brand/logo-dark.jpg:
 * - Dark surfaces (theme="dark"): #FFFFFF "L" + "nds", #F2541B "oose" + "E" on navy.
 * - Light surfaces (theme="light"): #0D1B2A "L" + "nds", #F2541B "oose" + "E" on white.
 * - Compact mark (<120px or variant="mark"): interlocking L + E monogram, same inks, no plate.
 *
 * Never wrap any variant in a border, outline box, or drop shadow.
 * Padding on all sides is at least the E crossbar height (generous negative space).
 * Full wordmark for headers, hero, splash/end cards, social, and large tiles.
 * LE mark for favicons, tiny badges, and collapsed sidebars.
 */
export function BrandLogo({
  variant = 'auto',
  theme = 'light',
  height = 36,
  label = 'Loose Ends OS',
  className = '',
}: BrandLogoProps): React.ReactElement {
  const containerRef = useRef<HTMLSpanElement | null>(null)
  const [isNarrow, setIsNarrow] = useState(false)

  useEffect(() => {
    if (variant !== 'auto') return
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const checkWidth = (width: number) => {
      if (width > 0) {
        setIsNarrow(width < 120)
      }
    }

    checkWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        checkWidth(entry.contentRect.width)
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [variant])

  const showMarkOnly = variant === 'mark' || (variant === 'auto' && isNarrow)
  const primaryInk = theme === 'dark' ? WHITE : NAVY

  // Clear padding around the SVG >= height of the E crossbar (~12% of logo height)
  const padPx = Math.max(4, Math.round(height * 0.14))

  if (showMarkOnly) {
    // Interlocking LE monogram (ViewBox 140x120 with built-in safe margin)
    const markWidth = Math.round((height * 140) / 120)
    return (
      <span
        ref={containerRef}
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{ padding: `${padPx}px` }}
        role="img"
        aria-label={label}
      >
        <svg
          width={markWidth}
          height={height}
          viewBox="0 0 140 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="block object-contain"
          aria-hidden="true"
        >
          {/* Interlocking L: vertical stem + upward-angled base bridging toward E middle bar */}
          <path
            d="M14 14 H30 V80 L76 69 C75 76 70 81 62 83 L14 94 V14 Z"
            fill={primaryInk}
          />
          {/* Interlocking E: top angled bar, middle bar, bottom bar */}
          <path
            d="M66 35 L126 22 L121 38 L82 46 V57 L118 49 L114 65 L82 72 V89 H124 L120 104 H66 V35 Z"
            fill={ORANGE}
          />
        </svg>
      </span>
    )
  }

  // Full wordmark with interlocking L + "oose" + E + "nds" (ViewBox 180x120)
  const fullWidth = Math.round((height * 180) / 120)
  return (
    <span
      ref={containerRef}
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ padding: `${padPx}px` }}
      role="img"
      aria-label={label}
    >
      <svg
        width={fullWidth}
        height={height}
        viewBox="0 0 180 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block object-contain"
        aria-hidden="true"
      >
        {/* L with upward-angled bridge */}
        <path
          d="M14 14 H30 V80 L88 67 C87 74 82 79 73 81 L14 95 V14 Z"
          fill={primaryInk}
        />
        {/* "oose" nestled above L's angled base */}
        <text
          x="33"
          y="69"
          fill={ORANGE}
          fontFamily="Inter, system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="21"
          letterSpacing="-0.5"
          transform="rotate(-11 33 69)"
        >
          oose
        </text>
        {/* Interlocking E */}
        <path
          d="M84 32 L152 17 L147 34 L102 44 V55 L143 46 L138 62 L102 70 V90 H150 L146 106 H84 V32 Z"
          fill={ORANGE}
        />
        {/* "nds" nestled above E's bottom bar */}
        <text
          x="105"
          y="85"
          fill={primaryInk}
          fontFamily="Inter, system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="21"
          letterSpacing="-0.4"
        >
          nds
        </text>
      </svg>
    </span>
  )
}
