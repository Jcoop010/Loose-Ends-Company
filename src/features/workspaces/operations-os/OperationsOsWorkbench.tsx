import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Radar, RotateCcw, Upload } from 'lucide-react'
import { Badge, MetricCard } from '../../../components/ui/MetricCard'
import { useToast } from '../../../components/ui/Toast'
import { buildIntentPreview } from '../../../lib/command/intentPreview'
import { extractSmartDocument } from '../../../lib/documents/smartDocumentRoute'
import { prepareIngestBatch } from '../../../lib/intake/ingestBatch'
import { MAPPABLE_FIELDS, type CanonicalEntity, type MappableField } from '../../../lib/intake/canonical'
import { migrationBundleForRecords } from '../../../lib/intake/mergeEngine'
import { evaluateJobMargin } from '../../../lib/autonomousOs/jobMarginEngine'
import {
  cockpitLens,
  demoOperationsView,
  DEMO_INTAKE_PASTE,
  exceptionsForLens,
  kpiPresentation,
  loadWorkspaceOperations,
  projectWorkspaceOperations,
  type CockpitPanel,
  type CockpitRole,
  type OperationsViewModel,
} from '../../../lib/jobs/operationsCockpit'
import {
  executePlaybook,
  previewChangeOrder,
  previewDraftInvoice,
  previewDuplicateBill,
  previewMatchPayment,
  previewShortShip,
  undoPlaybook,
  type PlaybookPreview,
  type PlaybookWorld,
} from '../../../lib/jobs/reconcilePlaybooks'
import { useAppRouter } from '../../../state/RouterContext'

const DEMO_DOCUMENT = 'Invoice: INV-77\nVendor: Midwest Supply\nDate: 2026-12-01\nSubtotal: $80.00\nTax: $0.00\nTotal: $80.00\nFilter 1 $40.00 $40.00\nGasket 1 $40.00 $40.00'

