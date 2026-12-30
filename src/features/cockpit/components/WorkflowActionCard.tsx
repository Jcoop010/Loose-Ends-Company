import React from 'react'
import { CheckCircle2, ChevronRight, RotateCcw, Zap } from 'lucide-react'
import { formatCurrency } from '../../../lib/format'
import type { PendingAction } from '../adapters'

interface WorkflowActionCardProps {
  action: PendingAction
  isExecuted: boolean
  isSelected?: boolean
  onSelect?: (actionId: string) => void
  onApprove: (action: PendingAction) => void
  onUndo: (action: PendingAction) => void
}

export function WorkflowActionCard({
  action,
  isExecuted,
  isSelected = false,
  onSelect,
  onApprove,
  onUndo,
}: WorkflowActionCardProps): React.ReactElement {
  return (
    <article
      data-testid={`workflow-card-${action.id}`}
      data-executed={isExecuted ? 'true' : 'false'}
      onClick={() => onSelect?.(action.id)}
      className={`min-w-0 cursor-pointer rounded-xl border px-3.5 py-2.5 transition-[background-color,border-color,box-shadow] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isSelected
          ? 'border-[#5EEAD4]/45 bg-[#14B8A6]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
          : isExecuted
            ? 'border-teal-400/25 bg-[#0D9488]/[0.06] hover:border-teal-400/40'
            : 'border-white/[0.08] bg-[rgba(6,12,17,0.58)] hover:border-white/[0.18] hover:bg-white/[0.04]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              isExecuted
                ? 'bg-teal-400'
                : isSelected
                  ? 'bg-[#F97316]'
                  : 'bg-amber-400/80'
            }`}
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-[13px] font-semibold leading-snug text-[#F8FAFC] whitespace-normal">
              {action.title}
            </h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <span className={isExecuted ? 'text-teal-300 font-medium' : 'text-[#FDBA74] font-medium'}>
                {action.category}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{action.source}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="os-kpi text-[14px] font-bold text-[#F8FAFC]">
            +{formatCurrency(action.dollarImpactUsd)}
          </span>
          {isExecuted ? (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation()
                onUndo(action)
              }}
              className="os-pill-amber inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition hover:brightness-110"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              1-Click Undo
            </button>
          ) : (
            <button
              type="button"
              onClick={event => {
                event.stopPropagation()
                onApprove(action)
              }}
              className="os-cta-primary inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold"
            >
              <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
              1-Tap Approve
            </button>
          )}
          <ChevronRight
            className={`hidden h-4 w-4 shrink-0 transition sm:block ${
              isSelected ? 'text-[#5EEAD4] translate-x-0.5' : 'text-zinc-500'
            }`}
            aria-hidden="true"
          />
        </div>
      </div>
    </article>
  )
}

export function WorkflowRowStatusBadge({ isExecuted }: { isExecuted: boolean }): React.ReactElement {
  return isExecuted ? (
    <span className="os-pill-teal inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      Committed
    </span>
  ) : (
    <span className="os-pill-amber inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
      Awaiting Approval
    </span>
  )
}
