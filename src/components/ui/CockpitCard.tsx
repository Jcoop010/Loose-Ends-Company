import React from 'react'

export interface CockpitCardProps {
  children: React.ReactNode
  /** Extra classes for the card element (padding, layout). */
  className?: string
  /** Classes for the z-10 content wrapper. */
  contentClassName?: string
  /** Renders role="region" + aria-label when set. */
  label?: string
  /** Layers rendered under the content wrapper (edge accents, halos). */
  decorations?: React.ReactNode
  /** 'active' keeps the burnt-orange rim; 'quiet' uses an obsidian glass hairline. */
  emphasis?: 'active' | 'quiet'
}

/**
 * Workspace cockpit card: frosted navy glass with a burnt-orange rim, woven
 * filament etching in the corners, and a pointer-tracked specular sheen.
 *
 * `--mx` / `--my` are written straight to the element (no re-render) and only
 * for fine pointers; touch and reduced-motion users get the static treatment.
 */
export function CockpitCard({
  children,
  className = '',
  contentClassName = '',
  label,
  decorations,
  emphasis = 'active',
}: CockpitCardProps): React.ReactElement {
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'mouse') return
    const node = event.currentTarget
    const rect = node.getBoundingClientRect()
    node.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    node.style.setProperty('--my', `${event.clientY - rect.top}px`)
  }

  return (
    <div
      role={label ? 'region' : undefined}
      aria-label={label}
      onPointerMove={handlePointerMove}
      className={`os-cockpit-card ${
        emphasis === 'quiet' ? 'os-cockpit-card--quiet' : ''
      } ${className}`}
    >
      <CardFilaments />
      {decorations}
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  )
}

/**
 * Ultra-fine burnt-orange filament arcs woven through the card glass.
 * Purely decorative: pointer-events-none, low opacity, never behind numbers.
 */
export function CardFilaments(): React.ReactElement {
  return (
    <span className="os-cockpit-etch" aria-hidden="true">
      <svg
        className="absolute right-0 top-0 h-24 w-40"
        viewBox="0 0 160 96"
        fill="none"
        preserveAspectRatio="none"
      >
        <path d="M160 6C120 14 112 34 138 44C156 51 158 64 146 74" stroke="#F97316" strokeWidth="0.6" />
        <path
          d="M160 18C128 26 122 40 142 49C158 57 158 70 150 80"
          stroke="#F97316"
          strokeWidth="0.45"
          opacity="0.8"
        />
        <path d="M160 32C136 38 132 48 148 56" stroke="#FFB089" strokeWidth="0.4" opacity="0.7" />
      </svg>
      <svg
        className="absolute bottom-0 left-0 h-20 w-36"
        viewBox="0 0 144 80"
        fill="none"
        preserveAspectRatio="none"
      >
        <path d="M0 74C32 68 40 50 16 40C0 33 -2 20 10 10" stroke="#F97316" strokeWidth="0.6" />
        <path
          d="M0 62C26 56 32 44 14 35C2 29 2 16 8 6"
          stroke="#F97316"
          strokeWidth="0.45"
          opacity="0.8"
        />
        <path d="M0 52C18 46 22 38 10 30" stroke="#FFB089" strokeWidth="0.4" opacity="0.6" />
      </svg>
    </span>
  )
}
