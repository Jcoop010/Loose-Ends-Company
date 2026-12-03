# Loose Ends OS — Zero-Burn WV Launch & Sole-Proprietor Stripe Checklist

> **Zero-Burn Rule:** Do **not** spend money on an LLC or paid filings before validating demand with free 48-hour Shadow Audits. Complete only the `$0` steps now, and stage the single `$30` WV Tax Certificate right before collecting your first paid `$199/mo` subscription.

---

## 1. Stripe Individual / Sole Proprietor Audit (Ready for `$199/mo`)

Code audit of `supabase/functions/create-subscription-checkout/index.ts`, `create-billing-portal/index.ts`, and `stripe-webhook/index.ts`:
- **Plan & Price ID:** `revenue_recovery` (`STRIPE_PRICE_ID_REVENUE_RECOVERY` / fallback `price_1URCPvIS04s94hSMFJ9azsC8`, `$199/mo` Unlimited Seats).
- **Checkout Session Configuration:**
  - `mode: "subscription"`
  - `billing_address_collection: "required"`
  - `allow_promotion_codes: "true"`
  - `success_url`: `https://looseendsos.app/dashboard?billing=success&session_id={CHECKOUT_SESSION_ID}`
  - `cancel_url`: `https://looseendsos.app/dashboard?billing=cancelled`
  - **Idempotency & Duplicate Guard:** Enforces 1 active/trialing subscription per workspace and passes `Idempotency-Key` to Stripe.
- **Sole Proprietor Compatibility:** Stripe Checkout, Customer Portal (`create-billing-portal`), and webhook signature verification work identically on a **US Individual / Sole Proprietor** Stripe account—no LLC or EIN is required to onboard or collect `$199/mo` subscriptions (your personal SSN/ITIN acts as the tax identifier in Stripe).

### Manual Clicks Left in Stripe Dashboard (Before First Live Charge)
1. **Business Type:** Set **Individual / Sole Proprietorship** under *Settings → Business details*.
2. **Identity & Payout Bank:** Complete personal identity check (legal name, DOB, last 4 / full SSN when prompted by Stripe) and link your US checking account for payouts.
3. **Public Statement Descriptor:** Set statement descriptor to `LOOSE ENDS OS` and support URL to `https://looseendsos.app`.
4. **Live Keys & Webhook Secret:** Confirm `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID_REVENUE_RECOVERY` are set in Supabase Edge Function secrets for live mode.

---

## 2. West Virginia Zero-Burn Registration Prep (Read-Only Reference)

### Stage A: Free Now (`$0` Upfront)
- **WV Sole Proprietor Trade Name / DBA (`Form TN-1`, `$0`):**
  - If operating under "Loose Ends OS" as a sole proprietor without an LLC, file **Form TN-1 (Application for Trade Name)** or register via WV One Stop Business Portal / WV Secretary of State:
  - Portal: `https://onestop.wv.gov`
  - WV SOS Business Forms: `https://sos.wv.gov/business/Pages/BusForms.aspx`
  - Key fields needed: Legal Owner Name, Residential/Business Address (WV), Trade Name (`Loose Ends OS`), NAICS/Business Activity (`513210` / `541511` — Software Publishing / Custom Computer Programming).

### Stage B: Right Before Your First Paid `$199/mo` Invoice (`$30` One-Time)
- **WV State Tax Division Business Registration Certificate (`Form WV/BUS-APP`, `$30`):**
  - Portal: `https://onestop.wv.gov` (or `https://tax.wv.gov`)
  - Fee: **`$30` one-time** (required before engaging in paid business activity in WV).
  - Fields needed: Sole Proprietor Name + SSN, Trade Name (`Loose Ends OS`), Business Start Date, Physical & Mailing Address, NAICS `541511` / `513210`, Estimated Gross Receipts.

### Stage C: Optional Future `$0` WV LLC Fee Waivers (When Ready to Incorporate)
- **Young Entrepreneur Waiver (`$0` state LLC filing fee if under age 30):**
  - WV Code §59-1-2a waives the `$100` WV Secretary of State LLC Articles of Organization fee for applicants under 30 years old.
  - Info: `https://sos.wv.gov/business/Pages/YoungEntrepreneurs.aspx`
- **Veteran-Owned Business Waiver (`$0` state LLC filing fee if applicable):**
  - WV SOS waives LLC formation fees for qualified US military veterans (`DD-214`).
  - Info: `https://sos.wv.gov/business/Pages/VeteranOwnedBusiness.aspx`
