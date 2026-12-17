import React from 'react'
import { ArrowLeft, FileText, Lock, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { useAppRouter } from '../../state/RouterContext'
import { Eyebrow, TacticalPanel } from '../../components/ui/tactical'

export type LegalPageKind = 'terms' | 'privacy' | 'security'

interface LegalSection {
  heading: string
  paragraphs?: readonly string[]
  bullets?: readonly string[]
}

interface LegalDocument {
  title: string
  kicker: string
  effective: string
  intro: string
  sections: readonly LegalSection[]
}

const TERMS: LegalDocument = {
  title: 'Terms of Service',
  kicker: 'TERMS OF SERVICE',
  effective: 'Effective December 2026 · Loose Ends OS (looseendsos.app)',
  intro:
    'These terms govern your use of Loose Ends OS, a field-to-books business operations platform for trades contractors and bookkeeping firms. By creating a workspace or using the public tools you agree to these terms.',
  sections: [
    {
      heading: '1. Subscriptions, billing & cancellation',
      paragraphs: [
        'Paid workspaces are billed month-to-month through Stripe at the then-current list price: $199/month for the Core Plan with unlimited team seats, $499/month for the Managed / Bookkeeping Partner path, or $999/year for the Founding 10 annual plan. Prices are in US dollars and exclude applicable taxes.',
        'You may cancel at any time in the Stripe Billing Portal. Cancellation stops the next renewal; access continues through the end of the paid period. We do not provide prorated refunds except where the 48-hour audit guarantee applies. Material price changes are announced before they take effect.',
      ],
    },
    {
      heading: '2. Read-only audit scope',
      paragraphs: [
        'The free /check tool is a browser-local diagnostic. The optional 48-hour audit reviews an export you submit and reports what may be unbilled, overdue, duplicated, or creeping. The audit is a read-only review, not an accounting opinion, tax filing, or legal advice.',
        'Loose Ends OS does not request QuickBooks OAuth write access for the audit. Your existing accounting system remains your system of record unless you separately and explicitly connect a workspace.',
      ],
    },
    {
      heading: '3. AI-assisted features & human approval',
      paragraphs: [
        'AI-assisted surfaces such as the Field Co-Pilot can stage estimate lines, field notes, and change orders. They cannot email, text, charge, or write to QuickBooks or any customer record on their own. Every customer-facing action requires explicit human approval in the Agent Ledger, and approved actions remain reversible with 1-Click Undo where a before/after snapshot exists.',
        'You are responsible for reviewing staged work, confirming measurements and prices, and approving anything that leaves your workspace.',
      ],
    },
    {
      heading: '4. Acceptable use',
      bullets: [
        'Do not upload data you lack the right to process, or use the service to violate law or another party’s privacy.',
        'Do not attempt to probe, bypass, or defeat authentication, tenant isolation, or rate limits.',
        'Do not use the service to send unlawful, deceptive, or unsolicited messages. Consent and CAN-SPAM / SMS rules are enforced in the product and remain your responsibility.',
      ],
    },
    {
      heading: '5. Your data & intellectual property',
      paragraphs: [
        'You retain ownership of the business records, CSVs, and documents you submit. You grant Loose Ends OS a limited license to process them solely to provide and secure the service. We do not sell customer data and we do not train public models on private tenant data.',
        'The platform, brand, and software remain ours. Feedback you send may be used to improve the product without obligation.',
      ],
    },
    {
      heading: '6. Availability & disclaimers',
      paragraphs: [
        'The service is provided “as is” and “as available.” Public tools may change, and a browser-local check depends on your device. We do not warrant uninterrupted availability or that any audit will find a particular dollar amount. The $500+ in 48 hours or $0 guarantee applies only to the read-only audit as described on the pricing section.',
      ],
    },
    {
      heading: '7. Limitation of liability',
      paragraphs: [
        'To the maximum extent permitted by law, Loose Ends OS is not liable for indirect, incidental, special, or consequential damages, or for lost profits or lost data. Our aggregate liability for claims relating to the service is limited to the amount you paid in the twelve months before the claim, or $100 for free use.',
      ],
    },
    {
      heading: '8. Governing law',
      paragraphs: [
        'These terms are governed by the laws of the State of West Virginia, without regard to conflict-of-law rules. Disputes will be brought in the state or federal courts located in Wood County, West Virginia, unless applicable law requires otherwise.',
      ],
    },
    {
      heading: '9. Changes & contact',
      paragraphs: [
        'We may update these terms as the product evolves and will post the effective date here. Questions or notices: justin@looseendsos.app, Loose Ends OS, Parkersburg, WV.',
      ],
    },
  ],
}

const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  kicker: 'PRIVACY POLICY',
  effective: 'Effective December 2026 · Loose Ends OS (looseendsos.app)',
  intro:
    'This policy explains what Loose Ends OS collects, what it never does with your data, and how to have it deleted. The short version: we do not sell your data, and we do not train public AI models on your client CSVs.',
  sections: [
    {
      heading: '1. The free /check tool stays on your device',
      paragraphs: [
        '/check parses and analyzes your CSV entirely in your browser. The file is not uploaded to our servers, not written to a database, and not seen by us. There is no login. If you close the tab, the file is gone from memory.',
      ],
    },
    {
      heading: '2. What we collect when you contact or subscribe',
      bullets: [
        'Contact details you submit: name, company, phone, email, trade, and notes.',
        'Workspace records you create or import, stored in your tenant-isolated Supabase workspace.',
        'The optional CSV you attach to a 48-hour audit request.',
        'Billing identifiers from Stripe-hosted Checkout. We never see or store your full card number.',
        'Privacy-limited product analytics (PostHog) that mask inputs and never capture CSV contents, file names, or dollar amounts.',
      ],
    },
    {
      heading: '3. How submitted audit CSVs are handled',
      paragraphs: [
        'If you drop a CSV on the audit form, it is transmitted over encrypted HTTPS for manual read-only review by our team. It is used only to prepare your audit, is not sold or shared for advertising, and is not used to train public AI models. Ask us to delete it at any time and we will remove it, usually within 30 days of the request.',
      ],
    },
    {
      heading: '4. What we never do',
      bullets: [
        'We never sell customer data.',
        'We never use private tenant ledgers or client CSVs to train public AI models.',
        'We never give an AI agent autonomous permission to email, text, charge, or write to QuickBooks.',
        'We never email or text your customers without your explicit approval.',
      ],
    },
    {
      heading: '5. Subprocessors',
      paragraphs: [
        'We use a small set of infrastructure providers to run the service: Vercel (hosting), Supabase (database, auth, storage), Stripe (payments and billing), Resend (transactional email), Google Gemini Live (ephemeral field sessions), and PostHog (privacy-limited analytics). Each receives only what is needed for its function.',
      ],
    },
    {
      heading: '6. Retention & deletion',
      paragraphs: [
        'Audit contact records and submitted files are kept only as long as needed to deliver the audit or maintain your account. Workspace owners can request an export or deletion of stored workspace data at any time. Some billing and tax records may be retained where law requires it. Email justin@looseendsos.app to request deletion.',
      ],
    },
    {
      heading: '7. Security & your rights',
      paragraphs: [
        'Data is protected in transit with HTTPS/WSS and isolated per workspace with row-level security. You may request access, correction, export, or deletion of your personal data by emailing justin@looseendsos.app. We respond to verified requests within a reasonable period.',
      ],
    },
  ],
}

