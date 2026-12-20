# Manual setup checklist — Intake & Dispatch Agency relay

Owner-only steps. Nothing in this folder sends email, charges cards, or deploys functions.

Work top to bottom. Leave `SWARM_MODE = PAUSED` until the last section.

---

## 0. Assets reused (already exist)

| Asset | Location |
|---|---|
| AI Command Hub spreadsheet | `https://docs.google.com/spreadsheets/d/1V4qBF4sLoEfFz-rukvtsuzlkGKeFlLFyjhNMvsErPjc/edit` |
| Live Relay columns | `Lead_ID` … `Notes_and_Signals` on tab `Loose Ends Relay` |
| Live leads | `LE-001` … `LE-012` (all `Status = New`, `Lock_Flag = OPEN` as of 2026-12-20) |
| MCP endpoint | `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/loose-ends-mcp` (`public/.well-known/ard.json`) |
| Browser-local check | `https://looseendsos.app/check` |
| CAN-SPAM footer | `src/lib/canSpamGuard.ts` and `src/lib/growth/regionalScoutEngine.ts` |
| `$199/mo` Price ID | `price_1URCPvIS04s94hSMFJ9azsC8` |
| `$249` pilot Price ID | `price_1UknbqIS04s94hSMQqDrPO4q` (`STRIPE_PRICE_ID_PILOT_249` fallback) |
| `$499/mo` partner Payment Link | `https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08` |
| `$999/yr` annual Payment Link | `https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07` |
| `$1,500` shadow-audit Payment Link | `https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06` |
| Stripe webhook (Supabase) | `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/stripe-webhook` |
| Pitch-hook sources | Stage 3 brief; 14-day pipeline Send Queue; 90-day blueprint; `gtm/day-one-outreach-kit.md` |

**Not found (do not invent):**
- A file or Drive doc titled **Master Dossier**
- A **Swarm_Log** tab
- A **SWARM_MODE** cell on Control Tower
- The **15 MOV trades shops** (Relay currently stops at LE-012)
- Hardcoded Stripe Price IDs for `STRIPE_PRICE_ID_BOOKKEEPING_PARTNER` and `STRIPE_PRICE_ID_DEEP_RECOVERY_SPRINT`
- A public `$199/mo` or `$249` `buy.stripe.com` link in `src/lib/pricing.ts`

---

## 1. Google Workspace Admin — `justin@looseendsos.app`

- [ ] Confirm the Loose Ends OS mailbox is `justin@looseendsos.app` (ImprovMX / Workspace). Do not route agency mail through a personal Gmail account.
- [ ] Confirm inbound MX for `looseendsos.app` delivers to the Workspace inbox Google_Intake will watch.
- [ ] In Gmail settings for `justin@looseendsos.app`, disable any auto-reply that would send without the 4:30 PM ET review, or keep auto-reply off.
- [ ] Create a Gmail label `LE-Relay-Drafts` for Stage 3 / Stage 4 drafts.
- [ ] Confirm send-as is `Justin Cooper <justin@looseendsos.app>`.
- [ ] Daily cap: 10–15 outbound messages, human-sent only.

---

## 2. AI Command Hub sheet changes

Spreadsheet: `1V4qBF4sLoEfFz-rukvtsuzlkGKeFlLFyjhNMvsErPjc`

### Control Tower
- [ ] Add a labeled cell **SWARM_MODE** with data validation: `PAUSED` | `SHADOW` | `LIVE`.
- [ ] Set initial value **`PAUSED`**.
- [ ] Add **Approval_Window_ET** = `16:30`.
- [ ] Add **Outbound_Mailbox** = `justin@looseendsos.app`.
- [ ] Add **Daily_Send_Cap** = `15` (allowed 10–15).

### Loose Ends Relay — keep existing columns, then add
Existing (do not rename):  
`Lead_ID, Company, Segment, Contact_Info, Location, Offer_Hook, Owner_Bot, Status, Lock_Flag, Last_Touch_Date, Next_Action_Date, Draft_Subject, Notes_and_Signals`

Add:
- [ ] `Qualified_Tier` (`A` \| `B` \| `C` \| blank)
- [ ] `Leak_Estimate_USD`
- [ ] `Leak_Estimate_Cents` (integer cents)
- [ ] `evidence_refs` (compact JSON array, not CSV)
- [ ] `Offer_ID`
- [ ] `Payment_Status` (`Unpaid` \| `Paid` \| `Mismatch` \| blank)
- [ ] `Billing_Period`
- [ ] `Idempotency_Key`
- [ ] `Lock_Expires_At`
- [ ] `Pass_Count_Stage`

Status validation should include:  
`New`, `Enriched_By_Grok`, `Draft_Ready`, `Sent`, `Replied_Warm`, `Booking_Requested`, `Escalated`, `Replied_No`, `Unsubscribed`, `Scope_Approved`, `Paid`

Lock_Flag validation: `OPEN` | `LOCKED_BY_GOOGLE`

### Swarm_Log (new tab — does not exist yet)
- [ ] Create tab **Swarm_Log**
- [ ] Columns: `Event_ID, Timestamp, Actor, Stage, Lead_ID, Action, From_Status, To_Status, SWARM_MODE, Lock_Flag, Offer_ID, Payment_Status, Idempotency_Key, evidence_refs, Notes`
- [ ] Protect the tab so bots can **append** and nobody edits historical rows.

### Lead coverage
- [ ] Keep `LE-001` … `LE-012`.
- [ ] **TODO:** add the 15 MOV trades shops as new rows (`LE-013` onward) with `Status = New` and `Lock_Flag = OPEN`. Do not invent shop names in git.

---

## 3. Read-only bot connections (Stage 2)

