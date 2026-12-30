import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CardFilaments } from './CockpitCard'

export type BadgeTone =
  | 'neutral'
  | 'brand'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'obsidian'

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#191C22] text-[#D4D4D8] border border-white/[0.11]',
  brand: 'pill-brand',
  emerald: 'pill-emerald',
  amber: 'pill-amber',
  rose: 'pill-rose',
  sky: 'pill-brand',
  obsidian: 'bg-[#0D0F13] text-[#F8FAFC] border border-white/[0.08]',
}

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: BadgeTone
  children: React.ReactNode
  className?: string
}): React.ReactElement {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export interface MetricCardProps {
  label: string
  value: string | number
  subtitle?: React.ReactNode
  badge?: { text: string; tone?: BadgeTone }
  icon?: React.ReactNode
  accent?: 'slate' | 'brand' | 'emerald' | 'amber' | 'rose' | 'sky'
  onClick?: () => void
  /** One-accent discipline: false renders quiet obsidian glass with no orange stripe. */
  active?: boolean
}

// Flagship language: every KPI tile carries the crisp burnt-orange top stripe.
const ACCENT_TOP_BAR: Record<NonNullable<MetricCardProps['accent']>, string> = {
  slate: 'bg-[#F97316]/70',
  brand: 'bg-[#F97316]',
  emerald: 'bg-[#F97316]',
  amber: 'bg-[#F97316]',
  rose: 'bg-[#F97316]',
  sky: 'bg-[#F97316]',
}

export function MetricCard({
  label,
  value,
  subtitle,
  badge,
  icon,
  accent = 'slate',
  onClick,
  active = true,
}: MetricCardProps): React.ReactElement {
  const surface = active
    ? 'os-cockpit-card'
    : 'os-cockpit-card os-cockpit-card--quiet'
  const topBar = active ? ACCENT_TOP_BAR[accent] : 'bg-white/10'
  const handlePointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'mouse') return
    const node = event.currentTarget
    const rect = node.getBoundingClientRect()
    node.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    node.style.setProperty('--my', `${event.clientY - rect.top}px`)
  }

  const content = (
    <>
      <div className={`relative z-10 h-1 w-full ${topBar}`} aria-hidden="true" />
      <CardFilaments />
      <div className="relative z-10 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-xs font-semibold uppercase tracking-wider leading-snug text-[#A1A1AA]">
            {label}
          </span>
          {icon ? (
            <span className="shrink-0 ml-1 text-[#A1A1AA]" aria-hidden="true">
              {icon}
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-black tracking-tight text-[#F8FAFC] tabular-nums">
            {value}
          </span>
          {badge ? <Badge tone={badge.tone}>{badge.text}</Badge> : null}
        </div>
        {subtitle ? (
          <div className="mt-1.5 text-xs leading-snug text-[#D4D4D8]">{subtitle}</div>
        ) : null}
      </div>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        onPointerMove={handlePointerMove}
        className={`${surface} group relative w-full overflow-hidden text-left`}
      >
        {content}
      </button>
    )
  }

  return (
    <div onPointerMove={handlePointerMove} className={`${surface} relative overflow-hidden`}>
      {content}
    </div>
  )
}

export function PaginationBar({
  page,
  pageSize,
  currentCount,
  hasMore,
  onPageChange,
  label = 'Records',
  loading = false,
}: {
  page: number
  pageSize: number
  currentCount: number
  hasMore: boolean
  onPageChange: (nextPage: number) => void
  label?: string
  loading?: boolean
}): React.ReactElement {
  const start = currentCount === 0 ? 0 : page * pageSize + 1
  const end = page * pageSize + currentCount

  return (
    <nav
      aria-label={`${label} pagination`}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600"
    >
      <span className="tabular-nums">
        {loading
          ? `Loading ${label.toLowerCase()}…`
          : currentCount === 0
            ? `No ${label.toLowerCase()} on this page`
            : `Showing ${start}–${end}`}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPageChange(Math.max(0, page - 1))}
          className="exec-btn-secondary !min-h-[38px] !px-3 !py-1.5 !text-xs"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Previous
        </button>
        <span className="px-1.5 font-semibold text-slate-800 tabular-nums">Page {page + 1}</span>
        <button
          type="button"
          disabled={!hasMore}
          onClick={() => onPageChange(page + 1)}
          className="exec-btn-secondary !min-h-[38px] !px-3 !py-1.5 !text-xs"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}): React.ReactElement {
  return (
    <div className="os-recessed-panel flex flex-col items-center justify-center border-dashed px-6 py-10 text-center">
      {icon ? (
        <div
          className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.11] bg-[#14161B] text-[#FDBA74]"
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs sm:text-sm text-slate-600 leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-slate-200/80 ${className}`}
    />
  )
}

export function MetricCardSkeleton(): React.ReactElement {
  return (
    <div className="exec-surface p-5" aria-hidden="true">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-7 w-28" />
      <Skeleton className="mt-2.5 h-3 w-36" />
    </div>
  )
}
