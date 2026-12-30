# AGENTS.md

## Project
Loose Ends is an autonomous business operations OS and revenue/outreach workflow system (`https://looseendsos.app`). Core app code lives in `src/`, database migrations and edge functions in `supabase/`, tests in `tests/`, GTM/field assets in `gtm/`.

## Permanent Launch & Engineering Rules (cache-stable — read first, 95% prompt-cache savings)
- **Pricing & Positioning:** Always `$199/mo` Unlimited Seats (never `$249`), 48-hour Free Read-Only Shadow Audit (`$500+` found or `$0`), headline `"Prove it before you switch."` (never `"Zero-migration proof."`).
- **Brand & UI:** Dark-navy `#0F172A` / burnt-orange `#EA580C`, Octopus `LE` logo mark. Hide all toasts, sandbox banners, and debug labels in any promo or screenshot capture.
- **Database & Financial Integrity:** All money integer-cent verified (`BIGINT` / integer cents). No `DROP POLICY` or destructive schema drops in Supabase migrations—use `if not exists` guards and enforce `is_workspace_owner(workspace_id)` RLS.
- **Verification Gate:** Never call a build "done" without `npm run typecheck`, `npm run build`, `npm test`, and real-browser desktop + mobile checks with zero console errors.
- **Safety:** Ask before deleting files, pushing paid filings, spending money, sending external messages, or publishing to production.

## Commands (agents may run these without asking)
- typecheck: `npm run typecheck` (or `npm.cmd run typecheck` on Windows)
- test: `npm test` (or project test runner in `tests/`)
- build: `npm run build`
- secret-scan: `node scripts/scan-dist-secrets.mjs`

## PR Gate (OpenCode, Pattern 03)
`npm run typecheck` + `npm test` + `npm run build` + `node scripts/scan-dist-secrets.mjs` — all 0 errors / 0 secret matches before any merge consideration. Build + secret-scan documented in `.agents/hooks/no_done_while_red.mjs`.

## Ownership & Boundaries
- `src/` and `supabase/`: feature/schema work only when explicitly requested; never put hardcoded sandbox/mock data into authenticated views (keep demo data isolated to `/demo`).
- `gtm/`: field scripts, leave-behinds, and GTM collateral; keep changes scoped to GTM when asked for GTM deliverables.
- `.env*`, secrets, billing/collection, Stripe/tax settings, and outbound messages/emails/replies: **never** modify, send, or enable without explicit owner approval.

## Done Means
- Relevant typecheck, test, build/secret-scan, and real browser checks (desktop + mobile, zero console errors) pass with 0 errors.
- Every file, behavior, or metric claim cites a repo-relative path and 1-based line number, or a command output.
- Any unmeasured or unverified item is explicitly marked `not measured` / `unverified`.
- End with a concise summary (3–5 short lines of plain English).

## Never
- Push to `origin/main`, deploy edge functions/apps, send external messages, or trigger paid/quota-heavy runs unless explicitly instructed.
- Invent metrics, convert draft/unpaid items or raw leads into revenue/orders, or claim "looks good" without checking actual files/outputs.
- Edit outside owned paths without calling out the exact files and reason.

## Operating System & Stack Rules
- **Prod Stack:** Vercel Pro (`looseendsos.app`), Supabase (Postgres/RLS/Edge Functions + MCP gateway), Stripe (`$199/mo` Unlimited Seats), Resend, ImprovMX (`justin@looseendsos.app`).
- **Agent Relay:** Antigravity primary (`impeccable`, `ui-ux-pro-max`); OpenCode + Copilot Student fallback (Context7 MCP, Playwright MCP, `no_done_while_red.mjs`); Ollama offline-only (keep stopped on 7.7 GB RAM).
- **Cloud-First:** Prefer GitHub Codespaces for heavy builds/tests when local RAM is tight.
- **Demos:** Never ask the founder to manually screen-record; use headed Playwright `recordVideo` scripts.
- **Anti-Bloat:** Never suggest or add duplicate infrastructure (Heroku, DigitalOcean, MongoDB, Datadog, Azure, Camber, Emergent, LocalStack, Notion) unless explicitly requested.
- **Next Prod Hook:** Wire Sentry MCP (`https://mcp.sentry.dev/mcp`) into OpenCode once Sentry is claimed.

## Software Factory Quality Rules
- **5-State Workflow:** `To Plan` → `In Dev` → `In Verification` → `Awaiting Approval` → `Merged`.
- **No Proof, No Merge:** UI and feature changes require a verified Playwright screenshot or video clip before marking `Awaiting Approval`.
- **Delete Bad Example → Write a Rule:** Whenever QA catches a bug or UI regression, fix the root cause, remove the bad pattern so agents do not copy it, and add one deterministic test or lint rule.
- **Hard Human Gates:** Auth, Stripe/billing, external emails/DMs, and production deploys always require explicit human approval.
- **Scoped Delivery:** 1 scoped commit/PR per bug or feature.
