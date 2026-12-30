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
    <article className="overview-print-card os-box rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-white/[0.11] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FDBA74]">
            Module A · Field-to-Ledger Capture
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#F8FAFC] sm:text-xl">
            Snap &amp; Route Packing Slip Simulator
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#D4D4D8]">
            Parse a single delivery slip into structured inventory SKUs, increment on-hand stock,
            and post integer-cents material cost straight to the active job.
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] ${
            state.captured
              ? 'os-pill-teal'
              : 'os-pill-amber'
          }`}
        >
          {state.captured ? 'Posted to Ledger' : 'Awaiting Capture'}
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Left: Sample Packing Slip */}
        <div className="os-well flex h-full min-w-0 flex-col justify-between rounded-xl p-4 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
                  Sample Delivery Slip
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">{state.vendor}</p>
              </div>
              <span className="os-pill-sky rounded px-2 py-0.5 font-mono text-[11px] font-semibold">
                {state.poNumber}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-white/[0.08] text-xs">
              {state.lineItems.map(item => (
                <li key={item.sku} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium text-[#F8FAFC]">{item.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#A1A1AA]">
                      {item.sku} · Qty {item.qtyReceived} × {formatExactCents(item.unitCostCents)}
                    </p>
                  </div>
                  <span className="os-kpi shrink-0 font-semibold text-[#F8FAFC]">
                    {formatExactCents(item.lineTotalCents)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-2 flex items-center justify-between border-t border-white/[0.08] pt-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA]">
                Receipt Total (Integer Cents)
              </span>
              <span className="os-kpi text-sm font-bold text-[#F8FAFC]">
                {formatExactCents(receiptTotalCents)}
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-[10px]">
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-[#A1A1AA]">Receiving Dock</p>
                <p className="mt-0.5 font-medium text-[#D4D4D8]">Shop Bay 2</p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-[#A1A1AA]">Target Job</p>
                <p className="mt-0.5 font-mono font-medium text-[#D4D4D8]">
                  {state.activeJob.jobId}
                </p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-[#A1A1AA]">Match Policy</p>
                <p className="mt-0.5 font-medium text-[#D4D4D8]">3-Way · Cents</p>
              </div>
              <div>
                <p className="font-mono uppercase tracking-[0.1em] text-[#A1A1AA]">Status</p>
                <p
                  className={`mt-0.5 font-medium ${
                    state.captured ? 'text-[#5EEAD4]' : 'text-[#FDE68A]'
                  }`}
                >
                  {state.captured ? 'Posted' : 'Verified PO'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCapture}
                disabled={state.captured}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                  state.captured
                    ? 'os-pill-teal cursor-not-allowed'
                    : 'os-cta-primary'
                }`}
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
                className="os-well inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-[#D4D4D8] transition hover:border-white/20 hover:text-[#F8FAFC]"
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
          <div className="os-well overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.04] px-4 py-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8FAFC]">
                <PackagePlus className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
                Inventory Control Records
              </span>
              <span className="font-mono text-[10px] text-[#A1A1AA]">3 SKUs mapped</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                    <th className="px-4 py-2 font-medium">SKU / Item</th>
                    <th className="px-3 py-2 font-medium">Bin</th>
                    <th className="px-3 py-2 text-right font-medium">Unit Cost</th>
                    <th className="px-4 py-2 text-right font-medium">On Hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {state.inventory.map(record => {
                    const matched = state.lineItems.find(item => item.sku === record.sku)
                    return (
                      <tr key={record.sku}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#F8FAFC]">{record.name}</div>
                          <div className="font-mono text-[10px] text-[#A1A1AA]">{record.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[#D4D4D8]">
                          {record.bin}
                        </td>
                        <td className="os-kpi px-3 py-2.5 text-right text-[#D4D4D8]">
                          {formatExactCents(record.unitCostCents)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="os-kpi inline-flex items-center justify-end gap-1.5 font-semibold text-[#F8FAFC]">
                            <span>{record.onHand}</span>
                            {state.captured && matched ? (
                              <span className="os-pill-teal rounded px-1.5 py-0.5 text-[10px]">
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
          <div className="os-well rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FDBA74]">
                  Active Job Costing · {state.activeJob.jobId}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
                  {state.activeJob.jobName}
                </p>
              </div>
              <span className="os-kpi text-[11px] text-[#D4D4D8]">
                Budget {formatExactCents(state.activeJob.budgetCents)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5">
                <p className="font-mono text-[10px] uppercase text-[#A1A1AA]">Posted Material</p>
                <p className="os-kpi mt-1 text-sm font-bold text-[#F8FAFC]">
                  {formatExactCents(state.activeJob.postedMaterialCents)}
                </p>
                {state.captured ? (
                  <p className="os-kpi mt-0.5 text-[10px] text-[#5EEAD4]">
                    +{formatExactCents(state.lastReceiptTotalCents)} posted
                  </p>
                ) : null}
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5">
                <p className="font-mono text-[10px] uppercase text-[#A1A1AA]">Committed Labor</p>
                <p className="os-kpi mt-1 text-sm font-bold text-[#F8FAFC]">
                  {formatExactCents(state.activeJob.laborCommittedCents)}
                </p>
              </div>
              <div className="col-span-2 rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 sm:col-span-1">
                <p className="font-mono text-[10px] uppercase text-[#A1A1AA]">Budget Used</p>
                <p className="os-kpi mt-1 text-sm font-bold text-[#FDBA74]">
                  {utilizationPct}%
                </p>
              </div>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] via-[#38BDF8] to-[#F97316] transition-all duration-300"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>

            <p className="mt-3 font-mono text-[11px] leading-relaxed text-[#A1A1AA]">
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
