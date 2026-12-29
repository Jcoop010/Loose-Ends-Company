import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  Mic,
  Radar,
  ShieldCheck,
  StickyNote,
  Undo2,
  Wrench,
} from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import { Eyebrow, SignalMeter, TacticalPanel } from '../../components/ui/tactical'
import { analyzeShadowCsv } from '../../lib/autonomousOs/shadowEngine'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const TABS = [
  { id: 'radar', label: 'Leak Radar', Icon: Radar },
  { id: 'ledger', label: 'Agent Ledger', Icon: ClipboardCheck },
  { id: 'field', label: 'Field Co-Pilot', Icon: Camera },
] as const

type HeroTab = (typeof TABS)[number]['id']
type PersonaId = 'hvac' | 'construction' | 'cpa'

interface RecoveryItem {
  id: string
  title: string
  amount: number
}

interface Persona {
  id: PersonaId
  label: string
  short: string
  rate: number
  items: readonly RecoveryItem[]
}

const PERSONAS: readonly Persona[] = [
  {
    id: 'hvac',
    label: 'HVAC & Plumbing',
    short: 'HVAC',
    rate: 199,
    items: [
      { id: 'jobber-install', title: 'Jobber completed install never invoiced in QBO', amount: 4850 },
      { id: 'copper-parts', title: 'Unbilled copper / compressor parts', amount: 1420 },
      { id: 'stale-maintenance', title: 'Stale signed maintenance estimate', amount: 2640 },
      { id: 'commercial-bill', title: 'Overdue commercial service bill', amount: 3400 },
    ],
  },
  {
    id: 'construction',
    label: 'Commercial Construction',
    short: 'Commercial',
    rate: 199,
    items: [
      { id: 'co-14', title: 'Signed Change Order #14 missing from pay app', amount: 8400 },
      { id: 'excavator', title: 'Unbilled excavator haul & mobilization', amount: 2150 },
      { id: 'concrete-dup', title: 'Duplicate subcontractor concrete bill', amount: 3180 },
      { id: 'punch-holdback', title: 'Completed punch-list holdback unbilled', amount: 4900 },
    ],
  },
  {
    id: 'cpa',
    label: 'CPA / Bookkeeper',
    short: 'CPA',
    rate: 499,
    items: [
      { id: 'wip', title: '3 contractor files · unbilled completed WIP', amount: 19200 },
      { id: 'qbo-dup', title: 'Duplicate vendor bills across QBO closes', amount: 4350 },
      { id: 'deposits', title: 'Unmatched Jobber-to-QBO deposits', amount: 6120 },
      { id: 'ar-60', title: 'Stale 60+ day AR across 2 shops', amount: 8900 },
    ],
  },
]

type RecoveryState = 'pending' | 'approved' | 'undone'

const PERSONA_TABS_ID = 'hero-persona-tabs'
const personaPanelId = (id: PersonaId) => `hero-persona-panel-${id}`

