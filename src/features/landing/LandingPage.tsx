import React, { useState } from 'react'
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  Camera,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { FaqSection } from './FaqSection'
import { HeroCommandCenter } from './HeroCommandCenter'
import { LeakPaybackEstimator } from './LeakPaybackEstimator'
import { PricingSection } from './PricingSection'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'
import { Eyebrow, GrainOverlay, StudioGlow, TacticalPanel } from '../../components/ui/tactical'

const HERO_HEADLINE = 'Audit unbilled revenue before changing a single workflow.'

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
      'Every automated action is logged, reversible with 1-Click Undo, and held until you approve it. Nothing goes to a customer without explicit owner approval.',
  },
  {
    step: '06',
    title: 'Field Co-Pilot',
    icon: Camera,
    summary:
      'Walk the jobsite with camera + voice. Estimate lines, field notes, and change orders are staged for approval, never auto-sent.',
  },
] as const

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
    body: 'Drafts wait for you. Customer messages, money actions, and follow-ups do not leave the building without explicit owner approval.',
  },
] as const

const TRUST_STRIP = [
  'Read-only audit',
  'No bank login',
  'Browser-local /check',
  'Human approval gate',
  '1-Click Undo',
] as const

function SectionHeading({
  eyebrow,
  title,
  body,
  align = 'left',
}: {
  eyebrow: string
  title: string
  body?: string
  align?: 'left' | 'center'
}): React.ReactElement {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <Eyebrow className="tac-eyebrow-lg">{eyebrow}</Eyebrow>
      <h2 className="tac-display-sm mt-3 text-white">{title}</h2>
      {body ? <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">{body}</p> : null}
    </div>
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
    <div className="tac-canvas relative min-h-screen overflow-x-clip">
      <GrainOverlay />
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090E1A]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => go('/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={52} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={38} />
            </span>
          </button>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-6 text-[13px] font-medium text-slate-300 md:flex"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-[#0B1220] transition hover:bg-[#FB923C] sm:text-sm"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="hidden text-[13px] font-semibold text-slate-300 transition hover:text-white md:inline-flex"
            >
              Sign in
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div id="mobile-nav" className="border-t border-white/10 bg-[#090E1A] px-4 py-4 md:hidden">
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
              <button type="button" onClick={() => go('/field-copilot')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Field Co-Pilot
              </button>
              <button type="button" onClick={() => go('/dashboard')} className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                Sign in
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="landing-main" className="relative z-10">
        <section className="relative overflow-hidden border-b border-white/10">
          <StudioGlow />
          <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-20">
            <div className="lg:col-span-7">
              <Eyebrow className="tac-eyebrow-lg text-[#FF9F7A]">Read-only revenue leak audit</Eyebrow>
              <h1 className="tac-display mt-4 max-w-3xl text-white">{HERO_HEADLINE}</h1>
              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                Find unbilled completed jobs, missed change orders, overdue invoices, and vendor
                creep across QuickBooks and your field-service export. No migration. No bank login.
                Your live books stay untouched.
              </p>

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate('/check')}
                  className="exec-btn-primary !text-sm"
                >
                  Run Free Check
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-white/[0.06]"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  See the demo
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/field-copilot')}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#F97316]/30 bg-[#F97316]/[0.08] px-5 py-3 text-sm font-semibold text-[#FFB089] transition hover:bg-[#F97316]/15 hover:text-white"
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Open Field Co-Pilot
                </button>
              </div>

              <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
                Free browser-local CSV check · No login · Built for trades owners and bookkeepers
              </p>

              <dl className="mt-7 grid max-w-lg grid-cols-3 gap-2 border-t border-white/10 pt-5">
                {[
                  { label: 'CSV rows', value: '50k cap' },
                  { label: 'Server uploads', value: '0' },
                  { label: 'Autonomous writes', value: '0' },
                ].map(stat => (
                  <div key={stat.label}>
                    <dt className="tac-eyebrow">{stat.label}</dt>
                    <dd className="mt-1 text-lg font-bold text-white tabular-nums">{stat.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-5">
              <HeroCommandCenter />
            </div>
          </div>
        </section>

        <div className="border-b border-white/10 bg-[#0B1220]/80">
          <ul className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3.5 text-[11px] font-medium text-slate-400 sm:px-6">
            {TRUST_STRIP.map(item => (
              <li key={item} className="inline-flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <section id="architecture" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="WHAT IT DOES"
              title="One place for the handoff between the field and the books."
              body="When a job is finished or a quote is signed, Loose Ends stages the next step and waits for your approval."
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFB089] underline underline-offset-4 hover:text-white"
              >
                Open the live demo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/calculator')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 underline underline-offset-4 hover:text-white"
              >
                Estimate your leaks
              </button>
            </div>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {FIVE_PILLARS.map(pillar => {
              const Icon = pillar.icon
              return (
                <TacticalPanel key={pillar.step} className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F97316]/25 bg-[#F97316]/10 text-[#FF9F7A]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[10px] font-bold text-slate-600 tabular-nums">
                      {pillar.step}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-white">{pillar.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pillar.summary}</p>
                </TacticalPanel>
              )
            })}
          </div>
        </section>

        <section id="comparison" className="border-y border-white/10 bg-[#0B1220]/60">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <SectionHeading
              eyebrow="WHY IT WORKS"
              title="Keep QuickBooks. Add the layer it does not do."
              body="No migration, no bank connection, and no autonomous writes."
            />
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {WHY_ITEMS.map((item, index) => (
                <TacticalPanel key={item.title} className="p-5">
                  <span className="tac-eyebrow">{`0${index + 1}`}</span>
                  <h3 className="mt-2 text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.body}</p>
                </TacticalPanel>
              ))}
            </div>
          </div>
        </section>

        <section id="estimator" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <LeakPaybackEstimator />
        </section>

        <section id="pricing" className="border-y border-white/10 bg-[#0B1220]/60">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading
                eyebrow="PRICING"
                title="Three ways in. One flat plan for the shop."
                body="Start with the free read-only check. The Core Plan is $199/mo with unlimited seats. Firms and busy shops take the partner path."
              />
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="text-left text-xs font-semibold text-slate-400 hover:text-white sm:text-right"
              >
                Already a customer? Sign in →
              </button>
            </div>

            <div className="mt-8">
              <PricingSection />
            </div>

            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.07] px-4 py-4 text-xs leading-relaxed text-emerald-100 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p>
                <strong className="font-bold">$500+ in 48 hours or $0.</strong> If the read-only
                audit does not surface $500+ in real, collectable leaks in 48 hours, you pay
                nothing.
              </p>
              <a
                href="#audit"
                className="shrink-0 font-bold text-emerald-200 underline underline-offset-4 hover:text-white"
              >
                Request a 48-Hour Read-Only Diagnostic
              </a>
            </div>
          </div>
        </section>

        <FaqSection />

        <section id="audit" className="relative overflow-hidden border-t border-white/10">
          <StudioGlow className="opacity-60" />
          <div className="relative mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
            <SectionHeading
              align="center"
              eyebrow="48-HOUR READ-ONLY AUDIT"
              title="Bring one export. Leave with the leaks."
              body="Attach an optional anonymized CSV (sent over encrypted HTTPS for manual review) — or use /check for 100% browser-local scanning."
            />
            <div className="mt-8">
              <PublicAuditLeadForm />
            </div>
            <p className="mx-auto mt-4 max-w-xl text-center text-[10px] leading-relaxed text-slate-500">
              Data boundary: /check runs 100% in your browser and never leaves the device. The
              optional CSV on this audit form is submitted over encrypted HTTPS for manual review
              and deleted on request.
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
