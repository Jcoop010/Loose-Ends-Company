import React, { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { formatCurrency } from '../../lib/format'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAppRouter } from '../../state/RouterContext'
import {
  ADAPTER_ORDER,
  COCKPIT_ADAPTERS,
  resolveA2UIResponse,
  type AdapterId,
  type AuditLedgerEntry,
  type AutonomyMode,
  type PendingAction,
} from './adapters'
import { CashRecoveryGauge } from './components/CashRecoveryGauge'
import { OperationsFunnel } from './components/OperationsFunnel'
import { OpsAssistantPanel, type ChatFeedItem } from './components/OpsAssistantPanel'
import { WorkflowActionCard } from './components/WorkflowActionCard'

interface AdapterRuntimeState {
  autonomyMode: AutonomyMode
  executedIds: string[]
  ledgerEntries: AuditLedgerEntry[]
  chatFeed: ChatFeedItem[]
  statusBanner: string | null
}

function buildInitialAdapterState(adapterId: AdapterId): AdapterRuntimeState {
  const adapter = COCKPIT_ADAPTERS[adapterId]
  const initialLeak = adapter.a2uiResponses[0]
  return {
    autonomyMode: adapter.config.defaultAutonomyMode,
    executedIds: [],
    ledgerEntries: [...adapter.auditLedger],
    chatFeed: [
      {
        id: `${adapterId}-welcome`,
        role: 'system',
        text: initialLeak.summaryText,
        card: initialLeak.card,
      },
    ],
    statusBanner: null,
  }
}

function formatNowTime(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())
  } catch {
    return 'Just now'
  }
}

const OFFER_TIERS = [
  {
    id: 'discovery',
    eyebrow: 'Step 1 · Inspect Real Data First',
    name: 'Paid Discovery — Ops & Time-Leak Audit',
    price: '$750–$1,500',
    terms: '100% credited toward your fixed V1 build',
    featured: false,
    points: [
      'Read-only CSV export audit (zero accounting passwords)',
      'Ranked map of unbilled work, stale quotes, and manual close delays',
      'Fixed-milestone quote delivered only after inspecting real data',
    ],
    ctaLabel: 'Book Paid Discovery',
    ctaHref:
      'mailto:justin@looseendsos.app?subject=Paid%20Discovery%20%E2%80%94%20Ops%20%26%20Time-Leak%20Audit',
  },
  {
    id: 'trade',
    eyebrow: 'Step 2 · Commercial Trade Shops',
    name: 'Founding Trade Command Cockpit',
    price: '$3,500–$5,000',
    terms: 'Fixed V1 (standard $8K–$15K) · $0 per-seat fees · $500/mo care',
    featured: true,
    points: [
      'Decoupled adapter architecture wired to your real CSV, Sheets, or Stripe feed',
      'Order-to-cash funnel, 1-Tap Approve queue, and 1-Click Undo ledger',
      'Unlimited field and office seats with zero per-user licensing creep',
    ],
    ctaLabel: 'Reserve Founding Slot',
    ctaHref:
      'mailto:justin@looseendsos.app?subject=Founding%20Trade%20Command%20Cockpit%20Inquiry',
  },
  {
    id: 'agency',
    eyebrow: 'Step 3 · Multi-Client Operators',
    name: 'Agency Cockpit + Client Pulse Portals',
    price: '$7,500',
    terms: 'Fixed V1 · $1,000–$1,500/mo care + 1 new workflow/mo',
    featured: false,
    points: [
      'Retainer approval tracker across every active client account',
      'Revocable Client Pulse read-only links with zero client logins',
      'Ongoing monthly workflow expansion backed by direct engineering',
    ],
    ctaLabel: 'Scope Agency Cockpit',
    ctaHref:
      'mailto:justin@looseendsos.app?subject=Agency%20Cockpit%20%2B%20Client%20Pulse%20Portals',
  },
] as const

