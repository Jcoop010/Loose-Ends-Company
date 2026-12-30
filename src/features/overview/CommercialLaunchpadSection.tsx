import React from 'react'
import { ArrowUpRight, CheckCircle2, Mail, MapPin, Phone } from 'lucide-react'
import { useAppRouter } from '../../state/RouterContext'
import {
  COMMERCIAL_TIERS,
  FOUNDER_CONTACT,
  SURFACE_LAUNCHPAD_ITEMS,
} from './overviewData'

export function CommercialLaunchpadSection(): React.ReactElement {
  const { navigate } = useAppRouter()

  const handleLaunchClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    kind: 'spa' | 'external-path',
  ) => {
    if (
      kind !== 'spa' ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    navigate(path)
  }

  return (
    <section
      id="commercial"
      aria-labelledby="commercial-heading"
      className="mx-auto max-w-7xl scroll-mt-28 px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-20 lg:scroll-mt-20"
    >
      <div className="max-w-3xl">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F97316]">
          04 · Commercial Model
        </p>
        <h2
          id="commercial-heading"
          className="mt-2 text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl"
        >
          Transparent Licensing &amp; Live Surface Launchpad.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#D4D4D8] sm:text-base">
          Predictable flat-rate software pricing backed by fixed-scope engineering and read-only
          evaluation paths you can verify right now.
        </p>
      </div>

      {/* Commercial Licensing Grid */}
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {COMMERCIAL_TIERS.map(tier => (
          <article
            key={tier.id}
            className={`overview-print-card flex flex-col justify-between rounded-2xl border p-5 transition sm:p-6 ${
              tier.featured
                ? 'border-[#F97316]/60 bg-[#14161B] shadow-[0_18px_40px_-26px_rgba(234,88,12,0.4)] hover:border-[#F97316] hover:bg-[#191C22] md:col-span-2 lg:col-span-1'
                : 'border-white/[0.11] bg-[#14161B] hover:border-white/20 hover:bg-[#191C22]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${
                    tier.featured ? 'text-[#FDBA74]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {tier.eyebrow}
                </span>
                {tier.featured ? (
                  <span className="rounded-full border border-[#F97316]/50 bg-[#EA580C]/20 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#FED7AA]">
                    Primary
                  </span>
                ) : null}
              </div>

              <h3 className="mt-2.5 text-lg font-semibold text-[#F8FAFC]">{tier.name}</h3>
              <p className="mt-2 font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
                {tier.price}
              </p>
              <p className="mt-1 text-xs font-medium text-[#A1A1AA]">{tier.subPrice}</p>
              <p className="mt-3 text-sm leading-relaxed text-[#D4D4D8]">{tier.summary}</p>
            </div>

            <ul className="mt-4 space-y-2 border-t border-white/[0.08] pt-4">
              {tier.highlights.map(highlight => (
                <li key={highlight} className="flex items-start gap-2 text-xs text-[#D4D4D8]">
                  <CheckCircle2
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      tier.featured ? 'text-[#F97316]' : 'text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}

        {/* Founder Contact Card filling the 6th grid slot on desktop */}
        <article className="overview-print-card flex flex-col justify-between rounded-2xl border border-white/[0.11] bg-[#14161B] p-5 transition hover:border-white/20 hover:bg-[#191C22] sm:p-6">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A1A1AA]">
              Direct Founder Access
            </p>
            <h3 className="mt-2.5 text-lg font-semibold text-[#F8FAFC]">{FOUNDER_CONTACT.name}</h3>
            <p className="mt-1 text-xs font-medium text-[#A1A1AA]">
              Founder · {FOUNDER_CONTACT.brand}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#D4D4D8]">
              Built from hands-on operations work across{' '}
              {FOUNDER_CONTACT.systemsExperience.join(', ')}. Reach out directly for a live
              walkthrough or fixed-scope review.
            </p>
          </div>

          <ul className="mt-4 space-y-2.5 border-t border-white/[0.08] pt-4 text-xs text-[#D4D4D8]">
            <li className="inline-flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
              <span>{FOUNDER_CONTACT.location}</span>
            </li>
            <li>
              <a
                href={FOUNDER_CONTACT.phoneHref}
                className="inline-flex items-center gap-2 transition hover:text-[#F8FAFC]"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                <span className="font-mono tabular-nums">{FOUNDER_CONTACT.phoneDisplay}</span>
              </a>
            </li>
            <li>
              <a
                href={FOUNDER_CONTACT.emailHref}
                className="inline-flex items-center gap-2 transition hover:text-[#F8FAFC]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                <span>{FOUNDER_CONTACT.email}</span>
              </a>
            </li>
          </ul>
        </article>
      </div>

      {/* Live Surface Launchpad */}
      <div className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#F8FAFC]">Live Surface Launchpad</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
            All 8 public endpoints &amp; interactive routes
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SURFACE_LAUNCHPAD_ITEMS.map(item => (
            <a
              key={item.path}
              href={item.path}
              onClick={event => handleLaunchClick(event, item.path, item.kind)}
              className="overview-print-card group flex flex-col justify-between rounded-xl border border-white/[0.11] bg-[#14161B] p-4 transition hover:border-white/20 hover:bg-[#191C22]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-white/[0.08] bg-[#0D0F13] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#D4D4D8]">
                    {item.tag}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[#A1A1AA] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F97316]"
                    aria-hidden="true"
                  />
                </div>
                <h4 className="mt-2.5 text-sm font-semibold text-[#F8FAFC]">{item.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{item.subtitle}</p>
              </div>
              <p className="mt-3 font-mono text-[11px] text-[#F97316]">{item.path}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
