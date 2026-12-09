import React, { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { FaqSection } from '../landing/FaqSection'
import {
  analyzeShadowCsv,
  SHADOW_CATEGORY_LABELS,
  SHADOW_SOURCE_LABELS,
} from '../../lib/autonomousOs/shadowEngine'
import type { ShadowAnalysisResult, ShadowFinding, ShadowFindingCategory } from '../../lib/autonomousOs/types'
import { formatCents } from '../../lib/format'
import { captureCheckFunnelEvent } from '../../lib/posthog'
import { useAppRouter } from '../../state/RouterContext'

export const MAX_CHECK_CSV_BYTES = 25 * 1024 * 1024

const CSV_MIME_TYPES = new Set([
  '',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream',
])

export interface CsvFileLike {
  name: string
  size: number
  type: string
}

/**
 * Client-side guard for both the file picker and drag/drop. Returns an
 * owner-facing error string, or null when the file is acceptable.
 */
export function validateCsvFile(file: CsvFileLike): string | null {
  const name = (file.name ?? '').trim()
  const mime = (file.type ?? '').trim().toLowerCase()
  if (!/\.csv$/i.test(name) || !CSV_MIME_TYPES.has(mime)) {
    return 'Please choose a .csv file (text/csv).'
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return 'That CSV is empty or its size could not be read. Please choose another file.'
  }
  if (file.size > MAX_CHECK_CSV_BYTES) {
    return `That CSV is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is 25 MB.`
  }
  return null
}

export const SAMPLE_CONTRACTOR_THREE_COL_CSV = [
  'Transaction Type,Status,Amount',
  'Estimate,Accepted,4850.00',
  'Estimate,Approved,3120.00',
  'Invoice,Overdue,2450.00',
  'Estimate,Signed,1890.00',
  'Invoice,Open,1640.00',
].join('\n')

export interface PartitionedLeaks {
  topLeak: ShadowFinding | null
  lockedLeaks: ShadowFinding[]
}

export function partitionLeakFindings(findings: readonly ShadowFinding[]): PartitionedLeaks {
  if (findings.length === 0) {
    return { topLeak: null, lockedLeaks: [] }
  }
  const sorted = [...findings].sort((a, b) => b.amount_cents - a.amount_cents)
  return {
    topLeak: sorted[0] ?? null,
    lockedLeaks: sorted.slice(1),
  }
}

export function runLocalLeakCheck(
  csvText: string,
  fileName = 'anonymized-export.csv',
): ShadowAnalysisResult {
  return analyzeShadowCsv(csvText, { fileName })
}

const CHECKOUT_PATHS = [
  {
    name: 'Founding 10 Annual Pass',
    price: '$999/yr · Unlimited Seats',
    href: 'https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07',
    note: 'Save $1,389/yr vs. monthly',
  },
  {
    name: 'Bookkeeping Firm Partner',
    price: '$499/mo · Up to 15 Clients',
    href: 'https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08',
    note: 'For QuickBooks ProAdvisors & CPAs',
  },
  {
    name: '48-Hr Deep Recovery Sprint',
    price: '$1,500 one-time · Hands-On',
    href: 'https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06',
    note: 'Done-for-you leak audit & recovery',
  },
] as const

export function InstantLeakCheckPage(): React.ReactElement {
  const { navigate } = useAppRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [showExportGuide, setShowExportGuide] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ShadowAnalysisResult | null>(null)

  const handleAnalyzeText = (
    csvText: string,
    fileName: string,
    source: 'sample_csv' | 'file_upload' = 'file_upload',
  ) => {
    setError(null)
    try {
      const analysis = runLocalLeakCheck(csvText, fileName)
      setResult(analysis)
      // Only non-sensitive shape data: never the CSV contents, file name, or amounts.
      captureCheckFunnelEvent('csv_uploaded', { source })
    } catch (err) {
      setResult(null)
      setError(
        err instanceof Error
          ? err.message
          : 'Could not read that CSV. Include Transaction Type, Status, and Amount (or Name and Amount).',
      )
    }
  }

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return
    setError(null)
    const fileError = validateCsvFile(file)
    if (fileError) {
      setResult(null)
      setError(fileError)
      return
    }
    try {
      const text = await file.text()
      handleAnalyzeText(text, file.name)
    } catch {
      setResult(null)
      setError('Could not read that CSV file. Please choose another file.')
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    void handleFile(e.dataTransfer.files?.[0])
  }

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CONTRACTOR_THREE_COL_CSV], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'loose-ends-sample-3col-audit.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const partitioned = result ? partitionLeakFindings(result.findings) : { topLeak: null, lockedLeaks: [] }
  const activeCategories = result
    ? (Object.keys(result.by_category_cents) as ShadowFindingCategory[]).filter(
        cat => result.by_category_cents[cat] > 0 || result.finding_counts_by_category[cat] > 0,
      )
    : []

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-2 text-left focus-visible:outline-none"
              aria-label="Loose Ends OS Home"
            >
              <BrandLogo variant="lockup" surface="dark" height={40} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Home"
              className="exec-btn-secondary whitespace-nowrap !px-3 !py-2 !text-xs sm:!text-sm touch-target"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              aria-label="Interactive Demo"
              className="exec-btn-primary whitespace-nowrap !px-3 !py-2 !text-xs sm:!text-sm touch-target"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Interactive Demo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 sm:p-8 text-white shadow-sm space-y-5">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>100% Browser-Local · Zero Server Uploads · Anonymized 3-Column CSV</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Instant QuickBooks Leak Checker
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              Prove it before you switch. Drop an anonymized CSV export below—everything runs inside your browser tab with zero OAuth, zero server uploads, and zero database writes.
            </p>
          </div>

          <div
            onDragOver={e => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
              dragging
                ? 'border-[#EA580C] bg-[#EA580C]/10'
                : 'border-slate-700 bg-slate-900/70 hover:border-[#EA580C]/70'
            }`}
          >
            <Upload className="mx-auto h-8 w-8 text-[#EA580C]" aria-hidden="true" />
            <p className="mt-3 text-sm sm:text-base font-semibold text-white">
              Drag &amp; drop your anonymized QuickBooks, Jobber, or Stripe CSV here
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Supports 3-column <code className="text-slate-200">Transaction Type, Status, Amount</code> or full QuickBooks exports
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Upload anonymized CSV file"
              onChange={e => void handleFile(e.target.files?.[0])}
              className="sr-only ph-no-capture"
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-2.5 text-sm font-semibold text-white transition touch-target cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Choose CSV File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  captureCheckFunnelEvent('sample_csv_clicked')
                  handleAnalyzeText(
                    SAMPLE_CONTRACTOR_THREE_COL_CSV,
                    'sample-contractor-3col.csv',
                    'sample_csv',
                  )
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EA580C]/60 bg-[#EA580C]/15 hover:bg-[#EA580C]/25 px-4 py-2.5 text-sm font-semibold text-[#FF9F7A] transition touch-target cursor-pointer"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Try with Sample Contractor CSV</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 hover:border-slate-500 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 transition touch-target cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download Sample 3-Column CSV Template</span>
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              aria-expanded={showExportGuide}
              aria-controls="check-qb-export-guide"
              onClick={() => setShowExportGuide(prev => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#EA580C]/70 hover:text-white transition cursor-pointer"
            >
              <span>How to export from QuickBooks in 3 clicks (anonymized)</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showExportGuide ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showExportGuide ? (
              <div
                id="check-qb-export-guide"
                className="mt-2.5 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs text-slate-300 space-y-1.5"
              >
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    Open <strong className="text-white">Reports → Transaction List by Date</strong> (or{' '}
                    <strong className="text-white">Invoices &amp; Estimates</strong>) in QuickBooks.
                  </li>
                  <li>
                    Click <strong className="text-white">Customize</strong>, uncheck{' '}
                    <strong className="text-white">Customer / Name</strong> to strip client names, and keep{' '}
                    <strong className="text-white">Transaction Type, Status, and Amount</strong>.
                  </li>
                  <li>
                    Click <strong className="text-white">Export → Export to CSV</strong> and drop the file above.
                  </li>
                </ol>
              </div>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className="ph-mask rounded-xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-xs sm:text-sm text-rose-200"
            >
              {error}
            </div>
          ) : null}
        </section>

        {result ? (
          <section aria-live="polite" className="ph-mask space-y-6">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Estimated Leaks Found
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#EA580C] tabular-nums">
                  {formatCents(result.total_leak_cents)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Source: {SHADOW_SOURCE_LABELS[result.source_system] ?? 'CSV Export'} · {result.file_name}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Flagged Items
                </p>
                <p className="mt-2 text-3xl font-extrabold text-white tabular-nums">
                  {result.findings.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Across {result.row_count} scanned CSV rows (0 server uploads)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Leak Category Breakdown
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  {activeCategories.length > 0 ? (
                    activeCategories.map(cat => (
                      <div key={cat} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-700">
                          {SHADOW_CATEGORY_LABELS[cat]} ({result.finding_counts_by_category[cat]})
                        </span>
                        <span className="font-bold text-slate-100 tabular-nums">
                          {formatCents(result.by_category_cents[cat])}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500">No leaks flagged in this file.</p>
                  )}
                </div>
              </div>
            </div>

            {/* #1 Highest-Dollar Leak Unlocked */}
            {partitioned.topLeak ? (
              <div className="rounded-2xl border-2 border-emerald-500/40 bg-white p-6 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1 text-xs font-bold text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    #1 Highest-Dollar Leak (Unlocked Proof)
                  </span>
                  <span className="text-2xl font-extrabold text-emerald-300 tabular-nums">
                    {formatCents(partitioned.topLeak.amount_cents)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                  <span>{SHADOW_CATEGORY_LABELS[partitioned.topLeak.category]}</span>
                  <span className="text-slate-400">·</span>
                  <span>{partitioned.topLeak.counterparty}</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {partitioned.topLeak.proof_summary}
                </p>
              </div>
            ) : null}

            {/* Locked Rows #2+ & Conversion Card */}
            {partitioned.lockedLeaks.length > 0 ? (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-white">
                    Remaining Flagged Recovery Ledger ({partitioned.lockedLeaks.length} more items)
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked Preview
                  </span>
                </div>

                <div className="space-y-2.5 blur-sm select-none pointer-events-none" aria-hidden="true">
                  {partitioned.lockedLeaks.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          #{idx + 2} · {SHADOW_CATEGORY_LABELS[item.category]} · {item.counterparty}
                        </p>
                        <p className="text-xs text-slate-500">{item.proof_summary}</p>
                      </div>
                      <span className="text-base font-bold text-slate-100 tabular-nums">
                        {formatCents(item.amount_cents)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-white space-y-5">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF9F7A]">
                      Unlock All {result.findings.length} Flagged Leaks ({formatCents(result.total_leak_cents)})
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                      Promote findings to 1-tap customer approvals &amp; invoicing
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300">
                      Nothing goes to a customer without your 1-tap approval. Keep QuickBooks for your CPA.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <a
                      href="/#pricing"
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-3.5 text-left text-white transition touch-target cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-bold">Single Shop Core</p>
                        <p className="text-xs text-orange-100 tabular-nums">
                          $199/mo · Unlimited Seats · See plan options
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>

                    {CHECKOUT_PATHS.map(plan => (
                      <a
                        key={plan.name}
                        href={plan.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => captureCheckFunnelEvent('checkout_tier_clicked', { tier: plan.name })}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/90 hover:border-[#EA580C] px-4 py-3.5 text-left transition touch-target"
                      >
                        <div>
                          <p className="text-sm font-bold text-white group-hover:text-[#FF9F7A] transition-colors">
                            {plan.name}
                          </p>
                          <p className="text-xs text-slate-300 tabular-nums">{plan.price}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#FF9F7A] transition-colors" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <FaqSection id="check-faq" />
      </main>
    </div>
  )
}
