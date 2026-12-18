import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertOctagon,
  ArrowRight,
  Boxes,
  CalendarClock,
  Camera,
  ClipboardList,
  FileSpreadsheet,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react'
import {
  compileOwnerMorningBrief,
  formatCents as formatExactCents,
  type OwnerMorningBrief,
} from '../../../lib/autonomousOs'
import * as release4bQueries from '../../../lib/autonomousOs/release4bQueries'
import { formatCurrency } from '../../../lib/format'
import {
  fetchOpsCoordinationSummary,
  fetchOpsInvoiceAging,
  fetchOpsSummary,
} from '../../../lib/opsCommand'
import { fetchAllWorkspaceRows } from '../../../lib/queries'
import { useWorkspaceRealtime } from '../../../lib/realtime'
import { useAppRouter, type DashboardSection } from '../../../state/RouterContext'
import { useSession } from '../../../state/SessionContext'
import type {
  Appointment,
  Customer,
  DocumentRecord,
  FollowUp,
  JobMaterial,
  Opportunity,
  OpsCoordinationSummary,
  OpsExpense,
  OpsInvoiceAgingBucket,
  OpsJob,
  OpsSummary,
  Task,
} from '../../../types/domain'
import {
  Badge,
  MetricCard,
  MetricCardSkeleton,
} from '../../../components/ui/MetricCard'
import { CockpitCard } from '../../../components/ui/CockpitCard'
import { FinanceAgingPanel } from './FinanceAgingPanel'
import { LeakScannerPanel } from './LeakScannerPanel'
import { VerifiedRevenueCard } from './VerifiedRevenueCard'

