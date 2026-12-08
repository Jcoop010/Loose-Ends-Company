import React from 'react'
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  Check,
  FileSpreadsheet,
  LayoutDashboard,
  Play,
  ShieldCheck,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Badge } from '../../components/ui/MetricCard'
import { FaqSection } from './FaqSection'
import { HeroLaunchPhonePlayer } from './HeroLaunchPhonePlayer'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'

const HERO_HEADLINE = 'Prove It on Your Own QuickBooks Data Before You Change a Thing.'

const FIVE_PILLARS = [
  {
    step: '01',
    title: 'Command Center',
    icon: LayoutDashboard,
    summary:
      'A plain-English readout of overdue invoices, unbilled completed jobs, stalled quotes, and open commitments—so you can see what to collect first.',
  },
  {
    step: '02',
    title: 'CRM & Pipeline',
    icon: FileSpreadsheet,
    summary:
      'Customer history, qualified leads, quote revisions, and follow-up drafts that wait for your approval and respect customer consent.',
  },
  {
    step: '03',
    title: 'Quotes & E-Sign Portal',
    icon: ShieldCheck,
    summary:
      'Itemized quotes with a simple customer link where clients e-sign on their phone. The moment they sign, the invoice is staged in your billing queue.',
  },
  {
    step: '04',
    title: 'Invoices & AR Ledger',
    icon: CalendarClock,
    summary:
      'See billed, collected, and overdue money in one place, with 1-tap collection reminders that only go out when you approve them.',
  },
  {
    step: '05',
    title: 'Agent Ledger & Autonomy',
    icon: Boxes,
    summary:
      'Nothing goes to a customer without your say-so. Drafts wait for 1-tap approval by default, with 1-Click Undo and a full audit log.',
  },
]

const COMPARISON_ROWS = [
  {
    capability: 'Quotes, E-Sign, Invoices & Follow-Up in One Place',
    looseEnds: 'Included for one flat monthly price',
    fragmented: '3–4 disconnected apps + Zapier sync lag',
    enterprise: 'Requires 6–12 month custom implementation',
  },
  {
    capability: 'Team & Collaborator Seat Pricing',
    looseEnds: 'Unlimited workspace seats ($0/seat)',
    fragmented: '$49–$129/user across multiple tools',
    enterprise: '$195–$350+ per seat/month',
  },
  {
    capability: 'Customer Messages & Money Actions',
    looseEnds: 'Nothing goes to a customer without your say-so + 1-Click Undo',
    fragmented: 'Silent background automations with no rollback',
    enterprise: 'Opaque enterprise workflow add-on',
  },
  {
    capability: 'Follow-Up Safety & Customer Consent',
    looseEnds: 'Consent checked and owner approval required before messages go out',
    fragmented: 'Auto-blasts risk messaging opted-out customers',
    enterprise: 'Separate marketing add-on fee',
  },
  {
    capability: 'Contract & Setup Commitment',
    looseEnds: 'Month-to-month · $0 setup fee',
    fragmented: 'Multiple overlapping annual renewals',
    enterprise: '12–24 month lock-in + $3k–$15k onboarding',
  },
]

