import React from 'react'
import { ArrowUpRight } from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { useAppRouter } from '../../state/RouterContext'

/**
 * Shared public footer. Keep legal and contact links here so `/`, `/check`,
 * and the legal pages cannot drift apart.
 */
export function SiteFooter(): React.ReactElement {
  const { navigate } = useAppRouter()

  const linkClass =
    'inline-flex items-center gap-1 text-left text-[13px] text-slate-400 transition-colors hover:text-white'

  return (
    <footer className="border-t border-white/10 bg-[#070D19] text-[#94A3B8]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="grid gap-10 py-12 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-5">
            <BrandLogo variant="lockup" surface="dark" height={44} />
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-slate-400">
              Read-only revenue leak audits for trades businesses and the bookkeepers who serve them.
              Keep QuickBooks. Prove the leaks first.
            </p>
            <p className="fd-mono mt-5 text-[10px] uppercase tracking-[0.16em] text-slate-400">
              looseendsos.app · justin@looseendsos.app
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 md:col-span-7 md:grid-cols-3">
            <div>
              <p className="fd-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">Product</p>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <button type="button" onClick={() => navigate('/check')} className={linkClass}>
                    Free check
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/work')} className={linkClass}>
                    Work
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/demo')} className={linkClass}>
                    Demo
                  </button>
                </li>
                <li>
                  <a href="/#pricing" className={linkClass}>
                    Pricing
                  </a>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/calculator')} className={linkClass}>
                    Leak calculator
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <p className="fd-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">Legal</p>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <button type="button" onClick={() => navigate('/privacy')} className={linkClass}>
                    Privacy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/terms')} className={linkClass}>
                    Terms
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/security')} className={linkClass}>
                    Security
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <p className="fd-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">Contact</p>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <a href="mailto:justin@looseendsos.app" className={linkClass}>
                    justin@looseendsos.app
                  </a>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/dashboard')} className={linkClass}>
                    Customer sign in
                  </button>
                </li>
                <li>
                  <a
                    href="https://looseendsos.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    looseendsos.app
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 py-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Loose Ends OS. All rights reserved.</p>
          <p className="fd-mono uppercase tracking-[0.12em]">$199/mo · Unlimited seats · Read-only by design</p>
        </div>
      </div>
    </footer>
  )
}
