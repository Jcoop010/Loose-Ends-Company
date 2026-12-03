create extension if not exists pgcrypto with schema extensions;

-- CRM/ERP intake, exception playbooks, and scoped magic links.
-- Additive. Do not apply to production until the owner approves.
-- Money stays in integer cents. Live book posts still go through
-- commit_migration_batch_atomic, which requires a workspace owner session.

create table if not exists public.crm_ingest_batches (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  key_id            uuid references public.workspace_intake_keys(id) on delete set null,
  idempotency_key   text not null check (char_length(idempotency_key) between 1 and 160),
  request_hash      text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  source_system     text not null check (char_length(source_system) between 1 and 80),
  source_slug       text,
  requested_mode    text not null check (requested_mode in ('shadow', 'staged', 'live')),
  routed_mode       text not null check (routed_mode in ('shadow', 'staged', 'live')),
  route_reason      text not null,
  status            text not null default 'accepted' check (status in ('accepted', 'rolled_back')),
  impact_cents      bigint not null default 0,
  plan_json         jsonb not null default '{}'::jsonb,
  action_ledger_id  uuid references public.agent_action_ledger(id) on delete set null,
  migration_batch_id uuid references public.migration_batches(id) on delete set null,
  created_at        timestamptz not null default now(),
  unique (workspace_id, idempotency_key)
);

create index if not exists crm_ingest_batches_workspace_created_idx
  on public.crm_ingest_batches (workspace_id, created_at desc);

create table if not exists public.crm_ingest_records (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  batch_id          uuid not null references public.crm_ingest_batches(id) on delete cascade,
  record_key        text not null,
  canonical_entity  text not null,
  external_id       text,
  parent_key        text,
  amount_cents      bigint not null default 0,
  fields            jsonb not null default '{}'::jsonb,
  source_metadata   jsonb not null default '{}'::jsonb,
  status            text not null check (status in ('shadow', 'staged', 'live_authorized', 'quarantined', 'rolled_back')),
  created_at        timestamptz not null default now()
);

create index if not exists crm_ingest_records_batch_idx
  on public.crm_ingest_records (workspace_id, batch_id);

