import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  EyeOff,
  FileSpreadsheet,
  FolderSync,
  Radar,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import {
  analyzeShadowCsv,
  formatCents,
  loadSampleQuickBooksExport,
  recomputeShadowLeakTotalCents,
  SHADOW_CATEGORY_LABELS,
  SHADOW_SOURCE_LABELS,
  type AgentActionLedgerEntry,
  type ShadowAnalysisResult,
  type ShadowFinding,
  type ShadowFindingCategory,
  type ShadowSession,
} from '../../../lib/autonomousOs'
import * as autonomousQueries from '../../../lib/autonomousOs/queries'
import * as shadowQueries from '../../../lib/autonomousOs/shadowQueries'
import { fetchIntakeStagingFiles } from '../../../lib/intake/intakeQueries'
import { setPendingMigrationCsv, setPendingMigrationFiles } from '../../../lib/migration/handoffStore'
import { formatDateTime } from '../../../lib/format'
import { useAppRouter } from '../../../state/RouterContext'
import { useSession } from '../../../state/SessionContext'
import {
  Badge,
  EmptyState,
  MetricCard,
  MetricCardSkeleton,
} from '../../../components/ui/MetricCard'
import { useToast } from '../../../components/ui/Toast'

const CATEGORY_FILTER_OPTIONS: ReadonlyArray<{
  value: 'all' | ShadowFindingCategory
  label: string
}> = [
  { value: 'all', label: 'All Leaks' },
  { value: 'unbilled_quote', label: 'Unbilled Quotes' },
  { value: 'overdue_ar', label: 'Overdue AR' },
  { value: 'duplicate_vendor_charge', label: 'Duplicate Charges' },
  { value: 'recurring_creep', label: 'Price creep' },
  { value: 'staged_intake', label: 'Staged intake' },
]

function categoryBadgeTone(category: ShadowFindingCategory): 'brand' | 'rose' | 'amber' | 'neutral' {
  if (category === 'unbilled_quote') return 'brand'
  if (category === 'overdue_ar') return 'rose'
  if (category === 'duplicate_vendor_charge') return 'amber'
  return 'neutral'
}

