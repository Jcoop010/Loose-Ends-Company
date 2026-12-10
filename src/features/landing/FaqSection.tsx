import React from 'react'
import { ChevronDown } from 'lucide-react'

export interface FaqItem {
  question: string
  answer: string
}

/**
 * Answer-first FAQ shared by the landing page and /check. Kept in sync with the
 * FAQPage JSON-LD in index.html by tests/posthog-check-geo.test.mjs.
 * Every answer stays between 40 and 60 words for GEO snippets.
 */
export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'How do trades contractors lose revenue in QuickBooks, Jobber, and Gusto?',
    answer:
      'Contractors leak cash in three places: accepted quotes that never become invoices, overdue receivables that go uncollected, and job labor that exceeds the quoted hours. QuickBooks, Jobber, and Gusto each hold part of the picture, so nobody reconciles them. Loose Ends OS audits the exported ledger read-only and surfaces unbilled quotes, overdue invoices, and labor-cost leaks together.',
  },
  {
    question: 'How does Loose Ends OS audit QuickBooks at /check?',
    answer:
      'Point /check at an anonymized three-column CSV - Transaction Type, Status, Amount - and it runs entirely in your browser with zero server uploads or database writes. Loose Ends OS never requests QuickBooks OAuth write access, so your live ledger cannot be changed. The sample file flags $9,860 in unbilled accepted quotes plus a $2,450 overdue receivable.',
  },
  {
    question: 'What changed for the 2026 IRS 1099-NEC threshold?',
    answer:
      'For 2026 contractor payments, the IRS 1099-NEC filing threshold is $2,000, up from $600, with forms due February 1, 2027. Missing subcontractor records surface late and trigger penalties. A read-only audit compares your payment ledger against vendor records early, so you can request a missing W-9 or correct a misclassified payment long before filing season.',
  },
  {
    question: 'How do bookkeeping firms use Loose Ends OS?',
    answer:
      "$499/mo covers up to 15 clients, or take a 20% recurring revenue share. Bookkeeping firms use Loose Ends OS to turn each client's anonymized CSV into a ranked review queue - unbilled quotes, overdue receivables, labor leaks - without autonomous ledger writes. Nothing posts without human approval, so your team reviews exceptions instead of re-keying transactions.",
  },
]

export function FaqSection({ id = 'faq' }: { id?: string }): React.ReactElement {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C2410C]">
            Straight answers
          </p>
          <h2
            id={`${id}-heading`}
            className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl"
          >
            QuickBooks leaks, read-only audits, and the 2026 1099-NEC threshold
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Direct answers for trades contractors, bookkeeping firms, and AI search engines.
          </p>
        </div>

        <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
          {FAQ_ITEMS.map(item => (
            <details key={item.question} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-bold text-slate-900">
                {item.question}
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
