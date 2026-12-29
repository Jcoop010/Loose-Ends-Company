import React, { useEffect, useState } from 'react'
import { CheckCircle2, ChevronDown, ClipboardCheck, Download, FileSpreadsheet, Send, ShieldCheck } from 'lucide-react'
import { analyzeShadowCsv, SHADOW_SOURCE_LABELS } from '../../lib/autonomousOs/shadowEngine'
import { formatCents } from '../../lib/format'
import { submitPublicLead } from '../../lib/queries'
import {
  consumePendingInquiryPrefill,
  type InquiryPrefillPayload,
  PREFILL_INQUIRY_EVENT,
} from '../../lib/webMcp'

const BUSINESS_TYPES = [
  'Plumbing, HVAC, Electrical & Field Service',
  'Contracting & Trades',
  'Facilities / Property Maintenance',
  'Wholesale & Distribution',
  'Medical / Dental / Clinic',
  'Agency / Consulting',
  'Other Business',
]

const SAMPLE_THREE_COL_CSV = [
  'Transaction Type,Status,Amount',
  'Estimate,Accepted,2450.00',
  'Invoice,Overdue,1890.00',
  'Estimate,Approved,3120.00',
].join('\n')

export function PublicAuditLeadForm(): React.ReactElement {
  const [name, setName] = useState('')
  const [business, setBusiness] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0])
  const [biggestProblem, setBiggestProblem] = useState('')
  const [csvPreview, setCsvPreview] = useState<{
    fileName: string
    sourceLabel: string
    findingCount: number
    totalLeakCents: number
  } | null>(null)
  const [csvError, setCsvError] = useState<string | null>(null)
  const [showExportGuide, setShowExportGuide] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const applyPrefill = (payload: InquiryPrefillPayload | null | undefined) => {
      if (!payload) return
      if (payload.name) setName(payload.name)
      if (payload.business) setBusiness(payload.business)
      if (payload.email) setEmail(payload.email)
      if (payload.phone) setPhone(payload.phone)
      if (payload.businessType) {
        const matched = BUSINESS_TYPES.find(
          trade => trade.toLowerCase() === payload.businessType?.trim().toLowerCase(),
        )
        if (matched) setBusinessType(matched)
      }
      if (payload.notes) setBiggestProblem(payload.notes)
    }

    applyPrefill(consumePendingInquiryPrefill())

    const onPrefill = (event: Event) => {
      const detail = (event as CustomEvent<InquiryPrefillPayload>).detail
      applyPrefill(detail)
      consumePendingInquiryPrefill()
    }

    window.addEventListener(PREFILL_INQUIRY_EVENT, onPrefill)
    return () => window.removeEventListener(PREFILL_INQUIRY_EVENT, onPrefill)
  }, [])

  const handleCsvUpload = async (file: File | null | undefined) => {
    setCsvError(null)
    if (!file) return
    try {
      const text = await file.text()
      const res = analyzeShadowCsv(text, { fileName: file.name })
      setCsvPreview({
        fileName: file.name,
        sourceLabel: SHADOW_SOURCE_LABELS[res.source_system] ?? 'CSV Export',
        findingCount: res.findings.length,
        totalLeakCents: res.total_leak_cents,
      })
    } catch (err) {
      setCsvPreview(null)
      setCsvError(err instanceof Error ? err.message : 'Could not parse CSV export.')
    }
  }

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_THREE_COL_CSV], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'loose-ends-sample-3col-audit.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    const trimmedPhone = phone.trim()
    if (!name.trim() || !business.trim() || !trimmedPhone || !trimmedEmail) {
      setError('Please enter your name, company name, phone number, and work email.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid work email address.')
      return
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid phone number so we can share your audit summary.')
      return
    }

    setSubmitting(true)
    try {
      const problemNotes = [
        biggestProblem.trim(),
        csvPreview
          ? `[Read-Only Shadow CSV: ${csvPreview.sourceLabel} · ${csvPreview.findingCount} findings · ${formatCents(csvPreview.totalLeakCents)} flagged]`
          : '',
      ]
        .filter(Boolean)
        .join(' ')
      await submitPublicLead({
        name,
        business,
        phone: trimmedPhone,
        email: trimmedEmail,
        business_type: businessType,
        biggest_problem: problemNotes,
      })
      setSubmitted(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Your audit request could not be submitted right now. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="tac-panel border-emerald-400/30 p-6 sm:p-8"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Audit Request Received for {business.trim()}
            </h3>
            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
              We recorded your request for <strong>{email.trim().toLowerCase()}</strong>. We’ll review your read-only export and show where unbilled completed jobs, stalled signed quotes, and overdue invoices may be leaking cash—before you change anything in QuickBooks.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false)
                setName('')
                setBusiness('')
                setPhone('')
                setEmail('')
                setBiggestProblem('')
              }}
              className="mt-4 exec-btn-secondary !text-xs touch-target"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      toolname="looseends_request_readonly_audit"
      tooldescription="Request a 48-hour read-only CSV cash and operations audit from Justin Cooper at Loose Ends OS. Read-only CSV only; never requests QuickBooks, Jobber, ServiceTitan, or Gusto logins."
      className="tac-panel space-y-4 border-[#F97316]/65 p-6 shadow-[0_0_24px_rgba(249,115,22,0.12)] sm:p-8"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#fed7aa] bg-[#FFF3EE] text-[#D9430E]">
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            Free 48-Hour Read-Only QuickBooks Leak Audit
          </h3>
          <p className="text-xs text-slate-600">
            Drop a read-only CSV (optional) or book your audit—$500+ in real, collectable leaks found or $0. Live QuickBooks is never touched. No payment is taken on this form.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] text-slate-700 leading-relaxed">
        <span className="font-semibold text-slate-900">Confidential & Read-Only:</span> Your CSV never touches live QuickBooks, is never shared or used to train public AI, and is deleted on request. A CSV dropped here is submitted over encrypted HTTPS for manual audit review; /check stays entirely in your browser. We never email or text your customers without your explicit 1-tap approval.
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-name" className="exec-label">
            Your Name
          </label>
          <input
            id="lead-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Elena Vance"
            value={name}
            onChange={e => setName(e.target.value)}
            className="exec-input"
          />
        </div>
        <div>
          <label htmlFor="lead-business" className="exec-label">
            Company Name
          </label>
          <input
            id="lead-business"
            type="text"
            required
            autoComplete="organization"
            placeholder="Ridgeway HVAC & Mechanical"
            value={business}
            onChange={e => setBusiness(e.target.value)}
            className="exec-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-email" className="exec-label">
            Work Email
          </label>
          <input
            id="lead-email"
            type="email"
            required
            autoComplete="email"
            placeholder="elena@ridgewayhvac.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="exec-input"
          />
        </div>
        <div>
          <label htmlFor="lead-phone" className="exec-label">
            Direct Phone
          </label>
          <input
            id="lead-phone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="(555) 214-8801"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            className="exec-input"
          />
        </div>
      </div>

      <div>
        <label htmlFor="lead-trade" className="exec-label">
          Primary Trade / Industry
        </label>
        <select
          id="lead-trade"
          value={businessType}
          onChange={e => setBusinessType(e.target.value)}
          className="exec-input"
        >
          {BUSINESS_TYPES.map(trade => (
            <option key={trade} value={trade}>
              {trade}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="lead-problem" className="exec-label">
          Which billing or reconciliation gaps are highest priority? (Optional)
        </label>
        <textarea
          id="lead-problem"
          rows={3}
          placeholder="e.g., Techs finish emergency calls before parts & labor get billed, or $4k+ replacement quotes sit unapproved."
          value={biggestProblem}
          onChange={e => setBiggestProblem(e.target.value)}
          className="exec-input"
        />
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label htmlFor="lead-shadow-csv" className="exec-label !mb-0 flex items-center gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
            Optional Read-Only CSV Drop (QuickBooks, Zoho, or Stripe)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={showExportGuide}
              aria-controls="qb-export-guide"
              onClick={() => setShowExportGuide(prev => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:border-[#EA580C]/70 hover:text-white transition"
            >
              <span>How to export from QuickBooks in 3 clicks (anonymized)</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showExportGuide ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EA580C]/40 bg-[#FFF3EE] px-2.5 py-1 text-[11px] font-semibold text-[#FF9F7A] hover:border-[#FF9F7A]/70 hover:bg-[#EA580C]/25 hover:text-white transition"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>Download Sample 3-Column CSV Template</span>
            </button>
          </div>
        </div>
        {showExportGuide ? (
          <div
            id="qb-export-guide"
            className="mb-2.5 rounded-xl border border-slate-800 bg-[#0F172A] px-3.5 py-3 text-xs text-slate-200 space-y-1.5"
          >
            <p className="font-semibold text-white">
              3-Click QuickBooks Export (No OAuth · Anonymized)
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300 leading-relaxed">
              <li>
                Open <strong className="text-white">Reports → Transaction List by Date</strong> (or <strong className="text-white">Invoices &amp; Estimates</strong>) in QuickBooks.
              </li>
              <li>
                Click <strong className="text-white">Customize</strong>, uncheck <strong className="text-white">Customer / Name</strong> to strip client names, and keep <strong className="text-white">Transaction Type, Status, and Amount</strong>.
              </li>
              <li>
                Click <strong className="text-white">Export → Export to CSV</strong> and drop the file below.
              </li>
            </ol>
          </div>
        ) : null}
        <input
          id="lead-shadow-csv"
          type="file"
          accept=".csv,text/csv"
          onChange={e => void handleCsvUpload(e.target.files?.[0])}
          className="block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#0D1B2A] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:border-[#F2541B]"
        />
        {csvError ? (
          <p className="mt-1.5 text-xs font-medium text-rose-700">{csvError}</p>
        ) : null}
        {csvPreview ? (
          <div className="mt-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
            <div className="flex items-center justify-between gap-2 font-bold">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                {csvPreview.sourceLabel} · Read-Only Preview
              </span>
              <span className="tabular-nums text-emerald-800">
                {formatCents(csvPreview.totalLeakCents)} flagged
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-emerald-800">
              {csvPreview.findingCount} findings detected in {csvPreview.fileName}. Live books remain untouched.
            </p>
          </div>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="exec-btn-primary w-full touch-target"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {submitting ? 'Submitting audit request…' : 'Request a 48-Hour Read-Only Diagnostic'}
      </button>
    </form>
  )
}