export function ShadowModePage(): React.ReactElement {
  const { workspace } = useSession()
  const { navigateSection } = useAppRouter()
  const toast = useToast()
  const workspaceId = workspace?.id ?? null
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [busyFindingId, setBusyFindingId] = useState<string | null>(null)
  const [promoting, setPromoting] = useState(false)
  const [transferring, setTransferring] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const [lastCsvInput, setLastCsvInput] = useState<{ fileName: string; csvText: string } | null>(
    null,
  )

  const [sessions, setSessions] = useState<ShadowSession[]>([])
  const [findingsBySession, setFindingsBySession] = useState<Map<string, ShadowFinding[]>>(
    () => new Map(),
  )
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [lastAnalysisMeta, setLastAnalysisMeta] = useState<ShadowAnalysisResult | null>(null)
  const [latestPromotionLedger, setLatestPromotionLedger] =
    useState<AgentActionLedgerEntry | null>(null)

  const [categoryFilter, setCategoryFilter] = useState<'all' | ShadowFindingCategory>('all')
  const [showDismissed, setShowDismissed] = useState(false)

  const loadShadowState = useCallback(
    async (background = false) => {
      if (!workspaceId) return
      if (background) setRefreshing(true)
      else setLoading(true)
      try {
        const res = await shadowQueries.fetchShadowSessionsWithFindings(workspaceId)
        setSessions(res.sessions)
        setFindingsBySession(new Map(res.findingsBySession))
        setActiveSessionId(prev =>
          prev && res.sessions.some(s => s.id === prev) ? prev : (res.sessions[0]?.id ?? null),
        )
      } catch (err) {
        toast.error(
          "We couldn't load your Shadow Mode scans",
          err instanceof Error ? err.message : 'Retry loading Shadow Mode.',
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [workspaceId, toast],
  )

  useEffect(() => {
    void loadShadowState(false)
  }, [loadShadowState])

  const activeSession = useMemo(
    () => sessions.find(s => s.id === activeSessionId) ?? sessions[0] ?? null,
    [sessions, activeSessionId],
  )

  const activeFindings = useMemo(
    () => (activeSession ? findingsBySession.get(activeSession.id) ?? [] : []),
    [activeSession, findingsBySession],
  )

  const openFindings = useMemo(
    () => activeFindings.filter(f => f.status !== 'dismissed'),
    [activeFindings],
  )

  const totalRecoverableCents = useMemo(
    () => recomputeShadowLeakTotalCents(activeFindings),
    [activeFindings],
  )

  const categoryTotals = useMemo(() => {
    const totals: Record<ShadowFindingCategory, number> = {
      unbilled_quote: 0,
      overdue_ar: 0,
      duplicate_vendor_charge: 0,
      recurring_creep: 0,
      staged_intake: 0,
    }
    for (const item of openFindings) {
      totals[item.category] += item.amount_cents
    }
    return totals
  }, [openFindings])

  const filteredFindings = useMemo(() => {
    return activeFindings.filter(item => {
      if (!showDismissed && item.status === 'dismissed') return false
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      return true
    })
  }, [activeFindings, categoryFilter, showDismissed])

  const runCsvAnalysis = async (csvText: string, fileName: string, asOfDate?: string) => {
    if (!workspaceId || analyzing) return
    setAnalyzing(true)
    try {
      const analysis = analyzeShadowCsv(csvText, {
        workspaceId,
        fileName,
        asOfDate,
      })
      const saved = await shadowQueries.saveShadowAnalysisToDb(workspaceId, analysis)
      setSessions(prev => [saved.session, ...prev])
      setFindingsBySession(prev => {
        const next = new Map(prev)
        next.set(saved.session.id, saved.findings)
        return next
      })
      setActiveSessionId(saved.session.id)
      setLastAnalysisMeta(analysis)
      setLastCsvInput({ fileName, csvText })
      setLatestPromotionLedger(null)
      toast.success(
        'Scan complete',
        `Found ${formatCents(saved.session.total_leak_cents)} across ${saved.findings.length} ${saved.findings.length === 1 ? 'finding' : 'findings'}. Your books weren't touched.`,
      )
    } catch (err) {
      toast.error(
        "We couldn't read that file",
        err instanceof Error ? err.message : "Make sure it's a CSV export and try again.",
      )
    } finally {
      setAnalyzing(false)
    }
  }

  const handleLoadSample = async () => {
    const sample = loadSampleQuickBooksExport()
    await runCsvAnalysis(sample.csv_text, sample.file_name, sample.as_of_date)
  }

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return
    const text = await file.text()
    await runCsvAnalysis(text, file.name)
  }

  const handleDismissFinding = async (findingId: string) => {
    if (!workspaceId || !activeSession || busyFindingId) return
    setBusyFindingId(findingId)
    try {
      const res = await shadowQueries.dismissShadowFindingInDb({
        workspaceId,
        sessionId: activeSession.id,
        findingId,
        allSessionFindings: activeFindings,
      })
      setFindingsBySession(prev => {
        const next = new Map(prev)
        const current = next.get(activeSession.id) ?? []
        next.set(
          activeSession.id,
          current.map(f => (f.id === findingId ? res.finding : f)),
        )
        return next
      })
      setSessions(prev =>
        prev.map(s =>
          s.id === activeSession.id ? { ...s, total_leak_cents: res.totalLeakCents } : s,
        ),
      )
      toast.info('Finding dismissed', `Recoverable total updated to ${formatCents(res.totalLeakCents)}.`)
    } catch (err) {
      toast.error('Dismiss failed', err instanceof Error ? err.message : 'Retry dismissing finding.')
    } finally {
      setBusyFindingId(null)
    }
  }

  const handlePromoteToLiveOs = async () => {
    if (!workspaceId || !activeSession || promoting) return
    const promotableCount = activeFindings.filter(f => f.status === 'open').length
    if (promotableCount === 0) {
      toast.info('Nothing to promote', 'All open findings in this session are already promoted or dismissed.')
      return
    }
    setPromoting(true)
    try {
      const res = await shadowQueries.promoteShadowSessionInDb({
        workspaceId,
        session: activeSession,
        findings: activeFindings,
      })
      setSessions(prev => prev.map(s => (s.id === res.session.id ? res.session : s)))
      setFindingsBySession(prev => {
        const next = new Map(prev)
        next.set(res.session.id, res.findings)
        return next
      })
      setLatestPromotionLedger(res.ledgerEntry)
      toast.success(
        'Promoted',
        `${promotableCount} ${promotableCount === 1 ? 'record' : 'records'} added to your workspace. You can undo this anytime.`,
      )
    } catch (err) {
      toast.error(
        'Promotion failed',
        err instanceof Error ? err.message : 'Retry promoting Shadow Mode records.',
      )
    } finally {
      setPromoting(false)
    }
  }

  const handleUndoPromotion = async () => {
    if (!workspaceId || !latestPromotionLedger || !activeSession || undoing) return
    setUndoing(true)
    try {
      const reversed = await autonomousQueries.reverseLedgerEntryInDb({
        workspaceId,
        entry: latestPromotionLedger,
      })
      setLatestPromotionLedger(reversed)
      await loadShadowState(true)
      toast.info('Undone', 'Everything is back the way it was.')
    } catch (err) {
      toast.error('Undo failed', err instanceof Error ? err.message : 'Try undoing again.')
    } finally {
      setUndoing(false)
    }
  }

  const handleOpenMigrationCenter = () => {
    if (lastCsvInput) {
      setPendingMigrationCsv(lastCsvInput)
    }
    navigateSection('migrate')
  }

  const handleTransferAllToLiveOs = async () => {
    if (!workspaceId || transferring) return
    const intakeSession = activeSession?.source_system === 'universal_intake'
    if (!intakeSession && !lastCsvInput) return
    setTransferring(true)
    try {
      if (intakeSession && activeSession) {
        const files = await fetchIntakeStagingFiles({
          workspaceId,
          shadowSessionId: activeSession.id,
        })
        if (files.length === 0) {
          toast.error(
            'Nothing to stage',
            'This intake scan has no records waiting in Migration Center.',
          )
          return
        }
        setPendingMigrationFiles(files)
      } else if (lastCsvInput) {
        setPendingMigrationCsv(lastCsvInput)
      }
      navigateSection('migrate')
      toast.success(
        'Staged in Migration Center',
        'Live books are unchanged until you commit the batch there. That commit stays reversible with 1-Click Undo.',
      )
    } catch (err) {
      toast.error(
        'Could not stage transfer',
        err instanceof Error ? err.message : 'Open Migration Center to review the records.',
      )
    } finally {
      setTransferring(false)
    }
  }

  if (!workspaceId) return <div />

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-50">
              Shadow Mode leak scanner
            </h2>
            <Badge tone="brand">Read-only</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Drop in a QuickBooks, Zoho, Stripe, or bank export. Find lost revenue and duplicate
            charges before you touch your live books.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadShadowState(true)}
          className="exec-btn-secondary self-start !px-3.5 !py-2 !text-xs touch-target"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {refreshing ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      {/* Read-Only Safety Banner */}
      <div
        role="status"
        className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold text-emerald-300">
              Your live books are untouched
            </p>
            <p className="text-[11px] text-slate-300">
              We analyze a separate copy of your data. Nothing changes in your live invoices or
            balances until you choose Promote.
            </p>
          </div>
        </div>
        {activeSession ? (
          <Badge tone={activeSession.status === 'promoted' ? 'emerald' : 'neutral'}>
            Session: {activeSession.status}
          </Badge>
        ) : null}
      </div>

      {/* Upload + Sample Export Controls */}
      <section className="exec-surface p-5 sm:p-6 space-y-4">
        <div
          onDragOver={e => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={e => {
            e.preventDefault()
            setDragActive(false)
            const droppedFile = e.dataTransfer.files?.[0]
            void handleFileSelected(droppedFile)
          }}
          className={`rounded-2xl border-2 border-dashed p-6 transition ${
            dragActive
              ? 'border-[#FF7849] bg-[rgba(242, 84, 27,0.12)]'
              : 'border-slate-700 bg-[#0D1B2A]/80 hover:border-slate-600'
          }`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FF7849]/35 bg-[rgba(242, 84, 27,0.16)] text-[#FF7849]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-50">
                  Drop a CSV export here
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  We recognize quote, invoice, vendor bill, card, and subscription columns
                automatically.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                aria-label="Upload CSV export for Shadow Mode analysis"
                onChange={e => {
                  const chosen = e.target.files?.[0]
                  void handleFileSelected(chosen)
                  e.target.value = ''
                }}
                className="sr-only"
              />
              <button
                type="button"
                disabled={analyzing}
                onClick={() => fileInputRef.current?.click()}
                className="exec-btn-secondary !text-xs touch-target"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#FF7849]" aria-hidden="true" />
                {analyzing ? 'Scanning CSV…' : 'Choose file'}
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleLoadSample()}
                className="exec-btn-primary !text-xs touch-target"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Try sample QuickBooks data </button>
            </div>
          </div>
        </div>

        {sessions.length > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label
              htmlFor="shadow-session-select"
              className="text-xs font-semibold text-slate-300"
            >
              Scan history ({sessions.length})
            </label>
            <select
              id="shadow-session-select"
              value={activeSession?.id ?? ''}
              onChange={e => {
                setActiveSessionId(e.target.value)
                setLatestPromotionLedger(null)
              }}
              className="exec-input !py-1.5 text-xs max-w-md"
            >
              {sessions.map(s => (
                <option key={s.id} value={s.id}>
                  {s.file_name} · {SHADOW_SOURCE_LABELS[s.source_system]} ·{' '}
                  {formatCents(s.total_leak_cents)} ({s.status})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </section>

      {/* Hero Metric & Category KPIs */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
      ) : activeSession ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              label="Total recoverable"
              value={formatCents(totalRecoverableCents)}
              subtitle={`${openFindings.filter(item => item.category !== 'staged_intake').length} active leak(s) · ${activeSession.row_count} rows scanned`}
              badge={{
                text: SHADOW_SOURCE_LABELS[activeSession.source_system],
                tone: 'brand',
              }}
              accent="brand"
            />
            <MetricCard
              label="Unbilled Quotes"
              value={formatCents(categoryTotals.unbilled_quote)}
              subtitle="Accepted quotes not yet invoiced"
              accent={categoryTotals.unbilled_quote > 0 ? 'brand' : 'slate'}
            />
            <MetricCard
              label="Overdue AR"
              value={formatCents(categoryTotals.overdue_ar)}
              subtitle="Customer invoices past due"
              accent={categoryTotals.overdue_ar > 0 ? 'rose' : 'slate'}
            />
            <MetricCard
              label="Duplicate charges"
              value={formatCents(categoryTotals.duplicate_vendor_charge)}
              subtitle="Same charge twice within 14 days"
              accent={categoryTotals.duplicate_vendor_charge > 0 ? 'amber' : 'slate'}
            />
            <MetricCard
              label="Price creep"
              value={formatCents(categoryTotals.recurring_creep)}
              subtitle="Subscription and vendor increases, per year"
              accent={categoryTotals.recurring_creep > 0 ? 'emerald' : 'slate'}
            />
          </div>

          {/* Promotion + 1-Click Undo Bar */}
          <section className="exec-surface p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-slate-50">{activeSession.file_name}</p>
                {activeSession.created_at ? (
                  <span className="text-[11px] text-slate-400">
                    Scanned {formatDateTime(activeSession.created_at)}
                  </span>
                ) : null}
                {lastAnalysisMeta ? (
                  <Badge tone="neutral">{lastAnalysisMeta.clean_row_count} clean row(s) untouched</Badge>
                ) : null}
              </div>
              <p className="text-xs text-slate-400">
                Dismiss anything that isn&apos;t a real issue, then promote the rest. You can undo it in
              one click.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:flex-wrap md:items-center md:gap-2.5">
              {latestPromotionLedger && latestPromotionLedger.status === 'executed' ? (
                <button
                  type="button"
                  disabled={undoing}
                  onClick={() => void handleUndoPromotion()}
                  className="exec-btn-secondary !min-h-[48px] w-full justify-center !text-xs border-amber-500/40 text-amber-300 touch-target md:!min-h-0 md:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {undoing ? 'Reversing…' : 'Undo promotion'}
                </button>
              ) : null}

              <button
                type="button"
                disabled={
                  promoting ||
                  activeSession.status === 'promoted' ||
                  activeFindings.every(f => f.status !== 'open')
                }
                onClick={() => void handlePromoteToLiveOs()}
                className="exec-btn-emerald !min-h-[48px] w-full justify-center !text-xs touch-target md:!min-h-0 md:w-auto"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {activeSession.status === 'promoted'
                  ? 'Promoted'
                  : promoting
                    ? 'Promoting…'
                    : 'Promote to workspace'}
              </button>

              {lastCsvInput || activeSession.source_system === 'universal_intake' ? (
                <button
                  type="button"
                  disabled={transferring}
                  onClick={() => void handleTransferAllToLiveOs()}
                  className="exec-btn-primary !min-h-[48px] w-full justify-center !text-xs touch-target md:!min-h-0 md:w-auto"
                >
                  <FolderSync className="h-4 w-4" aria-hidden="true" />
                  {transferring ? 'Staging…' : 'Transfer All Records to Live OS'}
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleOpenMigrationCenter}
                className="exec-btn-secondary !min-h-[48px] w-full justify-center !text-xs touch-target md:!min-h-0 md:w-auto"
              >
                <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
                Full Migration Center
              </button>
            </div>
          </section>

          {/* Filterable Findings Table */}
          <section className="exec-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_FILTER_OPTIONS.map(opt => {
                  const selected = categoryFilter === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCategoryFilter(opt.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                        selected
                          ? 'border-[#FF7849]/50 bg-[rgba(242, 84, 27,0.18)] text-[#FF9F7A]'
                          : 'border-slate-700 bg-[#0D1B2A] text-slate-300 hover:bg-[#131f33]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDismissed}
                  onChange={e => setShowDismissed(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-[#F2541B]"
                />
                Show Dismissed
              </label>
            </div>

            {filteredFindings.length === 0 ? (
              <EmptyState
                title="No findings match"
                description="Try another filter or upload another export."
                icon={<Radar className="h-5 w-5 text-[#FF7849]" aria-hidden="true" />}
              />
            ) : (
              <div className="space-y-2.5">
                {filteredFindings.map(item => {
                  const reason =
                    item.proof_summary ||
                    (typeof item.evidence_json.reason === 'string'
                      ? item.evidence_json.reason
                      : 'Flagged from your export')
                  const recommended =
                    typeof item.evidence_json.recommended_action === 'string'
                      ? item.evidence_json.recommended_action
                      : 'Review before promoting'
                  const refLabel =
                    typeof item.evidence_json.reference === 'string'
                      ? item.evidence_json.reference
                      : typeof item.evidence_json.duplicate_reference === 'string'
                        ? item.evidence_json.duplicate_reference
                        : typeof item.evidence_json.latest_reference === 'string'
                          ? item.evidence_json.latest_reference
                          : null

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 transition ${
                        item.status === 'dismissed'
                          ? 'border-slate-800/80 bg-[#0D1B2A]/60 opacity-65'
                          : 'border-slate-800 bg-[#131f33]/75'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={categoryBadgeTone(item.category)}>
                              {SHADOW_CATEGORY_LABELS[item.category]}
                            </Badge>
                            {refLabel ? (
                              <span className="font-mono text-[11px] text-slate-300 bg-[#0D1B2A] border border-slate-700 px-2 py-0.5 rounded">
                                {refLabel}
                              </span>
                            ) : null}
                            <Badge
                              tone={
                                item.status === 'promoted'
                                  ? 'emerald'
                                  : item.status === 'dismissed'
                                    ? 'neutral'
                                    : 'amber'
                              }
                            >
                              {item.status}
                            </Badge>
                          </div>

                          <p className="text-sm font-bold text-slate-50">{item.counterparty}</p>

                          {/* Plain-English Proof Card */}
                          <div className="rounded-lg border border-slate-700/80 bg-[#0D1B2A]/90 px-3 py-2 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              <span>Proof</span>
                              <span className="font-mono tabular-nums text-[#FF9F7A]">
                                {item.amount_cents.toLocaleString('en-US')} cents
                              </span>
                            </div>
                            <p className="text-xs text-slate-200 leading-relaxed">{reason}</p>
                          </div>

                          <p className="text-[11px] text-slate-400">
                            Next step: {recommended}
                          </p>
                        </div>

                        <div className="flex w-full flex-col gap-2 shrink-0 sm:w-auto sm:items-end">
                          <span className="text-base font-bold text-slate-50 tabular-nums sm:text-right">
                            {formatCents(item.amount_cents)}
                          </span>
                          {item.status === 'open' ? (
                            <button
                              type="button"
                              disabled={busyFindingId === item.id}
                              onClick={() => void handleDismissFinding(item.id)}
                              className="exec-btn-secondary !min-h-[48px] w-full justify-center !px-3 !text-[11px] md:!min-h-0 md:w-auto md:!py-1.5"
                            >
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              {busyFindingId === item.id ? 'Dismissing…' : 'Dismiss'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      ) : (
        <EmptyState
          title="No scans yet"
          description="Upload an export or try the sample data to see what Shadow Mode finds."
          icon={<Radar className="h-6 w-6 text-[#FF7849]" aria-hidden="true" />}
        />
      )}
    </div>
  )
}