export function CockpitDemoPage(): React.ReactElement {
  usePageMeta(
    'Operational Dashboard & Workflow Cockpit | Loose Ends OS',
    'Zero-signup interactive operational dashboard and workflow cockpit demo built on a clean decoupled adapter architecture. Zero per-seat fees, read-only CSV start, paid discovery first.',
  )

  const { navigate } = useAppRouter()
  const [activeAdapterId, setActiveAdapterId] = useState<AdapterId>('trade-shop')
  const [stateByAdapter, setStateByAdapter] = useState<Record<AdapterId, AdapterRuntimeState>>(
    () => ({
      'trade-shop': buildInitialAdapterState('trade-shop'),
      agency: buildInitialAdapterState('agency'),
    }),
  )

  const adapter = COCKPIT_ADAPTERS[activeAdapterId]
  const runtime = stateByAdapter[activeAdapterId]

  const pendingActionsById = useMemo(() => {
    const map: Record<string, PendingAction> = {}
    for (const action of adapter.pendingActions) {
      map[action.id] = action
    }
    return map
  }, [adapter.pendingActions])

  const approvedDeltaUsd = useMemo(
    () =>
      adapter.pendingActions.reduce(
        (sum, action) => (runtime.executedIds.includes(action.id) ? sum + action.dollarImpactUsd : sum),
        0,
      ),
    [adapter.pendingActions, runtime.executedIds],
  )

  const updateCurrentState = (
    updater: (prev: AdapterRuntimeState) => AdapterRuntimeState,
  ) => {
    setStateByAdapter((all) => ({
      ...all,
      [activeAdapterId]: updater(all[activeAdapterId]),
    }))
  }

  const handleAutonomyChange = (mode: AutonomyMode) => {
    updateCurrentState((prev) => ({
      ...prev,
      autonomyMode: mode,
      statusBanner: `Autonomy dial set to ${
        mode === 'manual' ? 'Manual' : mode === 'one-tap' ? '1-Tap Approve' : 'Full Auto'
      } (${formatCurrency(adapter.config.autoCapDailyUsd)}/day cap).`,
    }))
  }

  const handleApproveAction = (action: PendingAction) => {
    updateCurrentState((prev) => {
      if (prev.executedIds.includes(action.id)) return prev
      const newEntry: AuditLedgerEntry = {
        id: `exec-${action.id}-${Date.now()}`,
        timestamp: formatNowTime(),
        actionId: action.id,
        idempotencyKey: action.idempotencyKey,
        title: action.title,
        detail: action.executionDetail,
        dollarImpactUsd: action.dollarImpactUsd,
        status: 'executed',
        actor: 'Owner (1-Tap Approve)',
      }
      return {
        ...prev,
        executedIds: [...prev.executedIds, action.id],
        ledgerEntries: [newEntry, ...prev.ledgerEntries],
        statusBanner: `Executed +${formatCurrency(action.dollarImpactUsd)} (${action.idempotencyKey}). Logged to Audit Ledger with 1-Click Undo ready.`,
      }
    })
  }

  const handleUndoAction = (action: PendingAction) => {
    updateCurrentState((prev) => {
      if (!prev.executedIds.includes(action.id)) return prev
      return {
        ...prev,
        executedIds: prev.executedIds.filter((id) => id !== action.id),
        ledgerEntries: prev.ledgerEntries.filter((entry) => entry.actionId !== action.id),
        statusBanner: `Undid ${action.title}. Reversed ${formatCurrency(action.dollarImpactUsd)} from cash totals and Audit Ledger.`,
      }
    })
  }

  const handleRunChip = (chipId: 'leaks' | 'followup' | 'pulse') => {
    const response =
      adapter.a2uiResponses.find((item) => item.chipId === chipId) ?? adapter.a2uiResponses[0]
    updateCurrentState((prev) => ({
      ...prev,
      chatFeed: [
        ...prev.chatFeed,
        {
          id: `u-${chipId}-${Date.now()}`,
          role: 'user',
          text: response.chipLabel,
        },
        {
          id: `s-${chipId}-${Date.now() + 1}`,
          role: 'system',
          text: response.summaryText,
          card: response.card,
        },
      ],
    }))
  }

  const handleSubmitQuery = (query: string) => {
    const response = resolveA2UIResponse(adapter, query)
    updateCurrentState((prev) => ({
      ...prev,
      chatFeed: [
        ...prev.chatFeed,
        {
          id: `u-q-${Date.now()}`,
          role: 'user',
          text: query,
        },
        {
          id: `s-q-${Date.now() + 1}`,
          role: 'system',
          text: response.summaryText,
          card: response.card,
        },
      ],
    }))
  }

  const scrollToOffer = () => {
    document.getElementById('cockpit-pricing')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#090A0C] text-[#F8FAFC]">
      <a href="#cockpit-main" className="skip-link">
        Skip to cockpit workspace
      </a>

      {/* Ambient subtle neutral + burnt-orange glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-1/2 h-[420px] w-[960px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(234,88,12,0.28) 0%, rgba(255,255,255,0.04) 48%, rgba(9,10,12,0) 75%)',
          }}
        />
      </div>

      {/* Top Command Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.11] bg-[#090A0C]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand + Title */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Loose Ends OS Home"
                className="flex shrink-0 items-center opacity-100 focus-visible:outline-none"
                style={{ opacity: 1 }}
              >
                <span className="hidden sm:inline-flex">
                  <BrandLogo variant="lockup" surface="dark" height={36} />
                </span>
                <span className="inline-flex sm:hidden">
                  <BrandLogo variant="mark" surface="dark" height={32} />
                </span>
              </button>

              <div className="min-w-0 border-l border-white/[0.11] pl-3">
                <p className="truncate font-mono text-[11px] font-bold tracking-[0.1em] text-[#F8FAFC]">
                  LOOSE ENDS OS · COCKPIT DEMO
                </p>
                <p className="font-mono text-[11px] font-medium text-[#F97316]">
                  INTERACTIVE SAMPLE DATA
                </p>
              </div>
            </div>

            {/* Right CTA & Guardrail Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#F97316]/35 bg-[#EA580C]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FDBA74] xl:inline-flex tabular-nums">
                AUTO-CAP: {formatCurrency(adapter.config.autoCapDailyUsd)}/day
              </span>
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 xl:inline-flex">
                {adapter.config.seatFeeLabel}
              </span>
              <button
                type="button"
                onClick={scrollToOffer}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 text-[12px] font-bold text-white shadow-[0_6px_18px_rgba(234,88,12,0.3)] transition hover:bg-[#F97316] sm:text-[13px]"
              >
                Book Paid Discovery
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Adapter Segmented Toggle + Mobile Badges */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-2.5">
            <div
              role="group"
              aria-label="Switch sample cockpit adapter"
              className="grid w-full grid-cols-2 gap-1 rounded-xl border border-white/[0.11] bg-[#0D0F13] p-1 sm:inline-flex sm:w-auto"
            >
              {ADAPTER_ORDER.map((id) => {
                const candidate = COCKPIT_ADAPTERS[id]
                const active = activeAdapterId === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveAdapterId(id)}
                    className={`min-h-[36px] rounded-lg px-3.5 text-[12px] font-semibold transition sm:text-[13px] ${
                      active
                        ? 'bg-[#EA580C] text-white shadow-[0_4px_12px_rgba(234,88,12,0.35)]'
                        : 'text-[#D4D4D8] hover:bg-[#191C22] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {candidate.config.toggleLabel}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 xl:hidden">
              <span className="inline-flex items-center rounded-full border border-[#F97316]/35 bg-[#EA580C]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FDBA74] tabular-nums">
                AUTO-CAP: {formatCurrency(adapter.config.autoCapDailyUsd)}/day
              </span>
              <span className="inline-flex items-center rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                {adapter.config.seatFeeLabel}
              </span>
            </div>

            <p className="hidden text-[12px] text-[#A1A1AA] lg:block">
              <span className="font-semibold text-[#F8FAFC]">{adapter.config.workspaceName}</span> ·{' '}
              {adapter.config.subtitle}
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="cockpit-main" className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Compact Workspace Header & Live Feedback */}
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-white/[0.11] bg-[#14161B] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[19px] font-bold tracking-tight text-[#F8FAFC] sm:text-[22px]">
                {adapter.config.workspaceName}
              </h1>
              <span className="rounded-full border border-white/[0.11] bg-[#0D0F13] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#D4D4D8]">
                {adapter.config.industryBadge}
              </span>
            </div>
            <p className="mt-1 text-[13px] text-[#D4D4D8]">
              Decoupled adapter preview · Zero signup · Toggle adapters above or run 1-Tap Approve
              and 1-Click Undo live.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {runtime.executedIds.length}/{adapter.pendingActions.length} executed
            </span>
          </div>
        </div>

        {runtime.statusBanner ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-[13px] font-medium text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>{runtime.statusBanner}</span>
          </div>
        ) : null}

        {/* 3-Column Obsidian Glass Bento Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Cash, Recovery & Autonomy */}
          <div className="min-w-0 lg:col-span-3">
            <CashRecoveryGauge
              config={adapter.config}
              kpis={adapter.kpis}
              approvedDeltaUsd={approvedDeltaUsd}
              autonomyMode={runtime.autonomyMode}
              onAutonomyChange={handleAutonomyChange}
            />
          </div>

          {/* Center Column: Funnel & 1-Tap Approve Workflows */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
            <OperationsFunnel
              funnel={adapter.funnel}
              approvedCount={runtime.executedIds.length}
              approvedDeltaUsd={approvedDeltaUsd}
            />

            <section aria-label="Pending workflow approvals" className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-[16px] font-bold tracking-tight text-white">
                    1-Tap Approve Queue ({adapter.pendingActions.length})
                  </h2>
                  <p className="text-[12px] text-[#A1A1AA]">
                    Each action carries a unique idempotency key and clean 1-Click Undo reversal.
                  </p>
                </div>
                <span className="rounded-full border border-[#F97316]/35 bg-[#EA580C]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FDBA74] tabular-nums">
                  {formatCurrency(Math.max(0, adapter.kpis.atRiskLeakUsd - approvedDeltaUsd))} open
                </span>
              </div>

              {adapter.pendingActions.map((action) => (
                <WorkflowActionCard
                  key={action.id}
                  action={action}
                  isExecuted={runtime.executedIds.includes(action.id)}
                  onApprove={handleApproveAction}
                  onUndo={handleUndoAction}
                />
              ))}
            </section>
          </div>

          {/* Right Column: Native A2UI Ops Chat & Audit Ledger */}
          <div className="min-w-0 lg:col-span-4">
            <OpsAssistantPanel
              adapter={adapter}
              chatFeed={runtime.chatFeed}
              ledgerEntries={runtime.ledgerEntries}
              pendingActionsById={pendingActionsById}
              onRunChip={handleRunChip}
              onSubmitQuery={handleSubmitQuery}
              onUndoAction={handleUndoAction}
            />
          </div>
        </div>

        {/* Positioning Guardrail Strip */}
        <section
          aria-label="Architecture and engagement guardrails"
          className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <div className="rounded-2xl border border-white/[0.11] bg-[#14161B] p-4 transition hover:border-white/20 hover:bg-[#191C22]">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Users className="h-4 w-4 shrink-0 text-[#F97316]" aria-hidden="true" />
              Zero Per-Seat Fees
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Add your dispatchers, bookkeepers, and field leads without per-user seat charges.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.11] bg-[#14161B] p-4 transition hover:border-white/20 hover:bg-[#191C22]">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Database className="h-4 w-4 shrink-0 text-[#F97316]" aria-hidden="true" />
              Read-Only CSV Start
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Zero accounting passwords required—and no uncertified ServiceTitan connector promises.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.11] bg-[#14161B] p-4 transition hover:border-white/20 hover:bg-[#191C22]">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Layers className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              Paid Discovery First
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Every build swaps real CSV, Stripe, Sheets, or webhook adapters in after inspecting
              your real data.
            </p>
          </div>
        </section>

        {/* Bottom Offer Strip */}
        <section
          id="cockpit-pricing"
          aria-labelledby="cockpit-pricing-heading"
          className="mt-10 scroll-mt-24 rounded-3xl border border-white/[0.11] bg-[#14161B] p-5 shadow-[0_24px_64px_-32px_rgba(0,0,0,0.85)] sm:p-8"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDBA74]">
                Research-Backed 2026 Pricing · Loose Ends OS
              </p>
              <h2
                id="cockpit-pricing-heading"
                className="mt-1.5 text-[24px] font-bold tracking-tight text-[#F8FAFC] sm:text-[30px]"
              >
                Start with Paid Discovery. Ship a Fixed V1.
              </h2>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#D4D4D8]">
                Real operations data comes before any fixed milestone quote. Your sample cockpit
                runs on the exact decoupled adapter contract used in client builds.
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              100% Discovery Credit
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {OFFER_TIERS.map((tier) => (
              <article
                key={tier.id}
                className={`flex min-w-0 flex-col rounded-2xl border p-5 transition ${
                  tier.featured
                    ? 'border-[#F97316]/60 bg-[#191C22] shadow-[0_14px_40px_-24px_rgba(234,88,12,0.45)]'
                    : 'border-white/[0.11] bg-[#0D0F13] hover:border-white/20 hover:bg-[#191C22]'
                }`}
              >
                <p
                  className={`font-mono text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    tier.featured ? 'text-[#FDBA74]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {tier.eyebrow}
                </p>
                <h3 className="mt-2 text-[17px] font-bold leading-snug text-[#F8FAFC]">
                  {tier.name}
                </h3>
                <p className="mt-3 text-[28px] font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                  {tier.price}
                </p>
                <p className="mt-1 text-[12px] text-[#A1A1AA]">{tier.terms}</p>

                <ul className="mt-4 flex-1 space-y-2 text-[13px] leading-relaxed text-[#D4D4D8]">
                  {tier.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href={tier.ctaHref}
                  className={`mt-5 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-bold transition ${
                    tier.featured
                      ? 'bg-[#EA580C] text-white hover:bg-[#F97316]'
                      : 'border border-white/[0.11] bg-[#14161B] text-[#F8FAFC] hover:border-[#F97316]/70 hover:bg-[#EA580C]/20'
                  }`}
                >
                  {tier.ctaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>

          {/* Direct Contact Strip */}
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0D0F13] px-5 py-4 text-[13px] text-[#D4D4D8] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="font-semibold text-[#F8FAFC]">Justin Cooper</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
                Parkersburg, WV
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="tel:+13044832253"
                className="inline-flex items-center gap-1.5 font-semibold text-[#F8FAFC] transition hover:text-[#FDBA74]"
              >
                <Phone className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
                (304) 483-2253
              </a>
              <a
                href="mailto:justin@looseendsos.app"
                className="inline-flex items-center gap-1.5 font-semibold text-[#D4D4D8] transition hover:text-[#F8FAFC]"
              >
                <Mail className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
                justin@looseendsos.app
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Dedicated Cockpit Footer (strict >= 11px font floor) */}
      <footer className="mt-8 border-t border-white/[0.11] bg-[#090A0C]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 text-[12px] text-[#A1A1AA] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium text-[#D4D4D8]">© 2026 Loose Ends OS</span>
            <span className="font-mono text-[11px] text-[#F97316]">
              INTERACTIVE SAMPLE DATA · ZERO EXTERNAL API CALLS
            </span>
          </div>

          <nav aria-label="Cockpit footer links" className="flex flex-wrap items-center gap-4">
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault()
                navigate('/')
              }}
              className="transition hover:text-white"
            >
              Home
            </a>
            <a
              href="/work"
              onClick={(event) => {
                event.preventDefault()
                navigate('/work')
              }}
              className="transition hover:text-white"
            >
              Live work
            </a>
            <a
              href="/check"
              onClick={(event) => {
                event.preventDefault()
                navigate('/check')
              }}
              className="transition hover:text-white"
            >
              Free CSV Check
            </a>
            <a
              href="/demo"
              onClick={(event) => {
                event.preventDefault()
                navigate('/demo')
              }}
              className="transition hover:text-white"
            >
              OS Sandbox
            </a>
            <a
              href="/.well-known/mcp"
              className="font-medium text-slate-300 transition hover:text-[#FDBA74]"
            >
              Agent-Ready · MCP
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
