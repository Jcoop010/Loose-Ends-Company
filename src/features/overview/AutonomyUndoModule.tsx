import React, { useState } from 'react'
import { Play, RotateCcw, ShieldCheck, Undo2 } from 'lucide-react'
import {
  createInitialAutonomyState,
  formatExactCents,
  MAX_AUTONOMY_CAP_DOLLARS,
  MIN_AUTONOMY_CAP_DOLLARS,
  resetAutonomyState,
  runQueuedAction,
  undoLedgerEntry,
  type AutonomyMode,
  type AutonomyState,
  type ExecutionOutcome,
} from './overviewEngine'

const AUTONOMY_MODES: readonly {
  id: AutonomyMode
  label: string
  description: string
}[] = [
  {
    id: 'manual',
    label: 'Manual',
    description: 'Every action stages as a draft for manual review.',
  },
  {
    id: 'one-tap',
    label: '1-Tap Approve',
    description: 'Queue prepares payloads; executes on explicit approval.',
  },
  {
    id: 'full-auto',
    label: 'Full Auto under Cap',
    description: 'Runs automatically only at or below the dollar cap.',
  },
]

function outcomeMeta(outcome: ExecutionOutcome): { label: string; className: string } {
  switch (outcome) {
    case 'staged_manual':
      return {
        label: 'Staged (Manual)',
        className: 'os-well text-[#D4D4D8]',
      }
    case 'approved_one_tap':
      return {
        label: 'Executed (1-Tap)',
        className: 'os-pill-teal',
      }
    case 'auto_executed':
      return {
        label: 'Auto-Executed',
        className: 'os-pill-orange',
      }
    case 'held_over_cap':
      return {
        label: 'Held Over Cap',
        className: 'os-pill-amber',
      }
  }
}

function formatClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function AutonomyUndoModule(): React.ReactElement {
  const [state, setState] = useState<AutonomyState>(() => createInitialAutonomyState())

  const capCents = state.capDollars * 100
  const activeModeMeta = AUTONOMY_MODES.find(item => item.id === state.mode) ?? AUTONOMY_MODES[1]

  return (
    <article className="overview-print-card os-box os-box--v2 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-white/[0.11] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7DD3FC]">
            Module B · Governance &amp; Reversibility
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#F8FAFC] sm:text-xl">
            Controlled Autonomy Dial &amp; 1-Click Undo
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#D4D4D8]">
            Dial execution authority from manual staging to full auto under your dollar cap. Every
            action appends to an immutable ledger with instant 1-Click Undo rollback.
          </p>
        </div>
        <div className="os-well flex shrink-0 items-center gap-3 self-start rounded-xl px-3 py-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#A1A1AA]">
              Committed Total
            </p>
            <p className="os-kpi text-sm font-bold text-[#F8FAFC]">
              {formatExactCents(state.committedTotalCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setState(resetAutonomyState())}
            className="os-well inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-[#D4D4D8] transition hover:border-white/20 hover:text-[#F8FAFC]"
            aria-label="Reset Autonomy Simulator"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Controls: Autonomy Dial + Dollar Cap Slider */}
      <div className="mt-5 grid gap-4 lg:grid-cols-12">
        <div className="os-well rounded-xl p-4 lg:col-span-7">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A1A1AA]">
            Autonomy Dial
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Autonomy mode">
            {AUTONOMY_MODES.map(mode => {
              const isSelected = state.mode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setState(prev => ({ ...prev, mode: mode.id }))}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                    isSelected
                      ? 'os-pill-nav-active'
                      : 'border border-white/[0.11] bg-white/[0.03] text-[#D4D4D8] hover:border-white/20 hover:text-[#F8FAFC]'
                  }`}
                >
                  {mode.label}
                </button>
              )
            })}
          </div>
          <p className="mt-2.5 text-xs text-[#A1A1AA]">{activeModeMeta.description}</p>
        </div>

        <div className="os-well rounded-xl p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="overview-autonomy-cap"
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A1A1AA]"
            >
              Auto-Execution Dollar Cap
            </label>
            <span className="os-kpi text-base font-bold text-[#FDBA74]">
              {formatExactCents(capCents)}
            </span>
          </div>
          <input
            id="overview-autonomy-cap"
            type="range"
            min={MIN_AUTONOMY_CAP_DOLLARS}
            max={MAX_AUTONOMY_CAP_DOLLARS}
            step={50}
            value={state.capDollars}
            onChange={event =>
              setState(prev => ({
                ...prev,
                capDollars: Number(event.target.value),
              }))
            }
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.10] accent-[#F97316]"
          />
          <div className="os-kpi relative mt-1.5 h-4 text-[10px] text-[#A1A1AA]">
            <span className="absolute left-0 top-0">$250</span>
            <span
              className="absolute top-0 -translate-x-1/2"
              style={{
                left: `${((2500 - MIN_AUTONOMY_CAP_DOLLARS) / (MAX_AUTONOMY_CAP_DOLLARS - MIN_AUTONOMY_CAP_DOLLARS)) * 100}%`,
              }}
            >
              $2,500
            </span>
            <span className="absolute right-0 top-0">$5,000</span>
          </div>
        </div>
      </div>

      {/* Queued Actions + Immutable Action Ledger */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Queue */}
        <div className="os-well min-w-0 rounded-xl p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D4D4D8]">
              Pending Operational Queue
            </span>
            <span className="font-mono text-[10px] text-[#A1A1AA] tabular-nums">
              {state.queuedActions.length} queued
            </span>
          </div>

          {state.queuedActions.length === 0 ? (
            <div className="py-8 text-center">
              <ShieldCheck className="mx-auto h-6 w-6 text-[#5EEAD4]" aria-hidden="true" />
              <p className="mt-2 text-xs text-[#D4D4D8]">
                All sample actions have been recorded in the ledger.
              </p>
              <p className="mt-1 text-[11px] text-[#A1A1AA]">
                Click 1-Click Undo on any ledger row to restore it.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {state.queuedActions.map(action => {
                const withinCap = action.amountCents <= capCents
                return (
                  <li
                    key={action.id}
                    className="rounded-xl border border-white/[0.11] bg-white/[0.03] p-3 transition hover:border-white/20 hover:bg-white/[0.05]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F8FAFC]">{action.label}</p>
                        <p className="mt-0.5 text-[11px] text-[#A1A1AA]">{action.counterparty}</p>
                      </div>
                      <span className="os-kpi shrink-0 text-xs font-bold text-[#F8FAFC]">
                        {formatExactCents(action.amountCents)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#D4D4D8]">
                      {action.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] ${
                          withinCap
                            ? 'os-pill-teal'
                            : 'os-pill-amber'
                        }`}
                      >
                        {withinCap ? 'Within Cap' : 'Exceeds Cap'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setState(prev => runQueuedAction(prev, action.id))}
                        className="os-cta-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Run Queued Action</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Immutable Action Ledger */}
        <div className="os-well min-w-0 overflow-hidden rounded-xl lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.04] px-4 py-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8FAFC]">
              Immutable Action Ledger
            </span>
            <span className="font-mono text-[10px] text-[#A1A1AA] tabular-nums">
              {state.ledger.length} {state.ledger.length === 1 ? 'entry' : 'entries'} · append-only
            </span>
          </div>

          {state.ledger.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-[#D4D4D8]">No actions recorded yet.</p>
              <p className="mt-1 text-[11px] text-[#A1A1AA]">
                Click &ldquo;Run Queued Action&rdquo; to append a timestamped entry with cap-check
                status and a 1-Click Undo rollback button.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {state.ledger.map(entry => {
                const outcome = outcomeMeta(entry.executionOutcome)
                const isRolledBack = entry.status === 'rolled_back'
                return (
                  <div
                    key={entry.entryId}
                    className={`flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                      isRolledBack ? 'bg-white/[0.02] opacity-80' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                          {formatClock(entry.timestamp)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.06em] ${outcome.className}`}
                        >
                          {outcome.label}
                        </span>
                        <span
                          className={`font-mono text-[9.5px] uppercase tracking-[0.06em] ${
                            entry.capStatus === 'within_cap'
                              ? 'text-[#5EEAD4]'
                              : 'text-[#FDE68A]'
                          }`}
                        >
                          {entry.capStatus === 'within_cap' ? 'Cap Pass' : 'Over Cap'}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-xs font-semibold ${
                          isRolledBack ? 'line-through text-[#A1A1AA]' : 'text-[#F8FAFC]'
                        }`}
                      >
                        {entry.label}
                      </p>
                      <p className="os-kpi mt-0.5 text-[10px] text-[#A1A1AA]">
                        {entry.counterparty} · {formatExactCents(entry.amountCents)} · Cap{' '}
                        {formatExactCents(entry.capCents)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isRolledBack ? (
                        <span className="os-well inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#D4D4D8]">
                          Rolled Back {entry.rolledBackAt ? formatClock(entry.rolledBackAt) : ''}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setState(prev => undoLedgerEntry(prev, entry.entryId))}
                          className="os-well inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#F8FAFC] transition hover:border-[#F97316]/60 hover:text-[#FDBA74]"
                        >
                          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>1-Click Undo</span>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
