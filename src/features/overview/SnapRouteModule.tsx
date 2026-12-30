import React, { useState } from 'react'
import { CheckCircle2, FileScan, PackagePlus, RotateCcw } from 'lucide-react'
import {
  capturePackingSlip,
  createInitialSnapRouteState,
  formatExactCents,
  resetSnapRouteState,
  type SnapRouteState,
} from './overviewEngine'

function formatTimeLabel(iso: string | null): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function SnapRouteModule(): React.ReactElement {
  const [state, setState] = useState<SnapRouteState>(() => createInitialSnapRouteState())

  const receiptTotalCents = state.lineItems.reduce((sum, item) => sum + item.lineTotalCents, 0)
  const totalCommittedCents = state.activeJob.postedMaterialCents + state.activeJob.laborCommittedCents
  const utilizationPct = Math.min(
    100,
    Math.round((totalCommittedCents / state.activeJob.budgetCents) * 100),
  )

  const handleCapture = () => {
    setState(prev => capturePackingSlip(prev))
  }

  const handleReset = () => {
    setState(resetSnapRouteState())
  }

  return (
    <article className="overview-print-card rounded-2xl border border-[#1F2F4A] bg-[#0E1729]/95 p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[#1F2F4A] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#38BDF8]">
            Module A · Field-to-Ledger Capture
          </p>
          <h3 className="mt-1 text-lg font-semibold text-white sm:text-xl">
            Snap &amp; Route Packing Slip Simulator
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-slate-300">
            Parse a single delivery slip into structured inventory SKUs, increment on-hand stock,
            and post integer-cents material cost straight to the active job.
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] ${
            state.captured
              ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-300'
              : 'border-[#1F2F4A] bg-[#070D19] text-slate-300'
          }`}
        >
          {state.captured ? 'Posted to Ledger' : 'Awaiting Capture'}
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Left: Sample Packing Slip */}
        <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-[#1F2F4A] bg-[#070D19] p-4 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-[#1F2F4A] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Sample Delivery Slip
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">{state.vendor}</p>
              </div>
              <span className="rounded border border-[#1F2F4A] bg-[#132038] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8]">
                {state.poNumber}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-[#1F2F4A]/80 text-xs">
              {state.lineItems.map(item => (
                <li key={item.sku} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100">{item.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {item.sku} · Qty {item.qtyReceived} × {formatExactCents(item.unitCostCents)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-white tabular-nums">
                    {formatExactCents(item.lineTotalCents)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-2 flex items-center justify-between border-t border-[#1F2F4A] pt-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                Receipt Total (Integer Cents)
              </span>
              <span className="font-mono text-sm font-bold text-white tabular-nums">
                {formatExactCents(receiptTotalCents)}
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#1F2F4A]/80 bg-[#0E1729]/75 p-2.5 text-[10px]">
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-slate-500">Receiving Dock</p>
                <p className="mt-0.5 font-medium text-slate-200">Shop Bay 2</p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-slate-500">Target Job</p>
                <p className="mt-0.5 font-mono font-medium text-slate-200">
                  {state.activeJob.jobId}
                </p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-slate-500">Match Policy</p>
                <p className="mt-0.5 font-medium text-slate-200">3-Way · Cents</p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-slate-500">Status</p>
                <p className="mt-0.5 font-medium text-[#38BDF8]">
                  {state.captured ? 'Posted' : 'Verified PO'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCapture}
                disabled={state.captured}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#EA580C] bg-[#EA580C] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#F97316] disabled:cursor-not-allowed disabled:border-emerald-500/40 disabled:bg-emerald-500/15 disabled:text-emerald-200"
              >
                {state.captured ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Packing Slip Captured</span>
                  </>
                ) : (
                  <>
                    <FileScan className="h-4 w-4" aria-hidden="true" />
                    <span>Capture Packing Slip</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1F2F4A] bg-[#0E1729] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-[#38BDF8]/50 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Structured Inventory + Job Cost Output */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          {/* Inventory Ledger Table */}
          <div className="overflow-hidden rounded-xl border border-[#1F2F4A] bg-[#070D19]">
            <div className="flex items-center justify-between border-b border-[#1F2F4A] bg-[#132038]/60 px-4 py-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-200">
                <PackagePlus className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                Inventory Control Records
              </span>
              <span className="font-mono text-[10px] text-slate-400">3 SKUs mapped</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1F2F4A] font-mono text-[10px] uppercase tracking-[0.1em] text-slate-400">
                    <th className="px-4 py-2 font-medium">SKU / Item</th>
                    <th className="px-3 py-2 font-medium">Bin</th>
                    <th className="px-3 py-2 text-right font-medium">Unit Cost</th>
                    <th className="px-4 py-2 text-right font-medium">On Hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2F4A]/70">
                  {state.inventory.map(record => {
                    const matched = state.lineItems.find(item => item.sku === record.sku)
                    return (
                      <tr key={record.sku}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-100">{record.name}</div>
                          <div className="font-mono text-[10px] text-slate-400">{record.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                          {record.bin}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                          {formatExactCents(record.unitCostCents)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="inline-flex items-center justify-end gap-1.5 font-mono font-semibold text-white tabular-nums">
                            <span>{record.onHand}</span>
                            {state.captured && matched ? (
                              <span className="rounded bg-emerald-500/18 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                +{matched.qtyReceived}
                              </span>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Job Cost Rollup */}
          <div className="rounded-xl border border-[#1F2F4A] bg-[#070D19] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F97316]">
                  Active Job Costing · {state.activeJob.jobId}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {state.activeJob.jobName}
                </p>
              </div>
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                Budget {formatExactCents(state.activeJob.budgetCents)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#1F2F4A] bg-[#0E1729] p-2.5">
                <p className="font-mono text-[10px] uppercase text-slate-400">Posted Material</p>
                <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {formatExactCents(state.activeJob.postedMaterialCents)}
                </p>
                {state.captured ? (
                  <p className="mt-0.5 font-mono text-[10px] text-emerald-300 tabular-nums">
                    +{formatExactCents(state.lastReceiptTotalCents)} posted
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg border border-[#1F2F4A] bg-[#0E1729] p-2.5">
                <p className="font-mono text-[10px] uppercase text-slate-400">Committed Labor</p>
                <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {formatExactCents(state.activeJob.laborCommittedCents)}
                </p>
              </div>
              <div className="col-span-2 rounded-lg border border-[#1F2F4A] bg-[#0E1729] p-2.5 sm:col-span-1">
                <p className="font-mono text-[10px] uppercase text-slate-400">Budget Used</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#38BDF8] tabular-nums">
                  {utilizationPct}%
                </p>
              </div>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#132038]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#F97316] transition-all duration-300"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>

            <p className="mt-3 font-mono text-[11px] leading-relaxed text-slate-400">
              {state.captured
                ? `Event log (${formatTimeLabel(state.captureTimestamp)}): ${state.ledgerLog[0].replace(/^\[[^\]]+\]\s*/, '')}`
                : state.ledgerLog[0]}
            </p>
          </div>
        </div>
      </div>
    </article>
  )
}
