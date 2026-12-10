import React from 'react'
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { useAppRouter } from '../../state/RouterContext'

export type LegalPageKind = 'terms' | 'privacy' | 'security'

export function LegalDocumentPage({ page }: { page: LegalPageKind }): React.ReactElement {
  const { navigate } = useAppRouter()

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            {/* bg-white/95 is remapped to navy on screen, so this bar uses the dark lockup. */}
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={56} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={40} />
            </span>
          </button>

          <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm font-medium">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className={page === 'terms' ? 'font-bold text-[#D9430E]' : 'text-slate-600 hover:text-[#D9430E]'}
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className={page === 'privacy' ? 'font-bold text-[#D9430E]' : 'text-slate-600 hover:text-[#D9430E]'}
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => navigate('/security')}
              className={page === 'security' ? 'font-bold text-[#D9430E]' : 'text-slate-600 hover:text-[#D9430E]'}
            >
              Shadow Mode Security
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="exec-btn-secondary !px-3 !py-1.5 !text-xs touch-target"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Home
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        {page === 'terms' ? (
          <article className="exec-surface p-6 sm:p-10 space-y-5 text-sm leading-relaxed text-slate-700">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950">Terms of Service</h1>
            <p className="text-xs text-slate-500">Effective Date: December 2026 · Loose Ends OS (looseendsos.app)</p>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">1. Service Scope &amp; Subscription</h2>
              <p>
                Loose Ends OS provides a single-ledger business operations platform covering CRM, quotes and e-sign,
                invoices and accounts receivable, inventory, dispatch, Snap &amp; Route document capture, and read-only
                Shadow Mode leak diagnostics. Paid workspaces are billed at $199/month flat with unlimited team seats
                and may be cancelled at any time via the Stripe Billing Portal.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">2. 48-Hour Shadow Audit Guarantee</h2>
              <p>
                The browser-local CSV check is free. Under our 48-hour audit guarantee, if our read-only diagnostic
                across your exported QuickBooks, Zoho, or Stripe records does not uncover at least $500 in recoverable
                revenue or wasted spend, you owe $0.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">3. Bounded Autonomy &amp; Owner Control</h2>
              <p>
                You control execution guardrails through the Autonomy Dial (Manual, 1-Tap Approve, or Full Auto under
                your configured dollar cap). You remain solely responsible for reviewing financial entries, tax
                obligations, and customer communications approved in your workspace.
              </p>
            </section>
          </article>
        ) : null}

        {page === 'privacy' ? (
          <article className="exec-surface p-6 sm:p-10 space-y-5 text-sm leading-relaxed text-slate-700">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950">Privacy Policy</h1>
            <p className="text-xs text-slate-500">Effective Date: December 2026 · Loose Ends OS (looseendsos.app)</p>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">1. Data We Collect</h2>
              <p>
                We collect workspace account details, business contact information submitted in audit requests, and
                operational records or uploaded documents/CSVs you explicitly submit to your tenant-isolated workspace.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">2. How Data Is Used</h2>
              <p>
                Your operational data is used solely to deliver your requested Shadow Audit diagnostics, automate your
                approved workflows, and maintain immutable audit and Compliance Vault proof. We never sell customer data
                or use private tenant ledgers to train public models.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">3. Retention &amp; Deletion</h2>
              <p>
                Shadow Audit CSV uploads analyzed in-browser remain local unless you explicitly submit them or save a
                workspace session. Workspace owners may request export or deletion of stored workspace data at any time.
              </p>
            </section>
          </article>
        ) : null}

        {page === 'security' ? (
          <article className="exec-surface p-6 sm:p-10 space-y-5 text-sm leading-relaxed text-slate-700">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Read-Only Shadow Mode · Live Books Untouched
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950">
              Shadow Mode Security &amp; Data Handling
            </h1>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">1. Live Accounting Books Are Never Modified</h2>
              <p>
                Read-Only Shadow Mode analyzes CSV exports from QuickBooks, Zoho Books, or Stripe without requiring OAuth
                write credentials to your live general ledger. Your existing accounting system remains 100% untouched.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">2. Multi-Tenant Row-Level Security (RLS)</h2>
              <p>
                Every workspace table, document capture bucket, and Agent Action Ledger row in Postgres enforces
                strict tenant isolation via Row-Level Security policies scoped to verified workspace membership.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">3. Deterministic Integer-Cent Math &amp; 1-Click Undo</h2>
              <p>
                All monetary calculations run deterministically in integer cents—never floating-point guesses—and every
                automated state change writes a reversible before/after snapshot to the Agent Action Ledger for instant
                1-Click Undo.
              </p>
            </section>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <Lock className="h-4 w-4 shrink-0 text-[#F2541B]" aria-hidden="true" />
              <span>Stripe payments and subscriptions are processed via Stripe-hosted Checkout &amp; Customer Portal.</span>
            </div>
          </article>
        ) : null}
      </main>
    </div>
  )
}
