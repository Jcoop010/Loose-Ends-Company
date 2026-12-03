import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderSync,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  analyzeMigrationFiles,
  getCsvTemplateForEntity,
  loadSampleFullBusinessMigrationPack,
  type MigrationBatchRecord,
  type MigrationCommitResult,
  type MigrationEntityKind,
  type MigrationFileInput,
  type MigrationSourceSystem,
} from '../../../lib/migration'
import { consumePendingMigrationCsv, consumePendingMigrationFiles } from '../../../lib/migration/handoffStore'
import {
  commitMigrationBundleInDb,
  fetchMigrationBatches,
  undoMigrationBatchInDb,
} from '../../../lib/migration/migrationQueries'
import { formatCents } from '../../../lib/autonomousOs'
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

const SOURCE_OPTIONS: ReadonlyArray<{ value: MigrationSourceSystem | 'auto'; label: string }> = [
  { value: 'auto', label: 'Auto-Detect Source' },
  { value: 'quickbooks', label: 'QuickBooks Online' },
  { value: 'zoho', label: 'Zoho Books' },
  { value: 'xero', label: 'Xero' },
  { value: 'jobber', label: 'Jobber' },
  { value: 'servicetitan', label: 'ServiceTitan' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'spreadsheet', label: 'Spreadsheets / Custom' },
  { value: 'shadow_promotion', label: 'Shadow Mode / Universal Intake' },
]

const ENTITY_KIND_OPTIONS: ReadonlyArray<{ value: MigrationEntityKind; label: string }> = [
  { value: 'mixed_transactions', label: 'Combined Transactions (QBO / Zoho / Stripe)' },
  { value: 'customers', label: 'Customers (CRM)' },
  { value: 'vendors', label: 'Vendors / Suppliers' },
  { value: 'inventory', label: 'Inventory & Stock' },
  { value: 'quotes', label: 'Sales Orders & Quotes' },
  { value: 'jobs', label: 'Jobs / Work Orders' },
  { value: 'purchase_orders', label: 'Purchase Orders' },
  { value: 'invoices', label: 'Invoices & AR' },
  { value: 'vendor_bills', label: 'Vendor Bills & AP' },
  { value: 'ledger_entries', label: 'Bookkeeping Ledger' },
  { value: 'bank_transactions', label: 'Bank Feed Transactions' },
  { value: 'workflows', label: 'Workflows & Rules' },
  { value: 'sops', label: 'Living SOPs & Checklists' },
  { value: 'compliance_vault', label: 'Compliance Vault Contracts' },
]

type PreviewTab = 'people' | 'inventory' | 'sales_pos' | 'finances' | 'workflows'

