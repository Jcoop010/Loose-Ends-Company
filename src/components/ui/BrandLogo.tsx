import React from 'react'

export type BrandLogoVariant = 'auto' | 'light' | 'dark' | 'mark' | 'lockup'

export interface BrandLogoProps {
  /**
   * 'lockup' (and 'auto') render the LE mark plus a readable "Loose Ends" wordmark.
   * 'mark' is the monogram only, for favicons and other tiny slots.
   * 'light' / 'dark' render the interlocking full logotype for large brand surfaces.
   */
  variant?: BrandLogoVariant
  /** Background surface context: 'light' uses #0D1B2A navy ink, 'dark' uses #FFFFFF white ink */
  theme?: 'light' | 'dark'
  /** Height of the mark / logotype in pixels (width scales proportionally) */
  height?: number
  /** Accessible label */
  label?: string
  className?: string
}

const ORANGE = '#F2541B'
const NAVY = '#0D1B2A'
const WHITE = '#FFFFFF'

function MarkSvg({
  height,
  primaryInk,
}: {
  height: number
  primaryInk: string
}): React.ReactElement {
  const markWidth = Math.round((height * 140) / 120)
  return (
    <svg
      width={markWidth}
      height={height}
      viewBox="0 0 140 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block object-contain"
      aria-hidden="true"
    >
      <path
        d="M14 14 H30 V80 L76 69 C75 76 70 81 62 83 L14 94 V14 Z"
        fill={primaryInk}
      />
      <path
        d="M66 35 L126 22 L121 38 L82 46 V57 L118 49 L114 65 L82 72 V89 H124 L120 104 H66 V35 Z"
        fill={ORANGE}
      />
    </svg>
  )
}

/**
 * Reusable Loose Ends brand logo.
 * Never adds borders, outline boxes, or drop shadows. Clear space is applied as padding.
 */
export function BrandLogo({
  variant = 'lockup',
  theme = 'light',
  height = 36,
  label = 'Loose Ends',
  className = '',
}: BrandLogoProps): React.ReactElement {
  const primaryInk = theme === 'dark' ? WHITE : NAVY
  const padPx = Math.max(4, Math.round(height * 0.14))

  if (variant === 'mark') {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{ padding: `${padPx}px` }}
        role="img"
        aria-label={label}
      >
        <MarkSvg height={height} primaryInk={primaryInk} />
      </span>
    )
  }

  if (variant === 'lockup' || variant === 'auto') {
    const wordSize = Math.max(15, Math.round(height * 0.44))
    return (
      <span
        className={`inline-flex items-center shrink-0 select-none ${className}`}
        style={{ padding: `${padPx}px`, gap: Math.max(8, Math.round(height * 0.28)) }}
        role="img"
        aria-label={label}
      >
        <MarkSvg height={height} primaryInk={primaryInk} />
        <span
          className="whitespace-nowrap"
          style={{
            color: primaryInk,
            fontFamily:
              "'Inter Variable', Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            fontSize: `${wordSize}px`,
            fontWeight: 600,
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          Loose Ends
        </span>
      </span>
    )
  }

  const fullWidth = Math.round((height * 180) / 120)
  return (
    <span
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
        <path
          d="M14 14 H30 V80 L88 67 C87 74 82 79 73 81 L14 95 V14 Z"
          fill={primaryInk}
        />
        <text
          x="33"
          y="69"
          fill={ORANGE}
          fontFamily="Inter Variable, Inter, system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="21"
          letterSpacing="-0.5"
          transform="rotate(-11 33 69)"
        >
          oose
        </text>
        <path
          d="M84 32 L152 17 L147 34 L102 44 V55 L143 46 L138 62 L102 70 V90 H150 L146 106 H84 V32 Z"
          fill={ORANGE}
        />
        <text
          x="105"
          y="85"
          fill={primaryInk}
          fontFamily="Inter Variable, Inter, system-ui, -apple-system, sans-serif"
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
