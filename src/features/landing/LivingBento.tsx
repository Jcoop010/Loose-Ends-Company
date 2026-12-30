import React from 'react'
import {
  ArrowLeftRight,
  CheckCircle2,
  FileSignature,
  LayoutDashboard,
  Lock,
  Mic,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'

/**
 * Landing-page bento choreography.
 *
 * Every band sits on the deep Loose Ends navy canvas. Cards are elevated navy
 * with crisp burnt-orange outlines so each box separates cleanly from the
 * background, and copy stays white / light slate for 7:1+ contrast.
 *
 * Motion is compositor-only (transform / opacity), triggered on hover or
 * focus-within, and disabled under `prefers-reduced-motion`.
 */

const CARD =
  'os-box os-box-interactive group relative flex flex-col overflow-hidden rounded-2xl p-5 motion-reduce:hover:translate-y-0 motion-reduce:focus-within:translate-y-0'

const EYEBROW =
  'inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FDBA74]'
const TITLE = 'mt-2 text-sm font-bold text-white'
const BODY = 'mt-1 text-xs leading-relaxed text-[#D4D4D8]'
const META = 'font-mono text-xs font-semibold text-[#A1A1AA]'
const INNER = 'os-well rounded-xl'

function LeakRadarCard(): React.ReactElement {
  const rows = [
    { ref: 'INV-3188', party: 'Mercer Family Dental', amount: '$2,450.00', state: 'Overdue · 22d' },
    { ref: 'JOB-4471', party: 'Oakwood Dental · RTU-2', amount: '$1,180.00', state: 'Completed · unbilled' },
    { ref: 'QTE-2041', party: 'Whitaker Residence', amount: '$6,450.00', state: 'Signed · not invoiced' },
  ]
  return (
    <article className={`${CARD} sm:col-span-2`} aria-label="Leak Radar micro-demo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={EYEBROW}>
          <ScanIcon />
          Leak Radar
        </span>
        <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 font-mono text-xs font-semibold text-[#CBD5E1]">
          read-only scan
        </span>
      </div>
      <h3 className={TITLE}>Unbilled work finds itself.</h3>
      <p className={BODY}>
        Completed jobs, signed quotes, and open invoices are matched before anything is billed.
      </p>

      <div className={`relative mt-4 overflow-hidden ${INNER}`}>
        <span
          aria-hidden="true"
          className="bento-live pointer-events-none absolute inset-x-0 top-0 z-10 h-12 -translate-y-full bg-gradient-to-b from-transparent via-[#F97316]/30 to-transparent opacity-0 group-hover:animate-[bento-scan_1.8s_ease-in-out_infinite] group-hover:opacity-100"
        />
        <ul className="divide-y divide-white/10">
          {rows.map((row, index) => (
            <li
              key={row.ref}
              className="relative flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[#F97316]/15 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ transitionDelay: `${index * 180 + 120}ms` }}
              />
              <span className="relative min-w-0">
                <span className="block truncate font-semibold text-white">
                  {row.ref} · {row.party}
                </span>
                <span className="block font-mono text-xs text-slate-400">{row.state}</span>
              </span>
              <span className="os-kpi relative shrink-0 font-bold text-white">
                {row.amount}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFB089]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Match found: unbilled recovery
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 font-bold text-emerald-300 opacity-0 transition-opacity delay-500 duration-300 group-hover:opacity-100">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          +$2,450.00 recovered
        </span>
      </div>
    </article>
  )
}

function ErpSyncCard(): React.ReactElement {
  const systems = ['QuickBooks', 'Sage', 'SAP', 'Zoho']
  return (
    <article className={`${CARD} os-box--v2 flex flex-col justify-between sm:col-span-2`} aria-label="ERP and CRM sync micro-demo">
      <div>
        <span className={EYEBROW}>
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          ERP / CRM Sync
        </span>
        <h3 className={TITLE}>Two-way, no migration.</h3>
        <p className={BODY}>Read-only pulls, approved pushes. Your books stay the system of record.</p>
      </div>

      <div className={`mt-4 px-3 py-3 ${INNER}`}>
        <div className="flex items-center justify-between gap-1.5">
          {systems.map(system => (
            <span
              key={system}
              className="rounded-md border border-white/15 bg-[#0E1A2F] px-1.5 py-1 font-mono text-xs font-bold text-slate-200"
            >
              {system}
            </span>
          ))}
        </div>
        <div className="relative mt-3 h-px w-full bg-white/15">
          <span
            aria-hidden="true"
            className="bento-live absolute -top-[3px] left-0 h-[7px] w-[28%] rounded-full bg-gradient-to-r from-transparent via-[#F97316] to-transparent opacity-0 group-hover:animate-[bento-sync-right_2.2s_ease-in-out_infinite] group-hover:opacity-100 motion-reduce:group-hover:animate-none"
          />
          <span
            aria-hidden="true"
            className="bento-live absolute -top-[3px] left-0 h-[7px] w-[28%] rounded-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:animate-[bento-sync-left_2.2s_ease-in-out_500ms_infinite] group-hover:opacity-100 motion-reduce:group-hover:animate-none"
          />
        </div>
        <p className="mt-3 flex items-center justify-between font-mono text-xs text-[#B4C4CF]">
          <span>pull · verify</span>
          <span>approve · push</span>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#B4C4CF]">
        <span className="os-pill-teal rounded-full px-2 py-0.5 text-[10.5px] font-semibold">Read-only pull</span>
        <span className="os-pill-sky rounded-full px-2 py-0.5 text-[10.5px] font-semibold">1-Tap approved write</span>
      </div>
    </article>
  )
}

function ModuleCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode
  label: string
  value: string
  detail: string
}): React.ReactElement {
  return (
    <article className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F97316]/40 bg-[#F97316]/15 text-[#FFB089]">
          {icon}
        </span>
        <span className={META}>{label}</span>
      </div>
      <p className="os-kpi mt-3 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{detail}</p>
    </article>
  )
}

/** Band 1: deep-navy bento with the core modules, every card orange-outlined. */
export function ExecutiveLightBento(): React.ReactElement {
  return (
    <section
      aria-label="Core platform modules"
      className="relative border-y border-white/10 bg-[#050B10]/45"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(148,163,184,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.05)_1px,transparent_1px)] [background-size:56px_56px]"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <LeakRadarCard />
          <ErpSyncCard />
          <ModuleCard
            icon={<LayoutDashboard className="h-4 w-4" aria-hidden="true" />}
            label="COMMAND CENTER"
            value="17 open loops"
            detail="Overdue invoices, unbilled jobs, stalled quotes, and commitments in one plain-English view."
          />
          <ModuleCard
            icon={<FileSignature className="h-4 w-4" aria-hidden="true" />}
            label="QUOTES & E-SIGN"
            value="3 waiting"
            detail="Send an itemized quote link. A phone signature stages the invoice for your review."
          />
          <ModuleCard
            icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
            label="INVOICES & AR"
            value="$12,310"
            detail="Billed, collected, and overdue money together, with reminders that wait for approval."
          />
          <ModuleCard
            icon={<ReceiptText className="h-4 w-4" aria-hidden="true" />}
            label="AGENT LEDGER"
            value="1-Click Undo"
            detail="Every automated action is logged with a before/after snapshot and reversible by the owner."
          />
        </div>
      </div>
    </section>
  )
}

