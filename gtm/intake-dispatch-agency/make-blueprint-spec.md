# Make.com blueprint spec — Outbound Scout Router (Stage 3) and Stripe webhook listener (Stage 5)

Manual wiring only. This file is not a Make.com export and does not deploy scenarios.

**Command Hub:** [AI Command Hub — Grok & Google Relay](https://docs.google.com/spreadsheets/d/1V4qBF4sLoEfFz-rukvtsuzlkGKeFlLFyjhNMvsErPjc/edit)  
**Relay tab:** `Loose Ends Relay`  
**Mailbox:** `justin@looseendsos.app`  
**Schema:** `gtm/intake-dispatch-agency/relay-schema.json`

Keep both scenarios **OFF** until `checklist.md` is complete. Default Control Tower `SWARM_MODE` after provisioning: `PAUSED`.

---

## Shared guards (every route, both scenarios)

Evaluate in this order. Fail closed.

1. **Kill switch** — Read Control Tower `SWARM_MODE`.
   - Missing or `PAUSED` → stop. No Gmail draft. No Stripe call. No Relay write except an optional Swarm_Log `kill_switch_block`.
   - `SHADOW` → sheet + Swarm_Log only. No Gmail draft. No Stripe object.
   - `LIVE` → continue, still draft-only / human-gated.
2. **Lock** — If `Lock_Flag = LOCKED_BY_GOOGLE`, skip the row (Stage 3). Stage 4 Google_Intake owns that lock (15-minute TTL).
3. **Terminal statuses** — Skip `Sent`, `Replied_Warm`, `Replied_No`, `Unsubscribed`, `Paid`.
4. **Credit cap** — If this lead already has `pass_count = 1` for this stage in Swarm_Log, skip. Max 1 pass per lead per stage.
5. **Errors** — On HTTP 429 or any module error: write one Swarm_Log error event and **stop**. Disable automatic retries on the scenario (Make.com error handler: Ignore / Break, **not** Retry loop).
6. **Handoff** — Modules pass `botHandoffEnvelope` JSON only. Never attach raw CSV.

---

## Scenario A — Make.com Outbound Scout Router (Stage 3)

### Trigger
- **App:** Google Sheets → Watch Rows *or* scheduled Search Rows.
- **Schedule:** Weekdays, after the 8:00 AM ET Grok_Scout sweep and after Stage 2 qualification. Suggested: **10:00 AM ET** weekdays (human morning block ends at 11:00 AM ET per the 90-day blueprint). Exact clock is an owner choice in Make.com.
- **Sheet:** AI Command Hub / `Loose Ends Relay`.

### Filter (all must pass)
| Field | Condition |
|---|---|
| `SWARM_MODE` | `LIVE` (SHADOW may update sheet only; see guards) |
| `Lock_Flag` | `OPEN` |
| `Status` | `Enriched_By_Grok` |
| `Qualified_Tier` | `A` or `B` or `C` |
| `Draft_Subject` | not empty |
| Stage 3 pass | not already logged |

`Qualified_Tier`, `Leak_Estimate_USD`, and `evidence_refs` are Stage 2 outputs. Stage 2 is **not** this Make scenario. Stage 2 bots (read-only):

1. QuickBooks Leak Hunter  
2. Jobber-to-QuickBooks Ghost-Job Catcher  
3. Gusto Payroll & Job-Labor Leak Checker  

They write compact envelopes with `Qualified_Tier` (`A` \| `B` \| `C`), `Leak_Estimate_USD`, and `evidence_refs`. Browser-local CSV processing stays at `https://looseendsos.app/check`. MCP read endpoint: `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/loose-ends-mcp`.

### Router
One route per `Qualified_Tier`. Same draft rules on every route. Tier only changes the opening line, not the price list.

**Pitch hooks (Stage 3 brief):**
- Free 60-sec `/check` at `https://looseendsos.app/check`
- `$249` 48-Hr Pilot (`$500+` found or `$0`) — `Offer_ID = pilot_249`
- `$199/mo` Single-Shop — `Offer_ID = single_shop_monthly`
- `$499/mo` Firm Partner — `Offer_ID = bookkeeping_partner_monthly`

**Wording alignment (owner decision, do not silently rewrite):**
- Brief + 14-day pipeline Send Queue + 90-day blueprint: **60-sec / 60-second** `/check`.
- `gtm/day-one-outreach-kit.md`: **5-minute** browser-local CSV check.
- `/check` UI (`src/features/check/InstantLeakCheckPage.tsx`) states browser-local / no login / no upload and does **not** state a duration.
- Until Justin picks one duration, drafts should say “free browser-local check at https://looseendsos.app/check”.

**Pricing alignment (owner decision):**
- `AGENTS.md` and `team/scoreboard.md`: `$199/mo` unlimited seats, never `$249`, 48-hour free Shadow Audit (`$500+` found or `$0`).
- `gtm/day-one-outreach-kit.md` and `src/lib/pricing.ts`: 48-hour audit `$1,500`.
- 90-day blueprint + 14-day pipeline + `stripe-webhook` `pilot_249`: `$249` 48-Hr Pilot.

This router honors the Stage 3 brief hooks and flags the conflicts. Justin_Manual chooses the live offer before any send.

### Draft module (Gmail)
- **Mode:** Create a Draft. **Never** Send an Email.
- **Connection / From:** Google Workspace user `justin@looseendsos.app`.
- **To:** prospect email parsed from `Contact_Info` when an address exists. If the row is phone-only, do not draft; set `Notes_and_Signals` += `needs_email` and stop.
- **Subject:** Relay `Draft_Subject`.
- **Body:** Justin Cooper, singular I/me, plain English. Daily cap **10–15** drafts/day across the scenario.
- **Mandatory footer:**

```
421 Hill Street, Parkersburg, WV 26104 | Reply STOP to opt out.
```

- After draft create: set `Status = Draft_Ready`, `Owner_Bot = Make_Outbound_Scout_Router`, Stage 3 pass = 1.
- Append Swarm_Log.

### Justin_Manual gate
- Daily **4:30 PM ET** (15–20 min).
- Human reviews `Draft_Ready` and `Replied_Warm`.
- Only Justin sends. Make.com must not include a Send module.

---

## Scenario B — Stripe webhook listener (Stage 5)

### Existing production webhook (already in repo docs)
`https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/stripe-webhook`

That Edge Function already verifies HMAC (`supabase/functions/stripe-webhook/index.ts`). This Make scenario is a **Relay reconciliation listener**, not a replacement for that function.

**TODO (manual):** In Stripe Dashboard, confirm the live endpoint URL and whether a second Make.com Custom Webhook is required. Do not invent a Make webhook URL. Record the real Make webhook URL in the password manager, not in git.

### Trigger
- Stripe event types to subscribe (minimum):
  - `checkout.session.completed`
  - `invoice.paid`
  - `invoice.payment_failed`
  - `charge.refunded` (refunds stay Justin_Manual; log only)

### Filter
1. `SWARM_MODE` is `LIVE` or `SHADOW` (SHADOW logs only; do not change `Payment_Status` to `Paid` in SHADOW — log `webhook_seen_shadow`).
2. Event metadata or client reference maps to a Relay `Lead_ID`. If mapping is missing → Swarm_Log `unmapped_stripe_event` and stop.
3. Idempotency: compute `hash(Lead_ID + Offer_ID + Billing_Period)`. If Swarm_Log already stored this key with `Payment_Status = Paid`, ignore the duplicate.

### Canonical Offer_ID match
| Offer_ID | Match rule |
|---|---|
| `pilot_249` | price `price_1UknbqIS04s94hSMQqDrPO4q` or metadata `pilot_249`; amount 24900 cents |
| `single_shop_monthly` | price `price_1URCPvIS04s94hSMFJ9azsC8` or metadata `single_shop_monthly` / `revenue_recovery`; 19900 cents |
| `bookkeeping_partner_monthly` | Payment Link `https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08`; Price ID = env `STRIPE_PRICE_ID_BOOKKEEPING_PARTNER` (**TODO** if unset) |
| `founding_10_annual` | `https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07` |
| `deep_recovery_sprint` | `https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06`; 150000 cents |

### Router
- **Paid path:** Stripe `payment_status = paid` (or `invoice.paid`) **and** amount + Offer_ID match the Relay row → set `Payment_Status = Paid`, `Status = Paid`. Append immutable Swarm_Log.
- **Mismatch path:** paid event whose amount or Offer_ID does not match → `Payment_Status = Mismatch`. Do not set `Status = Paid`. Append Swarm_Log. Leave for Justin_Manual.
- **Failed path:** `invoice.payment_failed` → leave `Payment_Status = Unpaid`. Log only.

### Billing_Agent draft creation (before the webhook)
Triggered only when Justin_Manual sets `Status = Scope_Approved`. See `prompts/billing-agent.md`. Make.com may create the draft invoice/checkout **only** in `LIVE`, with header `Idempotency-Key = hash(Lead_ID + Offer_ID + Billing_Period)`. Never charge. Never email the link.

Deals **over $1,500** → `Status = Escalated`, no Stripe draft.

---

## Scenario toggles
| Scenario | Default | Turn ON only when |
|---|---|---|
| A Outbound Scout Router | OFF | checklist complete, `SWARM_MODE` still `PAUSED` until Justin sets `SHADOW` then `LIVE` |
| B Stripe webhook listener | OFF | Stripe endpoint confirmed, Swarm_Log exists, Offer_ID column exists |

Never enable Scenario A Send. There is no Send module in this spec.
