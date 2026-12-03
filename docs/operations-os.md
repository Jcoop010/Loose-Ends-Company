# Operations OS

This change adds CRM/ERP intake, job costing, exception playbooks, document routing, scoped magic links, and a command preview. It does not apply SQL and it does not deploy edge functions.

The universal-intake function stays shadow-only. Live book posts from the Operations page use the existing Migration Center commit, which already writes the Agent Action Ledger and supports 1-Click Undo.

## Routes

| Surface | Path |
| --- | --- |
| Operations cockpit | `/dashboard/operate` |
| Records API | `POST /api/v1/ingest/records` on Vercel, and `POST /functions/v1/ingest-records` |
| Webhook API | `POST /api/v1/webhooks/ingest/{sourceSlug}` and `POST /functions/v1/ingest-webhook/{sourceSlug}` |
| Magic link | `/portal/mel_…` |

API calls use the same `lei_` intake key as Universal Intake. `mode` may be `shadow`, `staged`, or `live`. The Autonomy Dial can only downgrade a request. `commit_live_ingest` in `workspace_settings.autonomy_rules` is the dial for this path. When it is missing, the route stays at approval. `auto_limit_cents` is the live dollar cap.

`live` authorizes the batch and stores it. It does not itself insert invoices. The signed-in owner posts accepted rows with **Post accepted rows**, which calls `commit_migration_batch_atomic`. That function rejects a service-role caller, so the edge function cannot skip the owner session.

A repeated `idempotency_key` returns `duplicate`. The same key with a different body returns `409`.

## Apply later

Do not apply these to project `uehfvpnnoitgybsmdgef` until you mean to:

1. `supabase/migrations/20261203200000_crm_erp_operations.sql`
2. `supabase/migrations/20261203201000_ops_ledger_undo.sql`

Then deploy, with `verify_jwt = false`:

```bash
supabase functions deploy ingest-records --project-ref uehfvpnnoitgybsmdgef
supabase functions deploy ingest-webhook --project-ref uehfvpnnoitgybsmdgef
```

## Environment

No new secret is required. Edge functions use `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which the Edge runtime already provides. The Vercel `/api/v1` routes need those same two variables in the Vercel project. Do not put the service role key in the web app.

Magic-link payment acknowledgement marks an invoice paid. It does not create a Stripe charge.
