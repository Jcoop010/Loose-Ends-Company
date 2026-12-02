import React, { useEffect } from 'react'
import {
  ArrowRight,
  BookOpenCheck,
  Bot,
  Boxes,
  CalendarClock,
  Check,
  Contact,
  FileSignature,
  Landmark,
  LayoutDashboard,
  Lock,
  Minus,
  Package,
  Play,
  Receipt,
  ScanSearch,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Undo2,
  Upload,
  UsersRound,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { usePageMeta } from '../../lib/usePageMeta'
import { PILOT_HREF, PILOT_IS_CHECKOUT, WORKSPACE_SIGNUP_PATH } from '../../lib/offers'
import { PublicAuditLeadForm } from './PublicAuditLeadForm'

const PROOF_POINTS = [
  {
    icon: Lock,
    eyebrow: 'No migration',
    title: 'Start read-only',
    body: 'See results on your own export while your books stay untouched.',
  },
  {
    icon: Boxes,
    eyebrow: 'One flat price',
    title: '$199/mo, unlimited seats',
    body: 'No per-user fees, usage meters, or long contracts.',
  },
  {
    icon: Undo2,
    eyebrow: 'Proof you can check',
    title: 'See the record behind every leak',
    body: 'Approve every change, and undo any action in one click.',
  },
]

const PILOT_STEPS = [
  {
    icon: Upload,
    title: 'Send a read-only export',
    body: 'A QuickBooks, Zoho, or Stripe CSV is enough. Nothing connects to your live books.',
  },
  {
    icon: ScanSearch,
    title: 'Shadow Mode finds the leaks',
    body: 'Unbilled work, unpaid invoices, duplicate vendor charges, and quiet price increases, each tied to the record behind it.',
  },
  {
    icon: Check,
    title: 'You decide what to recover',
    body: 'You get a prioritized list. Invoice, remind, or dispute with one approval, and undo any action.',
  },
]

/** Every module below is built and reachable in the signed-in app (verified against the repo). */
const HERO_HEADLINE = 'One system for every part of running your business.'

const HERO_MODULES = [
  'Customers',
  'Quotes',
  'Jobs & scheduling',
  'Team',
  'Inventory',
  'Invoicing',
  'Bookkeeping',
  'Compliance',
  'Automation',
]

const PLATFORM_GROUPS = [
  {
    title: 'Sell',
    summary: 'From first inquiry to an approved quote.',
    items: [
      {
        title: 'Customers & CRM',
        icon: Contact,
        line: 'One profile per customer: jobs, quotes, documents, consent, and every follow-up. Import your list from a CSV.',
      },
      {
        title: 'Quotes & e-sign',
        icon: FileSignature,
        line: 'Itemized quotes with every revision kept. Clients approve and sign from a private link.',
      },
    ],
  },
  {
    title: 'Deliver',
    summary: 'Schedule the work, equip the team, track the stock.',
    items: [
      {
        title: 'Jobs & scheduling',
        icon: CalendarClock,
        line: 'A work pipeline and dispatch calendar that prevents double-booking, with checklists for eight trades and live job margins.',
      },
      {
        title: 'Team',
        icon: UsersRound,
        line: 'Profiles, skills, shifts, and time off, so you can see who is free and how loaded everyone is.',
      },
      {
        title: 'Inventory & purchasing',
        icon: Package,
        line: 'Stock by location, barcode receiving, restock drafts, and three-way matching of orders, receipts, and bills.',
      },
    ],
  },
  {
    title: 'Get paid, keep the books',
    summary: 'Invoice, collect, reconcile, and stay compliant.',
    items: [
      {
        title: 'Invoices & payments',
        icon: Receipt,
        line: 'Card and bank payment links, a client portal to pay, aging at a glance, and overdue reminders drafted for your review.',
      },
      {
        title: 'Bookkeeping & AP',
        icon: BookOpenCheck,
        line: 'Vendor bills, a 90-day cash projection, bank statement import with auto-matching, and a packet for your CPA.',
      },
      {
        title: 'Compliance vault',
        icon: Landmark,
        line: 'Contracts, insurance certificates, licenses, and renewals, tracked ahead of every notice window.',
      },
    ],
  },
  {
    title: 'Run and automate',
    summary: 'See the whole business, and decide how much runs on its own.',
    items: [
      {
        title: 'Command Center',
        icon: LayoutDashboard,
        line: 'Your daily brief: cash position, what needs approval, and every documented revenue leak.',
      },
      {
        title: 'Automation & approvals',
        icon: SlidersHorizontal,
        line: 'Set each workflow to manual, one-tap approval, or automatic under a dollar limit. Every action is logged and reversible.',
      },
      {
        title: 'AI assistants',
        icon: Bot,
        line: 'Read receipts and bills, audit billing, and connect your own assistant. Every proposal waits for your approval.',
      },
      {
        title: 'Living SOPs',
        icon: ScrollText,
        line: 'Versioned playbooks compiled from your live workflows, so the way you work is written down.',
      },
      {
        title: 'Shadow Mode',
        icon: ScanSearch,
        line: 'A read-only audit of a QuickBooks, Zoho, or Stripe export that surfaces unbilled work, overdue invoices, and duplicate charges.',
      },
    ],
  },
]

const COMPARISON_ROWS = [
  {
    capability: 'Customers, quotes, jobs, inventory, and invoices in one place',
    looseEnds: 'Included',
    fragmented: 'Several apps, synced by hand',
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
    looseEnds: 'Approval controls + one-click undo',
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

const PILOT_INCLUDES = [
  'Shadow Mode run on your own export',
  'Open quotes, unbilled jobs, and vendor charges reviewed',
  'A prioritized list of what to recover first',
  'Read-only from start to finish',
]

const PLAN_INCLUDES = [
  'Every module, from CRM to bookkeeping',
  'Unlimited seats, $0 per user',
  'Client portal with e-sign and payment links',
  'Approval controls with one-click undo',
]

const NAV_LINK =
  'whitespace-nowrap text-white hover:text-white hover:underline underline-offset-4 transition-colors'

/** Primary pilot CTA. Points at Stripe checkout once PILOT_CHECKOUT_URL is set, otherwise the request form. */
function PilotCta({ className = '', label = 'Start my $249 pilot' }: { className?: string; label?: string }) {
  return (
    <a
      href={PILOT_HREF}
      className={`le-btn-light touch-target ${className}`}
      {...(PILOT_IS_CHECKOUT ? { rel: 'noopener noreferrer' } : {})}
    >
      {label}
      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </a>
  )
}

function SectionHeading({
  eyebrow,
  title,
  body,
  id,
}: {
  eyebrow: string
  title: string
  body?: string
  id?: string
}) {
  return (
    <div className="max-w-3xl">
      <p className="le-eyebrow">{eyebrow}</p>
      <h2
        id={id}
        className="display-title mt-3 text-[2rem] sm:text-[2.5rem] lg:text-[2.75rem] text-white"
      >
        {title}
      </h2>
      {body ? (
        <p className="mt-4 text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)]">{body}</p>
      ) : null}
    </div>
  )
}

export function LandingPage(): React.ReactElement {
  const { navigate } = useAppRouter()

  usePageMeta(
    'Loose Ends OS — All-in-one business operations',
    'Customers, quotes, jobs, team, inventory, invoicing, and bookkeeping in one system, with automation you control. $249 pilot, then $199/mo with unlimited seats.',
  )

  // Shared links like /#pricing should land on the section after the SPA renders.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const hash = window.location.hash
    if (!hash || hash.length < 2) return undefined
    const id = decodeURIComponent(hash.slice(1))
    let frame = 0
    const timer = window.setTimeout(() => {
      frame = window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: 'start' })
      })
    }, 60)
    return () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#0D1B2A] text-white">
      <a href="#landing-main" className="skip-link">
        Skip to main content
      </a>

      {/* Top Navigation — orange bar exactly as shipped in #92 */}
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
            <a href="#product" className={NAV_LINK}>
              Product
            </a>
            <a href="#how-it-works" className={NAV_LINK}>
              How it works
            </a>
            <a href="#pricing" className={NAV_LINK}>
              Pricing
            </a>
            <button type="button" onClick={() => navigate('/calculator')} className={NAV_LINK}>
              Leak calculator
            </button>
            <a href="#pilot" className={NAV_LINK}>
              48-hour pilot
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
        {/* Hero */}
        <section className="le-hero-glow relative overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 sm:pt-20 lg:pt-24 2xl:pt-28">
            <div className="mx-auto max-w-4xl 2xl:max-w-5xl text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-[rgba(226,232,240,0.16)] bg-[rgba(226,232,240,0.04)] px-3.5 py-1.5 text-[13px] font-medium text-[#C9D4E0]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F2541B]" aria-hidden="true" />
                All-in-one business operations
              </p>

              <h1 className="display-title mx-auto mt-5 sm:mt-6 max-w-[18ch] sm:max-w-none text-balance text-[2.5rem] sm:text-6xl lg:text-[4.25rem] 2xl:text-[4.75rem] text-white">
                {HERO_HEADLINE}
              </h1>

              <p className="mx-auto mt-5 sm:mt-6 max-w-2xl text-base sm:text-xl leading-relaxed text-[#C9D4E0]">
                Customers, quotes, jobs and scheduling, your team, inventory, invoicing, bookkeeping,
                and compliance share one record, so a finished job updates stock, the invoice, and
                the customer history without re-entry.
              </p>

              <ul
                aria-label="Modules"
                className="mx-auto mt-6 hidden max-w-none flex-nowrap whitespace-nowrap items-center justify-center text-[13px] font-medium tracking-wide text-[#A8B6C5] lg:flex"
              >
                {HERO_MODULES.map((label, index) => (
                  <li key={label} className="inline-flex items-center">
                    {index > 0 ? (
                      <span className="mx-2 text-[#4A6278]" aria-hidden="true">
                        ·
                      </span>
                    ) : null}
                    {label}
                  </li>
                ))}
              </ul>

              <p className="mx-auto mt-6 sm:mt-7 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl border border-[rgba(242,84,27,0.35)] bg-[rgba(242,84,27,0.08)] px-4 py-2.5 text-[15px] leading-snug">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#FF8A5C]" aria-hidden="true" />
                <span className="font-semibold text-white">Find $500+ in hidden leaks in 48 hours, or pay $0.</span>
                <span className="text-[#C9D4E0]">$249 pilot, then $199/mo with unlimited seats.</span>
              </p>

              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <PilotCta />
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className="le-btn-ghost touch-target"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Try the live demo
                </button>
              </div>
              <p className="mt-4 text-[13px] text-[#A8B6C5]">
                {PILOT_IS_CHECKOUT
                  ? 'Secure checkout by Stripe. Read-only access to your export.'
                  : 'Request takes two minutes. No payment is taken on the request form.'}
              </p>
            </div>

            {/* Real product: live demo workspace with seeded sample data */}
            <figure className="relative mx-auto mt-14 sm:mt-16 max-w-[1120px] 2xl:max-w-[1240px]">
              <div className="le-product-frame overflow-hidden">
                <div className="flex items-center gap-1.5 border-b border-[rgba(226,232,240,0.08)] px-4 py-3" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2A3E54]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2A3E54]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2A3E54]" />
                  <span className="ml-3 truncate text-xs text-[#A8B6C5]">looseendsos.app/demo</span>
                </div>
                <img
                  src="/product/command-center-1200.webp"
                  srcSet="/product/command-center-960.webp 960w, /product/command-center-1200.webp 1200w, /product/command-center-1600.webp 1600w"
                  sizes="(min-width: 1536px) 1240px, (min-width: 1200px) 1120px, 94vw"
                  width={1600}
                  height={1041}
                  alt="Loose Ends OS Command Center showing $13,218 in documented leaks, open jobs, unpaid invoices, and a leak scanner listing an unbilled completed job"
                  className="block h-auto w-full"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0D1B2A] to-transparent"
                aria-hidden="true"
              />
              <figcaption className="sr-only">
                The live demo workspace, using sample data from a fictional HVAC company.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Proof points */}
        <section aria-label="Why owners start with Loose Ends" className="border-y border-[var(--border-hairline)] bg-[#0D1B2A]">
          <h2 className="sr-only">Why owners start with Loose Ends</h2>
          <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 divide-y divide-[var(--border-hairline)] md:grid-cols-3 md:divide-x md:divide-y-0">
            {PROOF_POINTS.map(point => {
              const Icon = point.icon
              return (
                <div key={point.title} className="py-8 md:px-8 md:first:pl-0 md:last:pr-0">
                  <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#A8B6C5]">
                    <Icon className="h-4 w-4 text-[#FF8A5C]" aria-hidden="true" />
                    {point.eyebrow}
                  </div>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-white">{point.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#A8B6C5]">{point.body}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Platform: every real module */}
        <section id="product" aria-labelledby="product-heading" className="le-section bg-[#0F1F31]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              id="product-heading"
              eyebrow="The platform"
              title="Everything the business runs on, connected."
              body="Every module works from the same customer and job record. Turn on what you need today and add the rest as you grow."
            />

            <div className="mt-12 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
              {PLATFORM_GROUPS.map(group => (
                <div key={group.title} className="grid grid-cols-1 gap-6 py-9 lg:grid-cols-12 lg:gap-10 lg:py-11">
                  <div className="lg:col-span-3">
                    <h3 className="text-lg font-semibold tracking-tight text-white">{group.title}</h3>
                    <p className="mt-1.5 max-w-[26ch] text-[15px] leading-relaxed text-[#A8B6C5]">{group.summary}</p>
                  </div>
                  <ul className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-9">
                    {group.items.map(item => {
                      const Icon = item.icon
                      return (
                        <li key={item.title} className="flex items-start gap-4">
                          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                            <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                          </span>
                          <div>
                            <h4 className="text-base font-semibold tracking-tight text-white">{item.title}</h4>
                            <p className="mt-1 text-[15px] leading-relaxed text-[#A8B6C5]">{item.line}</p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-[16px] border border-[rgba(226,232,240,0.18)] bg-[var(--surface-raised)] p-6 sm:flex-row sm:items-center sm:p-8">
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-white">See it work in two minutes</h3>
                <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-[#C9D4E0]">
                  Sign a sample quote as the client, watch the invoice appear, set an approval limit,
                  and undo an action, all in your browser. No sign-up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="le-btn-light w-full shrink-0 touch-target sm:w-auto"
              >
                Open the live demo
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* How the pilot works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="le-section border-t border-[var(--border-hairline)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              id="how-heading"
              eyebrow="How the pilot works"
              title="Proof in 48 hours, before you change anything."
              body="Shadow Mode reads a copy of your data, never your live books. You see exactly what is slipping through and decide what to recover."
            />
            <ol className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
              {PILOT_STEPS.map((step, index) => {
                const Icon = step.icon
                return (
                  <li key={step.title} className="le-card p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                        <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-[#FF8A5C]">0{index + 1}</span>
                    </div>
                    <h3 className="mt-6 text-lg font-semibold tracking-tight text-white">{step.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#A8B6C5]">{step.body}</p>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* Comparison */}
        <section id="compare" aria-labelledby="compare-heading" className="le-section border-t border-[var(--border-hairline)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              id="compare-heading"
              eyebrow="How Loose Ends OS compares"
              title="One system instead of four subscriptions."
              body="Stop paying per seat and copying data between your CRM, scheduling, inventory, invoicing, and accounting tools. Built for trades, field services, and small businesses that run on jobs and invoices."
            />

            {/* Mobile stacked cards */}
            <div className="mt-10 space-y-3 md:hidden">
              {COMPARISON_ROWS.map(row => (
                <div key={row.capability} className="le-card p-5">
                  <p className="text-[15px] font-semibold text-white">{row.capability}</p>
                  <p className="mt-3 flex items-start gap-2 text-[15px] font-medium text-white">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A5C]" aria-hidden="true" />
                    <span>Loose Ends OS: {row.looseEnds}</span>
                  </p>
                  <p className="mt-2 flex items-start gap-2 text-sm text-[#A8B6C5]">
                    <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Separate apps: {row.fragmented}</span>
                  </p>
                  <p className="mt-1.5 flex items-start gap-2 text-sm text-[#A8B6C5]">
                    <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Enterprise suites: {row.enterprise}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="mt-12 hidden overflow-hidden rounded-[16px] border border-[var(--border-hairline)] md:block">
              <table className="w-full border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[#0F1F31]">
                    <th scope="col" className="w-[30%] px-6 py-4 text-sm font-semibold text-[#A8B6C5]">What you need</th>
                    <th scope="col" className="w-[24%] bg-[var(--surface-raised)] px-6 py-4 text-sm font-semibold text-white">
                      Loose Ends OS <span className="font-medium text-[#C9D4E0]">· $199/mo</span>
                    </th>
                    <th scope="col" className="px-6 py-4 text-sm font-semibold text-[#A8B6C5]">Separate apps</th>
                    <th scope="col" className="px-6 py-4 text-sm font-semibold text-[#A8B6C5]">Enterprise suites</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map(row => (
                    <tr key={row.capability} className="border-b border-[var(--border-hairline)] last:border-b-0">
                      <th scope="row" className="px-6 py-5 font-medium text-white">{row.capability}</th>
                      <td className="bg-[rgba(30,53,76,0.55)] px-6 py-5 font-medium text-white">
                        <span className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A5C]" aria-hidden="true" />
                          {row.looseEnds}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-[#A8B6C5]">{row.fragmented}</td>
                      <td className="px-6 py-5 text-[#A8B6C5]">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-heading" className="le-section border-t border-[var(--border-hairline)] bg-[#0F1F31]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              id="pricing-heading"
              eyebrow="Pricing"
              title="Start with proof. Stay for one flat price."
            />

            <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
              {/* Pilot */}
              <article className="le-card relative flex flex-col border-[rgba(242,84,27,0.45)] p-7 sm:p-9">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">The 48-hour pilot</h3>
                  <span className="rounded-full border border-[rgba(242,84,27,0.45)] px-2.5 py-0.5 text-xs font-semibold text-[#FF8A5C]">
                    Start here
                  </span>
                </div>
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="display-title text-5xl tabular-nums text-white">$249</span>
                  <span className="text-[15px] text-[#A8B6C5]">one-time</span>
                </p>
                <p className="mt-4 text-[15px] leading-relaxed text-[#C9D4E0]">
                  We run Shadow Mode on your data, check your open quotes, unbilled jobs, and vendor
                  charges, and hand you a prioritized list of what to recover first.
                </p>
                <ul className="mt-6 space-y-3">
                  {PILOT_INCLUDES.map(item => (
                    <li key={item} className="flex items-start gap-3 text-[15px] text-white">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A5C]" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[#0D1B2A] p-4 text-[15px] leading-snug text-[#C9D4E0]">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#FF8A5C]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-white">Our guarantee:</strong> if we don&apos;t
                    find at least $500 in recoverable revenue or wasted spend within 48 hours, you pay $0.
                  </span>
                </div>
                <div className="mt-auto pt-8">
                  <PilotCta className="w-full" />
                </div>
              </article>

              {/* Plan */}
              <article className="le-card flex flex-col p-7 sm:p-9">
                <h3 className="text-lg font-semibold text-white">Loose Ends OS</h3>
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="display-title text-5xl tabular-nums text-white">$199</span>
                  <span className="text-[15px] text-[#A8B6C5]">/mo · unlimited seats</span>
                </p>
                <p className="mt-4 text-[15px] leading-relaxed text-[#C9D4E0]">
                  One flat price. Everything included. Month-to-month, with no setup fee.
                </p>
                <ul className="mt-6 space-y-3">
                  {PLAN_INCLUDES.map(item => (
                    <li key={item} className="flex items-start gap-3 text-[15px] text-white">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#A8B6C5]" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-col gap-3 pt-8 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => navigate(WORKSPACE_SIGNUP_PATH)}
                    className="le-btn-ghost flex-1 touch-target"
                  >
                    Create your workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="le-btn-ghost flex-1 touch-target"
                  >
                    Try the demo first
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Pilot request */}
        <section id="pilot" aria-labelledby="pilot-heading" className="le-section border-t border-[var(--border-hairline)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <p className="le-eyebrow">48-hour pilot</p>
              <h2 id="pilot-heading" className="display-title mt-3 text-[2rem] sm:text-[2.5rem] text-white">
                Find out what&apos;s slipping through.
              </h2>
              <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#C9D4E0]">
                Tell us about your business. We&apos;ll contact you to schedule the pilot and walk you
                through a read-only export.
              </p>
              <dl className="mt-8 space-y-5 border-t border-[var(--border-hairline)] pt-8">
                <div>
                  <dt className="text-sm font-semibold text-white">What it costs</dt>
                  <dd className="mt-1 text-[15px] text-[#A8B6C5]">
                    $249 one-time, or $0 if we find less than $500.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-white">What we need</dt>
                  <dd className="mt-1 text-[15px] text-[#A8B6C5]">
                    A QuickBooks, Zoho, or Stripe export. No logins to your live books.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-white">What you get</dt>
                  <dd className="mt-1 text-[15px] text-[#A8B6C5]">
                    A prioritized list of leaks, each tied to the record behind it.
                  </dd>
                </div>
              </dl>
            </div>
            <div className="lg:col-span-7">
              <PublicAuditLeadForm />
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section aria-labelledby="closing-heading" className="border-t border-[var(--border-hairline)] bg-[#0F1F31]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20 lg:py-24 text-center">
            <h2 id="closing-heading" className="display-title mx-auto max-w-3xl text-[2rem] sm:text-5xl text-white">
              Every loose end, tied up.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base sm:text-lg text-[#C9D4E0]">
              Find $500+ in 48 hours or pay nothing. Then run everything for $199/mo.
            </p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <PilotCta />
              <button type="button" onClick={() => navigate('/demo')} className="le-btn-ghost touch-target">
                Try the live demo
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — orange to match the header */}
      <footer className="bg-[#F2541B] text-[#0D1B2A]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-12">
            <div className="col-span-2 md:col-span-6">
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex [&_svg]:brightness-0 [&_svg]:invert">
                  <BrandLogo variant="mark" theme="dark" height={28} />
                </span>
                <span className="whitespace-nowrap text-[17px] font-bold tracking-tight text-white">Loose Ends</span>
              </span>
              <p className="mt-4 max-w-sm text-[15px] font-medium leading-relaxed text-[#0D1B2A]">
                Operations, closed cleanly. Customers, jobs, inventory, invoices, and books in one system.
              </p>
            </div>
            <nav aria-label="Product" className="md:col-span-3">
              <p className="text-sm font-bold text-[#0D1B2A]">Product</p>
              <ul className="mt-3 space-y-1 text-[15px] font-semibold">
                <li>
                  <button type="button" onClick={() => navigate('/demo')} className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    Live demo
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/calculator')} className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    Leak calculator
                  </button>
                </li>
                <li>
                  <a href="#pricing" className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    Pricing
                  </a>
                </li>
              </ul>
            </nav>
            <nav aria-label="Get started" className="md:col-span-3">
              <p className="text-sm font-bold text-[#0D1B2A]">Get started</p>
              <ul className="mt-3 space-y-1 text-[15px] font-semibold">
                <li>
                  <a href="#pilot" className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    48-hour pilot
                  </a>
                </li>
                <li>
                  <button type="button" onClick={() => navigate(WORKSPACE_SIGNUP_PATH)} className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    Create a workspace
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/dashboard')} className="inline-flex min-h-[44px] items-center hover:underline underline-offset-4">
                    Sign in
                  </button>
                </li>
              </ul>
            </nav>
          </div>
          <div className="mt-10 border-t border-[rgba(13,27,42,0.25)] pt-6 text-sm font-medium text-[#0D1B2A]">
            © {new Date().getFullYear()} Loose Ends. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
