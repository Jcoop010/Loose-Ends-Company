import React, { useRef, useState } from 'react'
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  Check,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Badge } from '../../components/ui/MetricCard'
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
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true)

  const togglePlay = () => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      void el.play()
      setIsPlaying(true)
    } else {
      el.pause()
      setIsPlaying(false)
    }
  }

  const toggleMute = () => {
    const el = videoRef.current
    if (!el) return
    el.muted = !el.muted
    setIsMuted(el.muted)
    if (el.paused && !el.muted) {
      void el.play()
      setIsPlaying(true)
    }
  }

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
              <BrandLogo variant="lockup" surface="dark" height={38} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={32} />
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
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#F2541B]/45 bg-[rgba(242,84,27,0.14)] px-3.5 py-1 text-xs font-semibold text-[#FF9F7A]">
                  <span>Operations, closed cleanly. · Zero-Migration Shadow Mode</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                  {HERO_HEADLINE}
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-[#FF9F7A]">
                  Tie up every loose end — a finished job updates stock, the invoice, and your books in one ledger.
                </p>

                <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  No migration required. Start read-only: Shadow Mode finds the leaks across
                  unbilled quotes, overdue AR, duplicate vendor charges, and creeping subscriptions
                  with Proof you can check—and undo any action in one click, all for{' '}
                  <strong className="text-white font-semibold tabular-nums">$199/mo, unlimited seats</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#audit"
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#F2541B] hover:bg-[#D9430E] px-5 py-3 text-sm sm:text-base font-semibold text-white touch-target transition"
                  >
                    Start Free Shadow Audit
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#F2541B]/50 bg-[rgba(242,84,27,0.16)] px-5 py-3 text-sm sm:text-base font-semibold text-[#FF9F7A] hover:border-[#F2541B] hover:bg-[rgba(242,84,27,0.26)] touch-target transition"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Try Live Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/calculator')}
                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-600 bg-[#0D1B2A] px-5 py-3 text-sm sm:text-base font-semibold text-white hover:border-[#F2541B] hover:bg-slate-800 touch-target transition"
                  >
                    Leak Calculator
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

              {/* Mobile-First 9:16 Launch Film Player with Synchronized Captions */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="w-full max-w-[330px] rounded-[28px] border-2 border-slate-700/90 bg-[#070D17] p-2 shadow-2xl">
                  <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-[#070D17]">
                    <video
                      ref={videoRef}
                      src="/videos/loose-ends-os-launch-vertical-final.mp4"
                      poster="/videos/loose-ends-os-launch-vertical-poster.jpg"
                      playsInline
                      muted={isMuted}
                      preload="metadata"
                      controls
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      className="h-full w-full object-cover"
                    >
                      <track
                        kind="captions"
                        src="/videos/loose-ends-os-launch-vertical-final.vtt"
                        srcLang="en"
                        label="English"
                        default
                      />
                    </video>

                    <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-slate-700 bg-[#070D17]/85 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-200">
                        57s LAUNCH FILM · CC
                      </span>
                      <button
                        type="button"
                        onClick={toggleMute}
                        className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#F2541B]/70 bg-[#070D17]/90 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#F2541B] transition"
                        aria-label={isMuted ? 'Unmute launch video' : 'Mute launch video'}
                      >
                        {isMuted ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Unmute</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sound On</span>
                          </>
                        )}
                      </button>
                    </div>

                    {!isPlaying ? (
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label="Play Loose Ends OS launch video"
                        className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F2541B] text-white shadow-xl hover:bg-[#D9430E] transition"
                      >
                        <Play className="ml-0.5 h-7 w-7" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 text-[11px] text-slate-300">
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#FF9F7A]"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                      {isPlaying ? 'Pause' : 'Watch 57s Walkthrough'}
                    </button>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Lock className="h-3 w-3 text-[#FF7849]" aria-hidden="true" />
                      Real UI · CC Enabled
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

            {/* Free 48-Hour Shadow Audit Lead Form */}
            <div id="audit" className="lg:col-span-6 flex flex-col">
              <PublicAuditLeadForm />
            </div>

            {/* Full-Width Free 48-Hour Shadow Audit Guarantee Banner */}
            <div className="lg:col-span-12">
              <div className="rounded-2xl border-2 border-[#F2541B] bg-[#0D1B2A] p-6 sm:p-7 text-white shadow-lg">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-8 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.14)] px-3 py-1 text-xs font-semibold text-[#FF9F7A]">
                        Zero-Migration 48-Hour Shadow Audit
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                          $0
                        </span>
                        <span className="text-xs font-medium text-slate-300">upfront · $199/mo unlimited seats after proof</span>
                      </div>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      $500+ in hidden leaks in 48 hours—or pay nothing.
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Drop read-only QuickBooks, Zoho, or Stripe CSV exports into Shadow Mode—live books stay
                      100% untouched—to expose completed jobs left unbilled, duplicate vendor charges, and recurring price creep.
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
                      Start Free Shadow Audit
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF] py-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" theme="light" height={32} />
            <p>© {new Date().getFullYear()} Loose Ends OS. Operations, closed cleanly.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="font-medium text-slate-600 hover:text-[#F2541B]"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="font-medium text-slate-600 hover:text-[#F2541B]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('/security')}
              className="font-medium text-slate-600 hover:text-[#F2541B]"
            >
              Shadow Mode Security
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="font-semibold text-[#0D1B2A] hover:text-[#F2541B]"
            >
              Interactive Sandbox (/demo)
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="font-semibold text-[#0D1B2A] hover:text-[#F2541B]"
            >
              Workspace Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