const SECURITY: LegalDocument = {
  title: 'Security & Architecture',
  kicker: 'SECURITY & ARCHITECTURE',
  effective: 'Effective December 2026 · Loose Ends OS (looseendsos.app)',
  intro:
    'Engineer-grade notes on how Loose Ends OS handles your books, your field sessions, and your data. The default posture is read-only, tenant-isolated, and human-approved.',
  sections: [
    {
      heading: '1. Read-only, zero QuickBooks write OAuth',
      paragraphs: [
        'The audit path analyzes exported CSVs. It does not request QuickBooks OAuth write credentials, does not mutate your general ledger, and keeps your existing accounting system as the system of record. Any workspace connection is a separate, explicit action.',
      ],
    },
    {
      heading: '2. /check parses 100% in your browser',
      bullets: [
        'CSV text is read with the File API and parsed by the RFC-4180 parser in src/lib/csv.ts.',
        'No fetch, no Supabase client, and no server upload occurs on /check.',
        'UTF-8 BOM, quoted commas, currency symbols, parenthesized negatives, blank rows, and malformed headers are handled with inline validation instead of NaN.',
        'Money is parsed into exact integer cents, never floating-point dollars.',
      ],
    },
    {
      heading: '3. Human-in-the-loop Agent Ledger',
      paragraphs: [
        'Every automated action is written to the Agent Ledger with its before/after state and held for approval. 1-Click Undo reverses an executed action from that snapshot. Customer messages, money actions, and ledger writes are blocked behind explicit owner approval; there is no autonomous customer write path.',
      ],
    },
    {
      heading: '4. Field Co-Pilot: ephemeral Live tokens',
      bullets: [
        'The raw GEMINI_API_KEY lives only in the server environment and is never sent to the browser.',
        'POST /api/live-token creates a Live Interaction and mints an interaction-scoped ephemeral token against v1beta/interactions/{id}/auth_tokens, scoped to gemini-live-duplex-1.',
        'The token is short-lived (30 minutes). The endpoint is same-origin guarded and rate-limited.',
        'Audio uses the browser\u2019s native WebRTC stack (echo cancellation, noise suppression, and gain control); the token authorizes only the SDP exchange and the events data channel.',
        'Camera frames are sent at 1 FPS during a live session and are not recorded or stored by the app. Tool calls only stage work in the Field Queue.',
      ],
    },
    {
      heading: '5. Stripe-hosted PCI billing',
      paragraphs: [
        'Checkout and the customer portal are hosted by Stripe. Card data never touches our servers. We store only the resulting customer and subscription identifiers, and verify webhooks with the Stripe signature secret.',
      ],
    },
    {
      heading: '6. Tenant isolation',
      paragraphs: [
        'Supabase Postgres enforces row-level security on workspace tables, documents, and ledger rows, scoped to verified workspace membership. Service-role credentials stay server-side, and public views receive only workspace-scoped data.',
      ],
    },
    {
      heading: '7. Financial integrity & fail-closed design',
      paragraphs: [
        'Money is integer cents end to end. Parsers and migration budgets fail closed on malformed rows or oversized files rather than guessing. Production bundles are scanned for leaked secrets before release.',
      ],
    },
    {
      heading: '8. Reporting a vulnerability',
      paragraphs: [
        'Email justin@looseendsos.app with reproduction steps. Please do not test against other tenants’ data or run destructive actions. We acknowledge good-faith reports and will fix verified issues.',
      ],
    },
  ],
}

