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
  orange: '#F47A46',
  cyan: '#38BDF8',
  amber: '#FBBF24',
}

function OpsCardView({ card }: { card: A2UICardPayload }): React.ReactElement {
  const [copied, setCopied] = useState(false)
  const [revoked, setRevoked] = useState(false)

  if (card.kind === 'leak-breakdown') {
    return (
      <div
        data-testid="ops-card-breakdown"
        className="os-well mt-2.5 rounded-xl p-3.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7DD3FC]">
              Operations Summary
            </p>
            <h4 className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">{card.title}</h4>
          </div>
          <span className="os-kpi shrink-0 text-[15px] font-bold text-[#FDBA74]">
            {formatCurrency(card.totalLeakUsd)}
          </span>
        </div>

        <p className="mt-1 text-[12px] text-[#A1A1AA]">{card.subtitle}</p>

        <div className="mt-3 space-y-2.5">
          {card.items.map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12px]">
                <span className="min-w-0 text-[#D4D4D8] whitespace-normal">{item.label}</span>
                <span className="os-kpi shrink-0 font-semibold text-[#F8FAFC]">
                  {formatCurrency(item.amountUsd)} ({item.pct}%)
                </span>
              </div>
              <svg
                viewBox="0 0 240 8"
                preserveAspectRatio="none"
                className="h-[8px] w-full overflow-hidden rounded-full bg-white/[0.06]"
                aria-hidden="true"
              >
                <rect
                  x="0"
                  y="0"
                  width={Math.max(12, Math.round((item.pct / 100) * 240))}
                  height="8"
                  rx="4"
                  fill={BAR_COLORS[item.tone]}
                />
              </svg>
            </div>
          ))}
        </div>

        <p className="mt-3 border-t border-white/[0.08] pt-2.5 text-[12px] leading-relaxed text-[#D4D4D8]">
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
        data-testid="ops-card-followup-draft"
        className="os-well mt-2.5 rounded-xl border-[#FB923C]/30 p-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FDBA74]">
              Follow-Up Draft
            </p>
            <h4 className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">{card.title}</h4>
          </div>
          <span className="os-pill-teal rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
            {formatCurrency(card.dollarImpactUsd)}
          </span>
        </div>

        <div className="mt-2.5 space-y-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-[12px] text-[#D4D4D8]">
          <p className="break-words">
            <span className="font-semibold text-[#A1A1AA]">To:</span> {card.recipient}
          </p>
          <p>
            <span className="font-semibold text-[#A1A1AA]">Subject:</span> {card.subject}
          </p>
        </div>

        <pre className="mt-2.5 whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-white/[0.02] p-3 font-sans text-[12.5px] leading-relaxed text-[#D4D4D8]">
          {card.body}
        </pre>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-400" aria-hidden="true" />
            {card.guardNote}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="os-cta-primary inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold"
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
      data-testid="ops-card-client-portal"
      className="os-well mt-2.5 rounded-xl border-teal-400/25 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5EEAD4]">
            Client Portal Preview
          </p>
          <h4 className="mt-0.5 text-[14px] font-semibold text-[#F8FAFC]">{card.clientName}</h4>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            revoked ? 'pill-rose' : 'os-pill-teal'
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

      <div className="mt-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
        <p className="font-mono text-[12px] text-[#7DD3FC] break-all">
          {revoked ? 'LINK REVOKED — access cut immediately' : card.pulsePath}
        </p>
        <p className="mt-1 text-[11px] text-[#A1A1AA]">
          Token: <span className="font-mono">{card.tokenMask}</span> · {card.expiresLabel}
        </p>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {card.metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-2 text-center"
          >
            <p className="text-[11px] text-[#A1A1AA]">{metric.label}</p>
            <p className="os-kpi mt-0.5 text-[12px] font-bold text-[#F8FAFC]">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#A1A1AA]">{card.summaryNote}</span>
        <button
          type="button"
          onClick={() => setRevoked((prev) => !prev)}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition ${
            revoked
              ? 'os-pill-teal hover:brightness-110'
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
      className="os-box os-box--v2 flex min-w-0 flex-col rounded-2xl lg:max-h-[620px]"
    >
      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Assistant and ledger views"
        className="grid grid-cols-2 gap-1.5 border-b border-white/[0.08] p-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ask'}
          onClick={() => setActiveTab('ask')}
          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold transition ${
            activeTab === 'ask'
              ? 'os-pill-nav-active'
              : 'text-[#D4D4D8] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Ask Ops
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ledger'}
          onClick={() => setActiveTab('ledger')}
          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold transition ${
            activeTab === 'ledger'
              ? 'os-pill-nav-active'
              : 'text-[#D4D4D8] hover:bg-white/[0.05] hover:text-[#F8FAFC]'
          }`}
        >
          <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Audit Ledger
          <span
            data-testid="audit-ledger-count"
            className="rounded-full bg-black/30 px-1.5 py-0.5 text-[11px] font-bold text-[#F8FAFC] tabular-nums"
          >
            {ledgerEntries.length}
          </span>
        </button>
      </div>

      {activeTab === 'ask' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Quick chips — balanced 3-up grid so labels never orphan 2+1 */}
          <div className="grid grid-cols-1 gap-1.5 border-b border-white/[0.08] px-3.5 py-2.5 sm:grid-cols-3">
            {adapter.a2uiResponses.map((resp) => (
              <button
                key={resp.chipId}
                type="button"
                onClick={() => onRunChip(resp.chipId)}
                className="os-well min-h-[34px] rounded-lg px-2.5 text-center text-[11.5px] font-medium text-[#D4D4D8] transition hover:border-[#5EEAD4]/40 hover:bg-[#14B8A6]/15 hover:text-[#F8FAFC] whitespace-nowrap"
              >
                {resp.chipLabel}
              </button>
            ))}
          </div>

          {/* Native operations card feed */}
          <div
            className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5"
            aria-live="polite"
            data-testid="ask-ops-feed"
          >
            {chatFeed.map((item) => (
              <div
                key={item.id}
                className={
                  item.role === 'user'
                    ? 'ml-auto max-w-[90%] rounded-xl border border-[#5EEAD4]/30 bg-[#14B8A6]/15 px-3.5 py-2 text-[12.5px] font-medium text-[#F8FAFC]'
                    : 'rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 text-[12.5px] leading-relaxed text-[#D4D4D8]'
                }
              >
                <p>{item.text}</p>
                {item.card ? <OpsCardView card={item.card} /> : null}
              </div>
            ))}
          </div>

          {/* Input composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/[0.08] p-3"
          >
            <label htmlFor="cockpit-ops-input" className="sr-only">
              Ask about stalled cash, follow-up drafts, or client portals
            </label>
            <input
              id="cockpit-ops-input"
              type="text"
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Ask about stalled cash, drafts, or portal..."
              className="os-well min-h-[40px] min-w-0 flex-1 rounded-xl px-3.5 text-[12.5px] text-[#F8FAFC] placeholder:text-[#A1A1AA] focus:border-[#5EEAD4]/60 focus:outline-none"
            />
            <button
              type="submit"
              className="os-cta-primary inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-semibold"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Ask
            </button>
          </form>
        </div>
      ) : (
        <div
          className="flex-1 space-y-2.5 overflow-y-auto p-3.5"
          data-testid="audit-ledger-list"
        >
          <p className="text-[12px] text-[#A1A1AA]">
            Every approved action logs a unique idempotency key and supports clean 1-Click Undo.
          </p>

          {ledgerEntries.map((entry) => {
            const linkedAction = entry.actionId ? pendingActionsById[entry.actionId] : undefined
            const isRolledBackEntry = entry.status === 'rolled_back'
            const isReversedOriginal = entry.status === 'executed' && Boolean(entry.rolledBack)
            return (
              <article
                key={entry.id}
                className={`os-well rounded-xl p-3 ${
                  isRolledBackEntry
                    ? 'border-amber-400/35'
                    : entry.status === 'executed'
                      ? 'border-teal-400/35'
                      : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        isRolledBackEntry
                          ? 'os-pill-amber'
                          : entry.status === 'executed'
                            ? 'os-pill-teal'
                            : 'os-pill-sky'
                      }`}
                    >
                      {isRolledBackEntry
                        ? 'ROLLED BACK'
                        : entry.status === 'executed'
                          ? 'Executed'
                          : 'Baseline'}
                    </span>
                    {isReversedOriginal ? (
                      <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#A1A1AA]">
                        Reversed
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] text-[#A1A1AA] tabular-nums">{entry.timestamp}</span>
                </div>

                <h4 className="mt-2 text-[13px] font-semibold text-[#F8FAFC]">{entry.title}</h4>
                <p className="mt-1 text-[12px] leading-relaxed text-[#D4D4D8]">{entry.detail}</p>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
                  <span className="min-w-0 truncate font-mono text-[11px] text-[#A1A1AA]">
                    {entry.idempotencyKey}
                  </span>
                  {entry.dollarImpactUsd !== 0 ? (
                    <span
                      className={`os-kpi text-[12px] font-semibold ${
                        isRolledBackEntry ? 'text-[#FDE68A]' : 'text-teal-300'
                      }`}
                    >
                      {isRolledBackEntry
                        ? `-${formatCurrency(Math.abs(entry.dollarImpactUsd))}`
                        : entry.status === 'executed'
                          ? `+${formatCurrency(entry.dollarImpactUsd)}`
                          : formatCurrency(entry.dollarImpactUsd)}
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#A1A1AA]">Actor: {entry.actor}</span>
                  {linkedAction && entry.status === 'executed' && !isReversedOriginal ? (
                    <button
                      type="button"
                      onClick={() => onUndoAction(linkedAction)}
                      className="os-pill-amber inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition hover:brightness-110"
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
