import React, { useState } from 'react'
import { Users } from 'lucide-react'
import { formatCurrency } from '../../lib/format'
import {
  BENCHMARK_PER_SEAT_MONTHLY_USD,
  calculateTcoComparison,
  DEFAULT_TEAM_USERS,
  MAX_TEAM_USERS,
  MIN_TEAM_USERS,
} from './overviewEngine'

const TEAM_PRESETS = [5, 12, 25, 50] as const

export function TcoCalculatorModule(): React.ReactElement {
  const [teamSize, setTeamSize] = useState<number>(DEFAULT_TEAM_USERS)
  const calc = calculateTcoComparison(teamSize)

  const maxAnnual = Math.max(calc.benchmarkAnnualUsd, calc.coreAnnualUsd)
  const coreWidthPct = Math.max(4, Math.round((calc.coreAnnualUsd / maxAnnual) * 100))
  const foundingWidthPct = Math.max(3, Math.round((calc.foundingAnnualUsd / maxAnnual) * 100))

  return (
    <article className="overview-print-card os-box os-box--v3 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-white/[0.11] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FDE68A]">
            Module C · Flat-Rate Licensing Economics
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#F8FAFC] sm:text-xl">
            Flat-Rate vs. Per-Seat TCO Calculator
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#D4D4D8]">
            Slide across field, warehouse, and office headcount to compare a standard per-seat
            benchmark (${BENCHMARK_PER_SEAT_MONTHLY_USD}/seat/mo) against flat-rate Loose Ends OS.
          </p>
        </div>
        <span className="os-pill-amber inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em]">
          Market Benchmark Model
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Controls */}
        <div className="os-well flex flex-col justify-between rounded-xl p-4 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="overview-team-size"
                className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A1A1AA]"
              >
                <Users className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
                Team Size (Field + Warehouse + Office)
              </label>
              <span className="os-kpi text-2xl font-bold text-[#F8FAFC]">
                {calc.teamSize}
              </span>
            </div>

            <input
              id="overview-team-size"
              type="range"
              min={MIN_TEAM_USERS}
              max={MAX_TEAM_USERS}
              step={1}
              value={calc.teamSize}
              onChange={event => setTeamSize(Number(event.target.value))}
              className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.10] accent-[#F97316]"
            />
            <div className="os-kpi relative mt-1.5 h-4 text-[10px] text-[#A1A1AA]">
              <span className="absolute left-0 top-0">{MIN_TEAM_USERS} users</span>
              <span
                className="absolute top-0 -translate-x-1/2"
                style={{
                  left: `${((25 - MIN_TEAM_USERS) / (MAX_TEAM_USERS - MIN_TEAM_USERS)) * 100}%`,
                }}
              >
                25 users
              </span>
              <span className="absolute right-0 top-0">{MAX_TEAM_USERS} users</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {TEAM_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTeamSize(preset)}
                  className={`os-kpi rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    calc.teamSize === preset
                      ? 'os-pill-orange'
                      : 'border border-white/[0.11] bg-white/[0.03] text-[#D4D4D8] hover:border-white/20 hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset} users
                </button>
              ))}
            </div>
          </div>

          <div className="os-box os-box--featured mt-5 rounded-xl p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDBA74]">
              Estimated Annual Savings (vs. Core $199/mo)
            </p>
            <p className="os-kpi mt-1 text-3xl font-bold text-[#F8FAFC]">
              {formatCurrency(calc.annualSavingsVsCoreUsd)}
            </p>
            <p className="mt-1.5 text-xs text-[#D4D4D8]">
              Or{' '}
              <span className="os-kpi font-semibold text-[#5EEAD4]">
                {formatCurrency(calc.annualSavingsVsFoundingUsd)}/yr
              </span>{' '}
              saved on the Founding 10 annual plan ({formatCurrency(calc.foundingAnnualUsd)}/yr).
            </p>
          </div>
        </div>

        {/* Comparison Bars */}
        <div className="os-well flex flex-col justify-between gap-4 rounded-xl p-4 lg:col-span-7">
          {/* Benchmark */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#D4D4D8]">
                  Per-Seat Field Software Benchmark
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  ${BENCHMARK_PER_SEAT_MONTHLY_USD}/seat/mo × {calc.teamSize} users
                </p>
              </div>
              <span className="os-kpi text-lg font-bold text-[#D4D4D8]">
                {formatCurrency(calc.benchmarkAnnualUsd)}
                <span className="text-xs font-normal text-[#A1A1AA]">/yr</span>
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/[0.08]">
              <div className="h-full w-full rounded-full bg-zinc-600/80" />
            </div>
          </div>

          {/* Core */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">Loose Ends OS Core</p>
                <p className="text-[11px] text-[#A1A1AA]">
                  {formatCurrency(calc.coreMonthlyUsd)}/mo flat · Unlimited seats (
                  <span className="os-kpi">
                    {formatCurrency(calc.effectivePerSeatMonthlyUsd, { maximumFractionDigits: 2 })}
                  </span>
                  /user/mo effective)
                </p>
              </div>
              <span className="os-kpi text-lg font-bold text-[#FDBA74]">
                {formatCurrency(calc.coreAnnualUsd)}
                <span className="text-xs font-normal text-[#A1A1AA]">/yr</span>
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#FB923C] transition-all duration-300"
                style={{ width: `${coreWidthPct}%` }}
              />
            </div>
          </div>

          {/* Founding 10 */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#5EEAD4]">
                  Loose Ends OS — Founding 10 Annual
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Locked annual rate for the first 10 businesses · Unlimited seats
                </p>
              </div>
              <span className="os-kpi text-lg font-bold text-[#5EEAD4]">
                {formatCurrency(calc.foundingAnnualUsd)}
                <span className="text-xs font-normal text-[#A1A1AA]">/yr</span>
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#5EEAD4] transition-all duration-300"
                style={{ width: `${foundingWidthPct}%` }}
              />
            </div>
          </div>

          <p className="border-t border-white/[0.08] pt-3 text-[11px] leading-relaxed text-[#A1A1AA]">
            Note: The ${BENCHMARK_PER_SEAT_MONTHLY_USD}/seat/mo figure is an illustrative per-seat
            market benchmark used for TCO modeling—actual vendor pricing varies by tier and add-ons.
            Loose Ends OS Core is flat-rate at $199/mo ($2,388/yr) for unlimited seats.
          </p>
        </div>
      </div>
    </article>
  )
}