function FieldCopilotCard(): React.ReactElement {
  const bars = Array.from({ length: 16 }, (_, index) => index)
  return (
    <article className={CARD} aria-label="Field Co-Pilot micro-demo">
      <div className="flex items-center justify-between gap-2">
        <span className={EYEBROW}>
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          Field Co-Pilot
        </span>
        <span className="tac-chip">gemini-live-duplex-1</span>
      </div>
      <h3 className={TITLE}>Talk the job. Stage the work.</h3>
      <p className={BODY}>
        Live camera and voice become structured estimate lines, notes, and change orders.
      </p>

      <div className="mt-4 flex h-10 items-center justify-center gap-1 rounded-xl border border-white/15 bg-black/30 px-3">
        {bars.map(index => (
          <span
            key={index}
            aria-hidden="true"
            className="bento-live h-7 w-1 origin-center scale-y-[0.3] rounded-full bg-[#FFB089] group-hover:animate-[bento-wave_0.9s_ease-in-out_infinite] motion-reduce:group-hover:animate-none"
            style={{ animationDelay: `${index * 80}ms` }}
          />
        ))}
      </div>

      <div className="mt-3 translate-y-2 rounded-lg border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2 opacity-0 transition-[opacity,transform] delay-200 duration-500 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none">
        <p className="font-mono text-xs font-bold text-[#FFB089]">WO-4471 · structured extraction</p>
        <p className="mt-0.5 text-xs text-slate-300">
          60A non-fused disconnect · qty 1 · $184.00 · pending approval
        </p>
      </div>
    </article>
  )
}

function ShadowGuardrailCard(): React.ReactElement {
  return (
    <article className={CARD} aria-label="Shadow Mode guardrail micro-demo">
      <div className="flex items-center justify-between gap-2">
        <span className={EYEBROW}>
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Shadow Mode
        </span>
        <span className="tac-chip tac-chip-amber">Autopilot</span>
      </div>
      <h3 className={TITLE}>Propose in the dark. Act in the light.</h3>
      <p className={BODY}>
        Shadow runs replay your real export with zero writes, then queue only what the owner clears.
      </p>

      <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/15 bg-black/30 px-3 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F97316]/40 bg-[#F97316]/10 text-[#FFB089] transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">Owner approval gate</p>
          <p className="mt-0.5 text-xs leading-snug text-[#CBD5E1]">
            “Zero action without explicit owner approval”
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 font-mono font-bold text-emerald-300 opacity-0 transition-opacity delay-300 duration-500 group-hover:opacity-100">
          LOCKED · awaiting owner
        </span>
        <span className="text-slate-400">Autopilot proposes only</span>
      </div>
    </article>
  )
}

/** Band 2: deep dark spotlight with a warm rim-light halo. */
export function SpotlightDarkBand(): React.ReactElement {
  return (
    <section aria-label="Field and shadow spotlight" className="relative overflow-hidden bg-[#050B10]/35">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[min(90vw,760px)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(249,115,22,0.16),rgba(56,139,189,0.08)_55%,transparent_78%)] blur-2xl"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#FFB089]">
            <span aria-hidden="true" className="h-px w-6 bg-[#FFB089]" />
            In the spotlight
          </p>
          <h2 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-white sm:text-3xl">
            The two places autonomy has to earn its keep.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            Voice in the truck cab. Shadow runs against the ledger. Both stop at the same owner gate.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <FieldCopilotCard />
          <ShadowGuardrailCard />
        </div>
      </div>
    </section>
  )
}

function ScanIcon(): React.ReactElement {
  return <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
}
