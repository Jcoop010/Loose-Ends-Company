import React, { useState } from 'react'
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { PRICING_OFFERS } from '../../lib/pricing'
import { FaqSection } from './FaqSection'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'

const HERO_HEADLINE = 'Prove it before you switch.'

const FIVE_PILLARS = [
  {
    step: '01',
    title: 'Command Center',
    icon: LayoutDashboard,
    summary:
      'See overdue invoices, unbilled completed jobs, stalled quotes, and open commitments in one plain-English view.',
  },
  {
    step: '02',
    title: 'CRM & Pipeline',
    icon: FileSpreadsheet,
    summary:
      'Keep customer history, qualified leads, quote revisions, and follow-up drafts in one place.',
  },
  {
    step: '03',
    title: 'Quotes & E-Sign',
    icon: ShieldCheck,
    summary:
      'Send an itemized quote link. When the customer signs on their phone, the invoice is staged for your review.',
  },
  {
    step: '04',
    title: 'Invoices & AR',
    icon: CalendarClock,
    summary:
      'See billed, collected, and overdue money together, with collection reminders that wait for your approval.',
  },
  {
    step: '05',
    title: 'Agent Ledger',
    icon: Boxes,
    summary:
      'Every automated action is logged, reversible with 1-Click Undo, and held until you approve it. Nothing goes to a customer without your say-so.',
  },
]

const WHY_ITEMS = [
  {
    title: 'Read-only first',
    body: 'You export a CSV. Loose Ends reads it. Live QuickBooks is never changed, and no bank login is required.',
  },
  {
    title: 'No migration',
    body: 'Keep your accounting system and your CPA. Start with one export and see the leaks before you switch anything.',
  },
  {
    title: 'Approval before action',
    body: 'Drafts wait for you. Customer messages, money actions, and follow-ups do not leave the building without your say-so.',
  },
]

// Matches SAMPLE_CONTRACTOR_THREE_COL_CSV in InstantLeakCheckPage.tsx.
// Keep these rows in sync with the /check sample dataset.
const SAMPLE_AUDIT_ROWS = [
  { rank: 2, category: 'Unbilled Accepted Quote', amount: '$3,120' },
  { rank: 3, category: 'Overdue Receivable', amount: '$2,450' },
  { rank: 4, category: 'Unbilled Accepted Quote', amount: '$1,890' },
] as const