export function OperationsOsWorkbench({
  workspaceId,
  variant,
  loadWorkspace,
  onApplyPlaybook,
  onUndoLedger,
}: {
  workspaceId: string | null
  variant: 'demo' | 'workspace'
  loadWorkspace?: (workspaceId: string) => Promise<OperationsViewModel>
  onApplyPlaybook?: (preview: PlaybookPreview) => Promise<void>
  onUndoLedger?: (ledgerId: string) => Promise<void>
}): ReactElement {
  const toast = useToast()
  const { getParam } = useAppRouter()
  const intentQuery = getParam('intent') ?? ''
  const isDemo = variant === 'demo'
  const [cockpit, setCockpit] = useState<CockpitRole>('founder')
  const [tab, setTab] = useState<CockpitPanel>('radar')
  const [paste, setPaste] = useState(isDemo ? DEMO_INTAKE_PASTE : '')
  const [preset, setPreset] = useState('auto')
  const [entity, setEntity] = useState<CanonicalEntity | ''>('')
  const [columnField, setColumnField] = useState<Record<string, MappableField | 'source_metadata'>>({})
  const [demoView, setDemoView] = useState<OperationsViewModel>(() => demoOperationsView())
  const [liveView, setLiveView] = useState<OperationsViewModel | null>(isDemo ? null : emptyWorkspace(today()))
  const [liveError, setLiveError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!isDemo && Boolean(workspaceId))
  const [preview, setPreview] = useState<PlaybookPreview | null>(null)
  const [undoStack, setUndoStack] = useState<PlaybookPreview[]>([])
  const [migrationBatchId, setMigrationBatchId] = useState<string | null>(null)
  const [docText, setDocText] = useState(isDemo ? DEMO_DOCUMENT : '')
  const [docResult, setDocResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof prepareIngestBatch>> | null>(null)

  const view = isDemo ? demoView : (liveView ?? emptyWorkspace(today()))
  const lens = cockpitLens(cockpit)
  const visibleExceptions = exceptionsForLens(view.exceptions, cockpit)
  const kpis = kpiPresentation(view, cockpit)

  useEffect(() => {
    if (isDemo || !workspaceId) return undefined
    let cancelled = false
    setLoading(true)
    const loader = loadWorkspace ?? ((id: string) => loadWorkspaceOperations(id, today()))
    void loader(workspaceId)
      .then(next => {
        if (!cancelled) {
          setLiveView(next)
          setLiveError(null)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setLiveView(emptyWorkspace(today()))
          setLiveError(err instanceof Error ? err.message : 'This workspace ledger could not be read.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isDemo, workspaceId, loadWorkspace])

  useEffect(() => {
    if (!paste.trim()) {
      setPrepared(null)
      return undefined
    }
    let cancelled = false
    void prepareIngestBatch({
      paste,
      preset,
      entityOverrides: entity ? { 'paste.txt': entity } : undefined,
      columnOverrides: { 'paste.txt': columnField },
    }).then(value => {
      if (!cancelled) setPrepared(value)
    })
    return () => {
      cancelled = true
    }
  }, [paste, preset, entity, columnField])

  const intent = useMemo(() => (intentQuery ? buildIntentPreview(intentQuery) : null), [intentQuery])
  const headers = prepared?.mapped[0]?.columns ?? []
  const openInvoice = view.invoices.find(invoice => invoice.status !== 'paid' && invoice.status !== 'void' && invoice.total_cents > invoice.amount_paid_cents) ?? null
  const duplicate = visibleExceptions.find(item => item.kind === 'duplicate_vendor_charge')
  const duplicateBill = duplicate ? view.bills.find(bill => bill.id === duplicate.record_id) ?? view.bills[0] ?? null : null
  const shortShip = view.radar.purchase_orders.find(po => po.received_qty < po.ordered_qty) ?? null
  const weakJob = view.jobs.find(job => evaluateJobMargin(job).computed_status !== 'healthy') ?? null

  function chooseRole(role: CockpitRole) {
    setCockpit(role)
    setTab(cockpitLens(role).home)
    setPreview(null)
  }

  async function reloadLive() {
    if (isDemo || !workspaceId) return
    const loader = loadWorkspace ?? ((id: string) => loadWorkspaceOperations(id, today()))
    setLiveView(await loader(workspaceId))
  }

  async function onFiles(fileList: FileList | null) {
    const file = fileList?.[0]
    if (!file) return
    setPaste(await file.text())
    setEntity('')
    setColumnField({})
  }

  async function postToBooks() {
    if (!prepared) return
    const accepted = prepared.preview.rows.filter(row => row.resolution !== 'skip_quarantine').map(row => row.record)
    if (!prepared.preview.balance_ok) {
      toast.error('Balance check failed', 'Quarantine the rows whose cents do not tie out.')
      return
    }
    if (!workspaceId || isDemo) {
      toast.success('Preview is ready', 'This demo does not post into a workspace ledger.')
      return
    }
    setBusy(true)
    try {
      const bundle = migrationBundleForRecords(accepted)
      if (!bundle.validation.cent_verified) throw new Error(bundle.validation.errors[0] || 'Cent check failed.')
      const { commitMigrationBundleInDb } = await import('../../../lib/migration/migrationQueries')
      const result = await commitMigrationBundleInDb({ workspaceId, bundle })
      setMigrationBatchId(result.batch_id)
      toast.success('Posted to the books', `Migration ${result.batch_id} is on the Agent Action Ledger.`)
    } catch (err) {
      toast.error('Post did not complete', err instanceof Error ? err.message : 'The migration commit was not applied.')
    } finally {
      setBusy(false)
    }
  }

  async function undoBooks() {
    if (!workspaceId || !migrationBatchId || isDemo) {
      toast.error('Nothing to undo', 'Post a workspace batch before using 1-Click Undo.')
      return
    }
    setBusy(true)
    try {
      const { undoMigrationBatchInDb } = await import('../../../lib/migration/migrationQueries')
      await undoMigrationBatchInDb({ workspaceId, batchId: migrationBatchId })
      toast.success('Batch rolled back', migrationBatchId)
      setMigrationBatchId(null)
    } catch (err) {
      toast.error('Undo failed', err instanceof Error ? err.message : 'Retry from the Agent Ledger.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmPlaybook() {
    if (!preview || preview.blocked_reason) return
    if (isDemo) {
      const world = toWorld(demoView)
      const executed = executePlaybook(world, preview)
      setDemoView(current => ({
        ...current,
        invoices: executed.world.invoices,
        bills: executed.world.bills,
        jobs: executed.world.jobs,
      }))
      setUndoStack(stack => [preview, ...stack])
      setPreview(null)
      toast.success('Playbook applied in this demo', preview.summary)
      return
    }
    if (!workspaceId) return
    setBusy(true)
    try {
      if (onApplyPlaybook) {
        await onApplyPlaybook(preview)
      } else {
        const { supabase } = await import('../../../lib/supabase')
        const { error } = await supabase.rpc('apply_ops_playbook', {
          p_workspace_id: workspaceId,
          p_playbook: preview.kind,
          p_before: preview.before_state,
          p_after: preview.after_state,
          p_impact_cents: preview.impact_cents,
          p_summary: preview.summary,
        })
        if (error) throw error
      }
      setPreview(null)
      toast.success('Playbook posted to the ledger', preview.summary)
      await reloadLive()
    } catch (err) {
      toast.error('Playbook was not posted', err instanceof Error ? err.message : 'The ledger did not accept this playbook.')
    } finally {
      setBusy(false)
    }
  }

  async function undoLedger(ledgerId: string) {
    if (isDemo) {
      const latest = undoStack[0]
      if (!latest) return
      const restored = undoPlaybook(toWorld(demoView), latest)
      setDemoView(current => ({ ...current, invoices: restored.invoices, bills: restored.bills, jobs: restored.jobs }))
      setUndoStack(stack => stack.slice(1))
      toast.success('Playbook undone', latest.title)
      return
    }
    if (!workspaceId) return
    setBusy(true)
    try {
      if (onUndoLedger) {
        await onUndoLedger(ledgerId)
      } else {
        const { fetchAgentActionLedger, reverseLedgerEntryInDb } = await import('../../../lib/autonomousOs/queries')
        const rows = await fetchAgentActionLedger(workspaceId)
        const entry = rows.find(row => row.id === ledgerId)
        if (!entry) throw new Error('That ledger entry is no longer on this workspace.')
        await reverseLedgerEntryInDb({ workspaceId, entry })
      }
      toast.success('Ledger entry reversed', ledgerId)
      await reloadLive()
    } catch (err) {
      toast.error('Undo failed', err instanceof Error ? err.message : 'The ledger entry was not reversed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 text-white" data-cockpit={cockpit} data-source={view.source}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF5A1F]">{lens.title}</p>
          <h1 className="mt-1 text-2xl font-semibold text-white">{isDemo ? 'Demo operating picture' : 'Workspace operating picture'}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300">
            {isDemo
              ? 'Sample records stay on this demo. They are not your books.'
              : 'Figures below are read from this workspace ledger. An empty ledger stays empty.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Operating lens">
          {(['founder', 'operations', 'bookkeeper'] as const).map(role => (
            <button
              key={role}
              type="button"
              aria-pressed={cockpit === role}
              onClick={() => chooseRole(role)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${cockpit === role ? 'bg-[#FF5A1F] text-white' : 'border border-slate-700 text-slate-300'}`}
            >
              {cockpitLens(role).title}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3" data-kpis={lens.kpis.join(',')}>
        {kpis.map(card => (
          <MetricCard key={card.label} label={card.label} value={card.value} subtitle={card.subtitle} />
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {lens.panels.map(panel => (
          <button key={panel} type="button" onClick={() => setTab(panel)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === panel ? 'bg-white text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
            {panel === 'radar' ? (cockpit === 'operations' ? 'Floor exceptions' : cockpit === 'bookkeeper' ? 'Receivables and payables' : 'Margin and collections') : panel === 'ledger' ? 'Agent ledger' : 'Intake and merge'}
          </button>
        ))}
      </div>

      {intent ? (
        <section className="rounded-2xl border border-[#FF5A1F]/50 bg-[#14110f] p-4">
          <h2 className="text-sm font-semibold text-white">{intent.title}</h2>
          <p className="mt-1 text-sm text-slate-300">{intent.summary}</p>
        </section>
      ) : null}
      {liveError ? <p className="text-sm text-rose-200">{liveError}</p> : null}
      {loading ? <p className="text-sm text-slate-300">Reading this workspace ledger.</p> : null}

      {tab === 'radar' ? (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold"><Radar className="h-4 w-4 text-[#FF5A1F]" /> {lens.title} exceptions</h2>
          {visibleExceptions.length === 0 ? (
            <p data-empty-radar="true" className="text-sm text-slate-300">
              {isDemo ? 'This demo slice has no exceptions in this lens.' : 'No exceptions are open on this workspace.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleExceptions.slice(0, cockpit === 'founder' ? 5 : 12).map(item => (
                <li key={`${item.kind}-${item.record_id}`} className="rounded-xl border border-slate-800 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-white">{item.title}</span>
                    <Badge tone="brand">{formatCentsLocal(item.amount_cents)}</Badge>
                  </div>
                  <p className="text-xs text-slate-400">{item.detail}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {weakJob ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => setPreview(previewChangeOrder(workspaceId ?? 'demo', weakJob))}>Draft change order</button> : null}
            {openInvoice ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => setPreview(previewMatchPayment(openInvoice, Math.max(0, openInvoice.total_cents - openInvoice.amount_paid_cents)))}>Match payment</button> : null}
            {duplicateBill ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => setPreview(previewDuplicateBill(duplicateBill))}>Flag duplicate bill</button> : null}
            {shortShip ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => setPreview(previewShortShip({ poNumber: shortShip.po_number, vendorName: shortShip.vendor_name, sku: shortShip.sku, orderedQty: shortShip.ordered_qty, receivedQty: shortShip.received_qty, unitCostCents: shortShip.unit_cost_cents }))}>Record short-ship credit</button> : null}
            {isDemo && view.jobs[0] ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => { const job = view.jobs[0]; if (!job) return; setPreview(previewDraftInvoice({ customerName: job.client_name, jobId: job.job_name, unbilledCents: 125000, dueDate: '2026-12-20' })) }}>Generate draft invoice</button> : null}
            {isDemo ? <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => void undoLedger('demo')}>Undo last playbook</button> : null}
          </div>
          {preview ? (
            <div className="rounded-xl border border-[#FF5A1F]/40 p-3">
              <h3 className="text-sm font-semibold">{preview.title}</h3>
              <p className="text-xs text-slate-300">{preview.summary}</p>
              <p className="mt-1 font-mono text-xs text-[#FF5A1F]">{formatCentsLocal(preview.impact_cents)}</p>
              {preview.blocked_reason ? <p className="text-xs text-amber-200">{preview.blocked_reason}</p> : (
                <button type="button" disabled={busy} onClick={() => void confirmPlaybook()} className="mt-2 rounded-xl bg-[#FF5A1F] px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Confirm and write the ledger</button>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'ledger' ? (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#10151c] p-4" data-panel="ledger">
          <h2 className="text-sm font-semibold">Agent Action Ledger</h2>
          {view.ledgerActions.length === 0 ? (
            <p className="text-sm text-slate-300">No agent actions are posted on this workspace.</p>
          ) : (
            <ul className="space-y-2">
              {view.ledgerActions.slice(0, 8).map(entry => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 px-3 py-2">
                  <div>
                    <p className="text-sm text-white">{entry.summary}</p>
                    <p className="font-mono text-xs text-slate-400">{entry.action_type} · {entry.status} · {formatCentsLocal(entry.impact_cents)}</p>
                  </div>
                  {entry.status === 'executed' ? (
                    <button type="button" className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => void undoLedger(entry.id)}>
                      <RotateCcw className="h-3.5 w-3.5" /> 1-Click Undo
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === 'intake' ? (
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">{isDemo ? 'Sample intake' : 'Universal intake'}</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5 text-[#FF5A1F]" />
              Load file
              <input className="sr-only" type="file" accept=".csv,.tsv,.json,.ndjson,.xml,.txt,.md,.xlsx" onChange={event => void onFiles(event.target.files)} />
            </label>
          </div>
          <textarea value={paste} onChange={event => setPaste(event.target.value)} rows={6} placeholder={isDemo ? '' : 'Paste a CSV, JSON, or XML export. Nothing is staged until you post it.'} className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white" aria-label="Intake paste" />
          <div className="flex flex-wrap gap-2">
            <select value={preset} onChange={event => setPreset(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs" aria-label="Source preset">
              <option value="auto">Any CRM / Any ERP / Auto-Detect</option>
              <option value="quickbooks">QuickBooks hint</option>
              <option value="xero">Xero hint</option>
              <option value="zoho">Zoho hint</option>
            </select>
            <select value={entity} onChange={event => setEntity(event.target.value as CanonicalEntity | '')} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs" aria-label="Entity override">
              <option value="">Detect entity</option>
              <option value="company_account">Company account</option>
              <option value="invoice_ar">Invoice AR</option>
              <option value="bill_ap">Bill AP</option>
              <option value="purchase_order">Purchase order</option>
              <option value="inventory_item">Inventory</option>
              <option value="job_work_order">Job / work order</option>
            </select>
          </div>
          {prepared ? (
            <p className="font-mono text-xs text-slate-300">
              {prepared.preview.new_count} new · {prepared.preview.merge_count} merges · {prepared.preview.quarantine_count} quarantined · {prepared.preview.impact_cents} cents
            </p>
          ) : (
            <p className="text-sm text-slate-400">{isDemo ? 'Load the sample paste to preview a merge.' : 'No file is loaded. The merge preview stays blank.'}</p>
          )}
          {headers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <tbody>
                  {headers.map(column => (
                    <tr key={column.header} className="border-t border-slate-800">
                      <td className="py-1 pr-3 text-white">{column.header}</td>
                      <td>
                        <select aria-label={`Map ${column.header}`} value={columnField[column.header] ?? column.field} onChange={event => setColumnField(current => ({ ...current, [column.header]: event.target.value as MappableField | 'source_metadata' }))} className="rounded border border-slate-700 bg-slate-950 px-2 py-1">
                          <option value="source_metadata">Keep in source metadata</option>
                          {MAPPABLE_FIELDS.map(field => <option key={field} value={field}>{field}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || isDemo} onClick={() => void postToBooks()} className="rounded-xl bg-[#FF5A1F] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Post accepted rows</button>
            <button type="button" disabled={busy || isDemo} onClick={() => void undoBooks()} className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs"><RotateCcw className="h-3.5 w-3.5" /> 1-Click Undo</button>
          </div>
          {tab === 'intake' ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Document drop</h3>
              <textarea value={docText} onChange={event => setDocText(event.target.value)} rows={4} placeholder="Paste a bill or invoice. The original text stays attached to the route decision." className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs" aria-label="Document text" />
              <button type="button" onClick={() => void extractSmartDocument({ fileName: 'drop.txt', text: docText, dial: isDemo ? 'full_auto' : 'approve_1tap', dollarCapCents: 50000 }).then(extracted => setDocResult(`${extracted.route.toUpperCase()} · ${extracted.total_cents} cents · ${extracted.route_reason}`))} className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-950">Extract and route</button>
              {docResult ? <p className="text-sm text-white">{docResult}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

function toWorld(view: OperationsViewModel): PlaybookWorld {
  return { invoices: view.invoices, bills: view.bills, jobs: view.jobs, claims: [] }
}

function emptyWorkspace(asOf: string): OperationsViewModel {
  return projectWorkspaceOperations({
    asOf,
    invoices: [],
    bills: [],
    jobs: [],
    purchaseOrders: [],
    stock: [],
    vendorCharges: [],
    prices: [],
    ledgerEntries: [],
    ledgerActions: [],
  })
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatCentsLocal(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(cents))
  return `${sign}$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`
}
