# Brief 001: Align public pricing and add the 48-hour guarantee to the hero

**Status:** in review

## Goal

Public marketing surfaces for Loose Ends OS must show the real price — **$199/mo, unlimited seats** — and the landing hero must mention the pilot guarantee: **Find $500+ in hidden leaks in 48 hours—or pay $0** (the $249 pilot).

## Why

A pricing mismatch on the leak estimator or landing page undercuts trust at launch. The guarantee is a core offer and is currently missing from the hero. This brief is the first real task for the AI team workflow.

## Context

Checked against `main` at SHA `32fc320dadcf4279733f9ed208987abfd4decbba` and the live site on 2026-12-02 (America/New_York).

### Pricing — current source of truth (already $199/mo on main and on the live site)

A repo-wide search did **not** find a leftover `"$100/mo"` Loose Ends subscription price on current `main`. The leak estimator already uses $199. If you still see $100/mo in a browser, treat it as a stale deploy or a cached asset and find the remaining string. Otherwise, confirm the $199 path is consistent and add a regression test so $100 cannot come back.

Canonical constant:

- `src/lib/growth/leakCalculatorEngine.ts` — `export const LOOSE_ENDS_MONTHLY_CENTS = 19_900 // $199.00/mo flat unlimited seats`

Display that uses it (or hardcodes the same $199):

- `src/features/calculator/CalculatorPage.tsx` — header copy "Flat $199/mo unlimited seats"; intro uses `formatCalculatorDollars(LOOSE_ENDS_MONTHLY_CENTS)/mo unlimited seats`; formula note "vs flat $199/mo unlimited seats"; payback line "Break-even on flat $199.00/mo"
- `src/features/demo/RoiAuditCalculatorModal.tsx` — `const WORKSPACE_MONTHLY_COST = 199` (dollars, not cents; subtracted from monthly recovered cash)
- `src/features/landing/LandingPage.tsx` — nav "$199/mo Flat Pricing"; hero "$199/month" and "$199/mo flat, unlimited seats"; pricing section "One flat plan. Every module included."
- Live estimator: https://www.looseendsos.app/calculator (shows "flat $199/mo unlimited seats" as of this check)
- Live landing: https://www.looseendsos.app/ (shows $199/month; no 48-hour guarantee in the hero)

Other $199 mentions exist in docs (`README.md`, `docs/legal/TERMS.md`, `public/revenue-checkup.html`, and others). Only change those if they still show a wrong Loose Ends subscription price.

Ignore false positives such as "overdue invoices over $1000" in `src/lib/autonomousOs/enterpriseEngine.ts` and `src/components/shell/CommandBarModal.tsx`.

### Guarantee — missing from the hero

A repo-wide search for `48 hours`, `pay $0`, `$249`, and `hidden leaks` returned no matches. The executive hero in `src/features/landing/LandingPage.tsx` (the dark `#0D1B2A` section under the comment `{/* Executive Hero */}`) talks about Shadow Mode and $199/month but does **not** mention the guarantee or the $249 pilot.

Exact guarantee wording to add (do not paraphrase): **Find $500+ in hidden leaks in 48 hours—or pay $0.**

Also mention that this is the **$249 pilot**. Do not invent extra legal terms. Do not present the guarantee as applying to the $199/mo plan unless existing approved copy already says that — keep it tied to the $249 pilot.

### Agent rules

Read `AGENTS.md`. Keep money in integer cents where the code already does. Do not push to `main`.

## Files allowed to touch

- `src/lib/growth/leakCalculatorEngine.ts`
- `src/features/calculator/CalculatorPage.tsx`
- `src/features/demo/RoiAuditCalculatorModal.tsx`
- `src/features/landing/LandingPage.tsx`
- `tests/` (add or update a focused regression test only)
- `public/revenue-checkup.html` only if it still shows a wrong Loose Ends subscription price

## Steps

1. Search the repo (and spot-check the live site) for Loose Ends subscription prices that are not $199/mo or the $249 pilot. Cite every leftover path and line. Do not "fix" comparison prices for other tools (for example "$49–$129/user" in the landing comparison table).
2. If any Loose Ends price is still $100/mo (or another wrong amount), change it to $199/mo unlimited seats. Prefer a single shared constant (`LOOSE_ENDS_MONTHLY_CENTS`) instead of scattering new hardcoded `$199` strings. If `RoiAuditCalculatorModal.tsx` stays on a dollar constant, leave a comment that it must stay in sync with `LOOSE_ENDS_MONTHLY_CENTS`, or switch it to that constant.
3. If pricing is already correct everywhere in scope, do not rewrite those files just for style. Record the paths you checked in the PR body and add a regression test so a `$100/mo` (or `10_000` cent) Loose Ends monthly price cannot be reintroduced without failing CI.
4. In the landing hero (`src/features/landing/LandingPage.tsx`), add a clear, visible mention of the guarantee: **Find $500+ in hidden leaks in 48 hours—or pay $0**, and that this is the **$249 pilot**. It should be readable on mobile, not only in small footnote text. Do not hide the existing $199/mo unlimited-seats messaging.
5. Run the done checks, screenshot `/` (hero) and `/calculator`, open a PR from `brief/001-pricing-and-guarantee`, and set this brief's Status to `in review`.

## Done checks

- [ ] Repo-wide search finds no leftover Loose Ends subscription price of `$100/mo` (or `$100/month`, or `10000` / `10_000` cents used as the Loose Ends monthly plan). False positives like "$1000" invoices are documented, not "fixed."
- [ ] `/calculator` shows **$199/mo** (unlimited seats) for the Loose Ends plan, consistent with `LOOSE_ENDS_MONTHLY_CENTS` in `src/lib/growth/leakCalculatorEngine.ts`.
- [ ] Landing hero on `/` visibly includes the exact guarantee **Find $500+ in hidden leaks in 48 hours—or pay $0** and mentions the **$249 pilot**.
- [ ] Existing $199/mo unlimited-seats copy on the landing page remains accurate.
- [ ] A regression test fails if the estimator's Loose Ends monthly price is not 19_900 cents (or the shared constant equivalent).
- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] Screenshots attached to the PR: landing hero (desktop and a mobile width) and `/calculator` showing $199/mo

This repo has no separate lint script in `package.json`. Typecheck stands in for lint.

## Out of scope

- Do not push to `main` or merge.
- Do not change Stripe price IDs, checkout Edge Functions, `.env` files, or live billing.
- Do not rewrite legal docs, announcements, or mission docs unless they still show a wrong live subscription price; if you find one, list it in the PR and leave it unless it is in the allowed files list.
- Do not add new pricing tiers or change the $199 or $249 amounts.
- Do not deploy to Vercel.

## Notes for reviewer

- Implementation is on branch `brief/001-hero-guarantee`. The hero in `src/features/landing/LandingPage.tsx` now includes the exact guarantee and a $249 pilot line, placed before the existing /demo CTA, using the same ShieldCheck + tangerine-border treatment as the pricing-section pilot banner.
- The $100/mo estimator issue was reported earlier, but it is **already corrected** on current `main` and on the live `/calculator` page. The valuable remaining work is (1) a regression test and a leftover-string audit, and (2) adding the guarantee to the hero.
- If Gemini or a reviewer still sees $100/mo, ask for the exact URL and a screenshot; it may be an old preview deployment.
- Preferred implementation branch: `brief/001-pricing-and-guarantee`.
- After implementing, paste this brief plus the PR diff into Gemini Pro using `briefs/PROMPTS.md` and save the answer to `briefs/reviews/001-gemini.md` or the Drive Reviews folder.
