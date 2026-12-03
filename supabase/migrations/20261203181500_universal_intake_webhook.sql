-- Universal Intake: per-workspace hashed keys and idempotent shadow-only events.
-- Does not write live books. Apply only after owner approval.

-- 1. Allow Shadow Mode to record intake scans and staged records.
do $$
declare
  r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'shadow_sessions'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%source_system%'
  loop
    execute format('alter table public.shadow_sessions drop constraint %I', r.conname);
  end loop;

  for r in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'shadow_findings'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%category%'
  loop
    execute format('alter table public.shadow_findings drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.shadow_sessions
  add constraint shadow_sessions_source_system_check
  check (source_system in ('quickbooks', 'zoho', 'stripe', 'generic', 'universal_intake'));

alter table public.shadow_findings
  add constraint shadow_findings_category_check
  check (category in (
    'unbilled_quote',
    'overdue_ar',
    'duplicate_vendor_charge',
    'recurring_creep',
    'staged_intake'
  ));

-- 2. Workspace intake keys. Only the SHA-256 hash is stored.
create table if not exists public.workspace_intake_keys (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  label        text not null check (char_length(trim(label)) between 1 and 120),
  key_hash     text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  key_prefix   text not null check (key_prefix ~ '^lei_[0-9a-f]{8,32}$'),
  created_at   timestamptz not null default now(),
  revoked_at   timestamptz,
  last_used_at timestamptz,
  constraint workspace_intake_keys_key_hash_key unique (key_hash)
);

create index if not exists workspace_intake_keys_workspace_created_idx
  on public.workspace_intake_keys (workspace_id, created_at desc);

-- 3. Idempotent intake events. Live mode is not representable.
create table if not exists public.intake_events (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces(id) on delete cascade,
  key_id             uuid references public.workspace_intake_keys(id) on delete set null,
  source_system      text not null check (char_length(trim(source_system)) between 1 and 80),
  event_type         text not null check (char_length(trim(event_type)) between 1 and 80),
  external_event_id  text not null check (char_length(trim(external_event_id)) between 1 and 160),
  mode               text not null default 'shadow' check (mode = 'shadow'),
  status             text not null default 'accepted' check (status = 'accepted'),
  record_count       integer not null check (record_count between 1 and 500),
  normalized_json    jsonb not null default '{}'::jsonb,
  custom_fields_json jsonb not null default '[]'::jsonb,
  shadow_session_id  uuid references public.shadow_sessions(id) on delete set null,
  created_at         timestamptz not null default now(),
  constraint intake_events_workspace_source_external_uidx
    unique (workspace_id, source_system, external_event_id)
);

create index if not exists intake_events_workspace_created_idx
  on public.intake_events (workspace_id, created_at desc);

create index if not exists intake_events_shadow_session_idx
  on public.intake_events (shadow_session_id)
  where shadow_session_id is not null;

-- 4. Owner RLS. Events are written only by the intake function (service role).
alter table public.workspace_intake_keys enable row level security;
alter table public.intake_events enable row level security;

revoke all on table public.workspace_intake_keys from public, anon;
revoke all on table public.intake_events from public, anon;

grant select, insert, update on table public.workspace_intake_keys to authenticated;
grant select on table public.intake_events to authenticated;
grant select, insert, update, delete on table public.workspace_intake_keys to service_role;
grant select, insert, update, delete on table public.intake_events to service_role;

drop policy if exists "workspace owners select workspace_intake_keys" on public.workspace_intake_keys;
create policy "workspace owners select workspace_intake_keys"
  on public.workspace_intake_keys for select
  to authenticated
  using ((select public.is_workspace_owner(workspace_id)));

drop policy if exists "workspace owners insert workspace_intake_keys" on public.workspace_intake_keys;
create policy "workspace owners insert workspace_intake_keys"
  on public.workspace_intake_keys for insert
  to authenticated
  with check ((select public.is_workspace_owner(workspace_id)));

drop policy if exists "workspace owners update workspace_intake_keys" on public.workspace_intake_keys;
create policy "workspace owners update workspace_intake_keys"
  on public.workspace_intake_keys for update
  to authenticated
  using ((select public.is_workspace_owner(workspace_id)))
  with check ((select public.is_workspace_owner(workspace_id)));

drop policy if exists "workspace owners select intake_events" on public.intake_events;
create policy "workspace owners select intake_events"
  on public.intake_events for select
  to authenticated
  using ((select public.is_workspace_owner(workspace_id)));

-- 5. Atomic shadow staging. Duplicate external ids do not insert a second scan.
create or replace function public.stage_universal_intake_event(
  p_workspace_id uuid,
  p_key_id uuid,
  p_source_system text,
  p_event_type text,
  p_external_event_id text,
  p_record_count integer,
  p_normalized jsonb,
  p_custom_fields jsonb,
  p_shadow_file_name text,
  p_findings jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_event_id uuid;
  v_session_id uuid;
  v_finding jsonb;
  v_category text;
  v_counterparty text;
  v_amount integer;
  v_proof text;
  v_evidence jsonb;
  v_leak bigint := 0;
  v_finding_count integer := 0;
  v_file_name text;
begin
  if p_workspace_id is null or p_key_id is null then
    raise exception 'workspace and intake key are required' using errcode = '22023';
  end if;

  if p_record_count is null or p_record_count < 1 or p_record_count > 500 then
    raise exception 'record count must be between 1 and 500' using errcode = '22023';
  end if;

  if p_normalized is null or jsonb_typeof(p_normalized) <> 'object' then
    raise exception 'normalized payload must be an object' using errcode = '22023';
  end if;

  if p_findings is not null and jsonb_typeof(p_findings) <> 'array' then
    raise exception 'findings must be an array' using errcode = '22023';
  end if;

  if coalesce(jsonb_array_length(p_findings), 0) > 1000 then
    raise exception 'too many shadow findings' using errcode = '22023';
  end if;

  if p_custom_fields is not null and jsonb_typeof(p_custom_fields) <> 'array' then
    raise exception 'custom fields must be an array' using errcode = '22023';
  end if;

  update public.workspace_intake_keys
    set last_used_at = now()
  where id = p_key_id
    and workspace_id = p_workspace_id
    and revoked_at is null;

  if not found then
    raise exception 'intake key is not active' using errcode = '28000';
  end if;

  insert into public.intake_events (
    workspace_id,
    key_id,
    source_system,
    event_type,
    external_event_id,
    mode,
    status,
    record_count,
    normalized_json,
    custom_fields_json
  ) values (
    p_workspace_id,
    p_key_id,
    left(trim(p_source_system), 80),
    left(trim(p_event_type), 80),
    left(trim(p_external_event_id), 160),
    'shadow',
    'accepted',
    p_record_count,
    p_normalized,
    coalesce(p_custom_fields, '[]'::jsonb)
  )
  on conflict (workspace_id, source_system, external_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return jsonb_build_object('status', 'duplicate');
  end if;

  v_file_name := left(coalesce(nullif(trim(p_shadow_file_name), ''), 'intake-event.json'), 180);

  insert into public.shadow_sessions (
    workspace_id,
    source_system,
    file_name,
    row_count,
    total_leak_cents,
    status
  ) values (
    p_workspace_id,
    'universal_intake',
    v_file_name,
    p_record_count,
    0,
    'ready'
  )
  returning id into v_session_id;

  update public.intake_events
    set shadow_session_id = v_session_id
  where id = v_event_id;

  for v_finding in
    select value from jsonb_array_elements(coalesce(p_findings, '[]'::jsonb))
  loop
    v_category := v_finding->>'category';
    if v_category not in (
      'unbilled_quote',
      'overdue_ar',
      'duplicate_vendor_charge',
      'recurring_creep',
      'staged_intake'
    ) then
      raise exception 'invalid shadow finding category' using errcode = '22023';
    end if;

    v_counterparty := left(coalesce(nullif(trim(v_finding->>'counterparty'), ''), 'Unknown'), 200);
    if coalesce(v_finding->>'amount_cents', '') !~ '^[0-9]+$' then
      raise exception 'invalid shadow finding amount' using errcode = '22023';
    end if;
    v_amount := least(2147483647, (v_finding->>'amount_cents')::bigint)::integer;
    v_proof := left(coalesce(v_finding->>'proof_summary', ''), 2000);
    v_evidence := case
      when jsonb_typeof(v_finding->'evidence_json') = 'object' then v_finding->'evidence_json'
      else '{}'::jsonb
    end;

    insert into public.shadow_findings (
      workspace_id,
      session_id,
      category,
      counterparty,
      amount_cents,
      proof_summary,
      evidence_json,
      status
    ) values (
      p_workspace_id,
      v_session_id,
      v_category,
      v_counterparty,
      v_amount,
      v_proof,
      v_evidence,
      'open'
    );

    v_finding_count := v_finding_count + 1;
    if v_category <> 'staged_intake' then
      v_leak := least(2147483647, v_leak + v_amount);
    end if;
  end loop;

  update public.shadow_sessions
    set total_leak_cents = v_leak::integer,
        updated_at = now()
  where id = v_session_id;

  return jsonb_build_object(
    'status', 'accepted',
    'event_id', v_event_id,
    'shadow_session_id', v_session_id,
    'record_count', p_record_count,
    'finding_count', v_finding_count
  );
end;
$fn$;

revoke all on function public.stage_universal_intake_event(
  uuid, uuid, text, text, text, integer, jsonb, jsonb, text, jsonb
) from public, anon, authenticated;

grant execute on function public.stage_universal_intake_event(
  uuid, uuid, text, text, text, integer, jsonb, jsonb, text, jsonb
) to service_role;
