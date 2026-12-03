# Universal Intake

Loose Ends OS accepts CRM and ERP events into a workspace's read-only Shadow Mode. Intake never writes live books. A workspace owner reviews the scan, then transfers it into Migration Center and commits there, where 1-Click Undo still applies.

The migration and the edge function are not applied by this change. After merge, the owner applies the migration and deploys the function.

## Endpoint

`POST https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/universal-intake`

Deploy `universal-intake` with `verify_jwt = false` (`supabase/config.toml`). Callers authenticate with a workspace intake key, not a user JWT.

`Content-Type` must be `application/json`. The body is limited to 1 MB and 500 records.

## Auth

Create a key in **Workspace Billing & MCP → Setup & Integrations → Universal Intake**. The raw key is shown once and has the form `lei_` plus 64 hex characters. Loose Ends OS stores only its SHA-256 hash, a short prefix, a label, and timestamps.

```http
Authorization: Bearer lei_your_workspace_key
```

Optional request signing. `X-LooseEnds-Signature` is hex HMAC-SHA256 of the raw body, keyed by the same intake key. Send it as `sha256=<hex>`. If the header is present and does not match, the request is rejected. If it is absent, the bearer key is sufficient.

A missing, unknown, or revoked key returns **401**. Keys are not written to logs.

## Payload

| Field | Required | Notes |
| --- | --- | --- |
| `source_system` | yes | 1–80 characters. Your CRM or ERP name. |
| `event_type` | yes | 1–80 characters, for example `invoice.created`. |
| `external_event_id` | yes | Idempotency key, unique per workspace and source. |
| `mode` | no | Defaults to `shadow`. `live` is rejected. |
| `records` | yes | 1–500 objects. |

Each record:

| Field | Required | Notes |
| --- | --- | --- |
| `entity_hint` | yes | Maps to a canonical Loose Ends OS module. |
| `external_id` | yes | Stable id from the source system. |
| `data` | yes | Object. Money strings such as `"1,450.00"` become integer cents. Dates become `YYYY-MM-DD`. |

Unknown keys, including `custom_field_*`, are kept on the intake event and on the Shadow Mode finding. They are not discarded.

### Entity hints

| Hint | Canonical module |
| --- | --- |
| `invoice_ar`, `invoice`, `ar_invoice` | Invoices & AR |
| `customer`, `client`, `contact`, `company_account`, `account`, `organization` | Customers |
| `vendor`, `supplier` | Vendors |
| `bill_ap`, `vendor_bill`, `ap_bill` | Vendor bills & AP |
| `quote`, `estimate`, `sales_order` | Quotes |
| `inventory_item`, `inventory`, `product`, `sku` | Inventory |
| `purchase_order`, `po` | Purchase orders |
| `payment`, `bank_transaction` | Bank transactions |
| `journal_entry`, `ledger_entry` | Ledger |
| `job`, `work_order`, `job_work_order` | Jobs |
| `workflow` | Workflows |
| `sop` | Living SOPs |
| `contract`, `vault_item` | Compliance vault |

## Mode

`shadow` (the default) creates one Shadow Mode scan and findings for the workspace. Open **Shadow Mode**, then **Transfer to Live OS**. That stages the records into Migration Center. It does not post them to live invoices, customers, or the ledger.

`live` returns **422** with `live intake requires review in Migration Center`. Live data still goes through the atomic Migration Center commit and 1-Click Undo.

## Idempotency

`intake_events` is unique on `(workspace_id, source_system, external_event_id)`. A repeat of the same event returns **200** `{ "status": "duplicate" }` and does not create another scan or finding.

## Responses

| Status | Meaning |
| --- | --- |
| 200 `{ "status": "accepted", "event_id", "shadow_session_id", "record_count" }` | Staged into Shadow Mode. |
| 200 `{ "status": "duplicate" }` | Already accepted. No further processing. |
| 400 | Malformed JSON or field errors in `field_errors`. |
| 401 | Invalid intake key or invalid HMAC signature. |
| 405 | Method is not POST. |
| 413 | Body is larger than 1 MB. |
| 415 | Content-Type is not JSON. |
| 422 | `mode` is `live`. |
| 503 | The function is missing its service configuration. |

## Example

```bash
BODY='{"source_system":"any-crm-or-erp","event_type":"invoice.created","external_event_id":"evt_984721","mode":"shadow","records":[{"entity_hint":"invoice_ar","external_id":"INV-8821","data":{"client_name":"Summit Mechanical","client_email":"ap@summitmech.com","invoice_total":"1,450.00","tax":"0.00","issued_at":"2026-12-03","custom_field_rep":"J. Miller"}}]}'
KEY='lei_your_workspace_key'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$KEY" | awk '{print $NF}')

curl --request POST \
  'https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/universal-intake' \
  --header "Authorization: Bearer $KEY" \
  --header "Content-Type: application/json" \
  --header "X-LooseEnds-Signature: sha256=$SIG" \
  --data "$BODY"
```

## After merge

1. Apply `supabase/migrations/20261203181500_universal_intake_webhook.sql` to project `uehfvpnnoitgybsmdgef`. Do not apply it before the owner approves.
2. Deploy the function, which is configured with `verify_jwt = false`:

```bash
supabase functions deploy universal-intake --project-ref uehfvpnnoitgybsmdgef
```

The Edge runtime only resolves a relative import when the specifier includes `.ts`. Keep that extension on every value import in the function graph (`supabase/functions/universal-intake/index.ts`, `src/lib/intake/intakeRequest.ts`, `normalizeIntake.ts`, `supabaseIntakeAdmin.ts`, `src/lib/migration/migrationEngine.ts`, and `src/lib/autonomousOs/shadowEngine.ts`). Stripping it fails the boot with `503 BOOT_ERROR` (`Module not found` for a path such as `src/lib/csv`).

No new secret is required. The function uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which the Edge runtime already provides. Do not place the service role key in the web app.
