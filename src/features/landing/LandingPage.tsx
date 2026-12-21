import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  FileSignature,
  LayoutDashboard,
  Lock,
  Menu,
  ReceiptText,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/ui/SiteFooter'
import { STRIPE_CHECKOUT_LINKS } from '../../lib/pricing'
import { FaqSection } from './FaqSection'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'
import { TradeMarginLeakSimulator } from './TradeMarginLeakSimulator'

const HERO_HEADLINE = 'Prove it before you switch.'

const LEAK_LEDGER = [
  {
    code: 'LE-01',
    title: 'Accepted quote, never invoiced',
    where: 'Jobber / Housecall Pro → QuickBooks',
    signal: 'Estimate accepted · 0 invoice rows',
  },
  {
    code: 'LE-02',
    title: 'Completed job, no invoice',
    where: 'Field app → office handoff',
    signal: 'Job closed · nothing billed',
  },
  {
    code: 'LE-03',
    title: 'Change order approved off-platform',
    where: 'Text or paper → nowhere',
    signal: 'Extra work · no line item',
  },
  {
    code: 'LE-04',
    title: 'Overdue receivable, no follow-up',
    where: 'QuickBooks AR aging',
    signal: 'Invoice past due · no next step',
  },
] as const

const CAPABILITIES = [
  {
    key: 'command',
    title: 'Command Center',
    body: "One screen for today's jobs, money, and exceptions. See what is leaking before it becomes a quiet loss at month end.",
    signal: 'Daily cash + exception radar',
    icon: LayoutDashboard,
    span: 'sm:col-span-2 lg:col-span-3',
  },
  {
    key: 'crm',
    title: 'CRM & Pipeline',
    body: 'Every lead, estimate, and follow-up in one queue. No deal goes cold because it lived in a text thread.',
    signal: 'Leads → estimates → reminders',
    icon: Users,
    span: 'sm:col-span-2 lg:col-span-3',
  },
  {
    key: 'quotes',
    title: 'Quotes & E-Sign',
    body: 'Send a quote, get it signed, keep the paper trail attached to the job.',
    signal: 'Signed proof on file',
    icon: FileSignature,
    span: 'lg:col-span-2',
  },
  {
    key: 'invoices',
    title: 'Invoices & AR',
    body: 'Invoice the job, chase the balance, and see exactly what is past due.',
    signal: 'AR aging with next step',
    icon: ReceiptText,
    span: 'lg:col-span-2',
  },
  {
    key: 'ledger',
    title: 'Agent Ledger',
    body: 'Every automated action is written down and reversible with 1-Click Undo. Nothing goes to a customer without your say-so.',
    signal: 'Append-only · owner approval',
    icon: BookOpenCheck,
    span: 'lg:col-span-2',
  },
] as const

const COMPARISON_ROWS = [
  {
    leak: 'Accepted quote never becomes an invoice',
    without: 'Jobber / Housecall Pro shows done. QuickBooks shows nothing.',
    with: 'Loose Ends reconciles both and queues the missing invoice.',
  },
  {
    leak: 'Change order approved by text',
    without: 'The extra work lives in a phone thread.',
    with: 'Captured as a line item before the job closes.',
  },
  {
    leak: 'Overdue receivable with no next step',
    without: 'Aging report, then silence.',
    with: 'A ranked follow-up queue with owner approval.',
  },
] as const

const FLAGSHIP_BUILDS = [
  {
    name: 'Mondo Building & Excavating',
    url: 'https://mondo-building.vercel.app',
    tag: '5-Division 3D CAD & Live Bid Engine',
    place: 'Mid-Ohio Valley',
  },
  {
    name: '3D Construction, LLC',
    url: 'https://3d-construction-two.vercel.app',
    tag: '3D Metal Building & 800A Electrical Configurator',
    place: 'Mid-Ohio Valley',
  },
  {
    name: 'J.C. Bosley Construction',
    url: 'https://jc-bosley.vercel.app',
    tag: '1956 Heavy-Iron 3D Crane & Earthwork Platform',
    place: 'Mid-Ohio Valley',
  },
  {
    name: 'North End Tavern & Brewery',
    url: 'https://net-brewery.vercel.app',
    tag: '1899 Heritage Brewhouse & Events Site',
    place: 'Parkersburg, WV',
  },
] as const

const GUARANTEE = '$500+ in real, collectable leaks in 48 hours or $0.'

function SectionLabel({
  children,
  tone = 'orange',
}: {
  children: React.ReactNode
  tone?: 'orange' | 'emerald' | 'cyan'
}): React.ReactElement {
  const color =
    tone === 'orange' ? 'text-[#FB923C]' : tone === 'emerald' ? 'text-[#34D399]' : 'text-[#38BDF8]'
  return (
    <p className={`fd-eyebrow flex items-center gap-2.5 ${color}`}>
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-current" />
      {children}
    </p>
  )
}

