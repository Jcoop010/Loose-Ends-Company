import React, { useMemo, useState } from 'react'
import { ArrowRight, Calculator, ShieldCheck } from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { Eyebrow, TacticalPanel } from '../../components/ui/tactical'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const CORE_PLAN_MONTHLY = 199

function sliderFill(value: number, min: number, max: number): React.CSSProperties {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
  return { '--tac-fill': `${pct}%` } as React.CSSProperties
}

/**
 * Two-slider illustrative leak estimator. Deliberately conservative and
 * clearly labeled: it is a conversation starter, not a promise.
 */
export function LeakPaybackEstimator(): React.ReactElement {
  const { navigate } = useAppRouter()
  const [revenue, setRevenue] = useState(65_000)
  const [jobs, setJobs] = useState(24)

  const estimate = useMemo(() => {
    const unbilled = revenue * 0.011
    const overdue = revenue * 0.009
    const missedChangeOrders = jobs * 18
    const monthlyLeak = Math.round(unbilled + overdue + missedChangeOrders)
    const annualLeak = monthlyLeak * 12
    const payback = monthlyLeak / CORE_PLAN_MONTHLY
    const netAfterPlan = Math.max(0, monthlyLeak - CORE_PLAN_MONTHLY)
    return { monthlyLeak, annualLeak, payback, netAfterPlan }
  }, [revenue, jobs])

  return (
    <TacticalPanel className="border-[#F97316]/65 p-5 shadow-[0_0_24px_rgba(249,115,22,0.12)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <Eyebrow>LEAK &amp; PAYBACK ESTIMATOR</Eyebrow>
          <h2 className="tac-display-sm mt-2 text-white">See what the leaks are worth.</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Move the two sliders. We apply a conservative leakage rate to your shop size and
            compare it with the $199/mo Core Plan.
          </p>
        </div>
        <span className="tac-chip tac-chip-emerald">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Illustrative
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="est-revenue" className="text-xs font-semibold text-slate-300">
                Monthly shop revenue
              </label>
              <output htmlFor="est-revenue" className="text-sm font-bold text-[#FFB089] tabular-nums">
                {usd.format(revenue)}
              </output>
            </div>
            <input
              id="est-revenue"
              type="range"
              min={10_000}
              max={250_000}
              step={5_000}
              value={revenue}
              onChange={event => setRevenue(Number(event.target.value))}
              style={sliderFill(revenue, 10_000, 250_000)}
              className="tac-slider mt-1"
            />
            <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>$10k</span>
              <span>$250k</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="est-jobs" className="text-xs font-semibold text-slate-300">
                Completed jobs / month
              </label>
              <output htmlFor="est-jobs" className="text-sm font-bold text-[#FFB089] tabular-nums">
                {jobs}
              </output>
            </div>
            <input
              id="est-jobs"
              type="range"
              min={2}
              max={120}
              step={1}
              value={jobs}
              onChange={event => setJobs(Number(event.target.value))}
              style={sliderFill(jobs, 2, 120)}
              className="tac-slider mt-1"
            />
            <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>2</span>
              <span>120</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/check')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFB089] underline underline-offset-4 transition hover:text-white"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Run the real check on your CSV
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-7">
          <div className="tac-panel-flat col-span-2 p-3.5 sm:col-span-3">
            <p className="tac-eyebrow">ESTIMATED LEAKAGE / MONTH</p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-[#FF9F7A] tabular-nums">
              {usd.format(estimate.monthlyLeak)}
            </p>
            <p className="text-[11px] text-slate-400">
              {usd.format(estimate.annualLeak)} annualized · before any fix
            </p>
          </div>
          <div className="tac-panel-flat p-3.5">
            <p className="tac-eyebrow">CORE PLAN</p>
            <p className="mt-1 text-lg font-bold text-white tabular-nums">$199/mo</p>
            <p className="text-[10px] text-slate-500">Flat · unlimited seats</p>
          </div>
          <div className="tac-panel-flat p-3.5">
            <p className="tac-eyebrow">PAYBACK</p>
            <p className="mt-1 text-lg font-bold text-emerald-300 tabular-nums">
              {estimate.payback.toFixed(1)}×
            </p>
            <p className="text-[10px] text-slate-500">Leakage vs. plan</p>
          </div>
          <div className="tac-panel-flat p-3.5">
            <p className="tac-eyebrow">NET AFTER PLAN</p>
            <p className="mt-1 text-lg font-bold text-white tabular-nums">
              {usd.format(estimate.netAfterPlan)}
            </p>
            <p className="text-[10px] text-slate-500">Per month</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/check')}
            className="tac-panel-flat group col-span-2 flex items-center justify-between gap-2 p-3.5 text-left transition hover:border-[#F97316]/40 sm:col-span-3"
          >
            <span>
              <span className="block text-xs font-bold text-white">Find your real number</span>
              <span className="block text-[10px] text-slate-400">
                Free browser-local CSV check · no login
              </span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[#FFB089] transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <p className="mt-4 border-t border-slate-700/50 pt-3 text-[10px] leading-relaxed text-slate-500">
        Illustrative only: 1.1% unbilled accepted quotes + 0.9% overdue receivables of monthly
        revenue, plus $18 per completed job for missed change orders. Not a guarantee of recovery.
      </p>
    </TacticalPanel>
  )
}