Connect these three bots with **read-only** scopes. Refuse any prompt that asks for write access.

- [ ] QuickBooks Leak Hunter — QuickBooks: read/export only
- [ ] Jobber-to-QuickBooks Ghost-Job Catcher — Jobber + QuickBooks: read/export only
- [ ] Gusto Payroll & Job-Labor Leak Checker — Gusto: read/export only
- [ ] ServiceTitan: read/export only if a shop uses it
- [ ] Point MCP clients at `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/loose-ends-mcp` with a scoped bearer token stored in the password manager (**never commit the token**)
- [ ] Confirm `/check` still runs browser-local: `https://looseendsos.app/check`
- [ ] Stage 2 output is a compact envelope: `Qualified_Tier`, `Leak_Estimate_USD`, `evidence_refs`. No raw CSV between bots.
- [ ] Max 1 pass per lead per stage. On 429: stop, do not retry-loop.

Jobber MCP in this environment required authentication and was **not** connected during scaffold. Gusto MCP was available as an account connector; still treat it as read-only and do not run payroll writes.

---

## 4. Make.com scenario toggles

Use `make-blueprint-spec.md`. Both scenarios stay **OFF** until this section is done.

### Scenario A — Outbound Scout Router (Stage 3)
- [ ] Create scenario. Scheduling ON only after filters are tested.
- [ ] Google Sheets connection to the Command Hub.
- [ ] Gmail connection = `justin@looseendsos.app`.
- [ ] Module = **Create a Draft**. Confirm there is **no** Send module.
- [ ] Filters: `SWARM_MODE`, `Lock_Flag = OPEN`, `Status = Enriched_By_Grok`, Qualified_Tier present.
- [ ] Error handler: no automatic retry loop.
- [ ] Daily draft cap 10–15.
- [ ] CAN-SPAM footer on every draft body.
- [ ] Leave scenario **OFF**.

### Scenario B — Stripe webhook listener (Stage 5)
- [ ] **TODO:** paste the real Make.com Custom Webhook URL into Stripe Dashboard (password manager only).
- [ ] Confirm existing Supabase endpoint is still `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/stripe-webhook`.
- [ ] Subscribe to `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.
- [ ] Map events to `Lead_ID` + `Offer_ID`. Unmapped → Swarm_Log only.
- [ ] Idempotency key `hash(Lead_ID + Offer_ID + Billing_Period)`.
- [ ] Paid vs Mismatch router as specified.
- [ ] Leave scenario **OFF**.

---

## 5. Stripe webhook endpoints and Offer_IDs

Do not create live products from this checklist. Confirm what already exists.

- [ ] Dashboard → Webhooks: confirm `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/stripe-webhook` (see `docs/CANONICAL-DOMAIN-2026-11-15.md`).
- [ ] Confirm `STRIPE_WEBHOOK_SECRET` is set in Supabase function secrets (name only; never paste the value into git or chat).
- [ ] Confirm Price `price_1URCPvIS04s94hSMFJ9azsC8` = `$199/mo`.
- [ ] Confirm Price `price_1UknbqIS04s94hSMQqDrPO4q` = `$249` pilot.
- [ ] **TODO:** record live Price ID for `STRIPE_PRICE_ID_BOOKKEEPING_PARTNER` (`$499/mo`). Payment Link already exists: `https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08`.
- [ ] **TODO:** record live Price ID for `STRIPE_PRICE_ID_DEEP_RECOVERY_SPRINT` (`$1,500`). Payment Link already exists: `https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06`.
- [ ] **TODO:** if Billing_Agent must mint a `$199/mo` Checkout Session, use existing `create-subscription-checkout` (`plan_key = revenue_recovery`). There is no `$199` Payment Link in `src/lib/pricing.ts`.
- [ ] **TODO:** if Billing_Agent must mint a `$249` Checkout Session, confirm a Payment Link or Price checkout path. None is listed in `src/lib/pricing.ts`.
- [ ] Success/cancel URLs stay on `https://looseendsos.app`.

---

## 6. Copy / offer alignment (Justin decision)

Resolve before the first LIVE draft batch:

- [ ] `/check` duration: brief **60-sec** vs GTM kit **5-minute** vs `/check` page (no duration).
- [ ] Audit price: brief `$249` 48-Hr Pilot vs `AGENTS.md` free 48-hour audit / never `$249` vs GTM kit `$1,500`.
- [ ] `$199/mo` Single-Shop vs `$199/mo` unlimited seats (same price, confirm public name).
- [ ] `$499/mo` Firm Partner vs `src/lib/pricing.ts` “Bookkeeping Firm Partner”.

Until those are decided, prompts tell bots to escalate pricing questions and to omit a minute claim on `/check`.

---

## 7. Go-live sequence

- [ ] Schema file `gtm/intake-dispatch-agency/relay-schema.json` still matches the sheet after column adds.
- [ ] Load prompts: `prompts/grok-scout.md`, `prompts/google-intake.md`, `prompts/billing-agent.md`.
- [ ] Set `SWARM_MODE = SHADOW`. Run one weekday cycle. Confirm Swarm_Log appends and **zero** Gmail sends / Stripe charges.
- [ ] Justin reviews Shadow output at 4:30 PM ET.
- [ ] Only then set `SWARM_MODE = LIVE`. Scenarios may be turned ON. Sends remain manual.
- [ ] Kill switch: set `SWARM_MODE = PAUSED` to halt every stage.

---

## 8. Explicit non-actions

- Do not merge this PR from the agent.
- Do not deploy Edge Functions.
- Do not send outreach.
- Do not enable Make.com Send.
- Do not grant write scopes to QuickBooks, Jobber, ServiceTitan, or Gusto.
