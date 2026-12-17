import React, { useCallback } from 'react'

/**
 * Fixed fractal-noise film over the whole page. Purely decorative: it never
 * receives pointer events and is hidden from assistive technology.
 */
export function GrainOverlay(): React.ReactElement {
  return <div aria-hidden="true" className="tac-grain pointer-events-none fixed inset-0 z-0" />
}

/**
 * Layered studio glow behind a hero: warm signal orange up top, cold navy
 * pooling below. Absolute, clipped by the nearest relative parent.
 */
export function StudioGlow({
  className = '',
}: {
  className?: string
}): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] max-w-[140vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(249,115,22,0.16),transparent)]" />
      <div className="absolute -bottom-48 right-[-10%] h-[460px] w-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(30,58,95,0.5),transparent)]" />
      <div className="absolute -left-32 top-24 h-[320px] w-[320px] rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.07),transparent)]" />
    </div>
  )
}

interface TacticalPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  spotlight?: boolean
  flat?: boolean
}

/**
 * Machined slate surface with a 1px specular top edge and an optional
 * cursor-tracking spotlight border.
 */
export function TacticalPanel({
  spotlight = true,
  flat = false,
  className = '',
  children,
  onMouseMove,
  ...rest
}: TacticalPanelProps): React.ReactElement {
  const handleMouseMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--tac-x', `${event.clientX - rect.left}px`)
      event.currentTarget.style.setProperty('--tac-y', `${event.clientY - rect.top}px`)
      onMouseMove?.(event)
    },
    [onMouseMove],
  )

  return (
    <div
      {...rest}
      onMouseMove={handleMouseMove}
      className={`${flat ? 'tac-panel-flat' : 'tac-panel'} ${spotlight ? 'tac-spotlight' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

/** Uppercase monospace label used above sections and inside panels. */
export function Eyebrow({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}): React.ReactElement {
  return <p className={`tac-eyebrow ${className}`}>{children}</p>
}

/** A hairline meter: short segmented bar used as a visual signature. */
export function SignalMeter({
  bars = 12,
  active = 7,
  className = '',
}: {
  bars?: number
  active?: number
  className?: string
}): React.ReactElement {
  return (
    <span aria-hidden="true" className={`inline-flex items-end gap-[3px] ${className}`}>
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          className={`w-[3px] rounded-sm ${
            index < active ? 'bg-[#F97316]' : 'bg-slate-600/50'
          }`}
          style={{ height: `${5 + ((index * 5) % 13)}px` }}
        />
      ))}
    </span>
  )
}
