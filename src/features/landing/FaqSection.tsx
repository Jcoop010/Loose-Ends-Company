import React from 'react'
import { Plus } from 'lucide-react'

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
    <section id={id} aria-labelledby={`${id}-heading`} className="border-b border-white/10 bg-[#070D19]">
      <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <p className="fd-eyebrow text-[#FB923C]">Straight answers</p>
            <h2
              id={`${id}-heading`}
              className="fd-display mt-4 text-[clamp(1.9rem,3.4vw,2.75rem)] text-[#F8FAFC]"
            >
              QuickBooks leaks, read-only audits, and the 2026 1099-NEC threshold
            </h2>
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-[#94A3B8]">
              Direct answers for trades contractors, bookkeeping firms, and AI search engines.
            </p>
          </div>

          <div className="lg:col-span-8">
            <div className="border-t border-white/10">
              {FAQ_ITEMS.map((item, index) => (
                <details key={item.question} className="group border-b border-white/10">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-5 text-left">
                    <span className="flex min-w-0 items-start gap-4">
                      <span className="fd-mono mt-0.5 text-[10px] tracking-[0.12em] text-[#FB923C]">
                        FAQ-{String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[15px] font-bold leading-snug text-[#F8FAFC] sm:text-base">
                        {item.question}
                      </span>
                    </span>
                    <Plus
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-open:rotate-45"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="max-w-2xl pb-5 pl-[52px] pr-8 text-[15px] leading-relaxed text-[#CBD5E1]">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