/** Persona switcher + leak rows with working Approve / 1-Click Undo + payback math. */
function PersonaDeck({
  persona,
  onPersonaChange,
  onApprove,
}: {
  persona: Persona
  onPersonaChange: (id: PersonaId) => void
  onApprove: () => void
}): React.ReactElement {
  const [states, setStates] = useState<Record<string, RecoveryState>>({})
  const [trail, setTrail] = useState<string[]>([])

  const recovered = persona.items.reduce(
    (sum, item) => (states[`${persona.id}:${item.id}`] === 'approved' ? sum + item.amount : sum),
    0,
  )
  const paybackMonths = Math.floor(recovered / persona.rate)

  const apply = (item: RecoveryItem, next: RecoveryState, message: string): void => {
    setStates(previous => ({ ...previous, [`${persona.id}:${item.id}`]: next }))
    setTrail(previous => [message, ...previous].slice(0, 2))
    if (next === 'approved') onApprove()
  }

  return (
    <div className="mb-3 min-w-0 max-w-full rounded-xl border border-slate-700/60 bg-[#0B1220]/80 p-2.5">
      <div
        id={PERSONA_TABS_ID}
        role="tablist"
        aria-label="Choose your trade"
        className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900/80 p-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1.05fr)]"
      >
        {PERSONAS.map(option => {
          const active = option.id === persona.id
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={personaPanelId(option.id)}
              onClick={() => onPersonaChange(option.id)}
              className={`min-w-0 truncate rounded-md px-1.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition active:scale-[0.98] sm:overflow-visible sm:text-clip sm:px-2 sm:text-xs ${
                active ? 'bg-[#F97316] text-[#0B1220] shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="hidden sm:inline">{option.label}</span>
              <span className="sm:hidden">{option.short}</span>
            </button>
          )
        })}
      </div>

      <div
        id={personaPanelId(persona.id)}
        role="tabpanel"
        aria-labelledby={PERSONA_TABS_ID}
        className="mt-2"
      >
        <ul className="space-y-1.5">
          {persona.items.map(item => {
            const state = states[`${persona.id}:${item.id}`] ?? 'pending'
            return (
              <li
                key={item.id}
                className="rounded-md border border-[#F97316]/25 bg-[#F97316]/[0.06] px-2 py-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span className="min-w-0 text-[11px] font-semibold leading-snug text-slate-200">
                    {item.title}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-[#FFB089] tabular-nums">
                    {usd.format(item.amount)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {state === 'pending' ? (
                    <button
                      type="button"
                      onClick={() =>
                        apply(
                          item,
                          'approved',
                          `Approved ${item.title} · ${usd.format(item.amount)} queued`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-400/25"
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Approve
                    </button>
                  ) : null}
                  {state === 'approved' ? (
                    <button
                      type="button"
                      onClick={() =>
                        apply(
                          item,
                          'undone',
                          `1-Click Undo ${item.title} · snapshot restored`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FFB089] transition hover:bg-[#F97316]/25"
                    >
                      <Undo2 className="h-3 w-3" aria-hidden="true" />
                      1-Click Undo
                    </button>
                  ) : null}
                  {state === 'undone' ? (
                    <button
                      type="button"
                      onClick={() => apply(item, 'pending', 'Restored to owner review')}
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
                      ? 'APPROVED · LOGGED'
                      : state === 'undone'
                        ? 'REVERSED'
                        : 'Needs owner'}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-2.5 py-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
              Recovered Cash
            </p>
            <p
              key={recovered}
              className="hero-recovered-pop text-lg font-black text-white tabular-nums"
            >
              {usd.format(recovered)}
            </p>
          </div>
          <span className={`tac-chip max-w-full whitespace-normal text-left sm:whitespace-nowrap ${paybackMonths > 0 ? 'tac-chip-orange' : ''}`}>
            {paybackMonths > 0
              ? `1 click = ${paybackMonths} months of Loose Ends OS paid for`
              : `$${persona.rate}/mo · unlimited seats`}
          </span>
        </div>

        <p className="mt-1.5 min-h-[14px] font-mono text-[10px] text-slate-500" aria-live="polite">
          {trail[0] ?? 'Every line stays reversible until the owner clears it.'}
        </p>
      </div>
    </div>
  )
}

function LeakRadarPreview({ persona }: { persona: Persona }): React.ReactElement {
  const [selectedId, setSelectedId] = useState<string>(persona.items[0].id)
  const selected = persona.items.find(item => item.id === selectedId) ?? persona.items[0]
  const totalCents = persona.items.reduce((sum, item) => sum + item.amount * 100, 0)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Eyebrow>SAMPLE · {persona.label.toUpperCase()}</Eyebrow>
          <p className="mt-1 text-2xl font-bold tracking-tight text-white tabular-nums">
            {usd.format(totalCents / 100)}
          </p>
          <p className="text-[11px] text-slate-400">flagged across 4 sample leaks</p>
        </div>
        <span className="tac-chip tac-chip-emerald">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Read-only
        </span>
      </div>

      <ul className="space-y-1.5">
        {persona.items.map((item, index) => {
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
                    #{index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold leading-snug text-slate-200">
                      {item.title}
                    </span>
                    <span className="block truncate text-[10px] leading-snug text-slate-500">
                      Matched from your export · 0 invoice rows reference it
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold text-slate-100 tabular-nums">
                  {usd.format(item.amount)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="rounded-lg border border-[#F97316]/25 bg-[#F97316]/[0.06] px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFB089]">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Why this was flagged
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
          {selected.title} appears in your ledger with no matching invoice or payment reference.
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          <span className="font-semibold text-slate-200">Next safe step:</span> Stage the invoice or
          reminder; the owner approves before anything reaches a customer.
        </p>
      </div>
    </div>
  )
}

type LedgerState = 'pending' | 'approved' | 'undone'

const LEDGER_AMOUNT_CENTS = 245_000
const LEDGER_DRAFT =
  'Hi Mercer Family Dental, invoice INV-3188 for $2,450.00 is 22 days past due. Reply here and I will resend the secure payment link.'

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

/** Inline CSV drop strip: parses locally, never uploads, links to the full check. */
function CsvDropStrip(): React.ReactElement {
  const { navigate } = useAppRouter()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [result, setResult] = useState<{ name: string; findings: number; totalCents: number } | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File | null | undefined): Promise<void> => {
    if (!file) return
    if (!/\.csv$/i.test(file.name)) {
      setError('Choose a .csv export from QuickBooks, Jobber, or your bank.')
      setResult(null)
      return
    }
    try {
      const text = await file.text()
      const analysis = analyzeShadowCsv(text, { fileName: file.name })
      setResult({
        name: file.name,
        findings: analysis.findings.length,
        totalCents: analysis.total_leak_cents,
      })
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that CSV.')
      setResult(null)
    }
  }

  return (
    <div
      onDragOver={event => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        event.preventDefault()
        setDragging(false)
        void handleFile(event.dataTransfer.files?.[0])
      }}
      className={`mt-3 min-w-0 max-w-full rounded-xl border border-dashed px-3 py-2.5 text-[11px] transition ${
        dragging
          ? 'border-[#F97316] bg-[#F97316]/10'
          : 'border-slate-600 bg-slate-900/50 hover:border-[#F97316]/50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex items-center gap-1.5 text-slate-300">
          <FileUp className="h-3.5 w-3.5 shrink-0 text-[#FF9F7A]" aria-hidden="true" />
          Or drop your own QuickBooks / Jobber CSV here — runs 100% in your browser, zero login
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded border border-slate-600 bg-slate-800/80 px-2 py-0.5 font-semibold text-slate-200 transition hover:border-[#F97316]/60 hover:text-white"
          >
            Choose CSV
          </button>
          <button
            type="button"
            onClick={() => navigate('/check')}
            className="inline-flex items-center gap-1 rounded border border-[#F97316]/40 bg-[#F97316]/10 px-2 py-0.5 font-semibold text-[#FFB089] transition hover:bg-[#F97316]/20 hover:text-white"
          >
            Open full check
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Drop or choose a CSV to check locally"
        className="sr-only"
        onChange={event => {
          void handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      {result ? (
        <p className="mt-1.5 font-mono text-emerald-300">
          {result.name} · {result.findings} finding(s) · {usd.format(result.totalCents / 100)}{' '}
          flagged · nothing uploaded
        </p>
      ) : null}
      {error ? <p className="mt-1.5 font-mono text-rose-300">{error}</p> : null}
    </div>
  )
}

/**
 * Interactive hero preview: persona-driven recovery deck, leak radar, human-
 * approved agent ledger, and the live field co-pilot. All data is sample data
 * held in local state.
 */
export function HeroCommandCenter({
  onApproveLeak,
}: {
  onApproveLeak?: () => void
}): React.ReactElement {
  const [tab, setTab] = useState<HeroTab>('radar')
  const [personaId, setPersonaId] = useState<PersonaId>('hvac')
  const persona = PERSONAS.find(option => option.id === personaId) ?? PERSONAS[0]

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
    <TacticalPanel className="w-full min-w-0 max-w-full border-[#F97316]/65 p-3.5 shadow-[0_0_24px_rgba(249,115,22,0.12)] sm:p-4" spotlight>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Eyebrow className="tac-eyebrow-lg">INTERACTIVE COMMAND CENTER</Eyebrow>
        <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          Sample data
        </span>
      </div>

      <PersonaDeck
        persona={persona}
        onPersonaChange={setPersonaId}
        onApprove={() => onApproveLeak?.()}
      />

      <div
        role="tablist"
        aria-label="Hero command center preview"
        onKeyDown={handleTabKeyDown}
        className="grid w-full min-w-0 grid-cols-3 gap-1 rounded-xl border border-slate-700/60 bg-[#0B1220]/80 p-1"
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
            className="tac-tab min-w-0 max-w-full"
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
        className="mt-3 min-h-[340px] min-w-0 max-w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60 sm:min-h-[360px]"
      >
        {tab === 'radar' ? <LeakRadarPreview persona={persona} /> : null}
        {tab === 'ledger' ? <AgentLedgerPreview /> : null}
        {tab === 'field' ? <FieldCopilotPreview /> : null}
      </div>

      <CsvDropStrip />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-700/50 pt-2.5">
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