export function LandingPage(): React.ReactElement {
  const { navigate } = useAppRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const closeMenu = () => setMobileMenuOpen(false)
  const go = (path: string) => {
    closeMenu()
    navigate(path)
  }

  return (
    <div className="fd-root min-h-screen">
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[rgba(148,163,184,0.16)] bg-[#070D19]/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8">
          <button
            type="button"
            onClick={() => go('/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={44} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={34} />
            </span>
          </button>

          <nav
            aria-label="Public navigation"
            className="fd-eyebrow hidden items-center gap-7 whitespace-nowrap text-[#CBD5E1] lg:flex"
          >
            <a href="#ledger" className="transition-colors hover:text-white">
              Leak ledger
            </a>
            <a href="#architecture" className="transition-colors hover:text-white">
              Architecture
            </a>
            <a href="#pricing" className="transition-colors hover:text-white">
              Pricing
            </a>
            <button type="button" onClick={() => navigate('/work')} className="transition-colors hover:text-white">
              Work
            </button>
            <button type="button" onClick={() => navigate('/demo')} className="transition-colors hover:text-white">
              Demo
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="fd-mono hidden text-[11px] font-medium uppercase tracking-[0.12em] text-[#CBD5E1] transition hover:text-white md:inline-flex"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => navigate('/check')}
              className="fd-btn fd-btn-primary !min-h-[40px] px-3 text-xs sm:px-4 sm:text-sm"
            >
              <span className="hidden sm:inline">Run free check</span>
              <span className="sm:hidden">Free check</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              className="inline-flex h-10 w-10 items-center justify-center border border-white/15 text-[#CBD5E1] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div id="mobile-nav" className="border-t border-white/10 bg-[#070D19] px-4 py-4 lg:hidden">
            <div className="flex flex-col text-[13px] font-medium text-[#CBD5E1]">
              {[
                ['Leak ledger', '#ledger'],
                ['Architecture', '#architecture'],
                ['Pricing', '#pricing'],
              ].map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  className="border-b border-white/[0.06] px-1 py-3 hover:text-white"
                >
                  {label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => go('/work')}
                className="border-b border-white/[0.06] px-1 py-3 text-left hover:text-white"
              >
                Work
              </button>
              <button
                type="button"
                onClick={() => go('/demo')}
                className="border-b border-white/[0.06] px-1 py-3 text-left hover:text-white"
              >
                Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  closeMenu()
                  navigate('/calculator')
                }}
                className="border-b border-white/[0.06] px-1 py-3 text-left hover:text-white"
              >
                Leak calculator
              </button>
              <button type="button" onClick={() => go('/dashboard')} className="px-1 py-3 text-left hover:text-white">
                Sign in
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="landing-main">
        {/* Hero: 45 / 55 command deck */}
        <section className="fd-grain fd-grid-field border-b border-[rgba(148,163,184,0.16)] bg-[#070D19]">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
            <div className="grid items-center gap-8 py-8 sm:py-10 lg:grid-cols-[45fr_55fr] lg:gap-10">
              <div>
                <p className="fd-eyebrow flex items-center gap-2.5 text-[#FB923C]">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#EA580C]" />
                  Read-only revenue leak audit · zero migration
                </p>
                <h1 className="fd-display mt-4 text-[clamp(2.5rem,4.5vw,3.75rem)] text-[#F8FAFC]">
                  {HERO_HEADLINE}
                </h1>
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#CBD5E1] sm:text-base">
                  Check your QuickBooks or field-service CSV in your browser in 60 seconds. No migration,
                  no bank login, and nothing sent without your approval.
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button type="button" onClick={() => navigate('/check')} className="fd-btn fd-btn-primary">
                    Run Free CSV Check
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  <a href="#architecture" className="fd-btn fd-btn-ghost-paper">
                    See How It Works
                  </a>
                </div>
                <ul className="fd-mono mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.1em] text-[#94A3B8]">
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" aria-hidden="true" /> 100% Browser-Local
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" aria-hidden="true" /> No Bank Login
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#10B981]" /> Approval Before Action
                  </li>
                </ul>
              </div>

              <div className="min-w-0">
                <TradeMarginLeakSimulator />
              </div>
            </div>
          </div>
        </section>

        <div className="border-b border-[rgba(148,163,184,0.16)] bg-[#0A1220]">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span className="fd-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">
              Field system → books
            </span>
            <p className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#CBD5E1] sm:text-[11px]">
              Jobber · Housecall Pro · ServiceTitan · Gusto <span className="text-[#EA580C]">→</span> QuickBooks
            </p>
          </div>
        </div>

        {/* Leak ledger */}
        <section id="ledger" className="border-b border-[rgba(148,163,184,0.16)] bg-[#0A1220]">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8 sm:py-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <SectionLabel>The leak ledger</SectionLabel>
                <h2 className="fd-display mt-4 text-[clamp(2rem,4vw,3.25rem)] text-[#F8FAFC]">
                  Four places the money goes missing.
                </h2>
                <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#CBD5E1]">
                  None of them show up as a red number in QuickBooks. They show up as a quiet gap
                  between what the field sold and what the office billed.
                </p>
                <button type="button" onClick={() => navigate('/check')} className="fd-btn fd-btn-navy mt-7">
                  Check my export
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="lg:col-span-7">
                <div className="fd-plate">
                  <div className="fd-mono flex items-center justify-between border-b border-[rgba(148,163,184,0.16)] px-4 py-2.5 text-[10px] uppercase tracking-[0.16em] text-[#94A3B8]">
                    <span>Leak register</span>
                    <span>Where it hides</span>
                  </div>
                  {LEAK_LEDGER.map((item, index) => (
                    <div
                      key={item.code}
                      className={`grid gap-2 px-4 py-4 sm:grid-cols-12 sm:items-center sm:gap-4 ${
                        index > 0 ? 'border-t border-[rgba(148,163,184,0.16)]' : ''
                      }`}
                    >
                      <span className="fd-mono text-[10px] tracking-[0.12em] text-[#FB923C] sm:col-span-2">
                        {item.code}
                      </span>
                      <div className="sm:col-span-6">
                        <p className="text-[15px] font-bold leading-snug text-[#F8FAFC]">{item.title}</p>
                        <p className="fd-mono mt-0.5 text-[10px] uppercase tracking-[0.08em] text-[#94A3B8]">
                          {item.signal}
                        </p>
                      </div>
                      <p className="text-[13px] text-[#94A3B8] sm:col-span-4 sm:text-right">{item.where}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture bento + comparison */}
        <span id="how" aria-hidden="true" />
        <section id="architecture" className="border-b border-[rgba(148,163,184,0.16)] bg-[#070D19]">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8 sm:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <SectionLabel tone="cyan">What it does</SectionLabel>
                <h2 className="fd-display mt-4 text-[clamp(2rem,4vw,3.25rem)] text-[#F8FAFC]">
                  Five systems. One control room.
                </h2>
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#CBD5E1]">
                  Keep QuickBooks for the books. Loose Ends runs the work around it - the queue,
                  the approvals, and the proof of what was recovered.
                </p>
              </div>
              <a
                href="#pricing"
                className="fd-mono inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#38BDF8] hover:text-white"
              >
                See the price sheet <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              {CAPABILITIES.map((item, index) => {
                const Icon = item.icon
                return (
                  <article
                    key={item.key}
                    className={`fd-plate fd-card-hover relative flex flex-col p-5 ${item.span}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="fd-mono text-[10px] tracking-[0.14em] text-[#94A3B8]">
                        CAP-{String(index + 1).padStart(2, '0')}
                      </span>
                      <Icon className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-[17px] font-bold tracking-tight text-[#F8FAFC]">{item.title}</h3>
                    <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-[#CBD5E1]">{item.body}</p>
                    <p className="fd-mono mt-4 border-t border-[rgba(148,163,184,0.16)] pt-3 text-[9px] uppercase tracking-[0.12em] text-[#94A3B8]">
                      {item.signal}
                    </p>
                  </article>
                )
              })}
            </div>

            <div id="comparison" className="mt-8">
              <div className="fd-plate">
                <div className="fd-mono grid grid-cols-12 gap-4 border-b border-[rgba(148,163,184,0.16)] px-4 py-2.5 text-[9px] uppercase tracking-[0.16em] text-[#94A3B8] sm:px-5">
                  <span className="col-span-5 sm:col-span-3">The gap</span>
                  <span className="hidden sm:col-span-4 sm:block">Without Loose Ends</span>
                  <span className="col-span-7 sm:col-span-5">With Loose Ends</span>
                </div>
                {COMPARISON_ROWS.map((row, index) => (
                  <div
                    key={row.leak}
                    className={`grid grid-cols-12 gap-2 px-4 py-4 text-[13px] sm:gap-4 sm:px-5 ${
                      index > 0 ? 'border-t border-[rgba(148,163,184,0.16)]' : ''
                    }`}
                  >
                    <p className="col-span-5 font-bold leading-snug text-[#F8FAFC] sm:col-span-3">{row.leak}</p>
                    <p className="hidden text-[#94A3B8] sm:col-span-4 sm:block">{row.without}</p>
                    <p className="col-span-7 text-[#CBD5E1] sm:col-span-5">
                      <span className="mr-1.5 inline-block h-1.5 w-1.5 bg-[#10B981] align-middle" aria-hidden="true" />
                      {row.with}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Front-door + back-office proof strip */}
        <section aria-labelledby="proof-strip-heading" className="border-b border-[rgba(148,163,184,0.16)] bg-[#0A1220]">
          <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8 sm:py-14">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <SectionLabel tone="emerald">Built by Loose Ends Co. · Parkersburg, WV</SectionLabel>
                <h2 id="proof-strip-heading" className="fd-display mt-3 text-[clamp(1.6rem,3vw,2.4rem)] text-[#F8FAFC]">
                  The website up front. The books behind it.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/work')}
                className="fd-mono inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FB923C] transition hover:text-[#FDBA74] sm:justify-end"
              >
                View all 10 custom builds
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FLAGSHIP_BUILDS.map((build, index) => (
                <a
                  key={build.name}
                  href={build.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fd-plate fd-card-hover group flex flex-col p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="fd-mono text-[9px] tracking-[0.14em] text-[#94A3B8]">
                      BUILD-{String(index + 1).padStart(2, '0')}
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[#94A3B8] transition group-hover:text-[#EA580C]"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 text-[14px] font-bold leading-snug text-[#F8FAFC]">{build.name}</h3>
                  <p className="mt-1.5 flex-1 text-[12px] leading-relaxed text-[#CBD5E1]">{build.tag}</p>
                  <p className="fd-mono mt-3 border-t border-[rgba(148,163,184,0.16)] pt-2 text-[9px] uppercase tracking-[0.1em] text-[#94A3B8]">
                    {build.place}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing: three lanes + partner banner */}
        <section id="pricing" className="border-b border-[rgba(148,163,184,0.16)] bg-[#070D19]">
          <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8 sm:py-20">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <SectionLabel>Price sheet · USD</SectionLabel>
                <h2 className="fd-display mt-4 text-[clamp(2rem,4vw,3.25rem)] text-[#F8FAFC]">
                  Three ways in. No seats to count.
                </h2>
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#CBD5E1]">
                  Start with the free browser check. Subscribe when the OS earns its keep. Hand the
                  audit to us when you want the queue worked for you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="fd-mono text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8] hover:text-[#F8FAFC] sm:text-right"
              >
                Already a customer? Sign in →
              </button>
            </div>

            <div className="mt-9 grid gap-4 lg:grid-cols-3">
              {/* Lane 1: free */}
              <article className="fd-plate flex flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">Lane 01</span>
                  <span className="fd-pill !text-[9px] text-[#CBD5E1]">Self-serve</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">Instant Browser Check</h3>
                <p className="fd-mono mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC]">
                  $0
                  <span className="ml-1 text-[11px] font-medium text-[#94A3B8]">no login</span>
                </p>
                <p className="mt-3 flex-1 text-[13px] leading-relaxed text-[#CBD5E1]">
                  Self-serve read-only CSV scan on /check. Runs in your browser - no upload, no OAuth,
                  no bank login.
                </p>
                <a href="/check" className="fd-btn fd-btn-ghost-paper mt-5 !min-h-[42px] text-sm">
                  Run Free Check
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </article>

              {/* Lane 2: OS */}
              <article className="relative flex flex-col border border-[#EA580C]/45 bg-[#111C2E] p-5 shadow-[0_0_0_1px_rgba(234,88,12,0.12),0_30px_60px_-40px_rgba(234,88,12,0.45)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#FB923C]">Lane 02</span>
                  <span className="fd-pill fd-pill-orange !text-[9px]">Most popular</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">Single Shop OS</h3>
                <p className="fd-mono mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC]">
                  $199
                  <span className="ml-1 text-[11px] font-medium text-[#94A3B8]">/mo · unlimited seats</span>
                </p>
                <p className="fd-mono mt-1 text-[10px] uppercase tracking-[0.1em] text-[#38BDF8]">
                  or $999/yr Founding 10
                </p>
                <ul className="mt-3 flex-1 space-y-1.5 text-[13px] leading-relaxed text-[#CBD5E1]">
                  {['Unlimited seats', 'Live job costing', 'Exception radar', 'Approval queue'].map(feature => (
                    <li key={feature} className="flex items-center gap-2">
                      <span aria-hidden="true" className="inline-block h-1 w-1 bg-[#10B981]" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-2 text-[11px] leading-snug text-[#BAE6FD]">
                  Website Care + OS Bundle available ($498/mo)
                </div>
                <div className="mt-3 grid gap-2">
                  <a
                    href={STRIPE_CHECKOUT_LINKS.annual}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fd-btn fd-btn-primary !min-h-[42px] text-sm"
                  >
                    Founding 10 annual checkout
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <a
                    href="#audit"
                    className="fd-mono text-center text-[10px] font-semibold uppercase tracking-[0.1em] text-[#CBD5E1] underline underline-offset-4 hover:text-white"
                  >
                    or start with an audit
                  </a>
                </div>
              </article>

              {/* Lane 3: done-for-you */}
              <article className="fd-plate flex flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">Lane 03</span>
                  <span className="fd-pill !text-[9px] text-[#CBD5E1]">Hands-on</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#F8FAFC]">Done-For-You 48-Hr Recovery Sprint</h3>
                <p className="fd-mono mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC]">
                  $1,500
                  <span className="ml-1 text-[11px] font-medium text-[#94A3B8]">one-time</span>
                </p>
                <p className="fd-mono mt-1 text-[10px] uppercase tracking-[0.1em] text-[#34D399]">
                  $249 48-Hr Pilot option
                </p>
                <p className="mt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
                  A hands-on read-only audit run by Justin Cooper. We surface what is collectable and
                  rank it by dollars - you approve every next step.
                </p>
                <p className="mt-3 border-l-2 border-[#10B981] pl-3 text-[12px] leading-relaxed text-[#D1FAE5]">
                  <strong className="font-bold">{GUARANTEE}</strong> Scoped to the hands-on audit only.
                </p>
                <div className="mt-4 grid gap-2">
                  <a
                    href={STRIPE_CHECKOUT_LINKS.shadowAudit}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fd-btn fd-btn-ghost-paper !min-h-[42px] text-sm"
                  >
                    Book the sprint
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <a
                    href="#audit"
                    className="fd-mono text-center text-[10px] font-semibold uppercase tracking-[0.1em] text-[#94A3B8] underline underline-offset-4 hover:text-white"
                  >
                    request the $249 pilot
                  </a>
                </div>
              </article>
            </div>

            {/* Partner banner */}
            <div className="mt-4 flex flex-col gap-4 border border-[#38BDF8]/30 bg-[#0A1220] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#38BDF8]">Partner strip</p>
                <p className="mt-1 text-[15px] font-bold text-[#F8FAFC]">Bookkeeping &amp; CPA Firm Partners</p>
                <p className="mt-0.5 text-[12px] text-[#CBD5E1]">
                  $499/mo · up to 15 trades clients · or 20% recurring revenue share
                </p>
              </div>
              <a
                href={STRIPE_CHECKOUT_LINKS.partner}
                target="_blank"
                rel="noopener noreferrer"
                className="fd-mono inline-flex shrink-0 items-center gap-1.5 border border-[#38BDF8]/50 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#38BDF8] transition hover:border-[#38BDF8] hover:bg-[#38BDF8]/10 hover:text-white"
              >
                Firm checkout
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-6 flex flex-col gap-3 border border-[rgba(148,163,184,0.32)] bg-[#111C2E] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[13px] leading-relaxed text-[#CBD5E1]">
                <strong className="font-bold text-[#F8FAFC]">The 48-hour guarantee.</strong> If the hands-on
                read-only audit does not surface $500+ in real, collectable leaks in 48 hours, you pay $0.
              </p>
              <a
                href="#audit"
                className="fd-mono shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FB923C] underline underline-offset-4 hover:text-white"
              >
                Get My Free 48-Hour Leak Audit
              </a>
            </div>
          </div>
        </section>

        <FaqSection />

        <section id="audit" className="border-t border-[rgba(148,163,184,0.16)] bg-[#0A1220]">
          <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <SectionLabel>The 48-hour read-only audit</SectionLabel>
              <h2 className="fd-display mt-4 text-[clamp(2rem,4vw,3.25rem)] text-[#F8FAFC]">
                Send the export. Get the ledger back.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#CBD5E1]">
                A human reads your anonymized export and returns a ranked list of what is recoverable,
                with the proof for each line. Live QuickBooks is never touched.
              </p>
              <ul className="mt-8 space-y-3 border-t border-[rgba(148,163,184,0.16)] pt-6 text-[13px] text-[#CBD5E1]">
                {['No payment taken on this form', 'No OAuth, no bank login', 'Deleted on request'].map(item => (
                  <li key={item} className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7">
              <PublicAuditLeadForm />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
