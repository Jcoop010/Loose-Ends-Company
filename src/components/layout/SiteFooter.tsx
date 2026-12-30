import React from 'react'
import { ArrowRight, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../ui/BrandLogo'
import { useAppRouter } from '../../state/RouterContext'

const PRODUCT_LINKS = [
  { label: 'Executive Overview', path: '/overview' },
  { label: 'Free Self-Serve Check', path: '/check' },
  { label: 'Live Work', path: '/work' },
  { label: 'Cockpit Demo', path: '/cockpit-demo' },
  { label: 'Live Demo', path: '/demo' },
  { label: 'Field Co-Pilot', path: '/field-copilot' },
] as const

const TRUST_LINKS = [
  { label: 'Security & Architecture', path: '/security' },
  { label: 'Privacy Policy', path: '/privacy' },
  { label: 'Terms of Service', path: '/terms' },
] as const

/**
 * Intercept plain left-clicks for SPA navigation while leaving modified clicks
 * (Cmd/Ctrl/Shift/Alt), middle-clicks, and the native href (Copy Link, open in
 * new tab) untouched.
 */
function handleLink(
  event: React.MouseEvent<HTMLAnchorElement>,
  href: string,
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
  const url = new URL(href, window.location.origin)
  if (url.origin !== window.location.origin) return
  event.preventDefault()
  navigate(`${url.pathname}${url.search}`)
  if (url.hash) {
    window.requestAnimationFrame(() => {
      document.querySelector(url.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
}

/** Global public footer: product, trust routes, and contact. */
export function SiteFooter(): React.ReactElement {
  const { navigate } = useAppRouter()
  const year = new Date().getFullYear()

  return (
    <footer className="relative border-t border-white/[0.11] bg-[#050B10]/88 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandLogo variant="lockup" surface="dark" height={48} />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#A1A1AA] [text-wrap:balance]">
              Single-database operations OS for commercial trades and bookkeeping firms. Read-only
              first, with human approval before every customer action.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="os-pill-teal inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                <ShieldSafeIcon />
                Read-only by default
              </span>
              <span className="os-pill-sky inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                1-Click Undo
              </span>
            </div>
          </div>

          <nav aria-label="Product" className="md:col-span-2">
            <p className="tac-eyebrow">PRODUCT</p>
            <ul className="mt-2.5 space-y-1.5">
              {PRODUCT_LINKS.map(link => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={event => handleLink(event, link.path, navigate)}
                    className="text-xs text-[#A1A1AA] transition hover:text-[#F8FAFC]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/#pricing"
                  onClick={event => handleLink(event, '/#pricing', navigate)}
                  className="text-xs text-slate-400 transition hover:text-white"
                >
                  Pricing
                </a>
              </li>
            </ul>
          </nav>

          <nav aria-label="Trust" className="md:col-span-2">
            <p className="tac-eyebrow">TRUST</p>
            <ul className="mt-2.5 space-y-1.5">
              {TRUST_LINKS.map(link => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={event => handleLink(event, link.path, navigate)}
                    className="text-xs text-[#A1A1AA] transition hover:text-[#F8FAFC]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3">
            <p className="tac-eyebrow">CONTACT</p>
            <ul className="mt-2.5 space-y-2 text-xs text-[#A1A1AA]">
              <li>
                <a
                  href="mailto:justin@looseendsos.app"
                  className="inline-flex items-center gap-1.5 transition hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                  justin@looseendsos.app
                </a>
              </li>
              <li>
                <a
                  href="tel:+13044832253"
                  className="inline-flex items-center gap-1.5 transition hover:text-white"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                  (304) 483-2253
                </a>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                Parkersburg, WV
              </li>
              <li>
                <a
                  href="/dashboard"
                  onClick={event => handleLink(event, '/dashboard', navigate)}
                  className="inline-flex items-center gap-1 font-semibold text-[#D4D4D8] transition hover:text-[#F8FAFC]"
                >
                  Open the Command Center
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/[0.11] pt-4 text-[11px] leading-relaxed text-[#A1A1AA] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p>© {year} Loose Ends OS. All rights reserved.</p>
            <span aria-hidden="true" className="text-zinc-500">·</span>
            <a
              href="/.well-known/mcp"
              className="font-medium text-[#D4D4D8] transition hover:text-[#F97316]"
            >
              Agent-Ready · MCP
            </a>
          </div>
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-400" aria-hidden="true" />
            Nothing sends or writes to QuickBooks without owner approval.
          </p>
        </div>
      </div>
    </footer>
  )
}

/** Small inline octagon-ish shield to keep the footer chip self-contained. */
function ShieldSafeIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true" fill="none">
      <path d="M6 1 10.5 3v3.2c0 2.6-1.9 4.3-4.5 4.8-2.6-.5-4.5-2.2-4.5-4.8V3L6 1Z" stroke="currentColor" strokeWidth="1.1" />
      <path d="m4 6 1.4 1.4L8.2 4.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