export function MigrationCenterPage(): React.ReactElement {
  const { workspace } = useSession()
  const { navigateSection } = useAppRouter()
  const toast = useToast()
  const workspaceId = workspace?.id ?? null
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [sourceSelection, setSourceSelection] = useState<MigrationSourceSystem | 'auto'>('auto')
  const [stagedFiles, setStagedFiles] = useState<MigrationFileInput[]>([])
  const [activeTab, setActiveTab] = useState<PreviewTab>('people')
  const [dragActive, setDragActive] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [lastCommit, setLastCommit] = useState<MigrationCommitResult | null>(null)

  const [loadingBatches, setLoadingBatches] = useState(true)
  const [batches, setBatches] = useState<MigrationBatchRecord[]>([])
  const [undoingBatchId, setUndoingBatchId] = useState<string | null>(null)

  const loadHistory = useCallback(async () => {
    if (!workspaceId) return
    setLoadingBatches(true)
    try {
      const rows = await fetchMigrationBatches(workspaceId)
      setBatches(rows)
    } catch (err) {
      toast.error(
        'Could not load migration history',
        err instanceof Error ? err.message : 'Retry loading migration batches.',
      )
    } finally {
      setLoadingBatches(false)
    }
  }, [workspaceId, toast])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  // Pick up a Shadow Mode or Universal Intake handoff from the in-memory store.
  useEffect(() => {
    const pendingFiles = consumePendingMigrationFiles()
    if (pendingFiles && pendingFiles.length > 0) {
      setStagedFiles(pendingFiles)
      setSourceSelection('shadow_promotion')
      return
    }
    const pending = consumePendingMigrationCsv()
    if (pending && pending.csvText && pending.fileName) {
      setStagedFiles([
        {
          id: `shadow-${Date.now()}`,
          file_name: pending.fileName,
          content: pending.csvText,
          override_kind: 'mixed_transactions',
        },
      ])
      setSourceSelection('shadow_promotion')
    }
  }, [])

  const bundle = useMemo(() => {
    if (stagedFiles.length === 0) return null
    return analyzeMigrationFiles(
      stagedFiles,
      sourceSelection === 'auto' ? undefined : { sourceSystem: sourceSelection },
    )
  }, [stagedFiles, sourceSelection])

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const next: MigrationFileInput[] = []
    for (let i = 0; i < fileList.length; i += 1) {
      const f = fileList[i]
      const content = await f.text()
      next.push({
        id: `${f.name}-${Date.now()}-${i}`,
        file_name: f.name,
        content,
      })
    }
    setStagedFiles(prev => [...prev, ...next])
    setLastCommit(null)
  }

  const handleLoadFullSample = () => {
    setStagedFiles(loadSampleFullBusinessMigrationPack())
    setLastCommit(null)
    toast.info(
      'Full Business Sample Pack loaded',
      '10 files covering all 13 Loose Ends OS modules are staged and verified.',
    )
  }

  const handleOverrideKind = (fileId: string, kind: MigrationEntityKind) => {
    setStagedFiles(prev =>
      prev.map(f => (f.id === fileId ? { ...f, override_kind: kind } : f)),
    )
  }

  const handleRemoveFile = (fileId: string) => {
    setStagedFiles(prev => prev.filter(f => f.id !== fileId))
  }

  const handleDownloadTemplate = (kind: MigrationEntityKind) => {
    const csv = getCsvTemplateForEntity(kind)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `loose_ends_template_${kind}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleCommitMigration = async () => {
    if (!workspaceId || !bundle || !bundle.validation.cent_verified || committing) return
    setCommitting(true)
    try {
      const res = await commitMigrationBundleInDb({ workspaceId, bundle })
      setLastCommit(res)
      toast.success(
        'Migration committed',
        `${bundle.validation.total_records} records organized across your Loose Ends OS modules. 1-Click Undo is ready.`,
      )
      await loadHistory()
    } catch (err) {
      toast.error(
        'Migration failed',
        err instanceof Error ? err.message : 'Check your files and retry.',
      )
    } finally {
      setCommitting(false)
    }
  }

  const handleUndoBatch = async (batchId: string) => {
    if (!workspaceId || undoingBatchId) return
    setUndoingBatchId(batchId)
    try {
      await undoMigrationBatchInDb({ workspaceId, batchId })
      if (lastCommit?.batch_id === batchId) {
        setLastCommit(null)
      }
      toast.info('Migration rolled back', 'All records from that import batch were cleanly reversed.')
      await loadHistory()
    } catch (err) {
      toast.error(
        'Rollback failed',
        err instanceof Error ? err.message : 'Retry rolling back migration.',
      )
    } finally {
      setUndoingBatchId(null)
    }
  }

  if (!workspaceId) return <div />

  const totals = bundle?.validation.financial_totals_cents

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-50">
              Universal Migration Center
            </h2>
            <Badge tone="brand">Cent-Verified Transfer</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Drop exports from QuickBooks, Zoho, Xero, Jobber, ServiceTitan, Stripe, or spreadsheets.
            We classify, deduplicate, cross-link, and organize everything with 1-Click Undo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Previous system preset"
            value={sourceSelection}
            onChange={e => setSourceSelection(e.target.value as MigrationSourceSystem | 'auto')}
            className="rounded-xl border border-slate-700 bg-[#0D1B2A] px-3 py-2 text-xs font-semibold text-slate-200 focus:border-[#F2541B] focus:outline-none touch-target"
          >
            {SOURCE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadHistory()}
            className="exec-btn-secondary !px-3.5 !py-2 !text-xs touch-target"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {/* Safety Banner */}
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold text-emerald-300">
              Atomic Import + Full 1-Click Rollback
            </p>
            <p className="text-[11px] text-slate-300">
              Every customer, vendor, SKU, quote, job, PO, invoice, vendor bill, ledger entry,
              workflow, SOP, and contract is verified in integer cents before commit and recorded in
              the Agent Action Ledger.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateSection('shadow')}
          className="exec-btn-secondary !text-xs shrink-0 touch-target"
        >
          Back to Shadow Mode
        </button>
      </div>

      {/* Multi-File Dropzone */}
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
            void handleFilesSelected(e.dataTransfer.files)
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragActive
              ? 'border-[#F2541B] bg-[rgba(242,84,27,0.1)]'
              : 'border-slate-700 bg-[#080F1A]/70'
          }`}
        >
          <Upload className="mx-auto h-7 w-7 text-[#FF7849]" aria-hidden="true" />
          <p className="mt-2 text-sm font-bold text-slate-100">
            Drop multiple CSV, TSV, JSON, or Markdown SOP files here
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Customers, Vendors, Inventory, Quotes, Jobs, Purchase Orders, Invoices, Bills, Ledger,
            Workflows &amp; Contracts
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".csv,.tsv,.json,.md,.markdown,.txt"
              onChange={e => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="exec-btn-primary !text-xs touch-target"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              Select Export Files
            </button>

            <button
              type="button"
              onClick={handleLoadFullSample}
              className="exec-btn-secondary !text-xs touch-target"
            >
              <Sparkles className="h-4 w-4 text-[#FF7849]" aria-hidden="true" />
              Load Full Business Sample Pack (All 13 Modules)
            </button>

            {stagedFiles.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setStagedFiles([])
                  setLastCommit(null)
                }}
                className="exec-btn-secondary !text-xs text-rose-300 border-rose-500/30 touch-target"
              >
                Clear Staged Files
              </button>
            ) : null}
          </div>
        </div>

        {/* Downloadable CSV Templates */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300 mr-1">Need clean templates?</span>
          {(
            [
              ['customers', 'Customers'],
              ['vendors', 'Vendors'],
              ['inventory', 'Inventory'],
              ['quotes', 'Quotes'],
              ['purchase_orders', 'Purchase Orders'],
              ['invoices', 'Invoices'],
              ['vendor_bills', 'Vendor Bills'],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => handleDownloadTemplate(kind)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0D1B2A] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-[#FF7849]/50 hover:text-white transition"
            >
              <Download className="h-3 w-3 text-[#FF7849]" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Staged Files Classification Table */}
      {bundle ? (
        <>
          <section className="exec-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-100">
                1. Auto-Classified Export Files ({bundle.file_manifest.length})
              </h3>
              <Badge tone={bundle.validation.cent_verified ? 'emerald' : 'rose'}>
                {bundle.validation.cent_verified ? 'CENT-VERIFIED' : 'Needs Review'}
              </Badge>
            </div>

            <div className="space-y-2">
              {bundle.file_manifest.map(file => (
                <div
                  key={file.id}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-800 bg-[#080F1A]/80 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">{file.file_name}</p>
                    <p className="text-[11px] text-slate-400">
                      Format: {file.format.toUpperCase()} · Source: {file.detected_source} ·{' '}
                      <span className="font-mono tabular-nums text-slate-200">
                        {file.row_count}
                      </span>{' '}
                      rows
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {file.format === 'csv' || file.format === 'tsv' ? (
                      <select
                        aria-label={`Module mapping for ${file.file_name}`}
                        value={file.entity_kind}
                        onChange={e =>
                          handleOverrideKind(file.id, e.target.value as MigrationEntityKind)
                        }
                        className="rounded-lg border border-slate-700 bg-[#0D1B2A] px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        {ENTITY_KIND_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge tone="neutral">{file.entity_kind}</Badge>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${file.file_name}`}
                      onClick={() => handleRemoveFile(file.id)}
                      className="rounded-lg border border-slate-700/80 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Financial & Volume Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Total Organized Records"
              value={String(bundle.validation.total_records)}
              subtitle={`${bundle.payload.customers.length} customers · ${bundle.payload.vendors.length} vendors`}
              accent="brand"
            />
            <MetricCard
              label="Inventory Valuation"
              value={formatCents(totals?.inventory_valuation_cents ?? 0)}
              subtitle={`${bundle.payload.inventory.length} SKUs · ${bundle.payload.purchase_orders.length} POs`}
              accent="slate"
            />
            <MetricCard
              label="Invoices & Open AR"
              value={formatCents(totals?.invoices_open_ar_cents ?? 0)}
              subtitle={`${bundle.payload.invoices.length} invoices (${formatCents(totals?.invoices_ar_total_cents ?? 0)} total)`}
              accent="emerald"
            />
            <MetricCard
              label="AP Bills + Quotes + Vault"
              value={formatCents(
                (totals?.vendor_bills_ap_total_cents ?? 0) +
                  (totals?.quotes_total_cents ?? 0) +
                  (totals?.vault_annual_value_cents ?? 0),
              )}
              subtitle={`${bundle.payload.workflows.length} workflows · ${bundle.payload.sops.length} SOPs`}
              accent="amber"
            />
          </div>

          {/* Organized Preview Tabs */}
          <section className="exec-surface p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['people', `People (${bundle.payload.customers.length + bundle.payload.vendors.length})`],
                    ['inventory', `Inventory & POs (${bundle.payload.inventory.length + bundle.payload.purchase_orders.length})`],
                    ['sales_pos', `Quotes & Jobs (${bundle.payload.quotes.length + bundle.payload.jobs.length})`],
                    ['finances', `Finances (${bundle.payload.invoices.length + bundle.payload.vendor_bills.length + bundle.payload.ledger_entries.length + bundle.payload.bank_transactions.length})`],
                    ['workflows', `Workflows, SOPs & Vault (${bundle.payload.workflows.length + bundle.payload.sops.length + bundle.payload.compliance_vault.length})`],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                      activeTab === tabKey
                        ? 'border-[#FF7849]/50 bg-[rgba(242,84,27,0.18)] text-[#FF9F7A]'
                        : 'border-slate-700 bg-[#0D1B2A] text-slate-300 hover:bg-[#131f33]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={committing || !bundle.validation.cent_verified}
                onClick={() => void handleCommitMigration()}
                className="exec-btn-primary !text-xs touch-target"
              >
                <FolderSync className="h-4 w-4" aria-hidden="true" />
                {committing ? 'Importing & Organizing…' : 'Import & Organize All Records'}
              </button>
            </div>

            {/* Validation / Auto-linking callout */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
              <Badge tone="emerald">
                Auto-linked {bundle.validation.auto_linked_customers} customers &amp;{' '}
                {bundle.validation.auto_linked_vendors} vendors
              </Badge>
              {bundle.validation.deduplicated_count > 0 ? (
                <Badge tone="neutral">
                  {bundle.validation.deduplicated_count} duplicates merged cleanly
                </Badge>
              ) : null}
            </div>

            {activeTab === 'people' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Customers ({bundle.payload.customers.length})
                  </p>
                  {bundle.payload.customers.slice(0, 8).map((c, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {c.first_name} {c.last_name ?? ''}
                      </span>
                      <span className="text-slate-400">{c.email ?? c.phone ?? '—'}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Vendors ({bundle.payload.vendors.length})
                  </p>
                  {bundle.payload.vendors.slice(0, 8).map((v, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">{v.name}</span>
                      <span className="text-slate-400">{v.payment_terms ?? v.email ?? '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeTab === 'inventory' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Inventory SKUs ({bundle.payload.inventory.length})
                  </p>
                  {bundle.payload.inventory.slice(0, 8).map((i, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {i.sku} · {i.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {i.on_hand_qty} @ {formatCents(i.unit_cost_cents)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Purchase Orders ({bundle.payload.purchase_orders.length})
                  </p>
                  {bundle.payload.purchase_orders.slice(0, 8).map((p, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {p.po_number} · {p.vendor_name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {formatCents(p.total_cents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeTab === 'sales_pos' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Sales Quotes ({bundle.payload.quotes.length})
                  </p>
                  {bundle.payload.quotes.slice(0, 8).map((q, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {q.quote_number} · {q.customer_name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {formatCents(q.total_cents)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Work Orders / Jobs ({bundle.payload.jobs.length})
                  </p>
                  {bundle.payload.jobs.slice(0, 8).map((j, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {j.title} · {j.customer_name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {formatCents(j.labor_total_cents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeTab === 'finances' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Invoices AR ({bundle.payload.invoices.length}) &amp; Bills AP (
                    {bundle.payload.vendor_bills.length})
                  </p>
                  {bundle.payload.invoices.slice(0, 5).map((inv, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {inv.invoice_number} · {inv.customer_name} ({inv.status})
                      </span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {formatCents(inv.total_cents)}
                      </span>
                    </div>
                  ))}
                  {bundle.payload.vendor_bills.slice(0, 5).map((b, idx) => (
                    <div key={`b-${idx}`} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">
                        {b.invoice_number} · {b.vendor_name}
                      </span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {formatCents(b.total_cents)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Ledger ({bundle.payload.ledger_entries.length}) &amp; Bank Feed (
                    {bundle.payload.bank_transactions.length})
                  </p>
                  {bundle.payload.ledger_entries.slice(0, 5).map((l, idx) => (
                    <div key={idx} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">{l.description}</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {formatCents(l.amount_cents)}
                      </span>
                    </div>
                  ))}
                  {bundle.payload.bank_transactions.slice(0, 5).map((t, idx) => (
                    <div key={`t-${idx}`} className="flex justify-between border-b border-slate-800/70 pb-1.5">
                      <span className="text-slate-200 font-medium">{t.merchant_name}</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {formatCents(t.amount_cents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {activeTab === 'workflows' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Workflows ({bundle.payload.workflows.length})
                  </p>
                  {bundle.payload.workflows.map((w, idx) => (
                    <div key={idx} className="border-b border-slate-800/70 pb-1.5">
                      <p className="font-medium text-slate-200">{w.name}</p>
                      <p className="text-[11px] text-slate-400">{w.trigger_type}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Living SOPs ({bundle.payload.sops.length})
                  </p>
                  {bundle.payload.sops.map((s, idx) => (
                    <div key={idx} className="border-b border-slate-800/70 pb-1.5">
                      <p className="font-medium text-slate-200">{s.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {s.module_key} · {s.steps.length} steps
                      </p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080F1A]/70 p-4 space-y-2">
                  <p className="font-bold text-slate-100">
                    Compliance Vault ({bundle.payload.compliance_vault.length})
                  </p>
                  {bundle.payload.compliance_vault.map((v, idx) => (
                    <div key={idx} className="border-b border-slate-800/70 pb-1.5">
                      <p className="font-medium text-slate-200">{v.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {v.counterparty} · Expires {v.expires_on}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {/* Post-Commit Success Card */}
      {lastCommit ? (
        <section className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <p className="text-sm font-bold text-emerald-200">
                All Records Transferred &amp; Organized
              </p>
            </div>
            <button
              type="button"
              disabled={undoingBatchId === lastCommit.batch_id}
              onClick={() => void handleUndoBatch(lastCommit.batch_id)}
              className="exec-btn-secondary !text-xs border-amber-500/40 text-amber-300 touch-target"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {undoingBatchId === lastCommit.batch_id ? 'Rolling back…' : '1-Click Undo Migration'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['pipeline', 'Open CRM'],
                ['quotes', 'Open Quotes'],
                ['invoices', 'Open Invoices'],
                ['inventory', 'Open Inventory'],
                ['bookkeeping', 'Open Bookkeeping'],
                ['sops', 'Open Living SOPs'],
                ['vault', 'Open Vault'],
              ] as const
            ).map(([sec, label]) => (
              <button
                key={sec}
                type="button"
                onClick={() => navigateSection(sec)}
                className="exec-btn-secondary !px-3 !py-1.5 !text-xs"
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Migration Audit History */}
      <section className="exec-surface p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-100">Migration History &amp; Rollback</h3>
        {loadingBatches ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
        ) : batches.length === 0 ? (
          <EmptyState
            title="No migrations committed yet"
            description="Drop your previous system exports above or load the Full Business Sample Pack to preview."
            icon={<FolderSync className="h-5 w-5 text-[#FF7849]" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-2">
            {batches.map(b => {
              const totalCount = Object.values(b.summary_json ?? {}).reduce(
                (sum, n) => sum + (typeof n === 'number' ? n : 0),
                0,
              )
              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-800 bg-[#080F1A]/80 px-4 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-100 uppercase">
                        {b.source_system}
                      </span>
                      <Badge tone={b.status === 'committed' ? 'emerald' : 'neutral'}>
                        {b.status}
                      </Badge>
                      <span className="text-[11px] font-mono tabular-nums text-slate-300">
                        {totalCount} records
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateTime(b.created_at)}
                    </p>
                  </div>

                  {b.status === 'committed' ? (
                    <button
                      type="button"
                      disabled={undoingBatchId === b.id}
                      onClick={() => void handleUndoBatch(b.id)}
                      className="exec-btn-secondary !text-xs border-amber-500/40 text-amber-300 touch-target self-start sm:self-center"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {undoingBatchId === b.id ? 'Rolling back…' : '1-Click Undo'}
                    </button>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
