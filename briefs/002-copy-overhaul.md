# Brief 002: Professional copy overhaul

**Status:** in review

## Goal

Every public and demo-facing line on looseendsos.app reads like professional launch copy, written in plain English for owners. The site sells one offer: the $199/mo unlimited-seats plan, backed by "Find $500+ in hidden leaks in 48 hours, or pay $0." The live demo is the secondary path.

## Why

This is Justin's first business launch. The old copy was full of engineering jargon (deterministic, integer-cent, air-gapped, k-anonymity, Live OS). It pitched four competing offers: a free 10-minute audit, a paid pilot, the $199 plan, and the demo. One page, `/revenue-checkup.html`, said "No recovery guarantees," which contradicted the guarantee.

## Context

- Repo: `Jcoop010/Loose-Ends-Company`
- Live site: https://www.looseendsos.app
- Approved copy review (Page): "Loose Ends OS — Copy Overhaul". Grok Bot drafted it, Gemini critiqued it over two rounds, and Justin approved it on Dec 2, 2026.
- Full before/after source: `/workspace/loose-ends-copy-overhaul/copy_overhaul.md` (Grok Bot box). The key rows are summarized below.
- Supersedes brief 001 / PR #88, which only added the hero guarantee.

### Owner decisions (Dec 2, 2026)

1. **One offer.** The $199/mo unlimited-seats plan is the offer, Start Free Shadow Audit is the primary CTA, and "Try the live demo" is the secondary. The free 10-minute audit and "Request a Demo / Leak ROI" framings are removed.
2. **Company name** is "Loose Ends" everywhere, not "Loose Ends Co."
3. **Retire `/revenue-checkup.html`.** The file is deleted, and `/revenue-checkup.html` and `/revenue-checkup` 301 to `/`.
4. **Hero.** The headline is "Stop losing money to unbilled work and unpaid invoices." The eyebrow, subhead, guarantee, and buttons are listed below.
5. **Competitor figures.** Use the softened, unsourced-claim-free versions in the comparison table.
6. **Keep claims honest.** Don't claim automation that isn't verified live. Use "drafts" and "you approve" wording.

### Voice and style rules

- Lead with the money. Write in plain English for owners and stay calm and specific. You stay in control, and there is one offer and one path.
- Use sentence case for headlines, buttons, labels, nav, and toasts. Product names keep their capitals: Loose Ends OS, Shadow Mode, Command Center, Autonomy Dial.
- Banned on public and demo screens: deterministic, integer-cent, penny-accurate, air-gapped, k-anonymity, co-mingled, Postgres, Live OS, bloat, SaaS tax, "Zero ___" slogans, URL paths in labels, and 1-Click/1-Tap.
- Write "$199/mo" in the UI. Ranges use an en dash. Use at most one em dash per block.

### Key approved copy

| Area | New copy |
|---|---|
| `<title>` | Loose Ends OS — Stop losing money to unbilled work |
| Meta description | Find $500+ in hidden leaks in 48 hours, or pay $0. Loose Ends OS flags unbilled work, unpaid invoices, and duplicate charges. $199/mo. |
| OG/Twitter description | Find $500+ in hidden leaks in 48 hours, or pay $0. Quotes, invoices, and collections in one system. Unlimited seats. |
| Hero eyebrow | Tie up every loose end. |
| Hero H1 | Stop losing money to unbilled work and unpaid invoices. |
| Hero subhead | Upload your QuickBooks, Zoho, or Stripe export. Shadow Mode flags unbilled work, unpaid invoices, and duplicate charges, with proof, while your live books stay untouched. |
| Hero guarantee | Find $500+ in hidden leaks in 48 hours, or pay $0. · $199/mo with unlimited seats. |
| Hero CTAs | Start Free Shadow Audit (`#audit`) · Try the live demo (`/demo`) |
| Nav | Product · Compare · Pricing · Leak calculator · 48-hour pilot · Sign in · Try the demo |
| Pricing | One flat price. Everything included. · $199/mo · unlimited seats · Month-to-month. No setup fee. Cancel anytime. |
| Pilot | The 48-hour pilot · Our guarantee: if we don't find at least $500 in recoverable revenue or wasted spend within 48 hours, you pay $0. · Start Free Shadow Audit |
| Request form (`#audit`) | Start your free shadow audit · No payment is taken on this form. · Start Free Shadow Audit |
| Calculator | One name everywhere: "Leak calculator." Assumptions are labeled as assumptions. |
| Demo tour | Demo tour · Step N of 5 · Sample data from a fictional HVAC company. Nothing you do here is saved. |
| Footer | © {year} Loose Ends. Operations, closed cleanly. |
| Per-route titles | `/calculator` is "Leak calculator — Loose Ends OS" and `/demo` is "Live demo — Loose Ends OS" (`src/lib/usePageMeta.ts`) |

