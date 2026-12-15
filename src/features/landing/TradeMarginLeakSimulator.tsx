import React, { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'

/**
 * Hero simulator: an illustrative trade margin-leak model rendered as a
 * compositor-friendly isometric SVG stage. No WebGL dependency, no blank
 * fallback - the vector stage always paints, and every bar animates with
 * transform only.
 */

interface TradeProfile {
  key: string
  label: string
  short: string
  quoteRate: number
  changePerJob: number
  arRate: number
}

const TRADES: readonly TradeProfile[] = [
  { key: 'excavating', label: 'Excavating & Sitework', short: 'Excavating', quoteRate: 0.01, changePerJob: 150, arRate: 0.008 },
  { key: 'electrical', label: 'Electrical & HVAC', short: 'Elec / HVAC', quoteRate: 0.009, changePerJob: 130, arRate: 0.007 },
  { key: 'metal', label: 'Metal Buildings & GC', short: 'Metal / GC', quoteRate: 0.012, changePerJob: 170, arRate: 0.009 },
  { key: 'roofing', label: 'Roofing & Paving', short: 'Roofing', quoteRate: 0.008, changePerJob: 110, arRate: 0.006 },
]

const REVENUE_MIN = 50_000
const REVENUE_MAX = 500_000
const REVENUE_STEP = 10_000
const JOBS_MIN = 4
const JOBS_MAX = 30
const OS_MONTHLY = 199

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function roundTo(value: number, unit: number): number {
  return Math.round(value / unit) * unit
}

export interface SimulatorModel {
  unbilled: number
  changeOrders: number
  overdueAr: number
  monthly: number
  annual: number
  paybackDays: number
}

export function modelLeakage(
  revenue: number,
  jobs: number,
  trade: TradeProfile,
): SimulatorModel {
  const unbilled = roundTo(revenue * trade.quoteRate, 10)
  const changeOrders = roundTo(jobs * trade.changePerJob, 10)
  const overdueAr = roundTo(revenue * trade.arRate, 10)
  const monthly = unbilled + changeOrders + overdueAr
  const annual = monthly * 12
  const paybackDays = Math.max(1, Math.round(OS_MONTHLY / (monthly / 30)))
  return { unbilled, changeOrders, overdueAr, monthly, annual, paybackDays }
}

interface BarDatum {
  key: string
  label: string
  value: number
}

function IsometricStage({ bars }: { bars: readonly BarDatum[] }): React.ReactElement {
  const max = Math.max(...bars.map(bar => bar.value), 1)
  const width = 58
  const depth = 16
  const baseY = 168
  const maxH = 116

  return (
    <svg
      viewBox="0 0 460 196"
      role="img"
      aria-label={`Illustrative leakage by pipeline: ${bars.map(bar => `${bar.label} ${usd.format(bar.value)}`).join(', ')}`}
      className="h-auto w-full"
    >
      <defs>
        <linearGradient id="sim-orange" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="sim-emerald" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>

      {[0, 1, 2, 3].map(row => (
        <line
          key={row}
          x1={28}
          x2={432}
          y1={baseY + 6 + row * 9}
          y2={baseY + 6 + row * 9}
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={1}
        />
      ))}

      {bars.map((bar, index) => {
        const x = 62 + index * 132
        const scale = Math.max(0.04, (bar.value / max) * (maxH / 100))
        return (
          <g key={bar.key}>
            <polygon
              points={`${x},${baseY} ${x + depth},${baseY - depth / 2} ${x + width + depth},${baseY - depth / 2} ${x + width},${baseY}`}
              fill="rgba(148,163,184,0.12)"
            />
            <g className="fd-sim-bar" style={{ transform: `scaleY(${scale.toFixed(4)})` }}>
              <polygon
                points={`${x + width},${baseY} ${x + width + depth},${baseY - depth / 2} ${x + width + depth},${baseY - 100 - depth / 2} ${x + width},${baseY - 100}`}
                fill="#7C2D0B"
              />
              <rect x={x} y={baseY - 100} width={width} height={38} fill="url(#sim-orange)" />
              <rect
                x={x}
                y={baseY - 62}
                width={width}
                height={62}
                fill="url(#sim-emerald)"
                className="fd-sim-pulse"
              />
              <line
                x1={x}
                x2={x + width}
                y1={baseY - 62}
                y2={baseY - 62}
                stroke="#070D19"
                strokeWidth={1.5}
              />
              <polygon
                points={`${x},${baseY - 100} ${x + depth},${baseY - 100 - depth / 2} ${x + width + depth},${baseY - 100 - depth / 2} ${x + width},${baseY - 100}`}
                fill="#FB923C"
              />
            </g>
            <text
              x={x + width / 2}
              y={baseY + 30}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize={9}
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
              letterSpacing="0.08em"
            >
              {bar.label.toUpperCase()}
            </text>
            <text
              x={x + width / 2}
              y={baseY - Math.max(8, (bar.value / max) * maxH) - 10}
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize={11}
              fontWeight={700}
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
            >
              {usd.format(bar.value)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function TelemetryTile({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'orange' | 'emerald' | 'cyan'
}): React.ReactElement {
  const toneClass =
    tone === 'orange' ? 'text-[#FB923C]' : tone === 'emerald' ? 'text-[#34D399]' : 'text-[#38BDF8]'
  return (
    <div className="min-w-0 border-l border-white/10 pl-3 first:border-l-0 first:pl-0">
      <p className="fd-mono truncate text-[9px] uppercase tracking-[0.14em] text-[#94A3B8]">{label}</p>
      <p className={`fd-mono mt-1 truncate text-[17px] font-bold leading-none ${toneClass}`}>{value}</p>
    </div>
  )
}

export function TradeMarginLeakSimulator(): React.ReactElement {
  const [tradeKey, setTradeKey] = useState<string>(TRADES[1].key)
  const [revenue, setRevenue] = useState(150_000)
  const [jobs, setJobs] = useState(12)

  const trade = TRADES.find(item => item.key === tradeKey) ?? TRADES[0]
  const model = useMemo(() => modelLeakage(revenue, jobs, trade), [revenue, jobs, trade])
  const bars: BarDatum[] = [
    { key: 'unbilled', label: 'Unbilled Quotes', value: model.unbilled },
    { key: 'change', label: 'Change Orders', value: model.changeOrders },
    { key: 'ar', label: 'Overdue AR', value: model.overdueAr },
  ]

  return (
    <div className="fd-plate fd-grain-dark relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute -left-px -top-px h-2.5 w-2.5 border-l border-t border-[#EA580C]" />
        <span className="absolute -right-px -top-px h-2.5 w-2.5 border-r border-t border-[#EA580C]" />
        <span className="absolute -bottom-px -left-px h-2.5 w-2.5 border-b border-l border-[#EA580C]" />
        <span className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b border-r border-[#EA580C]" />
      </span>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <p className="fd-mono flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#CBD5E1]">
          <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#EA580C]" />
          Trade Margin-Leak Simulator
        </p>
        <span className="fd-pill fd-pill-dark !text-[9px]">Illustrative</span>
      </div>

      <div className="px-4 py-3">
        <div role="group" aria-label="Trade" className="flex flex-wrap gap-1.5">
          {TRADES.map(item => {
            const active = item.key === trade.key
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setTradeKey(item.key)}
                className={`fd-mono border px-2 py-1 text-[9px] font-medium uppercase tracking-[0.08em] transition ${
                  active
                    ? 'border-[#EA580C] bg-[#EA580C]/15 text-[#FDBA8C]'
                    : 'border-white/15 text-[#94A3B8] hover:border-white/30 hover:text-[#E2E8F0]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="fd-mono flex items-center justify-between text-[9px] uppercase tracking-[0.12em] text-[#94A3B8]">
              Monthly Revenue
              <span className="text-[#E2E8F0]">{usd.format(revenue)}</span>
            </span>
            <input
              type="range"
              className="fd-range mt-1"
              min={REVENUE_MIN}
              max={REVENUE_MAX}
              step={REVENUE_STEP}
              value={revenue}
              onChange={event => setRevenue(Number(event.target.value))}
              aria-label="Monthly revenue"
            />
          </label>
          <label className="block">
            <span className="fd-mono flex items-center justify-between text-[9px] uppercase tracking-[0.12em] text-[#94A3B8]">
              Active Jobs / Mo
              <span className="text-[#E2E8F0]">{jobs}</span>
            </span>
            <input
              type="range"
              className="fd-range mt-1"
              min={JOBS_MIN}
              max={JOBS_MAX}
              step={1}
              value={jobs}
              onChange={event => setJobs(Number(event.target.value))}
              aria-label="Active jobs per month"
            />
          </label>
        </div>

        <div className="mt-2">
          <IsometricStage bars={bars} />
        </div>

        <div className="mt-1 grid grid-cols-3 gap-0 border-y border-white/10 py-2.5">
          <TelemetryTile label="Est. Monthly Leakage" value={usd.format(model.monthly)} tone="orange" />
          <TelemetryTile label="Annualized Cash at Risk" value={usd.format(model.annual)} tone="emerald" />
          <TelemetryTile
            label="Payback vs $199/mo OS"
            value={model.paybackDays === 1 ? '1 day' : `${model.paybackDays} days`}
            tone="cyan"
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="fd-mono text-[9px] uppercase tracking-[0.08em] text-[#94A3B8]">
            Illustrative industry model · not a quote
          </p>
          <a
            href="/check"
            className="fd-mono inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FB923C] transition hover:text-white"
          >
            Scan Your Real CSV Free
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  )
}
