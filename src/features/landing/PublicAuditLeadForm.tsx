import React, { useState } from 'react'
import { CheckCircle2, ClipboardCheck } from 'lucide-react'
import { submitPublicLead } from '../../lib/queries'

const BUSINESS_TYPES = [
  'Field services',
  'Agency or consulting',
  'E-commerce and retail',
  'Wholesale and distribution',
  'Medical or dental clinic',
  'SaaS or B2B',
  'Other',
]

export function PublicAuditLeadForm(): React.ReactElement {
  const [name, setName] = useState('')
  const [business, setBusiness] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0])
  const [biggestProblem, setBiggestProblem] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    const trimmedPhone = phone.trim()
    if (!name.trim() || !business.trim() || !trimmedPhone || !trimmedEmail) {
      setError('Please add your name, company, phone, and work email.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid work email address.')
      return
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid phone number.')
      return
    }

    setSubmitting(true)
    try {
      await submitPublicLead({
        name,
        business,
        phone: trimmedPhone,
        email: trimmedEmail,
        business_type: businessType,
        biggest_problem: biggestProblem,
      })
      setSubmitted(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't send your request. Please try again.",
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
        className="le-card p-6 sm:p-8 border-[rgba(52,211,153,0.35)]"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">
              Thanks, we&apos;ve got it.
            </h3>
            <p className="mt-1.5 text-sm text-[#C9D4E0] leading-relaxed">
              We&apos;ll contact you at <strong>{email.trim().toLowerCase()}</strong> to schedule the
              48-hour pilot for {business.trim()}.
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
              className="mt-4 le-btn-ghost !min-h-[44px] !text-sm touch-target"
            >
              Send another request
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="le-card p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]">
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-white">
            Start your 48-hour pilot ($249)
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[#A8B6C5]">
            Find $500+ in hidden leaks in 48 hours, or pay $0. Tell us about your business and
            we&apos;ll be in touch to schedule it. No payment is taken on this form.
          </p>
        </div>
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
            Name
          </label>
          <input
            id="lead-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Your full name"
            value={name}
            onChange={e => setName(e.target.value)}
            className="exec-input"
          />
        </div>
        <div>
          <label htmlFor="lead-business" className="exec-label">
            Company
          </label>
          <input
            id="lead-business"
            type="text"
            required
            autoComplete="organization"
            placeholder="Company name"
            value={business}
            onChange={e => setBusiness(e.target.value)}
            className="exec-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-email" className="exec-label">
            Work email
          </label>
          <input
            id="lead-email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="exec-input"
          />
        </div>
        <div>
          <label htmlFor="lead-phone" className="exec-label">
            Phone
          </label>
          <input
            id="lead-phone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="Best number to reach you"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            className="exec-input"
          />
        </div>
      </div>

      <div>
        <label htmlFor="lead-trade" className="exec-label">
          Industry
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
          Where does money slip through the cracks today? (optional)
        </label>
        <textarea
          id="lead-problem"
          rows={3}
          placeholder="For example: jobs get finished before they're billed, or big quotes sit unanswered."
          value={biggestProblem}
          onChange={e => setBiggestProblem(e.target.value)}
          className="exec-input"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="le-btn-light w-full touch-target"
      >
        {submitting ? 'Sending…' : 'Request my $249 pilot'}
      </button>
    </form>
  )
}
