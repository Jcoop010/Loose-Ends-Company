import React from 'react'
import { Database, Lock, ShieldCheck, Sliders, TrendingUp } from 'lucide-react'
import { formatCurrency } from '../../../lib/format'
import type { AutonomyMode, CockpitConfig, CockpitKpis } from '../adapters'

interface CashRecoveryGaugeProps {
  config: CockpitConfig
  kpis: CockpitKpis
  approvedDeltaUsd: number
  autonomyMode: AutonomyMode
  onAutonomyChange: (mode: AutonomyMode) => void
}

const AUTONOMY_OPTIONS: ReadonlyArray<{ id: AutonomyMode; label: string }> = [
  { id: 'manual', label: 'Manual' },
  { id: 'one-tap', label: '1-Tap Approve' },
  { id: 'full-auto', label: 'Full Auto' },
]

const SOURCE_STATUS_CLASSES: Record<'read-only' | 'connected' | 'ready', string> = {
  'read-only': 'border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#7DD3FC]',
  connected: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300',
  ready: 'border-slate-400/25 bg-slate-500/10 text-slate-300',
}

export function CashRecoveryGauge({
  config,
  kpis,
  approvedDeltaUsd,
  autonomyMode,
  onAutonomyChange,
}: CashRecoveryGaugeProps): React.ReactElement {
  const liveCashUsd = kpis.monthlyCashCollectedUsd + approvedDeltaUsd
  const liveRecoveredUsd = kpis.recoveredThisWeekUsd + approvedDeltaUsd
  const targetUsd = Math.max(1, kpis.monthlyCashTargetUsd)
  const rawPct = Math.round((liveCashUsd / targetUsd) * 100)
  const clampedFraction = Math.max(0, Math.min(1, liveCashUsd / targetUsd))

  const radius = 84
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - clampedFraction)
  const gradientId = `cockpit-gauge-grad-${config.id}`

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Radial Monthly Cash Gauge */}
      <section
        aria-label={kpis.cashPeriodLabel}
        className="rounded-2xl border border-slate-400/20 bg-[#0F1A2E]/90 p-5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7DD3FC]">
            {kpis.cashPeriodLabel}
          </p>
          <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7DD3FC] tabular-nums">
            {rawPct}%
          </span>
        </div>

        <div className="relative mx-auto mt-3 aspect-square w-full max-w-[212px]">
          <svg
            viewBox="0 0 220 220"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`${formatCurrency(liveCashUsd)} of ${formatCurrency(targetUsd)} collected (${rawPct}%)`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EA580C" />
                <stop offset="55%" stopColor="#F97316" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="rgba(148,163,184,0.16)"
              strokeWidth="15"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">
              Collected
            </span>
            <span
              data-testid="gauge-cash-value"
              className="mt-1 text-[26px] font-bold leading-none tracking-tight text-white tabular-nums"
            >
              {formatCurrency(liveCashUsd)}
            </span>
            <span className="mt-1.5 text-[12px] font-medium text-slate-400 tabular-nums">
              / {formatCurrency(targetUsd)} goal
            </span>
            {approvedDeltaUsd > 0 ? (
              <span className="mt-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 tabular-nums">
                +{formatCurrency(approvedDeltaUsd)} approved
              </span>
            ) : null}
          </div>
        </div>

        {/* Recovered This Week Counter */}
        <div className="mt-3 rounded-xl border border-emerald-400/25 bg-[#08101E]/85 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-300">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Recovered This Week
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">
              Live
            </span>
          </div>
          <p
            data-testid="recovered-week-value"
            className="mt-1.5 text-[24px] font-bold tracking-tight text-white tabular-nums"
          >
            {formatCurrency(liveRecoveredUsd)}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-slate-400">
            At-risk still open:{' '}
            <span className="font-semibold text-[#FDBA74] tabular-nums">
              {formatCurrency(Math.max(0, kpis.atRiskLeakUsd - approvedDeltaUsd))}
            </span>
          </p>
        </div>
      </section>

      {/* Autonomy Dial */}
      <section
        aria-label="Autonomy mode dial"
        className="rounded-2xl border border-slate-400/20 bg-[#0F1A2E]/90 p-5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-white">
            <Sliders className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
            Autonomy Dial
          </h2>
          <span className="rounded border border-[#F97316]/35 bg-[#EA580C]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FDBA74] tabular-nums">
            Cap {formatCurrency(config.autoCapDailyUsd)}/d
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Choose workflow autonomy level"
          className="mt-3 grid grid-cols-1 gap-1.5 rounded-xl border border-slate-400/15 bg-[#08101E] p-1"
        >
          {AUTONOMY_OPTIONS.map((option) => {
            const selected = autonomyMode === option.id
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onAutonomyChange(option.id)}
                className={`flex min-h-[38px] w-full items-center justify-between rounded-lg px-3 text-left text-[12px] font-semibold transition-colors ${
                  selected
                    ? 'bg-[#EA580C] text-white shadow-[0_4px_14px_rgba(234,88,12,0.35)]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{option.label}</span>
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    selected ? 'bg-white' : 'bg-slate-600'
                  }`}
                />
              </button>
            )
          })}
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-slate-300">
          {config.autonomyNotes[autonomyMode]}
        </p>
      </section>

      {/* Read-Only Data Sources */}
      <section
        aria-label="Connected data sources"
        className="rounded-2xl border border-slate-400/20 bg-[#0F1A2E]/90 p-5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold text-white">
            <Database className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            Data Sources
          </h2>
          <Lock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {config.dataSources.map((source) => (
            <span
              key={source.id}
              title={source.detail}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${SOURCE_STATUS_CLASSES[source.status]}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  source.status === 'connected'
                    ? 'bg-emerald-400'
                    : source.status === 'read-only'
                      ? 'bg-[#38BDF8]'
                      : 'bg-slate-400'
                }`}
              />
              {source.label}
            </span>
          ))}
        </div>

        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-slate-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>Zero accounting passwords · Read-only CSV start · Drop-in adapter contract.</span>
        </p>
      </section>
    </div>
  )
}