export function LandingPage(): React.ReactElement {
  const { navigate } = useAppRouter()

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-slate-900">
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0D1B2A]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1.5 sm:gap-4 px-3 py-2.5 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 min-w-[44px] sm:min-w-[140px] shrink-0 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={64} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={44} />
            </span>
          </button>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-200">
            <a href="#architecture" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              Modular OS
            </a>
            <a href="#comparison" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              Stack Comparison
            </a>
            <a href="#pricing" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              $199/mo Flat Pricing
            </a>
            <button
              type="button"
              onClick={() => navigate('/check')}
              className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"
            >
              Instant Checker
            </button>
            <button
              type="button"
              onClick={() => navigate('/calculator')}
              className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"
            >
              Leak Calculator
            </button>
            <a href="#audit" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              Free 48-Hour Leak Audit
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="exec-btn-secondary whitespace-nowrap !gap-1.5 !px-2.5 sm:!px-3.5 !py-2 !text-xs sm:!text-sm touch-target"
            >
              <span>Sign In</span>
              <ArrowRight className="hidden sm:inline-block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="exec-btn-primary whitespace-nowrap !gap-1.5 !px-2.5 sm:!px-3.5 !py-2 !text-xs sm:!text-sm touch-target"
            >
              <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>Click Through Interactive Demo</span>
            </button>
          </div>
        </div>
      </header>

      <main id="landing-main">
        {/* Executive Hero */}
        <section className="bg-[#0D1B2A] border-b border-slate-800 text-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="flex justify-center lg:justify-start">
                  <span className="sm:hidden">
                    <BrandLogo variant="full" surface="dark" height={64} />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <BrandLogo variant="full" surface="dark" height={120} />
                  </span>
                </div>
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#F2541B]/45 bg-[rgba(242,84,27,0.14)] px-3.5 py-1 text-xs font-semibold text-[#FF9F7A]">
                  <span>Read-Only QuickBooks Leak Audit · No Migration Required</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                  {HERO_HEADLINE}
                </h1>

                                <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  Keep QuickBooks for your CPA. Loose Ends runs a read-only check on your QuickBooks export and catches unbilled completed jobs, stalled signed quotes, and overdue invoices in 48 hours—then helps you lock down quotes, e-signatures, and collections for <strong className="text-white font-semibold tabular-nums">$199/mo flat</strong> with unlimited seats.
                </p>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#audit"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-5 py-3 text-sm sm:text-base font-semibold text-white touch-target transition"
                    >
                      Get My Free 48-Hour Leak Audit
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => navigate('/demo')}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#EA580C]/50 bg-[rgba(234,88,12,0.16)] px-5 py-3 text-sm sm:text-base font-semibold text-[#FF9F7A] hover:border-[#EA580C] hover:bg-[rgba(234,88,12,0.26)] touch-target transition"
                    >
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Click Through Interactive Demo
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Read-only audit · Live QuickBooks untouched · $500+ in real, collectable leaks found in 48 hours or $0 ·{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/check')}
                      className="font-semibold text-[#FF9F7A] underline underline-offset-2 hover:text-white transition-colors cursor-pointer"
                    >
                      Try Instant Browser-Local Checker
                    </button>
                  </p>
                  <div className="rounded-xl border border-slate-700/80 bg-[#0B1220]/80 px-3.5 py-3 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white">Confidential &amp; Read-Only:</span> Your CSV never touches live QuickBooks, is never shared or used to train public AI, and is deleted on request. We never email or text your customers without your explicit 1-tap approval.
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800/90">
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF7849]">
                      1. Keep QuickBooks for Your CPA
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Read-only audit first
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Prove value on a read-only QuickBooks export first. Your live QuickBooks stays untouched, and you can keep using it for your CPA.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      2. Zero AI Credit Traps
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                      $199/mo flat, unlimited seats
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      No per-user markups, metered tokens, or onboarding lock-in.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      3. Nothing Goes Out Without You
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Nothing Goes to a Customer Without Your Say-So
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Drafts wait for your 1-tap approval by default, with 1-Click Undo and a full audit log underneath.
                    </p>
                  </div>
                </div>
              </div>

              {/* Mobile-First 9:16 Launch Film Player in Brushed-Titanium Phone Bezel */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <HeroLaunchPhonePlayer />
              </div>
            </div>
          </div>
        </section>

        {/* 5 Unified Workspaces */}
        <section id="architecture" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <Badge tone="brand">Built for Field Service & Trades</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              One place for the work your shop actually runs on
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              When a customer signs a quote or change order on their phone, the invoice is staged in your billing queue and the customer record stays up to date—no Friday-night paperwork catch-up.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FIVE_PILLARS.map(pillar => {
              const Icon = pillar.icon
              return (
                <div key={pillar.step} className="exec-surface p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-500 tabular-nums">
                        WORKSPACE {pillar.step}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#fed7aa] bg-[#FFF3EE] text-[#D9430E]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900">{pillar.title}</h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {pillar.summary}
                    </p>
                  </div>
                </div>
              )
            })}

            <div className="rounded-2xl border border-slate-900 bg-slate-900 p-5 sm:p-6 text-white flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.14)] px-2.5 py-0.5 text-xs font-semibold text-[#FF9F7A]">
                  Interactive Preview
                </span>
                <h3 className="mt-3 text-base font-bold">Click through the interactive demo now</h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  No signup required. The live demo loads with realistic sample data so you can
                  explore every workspace before connecting your own books.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-2.5 text-sm font-semibold text-white transition"
              >
                Open Live Demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Stack Comparison */}
        <section id="comparison" className="bg-slate-50 border-y border-slate-200">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <Badge tone="neutral">Why teams switch</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                One ledger beats five apps and a year of enterprise setup
              </h2>
            </div>

            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left">
                    <th className="py-3 pr-4 font-semibold text-slate-900">Capability</th>
                    <th className="py-3 px-3 font-semibold text-slate-900">Loose Ends OS</th>
                    <th className="py-3 px-3 font-semibold text-slate-500">Fragmented Stack</th>
                    <th className="py-3 pl-3 font-semibold text-slate-500">Enterprise Suite</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map(row => (
                    <tr key={row.capability} className="border-b border-slate-100">
                      <td className="py-3 pr-4 font-medium text-slate-800">{row.capability}</td>
                      <td className="py-3 px-3 text-emerald-700 font-medium">{row.looseEnds}</td>
                      <td className="py-3 px-3 text-slate-500">{row.fragmented}</td>
                      <td className="py-3 pl-3 text-slate-500">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-xl">
            <Badge tone="brand">Simple pricing</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              $199/mo flat. Unlimited seats. No surprises.
            </h2>
            <p className="mt-2 text-slate-600">
              One price for the whole team. Start with a free read-only QuickBooks leak audit that finds
              $500+ in real, collectable leaks in 48 hours—or you pay nothing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">After proof</p>
              <p className="mt-2 text-4xl font-extrabold text-slate-950 tabular-nums">$199<span className="text-lg font-semibold text-slate-500">/mo</span></p>
              <p className="mt-1 text-sm text-slate-500">Unlimited seats · built for field service & trades</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Unlimited seats for your whole shop ($0/tech, $0/office admin)</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Track checks, cash, ACH, and card payments in one AR ledger — never forced into 3% card fees on big jobs</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Works alongside QuickBooks — export clean CSVs or cancel in 1 click ($0 setup, month-to-month)</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Nothing goes to a customer without your say-so (1-tap approval + 1-Click Undo)</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Free 48-hour read-only QuickBooks leak audit first</li>
              </ul>
              <a
                href="#audit"
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-5 py-3 text-sm font-semibold text-white transition"
              >
                Get My Free 48-Hour Leak Audit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D1B2A] p-6 sm:p-8 text-white">
              <p className="text-sm font-semibold text-[#FF9F7A] uppercase tracking-wider">Guarantee</p>
              <p className="mt-2 text-3xl font-extrabold leading-tight">$500+ in 48 hours — or $0.</p>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                We run a read-only audit on your QuickBooks (or Stripe) CSV. If we don't surface at least
                $500 in real, collectable leaks within 48 hours, you pay nothing and keep the findings.
              </p>
              <div className="mt-6 rounded-xl bg-white/5 p-4 text-sm">
                <p className="font-semibold">No credit card required to start.</p>
                <p className="mt-1 text-slate-400">Live QuickBooks stays untouched. You keep QuickBooks for your CPA.</p>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-slate-900">
                Direct Stripe Checkout Options
              </p>
              <p className="text-xs text-slate-500">
                Lock in annual pricing, onboard a bookkeeping firm, or book a hands-on sprint.
              </p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <a
                href="https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-[#EA580C]/60 hover:shadow-xs touch-target"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-[#EA580C] transition-colors">
                    Founding 10 Annual Pass
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">$999/yr · unlimited seats</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#EA580C] transition-colors" aria-hidden="true" />
              </a>

              <a
                href="https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-[#EA580C]/60 hover:shadow-xs touch-target"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-[#EA580C] transition-colors">
                    Bookkeeping Firm Partner
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">$499/mo · up to 15 clients</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#EA580C] transition-colors" aria-hidden="true" />
              </a>

              <a
                href="https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-[#EA580C]/60 hover:shadow-xs touch-target"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-[#EA580C] transition-colors">
                    48-Hr Deep Recovery Sprint
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">$1,500 one-time · hands-on</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#EA580C] transition-colors" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <FaqSection />

        {/* Audit form */}
        <section id="audit" className="bg-slate-50 border-t border-slate-200">
          <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
            <PublicAuditLeadForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-[#0D1B2A] text-slate-400">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <BrandLogo variant="lockup" surface="dark" height={48} />
            <p className="text-sm text-center sm:text-left">
              Tie up your loose ends. · $199/mo · Unlimited Seats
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
