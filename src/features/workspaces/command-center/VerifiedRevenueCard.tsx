import React, { useEffect, useState } from 'react'
import { CheckCircle2, FileCheck2, ShieldCheck } from 'lucide-react'
import { customerDisplayName, formatCents, formatCurrency, formatDateTime } from '../../../lib/format'
import { fetchAllWorkspaceRows } from '../../../lib/queries'
import type {
  Customer,
  OpsSummary,
  VerifiedRecoveryPayment,
} from '../../../types/domain'
import { Badge, Skeleton } from '../../../components/ui/MetricCard'

export interface VerifiedRevenueCardProps {
  workspaceId: string
  summary: OpsSummary
  customersById: ReadonlyMap<string, Customer>
  timezone?: string | null
  refreshToken?: number
}

/**
 * Queries `verified_recovery_payments` alongside `ops_summary` metrics and enforces
 * strict visual and numerical separation between provider-verified Stripe/webhook
 * collections and owner-reported invoice payments.
 */
export function VerifiedRevenueCard({
  workspaceId,
  summary,
  customersById,
  timezone,
  refreshToken = 0,
}: VerifiedRevenueCardProps): React.ReactElement {
  const [payments, setPayments] = useState<VerifiedRecoveryPayment[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)

    void fetchAllWorkspaceRows<VerifiedRecoveryPayment>({
      table: 'verified_recovery_payments',
      workspaceId,
      orderBy: 'provider_verified_at',
      ascending: false,
      shouldAbort: () => cancelled,
    })
      .then(rows => {
        if (cancelled || rows === null) return
        setPayments(rows)
      })
      .catch(err => {
        if (cancelled) return
        setLoadError(
          err instanceof Error ? err.message : 'Unable to query verified_recovery_payments.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [workspaceId, refreshToken])

  const ledgerVerifiedSum =
    payments.reduce((sum, item) => sum + (Number.isFinite(item.amount_cents) ? item.amount_cents : 0), 0) /
    100
  const displayedVerifiedTotal = Math.max(summary.verified_collections, ledgerVerifiedSum)

  return (
    <section
      aria-label="Provider-verified and owner-reported revenue separation"
      className="exec-surface space-y-4 border border-[#F97316]/55 bg-[#0E1A2F]/95 p-5 shadow-[0_0_20px_rgba(249,115,22,0.08)] transition hover:border-[#F97316] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Collections &amp; Ledger Integrity</h2>
            <Badge tone="emerald">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Non-Commingled
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Webhook-verified payment settlements are tracked separately from self-reported paid
            invoices.
          </p>
        </div>
      </div>

      {/* Dual Separated Ledger Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Provider-Verified (Webhook)
            </span>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white tabular-nums">
            {formatCurrency(displayedVerifiedTotal)}
          </p>
          <p className="mt-1 text-xs text-emerald-200/90">
            Confirmed via Stripe / payment provider settlement receipt
          </p>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Owner-Reported Paid
            </span>
            <FileCheck2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white tabular-nums">
            {formatCurrency(summary.owner_reported_paid)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Invoices marked paid manually (check, cash, or external ACH)
          </p>
        </div>
      </div>

      {/* Recent Provider-Verified Payment Receipts */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-500">
            Recent Verified Settlement Receipts
          </span>
          <span className="text-slate-500 tabular-nums">{payments.length} total</span>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {loadError}
          </div>
        ) : loading ? (
          <div className="space-y-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : payments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-4 text-xs text-slate-300">
            No provider-verified webhook payments recorded yet. Settlements from Stripe invoice
            links appear here automatically once verified.
          </div>
        ) : (
          <ul className="divide-y divide-white/10 rounded-xl border border-white/15">
            {payments.slice(0, 5).map(payment => {
              const customer = payment.customer_id
                ? customersById.get(payment.customer_id)
                : undefined
              return (
                <li
                  key={payment.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {customer ? customerDisplayName(customer) : 'Workspace Customer'} ·{' '}
                      <span className="uppercase text-slate-600">{payment.payment_provider}</span>
                    </p>
                    <p className="truncate text-[11px] text-slate-500 tabular-nums">
                      Verified {formatDateTime(payment.provider_verified_at, timezone)}
                      {payment.provider_payment_id ? ` · ${payment.provider_payment_id}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-emerald-700 tabular-nums">
                    {formatCents(payment.amount_cents, payment.currency)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
