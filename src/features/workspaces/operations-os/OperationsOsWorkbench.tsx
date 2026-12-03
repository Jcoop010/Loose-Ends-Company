import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Radar, RotateCcw, Upload } from 'lucide-react'
import { Badge, MetricCard } from '../../../components/ui/MetricCard'
import { useToast } from '../../../components/ui/Toast'
import { buildIntentPreview } from '../../../lib/command/intentPreview'
import { extractSmartDocument } from '../../../lib/documents/smartDocumentRoute'
import { prepareIngestBatch } from '../../../lib/intake/ingestBatch'
import { MAPPABLE_FIELDS, moneyStringToCents, type CanonicalEntity, type MappableField } from '../../../lib/intake/canonical'
import { migrationBundleForRecords, type MergeResolution } from '../../../lib/intake/mergeEngine'
import { rollupJobCost, type JobCostDocument } from '../../../lib/jobs/jobCostRollup'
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
import { detectExceptions } from '../../../lib/jobs/exceptionRadar'
import { issueScopedMagicLink } from '../../../lib/portal/scopedMagicLink'
import { useAppRouter } from '../../../state/RouterContext'
import type { JobMarginRecord } from '../../../lib/autonomousOs/types'

type Cockpit = 'founder' | 'operations' | 'bookkeeper'
type Tab = 'intake' | 'radar' | 'documents' | 'links'

const SAMPLE_PASTE = [
  'customer_name,email,invoice_total,custom_territory',
  'Summit Mechanical LLC,ap@summit.example,"$1,250.00",OH-4',
].join('\n')

const SAMPLE_DOCS: JobCostDocument[] = [
  { id: 'inv', job_id: 'JOB-18', kind: 'invoice_ar', status: 'sent', amount_cents: 100000, estimate_cents: 30000 },
  { id: 'po', job_id: 'JOB-18', kind: 'purchase_order', status: 'received', amount_cents: 40000, po_number: 'PO-18' },
  { id: 'bill', job_id: 'JOB-18', kind: 'bill_ap', status: 'open', amount_cents: 45000, po_number: 'PO-18' },
  { id: 'use', job_id: 'JOB-18', kind: 'inventory_consumption', status: 'posted', amount_cents: 5000 },
]

const SAMPLE_JOB: JobMarginRecord = {
  id: 'job-margin-18',
  workspace_id: 'sample',
  entity_id: null,
  job_name: 'JOB-18',
  client_name: 'Summit Mechanical',
  quoted_revenue_cents: 100000,
  material_po_cents: 80000,
  vendor_bill_cents: 0,
  labor_cents: 0,
  target_margin_bps: 3000,
  status: 'margin_warning',
}

function emptyWorld(): PlaybookWorld {
  return {
    invoices: [{
      id: 'inv-220',
      invoice_number: 'INV-220',
      customer_name: 'Summit Mechanical',
      customer_email: 'ap@summit.example',
      subtotal_cents: 125000,
      tax_cents: 0,
      total_cents: 125000,
      amount_paid_cents: 0,
      status: 'sent',
      due_date: '2026-11-01',
    }],
    bills: [{
      id: 'bill-19',
      vendor_name: 'Midwest Supply',
      invoice_number: 'BILL-19',
      total_cents: 45000,
      match_status: 'unmatched',
    }],
    jobs: [{ ...SAMPLE_JOB }],
    claims: [],
  }
}

