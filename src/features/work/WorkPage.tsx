import React, { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Film, Menu, Sparkles, X } from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { useAppRouter } from '../../state/RouterContext'
import {
  TRANSFORMATION_REELS,
  WORK_BUILDS,
  WORK_CATEGORIES,
  type WorkCategory,
} from './workBuilds'

const BOOK_SITE_HREF = 'mailto:justin@looseendsos.app?subject=Custom%20Site%20Build%20Inquiry'
const AGENCY_OVERFLOW_HREF =
  'mailto:justin@looseendsos.app?subject=7-Day%20White-Label%20Build%20Slot'

const CATEGORY_BADGE_STYLES: Record<Exclude<WorkCategory, 'All'>, string> = {
  'Industrial & Heavy Civil': 'border-[#38BDF8]/30 bg-[#0C2538] text-[#7DD3FC]',
  'Commercial Trades': 'border-[#FB923C]/35 bg-[#2A180D] text-[#FDBA74]',
  Healthcare: 'border-[#34D399]/35 bg-[#0D2922] text-[#6EE7B7]',
  'Music & Creative': 'border-[#FBBF24]/35 bg-[#2B200B] text-[#FDE68A]',
}

export function WorkPage(): React.ReactElement {
  const { navigate } = useAppRouter()
  const [activeCategory, setActiveCategory] = useState<WorkCategory>('All')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const closeMenu = () => setMobileMenuOpen(false)
  const go = (path: string) => {
    closeMenu()
    navigate(path)
  }

  const categoryCounts = useMemo(() => {
    const counts: Record<WorkCategory, number> = {
      All: WORK_BUILDS.length,
      'Industrial & Heavy Civil': 0,
      'Commercial Trades': 0,
      Healthcare: 0,
      'Music & Creative': 0,
    }
    for (const build of WORK_BUILDS) {
      counts[build.category] += 1
    }
    return counts
  }, [])

  const visibleBuilds = useMemo(() => {
    if (activeCategory === 'All') return WORK_BUILDS
    return WORK_BUILDS.filter((build) => build.category === activeCategory)
  }, [activeCategory])

  return (
    <div className="tac-canvas min-h-screen overflow-x-clip text-[#F8FAFC]">
      <a href="#work-main" className="skip-link">
        Skip to main content
      </a>

      {/* Single-line sticky desktop header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090E1A]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => go('/')}
            className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={52} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={38} />
            </span>
          </button>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-6 whitespace-nowrap text-[13px] font-medium text-slate-300 md:flex"
          >
            <a href="/#architecture" className="transition-colors hover:text-white">
              What it does
            </a>
            <a href="/#pricing" className="transition-colors hover:text-white">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => go('/work')}
              aria-current="page"
              className="text-[#FB923C] transition-colors hover:text-[#FDBA74]"
            >
              Work
            </button>
            <button
              type="button"
              onClick={() => go('/cockpit-demo')}
              className="transition-colors hover:text-white"
            >
              Cockpit Demo
            </button>
            <button
              type="button"
              onClick={() => go('/demo')}
              className="transition-colors hover:text-white"
            >
              Demo
            </button>
            <button
              type="button"
              onClick={() => go('/check')}
              className="transition-colors hover:text-white"
            >
              Free check
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => go('/dashboard')}
              className="hidden whitespace-nowrap text-[13px] font-semibold text-slate-300 transition hover:text-white md:inline-flex"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => go('/check')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-[#0B1220] transition hover:bg-[#FB923C] sm:text-sm"
            >
              Run Free Check
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="work-mobile-nav"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-slate-200 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div id="work-mobile-nav" className="border-t border-white/10 bg-[#090E1A] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1 text-sm font-medium text-slate-200">
              <a href="/#architecture" onClick={closeMenu} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                What it does
              </a>
              <a href="/#pricing" onClick={closeMenu} className="rounded-lg px-3 py-2.5 hover:bg-white/5">
                Pricing
              </a>
              <button
                type="button"
                onClick={() => go('/work')}
                aria-current="page"
                className="rounded-lg px-3 py-2.5 text-left text-[#FB923C] hover:bg-white/5"
              >
                Work
              </button>
              <button
                type="button"
                onClick={() => go('/cockpit-demo')}
                className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5"
              >
                Cockpit Demo
              </button>
              <button
                type="button"
                onClick={() => go('/demo')}
                className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5"
              >
                Demo
              </button>
              <button
                type="button"
                onClick={() => go('/check')}
                className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5"
              >
                Free check
              </button>
              <button
                type="button"
                onClick={() => go('/dashboard')}
                className="rounded-lg px-3 py-2.5 text-left hover:bg-white/5"
              >
                Sign in
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="work-main">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-white/10 bg-[#0F172A]">
          <div className="tac-blueprint-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
            <p className="tac-eyebrow flex items-center gap-2.5 text-[#FB923C]">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#EA580C]" />
              Flagship portfolio · Parkersburg, WV · Custom engineered
            </p>
            <h1 className="mt-4 max-w-4xl font-bold tracking-tight text-[clamp(2.25rem,5vw,4.15rem)] leading-[1.03] text-[#F8FAFC]">
              10 Custom Builds. Zero Templates.
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-[#CBD5E1] sm:text-[17px]">
              Every site below is color-matched to the client&apos;s real brand with bespoke layout
              architecture, live interactive tools, and zero recycled themes. Open any build directly
              in production to inspect the difference.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={BOOK_SITE_HREF}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#F97316] px-5 text-sm font-bold text-[#0B1220] transition hover:bg-[#FB923C]"
              >
                Book a Custom Site ($2,500–$4,500)
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={AGENCY_OVERFLOW_HREF}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[rgba(226,232,240,0.28)] bg-[#152536] px-5 text-sm font-semibold text-[#F8FAFC] transition-colors hover:border-[#EA580C] hover:text-white"
              >
                Agency 7-Day White-Label Overflow ($2,500 Flat)
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#FB923C]" aria-hidden="true" />
              </a>
            </div>

            {/* Quick editorial metric strip */}
            <dl className="mt-10 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 sm:grid-cols-4">
              <div className="min-w-0">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Live builds
                </dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">10</dd>
              </div>
              <div className="min-w-0">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Shared templates
                </dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-[#FB923C] tabular-nums">0</dd>
              </div>
              <div className="min-w-0">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Industries
                </dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">4</dd>
              </div>
              <div className="min-w-0">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  Turnaround
                </dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC]">7 Days</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Interactive Filter Bar + Build Grid */}
        <section
          aria-labelledby="builds-heading"
          className="border-b border-white/10 bg-[#0B1220] text-[#F8FAFC]"
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="font-mono flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FB923C]">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#EA580C]" />
                  Live production index
                </p>
                <h2
                  id="builds-heading"
                  className="mt-2 font-bold tracking-tight text-[clamp(1.75rem,3vw,2.5rem)] text-[#F8FAFC]"
                >
                  Inspect every build side by side.
                </h2>
              </div>

              <div
                role="group"
                aria-label="Filter builds by industry"
                className="flex flex-wrap gap-2"
              >
                {WORK_CATEGORIES.map((category) => {
                  const isActive = activeCategory === category
                  const label =
                    category === 'All'
                      ? `All (${categoryCounts.All})`
                      : `${category} (${categoryCounts[category]})`
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      aria-pressed={isActive}
                      className={`min-h-[38px] rounded-md border px-3.5 text-xs font-semibold transition-colors sm:text-[13px] ${
                        isActive
                          ? 'border-[#F97316] bg-[#F97316] text-[#0B1220]'
                          : 'border-white/15 bg-[#152536] text-[#E2E8F0] hover:border-[#EA580C] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-8 grid w-full grid-cols-1 gap-6 md:grid-cols-2">
              {visibleBuilds.map((build) => (
                <article
                  key={build.slug}
                  className="group flex min-w-0 max-w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111C2E] shadow-[0_8px_28px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F97316]/60"
                >
                  {/* Screenshot preview */}
                  <a
                    href={build.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open live site for ${build.name}`}
                    className="relative block aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-[#090E1A]"
                  >
                    <img
                      src={build.screenshot}
                      alt={`${build.name} desktop homepage screenshot`}
                      width={1280}
                      height={800}
                      loading="eager"
                      decoding="sync"
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="font-mono absolute left-3 top-3 rounded bg-[#090E1A]/90 px-2 py-1 text-[10px] font-semibold tracking-[0.12em] text-white">
                      {build.id}
                    </span>
                  </a>

                  {/* Card body */}
                  <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded border px-2.5 py-1 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[build.category]}`}
                      >
                        {build.category}
                      </span>

                      {/* Real brand color swatches */}
                      <div className="flex items-center gap-1.5" aria-label={`Brand color palette for ${build.name}`}>
                        {build.swatches.map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            className="h-4 w-4 rounded-full border border-white/25 shadow-inner"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <span className="font-mono ml-1 text-[10px] text-[#94A3B8]">
                          {build.swatches[0]}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-3.5 text-xl font-bold tracking-tight text-[#F8FAFC]">
                      {build.name}
                    </h3>

                    <p className="font-mono mt-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#FB923C]">
                      {build.styleTag}
                    </p>

                    <p className="mt-3 flex-1 text-sm leading-relaxed text-[#CBD5E1]">
                      {build.signature}
                    </p>

                    <div className="mt-5 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                      <span className="font-mono min-w-0 truncate text-[11px] text-[#94A3B8]">
                        {build.url.replace(/^https?:\/\//, '')}
                      </span>
                      <a
                        href={build.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#F97316] px-3.5 py-2 text-xs font-bold text-[#0B1220] transition-colors hover:bg-[#FB923C]"
                      >
                        Open Live Site
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Before & After Transformation Reels */}
        <section
          aria-labelledby="reels-heading"
          className="border-b border-white/10 bg-[#0F172A]"
        >
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FB923C]">
                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                  Before &amp; After Transformation Reels
                </p>
                <h2
                  id="reels-heading"
                  className="mt-2 font-bold tracking-tight text-[clamp(1.6rem,3vw,2.35rem)] text-[#F8FAFC]"
                >
                  See the shift from dated site to live platform.
                </h2>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                Loose Ends Reel Studio
              </p>
            </div>

            {TRANSFORMATION_REELS.length > 0 ? (
              <div className="mt-8 grid gap-6 md:grid-cols-2">
                {TRANSFORMATION_REELS.map((reel) => (
                  <figure
                    key={reel.id}
                    className="overflow-hidden rounded-xl border border-white/15 bg-[#152536]"
                  >
                    <video
                      controls
                      preload="metadata"
                      poster={reel.posterSrc}
                      className="aspect-video w-full bg-black object-cover"
                    >
                      <source src={reel.videoSrc} type="video/mp4" />
                    </video>
                    <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-sm text-[#E2E8F0]">
                      <span className="font-semibold">{reel.title}</span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">
                        {reel.client}
                        {reel.duration ? ` · ${reel.duration}` : ''}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="mt-8 flex flex-col items-start justify-between gap-6 rounded-xl border border-white/15 bg-[#152536] p-6 sm:flex-row sm:items-center sm:p-8">
                <div className="max-w-xl">
                  <p className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                    <Sparkles className="h-4 w-4 text-[#FB923C]" aria-hidden="true" />
                    Request a Live Before &amp; After Walkthrough
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                    Send your current URL and I will record or walk through a side-by-side comparison
                    showing how your real brand, interactive tools, and mobile flow would rebuild in
                    7 days.
                  </p>
                </div>
                <a
                  href="mailto:justin@looseendsos.app?subject=Live%20Before%20%26%20After%20Walkthrough"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg bg-[#F97316] px-5 text-sm font-bold text-[#0B1220] transition hover:bg-[#FB923C]"
                >
                  Request a Live Before &amp; After Walkthrough
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