## Files allowed to touch

- `index.html`, `vercel.json`, `public/site.webmanifest`, `public/revenue-checkup.html` (delete), `public/downloads/customer-follow-up-starter-kit.html` (company name only)
- `src/features/landing/LandingPage.tsx`, `src/features/landing/PublicAuditLeadForm.tsx`
- `src/features/calculator/CalculatorPage.tsx`, `src/lib/growth/leakCalculatorEngine.ts` (preset labels only)
- `src/features/demo/WalkthroughBanner.tsx`, `src/features/demo/DemoWorkspacePage.tsx`, `src/features/demo/RoiAuditCalculatorModal.tsx`
- `src/features/workspaces/shadow-mode/ShadowModePage.tsx`
- `src/components/shell/AuthGate.tsx`, `src/components/ui/ErrorBoundary.tsx`
- `src/lib/usePageMeta.ts` (new)
- Tests that assert old copy: `tests/shadow-mode-engine.test.mjs`, `tests/guided-sales-demo.test.mjs`, `tests/sales-launch-journey.test.mjs`, `tests/sales-onboarding-readiness.test.mjs`

## Steps

1. Apply the approved rewrite rows. Text changes only, with no layout or styling changes, except the hero guarantee block, which reuses the pricing banner's styling.
2. Point every primary CTA at the pilot request form (`#pilot`). Keep a `#audit` anchor so old links still land on the form.
3. Delete `public/revenue-checkup.html` and add the `vercel.json` redirects.
4. Update the tests that asserted the old copy, and add guards for one offer and for the retired page.
5. Run the Gemini final copy check and apply any clearly better fixes.

## Done checks

- [x] `npm run typecheck` passes with 0 errors
- [x] `npm test` passes (53 suites)
- [x] `npm run build` passes
- [x] Hero shows the new H1, the guarantee, and the CTAs "Start Free Shadow Audit" and "Try the live demo"
- [x] No "Free 10-Minute", "Request a Demo / Leak ROI", or "Loose Ends Co." in `src/` or `public/`
- [x] `/revenue-checkup.html` is removed and redirects to `/`
- [ ] Screenshots: desktop and mobile of the preview homepage (attached to the PR)

## Out of scope

- Do not push to `main` or merge this work unless the owner explicitly asks.
- Do not change Stripe prices, secrets, or send outbound messages.
- There is no real pilot checkout yet. The primary CTA goes to the existing request form, labeled honestly as the pilot request with no payment taken. Checkout uses the live $199/mo Stripe price.
- Deep in-app workspace panels (AutonomousSandboxPanel and the other workspaces) get a follow-up sweep using the same style guide.
- `docs/legal/*` keeps its current entity wording until the owner confirms the legal entity name.

## Notes for reviewer

- Look first at the hero, the pilot form, and the pricing section on the Vercel preview.
- Gemini's final pass caught a missing period in the Shadow Mode scan toast. That's fixed, and the plurals are now handled in code instead of "(s)".
- The industry dropdown labels in the request form changed. They are stored as free text on new leads, so older leads keep the old labels.
