import React from 'react'
import { CheckCircle2, RotateCcw, Zap } from 'lucide-react'
import { formatCurrency } from '../../../lib/format'
import type { PendingAction } from '../adapters'

interface WorkflowActionCardProps {
  action: PendingAction
  isExecuted: boolean
  onApprove: (action: PendingAction) => void
  onUndo: (action: PendingAction) => void
}

export function WorkflowActionCard({
  action,
  isExecuted,
  onApprove,
  onUndo,
}: WorkflowActionCardProps): React.ReactElement {
  return (
    <article
      data-testid={`workflow-card-${action.id}`}
      data-executed={isExecuted ? 'true' : 'false'}
      className={`min-w-0 rounded-2xl border p-4 transition-colors duration-200 ${
        isExecuted
          ? 'border-emerald-400/40 bg-[#0D1E26]/90 shadow-[inset_0_1px_0_rgba(52,211,153,0.18)]'
          : 'border-slate-400/20 bg-[#0F1A2E]/90 shadow-[0_14px_34px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-[#F97316]/50'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
              isExecuted
                ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                : 'border-[#F97316]/35 bg-[#EA580C]/15 text-[#FDBA74]'
            }`}
          >
            {action.category}
          </span>
          <span className="rounded border border-slate-400/20 bg-[#08101E] px-2 py-0.5 text-[11px] font-medium text-slate-300">
            {action.source}
          </span>
        </div>

        <span className="shrink-0 text-[16px] font-bold tracking-tight text-white tabular-nums">
          +{formatCurrency(action.dollarImpactUsd)}
        </span>
      </div>

      <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-white">
        {action.title}
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
        {isExecuted ? action.executionDetail : action.summary}
      </p>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/15 pt-3">
        <span className="min-w-0 truncate rounded bg-[#08101E] px-2 py-1 font-mono text-[11px] text-[#7DD3FC]">
          KEY: {action.idempotencyKey}
        </span>

        {isExecuted ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Executed · Logged
            </span>
            <button
              type="button"
              onClick={() => onUndo(action)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 text-[12px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              1-Click Undo
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onApprove(action)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#EA580C] px-4 text-[13px] font-bold text-white shadow-[0_6px_18px_rgba(234,88,12,0.32)] transition hover:bg-[#F97316]"
          >
            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            1-Tap Approve
          </button>
        )}
      </div>
    </article>
  )
}
