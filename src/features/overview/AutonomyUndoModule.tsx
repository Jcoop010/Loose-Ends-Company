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
        className: 'border-slate-500/40 bg-slate-500/15 text-slate-200',
      }
    case 'approved_one_tap':
      return {
        label: 'Executed (1-Tap)',
        className: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
      }
    case 'auto_executed':
      return {
        label: 'Auto-Executed',
        className: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]',
      }
    case 'held_over_cap':
      return {
        label: 'Held Over Cap',
        className: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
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
    <article className="overview-print-card rounded-2xl border border-[#1F2F4A] bg-[#0E1729]/95 p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[#1F2F4A] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F97316]">
            Module B · Governance &amp; Reversibility
          </p>
          <h3 className="mt-1 text-lg font-semibold text-white sm:text-xl">
            Controlled Autonomy Dial &amp; 1-Click Undo
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-slate-300">
            Dial execution authority from manual staging to full auto under your dollar cap. Every
            action appends to an immutable ledger with instant 1-Click Undo rollback.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3 self-start rounded-xl border border-[#1F2F4A] bg-[#070D19] px-3 py-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
              Committed Total
            </p>
            <p className="font-mono text-sm font-bold text-white tabular-nums">
              {formatExactCents(state.committedTotalCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setState(resetAutonomyState())}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1F2F4A] bg-[#0E1729] px-2.5 text-[11px] font-semibold text-slate-200 transition hover:border-[#38BDF8]/50 hover:text-white"
            aria-label="Reset Autonomy Simulator"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Controls: Autonomy Dial + Dollar Cap Slider */}
      <div className="mt-5 grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#1F2F4A] bg-[#070D19] p-4 lg:col-span-7">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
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
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                    isSelected
                      ? 'border-[#F97316] bg-[#EA580C]/18 text-white'
                      : 'border-[#1F2F4A] bg-[#0E1729] text-slate-300 hover:border-[#38BDF8]/50 hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              )
            })}
          </div>
          <p className="mt-2.5 text-xs text-slate-400">{activeModeMeta.description}</p>
        </div>

        <div className="rounded-xl border border-[#1F2F4A] bg-[#070D19] p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="overview-autonomy-cap"
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"
            >
              Auto-Execution Dollar Cap
            </label>
            <span className="font-mono text-base font-bold text-[#38BDF8] tabular-nums">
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
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#132038] accent-[#F97316]"
          />
          <div className="relative mt-1.5 h-4 font-mono text-[10px] text-slate-500 tabular-nums">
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
        <div className="min-w-0 rounded-xl border border-[#1F2F4A] bg-[#070D19] p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#1F2F4A] pb-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">
              Pending Operational Queue
            </span>
            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
              {state.queuedActions.length} queued
            </span>
          </div>

          {state.queuedActions.length === 0 ? (
            <div className="py-8 text-center">
              <ShieldCheck className="mx-auto h-6 w-6 text-emerald-400" aria-hidden="true" />
              <p className="mt-2 text-xs text-slate-300">
                All sample actions have been recorded in the ledger.
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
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
                    className="rounded-xl border border-[#1F2F4A] bg-[#0E1729] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{action.label}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{action.counterparty}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-white tabular-nums">
                        {formatExactCents(action.amountCents)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {action.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] ${
                          withinCap
                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                            : 'border-amber-400/35 bg-amber-500/12 text-amber-300'
                        }`}
                      >
                        {withinCap ? 'Within Cap' : 'Exceeds Cap'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setState(prev => runQueuedAction(prev, action.id))}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#EA580C] bg-[#EA580C] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#F97316]"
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
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#1F2F4A] bg-[#070D19] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#1F2F4A] bg-[#132038]/60 px-4 py-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-200">
              Immutable Action Ledger
            </span>
            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
              {state.ledger.length} {state.ledger.length === 1 ? 'entry' : 'entries'} · append-only
            </span>
          </div>

          {state.ledger.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-slate-300">No actions recorded yet.</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Click &ldquo;Run Queued Action&rdquo; to append a timestamped entry with cap-check
                status and a 1-Click Undo rollback button.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#1F2F4A]/80">
              {state.ledger.map(entry => {
                const outcome = outcomeMeta(entry.executionOutcome)
                const isRolledBack = entry.status === 'rolled_back'
                return (
                  <div
                    key={entry.entryId}
                    className={`flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                      isRolledBack ? 'bg-[#0E1729]/45 opacity-80' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {formatClock(entry.timestamp)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.06em] ${outcome.className}`}
                        >
                          {outcome.label}
                        </span>
                        <span
                          className={`font-mono text-[9.5px] uppercase tracking-[0.06em] ${
                            entry.capStatus === 'within_cap'
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {entry.capStatus === 'within_cap' ? 'Cap Pass' : 'Over Cap'}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-xs font-semibold ${
                          isRolledBack ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        {entry.label}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {entry.counterparty} · {formatExactCents(entry.amountCents)} · Cap{' '}
                        {formatExactCents(entry.capCents)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isRolledBack ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-600/50 bg-[#132038] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-300">
                          Rolled Back {entry.rolledBackAt ? formatClock(entry.rolledBackAt) : ''}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setState(prev => undoLedgerEntry(prev, entry.entryId))}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-3 py-1.5 text-[11px] font-semibold text-[#7DD3FC] transition hover:bg-[#38BDF8]/20 hover:text-white"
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
