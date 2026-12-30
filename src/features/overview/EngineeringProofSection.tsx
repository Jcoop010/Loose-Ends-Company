import React from 'react'
import { ARCHITECTURE_ROWS, MARKET_POSITIONING_ROWS } from './overviewData'
import { LiveMcpConsole } from './LiveMcpConsole'

export function EngineeringProofSection(): React.ReactElement {
  return (
    <section
      id="proof"
      aria-labelledby="proof-heading"
      className="mx-auto max-w-7xl scroll-mt-28 px-4 py-16 sm:px-6 sm:py-20 lg:scroll-mt-20"
    >
      <div className="max-w-3xl">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#38BDF8]">
          03 · Live Engineering Proof
        </p>
        <h2
          id="proof-heading"
          className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-4xl"
        >
          Verifiable Infrastructure, Live Protocols &amp; Clear Positioning.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          Inspect the running protocol surface directly from this page, review the production
          architecture, and compare operational scope side by side.
        </p>
      </div>

      {/* Live MCP Console */}
      <div className="mt-8">
        <LiveMcpConsole />
      </div>

      {/* Production Architecture & Security Table */}
      <div className="overview-print-card mt-8 overflow-hidden rounded-2xl border border-[#1F2F4A] bg-[#0E1729]/95">
        <div className="border-b border-[#1F2F4A] bg-[#132038]/60 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-white">
            Production Architecture &amp; Security
          </h3>
        </div>
        <div className="divide-y divide-[#1F2F4A]">
          {ARCHITECTURE_ROWS.map(row => (
            <div
              key={row.layer}
              className="grid gap-2 px-5 py-4 sm:grid-cols-12 sm:items-start sm:gap-6"
            >
              <div className="sm:col-span-4">
                <p className="text-sm font-semibold text-white">{row.layer}</p>
                <span className="mt-1 inline-block rounded border border-[#1F2F4A] bg-[#070D19] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#38BDF8]">
                  {row.badge}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-300 sm:col-span-8">{row.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Market Positioning Table */}
      <div className="overview-print-card mt-8 overflow-hidden rounded-2xl border border-[#1F2F4A] bg-[#0E1729]/95">
        <div className="border-b border-[#1F2F4A] bg-[#132038]/60 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-white">Market Positioning Comparison</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#1F2F4A] bg-[#070D19] font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                <th className="w-[18%] px-5 py-3 font-semibold">Dimension</th>
                <th className="w-[26%] px-4 py-3 font-semibold">Legacy ERPs (SAP, Sage, NetSuite)</th>
                <th className="w-[26%] px-4 py-3 font-semibold">Field Apps (ServiceTitan, Jobber)</th>
                <th className="w-[30%] px-5 py-3 font-semibold text-[#F97316]">Loose Ends OS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2F4A]">
              {MARKET_POSITIONING_ROWS.map(row => (
                <tr key={row.dimension} className="align-top">
                  <td className="px-5 py-3.5 font-semibold text-white">{row.dimension}</td>
                  <td className="px-4 py-3.5 text-slate-400">{row.legacyErp}</td>
                  <td className="px-4 py-3.5 text-slate-400">{row.fieldApps}</td>
                  <td className="bg-[#EA580C]/[0.06] px-5 py-3.5 font-medium text-slate-100">
                    {row.looseEndsOs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
