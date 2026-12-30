import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react'
import { CommandBarModal } from '../../components/shell/CommandBarModal'
import { BrandLogo } from '../../components/ui/BrandLogo'
import type { CommandRouterSnapshot } from '../../lib/autonomousOs'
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
import { OperationsFunnel } from './components/OperationsFunnel'
import { OpsAssistantPanel, type ChatFeedItem } from './components/OpsAssistantPanel'
import { WorkflowActionCard, WorkflowRowStatusBadge } from './components/WorkflowActionCard'

interface AdapterRuntimeState {
  autonomyMode: AutonomyMode
  executedIds: string[]
  selectedActionId: string
  ledgerEntries: AuditLedgerEntry[]
  chatFeed: ChatFeedItem[]
  statusBanner: string | null
}

function buildInitialAdapterState(adapterId: AdapterId): AdapterRuntimeState {
  const adapter = COCKPIT_ADAPTERS[adapterId]
  const initialSummary = adapter.a2uiResponses[0]
  return {
    autonomyMode: adapter.config.defaultAutonomyMode,
    executedIds: [],
    selectedActionId: adapter.pendingActions[0]?.id ?? '',
    ledgerEntries: [...adapter.auditLedger],
    chatFeed: [
      {
        id: `${adapterId}-welcome`,
        role: 'system',
        text: initialSummary.summaryText,
        card: initialSummary.card,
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

const AUTONOMY_OPTIONS: ReadonlyArray<{ id: AutonomyMode; label: string }> = [
  { id: 'manual', label: 'Manual' },
  { id: 'one-tap', label: '1-Tap Approve' },
  { id: 'full-auto', label: 'Auto <= $500' },
]

const SOURCE_STATUS_CLASSES: Record<'read-only' | 'connected' | 'ready', string> = {
  'read-only': 'os-pill-amber',
  connected: 'os-pill-teal',
  ready: 'os-pill-sky',
}

const OFFER_TIERS = [
  {
    id: 'discovery',
    eyebrow: 'Step 1 · Inspect Real Data First',
    name: 'Operational Audit & First Fix',
    price: '$750–$1,500',
    terms: '100% credited toward your fixed V1 build',
    featured: false,
    points: [
      'Read-only CSV export audit (zero accounting passwords)',
      'Ranked map of unbilled work, stale quotes, and close delays',
      'Fixed-milestone quote delivered only after inspecting real data',
    ],
    ctaLabel: 'Book Paid Discovery',
    ctaHref:
      'mailto:justin@looseendsos.app?subject=Operational%20Audit%20%26%20First%20Fix',
  },
  {
    id: 'trade',
    eyebrow: 'Step 2 · Commercial Trade Shops',
    name: 'Founding Trade Command Cockpit',
    price: '$3,500–$5,000',
    terms: 'Fixed V1 (standard $8K–$15K) · $0 per-seat fees · $500/mo care',
    featured: true,
    points: [
      'Connected to your real CSV, Sheets, or Stripe feed on one ledger',
      'Order-to-cash funnel, 1-Tap Approve queue, and 1-Click Undo trail',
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

function MarginSparkline({
  ratio,
  id,
}: {
  ratio: number
  id: string
}): React.ReactElement {
  const clamped = Math.max(0.2, Math.min(1, ratio))
  const endY = Math.round(30 - clamped * 22)
  const points = [
    `0,28`,
    `28,25`,
    `56,22`,
    `84,23`,
    `112,17`,
    `140,${Math.min(26, endY + 5)}`,
    `168,${endY}`,
  ].join(' ')
  const areaPoints = `0,36 ${points} 168,36`

  return (
    <svg
      viewBox="0 0 168 36"
      className="h-9 w-full overflow-visible"
      role="img"
      aria-label="Live margin trajectory sparkline"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#spark-${id})`} />
      <polyline
        points={points}
        fill="none"
        stroke="#2DD4BF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="168" cy={endY} r="3.2" fill="#F47A46" stroke="#F8FAFC" strokeWidth="1" />
    </svg>
  )
}

export function CockpitDemoPage(): React.ReactElement {
  usePageMeta(
    'Operational Dashboard & Workflow Cockpit | Loose Ends OS',
    'Zero-signup interactive operational dashboard and single-database workflow cockpit demo. Zero per-seat fees, read-only CSV start, paid discovery first.',
  )

  const { navigate } = useAppRouter()
  const [activeAdapterId, setActiveAdapterId] = useState<AdapterId>('trade-shop')
  const [commandOpen, setCommandOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState('')
  const [stateByAdapter, setStateByAdapter] = useState<Record<AdapterId, AdapterRuntimeState>>(
    () => ({
      'trade-shop': buildInitialAdapterState('trade-shop'),
      agency: buildInitialAdapterState('agency'),
    }),
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const adapter = COCKPIT_ADAPTERS[activeAdapterId]
  const runtime = stateByAdapter[activeAdapterId]

  const pendingActionsById = useMemo(() => {
    const map: Record<string, PendingAction> = {}
    for (const action of adapter.pendingActions) {
      map[action.id] = action
    }
    return map
  }, [adapter.pendingActions])

  const selectedAction =
    pendingActionsById[runtime.selectedActionId] ?? adapter.pendingActions[0]
  const selectedIsExecuted = selectedAction
    ? runtime.executedIds.includes(selectedAction.id)
    : false

  const approvedDeltaUsd = useMemo(
    () =>
      adapter.pendingActions.reduce(
        (sum, action) =>
          runtime.executedIds.includes(action.id) ? sum + action.dollarImpactUsd : sum,
        0,
      ),
    [adapter.pendingActions, runtime.executedIds],
  )

  const liveCollectedUsd = adapter.kpis.monthlyCashCollectedUsd + approvedDeltaUsd
  const liveProtectedUsd = adapter.kpis.recoveredThisWeekUsd + approvedDeltaUsd
  const openBalanceUsd = Math.max(0, adapter.kpis.atRiskLeakUsd - approvedDeltaUsd)
  const targetPct = Math.min(
    100,
    Math.round((liveCollectedUsd / Math.max(1, adapter.kpis.monthlyCashTargetUsd)) * 100),
  )

  const commandSnapshot = useMemo<CommandRouterSnapshot>(
    () => ({
      invoices: [],
      inventoryItems: [],
      complianceItems: [],
      sops: [],
      ledgerEntries: [],
      baselineBalanceCents: liveCollectedUsd * 100,
      safetyBufferCents: 500000,
    }),
    [liveCollectedUsd],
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
        mode === 'manual' ? 'Manual' : mode === 'one-tap' ? '1-Tap Approve' : 'Auto <= $500'
      } (${formatCurrency(adapter.config.autoCapDailyUsd)}/day cap).`,
    }))
  }

  const handleSelectAction = (actionId: string) => {
    updateCurrentState((prev) => ({
      ...prev,
      selectedActionId: actionId,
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
        selectedActionId: action.id,
        executedIds: [...prev.executedIds, action.id],
        ledgerEntries: [newEntry, ...prev.ledgerEntries],
        statusBanner: `Committed +${formatCurrency(action.dollarImpactUsd)} (${action.idempotencyKey}). Logged to Audit Trail with 1-Click Undo ready.`,
      }
    })
  }

  const handleUndoAction = (action: PendingAction) => {
    updateCurrentState((prev) => {
      if (!prev.executedIds.includes(action.id)) return prev
      const rollbackEntry: AuditLedgerEntry = {
        id: `undo-${action.id}-${Date.now()}`,
        timestamp: formatNowTime(),
        actionId: action.id,
        idempotencyKey: `${action.idempotencyKey}:undo`,
        title: `ROLLED BACK — ${action.title}`,
        detail: action.undoDetail,
        dollarImpactUsd: -action.dollarImpactUsd,
        status: 'rolled_back',
        actor: 'Owner (1-Click Undo)',
      }
      const markedEntries = prev.ledgerEntries.map((entry) =>
        entry.actionId === action.id && entry.status === 'executed' && !entry.rolledBack
          ? { ...entry, rolledBack: true }
          : entry,
      )
      return {
        ...prev,
        selectedActionId: action.id,
        executedIds: prev.executedIds.filter((id) => id !== action.id),
        ledgerEntries: [rollbackEntry, ...markedEntries],
        statusBanner: `Appended ROLLED BACK entry for ${action.title} (-${formatCurrency(action.dollarImpactUsd)}) to the immutable Audit Trail.`,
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
    <div className="os-canvas min-h-screen overflow-x-clip text-[#F8FAFC]">
      <a href="#cockpit-main" className="skip-link">
        Skip to cockpit workspace
      </a>

      {/* Frosted Top Command Bar */}
      <header className="os-header sticky top-0 z-40">
        <div className="mx-auto max-w-[1440px] px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand + Title */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Loose Ends OS Home"
                className="flex shrink-0 items-center focus-visible:outline-none"
              >
                <span className="hidden sm:inline-flex">
                  <BrandLogo variant="lockup" surface="dark" height={34} />
                </span>
                <span className="inline-flex sm:hidden">
                  <BrandLogo variant="mark" surface="dark" height={30} />
                </span>
              </button>

              <div className="min-w-0 border-l border-white/[0.12] pl-3">
                <p className="truncate text-[11px] font-bold tracking-[0.1em] text-[#F8FAFC]">
                  SPATIAL WORKBENCH
                </p>
                <p className="text-[11px] font-medium text-[#5EEAD4]">
                  INTERACTIVE SAMPLE DATA
                </p>
              </div>
            </div>

            {/* Inline Command / Snap Bar Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command bar (Command or Control + K)"
              className="os-well hidden min-h-[38px] flex-1 max-w-[380px] items-center justify-between gap-3 rounded-xl px-3 text-[12.5px] text-[#D4D4D8] transition hover:border-white/20 hover:text-[#F8FAFC] md:inline-flex"
            >
              <span className="inline-flex min-w-0 items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#F47A46]" aria-hidden="true" />
                <span className="truncate">Snap slip, query job, or run command...</span>
              </span>
              <kbd className="rounded border border-white/[0.14] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#D4D4D8]">
                ⌘K
              </kbd>
            </button>

            {/* Right Actions */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Open command bar"
                className="os-well inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold text-[#D4D4D8] md:hidden"
              >
                <Search className="h-3.5 w-3.5 text-[#F47A46]" aria-hidden="true" />
                <span>⌘K</span>
              </button>
              <span className="os-pill-teal hidden items-center rounded-full px-2.5 py-1 text-[11px] font-semibold xl:inline-flex">
                {adapter.config.seatFeeLabel}
              </span>
              <button
                type="button"
                onClick={scrollToOffer}
                className="os-cta-primary inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-bold sm:text-[13px]"
              >
                Book Paid Discovery
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Adapter Switcher Row */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-2.5">
            <div
              role="group"
              aria-label="Switch sample cockpit workspace"
              className="os-well grid w-full grid-cols-2 gap-1 rounded-xl p-1 sm:inline-flex sm:w-auto"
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
                    className={`min-h-[34px] rounded-lg px-3.5 text-[12px] font-semibold transition duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:text-[13px] ${
                      active
                        ? 'os-pill-nav-active'
                        : 'text-[#D4D4D8] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {candidate.config.toggleLabel}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="os-pill-orange inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                AUTO-CAP: {formatCurrency(adapter.config.autoCapDailyUsd)}/day
              </span>
              <span className="hidden text-[12px] text-[#A1A1AA] lg:inline">
                <span className="font-semibold text-[#F8FAFC]">{adapter.config.workspaceName}</span>{' '}
                · {adapter.config.subtitle}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="cockpit-main" className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Compact Workspace Heading */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] font-bold tracking-[-0.025em] text-[#F8FAFC] sm:text-[24px]">
                {adapter.config.workspaceName}
              </h1>
              <span className="os-pill-sky rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                {adapter.config.industryBadge}
              </span>
            </div>
            <p className="mt-0.5 text-[13px] text-[#A1A1AA]">
              Single-database operational workflow preview · Zero signup · Approve or reverse any queued action live.
            </p>
          </div>
        </div>

        {runtime.statusBanner ? (
          <div
            role="status"
            aria-live="polite"
            className="os-pill-teal mb-4 flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-medium"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
            <span>{runtime.statusBanner}</span>
          </div>
        ) : null}

        {/* OUTCOME-FIRST TELEMETRY STRIP */}
        <section
          aria-label="Live operational telemetry"
          className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {/* KPI 1: Live Job / Retainer Margin + Sparkline */}
          <article className="os-box os-box-interactive rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
                  {activeAdapterId === 'trade-shop' ? 'Live Job Margin' : 'Live Retainer Margin'}
                </p>
                <p
                  data-testid="gauge-cash-value"
                  className="os-kpi mt-1 text-[30px] font-bold leading-none text-[#F8FAFC]"
                >
                  {formatCurrency(liveCollectedUsd)}
                </p>
              </div>
              <span className="os-pill-teal rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                {targetPct}% of goal
              </span>
            </div>
            <div className="mt-2.5">
              <MarginSparkline
                id={activeAdapterId}
                ratio={liveCollectedUsd / Math.max(1, adapter.kpis.monthlyCashTargetUsd)}
              />
            </div>
            <p className="mt-1 flex items-center justify-between text-[12px] text-[#A1A1AA]">
              <span>Goal: {formatCurrency(adapter.kpis.monthlyCashTargetUsd)}</span>
              {approvedDeltaUsd > 0 ? (
                <span className="font-semibold text-teal-300 tabular-nums">
                  +{formatCurrency(approvedDeltaUsd)} committed
                </span>
              ) : (
                <span>{adapter.kpis.cashPeriodLabel}</span>
              )}
            </p>
          </article>

          {/* KPI 2: Protected This Week */}
          <article className="os-box os-box--v2 os-box-interactive rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
                  Protected This Week
                </p>
                <p
                  data-testid="recovered-week-value"
                  className="os-kpi mt-1 text-[30px] font-bold leading-none text-[#F8FAFC]"
                >
                  {formatCurrency(liveProtectedUsd)}
                </p>
              </div>
              <span className="os-pill-amber inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                Live
              </span>
            </div>
            <div className="os-well mt-4 flex items-center justify-between rounded-xl px-3 py-2 text-[12px]">
              <span className="text-[#A1A1AA]">Open queue value</span>
              <span className="os-kpi font-semibold text-[#FDBA74]">
                {formatCurrency(openBalanceUsd)}
              </span>
            </div>
            <p className="mt-2.5 text-[12px] text-[#A1A1AA]">
              Nothing sends or posts until an owner approves inside the daily cap.
            </p>
          </article>

          {/* KPI 3: Append-Only Audit Trail & Data Sources */}
          <article className="os-box os-box--v3 os-box-interactive rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
                  Append-Only Audit Trail
                </p>
                <p className="os-kpi mt-1 text-[30px] font-bold leading-none text-[#F8FAFC]">
                  {runtime.executedIds.length}/{adapter.pendingActions.length}
                  <span className="ml-2 text-[14px] font-semibold text-[#A1A1AA] tracking-normal">
                    committed
                  </span>
                </p>
              </div>
              <span className="os-pill-sky inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                <Lock className="h-3 w-3" aria-hidden="true" />
                1-Click Undo
              </span>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {adapter.config.dataSources.map((source) => (
                <span
                  key={source.id}
                  title={source.detail}
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${SOURCE_STATUS_CLASSES[source.status]}`}
                >
                  {source.label}
                </span>
              ))}
            </div>
            <p className="mt-2.5 text-[12px] text-[#A1A1AA]">
              Zero accounting passwords · Read-only CSV start.
            </p>
          </article>
        </section>

        {/* ASYMMETRIC 7:5 SPATIAL COMMAND WORKBENCH */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Pane (7 cols): Priority Exception Queue + Inline Autonomy Dial + Funnel */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            <section
              aria-label="Priority exception queue"
              className="os-box rounded-2xl p-4 sm:p-5"
            >
              {/* Header row with exact vertical alignment on open dollar badge */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-white/[0.08]">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-bold tracking-tight text-[#F8FAFC]">
                    Priority Exception Queue ({adapter.pendingActions.length})
                  </h2>
                  <p className="text-[12.5px] text-[#A1A1AA]">
                    Select any row to inspect ledger impact before committing.
                  </p>
                </div>
                <span className="os-pill-orange os-kpi inline-flex shrink-0 items-center self-center rounded-full px-3 py-1 text-[12px] font-bold">
                  {formatCurrency(openBalanceUsd)} open
                </span>
              </div>

              {/* Inline Autonomy Dial */}
              <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D4D4D8]">
                  <Sliders className="h-3.5 w-3.5 text-[#F47A46]" aria-hidden="true" />
                  <span>Autonomy Dial</span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Choose workflow autonomy level"
                  className="os-well grid grid-cols-3 gap-1 rounded-xl p-1"
                >
                  {AUTONOMY_OPTIONS.map((option) => {
                    const selected = runtime.autonomyMode === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleAutonomyChange(option.id)}
                        className={`min-h-[32px] rounded-lg px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          selected
                            ? 'os-pill-nav-active'
                            : 'text-[#D4D4D8] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>
              <p className="mt-2 text-[12px] text-[#A1A1AA]">
                {adapter.config.autonomyNotes[runtime.autonomyMode]}
              </p>

              {/* Dense 40px-rhythm Selectable Rows */}
              <div className="mt-4 space-y-2">
                {adapter.pendingActions.map((action) => (
                  <WorkflowActionCard
                    key={action.id}
                    action={action}
                    isExecuted={runtime.executedIds.includes(action.id)}
                    isSelected={selectedAction?.id === action.id}
                    onSelect={handleSelectAction}
                    onApprove={handleApproveAction}
                    onUndo={handleUndoAction}
                  />
                ))}
              </div>
            </section>

            {/* Funnel with single consistent baseline denominator math */}
            <OperationsFunnel
              funnel={adapter.funnel}
              approvedCount={runtime.executedIds.length}
              approvedDeltaUsd={approvedDeltaUsd}
            />
          </div>

          {/* Right Pane (5 cols, sticky): Live Contextual Inspector + Operations Assistant / Ledger */}
          <div className="min-w-0 space-y-5 lg:col-span-5 lg:sticky lg:top-20 self-start">
            {selectedAction ? (
              <aside
                aria-label="Selected item contextual inspector"
                aria-live="polite"
                className="os-box os-box--featured rounded-2xl p-5 transition-[transform,box-shadow] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDBA74]">
                    Live Contextual Inspector
                  </p>
                  <WorkflowRowStatusBadge isExecuted={selectedIsExecuted} />
                </div>

                <h2 className="mt-2.5 text-[18px] font-bold leading-snug text-[#F8FAFC]">
                  {selectedAction.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
                  {selectedIsExecuted ? selectedAction.executionDetail : selectedAction.summary}
                </p>

                {/* Metadata Grid */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="os-well rounded-xl p-3">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#A1A1AA]">
                      Source
                    </p>
                    <p className="mt-1 text-[12px] font-medium text-[#F8FAFC]">
                      {selectedAction.source}
                    </p>
                  </div>
                  <div className="os-well rounded-xl p-3">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#A1A1AA]">
                      Record Key
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] text-[#7DD3FC]">
                      {selectedAction.idempotencyKey}
                    </p>
                  </div>
                </div>

                {/* Ledger Impact Box */}
                <div className="os-well mt-3 rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A1A1AA]">
                      Ledger Impact
                    </span>
                    <span className="os-kpi text-[16px] font-bold text-[#FDBA74]">
                      +{formatCurrency(selectedAction.dollarImpactUsd)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2 text-[12px]">
                    <span className="text-[#A1A1AA]">
                      {selectedIsExecuted ? 'Committed total' : 'Projected total'}
                    </span>
                    <span className="os-kpi font-semibold text-[#F8FAFC]">
                      {formatCurrency(
                        selectedIsExecuted
                          ? liveCollectedUsd - selectedAction.dollarImpactUsd
                          : liveCollectedUsd,
                      )}
                      {' → '}
                      <span className="text-teal-300">
                        {formatCurrency(
                          selectedIsExecuted
                            ? liveCollectedUsd
                            : liveCollectedUsd + selectedAction.dollarImpactUsd,
                        )}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedIsExecuted ? (
                    <button
                      type="button"
                      onClick={() => handleUndoAction(selectedAction)}
                      className="os-pill-amber inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-bold transition hover:brightness-110"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      1-Click Undo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApproveAction(selectedAction)}
                      className="os-cta-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-bold"
                    >
                      <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                      1-Tap Approve &amp; Commit
                    </button>
                  )}
                </div>
              </aside>
            ) : null}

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
          <div className="os-box os-box-interactive rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Users className="h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
              Zero Per-Seat Fees
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Add your dispatchers, bookkeepers, and field leads without per-user seat charges.
            </p>
          </div>

          <div className="os-box os-box--v2 os-box-interactive rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Database className="h-4 w-4 shrink-0 text-[#7DD3FC]" aria-hidden="true" />
              Read-Only CSV Start
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Zero accounting passwords required—and no uncertified ServiceTitan connector promises.
            </p>
          </div>

          <div className="os-box os-box--v3 os-box-interactive rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#F8FAFC]">
              <Layers className="h-4 w-4 shrink-0 text-[#F47A46]" aria-hidden="true" />
              Paid Discovery First
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4D8]">
              Every build swaps real CSV, Stripe, Sheets, or webhook feeds in after inspecting your
              real data.
            </p>
          </div>
        </section>

        {/* Bottom Offer Strip */}
        <section
          id="cockpit-pricing"
          aria-labelledby="cockpit-pricing-heading"
          className="os-box mt-10 scroll-mt-24 rounded-3xl p-5 sm:p-8"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDBA74]">
                Research-Backed 2026 Pricing · Loose Ends OS
              </p>
              <h2
                id="cockpit-pricing-heading"
                className="mt-1.5 text-[24px] font-bold tracking-tight text-[#F8FAFC] sm:text-[30px]"
              >
                Start with Paid Discovery. Ship a Fixed V1.
              </h2>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#D4D4D8]">
                Real operations data comes before any fixed milestone quote. Your sample workbench
                runs on the same single-database workflow model used in client builds.
              </p>
            </div>
            <span className="os-pill-teal inline-flex w-fit shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-[11px] font-semibold md:self-center">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              100% Discovery Credit
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {OFFER_TIERS.map((tier, idx) => (
              <article
                key={tier.id}
                className={`flex min-w-0 flex-col rounded-2xl p-5 transition duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  tier.featured
                    ? 'os-box os-box--featured'
                    : idx === 0
                      ? 'os-well'
                      : 'os-well'
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    tier.featured ? 'text-[#FDBA74]' : 'text-[#5EEAD4]'
                  }`}
                >
                  {tier.eyebrow}
                </p>
                <h3 className="mt-2 text-[17px] font-bold leading-snug text-[#F8FAFC]">
                  {tier.name}
                </h3>
                <p className="os-kpi mt-3 text-[28px] font-bold text-[#F8FAFC]">
                  {tier.price}
                </p>
                <p className="mt-1 text-[12px] text-[#A1A1AA]">{tier.terms}</p>

                <ul className="mt-4 flex-1 space-y-2 text-[13px] leading-relaxed text-[#D4D4D8]">
                  {tier.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-teal-400"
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
                      ? 'os-cta-primary'
                      : 'border border-white/[0.14] bg-white/[0.04] text-[#F8FAFC] hover:border-[#5EEAD4]/50 hover:bg-[#14B8A6]/15'
                  }`}
                >
                  {tier.ctaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>

          {/* Direct Contact Strip */}
          <div className="os-well mt-6 flex flex-col gap-3 rounded-2xl px-5 py-4 text-[13px] text-[#D4D4D8] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="font-semibold text-[#F8FAFC]">Justin Cooper</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#F47A46]" aria-hidden="true" />
                Parkersburg, WV
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="tel:+13044832253"
                className="inline-flex items-center gap-1.5 font-semibold text-[#F8FAFC] transition hover:text-[#FDBA74]"
              >
                <Phone className="h-4 w-4 text-[#F47A46]" aria-hidden="true" />
                (304) 483-2253
              </a>
              <a
                href="mailto:justin@looseendsos.app"
                className="inline-flex items-center gap-1.5 font-semibold text-[#D4D4D8] transition hover:text-[#F8FAFC]"
              >
                <Mail className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
                justin@looseendsos.app
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Dedicated Cockpit Footer */}
      <footer className="mt-8 border-t border-white/[0.10] bg-[#050B10]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 text-[12px] text-[#A1A1AA] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#D4D4D8]">© 2026 Loose Ends OS</span>
            <span className="text-[11px] font-medium text-[#5EEAD4]">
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
              className="transition hover:text-[#F8FAFC]"
            >
              Home
            </a>
            <a
              href="/work"
              onClick={(event) => {
                event.preventDefault()
                navigate('/work')
              }}
              className="transition hover:text-[#F8FAFC]"
            >
              Live Work
            </a>
            <a
              href="/check"
              onClick={(event) => {
                event.preventDefault()
                navigate('/check')
              }}
              className="transition hover:text-[#F8FAFC]"
            >
              Free CSV Check
            </a>
            <a
              href="/demo"
              onClick={(event) => {
                event.preventDefault()
                navigate('/demo')
              }}
              className="transition hover:text-[#F8FAFC]"
            >
              OS Sandbox
            </a>
            <a
              href="/.well-known/mcp"
              className="font-medium text-[#D4D4D8] transition hover:text-[#FDBA74]"
            >
              Agent-Ready · MCP
            </a>
          </nav>
        </div>
      </footer>

      <CommandBarModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        snapshot={commandSnapshot}
        isDemo={true}
        query={commandQuery}
        onQueryChange={setCommandQuery}
        onNavigateRoute={(route) => navigate(route)}
      />
    </div>
  )
}
