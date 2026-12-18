import React, { useCallback, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Mic,
  Radar,
  ShieldCheck,
  StickyNote,
  Undo2,
  Wrench,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { Eyebrow, SignalMeter, TacticalPanel } from '../../components/ui/tactical'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const TABS = [
  { id: 'radar', label: 'Leak Radar', Icon: Radar },
  { id: 'ledger', label: 'Agent Ledger', Icon: ClipboardCheck },
  { id: 'field', label: 'Field Co-Pilot', Icon: Camera },
] as const

type HeroTab = (typeof TABS)[number]['id']

interface LeakItem {
  id: string
  rank: number
  category: string
  amountCents: number
  reference: string
  customer: string
  why: string
  next: string
}

const LEAK_ITEMS: readonly LeakItem[] = [
  {
    id: 'est-2041',
    rank: 1,
    category: 'Unbilled Accepted Quote',
    amountCents: 485_000,
    reference: 'EST-2041',
    customer: 'Harborview Medical Suites',
    why: 'Accepted 34 days ago · 0 matching invoice rows · open balance still $4,850.00',
    next: 'Bill the accepted quote, then stage the payment link for approval.',
  },
  {
    id: 'est-2010',
    rank: 2,
    category: 'Unbilled Accepted Quote',
    amountCents: 312_000,
    reference: 'EST-2010',
    customer: 'Oak Street Bakery',
    why: 'Signed estimate with no invoice reference match in the export',
    next: 'Convert to an invoice draft and confirm the deposit already collected.',
  },
  {
    id: 'inv-3188',
    rank: 3,
    category: 'Overdue Receivable',
    amountCents: 245_000,
    reference: 'INV-3188',
    customer: 'Mercer Family Dental',
    why: 'Open balance 22 days past the due date · no payment recorded',
    next: 'Stage a consent-gated collection reminder with a Stripe payment link.',
  },
  {
    id: 'est-1988',
    rank: 4,
    category: 'Unbilled Accepted Quote',
    amountCents: 189_000,
    reference: 'EST-1988',
    customer: 'Valley Forge Logistics',
    why: 'Approved change order absorbed into the quote · never invoiced',
    next: 'Split the change order into its own line and stage for approval.',
  },
]

const TOTAL_FLAGGED_CENTS = LEAK_ITEMS.reduce((sum, item) => sum + item.amountCents, 0)

type LedgerState = 'pending' | 'approved' | 'undone'
type RecoveryState = 'pending' | 'approved' | 'undone'

const LEDGER_AMOUNT_CENTS = 245_000
const LEDGER_DRAFT =
  'Hi Mercer Family Dental, invoice INV-3188 for $2,450.00 is 22 days past due. Reply here and I will resend the secure payment link.'

const RAW_BACK_OFFICE = [
  'from: dispatch@oakwooddental · re: rtu-2 cap thing · [IMG_4471.heic]',
  'INV1884,paid?,1180.00,,Mercer (dup?)',
  'Q204 harborview signed 4850 ! invoice??',
  'TXT 555-0142: “cap blew at oakwood, add 60a disco + whip”',
] as const

const RECOVERY_ROWS = [
  { id: 'inv-3188', ref: 'INV-3188', party: 'Mercer Family Dental', amount: '$2,450.00' },
  { id: 'dup-1884', ref: 'DUP-1884', party: 'Duplicate vendor charge', amount: '$1,180.00' },
  { id: 'q-204', ref: 'Q-204', party: 'Harborview signed quote', amount: '$4,850.00' },
] as const

type RecoveryRow = (typeof RECOVERY_ROWS)[number]

/**
 * Tactile Before/After switch: raw contractor inbox + CSV noise snaps into
 * auditable recovery lines with working inline Approve / 1-Click Undo.
 */
function ConvergenceDeck(): React.ReactElement {
  const [mode, setMode] = useState<'before' | 'after'>('before')
  const [states, setStates] = useState<Record<string, RecoveryState>>({})
  const [trail, setTrail] = useState<string[]>([])

  const apply = (row: RecoveryRow, next: RecoveryState, message: string): void => {
    setStates(previous => ({ ...previous, [row.id]: next }))
    setTrail(previous => [message, ...previous].slice(0, 2))
  }

  const stateFor = (id: string): RecoveryState => states[id] ?? 'pending'

  return (
    <div className="mb-3 rounded-xl border border-slate-700/60 bg-[#0B1220]/80 p-2.5">
      <div
        role="group"
        aria-label="Back office convergence mode"
        className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900/80 p-1"
      >
        <button
          type="button"
          aria-pressed={mode === 'before'}
          onClick={() => setMode('before')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition active:scale-[0.98] ${
            mode === 'before'
              ? 'bg-slate-700 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${mode === 'before' ? 'bg-amber-400' : 'bg-slate-600'}`}
          />
          Before: Raw Back Office
        </button>
        <button
          type="button"
          aria-pressed={mode === 'after'}
          onClick={() => setMode('after')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition active:scale-[0.98] ${
            mode === 'after'
              ? 'bg-[#F97316] text-[#0B1220] shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${mode === 'after' ? 'bg-[#0B1220]' : 'bg-slate-600'}`}
          />
          After: Loose Ends OS Active
        </button>
      </div>

      {mode === 'before' ? (
        <ul className="mt-2 space-y-1 font-mono text-[10.5px] leading-snug">
          {RAW_BACK_OFFICE.map(row => (
            <li
              key={row}
              className="flex items-start gap-1.5 rounded-md border border-slate-700/50 bg-slate-900/50 px-2 py-1.5 text-slate-400"
            >
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
              <span className="min-w-0 break-all">{row}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {RECOVERY_ROWS.map(row => {
            const state = stateFor(row.id)
            return (
              <li
                key={row.id}
                className="rounded-md border border-[#F97316]/25 bg-[#F97316]/[0.06] px-2 py-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span className="text-[11px] font-bold text-white">
                    {row.ref} · {row.party}
                  </span>
                  <span className="text-[11px] font-bold text-[#FFB089] tabular-nums">
                    {row.amount}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {state === 'pending' ? (
                    <button
                      type="button"
                      onClick={() => apply(row, 'approved', `Approved ${row.ref} · ${row.amount} queued`)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-400/25"
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Approve
                    </button>
                  ) : null}
                  {state === 'approved' ? (
                    <button
                      type="button"
                      onClick={() => apply(row, 'undone', `1-Click Undo ${row.ref} · snapshot restored`)}
                      className="inline-flex items-center gap-1 rounded border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FFB089] transition hover:bg-[#F97316]/25"
                    >
                      <Undo2 className="h-3 w-3" aria-hidden="true" />
                      1-Click Undo
                    </button>
                  ) : null}
                  {state === 'undone' ? (
                    <button
                      type="button"
                      onClick={() => apply(row, 'pending', `Restored ${row.ref} to owner review`)}
                      className="inline-flex items-center gap-1 rounded border border-slate-600 bg-slate-800/70 px-2 py-0.5 text-[10px] font-bold text-slate-200 transition hover:bg-slate-700"
                    >
                      <Undo2 className="h-3 w-3" aria-hidden="true" />
                      Restore
                    </button>
                  ) : null}
                  <span
                    className={`tac-chip ${
                      state === 'approved'
                        ? 'tac-chip-emerald'
                        : state === 'undone'
                          ? ''
                          : 'tac-chip-amber'
                    }`}
                  >
                    {state === 'approved'
                      ? 'Approved · logged'
                      : state === 'undone'
                        ? 'Reversed'
                        : 'Needs owner'}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-2 min-h-[14px] font-mono text-[10px] text-slate-500" aria-live="polite">
        {trail[0] ?? 'Every line stays reversible until the owner clears it.'}
      </p>
    </div>
  )
}

function LeakRadarPreview(): React.ReactElement {
  const [selectedId, setSelectedId] = useState<string>(LEAK_ITEMS[0].id)
  const selected = LEAK_ITEMS.find(item => item.id === selectedId) ?? LEAK_ITEMS[0]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Eyebrow>SAMPLE · BROWSER-LOCAL CSV</Eyebrow>
          <p className="mt-1 text-2xl font-bold tracking-tight text-white tabular-nums">
            {usd.format(TOTAL_FLAGGED_CENTS / 100)}
          </p>
          <p className="text-[11px] text-slate-400">flagged across 4 sample leaks</p>
        </div>
        <span className="tac-chip tac-chip-emerald">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Read-only
        </span>
      </div>

      <ul className="space-y-1.5">
        {LEAK_ITEMS.map(item => {
          const active = item.id === selectedId
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                aria-pressed={active}
                className={`flex w-full items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-[#F97316]/45 bg-[#F97316]/10'
                    : 'border-slate-700/60 bg-slate-900/40 hover:border-slate-500/70 hover:bg-slate-800/50'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-[10px] font-bold text-slate-500 tabular-nums">
                    #{item.rank}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold leading-snug text-slate-200">
                      {item.category}
                    </span>
                    <span className="block truncate text-[10px] leading-snug text-slate-500">
                      {item.reference} · {item.customer}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold text-slate-100 tabular-nums">
                  {usd.format(item.amountCents / 100)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="rounded-lg border border-[#F97316]/25 bg-[#F97316]/[0.06] px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFB089]">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Why #{selected.rank} was flagged
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{selected.why}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          <span className="font-semibold text-slate-200">Next safe step:</span> {selected.next}
        </p>
      </div>
    </div>
  )
}

function AgentLedgerPreview(): React.ReactElement {
  const [state, setState] = useState<LedgerState>('pending')

  const status = useMemo(() => {
    if (state === 'approved') {
      return { label: 'EXECUTED · LOGGED', className: 'tac-chip tac-chip-emerald' }
    }
    if (state === 'undone') {
      return { label: 'REVERSED', className: 'tac-chip' }
    }
    return { label: 'PENDING APPROVAL', className: 'tac-chip tac-chip-amber' }
  }, [state])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>AGENT LEDGER · HUMAN IN THE LOOP</Eyebrow>
        <span className={status.className}>{status.label}</span>
      </div>

      <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white">Overdue follow-up · INV-3188</p>
            <p className="text-[10px] text-slate-400">Mercer Family Dental · 22 days past due</p>
          </div>
          <p className="shrink-0 text-sm font-bold text-[#FFB089] tabular-nums">
            {usd.format(LEDGER_AMOUNT_CENTS / 100)}
          </p>
        </div>
        <p className="mt-2 rounded-md border border-slate-700/60 bg-[#0B1220] px-2.5 py-2 text-[11px] leading-relaxed text-slate-300">
          {LEDGER_DRAFT}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {state === 'pending' ? (
            <button
              type="button"
              onClick={() => setState('approved')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-400/25"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Approve
            </button>
          ) : null}

          {state === 'approved' ? (
            <button
              type="button"
              onClick={() => setState('undone')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#F97316]/45 bg-[#F97316]/15 px-3 py-1.5 text-[11px] font-bold text-[#FFB089] transition hover:bg-[#F97316]/25"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              1-Click Undo
            </button>
          ) : null}

          {state === 'undone' ? (
            <button
              type="button"
              onClick={() => setState('pending')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800/70 px-3 py-1.5 text-[11px] font-bold text-slate-200 transition hover:bg-slate-700"
            >
              Restore draft
            </button>
          ) : null}

          <span className="inline-flex items-center text-[10px] leading-snug text-slate-500">
            Preview only · no email sent
          </span>
        </div>
      </div>

      <ol className="space-y-1.5" aria-live="polite">
        <li className="flex items-center gap-2 text-[10px] text-slate-400">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
          Staged follow-up draft · waiting for owner approval
        </li>
        {state === 'approved' ? (
          <li className="flex items-center gap-2 text-[10px] text-emerald-300">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            Approved by owner · queued in this preview, not sent
          </li>
        ) : null}
        {state === 'undone' ? (
          <li className="flex items-center gap-2 text-[10px] text-[#FFB089]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" aria-hidden="true" />
            1-Click Undo · before/after snapshot restored
          </li>
        ) : null}
      </ol>
    </div>
  )
}

function FieldCopilotPreview(): React.ReactElement {
  const { navigate } = useAppRouter()

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>FIELD CO-PILOT · GEMINI-LIVE-DUPLEX-1</Eyebrow>
        <span className="tac-chip tac-chip-orange">1 FPS vision</span>
      </div>

      <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-slate-700/70 bg-[#060B14]">
        <div className="tac-blueprint-grid absolute inset-0 opacity-70" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(249,115,22,0.10),transparent_55%)]"
        />
        <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-1.5 bg-gradient-to-b from-black/80 to-transparent px-2.5 py-2">
          <span className="tac-chip">Rear cam</span>
          <span className="tac-chip tac-chip-emerald">
            <SignalMeter bars={8} active={6} className="mr-0.5" />
            Live
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-2.5 pb-2.5 pt-8 text-[10.5px] leading-snug">
          <p>
            <span className="mr-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FFB089]">You</span>
            <span className="text-slate-100">The disconnect is scorched and the whip insulation is cracked.</span>
          </p>
          <p>
            <span className="mr-1 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300">Co-Pilot</span>
            <span className="text-emerald-50">
              I can see the scorching. Staging a 60A disconnect and a 6 ft whip for your approval.
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className="tac-chip">
          <Wrench className="h-3 w-3" aria-hidden="true" />
          60A disconnect · $148
        </span>
        <span className="tac-chip">
          <StickyNote className="h-3 w-3" aria-hidden="true" />
          Field note · cracked pad
        </span>
        <span className="tac-chip tac-chip-amber">Pending approval</span>
      </div>

      <button
        type="button"
        onClick={() => navigate('/field-copilot')}
        className="exec-btn-primary w-full !text-xs"
      >
        <Camera className="h-4 w-4" aria-hidden="true" />
        Launch Field Co-Pilot
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <p className="text-[10px] leading-relaxed text-slate-500">
        Full-duplex voice with barge-in, 1 FPS camera frames, and a staged field queue. Nothing is
        emailed, texted, or written to QuickBooks without human approval.
      </p>
    </div>
  )
}

/**
 * Three-tab interactive hero preview: leak radar, human-approved agent ledger,
 * and the live field co-pilot. All data is sample data held in local state.
 */
export function HeroCommandCenter(): React.ReactElement {
  const [tab, setTab] = useState<HeroTab>('radar')

  const handleTabKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    )
    const current = buttons.findIndex(button => button.getAttribute('aria-selected') === 'true')
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (current + delta + buttons.length) % buttons.length
    buttons[nextIndex]?.focus()
    const nextId = buttons[nextIndex]?.dataset.tab
    if (nextId === 'radar' || nextId === 'ledger' || nextId === 'field') setTab(nextId)
  }, [])

  return (
    <TacticalPanel
      className="w-full border-[#F97316]/65 p-3.5 shadow-[0_0_24px_rgba(249,115,22,0.12)] sm:p-4"
      spotlight
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <Eyebrow className="tac-eyebrow-lg">INTERACTIVE COMMAND CENTER</Eyebrow>
        <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          Sample data
        </span>
      </div>

      <ConvergenceDeck />

      <div
        role="tablist"
        aria-label="Hero command center preview"
        onKeyDown={handleTabKeyDown}
        className="grid grid-cols-3 gap-1 rounded-xl border border-slate-700/60 bg-[#0B1220]/80 p-1"
      >
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`hero-tab-${id}`}
            data-tab={id}
            aria-selected={tab === id}
            aria-controls={`hero-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            className="tac-tab"
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div
        id={`hero-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`hero-tab-${tab}`}
        tabIndex={0}
        className="mt-3 min-h-[340px] rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60 sm:min-h-[360px]"
      >
        {tab === 'radar' ? <LeakRadarPreview /> : null}
        {tab === 'ledger' ? <AgentLedgerPreview /> : null}
        {tab === 'field' ? <FieldCopilotPreview /> : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-700/50 pt-2.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-500">
          <Mic className="h-3 w-3" aria-hidden="true" />
          Full-duplex · barge-in ready
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-600">
          Human approval on every write
        </span>
      </div>
    </TacticalPanel>
  )
}