const DOCUMENTS: Record<LegalPageKind, LegalDocument> = {
  terms: TERMS,
  privacy: PRIVACY,
  security: SECURITY,
}

const NAV_ITEMS: Array<{ kind: LegalPageKind; label: string }> = [
  { kind: 'terms', label: 'Terms' },
  { kind: 'privacy', label: 'Privacy' },
  { kind: 'security', label: 'Security' },
]

/** Trust routes: /terms, /privacy, and /security. */
export function LegalDocumentPage({ page }: { page: LegalPageKind }): React.ReactElement {
  const { navigate, pathname } = useAppRouter()
  const doc = DOCUMENTS[page]

  // Match the nav pill against the live path so /terms and /terms/... both
  // highlight Terms instead of sticking on a stale route.
  const isActive = (kind: LegalPageKind): boolean =>
    pathname === `/${kind}` || pathname.startsWith(`/${kind}/`)

  const handleLink = (event: React.MouseEvent<HTMLAnchorElement>, href: string): void => {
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
    navigate(href)
  }

  return (
    <div className="tac-canvas relative min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090E1A]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <a
            href="/"
            onClick={event => handleLink(event, '/')}
            className="flex items-center gap-2 focus-visible:outline-none"
            aria-label="Loose Ends OS Home"
          >
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="lockup" surface="dark" height={48} />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="mark" surface="dark" height={36} />
            </span>
          </a>

          <nav aria-label="Trust navigation" className="flex flex-wrap items-center gap-1.5 sm:gap-3">
            {NAV_ITEMS.map(item => (
              <a
                key={item.kind}
                href={`/${item.kind}`}
                onClick={event => handleLink(event, `/${item.kind}`)}
                aria-current={isActive(item.kind) ? 'page' : undefined}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  isActive(item.kind)
                    ? 'bg-[#F97316]/10 text-[#FFB089]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </a>
            ))}
            <a
              href="/"
              onClick={event => handleLink(event, '/')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </a>
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Eyebrow className="tac-eyebrow-lg text-[#FF9F7A]">{doc.kicker}</Eyebrow>
        <h1 className="tac-display-sm mt-3 text-white">{doc.title}</h1>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
          {doc.effective}
        </p>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">{doc.intro}</p>

        <TacticalPanel className="mt-7 p-5 sm:p-8" spotlight={false}>
          <div className="space-y-7">
            {doc.sections.map(section => (
              <section key={section.heading}>
                <h2 className="text-sm font-bold text-white sm:text-base">{section.heading}</h2>
                {section.paragraphs?.map(paragraph => (
                  <p key={paragraph} className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-[13px]">
                    {paragraph}
                  </p>
                ))}
                {section.bullets ? (
                  <ul className="mt-2 space-y-1.5">
                    {section.bullets.map(bullet => (
                      <li
                        key={bullet}
                        className="flex items-start gap-2 text-xs leading-relaxed text-slate-400 sm:text-[13px]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#F97316]"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
              Encrypted in transit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Read-only by default
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Effective December 2026
            </span>
          </div>
        </TacticalPanel>
      </main>

      <SiteFooter />
    </div>
  )
}
