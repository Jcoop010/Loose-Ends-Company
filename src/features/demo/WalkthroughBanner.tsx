import React from 'react'
import { ArrowRight, Calculator, Compass, RotateCcw } from 'lucide-react'
import { useAppRouter, type DashboardSection } from '../../state/RouterContext'

interface WalkthroughStep {
  number: number
  section: DashboardSection
  title: string
  instruction: string
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    number: 1,
    section: 'command',
    title: 'Find the leaks',
    instruction:
      'Review unpaid invoices, stalled quotes, and an unbilled cooler repair for Oak Street Bakery. Turn any of them into a follow-up task in one click.',
  },
  {
    number: 2,
    section: 'pipeline',
    title: 'Follow up the right way',
    instruction:
      "Collect on an open deal, check each customer's text and email opt-in, and watch drafts stop when consent is revoked.",
  },
  {
    number: 3,
    section: 'dispatch',
    title: 'Schedule and bill',
    instruction:
      'Book a technician without double-booking, or send the missing invoice for the finished cooler repair.',
  },
  {
    number: 4,
    section: 'inventory',
    title: 'Stay stocked',
    instruction:
      'See which parts are reserved, approve a purchase order, and receive it into inventory.',
  },
  {
    number: 5,
    section: 'autopilot',
    title: 'Approve the automation',
    instruction:
      'Approve a high-value quote before it runs, set business hours, and review the full audit trail.',
  },
]

export function WalkthroughBanner({
  onOpenCalculator,
  onReset,
}: {
  onOpenCalculator: () => void
  onReset: () => void
}): React.ReactElement {
  const { section, navigate, navigateSection } = useAppRouter()
  const currentStep =
    WALKTHROUGH_STEPS.find(step => step.section === section) ?? WALKTHROUGH_STEPS[0]

  return (
    <section
      aria-label="Live demo tour"
      className="rounded-2xl border border-slate-800 exec-rail p-4 sm:p-5 shadow-lg"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF7849]/40 bg-[rgba(242, 84, 27,0.14)] px-2.5 py-0.5 text-xs font-semibold tracking-tight text-[#FF9F7A]">
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Demo tour · Step {currentStep.number} of 5
            </span>
            <span className="text-xs text-slate-300">
              Sample data from a fictional HVAC company. Nothing you do here is saved.
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            {currentStep.number}. {currentStep.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
            {currentStep.instruction}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCalculator}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-[#FF7849]/60 hover:bg-slate-800 touch-target transition"
          >
            <Calculator className="h-3.5 w-3.5 text-[#FF7849]" aria-hidden="true" /> Leak calculator </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-[#FF7849]/60 hover:bg-slate-800 touch-target transition"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset demo
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="exec-btn-primary whitespace-nowrap !px-3.5 !py-2 !text-xs touch-target"
          >
            Start my workspace
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 5-Step Guided Selector */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {WALKTHROUGH_STEPS.map(step => {
          const active = step.section === section
          return (
            <button
              key={step.section}
              type="button"
              onClick={() => navigateSection(step.section, { demo: true })}
              aria-current={active ? 'step' : undefined}
              className={`touch-target rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-[#FF7849]/70 bg-[rgba(242, 84, 27,0.14)] text-white shadow-xs'
                  : 'border-slate-700/80 bg-slate-900/75 text-slate-200 hover:border-[#FF7849]/50 hover:text-white'
              }`}
            >
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF9F7A] tabular-nums">
                Step 0{step.number}
              </span>
              <span className="mt-0.5 block text-xs font-semibold leading-snug">{step.title}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
