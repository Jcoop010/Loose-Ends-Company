import React from 'react'
import { SiteFooter } from '../components/layout/SiteFooter'
import { usePageMeta } from '../lib/usePageMeta'
import { AutonomyUndoModule } from '../features/overview/AutonomyUndoModule'
import { CommercialLaunchpadSection } from '../features/overview/CommercialLaunchpadSection'
import { EngineeringProofSection } from '../features/overview/EngineeringProofSection'
import { HERO_KPIS } from '../features/overview/overviewData'
import { OverviewTopBar } from '../features/overview/OverviewTopBar'
import { SingleDatabaseCoreCanvas } from '../features/overview/SingleDatabaseCoreCanvas'
import { SnapRouteModule } from '../features/overview/SnapRouteModule'
import { TcoCalculatorModule } from '../features/overview/TcoCalculatorModule'

const PAGE_TITLE = 'Loose Ends OS — Interactive Executive Overview'
const PAGE_DESCRIPTION =
  'Unified, single-database business operations OS consolidating field capture, purchasing, inventory control, quoting, live job costing, client portals, CRM, and billing.'

export function OverviewPage(): React.ReactElement {
  usePageMeta(PAGE_TITLE, PAGE_DESCRIPTION)

  return (
    <div className="overview-page min-h-screen overflow-x-clip bg-[#070D19] text-slate-100">
      {/* Subtle architectural backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 opacity-70 print:hidden"
        style={{
          background:
            'radial-gradient(60% 42% at 22% 0%, rgba(56, 189, 248, 0.08) 0%, rgba(7, 13, 25, 0) 65%), radial-gradient(50% 38% at 88% 8%, rgba(234, 88, 12, 0.09) 0%, rgba(7, 13, 25, 0) 65%)',
        }}
      />

      {/* Print-only executive masthead */}
      <div className="hidden border-b border-slate-300 px-6 py-4 print:block">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-slate-700">
          Loose Ends OS — Executive Product Briefing
        </p>
        <p className="mt-1 text-xs text-slate-600">
          https://www.looseendsos.app/overview · Single-Database Business Operations OS
        </p>
      </div>

      <OverviewTopBar />

      <main>
        {/* ACT 1 — Single-Database Core (Hero) */}
        <section
          id="architecture"
          aria-labelledby="overview-hero-heading"
          className="mx-auto max-w-7xl scroll-mt-28 px-4 pb-16 pt-10 sm:px-6 sm:pb-20 sm:pt-14 lg:scroll-mt-20"
        >
          <div className="max-w-4xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F97316]">
              01 · Single-Database Architecture
            </p>
            <h1
              id="overview-hero-heading"
              className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.06]"
            >
              One Operating System for Every Core Business Process.
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Loose Ends OS is a unified, single-database business operations OS consolidating
              field capture, purchasing, inventory control, quoting, live job costing, client
              portals, CRM, and billing—built from hands-on operations experience across SAP, IFS,
              Sage 100, Zoho Books, and QuickBooks.
            </p>
          </div>

          <SingleDatabaseCoreCanvas />

          {/* 4 Crisp KPI Blocks */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {HERO_KPIS.map(kpi => (
              <div
                key={kpi.value}
                className="overview-print-card rounded-xl border border-[#1F2F4A] bg-[#0E1729]/95 p-4 sm:p-5"
              >
                <p
                  className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${
                    kpi.accent === 'orange'
                      ? 'text-[#F97316]'
                      : kpi.accent === 'cyan'
                        ? 'text-[#38BDF8]'
                        : 'text-white'
                  }`}
                >
                  {kpi.value}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-white">{kpi.label}</p>
                <p className="mt-0.5 text-xs text-slate-400">{kpi.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6" aria-hidden="true">
          <div className="h-px w-full bg-[#1F2F4A]" />
        </div>

        {/* ACT 2 — Touch-to-Believe Interactive Modules */}
        <section
          id="modules"
          aria-labelledby="modules-heading"
          className="mx-auto max-w-7xl scroll-mt-28 px-4 py-16 sm:px-6 sm:py-20 lg:scroll-mt-20"
        >
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#38BDF8]">
              02 · Interactive Modules
            </p>
            <h2
              id="modules-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-4xl"
            >
              Inspect the Workflows{' '}
              <span className="whitespace-nowrap">Directly—Not</span> Slide Promises.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Test three core mechanisms live in your browser: field-to-ledger capture,
              policy-capped autonomy with instant rollback, and flat-rate licensing economics.
            </p>
          </div>

          <div className="mt-8 space-y-6">
            <SnapRouteModule />
            <AutonomyUndoModule />
            <TcoCalculatorModule />
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6" aria-hidden="true">
          <div className="h-px w-full bg-[#1F2F4A]" />
        </div>

        {/* ACT 3 — Live Engineering & Protocol Verification */}
        <EngineeringProofSection />

        <div className="mx-auto max-w-7xl px-4 sm:px-6" aria-hidden="true">
          <div className="h-px w-full bg-[#1F2F4A]" />
        </div>

        {/* ACT 4 — Commercial Model & Live Surface Launchpad */}
        <CommercialLaunchpadSection />
      </main>

      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  )
}