export function LandingPage(): React.ReactElement {
  const { navigate } = useAppRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const closeMenu = () => setMobileMenuOpen(false)
  const go = (path: string) => {
    closeMenu()
    navigate(path)
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0A1628]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => go('/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={56} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={40} />
            </span>
          </button>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-6 text-sm font-medium text-slate-200 md:flex"
          >
            <a href="#architecture" className="transition-colors hover:text-white">
              What it does
            </a>
            <a href="#pricing" className="transition-colors hover:text-white">
              Pricing
            </a>
            <button type="button" onClick={() => navigate('/demo')} className="transition-colors hover:text-white">
              Demo
            </button>
            <button type="button" onClick={() => navigate('/check')} className="transition-colors hover:text-white">
              Free check
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/check')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#C2410C] sm:text-sm"
            >
              Run Free Check
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="hidden text-sm font-semibold text-slate-300 transition hover:text-white md:inline-flex"
            >
              Sign in
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div id="mobile-nav" className="border-t border-slate-800 bg-[#0A1628] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1 text-sm font-medium text-slate-200">
              <a href="#architecture" onClick={closeMenu} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                What it does
              </a>
              <a href="#pricing" onClick={closeMenu} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Pricing
              </a>
              <button type="button" onClick={() => go('/demo')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Demo
              </button>
              <button type="button" onClick={() => go('/check')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Free check
              </button>
              <button type="button" onClick={() => go('/calculator')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Leak calculator
              </button>
              <button type="button" onClick={() => go('/dashboard')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Sign in
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="landing-main">
        <section className="bg-[#0A1628] text-white">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-center lg:py-24">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF9F7A]">
                Read-only revenue leak audit
              </p>
              <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                {HERO_HEADLINE}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Find unbilled completed jobs, missed change orders, overdue invoices, and vendor
                creep across QuickBooks and your field-service export. No migration. No bank login.
                Your live books stay untouched.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => navigate('/check')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#C2410C] sm:text-base"
                >
                  Run Free Check
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-white/10 sm:text-base"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  See the demo
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Free browser-local CSV check · No login · Built for trades owners and bookkeepers
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0F172A] p-5 shadow-2xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                      Sample Leak Report
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">Read-Only CSV Check</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    READ-ONLY · ZERO MIGRATION
                  </span>
                </div>

                <div className="mt-6 border-y border-slate-800 py-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Flagged in sample
                  </p>
                  <p className="mt-2 text-4xl font-extrabold tracking-tight text-[#EA580C] tabular-nums">
                    $12,310
                  </p>
                  <p className="mt-1 text-sm text-slate-300">across 4 sample leaks</p>
                </div>

                <div className="mt-5 rounded-xl border border-[#EA580C]/40 bg-[#EA580C]/10 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF9F7A]">
                        #1 Top flagged item
                      </p>
                      <p className="mt-1 text-sm font-bold text-white">Unbilled Accepted Quote</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        Anonymized Record #1 · 0 matching invoice rows
                      </p>
                    </div>
                    <p className="shrink-0 text-xl font-extrabold text-[#EA580C] tabular-nums">$4,850</p>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {SAMPLE_AUDIT_ROWS.map(row => (
                    <div
                      key={row.rank}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-slate-500 tabular-nums">
                          #{row.rank}
                        </span>
                        <span className="min-w-0 text-xs font-medium text-slate-300">
                          {row.category}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-slate-200 tabular-nums">
                        {row.amount}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-2 border-t border-slate-800 pt-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
                  <span>Browser-local · Your live books stay untouched</span>
                  <button
                    type="button"
                    onClick={() => navigate('/check')}
                    className="text-left font-semibold text-[#FF9F7A] hover:text-white sm:text-right"
                  >
                    Open the free check →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="border-y border-slate-800 bg-[#0F172A]">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 text-xs font-medium text-slate-300 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Read-only audit
            </span>
            <span>No bank login</span>
            <span>Nothing sent without your approval</span>
          </div>
        </div>

        <section id="architecture" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C2410C]">What it does</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              One place for the handoff between the field and the books.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              When a job is finished or a quote is signed, Loose Ends stages the next step and
              waits for your approval.
            </p>
          </div>

          <div className="mt-10 grid gap-x-12 md:grid-cols-2">
            {FIVE_PILLARS.map(pillar => {
              const Icon = pillar.icon
              return (
                <div key={pillar.step} className="border-t border-slate-200 py-6">
                  <div className="flex items-start gap-4">
                    <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">{pillar.step}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                        <h3 className="text-base font-bold text-slate-950">{pillar.title}</h3>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{pillar.summary}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]"
            >
              Open the live demo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/calculator')}
              className="text-sm font-semibold text-slate-600 underline underline-offset-4 hover:text-slate-950"
            >
              Estimate your leaks
            </button>
          </div>
        </section>

        <section id="comparison" className="border-y border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C2410C]">Why it works</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Keep QuickBooks. Add the layer it does not do.
              </h2>
              <p className="mt-3 text-base text-slate-600">
                No migration, no bank connection, and no autonomous writes.
              </p>
            </div>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {WHY_ITEMS.map(item => (
                <div key={item.title}>
                  <h3 className="text-base font-bold text-slate-950">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C2410C]">Pricing</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                One flat plan for the shop. A partner path for the firm.
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Start with a free read-only audit. Upgrade only after you see the leaks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-left text-sm font-semibold text-slate-600 hover:text-slate-950 sm:text-right"
            >
              Already a customer? Sign in →
            </button>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {PRICING_OFFERS.map((offer, index) => (
              <div
                key={offer.key}
                className={`grid gap-3 px-5 py-5 sm:grid-cols-12 sm:items-center sm:px-6 ${
                  index > 0 ? 'border-t border-slate-200' : ''
                }`}
              >
                <div className="sm:col-span-4">
                  <p className="font-bold text-slate-950">{offer.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{offer.detail}</p>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-xl font-extrabold tabular-nums text-slate-950">
                    {offer.price}
                    <span className="text-sm font-semibold text-slate-500">{offer.cadence}</span>
                  </p>
                </div>
                <p className="text-sm text-slate-600 sm:col-span-3">{offer.bestFor}</p>
                <div className="sm:col-span-2 sm:text-right">
                  {offer.action.external ? (
                    <a
                      href={offer.action.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]"
                    >
                      {offer.action.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <a
                      href={offer.action.href}
                      className={
                        offer.primary
                          ? 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#C2410C]'
                          : 'inline-flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-slate-950'
                      }
                    >
                      {offer.action.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-950 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <strong>$500+ in 48 hours or $0.</strong> If the read-only audit does not surface
              $500+ in real, collectable leaks in 48 hours, you pay nothing.
            </p>
            <a href="#audit" className="font-semibold text-emerald-900 underline underline-offset-4">
              Get My Free 48-Hour Leak Audit
            </a>
          </div>
        </section>

        <FaqSection />

        <section id="audit" className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
            <PublicAuditLeadForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-[#0A1628] text-slate-400">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <BrandLogo variant="lockup" surface="dark" height={48} />
            <p className="text-center text-sm sm:text-left">
              Tie up your loose ends. · $199/mo Core Plan · Unlimited seats
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-slate-500">
            © {new Date().getFullYear()} Loose Ends OS. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
