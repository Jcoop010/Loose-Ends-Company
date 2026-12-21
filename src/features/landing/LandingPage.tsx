import React, { useRef, useState } from 'react'
import { ArrowRight, Menu, Play, ShieldCheck, X } from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { FaqSection } from './FaqSection'
import { HeroCommandCenter } from './HeroCommandCenter'
import { LivingOctopusBackdrop } from './LivingOctopusBackdrop'
import { LeakPaybackEstimator } from './LeakPaybackEstimator'
import { PricingSection } from './PricingSection'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'
import { ExecutiveLightBento, SpotlightDarkBand } from './LivingBento'
import { Eyebrow, GrainOverlay, StudioGlow, TacticalPanel } from '../../components/ui/tactical'

const HERO_HEADLINE = 'Audit unbilled revenue before changing a single workflow.'
const CONVERGENCE_HEADLINE = 'Find the revenue your ERP missed.'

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
  const [surgeSignal, setSurgeSignal] = useState(0)
  const closeMenu = () => setMobileMenuOpen(false)

  // Plain left-clicks become SPA navigation; modified clicks keep the native
  // href so Cmd/Ctrl-click, middle-click, and Copy Link still work.
  const handleLink = (event: React.MouseEvent<HTMLAnchorElement>, href: string): void => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    closeMenu()
    navigate(href)
  }

  // Cursor telemetry writes CSS variables directly (no React re-render).
  // Touch/pen pointers and reduced-motion users never get the reveal.
  const heroRef = useRef<HTMLElement | null>(null)
  const handleHeroPointer = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'mouse') return
    const node = heroRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    node.style.setProperty('--hero-x', `${event.clientX - rect.left}px`)
    node.style.setProperty('--hero-y', `${event.clientY - rect.top}px`)
  }
  const handleSpecularMove = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--spec-x', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--spec-y', `${event.clientY - rect.top}px`)
  }

  return (
    <div className="tac-canvas relative min-h-screen overflow-x-clip">
      <GrainOverlay />
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090E1A]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <a
            href="/"
            onClick={event => handleLink(event, '/')}
            className="relative z-10 flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={40} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={36} />
            </span>
          </a>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-6 whitespace-nowrap text-[13px] font-medium text-slate-300 md:flex"
          >
            <a href="#architecture" className="transition-colors hover:text-white">
              What it does
            </a>
            <a href="#pricing" className="transition-colors hover:text-white">
              Pricing
            </a>
            <a href="/work" onClick={event => handleLink(event, '/work')} className="transition-colors hover:text-white">
              Work
            </a>
            <a href="/demo" onClick={event => handleLink(event, '/demo')} className="transition-colors hover:text-white">
              Demo
            </a>
            <a href="/check" onClick={event => handleLink(event, '/check')} className="transition-colors hover:text-white">
              Free check
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-3 pr-1 sm:pr-2">
            <a
              href="/check"
              onClick={event => handleLink(event, '/check')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-[#0B1220] transition hover:bg-[#FB923C] sm:px-3.5 sm:text-sm"
            >
              Run Free Check
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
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
            <a
              href="/dashboard"
              onClick={event => handleLink(event, '/dashboard')}
              className="hidden whitespace-nowrap px-2 py-1.5 text-[13px] font-semibold text-slate-300 transition hover:text-white md:inline-flex"
            >
              Sign in
            </a>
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
              <a href="/work" onClick={event => handleLink(event, '/work')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Work
              </a>
              <a href="/demo" onClick={event => handleLink(event, '/demo')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Demo
              </a>
              <a href="/check" onClick={event => handleLink(event, '/check')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Free check
              </a>
              <a href="/calculator" onClick={event => handleLink(event, '/calculator')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Leak calculator
              </a>
              <a href="/field-copilot" onClick={event => handleLink(event, '/field-copilot')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Field Co-Pilot
              </a>
              <a href="/dashboard" onClick={event => handleLink(event, '/dashboard')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Sign in
              </a>
            </div>
          </div>
        ) : null}
      </header>

      <main id="landing-main" className="relative z-10">
        <section
          ref={heroRef}
          onPointerMove={handleHeroPointer}
          className="relative overflow-hidden border-b border-white/10 bg-[#060B14]"
        >
          <StudioGlow />
          <LivingOctopusBackdrop surgeSignal={surgeSignal} />
          <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-20">
            <div className="relative min-w-0 lg:col-span-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-4 -inset-y-6 bg-[radial-gradient(75%_70%_at_36%_46%,rgba(6,11,20,0.82),rgba(6,11,20,0.45)_58%,transparent_82%)] sm:-inset-x-8"
              />
              <div className="relative">
              <Eyebrow className="tac-eyebrow-lg text-[#FF9F7A]">Read-only revenue leak audit</Eyebrow>
              <h1 className="tac-display mt-4 max-w-3xl text-white [text-shadow:0_2px_22px_rgba(6,11,20,0.9)]">
                {CONVERGENCE_HEADLINE}
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                {HERO_HEADLINE} Find unbilled completed jobs, missed change orders, overdue
                invoices, and vendor creep across QuickBooks and your field-service export. No
                migration. No bank login. Your live books stay untouched.
              </p>

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate('/check')}
                  onPointerMove={handleSpecularMove}
                  className="specular-cta exec-btn-primary !rounded-full !px-6 !text-sm"
                >
                  Run Free 60-Second Leak Check
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-slate-300 underline underline-offset-4 transition hover:text-white"
                >
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  See the demo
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
            </div>

            <div className="relative min-w-0 lg:col-span-5">
              <div aria-hidden="true" className="hero-volumetric-beam" />
              <div className="relative z-10">
                <HeroCommandCenter
                  onApproveLeak={() => setSurgeSignal(signal => signal + 1)}
                />
              </div>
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
              body="When a job is finished or a quote is signed, Loose Ends stages the next step and waits for your approval. Nothing goes to a customer without explicit owner approval."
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

        </section>

        <ExecutiveLightBento />

        <SpotlightDarkBand />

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

            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#F97316]/65 bg-[#0E1A2F]/95 px-4 py-4 text-xs leading-relaxed text-[#CBD5E1] shadow-[0_0_24px_rgba(249,115,22,0.12)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p>
                <strong className="font-bold text-white">$500+ in 48 hours or $0.</strong> If the
                read-only audit does not surface $500+ in real, collectable leaks in 48 hours, you
                pay nothing.
              </p>
              <a
                href="#audit"
                className="shrink-0 font-bold text-[#FFB089] underline underline-offset-4 hover:text-white"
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