function BriefStat({
  label,
  value,
  hint,
  tone,
  badge,
  barPercent,
}: {
  label: string
  value: string
  hint?: string
  tone: 'white' | 'emerald' | 'amber'
  badge: { text: string; tone: 'emerald' | 'amber' | 'rose' | 'brand' }
  barPercent: number
}): React.ReactElement {
  const valueTone =
    tone === 'emerald' ? 'text-emerald-300' : tone === 'amber' ? 'text-amber-300' : 'text-white'
  const barTone =
    tone === 'emerald' ? 'bg-emerald-400/80' : tone === 'amber' ? 'bg-amber-400/80' : 'bg-white/40'
  return (
    <CockpitCard className="p-3" contentClassName="min-w-0" emphasis="quiet">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <Badge tone={badge.tone}>{badge.text}</Badge>
      </div>
      <p
        className={`mt-1 whitespace-nowrap text-lg font-black leading-tight tabular-nums sm:text-xl xl:text-2xl ${valueTone}`}
      >
        {value}
      </p>
      {hint ? <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">{hint}</p> : null}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div
          className={`h-full rounded-full ${barTone}`}
          style={{ width: `${Math.max(4, Math.min(100, barPercent))}%` }}
        />
      </div>
    </CockpitCard>
  )
}

interface CommandCenterSnapshot {
  summary: OpsSummary
  coordination: OpsCoordinationSummary
  agingBuckets: OpsInvoiceAgingBucket[]
  customers: Customer[]
  documents: DocumentRecord[]
  opportunities: Opportunity[]
  jobs: OpsJob[]
  jobMaterials: JobMaterial[]
  appointments: Appointment[]
  followUps: FollowUp[]
  tasks: Task[]
  expenses: OpsExpense[]
  morningBrief: OwnerMorningBrief | null
}

export function CommandCenterPage(): React.ReactElement {
  const { workspace, settings } = useSession()
  const { navigateSection, navigate } = useAppRouter()

  const [snapshot, setSnapshot] = useState<CommandCenterSnapshot | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshToken, setRefreshToken] = useState<number>(0)

  const reqSeqRef = useRef<number>(0)
  const workspaceId = workspace?.id ?? null

  const loadCommandCenter = useCallback(
    async (isBackgroundRefresh = false) => {
      if (!workspaceId) return
      const seq = ++reqSeqRef.current
      const shouldAbort = () => reqSeqRef.current !== seq

      if (isBackgroundRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)

      try {
        const [
          summary,
          coordination,
          aging,
          customers,
          documents,
          opportunities,
          jobs,
          jobMaterials,
          appointments,
          followUps,
          tasks,
          expenses,
          briefInputs,
        ] = await Promise.all([
          fetchOpsSummary(workspaceId),
          fetchOpsCoordinationSummary(workspaceId),
          fetchOpsInvoiceAging(workspaceId),
          fetchAllWorkspaceRows<Customer>({ table: 'customers', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<DocumentRecord>({ table: 'documents', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<Opportunity>({ table: 'opportunities', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<OpsJob>({ table: 'ops_jobs', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<JobMaterial>({
            table: 'job_materials',
            workspaceId,
            orderBy: 'job_id',
            shouldAbort,
          }),
          fetchAllWorkspaceRows<Appointment>({
            table: 'appointments',
            workspaceId,
            orderBy: 'starts_at',
            shouldAbort,
          }),
          fetchAllWorkspaceRows<FollowUp>({ table: 'follow_ups', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<Task>({ table: 'tasks', workspaceId, shouldAbort }),
          fetchAllWorkspaceRows<OpsExpense>({ table: 'ops_expenses', workspaceId, shouldAbort }),
          release4bQueries.fetchMorningBriefInputs(workspaceId).catch(() => null),
        ])

        if (shouldAbort()) return
        if (
          !customers ||
          !documents ||
          !opportunities ||
          !jobs ||
          !jobMaterials ||
          !appointments ||
          !followUps ||
          !tasks ||
          !expenses
        ) {
          return
        }

        const morningBrief = briefInputs
          ? compileOwnerMorningBrief({
              workspaceName: workspace?.name ?? 'Workspace',
              ledgerEntries: briefInputs.ledgerEntries,
              invoices: briefInputs.invoices,
              vendorBills: briefInputs.vendorBills,
              fraudAlerts: briefInputs.fraudAlerts,
              collectionTouches: briefInputs.collectionTouches,
            })
          : null

        setSnapshot({
          summary,
          coordination,
          agingBuckets: aging.buckets,
          customers,
          documents,
          opportunities,
          jobs,
          jobMaterials,
          appointments,
          followUps,
          tasks,
          expenses,
          morningBrief,
        })
        setRefreshToken(prev => prev + 1)
      } catch (err) {
        if (shouldAbort()) return
        setError(
          err instanceof Error ? err.message : 'Unable to load Command Center operational ledger.',
        )
      } finally {
        if (!shouldAbort()) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [workspaceId],
  )

  useEffect(() => {
    void loadCommandCenter(false)
    return () => {
      reqSeqRef.current += 1
    }
  }, [loadCommandCenter])

  // Live 500ms-debounced Realtime invalidation on `opportunities` and `recovery_events`
  useWorkspaceRealtime(workspaceId, () => {
    void loadCommandCenter(true)
  })

  const customersById = useMemo(() => {
    const map = new Map<string, Customer>()
    for (const c of snapshot?.customers ?? []) {
      map.set(c.id, c)
    }
    return map
  }, [snapshot?.customers])

  const nextBestActions = useMemo(() => {
    if (!snapshot) return []
    const items: Array<{
      id: string
      title: string
      detail: string
      section: DashboardSection
      cta: string
      tone: 'rose' | 'amber' | 'brand' | 'emerald'
    }> = []

    const { summary, coordination } = snapshot

    if (summary.failed_operations > 0 || coordination.events_failed > 0) {
      items.push({
        id: 'failed-ops',
        title: `${summary.failed_operations + coordination.events_failed} dead-letter queue operation(s)`,
        detail: 'Inspect failed automation or business coordination events and retry safely.',
        section: 'autopilot',
        cta: 'Open Autopilot Queue',
        tone: 'rose',
      })
    }

    if (summary.unpaid_invoices > 0) {
      items.push({
        id: 'unpaid-invoices',
        title: `${formatCurrency(summary.unpaid_invoices)} in unpaid customer invoices`,
        detail: 'Verify customer consent and queue an owner-approved reminder or record payment.',
        section: 'pipeline',
        cta: 'Review Pipeline & Quotes',
        tone: 'amber',
      })
    }

    if (summary.low_stock > 0 || summary.awaiting_approval > 0) {
      items.push({
        id: 'low-stock-pos',
        title: `${summary.low_stock} low-stock SKU(s) · ${summary.awaiting_approval} draft PO(s)`,
        detail: 'Approve restock purchase orders before upcoming technician dispatches.',
        section: 'inventory',
        cta: 'Open Inventory & POs',
        tone: 'amber',
      })
    }

    if (coordination.drafts_waiting > 0) {
      items.push({
        id: 'drafts-waiting',
        title: `${coordination.drafts_waiting} communication draft(s) awaiting review`,
        detail: 'Verify recorded channel opt-in and approve or reject queued customer drafts.',
        section: 'pipeline',
        cta: 'Review Drafts',
        tone: 'brand',
      })
    }

    if (summary.open_estimates > 0) {
      items.push({
        id: 'open-estimates',
        title: `${summary.open_estimates} open estimate(s) awaiting approval`,
        detail: 'Follow up on sent quotes and record approval evidence to convert into jobs.',
        section: 'pipeline',
        cta: 'Open Quotes',
        tone: 'brand',
      })
    }

    if (items.length === 0) {
      items.push({
        id: 'dispatch-board',
        title: `${summary.today_jobs} appointment(s) scheduled today`,
        detail: 'Review technician assignments, checklists, and recurring service plans.',
        section: 'dispatch',
        cta: 'Open Dispatch & Jobs',
        tone: 'emerald',
      })
    }

    return items.slice(0, 4)
  }, [snapshot])

  const handleTaskCreated = useCallback((task: Task) => {
    setSnapshot(prev => {
      if (!prev) return prev
      const exists = prev.tasks.some(t => t.id === task.id)
      return {
        ...prev,
        tasks: exists ? prev.tasks : [task, ...prev.tasks],
      }
    })
  }, [])

  if (!workspaceId) {
    return <div />
  }

  if (loading && !snapshot) {
    return (
      <div className="space-y-6" role="status" aria-live="polite">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <MetricCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Executive Operational Ledger
          </p>
          <p className="text-xs sm:text-sm text-slate-600">
            Live workspace metrics across jobs, quotes, stock, receivables, and coordination queues.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadCommandCenter(true)}
          className="exec-btn-secondary !px-3.5 !py-2 !text-xs touch-target"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {refreshing ? 'Syncing Ledger…' : 'Refresh Ledger'}
        </button>
      </div>

      {/* Field Co-Pilot entry point */}
      <CockpitCard
        label="Live Field Camera and Voice Co-Pilot"
        className="p-4"
        contentClassName="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        decorations={
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#F97316] via-[#FF9F7A] to-[#F97316]/20"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-12 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-[#F97316]/15 blur-3xl"
            />
          </>
        }
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F97316]/50 bg-[#F97316]/15 text-[#FFB089] shadow-[0_0_16px_rgba(249,115,22,0.2)]">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
              Live Field Camera &amp; Voice Co-Pilot
              <Badge tone="brand">Field-ready</Badge>
            </h2>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-300">
              Walk the jobsite with camera + voice. Estimate lines, field notes, and change orders
              are staged for your approval — never sent on their own.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/field-copilot')}
          className="exec-btn-primary touch-target shrink-0 !text-xs"
        >
          Open Field Co-Pilot
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </CockpitCard>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadCommandCenter(false)}
            className="exec-btn-secondary !px-3 !py-1.5 !text-xs"
          >
            Retry
          </button>
        </div>
      ) : null}

      {snapshot ? (
        <>
          {/* Pinned 60-Second Owner Morning Brief */}
          {snapshot.morningBrief ? (
            <CockpitCard
              label="60-Second Owner Morning Brief"
              className="p-4 text-slate-100 sm:p-5"
              contentClassName="space-y-3"
              emphasis={
                snapshot.morningBrief.pending_approval_count > 0 ||
                snapshot.morningBrief.runway_status !== 'healthy'
                  ? 'active'
                  : 'quiet'
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#FF9F7A]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-white">60-Second Owner Morning Brief</h2>
                  <Badge
                    tone={snapshot.morningBrief.runway_status === 'healthy' ? 'emerald' : 'amber'}
                  >
                    {snapshot.morningBrief.runway_status === 'healthy'
                      ? '90d Runway Healthy'
                      : '90d Runway Below Floor'}
                  </Badge>
                </div>
                <span className="text-xs text-slate-400">
                  As of {snapshot.morningBrief.as_of_date}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <BriefStat
                  label="Cash Position"
                  value={formatExactCents(snapshot.morningBrief.cash_position_cents)}
                  tone="white"
                  badge={{ text: 'On hand', tone: 'emerald' }}
                  barPercent={70}
                />
                <BriefStat
                  label="Collected Yesterday"
                  value={formatExactCents(snapshot.morningBrief.collected_yesterday_cents)}
                  tone="emerald"
                  badge={{ text: 'Collected', tone: 'emerald' }}
                  barPercent={
                    snapshot.morningBrief.cash_position_cents > 0
                      ? (snapshot.morningBrief.collected_yesterday_cents /
                          snapshot.morningBrief.cash_position_cents) *
                        100
                      : 8
                  }
                />
                <BriefStat
                  label="1-Click Approvals"
                  value={`${snapshot.morningBrief.pending_approval_count}`}
                  hint={formatExactCents(snapshot.morningBrief.pending_approval_total_cents)}
                  tone={snapshot.morningBrief.pending_approval_count > 0 ? 'amber' : 'emerald'}
                  badge={
                    snapshot.morningBrief.pending_approval_count > 0
                      ? { text: 'Needs owner', tone: 'amber' }
                      : { text: 'Clear', tone: 'emerald' }
                  }
                  barPercent={snapshot.morningBrief.pending_approval_count * 14 + 10}
                />
                <BriefStat
                  label="90d Runway Low"
                  value={formatExactCents(snapshot.morningBrief.runway_90d_lowest_cents)}
                  tone={snapshot.morningBrief.runway_status === 'healthy' ? 'white' : 'amber'}
                  badge={
                    snapshot.morningBrief.runway_status === 'healthy'
                      ? { text: 'Healthy', tone: 'emerald' }
                      : { text: 'Below floor', tone: 'amber' }
                  }
                  barPercent={snapshot.morningBrief.runway_status === 'healthy' ? 78 : 30}
                />
              </div>

              {snapshot.morningBrief.approval_items.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {snapshot.morningBrief.approval_items.slice(0, 4).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.route)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131f33] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#FF7849] hover:text-white transition"
                    >
                      <span>{item.title}</span>
                      <span className="font-mono text-[#FF9F7A] tabular-nums">
                        {formatExactCents(item.amount_cents)}
                      </span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">{snapshot.morningBrief.executive_summary}</p>
              )}
            </CockpitCard>
          ) : null}

          {/* 6 Executive KPI Cards (`ops_summary`) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <MetricCard
              label="Open Jobs"
              value={snapshot.summary.open_jobs}
              active={snapshot.summary.urgent_tasks > 0}
              subtitle={
                snapshot.summary.urgent_tasks > 0 ? (
                  <span className="font-semibold text-amber-300">
                    {snapshot.summary.urgent_tasks} overdue open task(s)
                  </span>
                ) : (
                  '0 overdue open task(s)'
                )
              }
              icon={<Wrench className="h-4 w-4" />}
              accent="brand"
              onClick={() => navigateSection('dispatch')}
            />
            <MetricCard
              label="Open Estimates"
              value={snapshot.summary.open_estimates}
              active={snapshot.coordination.drafts_waiting > 0}
              subtitle={
                snapshot.coordination.drafts_waiting > 0 ? (
                  <span className="font-semibold text-amber-300">
                    {snapshot.coordination.drafts_waiting} draft(s) waiting
                  </span>
                ) : (
                  '0 draft(s) waiting'
                )
              }
              icon={<FileSpreadsheet className="h-4 w-4" />}
              accent="slate"
              onClick={() => navigateSection('pipeline')}
            />
            <MetricCard
              label="Today's Jobs"
              value={snapshot.summary.today_jobs}
              active={false}
              subtitle={`${snapshot.coordination.recurring_services} recurring plan(s)`}
              icon={<CalendarClock className="h-4 w-4" />}
              accent="emerald"
              onClick={() => navigateSection('dispatch')}
            />
            <MetricCard
              label="Low-Stock SKUs"
              value={snapshot.summary.low_stock}
              active={snapshot.summary.low_stock > 0}
              subtitle={`Value ${formatCurrency(snapshot.summary.inventory_value)}`}
              icon={<Boxes className="h-4 w-4" />}
              accent={snapshot.summary.low_stock > 0 ? 'amber' : 'emerald'}
              onClick={() => navigateSection('inventory')}
            />
            <MetricCard
              label="Awaiting Approval"
              value={snapshot.summary.awaiting_approval}
              active={snapshot.summary.awaiting_approval > 0}
              subtitle={
                snapshot.summary.awaiting_approval > 0 ? (
                  <span className="font-semibold text-amber-300">
                    {snapshot.summary.awaiting_approval} draft supplier PO(s)
                  </span>
                ) : (
                  'No draft supplier POs'
                )
              }
              icon={<ClipboardList className="h-4 w-4" />}
              accent={snapshot.summary.awaiting_approval > 0 ? 'amber' : 'slate'}
              onClick={() => navigateSection('inventory')}
            />
            <MetricCard
              label="Failed Ops"
              value={snapshot.summary.failed_operations}
              active={
                snapshot.summary.failed_operations > 0 || snapshot.coordination.events_pending > 0
              }
              subtitle={
                snapshot.summary.failed_operations > 0 ||
                snapshot.coordination.events_pending > 0 ? (
                  <span className="font-semibold text-amber-300">
                    {snapshot.coordination.events_pending} event(s) pending
                  </span>
                ) : (
                  '0 event(s) pending'
                )
              }
              icon={
                snapshot.summary.failed_operations > 0 ? (
                  <AlertOctagon className="h-4 w-4 text-rose-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4" />
                )
              }
              accent={snapshot.summary.failed_operations > 0 ? 'rose' : 'emerald'}
              onClick={() => navigateSection('autopilot')}
            />
          </div>

          {/* Prioritized Next Best Actions + Verified Revenue Separation */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <CockpitCard
              label="Prioritized next best operational actions"
              className="p-5 sm:p-6 lg:col-span-6"
              contentClassName="space-y-4"
              emphasis="quiet"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Prioritized Next Actions</h2>
                  <p className="text-xs text-slate-400">
                    Direct operational handoffs derived from your live queue and ledger balances.
                  </p>
                </div>
                <Badge tone="neutral">{nextBestActions.length} active</Badge>
              </div>

              <ul className="divide-y divide-white/10 rounded-xl border border-white/15">
                {nextBestActions.map(action => (
                  <li
                    key={action.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={action.tone}>{action.section}</Badge>
                        <span className="text-sm font-bold leading-snug text-white">
                          {action.title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{action.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateSection(action.section)}
                      className="exec-btn-secondary !px-3 !py-1.5 !text-xs shrink-0 touch-target"
                    >
                      {action.cta}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </CockpitCard>

            <div className="lg:col-span-6">
              <VerifiedRevenueCard
                workspaceId={workspaceId}
                summary={snapshot.summary}
                customersById={customersById}
                timezone={settings?.timezone}
                refreshToken={refreshToken}
              />
            </div>
          </div>

          {/* Deterministic Leak Scanner */}
          <LeakScannerPanel
            workspaceId={workspaceId}
            customers={snapshot.customers}
            documents={snapshot.documents}
            opportunities={snapshot.opportunities}
            jobs={snapshot.jobs}
            jobMaterials={snapshot.jobMaterials}
            appointments={snapshot.appointments}
            followUps={snapshot.followUps}
            tasks={snapshot.tasks}
            onTaskCreated={handleTaskCreated}
          />

          {/* Invoice Aging + Vendor Bills & Expenses */}
          <FinanceAgingPanel
            workspaceId={workspaceId}
            agingBuckets={snapshot.agingBuckets}
            expenses={snapshot.expenses}
            timezone={settings?.timezone}
            onExpensesChanged={() => loadCommandCenter(true)}
          />
        </>
      ) : null}
    </div>
  )
}
