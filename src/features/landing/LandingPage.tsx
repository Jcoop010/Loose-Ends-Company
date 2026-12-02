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
      'Every leak at a glance: unpaid invoices, unbilled work, and stalled quotes, each tied to the record behind it.',
  },
  {
    step: '02',
    title: 'Customers & pipeline',
    icon: FileSpreadsheet,
    summary:
      "Each customer's full history, every quote revision, and follow-up drafts that only go to people who said yes.",
  },
  {
    step: '03',
    title: 'Quotes & e-sign',
    icon: ShieldCheck,
    summary:
      'Send a branded quote link. Clients sign online, and the invoice follows on your terms.',
  },
  {
    step: '04',
    title: 'Invoices & collections',
    icon: CalendarClock,
    summary:
      "See what's billed, collected, and overdue right now, and draft a payment reminder in one click.",
  },
  {
    step: '05',
    title: 'Automation you control',
    icon: Boxes,
    summary:
      'Set each workflow to manual, one-tap approval, or automatic with a dollar limit. Undo anything.',
  },
]

const COMPARISON_ROWS = [
  {
    capability: 'Customers, quotes, e-sign, and invoices in one place',
    looseEnds: 'Included',
    fragmented: '3–4 apps synced by hand or Zapier',
    enterprise: 'Months of custom setup',
  },
  {
    capability: 'Cost per team member',
    looseEnds: '$0, unlimited seats',
    fragmented: 'Charged per user, per tool',
    enterprise: 'Charged per user',
  },
  {
    capability: 'Automation you can audit and undo',
    looseEnds: 'Autonomy Dial + one-click undo',
    fragmented: 'Background automations, rarely reversible',
    enterprise: 'Usually a paid add-on',
  },
  {
    capability: 'Consent-safe follow-ups (TCPA, email)',
    looseEnds: 'Consent checked, owner approves',
    fragmented: 'Easy to message opted-out customers',
    enterprise: 'Separate marketing add-on',
  },
  {
    capability: 'Contract and setup',
    looseEnds: 'Month-to-month, no setup fee',
    fragmented: 'Several annual renewals',
    enterprise: 'Multi-year contracts and paid onboarding',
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
      <header className="sticky top-0 z-30 border-2 border-[#F2541B] bg-[#0D1B2A]/95 text-white backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1.5 sm:gap-4 px-3 py-2.5 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 min-w-[44px] sm:min-w-[140px] shrink-0 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="dark" theme="dark" height={42} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" theme="dark" height={34} />
            </span>
          </button>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-200">
            <a href="#architecture" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"> Product </a>
            <a href="#comparison" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"> Compare </a>
            <a href="#pricing" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"> Pricing </a>
            <button
              type="button"
              onClick={() => navigate('/calculator')}
              className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors"
            > Leak calculator </button>
            <a href="#pilot" className="whitespace-nowrap hover:text-[#FF9F7A] transition-colors">
              48-hour pilot
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="exec-btn-secondary whitespace-nowrap !gap-1.5 !px-2.5 sm:!px-3.5 !py-2 !text-xs sm:!text-sm border-slate-600 bg-[#131f33] text-slate-100 hover:border-[#FF7849] touch-target"
            >
              <span>Sign in</span>
              <ArrowRight className="hidden sm:inline-block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="exec-btn-primary whitespace-nowrap !gap-1.5 !px-2.5 sm:!px-3.5 !py-2 !text-xs sm:!text-sm touch-target"
            >
              <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>Try the demo</span>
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
                  <span>Tie up every loose end.</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                  Stop losing money to unbilled work and unpaid invoices.
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-[#FF9F7A]">
                  Upload your QuickBooks, Zoho, or Stripe export. Shadow Mode flags unbilled work,
                  unpaid invoices, and duplicate charges, with proof, while your live books stay
                  untouched.
                </p>

                <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  <strong className="text-white font-semibold tabular-nums">$199/mo flat.</strong>{' '}
                  Unlimited seats. No setup fee.
                </p>

                <div className="max-w-2xl rounded-xl border border-[#FF7849]/50 bg-[rgba(242,84,27,0.18)] px-4 py-3">
                  <p className="flex items-start gap-2.5 text-sm sm:text-base font-semibold text-white leading-snug">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7849]" aria-hidden="true" />
                    <span>
                      Find $500+ in hidden leaks in 48 hours, or pay $0.{' '}
                      <span className="block sm:inline font-medium text-[#FF9F7A] tabular-nums">
                        $249 pilot, then $199/mo with unlimited seats.
                      </span>
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#pilot"
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#F2541B] hover:bg-[#D9430E] px-5 py-3 text-sm sm:text-base font-semibold text-white touch-target transition"
                  >
                    Start my $249 pilot
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#F2541B]/50 bg-[rgba(242,84,27,0.16)] px-5 py-3 text-sm sm:text-base font-semibold text-[#FF9F7A] hover:border-[#F2541B] hover:bg-[rgba(242,84,27,0.26)] touch-target transition"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Try the live demo
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800/90">
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF7849]">
                      No migration
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Start read-only
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      See results on your own export while your books stay untouched.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      One flat price
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                      $199/mo, unlimited seats
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      No per-user fees, usage meters, or long contracts.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#0e1726]/90 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Proof you can check
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      See the record behind every leak
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Approve every change, and undo any action in one click.
                    </p>
                  </div>
                </div>
              </div>

              {/* Single-Ledger Chain Diagram Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 sm:p-6 shadow-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      From signed quote to paid invoice
                    </span>
                    <Badge tone="emerald">Exact to the cent</Badge>
                  </div>

                  <ol className="space-y-2.5 text-xs sm:text-sm">
                    {[
                      {
                        stage: '1. Quote and e-sign',
                        detail: 'Clients review and sign itemized quotes online',
                        metric: 'QTE-2041 · $6,450',
                      },
                      {
                        stage: '2. Autonomy Dial',
                        detail: 'Choose manual, one-tap approval, or automatic up to a dollar limit',
                        metric: 'Automatic up to $500',
                      },
                      {
                        stage: '3. Invoice created',
                        detail: 'A signed quote becomes an invoice with a due date. No retyping.',
                        metric: 'INV-2041 · Issued',
                      },
                      {
                        stage: '4. Every action logged',
                        detail: 'See exactly what changed, and undo it in one click',
                        metric: 'Undo ready',
                      },
                      {
                        stage: '5. Permission-first reminders',
                        detail: 'Reminder drafts go only to customers who opted in',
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
                      Payments confirmed by Stripe are always kept separate from payments marked paid by hand.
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
            <Badge tone="brand">Five workspaces, one system</Badge>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              Run the whole business from one place
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Finish a job and your schedule, inventory, invoice, and customer history update
              together. No double entry.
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
                        Workspace {pillar.step}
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
                  Live demo
                </span>
                <h3 className="mt-3 text-base font-bold">See it work in two minutes</h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Sign a sample quote as the client, watch the invoice appear, set the Autonomy Dial,
                  and undo an action, all in your browser. No sign-up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="mt-5 exec-btn-primary w-full touch-target"
              >
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                Open the live demo
              </button>
            </div>
          </div>
        </section>

        {/* Factual Stack Comparison Grid */}
        <section id="comparison" className="border-y border-slate-200 bg-white py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <Badge tone="neutral">How Loose Ends OS compares</Badge>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                One system instead of four subscriptions
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Stop paying per seat and copying data between your CRM, quoting tool, invoicing, and
                accounting. Built for service teams, agencies, wholesalers, retailers, and clinics.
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
                      <span>Loose Ends OS: {row.looseEnds}</span>
                    </span>
                  </div>
                  <p className="text-slate-600 flex items-start gap-1.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>Separate apps: {row.fragmented}</span>
                  </p>
                  <p className="text-slate-600">Enterprise suites: {row.enterprise}</p>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="mt-8 hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="py-3.5 px-4 font-semibold text-slate-700">What you need</th>
                    <th className="py-3.5 px-4 font-bold text-[#B8360A] bg-[#FFF3EE]">
                      Loose Ends OS ($199/mo)
                    </th>
                    <th className="py-3.5 px-4 font-semibold text-slate-600">
                      Separate apps
                    </th>
                    <th className="py-3.5 px-4 font-semibold text-slate-600">
                      Enterprise suites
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
                  <Badge tone="brand">Pricing</Badge>
                  <h2 className="mt-3 text-2xl font-bold text-slate-950">
                    One flat price. Everything included.
                  </h2>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                      $199
                    </span>
                    <span className="text-sm font-medium text-slate-600">/mo · unlimited seats</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Month-to-month. No setup fee. Cancel anytime.
                  </p>

                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-700">
                    {[
                      'Unlimited seats for your whole team',
                      'All five workspaces: Command Center, customers & pipeline, quotes & e-sign, invoices & collections, and automation',
                      'Branded client portal for signatures and payment',
                      'Autonomy Dial with one-click undo',
                      'Consent-checked follow-up drafts and a full audit trail',
                      'Shadow Mode for QuickBooks, Zoho, and Stripe exports',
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
                    Start for $199/mo
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="exec-btn-secondary w-full touch-target"
                  >
                    <Play className="h-4 w-4 shrink-0 text-[#F2541B]" aria-hidden="true" />
                    Try the demo first
                  </button>
                </div>
              </div>
            </div>

            {/* 48-hour pilot request form */}
            <div id="pilot" className="lg:col-span-6 flex flex-col scroll-mt-24">
              <span id="audit" aria-hidden="true" />
              <PublicAuditLeadForm />
            </div>

            {/* Full-Width Done-For-You 48-Hour Audit Pilot Banner */}
            <div className="lg:col-span-12">
              <div className="rounded-2xl border-2 border-[#F2541B] bg-[#0D1B2A] p-6 sm:p-7 text-white shadow-lg">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-8 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.14)] px-3 py-1 text-xs font-semibold text-[#FF9F7A]">
                        Done for you · 48 hours
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                          $249
                        </span>
                        <span className="text-xs font-medium text-slate-300">one-time</span>
                      </div>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      The 48-hour pilot
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      We run Shadow Mode on your data, check your open quotes, unbilled jobs, and vendor
                      charges, and hand you a prioritized list of what to recover first.
                    </p>
                  </div>

                  <div className="lg:col-span-4 space-y-3">
                    <div className="rounded-xl border border-[#FF7849]/50 bg-[rgba(242, 84, 27,0.18)] px-4 py-3 text-xs sm:text-sm font-semibold text-white leading-snug">
                      <span className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7849]" aria-hidden="true" />
                        <span>
                          Our guarantee: if we don&apos;t find at least $500 in recoverable revenue or wasted
                          spend within 48 hours, you pay $0.
                        </span>
                      </span>
                    </div>
                    <a href="#pilot" className="exec-btn-primary w-full touch-target">
                      Start my $249 pilot
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-[#0D1B2A] py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <BrandLogo variant="dark" theme="dark" height={32} />
            <p>© {new Date().getFullYear()} Loose Ends. Operations, closed cleanly.</p>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="font-semibold text-slate-100 hover:text-[#FF9F7A]"
            >
              Live demo
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="font-semibold text-slate-100 hover:text-[#FF9F7A]"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
