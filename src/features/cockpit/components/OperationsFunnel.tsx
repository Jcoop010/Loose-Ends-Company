import React from 'react'
import { formatCurrency } from '../../../lib/format'
import type { CockpitFunnel } from '../adapters'

interface OperationsFunnelProps {
  funnel: CockpitFunnel
  approvedCount: number
  approvedDeltaUsd: number
}

const TONE_FILLS: Record<'cyan' | 'orange' | 'emerald', { start: string; end: string; badge: string }> = {
  cyan: {
    start: '#0284C7',
    end: '#38BDF8',
    badge: 'border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#7DD3FC]',
  },
  orange: {
    start: '#EA580C',
    end: '#F97316',
    badge: 'border-[#F97316]/40 bg-[#EA580C]/15 text-[#FDBA74]',
  },
  emerald: {
    start: '#059669',
    end: '#34D399',
    badge: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
  },
}

export function OperationsFunnel({
  funnel,
  approvedCount,
  approvedDeltaUsd,
}: OperationsFunnelProps): React.ReactElement {
  const firstStageValue = Math.max(1, funnel.stages[0]?.valueUsd ?? 1)
  const lastIndex = funnel.stages.length - 1

  return (
    <section
      aria-label={funnel.title}
      className="rounded-2xl border border-slate-400/20 bg-[#0F1A2E]/90 p-5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDBA74]">
            Live Pipeline Flow
          </p>
          <h2 className="mt-1 text-[18px] font-bold tracking-tight text-white">
            {funnel.title}
          </h2>
          <p className="mt-1 text-[13px] text-slate-400">{funnel.subtitle}</p>
        </div>
        <span className="rounded-full border border-slate-400/25 bg-[#08101E] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-300">
          Inline SVG
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {funnel.stages.map((stage, idx) => {
          const isCollected = idx === lastIndex
          const liveValue = isCollected ? stage.valueUsd + approvedDeltaUsd : stage.valueUsd
          const liveCount = isCollected ? stage.count + approvedCount : stage.count
          const widthRatio = Math.max(0.24, Math.min(1, liveValue / firstStageValue))
          const barEnd = Math.round(widthRatio * 300)
          const taper = Math.max(18, barEnd - (idx === lastIndex ? 6 : 16))
          const tone = TONE_FILLS[stage.tone]
          const gradId = `funnel-grad-${stage.id}-${idx}`

          const livePctLabel = isCollected
            ? `${Math.round((liveValue / Math.max(1, funnel.stages[Math.max(0, lastIndex - 1)]?.valueUsd ?? liveValue)) * 100)}% paid`
            : stage.conversionLabel

          return (
            <div key={stage.id} className="min-w-0">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-[13px] font-semibold text-white">{stage.label}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {liveCount} {liveCount === 1 ? 'item' : 'items'}
                  </span>
                  {stage.isBottleneck ? (
                    <span className="rounded border border-[#F97316]/40 bg-[#EA580C]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#FDBA74]">
                      Leak point
                    </span>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[13px] font-bold text-white tabular-nums">
                    {formatCurrency(liveValue)}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${tone.badge}`}
                  >
                    {livePctLabel}
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 300 22"
                preserveAspectRatio="none"
                className="h-[22px] w-full overflow-hidden rounded-md bg-[#08101E]"
                role="img"
                aria-label={`${stage.label}: ${liveCount} items, ${formatCurrency(liveValue)}, ${livePctLabel}`}
              >
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={tone.start} stopOpacity="0.92" />
                    <stop offset="100%" stopColor={tone.end} stopOpacity="0.95" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="300" height="22" fill="rgba(148,163,184,0.08)" />
                <polygon
                  points={`0,0 ${barEnd},0 ${taper},22 0,22`}
                  fill={`url(#${gradId})`}
                />
              </svg>
            </div>
          )
        })}
      </div>
    </section>
  )
}
