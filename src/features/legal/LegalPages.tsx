import React from 'react'
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/ui/SiteFooter'
import { useAppRouter } from '../../state/RouterContext'

export type LegalPageKind = 'terms' | 'privacy' | 'security'

const TRUST_COPY =
  '/check runs browser-locally on anonymized CSVs. It does not connect to QuickBooks, does not request OAuth, and has zero QuickBooks write permissions. Paid audits are read-only. Every customer message or money action waits for your 1-tap approval.'

export function LegalDocumentPage({ page }: { page: LegalPageKind }): React.ReactElement {
  const { navigate } = useAppRouter()

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-200">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex shrink-0 items-center gap-2 focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={52} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={38} />
            </span>
          </button>

          <nav aria-label="Legal navigation" className="flex flex-wrap items-center justify-end gap-2 text-[11px] font-medium sm:gap-4 sm:text-sm">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              aria-current={page === 'terms' ? 'page' : undefined}
              className={page === 'terms' ? 'font-bold text-[#FF9F7A]' : 'text-slate-400 hover:text-white'}
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              aria-current={page === 'privacy' ? 'page' : undefined}
              className={page === 'privacy' ? 'font-bold text-[#FF9F7A]' : 'text-slate-400 hover:text-white'}
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => navigate('/security')}
              aria-current={page === 'security' ? 'page' : undefined}
              className={page === 'security' ? 'font-bold text-[#FF9F7A]' : 'text-slate-400 hover:text-white'}
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Trust &amp; data handling
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{TRUST_COPY}</p>
        </div>

        {page === 'terms' ? (
          <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm leading-relaxed text-slate-300 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF9F7A]">Legal</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">Terms of Service</h1>
            <p className="mt-2 text-xs text-slate-500">Effective December 2026 · Loose Ends OS · looseendsos.app</p>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">1. Service and subscription</h2>
              <p>
                Loose Ends OS provides a business operations workspace covering CRM, quotes and e-sign,
                invoices and accounts receivable, inventory, dispatch, document capture, and read-only
                leak diagnostics. The Core Plan is $199/month flat with unlimited team seats. Other public
                plans are shown at checkout. You can cancel from the Stripe Billing Portal.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">2. Read-only checks and human approval</h2>
              <p>
                /check runs browser-locally on anonymized CSVs. It does not connect to QuickBooks, does
                not request OAuth, and has zero QuickBooks write permissions. Paid audits are read-only.
                Every customer message or money action waits for your 1-tap approval before it leaves the
                workspace.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">3. 48-hour audit guarantee</h2>
              <p>
                The browser-local CSV check is free. Under the 48-hour audit guarantee, if the read-only
                diagnostic across your exported QuickBooks, Zoho, or Stripe records does not uncover at
                least $500 in recoverable revenue or wasted spend, you owe $0 for that audit.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">4. Bounded autonomy and owner control</h2>
              <p>
                You control execution guardrails through the Autonomy Dial: Manual, 1-Tap Approve, or Full
                Auto under your configured dollar cap. You remain responsible for reviewing financial
                entries, tax obligations, and customer communications you approve in your workspace.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">5. Contact</h2>
              <p>
                Questions about these terms: <a className="font-semibold text-[#FF9F7A] underline underline-offset-4" href="mailto:justin@looseendsos.app">justin@looseendsos.app</a>.
              </p>
            </section>
          </article>
        ) : null}

        {page === 'privacy' ? (
          <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm leading-relaxed text-slate-300 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#FF9F7A]">Legal</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">Privacy Policy</h1>
            <p className="mt-2 text-xs text-slate-500">Effective December 2026 · Loose Ends OS · looseendsos.app</p>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">1. Data we collect</h2>
              <p>
                We collect workspace account details, business contact information submitted in audit
                requests, and operational records or documents you explicitly submit to your tenant-isolated
                workspace.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">2. Browser-local /check</h2>
              <p>
                /check reads your anonymized CSV in the browser. The CSV contents are not uploaded to our
                servers. It does not connect to QuickBooks, does not request OAuth, and has zero QuickBooks
                write permissions.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">3. Paid audits are read-only</h2>
              <p>
                Paid audits analyze exported records without changing your live books. Any customer message
                or money action is drafted first and requires your 1-tap human approval before it is sent or
                posted.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">4. How data is used</h2>
              <p>
                Your operational data is used to deliver the audit diagnostics you requested, run workflows
                you approved, and maintain audit proof. We do not sell customer data or use private tenant
                ledgers to train public models.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">5. Retention and deletion</h2>
              <p>
                CSV files analyzed in-browser remain local unless you explicitly submit them or save a
                workspace session. Workspace owners can request export or deletion of stored workspace data
                at any time.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">6. Contact</h2>
              <p>
                Privacy questions: <a className="font-semibold text-[#FF9F7A] underline underline-offset-4" href="mailto:justin@looseendsos.app">justin@looseendsos.app</a>.
              </p>
            </section>
          </article>
        ) : null}

        {page === 'security' ? (
          <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm leading-relaxed text-slate-300 sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Read-only · live books untouched
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
              Shadow Mode Security &amp; Data Handling
            </h1>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">1. Live accounting books are never modified</h2>
              <p>
                Shadow Mode analyzes CSV exports from QuickBooks, Zoho Books, or Stripe without OAuth write
                credentials to your live general ledger. Your existing accounting system remains untouched.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">2. Multi-tenant row-level security</h2>
              <p>
                Workspace tables, document capture storage, and Agent Action Ledger rows enforce strict
                tenant isolation through Postgres Row-Level Security scoped to verified workspace membership.
              </p>
            </section>

            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-bold text-white">3. Integer-cent math and 1-Click Undo</h2>
              <p>
                Monetary calculations run in integer cents. Every automated state change writes a reversible
                before/after snapshot to the Agent Action Ledger for 1-Click Undo.
              </p>
            </section>

            <div className="mt-8 flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F172A] p-4 text-xs text-slate-400">
              <Lock className="h-4 w-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
              <span>Stripe payments and subscriptions use Stripe-hosted Checkout and Customer Portal.</span>
            </div>
          </article>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  )
}
