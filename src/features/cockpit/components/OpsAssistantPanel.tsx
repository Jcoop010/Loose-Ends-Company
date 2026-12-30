import React, { useState } from 'react'
import {
  Check,
  Copy,
  FileText,
  History,
  Link2,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { formatCurrency } from '../../../lib/format'
import type {
  A2UICardPayload,
  AuditLedgerEntry,
  CockpitAdapter,
  PendingAction,
} from '../adapters'

export interface ChatFeedItem {
  id: string
  role: 'system' | 'user'
  text: string
  card?: A2UICardPayload
}

interface OpsAssistantPanelProps {
  adapter: CockpitAdapter
  chatFeed: ChatFeedItem[]
  ledgerEntries: AuditLedgerEntry[]
  pendingActionsById: Record<string, PendingAction>
  onRunChip: (chipId: 'leaks' | 'followup' | 'pulse') => void
  onSubmitQuery: (query: string) => void
  onUndoAction: (action: PendingAction) => void
}

const BAR_COLORS: Record<'orange' | 'cyan' | 'amber', string> = {
  orange: '#F97316',
  cyan: '#38BDF8',
  amber: '#FBBF24',
}

function A2UICardView({ card }: { card: A2UICardPayload }): React.ReactElement {
  const [copied, setCopied] = useState(false)
  const [revoked, setRevoked] = useState(false)

  if (card.kind === 'leak-breakdown') {
    return (
      <div
        data-testid="a2ui-card-leak-breakdown"
        className="mt-2.5 rounded-xl border border-[#38BDF8]/25 bg-[#08101E]/90 p-3.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7DD3FC]">
              A2UI · Leak Breakdown
            </p>
            <h4 className="mt-0.5 text-[14px] font-semibold text-white">{card.title}</h4>
          </div>
          <span className="shrink-0 text-[15px] font-bold text-[#FDBA74] tabular-nums">
            {formatCurrency(card.totalLeakUsd)}
          </span>
        </div>

        <p className="mt-1 text-[12px] text-slate-400">{card.subtitle}</p>

        <div className="mt-3 space-y-2.5">
          {card.items.map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate text-slate-200">{item.label}</span>
                <span className="shrink-0 font-semibold text-white tabular-nums">
                  {formatCurrency(item.amountUsd)} ({item.pct}%)
                </span>
              </div>
              <svg
                viewBox="0 0 240 10"
                preserveAspectRatio="none"
                className="h-[10px] w-full overflow-hidden rounded-full bg-slate-800/80"
                aria-hidden="true"
              >
                <rect
                  x="0"
                  y="0"
                  width={Math.max(12, Math.round((item.pct / 100) * 240))}
                  height="10"
                  rx="5"
                  fill={BAR_COLORS[item.tone]}
                />
              </svg>
            </div>
          ))}
        </div>

        <p className="mt-3 border-t border-slate-400/15 pt-2.5 text-[12px] leading-relaxed text-slate-300">
          {card.recommendation}
        </p>
      </div>
    )
  }

  if (card.kind === 'followup-draft') {
    const handleCopy = () => {
      const fullDraft = `To: ${card.recipient}\nSubject: ${card.subject}\n\n${card.body}`
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(fullDraft).catch(() => {})
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }

    return (
      <div
        data-testid="a2ui-card-followup-draft"
        className="mt-2.5 rounded-xl border border-[#F97316]/30 bg-[#08101E]/90 p-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FDBA74]">
              A2UI · Follow-Up Draft
            </p>
            <h4 className="mt-0.5 text-[14px] font-semibold text-white">{card.title}</h4>
          </div>
          <span className="rounded border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 tabular-nums">
            {formatCurrency(card.dollarImpactUsd)}
          </span>
        </div>

        <div className="mt-2.5 space-y-1 rounded-lg border border-slate-400/15 bg-[#0F1A2E]/70 p-2.5 text-[12px] text-slate-300">
          <p className="truncate">
            <span className="font-semibold text-slate-400">To:</span> {card.recipient}
          </p>
          <p>
            <span className="font-semibold text-slate-400">Subject:</span> {card.subject}
          </p>
        </div>

        <pre className="mt-2.5 whitespace-pre-wrap rounded-lg border border-slate-400/15 bg-[#0F1A2E]/50 p-3 font-sans text-[13px] leading-relaxed text-slate-200">
          {card.body}
        </pre>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            {card.guardNote}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#F97316]/45 bg-[#EA580C]/20 px-3 text-[12px] font-semibold text-[#FDBA74] transition hover:bg-[#EA580C] hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Draft
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Draft
              </>
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="a2ui-card-client-pulse"
      className="mt-2.5 rounded-xl border border-emerald-400/30 bg-[#08101E]/90 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-300">
            A2UI · Client Pulse Preview
          </p>
          <h4 className="mt-0.5 text-[14px] font-semibold text-white">{card.clientName}</h4>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
            revoked
              ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
              : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {revoked ? (
            <>
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Revoked
            </>
          ) : (
            <>
              <Link2 className="h-3 w-3" aria-hidden="true" />
              Active
            </>
          )}
        </span>
      </div>

      <div className="mt-2.5 rounded-lg border border-slate-400/15 bg-[#0F1A2E]/80 px-2.5 py-2">
        <p className="font-mono text-[12px] text-[#7DD3FC] break-all">
          {revoked ? 'LINK REVOKED — access cut immediately' : card.pulsePath}
        </p>
        <p className="mt-1 font-mono text-[11px] text-slate-400">
          Token: {card.tokenMask} · {card.expiresLabel}
        </p>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {card.metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-slate-400/15 bg-[#0F1A2E]/60 px-2 py-2 text-center"
          >
            <p className="text-[11px] text-slate-400">{metric.label}</p>
            <p className="mt-0.5 text-[12px] font-bold text-white tabular-nums">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">{card.summaryNote}</span>
        <button
          type="button"
          onClick={() => setRevoked((prev) => !prev)}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition ${
            revoked
              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              : 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
          }`}
        >
          {revoked ? 'Restore Preview' : 'Revoke Link'}
        </button>
      </div>
    </div>
  )
}

export function OpsAssistantPanel({
  adapter,
  chatFeed,
  ledgerEntries,
  pendingActionsById,
  onRunChip,
  onSubmitQuery,
  onUndoAction,
}: OpsAssistantPanelProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<'ask' | 'ledger'>('ask')
  const [draftQuery, setDraftQuery] = useState('')

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = draftQuery.trim()
    if (!trimmed) return
    onSubmitQuery(trimmed)
    setDraftQuery('')
    setActiveTab('ask')
  }

  return (
    <section
      aria-label="Ops Assistant and Audit Ledger"
      className="flex min-w-0 flex-col rounded-2xl border border-slate-400/20 bg-[#0F1A2E]/90 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md lg:max-h-[820px]"
    >
      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Assistant and ledger views"
        className="grid grid-cols-2 border-b border-slate-400/15 p-2 gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ask'}
          onClick={() => setActiveTab('ask')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition ${
            activeTab === 'ask'
              ? 'bg-[#EA580C] text-white shadow-[0_4px_12px_rgba(234,88,12,0.3)]'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          Ask Ops
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ledger'}
          onClick={() => setActiveTab('ledger')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition ${
            activeTab === 'ledger'
              ? 'bg-[#EA580C] text-white shadow-[0_4px_12px_rgba(234,88,12,0.3)]'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <History className="h-4 w-4 shrink-0" aria-hidden="true" />
          Audit Ledger
          <span
            data-testid="audit-ledger-count"
            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
              activeTab === 'ledger'
                ? 'bg-[#08101E]/40 text-white'
                : 'bg-[#08101E] text-[#7DD3FC]'
            }`}
          >
            {ledgerEntries.length}
          </span>
        </button>
      </div>

      {activeTab === 'ask' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Quick chips */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-400/15 px-4 py-3">
            {adapter.a2uiResponses.map((resp) => (
              <button
                key={resp.chipId}
                type="button"
                onClick={() => onRunChip(resp.chipId)}
                className="min-h-[34px] rounded-full border border-[#38BDF8]/30 bg-[#08101E]/90 px-3 text-[12px] font-medium text-[#BAE6FD] transition hover:border-[#F97316]/60 hover:bg-[#EA580C]/15 hover:text-white"
              >
                {resp.chipLabel}
              </button>
            ))}
          </div>

          {/* Native A2UI card feed */}
          <div
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
            aria-live="polite"
            data-testid="ask-ops-feed"
          >
            {chatFeed.map((item) => (
              <div
                key={item.id}
                className={
                  item.role === 'user'
                    ? 'ml-auto max-w-[90%] rounded-xl border border-[#F97316]/30 bg-[#EA580C]/15 px-3.5 py-2.5 text-[13px] font-medium text-white'
                    : 'rounded-xl border border-slate-400/15 bg-[#0C1628]/85 p-3.5 text-[13px] leading-relaxed text-slate-200'
                }
              >
                <p>{item.text}</p>
                {item.card ? <A2UICardView card={item.card} /> : null}
              </div>
            ))}
          </div>

          {/* Input composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-400/15 p-3"
          >
            <label htmlFor="cockpit-ops-input" className="sr-only">
              Ask about cash leaks, drafts, or Client Pulse links
            </label>
            <input
              id="cockpit-ops-input"
              type="text"
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Ask about leaks, drafts, or Pulse link..."
              className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-slate-400/25 bg-[#08101E] px-3.5 text-[13px] text-white placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#F97316]"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Ask
            </button>
          </form>
        </div>
      ) : (
        <div
          className="flex-1 space-y-2.5 overflow-y-auto p-4"
          data-testid="audit-ledger-list"
        >
          <p className="text-[12px] text-slate-400">
            Every approved action logs a unique idempotency key and supports clean 1-Click Undo.
          </p>

          {ledgerEntries.map((entry) => {
            const linkedAction = entry.actionId ? pendingActionsById[entry.actionId] : undefined
            return (
              <article
                key={entry.id}
                className={`rounded-xl border p-3.5 ${
                  entry.status === 'executed'
                    ? 'border-emerald-400/35 bg-emerald-500/8'
                    : 'border-slate-400/15 bg-[#08101E]/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      entry.status === 'executed'
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#7DD3FC]'
                    }`}
                  >
                    {entry.status === 'executed' ? 'Executed' : 'Baseline'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{entry.timestamp}</span>
                </div>

                <h4 className="mt-2 text-[13px] font-semibold text-white">{entry.title}</h4>
                <p className="mt-1 text-[12px] leading-relaxed text-slate-300">{entry.detail}</p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-400/15 pt-2">
                  <span className="min-w-0 truncate font-mono text-[11px] text-slate-400">
                    {entry.idempotencyKey}
                  </span>
                  {entry.dollarImpactUsd > 0 ? (
                    <span className="font-mono text-[12px] font-semibold text-emerald-300 tabular-nums">
                      {entry.status === 'executed' ? '+' : ''}
                      {formatCurrency(entry.dollarImpactUsd)}
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Actor: {entry.actor}</span>
                  {linkedAction && entry.status === 'executed' ? (
                    <button
                      type="button"
                      onClick={() => onUndoAction(linkedAction)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      1-Click Undo
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