export function OperationsOsWorkbench({ workspaceId }: { workspaceId: string | null }): ReactElement {
  const toast = useToast()
  const { getParam } = useAppRouter()
  const intentQuery = getParam('intent') ?? ''
  const [cockpit, setCockpit] = useState<Cockpit>('founder')
  const [tab, setTab] = useState<Tab>('intake')
  const [paste, setPaste] = useState(SAMPLE_PASTE)
  const [preset, setPreset] = useState('auto')
  const [entity, setEntity] = useState<CanonicalEntity | ''>('')
  const [columnField, setColumnField] = useState<Record<string, MappableField | 'source_metadata'>>({})
  const [resolutions, setResolutions] = useState<Record<string, MergeResolution>>({})
  const [world, setWorld] = useState<PlaybookWorld>(emptyWorld)
  const [preview, setPreview] = useState<PlaybookPreview | null>(null)
  const [undoStack, setUndoStack] = useState<PlaybookPreview[]>([])
  const [migrationBatchId, setMigrationBatchId] = useState<string | null>(null)
  const [docText, setDocText] = useState('Invoice: INV-77\nVendor: Midwest Supply\nDate: 2026-12-01\nSubtotal: $80.00\nTax: $0.00\nTotal: $80.00\nFilter 1 $40.00 $40.00\nGasket 1 $40.00 $40.00')
  const [docResult, setDocResult] = useState<string>('')
  const [magicToken, setMagicToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const preparation = useMemo(() => {
    return prepareIngestBatch({
      paste,
      preset,
      entityOverrides: entity ? { 'paste.txt': entity } : undefined,
      columnOverrides: { 'paste.txt': columnField },
      resolutions,
    })
  }, [paste, preset, entity, columnField, resolutions])
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof prepareIngestBatch>> | null>(null)

  useEffect(() => {
    let cancelled = false
    void preparation.then(value => {
      if (!cancelled) setPrepared(value)
    })
    return () => {
      cancelled = true
    }
  }, [preparation])

  const rollup = useMemo(() => rollupJobCost('JOB-18', SAMPLE_DOCS, 3000), [])
  const exceptions = useMemo(() => detectExceptions({
    as_of: '2026-12-03',
    work_orders: [{ id: 'wo-18', job_id: 'JOB-18', status: 'completed', completed_on: '2026-11-01', customer_name: 'Summit Mechanical', unbilled_cents: 0 }],
    invoices: world.invoices.map(invoice => ({
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      customer_name: invoice.customer_name,
      due_date: invoice.due_date,
      open_cents: Math.max(0, invoice.total_cents - invoice.amount_paid_cents),
      status: invoice.status,
    })),
    vendor_charges: [
      { id: 'c1', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-20', reference: 'BILL-18' },
      { id: 'c2', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-22', reference: 'BILL-19' },
    ],
    prices: [
      { vendor_name: 'Midwest Supply', sku: 'CAP-35', unit_cost_cents: 1800, observed_on: '2026-10-01' },
      { vendor_name: 'Midwest Supply', sku: 'CAP-35', unit_cost_cents: 2100, observed_on: '2026-12-01' },
    ],
    purchase_orders: [{ id: 'po-18', po_number: 'PO-18', vendor_name: 'Midwest Supply', sku: 'CAP-35', ordered_qty: 10, received_qty: 8, unit_cost_cents: 1800 }],
    stock: [{ sku: 'CAP-35', name: 'Capacitor', on_hand_qty: 2, required_qty: 6, job_id: 'JOB-18' }],
  }), [world])

  const intent = useMemo(() => (intentQuery ? buildIntentPreview(intentQuery) : null), [intentQuery])

  const headers = prepared?.mapped[0]?.columns ?? []
  const showIntake = cockpit !== 'operations' || tab === 'intake'
  const showRadar = cockpit !== 'bookkeeper' || tab === 'radar'
  const showMoney = cockpit !== 'operations'

  async function onFiles(fileList: FileList | null) {
    const file = fileList?.[0]
    if (!file) return
    const text = await file.text()
    setPaste(text)
    setEntity('')
    setColumnField({})
  }

  async function postToBooks() {
    if (!prepared) return
    const accepted = prepared.preview.rows
      .filter(row => row.resolution !== 'skip_quarantine')
      .map(row => row.record)
    if (!prepared.preview.balance_ok) {
      toast.error('Balance check failed', 'Quarantine the rows whose cents do not tie out.')
      return
    }
    if (!workspaceId) {
      toast.success('Preview is ready', 'Sign in to a workspace to post these rows through Migration Center.')
      return
    }
    setBusy(true)
    try {
      const bundle = migrationBundleForRecords(accepted)
      if (!bundle.validation.cent_verified) {
        throw new Error(bundle.validation.errors[0] || 'Cent check failed.')
      }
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
    if (!workspaceId || !migrationBatchId) {
      toast.error('Nothing to undo', 'Post a batch before using 1-Click Undo.')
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

  function runPlaybook(next: PlaybookPreview) {
    setPreview(next)
  }

  async function confirmPlaybook() {
    if (!preview || preview.blocked_reason) return
    const executed = executePlaybook(world, preview)
    setWorld(executed.world)
    setUndoStack(stack => [preview, ...stack])
    setPreview(null)
    toast.success('Playbook applied in this session', preview.summary)
    if (workspaceId) {
      const { supabase } = await import('../../../lib/supabase')
      void supabase.rpc('apply_ops_playbook', {
        p_workspace_id: workspaceId,
        p_playbook: preview.kind,
        p_before: preview.before_state,
        p_after: preview.after_state,
        p_impact_cents: preview.impact_cents,
        p_summary: preview.summary,
      }).then(({ error }) => {
        if (error) toast.error('Ledger write is waiting on the migration', error.message)
      })
    }
  }

  function undoLastPlaybook() {
    const latest = undoStack[0]
    if (!latest) return
    setWorld(current => undoPlaybook(current, latest))
    setUndoStack(stack => stack.slice(1))
    toast.success('Playbook undone', latest.title)
  }

  async function readDocument() {
    const extracted = await extractSmartDocument({ fileName: 'drop.txt', text: docText, dial: 'full_auto', dollarCapCents: 50000 })
    setDocResult(`${extracted.route.toUpperCase()} · ${extracted.total_cents} cents · ${extracted.route_reason}`)
  }

  async function createLink() {
    const issued = await issueScopedMagicLink({
      scope: 'invoice_ack',
      subjectType: 'invoice',
      subjectId: world.invoices[0]?.id ?? 'inv-220',
      ttlSeconds: 60 * 60 * 24 * 7,
    })
    setMagicToken(issued.token)
    if (!workspaceId) return
    const { supabase } = await import('../../../lib/supabase')
    const { error } = await supabase.rpc('register_scoped_magic_link', {
      p_workspace_id: workspaceId,
      p_token_hash: issued.record.token_hash,
      p_scope: issued.record.scope,
      p_subject_type: issued.record.subject_type,
      p_subject_id: issued.record.subject_id,
      p_expires_at: issued.record.expires_at,
    })
    if (error) toast.error('Link was created locally only', error.message)
    else toast.success('Magic link registered', 'The raw token is shown once. Only its hash is stored.')
  }

  return (
    <div className="space-y-6 text-white">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF5A1F]">Operations OS</p>
          <h1 className="mt-1 text-2xl font-semibold text-white">Intake, job cost, and the ledger</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300">
            Any CRM or ERP file is mapped in integer cents, checked, and posted only after you confirm. Every post can be undone.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['founder', 'operations', 'bookkeeper'] as const).map(role => (
            <button
              key={role}
              type="button"
              onClick={() => setCockpit(role)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${cockpit === role ? 'bg-[#FF5A1F] text-white' : 'border border-slate-700 text-slate-300'}`}
            >
              {role === 'founder' ? 'Founder' : role === 'operations' ? 'Operations & Floor' : 'Bookkeeper'}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Job 18 revenue" value={formatCentsLocal(rollup.revenue_cents)} subtitle={`${rollup.margin_bps} bps margin`} />
        <MetricCard label="Direct cost" value={formatCentsLocal(rollup.direct_cost_cents)} subtitle={rollup.over_estimate ? 'Over estimate' : 'Inside estimate'} />
        <MetricCard label="Open exceptions" value={String(exceptions.length)} subtitle="Same ledger for every cockpit" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['intake', 'radar', 'documents', 'links'] as const).map(item => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === item ? 'bg-white text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
            {item === 'intake' ? 'Intake & merge' : item === 'radar' ? 'Exception radar' : item === 'documents' ? 'Document drop' : 'Magic links'}
          </button>
        ))}
      </div>

      {intent ? (
        <section className="rounded-2xl border border-[#FF5A1F]/50 bg-[#14110f] p-4">
          <h2 className="text-sm font-semibold text-white">{intent.title}</h2>
          <p className="mt-1 text-sm text-slate-300">{intent.summary}</p>
          <p className="mt-2 font-mono text-sm text-[#FF5A1F]">{intent.cent_deltas.map(delta => `${delta.label} ${delta.delta_cents}`).join(' · ') || 'No cent delta yet'}</p>
        </section>
      ) : null}

      {tab === 'intake' && showIntake ? (
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Universal intake</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5 text-[#FF5A1F]" />
              Load file
              <input className="sr-only" type="file" accept=".csv,.tsv,.json,.ndjson,.xml,.txt,.md,.xlsx" onChange={event => void onFiles(event.target.files)} />
            </label>
          </div>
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
              <option value="contact">Contact</option>
              <option value="invoice_ar">Invoice AR</option>
              <option value="bill_ap">Bill AP</option>
              <option value="purchase_order">Purchase order</option>
              <option value="inventory_item">Inventory</option>
              <option value="job_work_order">Job / work order</option>
              <option value="quote">Quote</option>
              <option value="sop">SOP</option>
            </select>
          </div>
          <textarea value={paste} onChange={event => setPaste(event.target.value)} rows={6} className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white" aria-label="Intake paste" />
          {headers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400">
                  <tr><th className="py-1">Column</th><th>Maps to</th></tr>
                </thead>
                <tbody>
                  {headers.map(column => (
                    <tr key={column.header} className="border-t border-slate-800">
                      <td className="py-1 pr-3 text-white">{column.header}</td>
                      <td>
                        <select
                          aria-label={`Map ${column.header}`}
                          value={columnField[column.header] ?? column.field}
                          onChange={event => setColumnField(current => ({ ...current, [column.header]: event.target.value as MappableField | 'source_metadata' }))}
                          className="rounded border border-slate-700 bg-slate-950 px-2 py-1"
                        >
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
          {prepared ? (
            <>
              <p className="font-mono text-xs text-slate-300">
                {prepared.preview.new_count} new · {prepared.preview.merge_count} merges · {prepared.preview.quarantine_count} quarantined · {prepared.preview.impact_cents} cents · balance {prepared.preview.balance_ok ? 'ties' : 'does not tie'}
              </p>
              {prepared.records.map(record => (
                <p key={record.record_key} className="text-xs text-slate-400">
                  {record.canonical_entity} · {record.display_name} · {record.amount_cents} cents
                  {Object.keys(record.source_metadata.unmapped).length > 0 ? ` · metadata ${JSON.stringify(record.source_metadata.unmapped)}` : ''}
                </p>
              ))}
              {prepared.preview.conflicts.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400"><tr><th>Record</th><th>Field</th><th>Existing</th><th>Incoming</th><th>Resolution</th></tr></thead>
                  <tbody>
                    {prepared.preview.conflicts.map(conflict => (
                      <tr key={`${conflict.record_key}-${conflict.field}`} className="border-t border-slate-800">
                        <td className="py-1">{conflict.record_key}</td>
                        <td>{conflict.field}</td>
                        <td>{conflict.existing_value}</td>
                        <td>{conflict.incoming_value}</td>
                        <td>
                          <select
                            aria-label={`Resolution ${conflict.record_key}`}
                            value={resolutions[conflict.record_key] ?? 'merge_fill_blanks'}
                            onChange={event => setResolutions(current => ({ ...current, [conflict.record_key]: event.target.value as MergeResolution }))}
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-1"
                          >
                            <option value="merge_fill_blanks">Merge & fill blanks</option>
                            <option value="overwrite_existing">Overwrite existing</option>
                            <option value="create_separate">Create separate</option>
                            <option value="skip_quarantine">Skip / quarantine</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="text-xs text-slate-400">No field conflicts in this batch.</p>}
            </>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void postToBooks()} className="rounded-xl bg-[#FF5A1F] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Post accepted rows</button>
            <button type="button" disabled={busy} onClick={() => void undoBooks()} className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs"><RotateCcw className="h-3.5 w-3.5" /> 1-Click Undo</button>
          </div>
        </section>
      ) : null}

      {tab === 'radar' && showRadar ? (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold"><Radar className="h-4 w-4 text-[#FF5A1F]" /> Exception radar</h2>
          <p className="font-mono text-xs text-slate-300">Gross profit {rollup.gross_profit_cents} cents · margin {rollup.margin_bps} bps · {rollup.below_target ? 'below target' : 'on target'} · {rollup.over_estimate ? 'over estimate' : 'within estimate'}</p>
          <ul className="space-y-2">
            {exceptions.filter(item => cockpit !== 'bookkeeper' || item.kind === 'overdue_ar' || item.kind === 'duplicate_vendor_charge' || item.kind === 'vendor_price_creep').map(item => (
              <li key={`${item.kind}-${item.record_id}`} className="rounded-xl border border-slate-800 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-white">{item.title}</span>
                  <Badge tone="brand">{formatCentsLocal(item.amount_cents)}</Badge>
                </div>
                <p className="text-xs text-slate-400">{item.detail}</p>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => runPlaybook(previewDraftInvoice({ customerName: 'Summit Mechanical', jobId: 'JOB-18', unbilledCents: 125000, dueDate: '2026-12-20' }))}>Generate draft invoice</button>
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => runPlaybook(previewDuplicateBill(world.bills[0]))}>Flag duplicate bill</button>
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => runPlaybook(previewShortShip({ poNumber: 'PO-18', vendorName: 'Midwest Supply', sku: 'CAP-35', orderedQty: 10, receivedQty: 8, unitCostCents: 1800 }))}>Record short-ship credit</button>
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => runPlaybook(previewMatchPayment(world.invoices[0], 125000))}>Match payment</button>
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={() => runPlaybook(previewChangeOrder(workspaceId ?? 'sample', world.jobs[0]))}>Draft change order</button>
            <button type="button" className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs" onClick={undoLastPlaybook}>Undo last playbook</button>
          </div>
          {preview ? (
            <div className="rounded-xl border border-[#FF5A1F]/40 p-3">
              <h3 className="text-sm font-semibold">{preview.title}</h3>
              <p className="text-xs text-slate-300">{preview.summary}</p>
              <p className="mt-1 font-mono text-xs text-[#FF5A1F]">{preview.impact_cents} cents</p>
              {preview.blocked_reason ? <p className="text-xs text-amber-200">{preview.blocked_reason}</p> : (
                <button type="button" onClick={() => void confirmPlaybook()} className="mt-2 rounded-xl bg-[#FF5A1F] px-3 py-1.5 text-xs font-semibold">Confirm and write the ledger</button>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'documents' ? (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <h2 className="text-sm font-semibold">Smart document drop</h2>
          <textarea value={docText} onChange={event => setDocText(event.target.value)} rows={6} className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs" aria-label="Document text" />
          <button type="button" onClick={() => void readDocument()} className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-950">Extract and route</button>
          {docResult ? <p className="text-sm text-white">{docResult}</p> : null}
          {showMoney ? <p className="text-xs text-slate-400">Sample check: {moneyStringToCents('$1,250.00')} cents from $1,250.00.</p> : null}
        </section>
      ) : null}

      {tab === 'links' ? (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#10151c] p-4">
          <h2 className="text-sm font-semibold">Zero-login magic link</h2>
          <p className="text-sm text-slate-300">Customers acknowledge an invoice. Vendors confirm a purchase order. The token expires, the database stores only the hash, and the action lands on the ledger.</p>
          <button type="button" onClick={() => void createLink()} className="rounded-xl bg-[#FF5A1F] px-3 py-1.5 text-xs font-semibold">Issue invoice acknowledgement link</button>
          {magicToken ? <p className="break-all font-mono text-xs text-white">{magicToken}</p> : null}
        </section>
      ) : null}
    </div>
  )
}

function formatCentsLocal(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(cents))
  return `${sign}$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`
}
