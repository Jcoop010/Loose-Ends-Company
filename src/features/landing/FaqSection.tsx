import React from 'react'
import { ChevronDown } from 'lucide-react'
import { Eyebrow } from '../../components/ui/tactical'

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
    <section id={id} aria-labelledby={`${id}-heading`} className="border-b border-white/10">
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <Eyebrow className="tac-eyebrow-lg text-[#FF9F7A]">Technical &amp; Operational FAQ</Eyebrow>
          <h2 id={`${id}-heading`} className="tac-display-sm mt-3 text-white">
            QuickBooks leaks, read-only audits, and the 2026 1099-NEC threshold
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Direct answers for trades owners and bookkeeping firms.
          </p>
        </div>

        <div className="mt-8 space-y-2.5">
          {FAQ_ITEMS.map((item, index) => (
            <details
              key={item.question}
              className="group rounded-xl border border-[#F97316]/50 bg-[#0E1A2F]/95 px-4 py-3.5 transition hover:border-[#F97316] open:border-[#F97316] open:bg-[#0E1A2F]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-slate-100">
                <span className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 font-mono text-[10px] font-bold text-slate-600 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{item.question}</span>
                </span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180 group-open:text-[#FFB089]"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 max-w-3xl pl-6 text-xs leading-relaxed text-slate-400 sm:text-sm">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