create table if not exists public.scoped_magic_links (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  scope         text not null check (scope in (
    'quote_view', 'quote_sign', 'invoice_view', 'invoice_pay', 'invoice_ack', 'po_confirm', 'packing_slip'
  )),
  subject_type  text not null check (subject_type in ('quote', 'invoice', 'purchase_order')),
  subject_id    text not null,
  expires_at    timestamptz not null,
  used_at       timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists scoped_magic_links_workspace_idx
  on public.scoped_magic_links (workspace_id, created_at desc);

create table if not exists public.magic_link_audit (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  link_id       uuid references public.scoped_magic_links(id) on delete set null,
  action        text not null,
  detail        jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists magic_link_audit_workspace_idx
  on public.magic_link_audit (workspace_id, created_at desc);

create table if not exists public.document_drops (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  file_name     text not null,
  content_hash  text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  byte_length   integer not null check (byte_length >= 0),
  route         text not null check (route in ('ap', 'shadow', 'review')),
  math_ok       boolean not null,
  extraction    jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists document_drops_workspace_idx
  on public.document_drops (workspace_id, created_at desc);

create table if not exists public.ops_claims (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  po_number       text not null,
  vendor_name     text not null,
  claim_cents     bigint not null check (claim_cents >= 0),
  status          text not null check (status in ('open', 'void')),
  detail          jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

create index if not exists ops_claims_workspace_idx
  on public.ops_claims (workspace_id, created_at desc);

create table if not exists public.ops_playbook_runs (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  playbook          text not null,
  status            text not null check (status in ('executed', 'reversed')),
  impact_cents      bigint not null default 0,
  before_state      jsonb not null default '{}'::jsonb,
  after_state       jsonb not null default '{}'::jsonb,
  action_ledger_id  uuid references public.agent_action_ledger(id) on delete set null,
  created_at        timestamptz not null default now()
);

create index if not exists ops_playbook_runs_workspace_idx
  on public.ops_playbook_runs (workspace_id, created_at desc);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'crm_ingest_batches', 'crm_ingest_records', 'scoped_magic_links', 'magic_link_audit',
    'document_drops', 'ops_claims', 'ops_playbook_runs'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from public, anon', tbl);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', tbl);
    execute format('grant select, insert, update, delete on table public.%I to service_role', tbl);
    execute format('drop policy if exists "workspace owners select %s" on public.%I', tbl, tbl);
    execute format(
      'create policy "workspace owners select %s" on public.%I for select to authenticated using ((select public.is_workspace_owner(workspace_id)))',
      tbl, tbl
    );
    execute format('drop policy if exists "workspace owners insert %s" on public.%I', tbl, tbl);
    execute format(
      'create policy "workspace owners insert %s" on public.%I for insert to authenticated with check ((select public.is_workspace_owner(workspace_id)))',
      tbl, tbl
    );
    execute format('drop policy if exists "workspace owners update %s" on public.%I', tbl, tbl);
    execute format(
      'create policy "workspace owners update %s" on public.%I for update to authenticated using ((select public.is_workspace_owner(workspace_id))) with check ((select public.is_workspace_owner(workspace_id)))',
      tbl, tbl
    );
    execute format('drop policy if exists "workspace owners delete %s" on public.%I', tbl, tbl);
    execute format(
      'create policy "workspace owners delete %s" on public.%I for delete to authenticated using ((select public.is_workspace_owner(workspace_id)))',
      tbl, tbl
    );
  end loop;
end $$;

create or replace function public.ops_actor_can_write(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or public.is_workspace_owner(p_workspace_id);
$$;

revoke all on function public.ops_actor_can_write(uuid) from public, anon;
grant execute on function public.ops_actor_can_write(uuid) to authenticated, service_role;

create or replace function public.apply_crm_ingest_atomic(
  p_workspace_id uuid,
  p_key_id uuid,
  p_idempotency_key text,
  p_request_hash text,
  p_source_system text,
  p_source_slug text,
  p_requested_mode text,
  p_routed_mode text,
  p_route_reason text,
  p_impact_cents bigint,
  p_autonomy_mode text,
  p_ledger_status text,
  p_plan jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing public.crm_ingest_batches%rowtype;
  v_batch_id uuid;
  v_ledger_id uuid;
  v_rec jsonb;
  v_status text;
  v_ledger_status text;
begin
  if not public.ops_actor_can_write(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' then
    raise exception 'Invalid ingest plan';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_workspace_id::text || ':' || p_idempotency_key, 88421));

  select * into v_existing
  from public.crm_ingest_batches
  where workspace_id = p_workspace_id and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.request_hash is distinct from p_request_hash then
      return jsonb_build_object('status', 'idempotency_conflict', 'batch_id', v_existing.id);
    end if;
    return jsonb_build_object('status', 'duplicate', 'batch_id', v_existing.id);
  end if;

  v_ledger_status := case when p_ledger_status = 'pending_approval' then 'pending_approval' else 'executed' end;

  insert into public.agent_action_ledger (
    workspace_id, agent_name, module, action_type, autonomy_mode, summary,
    impact_cents, before_state, after_state, status
  ) values (
    p_workspace_id,
    'Universal CRM/ERP Intake',
    'migrate',
    'stage_crm_ingest',
    case when p_autonomy_mode in ('manual', 'approve_1tap', 'full_auto') then p_autonomy_mode else 'manual' end,
    p_route_reason,
    p_impact_cents,
    '{}'::jsonb,
    jsonb_build_object('idempotency_key', p_idempotency_key),
    v_ledger_status
  ) returning id into v_ledger_id;

  insert into public.crm_ingest_batches (
    workspace_id, key_id, idempotency_key, request_hash, source_system, source_slug,
    requested_mode, routed_mode, route_reason, impact_cents, plan_json, action_ledger_id
  ) values (
    p_workspace_id, p_key_id, p_idempotency_key, p_request_hash, left(p_source_system, 80), left(coalesce(p_source_slug, ''), 80),
    p_requested_mode, p_routed_mode, p_route_reason, p_impact_cents, p_plan, v_ledger_id
  ) returning id into v_batch_id;

  update public.agent_action_ledger
  set after_state = jsonb_build_object('batch_id', v_batch_id, 'idempotency_key', p_idempotency_key, 'routed_mode', p_routed_mode)
  where id = v_ledger_id and workspace_id = p_workspace_id;

  for v_rec in select value from jsonb_array_elements(coalesce(p_plan->'records', '[]'::jsonb)) loop
    if jsonb_typeof(v_rec->'math_errors') = 'array' and jsonb_array_length(v_rec->'math_errors') > 0 then
      v_status := 'quarantined';
    elsif p_routed_mode = 'live' then
      v_status := 'live_authorized';
    elsif p_routed_mode = 'staged' then
      v_status := 'staged';
    else
      v_status := 'shadow';
    end if;
    insert into public.crm_ingest_records (
      workspace_id, batch_id, record_key, canonical_entity, external_id, parent_key,
      amount_cents, fields, source_metadata, status
    ) values (
      p_workspace_id,
      v_batch_id,
      left(coalesce(v_rec->>'record_key', ''), 200),
      left(coalesce(v_rec->>'canonical_entity', 'company_account'), 40),
      nullif(left(coalesce(v_rec->>'external_id', ''), 160), ''),
      nullif(left(coalesce(v_rec->>'parent_key', ''), 200), ''),
      coalesce((v_rec->>'amount_cents')::bigint, 0),
      coalesce(v_rec->'fields', '{}'::jsonb),
      coalesce(v_rec->'source_metadata', '{}'::jsonb),
      v_status
    );
  end loop;

  return jsonb_build_object('status', 'accepted', 'batch_id', v_batch_id, 'action_ledger_id', v_ledger_id, 'books_posted', false);
end;
$$;

revoke all on function public.apply_crm_ingest_atomic(uuid, uuid, text, text, text, text, text, text, text, bigint, text, text, jsonb) from public, anon;
grant execute on function public.apply_crm_ingest_atomic(uuid, uuid, text, text, text, text, text, text, text, bigint, text, text, jsonb) to authenticated, service_role;

create or replace function public.link_crm_ingest_migration(
  p_workspace_id uuid,
  p_batch_id uuid,
  p_migration_batch_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;
  update public.crm_ingest_batches
  set migration_batch_id = p_migration_batch_id
  where workspace_id = p_workspace_id and id = p_batch_id;
  if not found then
    raise exception 'Ingest batch was not found';
  end if;
  return jsonb_build_object('batch_id', p_batch_id, 'migration_batch_id', p_migration_batch_id);
end;
$$;

revoke all on function public.link_crm_ingest_migration(uuid, uuid, uuid) from public, anon;
grant execute on function public.link_crm_ingest_migration(uuid, uuid, uuid) to authenticated;

create or replace function public.undo_crm_ingest_atomic(
  p_workspace_id uuid,
  p_batch_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_batch public.crm_ingest_batches%rowtype;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;
  select * into v_batch
  from public.crm_ingest_batches
  where workspace_id = p_workspace_id and id = p_batch_id
  for update;
  if not found then
    raise exception 'Ingest batch was not found';
  end if;
  if v_batch.status = 'rolled_back' then
    return jsonb_build_object('batch_id', p_batch_id, 'status', 'rolled_back');
  end if;
  update public.crm_ingest_records
  set status = 'rolled_back'
  where workspace_id = p_workspace_id and batch_id = p_batch_id and status <> 'quarantined';
  update public.crm_ingest_batches
  set status = 'rolled_back'
  where id = p_batch_id;
  if v_batch.action_ledger_id is not null then
    update public.agent_action_ledger
    set status = 'reversed', reversed_at = now()
    where workspace_id = p_workspace_id and id = v_batch.action_ledger_id and status in ('executed', 'pending_approval');
  end if;
  return jsonb_build_object('batch_id', p_batch_id, 'status', 'rolled_back', 'action_ledger_id', v_batch.action_ledger_id);
end;
$$;

revoke all on function public.undo_crm_ingest_atomic(uuid, uuid) from public, anon;
grant execute on function public.undo_crm_ingest_atomic(uuid, uuid) to authenticated;

create or replace function public.apply_ops_playbook(
  p_workspace_id uuid,
  p_playbook text,
  p_before jsonb,
  p_after jsonb,
  p_impact_cents bigint,
  p_summary text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_invoice_id uuid;
  v_claim_id uuid;
  v_ledger_id uuid;
  v_run_id uuid;
  v_after jsonb := coalesce(p_after, '{}'::jsonb);
  v_before jsonb := coalesce(p_before, '{}'::jsonb);
  v_action text := p_playbook;
  v_total integer;
  v_subtotal integer;
  v_tax integer;
  v_paid integer;
  v_claim integer;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;

  if p_playbook = 'generate_draft_invoice' then
    v_subtotal := greatest(0, coalesce((v_after->>'subtotal_cents')::integer, 0));
    v_tax := greatest(0, coalesce((v_after->>'tax_cents')::integer, 0));
    v_total := greatest(0, coalesce((v_after->>'total_cents')::integer, v_subtotal + v_tax));
    if v_subtotal + v_tax <> v_total then
      raise exception 'Draft invoice failed the cent balance check';
    end if;
    insert into public.invoices (
      workspace_id, invoice_number, title, customer_name, customer_email,
      subtotal_cents, tax_bps, tax_cents, total_cents, amount_paid_cents, due_date, status
    ) values (
      p_workspace_id,
      left(coalesce(nullif(v_after->>'invoice_number', ''), 'DRF-' || upper(substr(gen_random_uuid()::text, 1, 8))), 40),
      left(coalesce(nullif(v_after->>'title', ''), 'Draft invoice'), 200),
      left(coalesce(nullif(v_after->>'customer_name', ''), 'Customer'), 200),
      nullif(v_after->>'customer_email', ''),
      v_subtotal, 0, v_tax, v_total, 0,
      coalesce(nullif(v_after->>'due_date', '')::date, current_date + 14),
      'draft'
    ) returning id into v_invoice_id;
    insert into public.invoice_items (
      workspace_id, invoice_id, position, description, quantity, unit_price_cents, line_total_cents
    ) values (
      p_workspace_id, v_invoice_id, 0,
      left(coalesce(nullif(v_after->>'title', ''), 'Unbilled work'), 300),
      1, v_total, v_total
    );
    v_after := v_after || jsonb_build_object('invoice_id', v_invoice_id);
    v_action := 'generate_draft_invoice';
  elsif p_playbook = 'flag_duplicate_bill' then
    update public.vendor_bills
    set match_status = 'disputed',
        discrepancy_summary = 'Flagged as a duplicate vendor charge.',
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'bill_id')::uuid;
    if not found then
      raise exception 'Vendor bill was not found';
    end if;
    v_action := 'flag_duplicate_bill';
  elsif p_playbook = 'record_short_ship_credit' then
    v_claim := greatest(0, coalesce((v_after->>'claim_cents')::integer, 0));
    if v_claim <= 0 then
      raise exception 'Short-ship claim must be a positive cent amount';
    end if;
    insert into public.ops_claims (workspace_id, po_number, vendor_name, claim_cents, status, detail)
    values (
      p_workspace_id,
      left(coalesce(v_after->>'po_number', ''), 80),
      left(coalesce(v_after->>'vendor_name', ''), 200),
      v_claim,
      'open',
      v_after
    ) returning id into v_claim_id;
    v_after := v_after || jsonb_build_object('claim_id', v_claim_id);
    v_action := 'record_short_ship_credit';
  elsif p_playbook = 'match_payment_to_invoice' then
    v_paid := greatest(0, coalesce((v_after->>'amount_paid_cents')::integer, 0));
    update public.invoices
    set amount_paid_cents = least(total_cents, v_paid),
        status = case when least(total_cents, v_paid) >= total_cents then 'paid' else status end,
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'invoice_id')::uuid;
    if not found then
      raise exception 'Invoice was not found';
    end if;
    v_action := 'match_payment_to_invoice';
  elsif p_playbook = 'draft_change_order' then
    update public.job_margin_records
    set quoted_revenue_cents = greatest(0, coalesce((v_after->>'quoted_revenue_cents')::integer, quoted_revenue_cents)),
        status = coalesce(nullif(v_after->>'status', ''), status),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'job_margin_id')::uuid;
    if not found then
      raise exception 'Job margin record was not found';
    end if;
    v_action := 'draft_job_change_order';
  else
    raise exception 'Unknown playbook';
  end if;

  insert into public.agent_action_ledger (
    workspace_id, agent_name, module, action_type, autonomy_mode, summary,
    impact_cents, before_state, after_state, status
  ) values (
    p_workspace_id, 'Fix & Reconcile', 'bookkeeping', v_action, 'approve_1tap',
    left(coalesce(p_summary, p_playbook), 500), coalesce(p_impact_cents, 0), v_before, v_after, 'executed'
  ) returning id into v_ledger_id;

  insert into public.ops_playbook_runs (
    workspace_id, playbook, status, impact_cents, before_state, after_state, action_ledger_id
  ) values (
    p_workspace_id, p_playbook, 'executed', coalesce(p_impact_cents, 0), v_before, v_after, v_ledger_id
  ) returning id into v_run_id;

  return jsonb_build_object('run_id', v_run_id, 'action_ledger_id', v_ledger_id, 'after_state', v_after);
end;
$$;

revoke all on function public.apply_ops_playbook(uuid, text, jsonb, jsonb, bigint, text) from public, anon;
grant execute on function public.apply_ops_playbook(uuid, text, jsonb, jsonb, bigint, text) to authenticated;

create or replace function public.register_scoped_magic_link(
  p_workspace_id uuid,
  p_token_hash text,
  p_scope text,
  p_subject_type text,
  p_subject_id text,
  p_expires_at timestamptz
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;
  insert into public.scoped_magic_links (
    workspace_id, token_hash, scope, subject_type, subject_id, expires_at
  ) values (
    p_workspace_id, p_token_hash, p_scope, p_subject_type, p_subject_id, p_expires_at
  ) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.register_scoped_magic_link(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.register_scoped_magic_link(uuid, text, text, text, text, timestamptz) to authenticated;

create or replace function public.preview_scoped_magic_link(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_link public.scoped_magic_links%rowtype;
  v_hash text;
begin
  v_hash := encode(extensions.digest(convert_to(trim(coalesce(p_token, '')), 'utf8'), 'sha256'), 'hex');
  select * into v_link from public.scoped_magic_links where token_hash = v_hash;
  if not found or v_link.revoked_at is not null or v_link.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'This link is not active.');
  end if;
  if v_link.used_at is not null and v_link.scope in ('quote_sign', 'invoice_pay', 'invoice_ack', 'po_confirm', 'packing_slip') then
    return jsonb_build_object('ok', false, 'error', 'This link was already used.');
  end if;
  return jsonb_build_object(
    'ok', true,
    'scope', v_link.scope,
    'subject_type', v_link.subject_type,
    'subject_id', v_link.subject_id,
    'expires_at', v_link.expires_at
  );
end;
$$;

revoke all on function public.preview_scoped_magic_link(text) from public;
grant execute on function public.preview_scoped_magic_link(text) to anon, authenticated;

create or replace function public.redeem_scoped_magic_link(
  p_token text,
  p_action text,
  p_signer_name text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_link public.scoped_magic_links%rowtype;
  v_hash text;
  v_now timestamptz := now();
  v_ledger_id uuid;
  v_before jsonb := '{}'::jsonb;
  v_prev_paid integer;
  v_prev_status text;
  v_updated integer;
begin
  v_hash := encode(extensions.digest(convert_to(trim(coalesce(p_token, '')), 'utf8'), 'sha256'), 'hex');
  select * into v_link from public.scoped_magic_links where token_hash = v_hash for update;
  if not found or v_link.revoked_at is not null or v_link.expires_at <= v_now then
    return jsonb_build_object('ok', false, 'error', 'This link is not active.');
  end if;
  if p_action is distinct from v_link.scope then
    return jsonb_build_object('ok', false, 'error', 'This link is not authorized for that action.');
  end if;
  if v_link.used_at is not null and v_link.scope in ('quote_sign', 'invoice_pay', 'invoice_ack', 'po_confirm', 'packing_slip') then
    return jsonb_build_object('ok', false, 'error', 'This link was already used.');
  end if;

  if v_link.scope = 'quote_sign' then
    update public.quotes
    set status = 'signed',
        signed_by_name = left(coalesce(nullif(trim(p_signer_name), ''), 'Customer'), 160),
        signed_at = v_now,
        updated_at = v_now
    where workspace_id = v_link.workspace_id and id = v_link.subject_id::uuid and status in ('draft', 'sent');
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      return jsonb_build_object('ok', false, 'error', 'This quote is not open for signature.');
    end if;
    v_before := jsonb_build_object('quote_id', v_link.subject_id, 'quote_status', 'sent');
  elsif v_link.scope = 'invoice_pay' then
    select amount_paid_cents, status into v_prev_paid, v_prev_status
    from public.invoices
    where workspace_id = v_link.workspace_id and id = v_link.subject_id::uuid and status <> 'void'
    for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'This invoice cannot be acknowledged.');
    end if;
    update public.invoices
    set amount_paid_cents = total_cents, status = 'paid', updated_at = v_now
    where workspace_id = v_link.workspace_id and id = v_link.subject_id::uuid;
    v_before := jsonb_build_object('invoice_id', v_link.subject_id, 'amount_paid_cents', v_prev_paid, 'invoice_status', v_prev_status);
  elsif v_link.scope = 'po_confirm' then
    update public.purchase_orders
    set status = 'received', updated_at = v_now
    where workspace_id = v_link.workspace_id and id = v_link.subject_id::uuid;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      return jsonb_build_object('ok', false, 'error', 'This purchase order was not found.');
    end if;
  end if;

  if v_link.scope in ('quote_sign', 'invoice_pay', 'invoice_ack', 'po_confirm', 'packing_slip') then
    update public.scoped_magic_links set used_at = v_now where id = v_link.id;
  end if;

  insert into public.agent_action_ledger (
    workspace_id, agent_name, module, action_type, autonomy_mode, summary,
    impact_cents, before_state, after_state, status
  ) values (
    v_link.workspace_id, 'Magic Link', v_link.subject_type, 'magic_link_' || v_link.scope, 'manual',
    'Counterparty completed ' || v_link.scope || ' on ' || v_link.subject_id,
    0,
    v_before || jsonb_build_object('link_id', v_link.id, 'scope', v_link.scope),
    jsonb_build_object('subject_id', v_link.subject_id, 'action', v_link.scope),
    'executed'
  ) returning id into v_ledger_id;

  insert into public.magic_link_audit (workspace_id, link_id, action, detail)
  values (
    v_link.workspace_id, v_link.id, v_link.scope,
    jsonb_build_object('action_ledger_id', v_ledger_id, 'signer', left(coalesce(p_signer_name, ''), 160))
  );

  return jsonb_build_object('ok', true, 'scope', v_link.scope, 'subject_id', v_link.subject_id, 'action_ledger_id', v_ledger_id);
exception
  when invalid_text_representation then
    return jsonb_build_object('ok', false, 'error', 'This link does not point at a valid record.');
end;
$$;

revoke all on function public.redeem_scoped_magic_link(text, text, text) from public;
grant execute on function public.redeem_scoped_magic_link(text, text, text) to anon, authenticated;
