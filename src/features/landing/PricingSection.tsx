import React from 'react'
import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { PUBLIC_PRICING_TIERS, type PublicPricingTier } from '../../lib/pricing'
import { Eyebrow } from '../../components/ui/tactical'

function TierAction({
  tier,
  action,
  primary,
}: {
  tier: PublicPricingTier
  action: PublicPricingTier['action']
  primary: boolean
}): React.ReactElement {
  const className = primary
    ? 'os-cta-primary inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:text-sm'
    : 'os-well inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#D4D4D8] transition hover:border-white/25 hover:text-white'

  return action.external ? (
    <a
      href={action.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${action.label} (${tier.name})`}
      className={className}
    >
      {action.label}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  ) : (
    <a href={action.href} aria-label={`${action.label} (${tier.name})`} className={className}>
      {action.label}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  )
}

function PricingCard({ tier, index }: { tier: PublicPricingTier; index: number }): React.ReactElement {
  const variant = tier.featured
    ? 'os-box--featured'
    : index === 1
      ? 'os-box--v2'
      : index === 2
        ? 'os-box--v3'
        : ''
  return (
    <div
      className={`os-box os-box-interactive ${variant} flex h-full flex-col rounded-2xl p-5 sm:p-6`}
    >
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>{`TIER 0${index + 1}`}</Eyebrow>
        {tier.featured ? (
          <span className="os-pill-orange inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Most popular
          </span>
        ) : null}
      </div>

      <h3 className="mt-2 text-base font-bold text-white">{tier.name}</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-[#A1A1AA]">{tier.tagline}</p>

      <p className="mt-4 flex items-baseline gap-1">
        <span className="os-kpi text-3xl font-bold text-white">{tier.price}</span>
        <span className="text-xs font-semibold text-[#A1A1AA]">{tier.cadence}</span>
      </p>

      {tier.foundingAnnual ? (
        <div className="mt-3 rounded-lg border border-[#F97316]/30 bg-[#F97316]/[0.07] px-3 py-2.5">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-[#FFB089]">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#FFD9C7]">
              Founding 10 Annual
            </span>
            <span className="text-slate-400 line-through">{tier.foundingAnnual.original}</span>
            <span aria-hidden="true" className="text-slate-500">→</span>
            <span className="text-white">{tier.foundingAnnual.price}</span>
            <span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
              {tier.foundingAnnual.savings}
            </span>
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
            Founding 10 annual rate — $999/yr ($1,389 below standard monthly billing).
          </p>
        </div>
      ) : null}

      <ul className="mt-4 flex-1 space-y-2">
        {tier.features.map(feature => (
          <li key={feature} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-300">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex min-h-[74px] flex-col justify-start gap-2">
        <TierAction tier={tier} action={tier.action} primary={Boolean(tier.featured)} />
        {tier.secondaryAction ? (
          <a
            href={tier.secondaryAction.href}
            target={tier.secondaryAction.external ? '_blank' : undefined}
            rel={tier.secondaryAction.external ? 'noopener noreferrer' : undefined}
            className="block text-center text-[11px] font-semibold text-[#B4C4CF] underline underline-offset-4 transition hover:text-white"
          >
            {tier.secondaryAction.label}
          </a>
        ) : (
          <span aria-hidden="true" className="block h-[16px]" />
        )}
      </div>
    </div>
  )
}

/** Three non-overlapping public tiers: free check, Core Plan, partner path. */
export function PricingSection(): React.ReactElement {
  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:items-stretch">
      {PUBLIC_PRICING_TIERS.map((tier, index) => (
        <PricingCard key={tier.key} tier={tier} index={index} />
      ))}
    </div>
  )
}
