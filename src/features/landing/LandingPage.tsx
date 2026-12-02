import React from 'react'
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  Check,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Badge } from '../../components/ui/MetricCard'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'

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
      <header className="sticky top-0 z-30 bg-[#F2541B] text-white">
        <div className="mx-auto flex max-w-7xl flex-nowrap items-center justify-between gap-1.5 sm:gap-3 lg:gap-4 px-3 py-2.5 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 min-w-[44px] shrink-0 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex [&_svg]:brightness-0 [&_svg]:invert">
                <BrandLogo variant="mark" theme="dark" height={28} />
              </span>
              <span className="whitespace-nowrap text-[15px] sm:text-[17px] font-bold tracking-tight text-white leading-none">
                Loose Ends
              </span>
            </span>
          </button>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-3 lg:gap-5 text-[15px] font-semibold text-white">
            <a href="#architecture" className="whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors">
              Modular OS
            </a>
            <a href="#comparison" className="whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors">
              Stack Comparison
            </a>
            <a href="#pricing" className="whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors">
              $199/mo Flat Pricing
            </a>
            <button
              type="button"
              onClick={() => navigate('/calculator')}
              className="whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors"
            >
              Leak Calculator
            </button>
            <a href="#audit" className="whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors">
              Free Leak Audit
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#0D1B2A] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#15283D] touch-target"
            >
              <span>Sign In</span>
              <ArrowRight className="hidden sm:inline-block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#FFFFFF] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0D1B2A] hover:bg-[#F8FAFC] touch-target"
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
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#F2541B]/45 bg-[rgba(242,84,27,0.14)] px-3.5 py-1 text-xs font-semibold text-[#FF9F7A]">
                  <span>Operations, closed cleanly. · Zero-Migration Shadow Mode</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                  Tie up every loose end.
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-[#FF9F7A]">
                  The Autonomous Business OS That Pays for Itself Before You Migrate.
                </p>

                <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  Drop in a QuickBooks, Zoho, or Stripe CSV in{' '}
                  <strong className="text-white font-semibold">Read-Only Shadow Mode</strong> to
                  catch unbilled quotes, overdue AR, duplicate vendor charges, and creeping
                  subscriptions with exact cent-level proof before moving a single live ledger row
                  — all for a flat{' '}
                  <strong className="text-white font-semibold tabular-nums">$199/month</strong> per
                  workspace.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#F2541B] hover:bg-[#D9430E] px-5 py-3 text-sm sm:text-base font-semibold text-white touch-target transition"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Get Started in /demo
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/calculator')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#F2541B]/50 bg-[rgba(242,84,27,0.16)] px-5 py-3 text-sm sm:text-base font-semibold text-[#FF9F7A] hover:border-[#F2541B] hover:bg-[rgba(242,84,27,0.26)] touch-target transition"
                  >
                    Request a Demo / Leak ROI
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-600 bg-[#0D1B2A] px-5 py-3 text-sm sm:text-base font-semibold text-white hover:border-[#F2541B] hover:bg-slate-800 touch-target transition"
                  >
                    Sign In
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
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
                      Prove ROI on your CSV export while live books stay untouched.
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

              {/* Single-Ledger Chain Diagram Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 sm:p-6 shadow-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Autonomous Revenue-to-Cash Chain
                    </span>
                    <Badge tone="emerald">Deterministic Cent Math</Badge>
                  </div>

                  <ol className="space-y-2.5 text-xs sm:text-sm">
                    {[
                      {
                        stage: '1. Quote & Branded E-Sign',
                        detail: 'Send itemized quotes with instant /portal/[token] signature',
                        metric: 'QTE-2041 · $6,450',
                      },
                      {
                        stage: '2. Autonomy Dial Gate',
                        detail: 'Choose Manual, 1-Tap Approve, or Full Auto by dollar cap',
                        metric: 'Full Auto <= $500',
                      },
                      {
                        stage: '3. Auto-Generated Invoice',
                        detail: 'Signed quote converts immediately to tracked AR with due date',
                        metric: 'INV-2041 · Issued',
                      },
                      {
                        stage: '4. Agent Action Ledger + Undo',
                        detail: 'Every bot action logs before/after state with 1-Click Reverse',
                        metric: '1-Click Undo Ready',
                      },
                      {
                        stage: '5. Consent-Gated AR Nudges',
                        detail: 'Verifies channel opt-in before staging any payment reminder',
                        metric: 'Audit trail logged',
                      },
                    ].map(row => (
                      <li
                        key={row.stage}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white">{row.stage}</p>
                          <p className="text-xs text-slate-300 leading-snug">{row.detail}</p>
                        </div>
                        <span className="self-start sm:self-center shrink-0 rounded-md border border-[#FF7849]/30 bg-[rgba(242, 84, 27,0.14)] px-2 py-1 font-mono text-[11px] text-[#FF9F7A] tabular-nums">
                          {row.metric}
                        </span>
                      </li>
                    ))}
                  </ol>

                  <div className="flex items-start gap-2 pt-1 text-xs text-slate-300">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF7849]" aria-hidden="true" />
                    <span>
                      Provider-verified Stripe collections are never co-mingled with self-reported
                      payments.
                    </span>
                  </div>
                </div>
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
                  Simulate a client e-signature in <code>/portal</code>, watch the agent
                  auto-generate the invoice, test the Autonomy Dial, and try 1-Click Undo live in
                  your browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="mt-5 exec-btn-primary w-full touch-target"
              >
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                Explore /demo Sandbox
              </button>
            </div>
          </div>
        </section>

        {/* Factual Stack Comparison Grid */}
        <section id="comparison" className="border-y border-slate-200 bg-white py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <Badge tone="neutral">Factual Architecture Comparison</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Built for growing agencies, e-commerce, wholesale, clinics &amp; service teams
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Stop paying per-seat SaaS taxes or duct-taping spreadsheets between your CRM,
                quoting tool, invoicing, and accounting.
              </p>
            </div>

            {/* Mobile Stacked Cards (prevents cramped horizontal clipping at 375px) */}
            <div className="mt-6 space-y-3 md:hidden">
              {COMPARISON_ROWS.map(row => (
                <div
                  key={row.capability}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs"
                >
                  <p className="font-bold text-slate-900">{row.capability}</p>
                  <div className="rounded-lg border border-[#fed7aa] bg-[#FFF3EE] px-3 py-2 text-[#B8360A] font-semibold">
                    <span className="inline-flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>Loose Ends ($199/mo): {row.looseEnds}</span>
                    </span>
                  </div>
                  <p className="text-slate-600 flex items-start gap-1.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>Fragmented Stack: {row.fragmented}</span>
                  </p>
                  <p className="text-slate-600">Legacy Enterprise: {row.enterprise}</p>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="mt-8 hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="py-3.5 px-4 font-semibold text-slate-700">Operational Requirement</th>
                    <th className="py-3.5 px-4 font-bold text-[#B8360A] bg-[#FFF3EE]">
                      Loose Ends OS ($199/mo flat)
                    </th>
                    <th className="py-3.5 px-4 font-semibold text-slate-600">
                      Fragmented CRM + Quoting + Invoicing
                    </th>
                    <th className="py-3.5 px-4 font-semibold text-slate-600">
                      Legacy Per-Seat Enterprise Suites
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {COMPARISON_ROWS.map(row => (
                    <tr key={row.capability}>
                      <td className="py-3.5 px-4 font-medium text-slate-900">{row.capability}</td>
                      <td className="py-3.5 px-4 bg-[#FFF3EE]/60 font-semibold text-[#B8360A]">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                          {row.looseEnds}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <X className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          {row.fragmented}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Transparent Pricing + Public Audit Form */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Flat $199/mo Plan */}
            <div className="lg:col-span-6 flex">
              <div className="exec-surface flex flex-col justify-between w-full p-6 sm:p-8 border-slate-300">
                <div>
                  <Badge tone="brand">Transparent Workspace Pricing</Badge>
                  <h2 className="mt-3 text-2xl font-bold text-slate-950">
                    One flat plan. Every module included.
                  </h2>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                      $199
                    </span>
                    <span className="text-sm font-medium text-slate-600">/ month per workspace</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Month-to-month subscription via Stripe · $0 setup · Cancel anytime in Billing Portal.
                  </p>

                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-700">
                    {[
                      'Unlimited seats across your entire team ($0/seat)',
                      'All core workspaces: Command Center, CRM & Pipeline, Quotes & E-Sign, Invoices & AR, Agent Ledger & Autonomy',
                      'Branded Client Portal e-sign + instant payment handoff',
                      'Manual, 1-Tap Approve & Full Auto dial with 1-Click Undo',
                      'Consent-Gated Outbound Drafts + Full Audit Trail',
                      'QuickBooks & Zoho CSV Shadow Audit + Stripe Collections Ledger',
                    ].map(feature => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="exec-btn-primary w-full touch-target"
                  >
                    Start Workspace ($199/mo)
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="exec-btn-secondary w-full touch-target"
                  >
                    <Play className="h-4 w-4 shrink-0 text-[#F2541B]" aria-hidden="true" />
                    Try Interactive Sandbox First
                  </button>
                </div>
              </div>
            </div>

            {/* Free 10-Minute Audit Lead Form */}
            <div id="audit" className="lg:col-span-6 flex flex-col">
              <PublicAuditLeadForm />
            </div>

            {/* Full-Width Done-For-You 48-Hour Audit Pilot Banner */}
            <div className="lg:col-span-12">
              <div className="rounded-2xl border-2 border-[#F2541B] bg-[#0D1B2A] p-6 sm:p-7 text-white shadow-lg">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-8 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.14)] px-3 py-1 text-xs font-semibold text-[#FF9F7A]">
                        Done-For-You 48-Hour Pilot
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                          $249
                        </span>
                        <span className="text-xs font-medium text-slate-300">/ one-time</span>
                      </div>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      Revenue Recovery Audit Pilot
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Hands-on 48-hour diagnostic across open quotes, unbilled completed jobs, and
                      vendor overcharges with a prioritized Operations Readiness Scorecard.
                    </p>
                  </div>

                  <div className="lg:col-span-4 space-y-3">
                    <div className="rounded-xl border border-[#FF7849]/50 bg-[rgba(242, 84, 27,0.18)] px-4 py-3 text-xs sm:text-sm font-semibold text-white leading-snug">
                      <span className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7849]" aria-hidden="true" />
                        <span>
                          48-Hour Guarantee: If we don&apos;t uncover at least $500 in recoverable
                          revenue or wasted spend, you pay $0.
                        </span>
                      </span>
                    </div>
                    <a href="#audit" className="exec-btn-primary w-full touch-target">
                      Request $249 Audit Pilot
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/25 bg-[#F2541B] py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-sm font-bold text-[#0D1B2A]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 shrink-0">
              <span className="inline-flex [&_svg]:brightness-0 [&_svg]:invert">
                <BrandLogo variant="mark" theme="dark" height={26} />
              </span>
              <span className="whitespace-nowrap text-white font-bold tracking-tight">Loose Ends</span>
            </span>
            <p>© {new Date().getFullYear()} Loose Ends Co. Operations, closed cleanly.</p>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="font-bold text-[#0D1B2A] hover:underline underline-offset-4"
            >
              Interactive Sandbox (/demo)
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="font-bold text-[#0D1B2A] hover:underline underline-offset-4"
            >
              Workspace Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
