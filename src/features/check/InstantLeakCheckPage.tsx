import React, { useRef, useState } from 'react'
import {
  ArrowLeft,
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
import { SiteFooter } from '../../components/ui/SiteFooter'
import { FaqSection } from '../landing/FaqSection'
import { PRICING_OFFERS } from '../../lib/pricing'
import {
  analyzeShadowCsv,
  SHADOW_CATEGORY_LABELS,
  SHADOW_SOURCE_LABELS,
} from '../../lib/autonomousOs/shadowEngine'
import type { ShadowAnalysisResult, ShadowFinding, ShadowFindingCategory } from '../../lib/autonomousOs/types'
import { formatCents } from '../../lib/format'
import { captureCheckFunnelEvent } from '../../lib/posthog'
import { SAMPLE_CONTRACTOR_THREE_COL_CSV as SAMPLE_CSV } from '../../lib/sampleAudit'
import { useAppRouter } from '../../state/RouterContext'

// Kept exported for existing consumers (tests, landing preview).
export const SAMPLE_CONTRACTOR_THREE_COL_CSV = SAMPLE_CSV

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

/**
 * Display-only cleanup: the shared engine's proof strings can include raw
 * integer-cent values. Contractors should only ever see formatted currency.
 * This never changes parsing or the underlying findings.
 */
export function cleanProofSummary(summary: string): string {
  return summary
    .replace(/\s*\/\s*[\d,]+ cents/g, '')
    .replace(/\s*\([\d,]+ cents\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function CornerTicks(): React.ReactElement {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="absolute -left-px -top-px h-2.5 w-2.5 border-l border-t border-[#EA580C]" />
      <span className="absolute -right-px -top-px h-2.5 w-2.5 border-r border-t border-[#EA580C]" />
      <span className="absolute -bottom-px -left-px h-2.5 w-2.5 border-b border-l border-[#EA580C]" />
      <span className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b border-r border-[#EA580C]" />
    </span>
  )
}

export function InstantLeakCheckPage(): React.ReactElement {
  const { navigate } = useAppRouter()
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
    <div className="fd-root min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070D19]/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={44} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={34} />
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="fd-mono inline-flex items-center gap-1.5 border border-white/20 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#E2E8F0] transition hover:border-[#EA580C]/70 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Back to Overview</span>
              <span className="sm:hidden">Back</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="check-mobile-nav"
              className="inline-flex h-10 w-10 items-center justify-center border border-white/15 text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <div className="fd-eyebrow hidden items-center gap-6 text-slate-300 md:flex">
              <button type="button" onClick={() => navigate('/')} className="hover:text-white">
                Home
              </button>
              <button type="button" onClick={() => navigate('/demo')} className="hover:text-white">
                Demo
              </button>
              <a href="/#pricing" className="hover:text-white">
                Pricing
              </a>
              <button type="button" onClick={() => navigate('/dashboard')} className="hover:text-white">
                Sign in
              </button>
            </div>
          </div>
        </div>
        {mobileMenuOpen ? (
          <div id="check-mobile-nav" className="border-t border-white/10 bg-[#0A1220] px-4 py-4 md:hidden">
            <div className="flex flex-col text-[13px] font-medium text-slate-200">
              <button type="button" onClick={() => { setMobileMenuOpen(false); navigate('/') }} className="border-b border-white/[0.06] px-1 py-3 text-left hover:text-white">
                Home
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); navigate('/demo') }} className="border-b border-white/[0.06] px-1 py-3 text-left hover:text-white">
                Demo
              </button>
              <a href="/#pricing" onClick={() => setMobileMenuOpen(false)} className="border-b border-white/[0.06] px-1 py-3 hover:text-white">
                Pricing
              </a>
              <button type="button" onClick={() => { setMobileMenuOpen(false); navigate('/dashboard') }} className="px-1 py-3 text-left hover:text-white">
                Sign in
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-[1120px] px-4 pb-16 sm:px-8">
        <section className="border-b border-white/10 py-10 sm:py-14">
          <p className="fd-eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5 text-[#FB923C]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Browser-local
            </span>
            <span aria-hidden="true">/</span>
            <span>No login</span>
            <span aria-hidden="true">/</span>
            <span>No server upload</span>
            <span aria-hidden="true">/</span>
            <span>Live books untouched</span>
          </p>

          <div className="mt-5 max-w-3xl">
            <h1 className="fd-display text-[clamp(2.4rem,5vw,4rem)] text-[#F8FAFC]">
              Find leaks in your QuickBooks export.
            </h1>
            <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[#94A3B8]">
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
            className={`relative mt-8 border border-dashed px-5 py-8 text-center transition sm:px-8 sm:py-10 ${
              dragging
                ? 'border-[#EA580C] bg-[#EA580C]/10'
                : 'border-white/20 bg-[#111C2E] hover:border-[#EA580C]/70'
            }`}
          >
            <CornerTicks />
            <span className="fd-mono inline-flex items-center gap-1.5 border border-white/20 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
              <FileSpreadsheet className="h-3 w-3 text-[#FB923C]" aria-hidden="true" />
              CSV · max 25 MB
            </span>
            <Upload className="mx-auto mt-4 h-8 w-8 text-[#EA580C]" aria-hidden="true" />
            <p className="mt-3 text-[16px] font-bold text-[#F8FAFC]">
              Drag &amp; drop your anonymized CSV here
            </p>
            <p className="mt-1 text-[12px] text-[#94A3B8]">
              Supports 3-column <code className="fd-mono text-[11px] text-[#F8FAFC]">Transaction Type, Status, Amount</code> or a full accounting export
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Upload anonymized CSV file"
              onChange={e => void handleFile(e.target.files?.[0])}
              className="sr-only ph-no-capture"
            />

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="fd-btn fd-btn-primary touch-target cursor-pointer"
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
                className="fd-btn fd-btn-ghost-paper touch-target cursor-pointer"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-[#FB923C]" aria-hidden="true" />
                <span>Try with Sample Contractor CSV</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="fd-mono inline-flex items-center justify-center gap-2 px-2 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8] underline underline-offset-4 transition hover:text-[#F8FAFC] touch-target cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Download Sample 3-Column CSV Template</span>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              aria-expanded={showExportGuide}
              aria-controls="check-qb-export-guide"
              onClick={() => setShowExportGuide(prev => !prev)}
              className="fd-mono inline-flex items-center gap-1.5 border border-[rgba(148,163,184,0.32)] bg-[#111C2E] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.1em] text-[#E2E8F0] transition hover:border-[#EA580C] hover:text-white cursor-pointer"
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
                className="mt-2.5 border border-white/10 bg-[#111C2E] px-4 py-3 text-[12px] leading-relaxed text-[#94A3B8]"
              >
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    Open <strong className="text-[#F8FAFC]">Reports → Transaction List by Date</strong> (or{' '}
                    <strong className="text-[#F8FAFC]">Invoices &amp; Estimates</strong>) in QuickBooks.
                  </li>
                  <li>
                    Click <strong className="text-[#F8FAFC]">Customize</strong>, uncheck{' '}
                    <strong className="text-[#F8FAFC]">Customer / Name</strong> to strip client names, and keep{' '}
                    <strong className="text-[#F8FAFC]">Transaction Type, Status, and Amount</strong>.
                  </li>
                  <li>
                    Click <strong className="text-[#F8FAFC]">Export → Export to CSV</strong> and drop the file above.
                  </li>
                </ol>
              </div>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className="ph-mask mt-5 border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-[12px] text-rose-200 sm:text-sm"
            >
              {error}
            </div>
          ) : null}
        </section>

        {result ? (
          <section aria-live="polite" className="ph-mask space-y-6 py-8 sm:py-10">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 border border-white/10 bg-[#111C2E] sm:grid-cols-3">
              <div className="border-b border-white/10 p-5 sm:border-b-0 sm:border-r">
                <p className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Total Estimated Leaks Found
                </p>
                <p className="fd-mono mt-2 text-3xl font-bold tracking-tight text-[#FB923C]">
                  {formatCents(result.total_leak_cents)}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                  Source: {SHADOW_SOURCE_LABELS[result.source_system] ?? 'CSV Export'} · {result.file_name}
                </p>
              </div>

              <div className="border-b border-white/10 p-5 sm:border-b-0 sm:border-r">
                <p className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Flagged Items
                </p>
                <p className="fd-mono mt-2 text-3xl font-bold tracking-tight text-[#F8FAFC]">
                  {result.findings.length}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                  Across {result.row_count} scanned CSV rows (0 server uploads)
                </p>
              </div>

              <div className="p-5">
                <p className="fd-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Leak Category Breakdown
                </p>
                <div className="mt-2 space-y-1.5 text-[11px]">
                  {activeCategories.length > 0 ? (
                    activeCategories.map(cat => (
                      <div key={cat} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F8FAFC]">
                          {SHADOW_CATEGORY_LABELS[cat]} ({result.finding_counts_by_category[cat]})
                        </span>
                        <span className="fd-mono font-bold text-[#F8FAFC]">
                          {formatCents(result.by_category_cents[cat])}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[#94A3B8]">No leaks flagged in this file.</p>
                  )}
                </div>
              </div>
            </div>

            {/* #1 Highest-Dollar Leak Unlocked */}
            {partitioned.topLeak ? (
              <div className="relative border border-white/10 border-l-4 border-l-[#EA580C] bg-[#111C2E] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="fd-mono inline-flex items-center gap-1.5 border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#6EE7B7]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    #1 Highest-Dollar Leak (Unlocked Proof)
                  </span>
                  <span className="fd-mono text-2xl font-bold text-[#34D399]">
                    {formatCents(partitioned.topLeak.amount_cents)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px] font-bold text-[#F8FAFC]">
                  <span>{SHADOW_CATEGORY_LABELS[partitioned.topLeak.category]}</span>
                  <span className="text-white/30">·</span>
                  <span>{partitioned.topLeak.counterparty}</span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#94A3B8]">
                  {cleanProofSummary(partitioned.topLeak.proof_summary)}
                </p>
              </div>
            ) : null}

            {/* Locked Rows #2+ & Conversion Card */}
            {partitioned.lockedLeaks.length > 0 ? (
              <div className="relative border border-white/10 bg-[#111C2E] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-bold text-[#F8FAFC]">
                    Remaining Flagged Recovery Ledger ({partitioned.lockedLeaks.length} more items)
                  </p>
                  <span className="fd-pill text-[#F8FAFC]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked Preview
                  </span>
                </div>

                <div className="mt-4 space-y-2 blur-sm select-none pointer-events-none" aria-hidden="true">
                  {partitioned.lockedLeaks.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 border-b border-white/10 bg-white/[0.04] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#F8FAFC]">
                          #{idx + 2} · {SHADOW_CATEGORY_LABELS[item.category]} · {item.counterparty}
                        </p>
                        <p className="truncate text-[11px] text-[#94A3B8]">{cleanProofSummary(item.proof_summary)}</p>
                      </div>
                      <span className="fd-mono shrink-0 text-[13px] font-bold text-[#F8FAFC]">
                        {formatCents(item.amount_cents)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="fd-plate-dark mt-5 p-5 sm:p-6">
                  <div>
                    <p className="fd-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF9F7A]">
                      Unlock All {result.findings.length} Flagged Leaks ({formatCents(result.total_leak_cents)})
                    </p>
                    <h2 className="fd-display mt-2 text-2xl text-white">
                      Promote findings to 1-tap customer approvals &amp; invoicing
                    </h2>
                    <p className="mt-2 text-[12px] leading-relaxed text-slate-300 sm:text-[13px]">
                      Nothing goes to a customer without your 1-tap approval. Keep QuickBooks for your CPA.
                    </p>
                  </div>

                  <div className="mt-5 border-t border-white/10">
                    {PRICING_OFFERS.map(offer => (
                      <div
                        key={offer.key}
                        className="flex flex-col gap-2 border-b border-white/10 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-white">{offer.name}</p>
                          <p className="text-[11px] text-slate-400">
                            <span className="fd-mono">{offer.price}{offer.cadence}</span> · {offer.detail}
                          </p>
                        </div>
                        {offer.action.external ? (
                          <a
                            href={offer.action.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => captureCheckFunnelEvent('checkout_tier_clicked', { tier: offer.name })}
                            className="fd-mono inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#FF9F7A] hover:text-white"
                          >
                            {offer.action.label}
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <a
                            href={offer.action.href}
                            onClick={() => captureCheckFunnelEvent('checkout_tier_clicked', { tier: offer.name })}
                            className={
                              offer.primary
                                ? 'fd-btn fd-btn-primary !min-h-[34px] shrink-0 px-3 text-[11px]'
                                : 'fd-mono inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-200 hover:text-white'
                            }
                          >
                            {offer.action.label}
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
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
