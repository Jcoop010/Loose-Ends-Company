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
    start: '#0EA5E9',
    end: '#38BDF8',
    badge: 'os-pill-sky',
  },
  orange: {
    start: '#DC4F15',
    end: '#F47A46',
    badge: 'os-pill-orange',
  },
  emerald: {
    start: '#0D9488',
    end: '#14B8A6',
    badge: 'os-pill-teal',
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
      className="os-box os-box--v2 rounded-2xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5EEAD4]">
            Live Pipeline Flow
          </p>
          <h2 className="mt-0.5 text-[18px] font-bold tracking-tight text-[#F8FAFC]">
            {funnel.title}
          </h2>
          <p className="mt-0.5 text-[13px] text-[#A1A1AA]">{funnel.subtitle}</p>
        </div>
        <span className="os-pill-sky rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums">
          Base {formatCurrency(firstStageValue)}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {funnel.stages.map((stage, idx) => {
          const isCollected = idx === lastIndex
          const liveValue = isCollected
            ? Math.min(firstStageValue, stage.valueUsd + approvedDeltaUsd)
            : stage.valueUsd
          const liveCount = isCollected
            ? Math.min(funnel.stages[0]?.count ?? stage.count + approvedCount, stage.count + approvedCount)
            : stage.count
          // Single consistent baseline denominator ensures no stage ever exceeds 100%.
          const stagePct = Math.min(100, Math.round((liveValue / firstStageValue) * 100))
          const widthRatio = Math.max(0.18, Math.min(1, liveValue / firstStageValue))
          const barEnd = Math.round(widthRatio * 300)
          const taper = Math.max(14, barEnd - (idx === lastIndex ? 6 : 14))
          const tone = TONE_FILLS[stage.tone]
          const gradId = `funnel-grad-${stage.id}-${idx}`

          const livePctLabel =
            idx === 0
              ? '100% baseline'
              : isCollected
                ? `${stagePct}% collected`
                : `${stagePct}% of baseline`

          return (
            <div key={stage.id} className="min-w-0">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#F8FAFC]">{stage.label}</span>
                  <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                    {liveCount} {liveCount === 1 ? 'item' : 'items'}
                  </span>
                  {stage.isBottleneck ? (
                    <span className="os-pill-amber rounded px-1.5 py-0.5 text-[10px] font-semibold">
                      Review step
                    </span>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="os-kpi text-[13px] font-bold text-[#F8FAFC]">
                    {formatCurrency(liveValue)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone.badge}`}
                  >
                    {livePctLabel}
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                className="os-well h-[20px] w-full overflow-hidden rounded-md"
                role="img"
                aria-label={`${stage.label}: ${liveCount} items, ${formatCurrency(liveValue)}, ${livePctLabel}`}
              >
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={tone.start} stopOpacity="0.92" />
                    <stop offset="100%" stopColor={tone.end} stopOpacity="0.96" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="300" height="20" fill="rgba(255,255,255,0.03)" />
                <polygon
                  points={`0,0 ${barEnd},0 ${taper},20 0,20`}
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
