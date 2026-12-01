# AGENTS.md

## Project
Loose Ends is an autonomous business operations OS and revenue/outreach workflow system. Core app code lives in `src/`, database migrations and edge functions in `supabase/`, tests in `tests/`, and GTM/field assets in `gtm/`. Keep money math in integer cents (`BIGINT`) and enforce owner approval gates (`observe` / `draft_and_approve`) on external actions, billing, and state mutations.

## Commands (agents may run these without asking)
- typecheck: `npm run typecheck` (or `npm.cmd run typecheck` on Windows)
- test: `npm test` (or project test runner in `tests/`)
- build: `npm run build`
- secret-scan: `node scripts/scan-dist-secrets.mjs`

## Ownership & Boundaries
- `src/` and `supabase/`: Feature/schema work only when explicitly requested; never put hardcoded sandbox/mock data into authenticated views (keep demo data isolated to `/demo`).
- `gtm/`: Field scripts, leave-behinds, and GTM collateral; keep changes scoped to GTM when asked for GTM deliverables.
- `.env*`, secrets, billing/collection, Stripe/tax settings, and outbound messages/emails/replies: **never** modify, send, or enable without explicit owner approval.

## Done Means
- Relevant typecheck, test, and build/secret-scan commands pass with 0 errors.
- Every file, behavior, or metric claim cites a repo-relative path and 1-based line number, or a command output.
- Any unmeasured or unverified item (including blocked reads, unconfirmed counts, or uncollected revenue) is explicitly marked `not measured` / `unverified`.
- End with a concise summary under 15 lines.

## Never
- Push to `origin/main`, deploy edge functions/apps, send external messages, or trigger paid/quota-heavy runs unless explicitly instructed.
- Invent metrics, convert draft/unpaid items or raw leads into revenue/orders, or claim "looks good" without checking the actual files/outputs.
- Edit outside owned paths without calling out the exact files and reason.
