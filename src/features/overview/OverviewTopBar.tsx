import React, { useEffect, useState } from 'react'
import { ArrowUpRight, Printer } from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { useAppRouter } from '../../state/RouterContext'
import { OVERVIEW_CHAPTERS } from './overviewData'

function handleSpaClick(
  event: React.MouseEvent<HTMLAnchorElement>,
  path: string,
  navigate: (to: string) => void,
): void {
  if (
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

export function OverviewTopBar(): React.ReactElement {
  const { navigate } = useAppRouter()
  const [scrollProgress, setScrollProgress] = useState(0)
  const [activeChapterId, setActiveChapterId] = useState<string>(OVERVIEW_CHAPTERS[0].id)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    let rafId: number | null = null
    const visibleChapters = new Map<string, number>()

    const syncActiveChapter = () => {
      const doc = document.documentElement
      if (window.scrollY < 80) {
        setActiveChapterId(OVERVIEW_CHAPTERS[0].id)
        return
      }
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 48) {
        setActiveChapterId(OVERVIEW_CHAPTERS[OVERVIEW_CHAPTERS.length - 1].id)
        return
      }
      for (const chapter of OVERVIEW_CHAPTERS) {
        if ((visibleChapters.get(chapter.id) ?? 0) > 0) {
          setActiveChapterId(chapter.id)
          return
        }
      }
    }

    const updateProgress = () => {
      const doc = document.documentElement
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight)
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
      setScrollProgress(ratio)
      syncActiveChapter()
      rafId = null
    }

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress)
      }
    }

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            entries => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  visibleChapters.set(entry.target.id, entry.intersectionRatio)
                } else {
                  visibleChapters.delete(entry.target.id)
                }
              }
              syncActiveChapter()
            },
            {
              rootMargin: '-18% 0px -58% 0px',
              threshold: [0, 0.1, 0.25, 0.5],
            },
          )
        : null

    if (observer) {
      for (const chapter of OVERVIEW_CHAPTERS) {
        const el = document.getElementById(chapter.id)
        if (el) observer.observe(el)
      }
    }

    updateProgress()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })

    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [])

  const scrollToChapter = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' })
    setActiveChapterId(id)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.11] bg-[#090A0C]/92 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href="/"
          onClick={event => handleSpaClick(event, '/', navigate)}
          className="inline-flex min-w-0 shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
          aria-label="Loose Ends OS Home"
        >
          <BrandLogo variant="lockup" surface="dark" />
        </a>

        <nav
          aria-label="Executive briefing chapters"
          className="hidden items-center gap-1 rounded-full border border-white/[0.11] bg-[#14161B] p-1 lg:flex"
        >
          {OVERVIEW_CHAPTERS.map(chapter => {
            const isActive = activeChapterId === chapter.id
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => scrollToChapter(chapter.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-[#191C22] text-[#F8FAFC] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]'
                    : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
                }`}
              >
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    isActive ? 'text-[#F97316]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {chapter.num}
                </span>
                <span>{chapter.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.11] bg-[#14161B] px-3 text-xs font-semibold text-[#D4D4D8] transition hover:border-white/20 hover:bg-[#191C22] hover:text-[#F8FAFC]"
            aria-label="Save executive overview as PDF"
          >
            <Printer className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
            <span>Save PDF</span>
          </button>
          <a
            href="/demo"
            onClick={event => handleSpaClick(event, '/demo', navigate)}
            className="hidden h-9 items-center gap-1 rounded-lg border border-[#EA580C] bg-[#EA580C] px-3 text-xs font-semibold text-white transition hover:bg-[#F97316] sm:inline-flex"
          >
            <span>Launch Demo</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Compact mobile chapter rail */}
      <nav
        aria-label="Mobile executive briefing chapters"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.08] px-4 py-2 lg:hidden"
        style={{ scrollbarWidth: 'none' }}
      >
        {OVERVIEW_CHAPTERS.map(chapter => {
          const isActive = activeChapterId === chapter.id
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => scrollToChapter(chapter.id)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                isActive
                  ? 'border-[#F97316]/60 bg-[#191C22] text-[#F8FAFC]'
                  : 'border-white/[0.11] bg-[#14161B] text-[#A1A1AA]'
              }`}
            >
              <span className="font-mono text-[10px] text-[#F97316] tabular-nums">
                {chapter.num}
              </span>
              <span>{chapter.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Scroll progress hairline */}
      <div className="h-[2px] w-full bg-[#14161B]" aria-hidden="true">
        <div
          className="h-full origin-left bg-gradient-to-r from-[#EA580C] to-[#F97316] transition-transform duration-75"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>
    </header>
  )
}
