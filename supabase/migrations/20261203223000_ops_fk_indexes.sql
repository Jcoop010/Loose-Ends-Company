-- Covering indexes for foreign keys added by the operations intake migration.
-- Apply only when the owner chooses to. Uses IF NOT EXISTS.

create index if not exists crm_ingest_batches_action_ledger_id_idx
  on public.crm_ingest_batches (action_ledger_id);

create index if not exists crm_ingest_batches_key_id_idx
  on public.crm_ingest_batches (key_id);

create index if not exists crm_ingest_batches_migration_batch_id_idx
  on public.crm_ingest_batches (migration_batch_id);

create index if not exists crm_ingest_records_batch_id_idx
  on public.crm_ingest_records (batch_id);

create index if not exists magic_link_audit_link_id_idx
  on public.magic_link_audit (link_id);

create index if not exists ops_playbook_runs_action_ledger_id_idx
  on public.ops_playbook_runs (action_ledger_id);
