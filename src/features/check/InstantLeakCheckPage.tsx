import React, { useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { FaqSection } from '../landing/FaqSection'
import { PUBLIC_PRICING_TIERS } from '../../lib/pricing'
import {
  analyzeShadowCsv,
  SHADOW_CATEGORY_LABELS,
  SHADOW_SOURCE_LABELS,
} from '../../lib/autonomousOs/shadowEngine'
import type {
  ShadowAnalysisResult,
  ShadowFinding,
  ShadowFindingCategory,
} from '../../lib/autonomousOs/types'
import type { ShadowValidationError } from '../../lib/autonomousOs/shadowEngine'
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

interface CsvErrorLike extends Error {
  code?: string
  validationErrors?: ShadowValidationError[]
}

/**
 * Turns parser exceptions into short, actionable owner-facing copy. Never
 * includes the CSV contents, only the offending row/column shape.
 */
export function describeCsvError(error: unknown): string {
  const err = error as CsvErrorLike | null
  if (err && err.code === 'malformed_row') {
    const issues = err.validationErrors ?? []
    const first = issues
      .slice(0, 3)
      .map(issue => `row ${issue.rowNumber} ${issue.column}: ${issue.reason} ("${issue.rawValue}")`)
    return `Some rows have malformed values (${issues.length} total). Fix ${first.join('; ')}${
      issues.length > 3 ? '; …' : ''
    } and re-upload. Nothing was uploaded.`
  }

  const message = error instanceof Error ? error.message : ''
  if (/unclosed/i.test(message)) {
    return 'One quoted field is missing its closing quote. Check that row and re-upload.'
  }
  if (/map required|header/i.test(message)) {
    return 'Add a header row with Transaction Type and Amount (or Name and Amount). The 3-column template below is the fastest start.'
  }
  if (/at least one transaction/i.test(message)) {
    return 'That CSV has a header but no transaction rows. Add at least one transaction and try again.'
  }
  return (
    message ||
    'Could not read that CSV. Include Transaction Type, Status, and Amount (or Name and Amount).'
  )
}

export function InstantLeakCheckPage(): React.ReactElement {
  const { navigate } = useAppRouter()
  const handleLink = (event: React.MouseEvent<HTMLAnchorElement>, href: string): void => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    setMobileMenuOpen(false)
    navigate(href)
  }
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [showExportGuide, setShowExportGuide] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
      setError(describeCsvError(err))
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
    <div className="tac-canvas relative min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090E1A]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="/"
            onClick={event => handleLink(event, '/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={52} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={38} />
            </span>
          </a>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-6 text-[13px] font-medium text-slate-300 md:flex"
          >
            <a href="/" onClick={event => handleLink(event, '/')} className="transition-colors hover:text-white">
              Home
            </a>
            <a href="/work" onClick={event => handleLink(event, '/work')} className="transition-colors hover:text-white">
              Work
            </a>
            <a href="/demo" onClick={event => handleLink(event, '/demo')} className="transition-colors hover:text-white">
              Demo
            </a>
            <a href="/#pricing" className="transition-colors hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/dashboard"
              onClick={event => handleLink(event, '/dashboard')}
              className="hidden text-[13px] font-semibold text-slate-300 transition hover:text-white md:inline-flex"
            >
              Sign in
            </a>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-[#0B1220] transition hover:bg-[#FB923C] sm:text-sm"
            >
              Run Free Check
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="check-mobile-nav"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen ? (
          <div id="check-mobile-nav" className="border-t border-slate-800 bg-[#0A1628] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1 text-sm font-medium text-slate-200">
              <a href="/" onClick={event => handleLink(event, '/')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Home
              </a>
              <a href="/work" onClick={event => handleLink(event, '/work')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Work
              </a>
              <a href="/demo" onClick={event => handleLink(event, '/demo')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Demo
              </a>
              <a href="/#pricing" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Pricing
              </a>
              <a href="/dashboard" onClick={event => handleLink(event, '/dashboard')} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Sign in
              </a>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
        <section className="tac-panel relative space-y-5 p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Browser-local
            </span>
            <span>No login</span>
            <span>No server upload</span>
            <span>Live books untouched</span>
          </div>

          <div className="max-w-2xl">
            <p className="tac-eyebrow tac-eyebrow-lg text-[#FF9F7A]">
              Prove it before you switch.
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Find leaks in your QuickBooks export.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Drop an anonymized CSV. It runs in your browser and flags unbilled completed jobs,
              overdue invoices, and vendor creep. Nothing is uploaded.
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
            <p className="mt-3 text-sm font-semibold text-white sm:text-base">
              Drag &amp; drop your anonymized CSV here
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Supports 3-column <code className="text-slate-200">Transaction Type, Status, Amount</code> or a full accounting export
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
                className="inline-flex cursor-pointer touch-target items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-bold text-[#0B1220] transition hover:bg-[#FB923C]"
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
              className="ph-mask flex items-start justify-between gap-3 rounded-xl border border-rose-400/40 bg-rose-950/40 px-3.5 py-3 text-xs text-rose-100 sm:text-sm"
            >
              <span className="flex min-w-0 items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <span className="min-w-0 leading-relaxed">{error}</span>
              </span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss CSV error"
                className="shrink-0 rounded-md border border-rose-300/30 p-1 text-rose-200 transition hover:bg-rose-400/15 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </section>

        {result ? (
          <section aria-live="polite" className="ph-mask space-y-6">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="tac-panel p-5">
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

              <div className="tac-panel p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Flagged Items
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-950 tabular-nums">
                  {result.findings.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Across {result.row_count} scanned CSV rows (0 server uploads)
                </p>
              </div>

              <div className="tac-panel p-5">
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
                        <span className="font-bold text-slate-700 tabular-nums">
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
              <div className="tac-panel space-y-3 border-emerald-400/30 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    #1 Highest-Dollar Leak (Unlocked Proof)
                  </span>
                  <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {formatCents(partitioned.topLeak.amount_cents)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-950">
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
              <div className="tac-panel relative space-y-5 overflow-hidden p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-950">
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
                      className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          #{idx + 2} · {SHADOW_CATEGORY_LABELS[item.category]} · {item.counterparty}
                        </p>
                        <p className="text-xs text-slate-500">{item.proof_summary}</p>
                      </div>
                      <span className="text-base font-bold text-slate-700 tabular-nums">
                        {formatCents(item.amount_cents)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="tac-panel-flat space-y-5 p-6 text-white">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF9F7A]">
                      Unlock All {result.findings.length} Flagged Leaks ({formatCents(result.total_leak_cents)})
                    </p>
                    <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                      Promote findings to 1-tap customer approvals &amp; invoicing
                    </h2>
                    <p className="text-xs text-slate-300 sm:text-sm">
                      Nothing goes to a customer without your 1-tap approval. Keep QuickBooks for your CPA.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {PUBLIC_PRICING_TIERS.filter(offer => offer.key !== 'check').map(offer => (
                      <div
                        key={offer.key}
                        className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#0B1220]/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">{offer.name}</p>
                          <p className="text-xs leading-relaxed text-slate-400">
                            <span className="tabular-nums text-slate-300">
                              {offer.price}
                              {offer.cadence}
                            </span>{' '}
                            · {offer.tagline}
                          </p>
                        </div>
                        {offer.action.external ? (
                          <a
                            href={offer.action.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => captureCheckFunnelEvent('checkout_tier_clicked', { tier: offer.name })}
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#FF9F7A] hover:text-white"
                          >
                            {offer.action.label}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <a
                            href={offer.action.href}
                            onClick={() => captureCheckFunnelEvent('checkout_tier_clicked', { tier: offer.name })}
                            className={
                              offer.featured
                                ? 'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-[#0B1220] transition hover:bg-[#FB923C]'
                                : 'inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-200 hover:text-white'
                            }
                          >
                            {offer.action.label}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <FaqSection id="check-faq" />
      </main>
      <SiteFooter />
    </div>
  )
}
