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
import { HeroLaunchPhonePlayer } from './HeroLaunchPhonePlayer'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'

const HERO_HEADLINE = 'One system for every part of running your business.'

const FIVE_PILLARS = [
  {
    step: '01',
    title: 'Command Center',
    icon: LayoutDashboard,
    summary:
      'Evidence-backed leak scanner across overdue invoices, unbilled delivered work, stalled quotes, and open commitments—paired with strict separation between Stripe-verified settlements and owner-reported payments.',
  },
  {
    step: '02',
    title: 'CRM & Pipeline',
    icon: FileSpreadsheet,
    summary:
      'Customer 360 timelines, qualified lead discovery, revision-tracked quotes, and follow-up drafts gated by explicit channel consent.',
  },
  {
    step: '03',
    title: 'Quotes & E-Sign Portal',
    icon: ShieldCheck,
    summary:
      'Itemized quotes with unique /portal/[token] links where clients e-sign online and trigger automatic invoice conversion under your Autonomy Dial.',
  },
  {
    step: '04',
    title: 'Invoices & AR Ledger',
    icon: CalendarClock,
    summary:
      'Real-time billed, collected, and overdue AR metrics paired with 1-click collection nudges and exact penny-accurate accounting.',
  },
  {
    step: '05',
    title: 'Agent Ledger & Autonomy',
    icon: Boxes,
    summary:
      'Dial every workflow between Manual, 1-Tap Approve, and Full Auto with dollar caps, modular feature toggles, and 1-Click Undo/Reverse.',
  },
]

const COMPARISON_ROWS = [
  {
    capability: 'CRM, Quotes, E-Sign, Invoices & Agents in One Database',
    looseEnds: 'Included in single Postgres ledger',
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
    capability: 'Autonomous Audit Trail & Reversible Actions',
    looseEnds: 'Manual / 1-Tap / Full Auto dial + 1-Click Undo',
    fragmented: 'Silent background automations with no rollback',
    enterprise: 'Opaque enterprise workflow add-on',
  },
  {
    capability: 'Outbound Follow-Up Safety & TCPA/Email Consent',
    looseEnds: 'Mandatory consent ledger check + owner approval',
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
              onClick={() => navigate('/calculator')}
              className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"
            >
              Leak Calculator
            </button>
            <a href="#audit" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              Free Leak Audit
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
              <span>Try Live Demo</span>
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
                    <BrandLogo variant="full" surface="dark" height={96} />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <BrandLogo variant="full" surface="dark" height={120} />
                  </span>
                </div>
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#F2541B]/45 bg-[rgba(242,84,27,0.14)] px-3.5 py-1 text-xs font-semibold text-[#FF9F7A]">
                  <span>Operations, closed cleanly. · Zero-Migration Shadow Mode</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                  {HERO_HEADLINE}
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-[#FF9F7A]">
                  Tie up your loose ends.
                </p>

                <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  No migration required. Start read-only: Shadow Mode finds the leaks across
                  unbilled quotes, overdue AR, duplicate vendor charges, and creeping subscriptions
                  with Proof you can check—and undo any action in one click, all for{' '}
                  <strong className="text-white font-semibold tabular-nums">$199/mo, unlimited seats</strong>.
                </p>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#audit"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-5 py-3 text-sm sm:text-base font-semibold text-white touch-target transition"
                    >
                      Start Free Shadow Audit
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => navigate('/demo')}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#EA580C]/50 bg-[rgba(234,88,12,0.16)] px-5 py-3 text-sm sm:text-base font-semibold text-[#FF9F7A] hover:border-[#EA580C] hover:bg-[rgba(234,88,12,0.26)] touch-target transition"
                    >
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Try Live Demo
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/calculator')}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-600 bg-[#0D1B2A] px-5 py-3 text-sm sm:text-base font-semibold text-white hover:border-[#EA580C] hover:bg-slate-800 touch-target transition"
                    >
                      Leak Calculator
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Read-only Shadow Mode · Live books untouched · $500+ in 48 hrs or $0
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800/90">
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF7849]">
                      1. Zero Migration Risk
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Start in Read-Only Shadow Mode
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Prove ROI on your CSV export first—then transfer & organize customers,
                      finances, inventory, POs, workflows, and SOPs in one click.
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
                      3. Zero Black-Box Mistakes
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Deterministic cent math + 1-Click Undo
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Every catch carries penny-accurate proof and instant reversal.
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
            <Badge tone="brand">5 Focused Workspaces · Zero Clutter</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              One operational database instead of five disconnected tabs
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              When a job finishes in the field, your schedule, parts inventory, invoice, and
              customer history update together—zero double-entry, zero math errors.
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
                <h3 className="mt-3 text-base font-bold">Test-drive the Autonomous OS sandbox now</h3>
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
              One price for the whole team. Start with a free read-only Shadow Audit that finds
              $500+ in hidden leaks in 48 hours—or you pay nothing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">After proof</p>
              <p className="mt-2 text-4xl font-extrabold text-slate-950 tabular-nums">$199<span className="text-lg font-semibold text-slate-500">/mo</span></p>
              <p className="mt-1 text-sm text-slate-500">Unlimited seats · 7 core modules</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> One shared live ledger</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Snap packing slips & verify every cent</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Signed quotes → invoices in one click</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Bounded autonomy with 1-Click Undo</li>
                <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Read-only Shadow Audit first</li>
              </ul>
              <a
                href="#audit"
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-5 py-3 text-sm font-semibold text-white transition"
              >
                Start Free Shadow Audit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D1B2A] p-6 sm:p-8 text-white">
              <p className="text-sm font-semibold text-[#FF9F7A] uppercase tracking-wider">Guarantee</p>
              <p className="mt-2 text-3xl font-extrabold leading-tight">$500+ in 48 hours — or $0.</p>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                We run a read-only audit on your QuickBooks or Stripe CSV. If we don’t surface at least
                $500 in recoverable revenue or leaks within 48 hours, you pay nothing and keep the findings.
              </p>
              <div className="mt-6 rounded-xl bg-white/5 p-4 text-sm">
                <p className="font-semibold">No credit card required to start.</p>
                <p className="mt-1 text-slate-400">Live books stay untouched until you choose to move everything in.</p>
              </div>
            </div>
          </div>
        </section>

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
