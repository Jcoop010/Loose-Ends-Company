# Loose Ends OS — Owner's Operating Manual

One-page plain-English cheat sheet for running **Loose Ends OS** (`https://looseendsos.app`) without tool bloat or wasted local RAM.

---

## 1. The 4 Departments (When to Open What)

| Department | Primary Tools | When to Open |
| :--- | :--- | :--- |
| **1. Command Center** | **Antigravity** (`impeccable`, `ui-ux-pro-max`), **AGENTS.md**, **HANDOFF.md** | Planning, architecture, UI/UX design, Supabase/browser QA, and release sign-off. |
| **2. Building & Shipping** | **GitHub Codespaces** (Node 22), **OpenCode + Copilot Student** (Context7 MCP, Playwright MCP, `no_done_while_red.mjs`), **Vercel Pro** | Heavy builds/tests when local 7.7 GB RAM is tight, PR verification (`typecheck` + `test` + `build` + `scan-dist-secrets`), and production deploys (`main`). Keep **Ollama stopped** unless working offline. |
| **3. 24/7 Live Engine** | **Supabase** (Postgres, RLS, Edge Functions + MCP), **Stripe** (`$199/mo` Unlimited Seats), **Resend**, **ImprovMX** (`justin@looseendsos.app`), **Sentry** (next hook) | Customer data, billing/webhooks, transactional email, domain email forwarding, and live error monitoring. |
| **4. Demos & Visuals** | Headed **Playwright `recordVideo`** scripts, **Remotion** / **Invideo** | Capturing product demos and launch videos automatically—**never** manually screen-record. |

**Anti-Bloat Rule:** Never add duplicate infrastructure (Heroku, DigitalOcean, MongoDB, Datadog, Azure, Camber, Emergent, LocalStack, Notion) unless explicitly needed.

---

## 2. "Ready to Click" Student Pack Checklist (3 Items)

1. **Sentry + Sentry MCP:** Claim Sentry in GitHub Student Pack, then wire `https://mcp.sentry.dev/mcp` into OpenCode for live production error triage.
2. **Stripe `$25` Fee Credit:** Claim the Stripe Student Pack perk to offset processing fees on early `$199/mo` subscriptions.
3. **1Password Developer Tools:** Claim 1Password and back up your **Supabase**, **Stripe**, **Resend**, and **MCP gateway** keys in one encrypted vault.

---

## 3. Launch GitHub Codespaces in 2 Steps

1. Open `Loose-Ends-Company` on GitHub → click **`<> Code`** → **`Codespaces`** → **`Create codespace on main`**.
2. Wait for `npm ci` to finish automatically (ports `3000` and `5173` auto-forward, with zero Playwright browser install delay), then run `npm run dev` or the 4-command PR gate (`npm run typecheck`, `npm test`, `npm run build`, `node scripts/scan-dist-secrets.mjs`).
