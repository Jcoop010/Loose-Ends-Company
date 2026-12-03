-- ============================================================================
-- Loose Ends OS — Mission 13: Snap & Route Camera Capture, Barcode Scanning,
-- Document Extraction & Reversible Commit Suite
-- Strictly additive migration (zero DROP statements, integer-cent BIGINT money,
-- multi-tenant workspace-owner RLS, private storage bucket, 2 atomic RPCs).
-- ============================================================================

-- 1. Tenant-Isolated Capture Events Table
create table if not exists public.capture_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid default auth.uid(),
  mode text not null check (mode in ('barcode', 'document')),
  document_type text not null default 'unknown'
    check (document_type in (
      'packing_slip',
      'purchase_order',
      'vendor_invoice',
      'receipt',
      'inventory_label',
      'unknown'
    )),
  status text not null default 'extracted'
    check (status in ('extracted', 'needs_review', 'committed', 'undone', 'failed')),
  image_url text,
  extracted_payload jsonb not null default '{}'::jsonb,
  validation_report jsonb not null default '{}'::jsonb,
  matched_entities jsonb not null default '{}'::jsonb,
  committed_records jsonb not null default '{}'::jsonb,
  action_ledger_id uuid references public.agent_action_ledger(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_capture_events_ws_created
  on public.capture_events (workspace_id, created_at desc);

create index if not exists idx_capture_events_ws_status
  on public.capture_events (workspace_id, status, created_at desc);

create index if not exists idx_capture_events_action_ledger
  on public.capture_events (action_ledger_id)
  where action_ledger_id is not null;

alter table public.capture_events enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'capture_events' and policyname = 'capture_events_owner_all'
  ) then
    create policy capture_events_owner_all on public.capture_events
      for all to authenticated
      using (public.is_workspace_owner(workspace_id))
      with check (public.is_workspace_owner(workspace_id));
  end if;
end $$;

-- 2. Private Storage Bucket for Permanent Audit Proof (capture-vault)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capture-vault',
  'capture-vault',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'capture_vault_owner_select'
  ) then
    create policy capture_vault_owner_select on storage.objects
      for select to authenticated
      using (
        bucket_id = 'capture-vault'
        and public.is_workspace_owner(((storage.foldername(name))[1])::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'capture_vault_owner_insert'
  ) then
    create policy capture_vault_owner_insert on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'capture-vault'
        and public.is_workspace_owner(((storage.foldername(name))[1])::uuid)
      );
  end if;
end $$;

-- 3. ATOMIC RPC 1: commit_capture_event_atomic
-- Atomically applies inventory deltas, updates matched PO status/received_qty,
-- inserts draft vendor bill when applicable, logs an Agent Action Ledger entry,
-- and marks capture_events.status = 'committed' with full rollback snapshots.
create or replace function public.commit_capture_event_atomic(
  p_workspace_id uuid,
  p_capture_event_id uuid,
  p_commit_payload jsonb,
  p_autonomy_mode text default 'approve_1tap'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.capture_events%rowtype;
  v_mode text := coalesce(nullif(trim(p_autonomy_mode), ''), 'approve_1tap');
  v_doc_type text;
  v_vendor_name text;
  v_doc_number text;
  v_po_id uuid;
  v_po_prev_status text;
  v_po_new_status text;
  v_po_item_snapshots jsonb := '[]'::jsonb;
  v_inv_snapshots jsonb := '[]'::jsonb;
  v_bill_id uuid;
  v_ledger_id uuid;
  v_line jsonb;
  v_item_id uuid;
  v_qty_delta integer;
  v_unit_cost_cents bigint;
  v_prev_on_hand integer;
  v_new_on_hand integer;
  v_movement_id uuid;
  v_po_item_id uuid;
  v_prev_received integer;
  v_new_received integer;
  v_ordered_qty integer;
  v_total_cents bigint := coalesce((p_commit_payload->>'grand_total_cents')::bigint, 0);
  v_subtotal_cents bigint := coalesce((p_commit_payload->>'subtotal_cents')::bigint, 0);
  v_tax_cents bigint := coalesce((p_commit_payload->>'tax_cents')::bigint, 0);
  v_all_received boolean := true;
  v_any_received boolean := false;
  v_committed_records jsonb;
  v_summary text;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id;
  end if;

  if v_mode not in ('manual', 'approve_1tap', 'full_auto') then
    v_mode := 'approve_1tap';
  end if;

  select * into v_event
  from public.capture_events
  where id = p_capture_event_id
    and workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Capture event % not found', p_capture_event_id;
  end if;

  if v_event.status = 'committed' then
    return jsonb_build_object(
      'capture_event_id', v_event.id,
      'status', v_event.status,
      'action_ledger_id', v_event.action_ledger_id,
      'committed_records', v_event.committed_records,
      'already_committed', true
    );
  end if;

  v_doc_type := coalesce(nullif(p_commit_payload->>'document_type', ''), v_event.document_type);
  v_vendor_name := coalesce(nullif(trim(p_commit_payload->>'vendor_name'), ''), 'Captured Vendor');
  v_doc_number := coalesce(nullif(trim(p_commit_payload->>'document_number'), ''), 'SNAP-' || upper(substr(v_event.id::text, 1, 6)));

  if nullif(p_commit_payload->>'po_id', '') is not null then
    v_po_id := (p_commit_payload->>'po_id')::uuid;
    select status into v_po_prev_status
    from public.purchase_orders
    where id = v_po_id and workspace_id = p_workspace_id
    for update;
  end if;

  -- Apply inventory deltas line-by-line
  for v_line in select * from jsonb_array_elements(coalesce(p_commit_payload->'line_items', '[]'::jsonb))
  loop
    v_item_id := nullif(v_line->>'inventory_item_id', '')::uuid;
    v_qty_delta := coalesce((v_line->>'qty_delta')::integer, 0);
    v_unit_cost_cents := greatest(0, coalesce((v_line->>'unit_cost_cents')::bigint, 0));

    if v_item_id is not null and v_qty_delta <> 0 then
      select on_hand_qty into v_prev_on_hand
      from public.inventory_items
      where id = v_item_id and workspace_id = p_workspace_id
      for update;

      if found then
        v_new_on_hand := v_prev_on_hand + v_qty_delta;
        update public.inventory_items
        set on_hand_qty = v_new_on_hand,
            updated_at = now()
        where id = v_item_id and workspace_id = p_workspace_id;

        insert into public.inventory_movements (
          workspace_id, item_id, kind, quantity, balance, reason,
          movement_type, qty_delta, unit_cost_cents, reference_type, reference_id, notes
        )
        values (
          p_workspace_id,
          v_item_id,
          case when v_qty_delta > 0 then 'receive' else 'deduct' end,
          abs(v_qty_delta),
          v_new_on_hand,
          'Snap & Route ' || v_doc_type || ' (' || v_doc_number || ')',
          case when v_qty_delta > 0 then 'receive' else 'deduct' end,
          v_qty_delta,
          v_unit_cost_cents,
          'capture_event',
          v_event.id::text,
          'Committed via Snap & Route'
        )
        returning id into v_movement_id;

        v_inv_snapshots := v_inv_snapshots || jsonb_build_array(
          jsonb_build_object(
            'item_id', v_item_id,
            'qty_delta', v_qty_delta,
            'prev_on_hand', v_prev_on_hand,
            'new_on_hand', v_new_on_hand,
            'movement_id', v_movement_id
          )
        );
      end if;
    end if;

    -- Update matched PO line item received_qty if applicable
    v_po_item_id := nullif(v_line->>'po_item_id', '')::uuid;
    if v_po_id is not null and v_po_item_id is not null and v_qty_delta > 0 then
      select received_qty, ordered_qty into v_prev_received, v_ordered_qty
      from public.purchase_order_items
      where id = v_po_item_id and po_id = v_po_id and workspace_id = p_workspace_id
      for update;

      if found then
        v_new_received := v_prev_received + v_qty_delta;
        update public.purchase_order_items
        set received_qty = v_new_received
        where id = v_po_item_id and workspace_id = p_workspace_id;

        v_po_item_snapshots := v_po_item_snapshots || jsonb_build_array(
          jsonb_build_object(
            'po_item_id', v_po_item_id,
            'prev_received_qty', v_prev_received,
            'new_received_qty', v_new_received
          )
        );
      end if;
    end if;
  end loop;

  -- Update matched PO status
  if v_po_id is not null and v_po_prev_status is not null then
    select
      bool_and(received_qty >= ordered_qty),
      bool_or(received_qty > 0)
    into v_all_received, v_any_received
    from public.purchase_order_items
    where po_id = v_po_id and workspace_id = p_workspace_id;

    v_po_new_status := case
      when coalesce(v_all_received, false) then 'received'
      when coalesce(v_any_received, false) then 'partially_received'
      else v_po_prev_status
    end;

    update public.purchase_orders
    set status = v_po_new_status,
        updated_at = now()
    where id = v_po_id and workspace_id = p_workspace_id;
  end if;

  -- Insert draft vendor bill for vendor_invoice / receipt / packing_slip with total > 0
  if v_doc_type in ('vendor_invoice', 'receipt') and v_total_cents > 0 then
    insert into public.vendor_bills (
      workspace_id, po_id, vendor_name, invoice_number,
      subtotal_cents, tax_cents, total_cents, items_json,
      match_status, match_variance_cents, discrepancy_summary
    )
    values (
      p_workspace_id,
      v_po_id,
      v_vendor_name,
      v_doc_number,
      greatest(0, v_subtotal_cents),
      greatest(0, v_tax_cents),
      greatest(0, v_total_cents),
      coalesce(p_commit_payload->'line_items', '[]'::jsonb),
      case when coalesce((p_commit_payload->>'has_discrepancy')::boolean, false) then 'exception_flagged' else 'matched_clean' end,
      coalesce((p_commit_payload->>'variance_cents')::integer, 0),
      nullif(p_commit_payload->>'discrepancy_summary', '')
    )
    returning id into v_bill_id;
  end if;

  v_committed_records := jsonb_build_object(
    'inventory', v_inv_snapshots,
    'po', case when v_po_id is not null then jsonb_build_object(
      'po_id', v_po_id,
      'prev_status', v_po_prev_status,
      'new_status', v_po_new_status,
      'items', v_po_item_snapshots
    ) else null end,
    'vendor_bill_id', v_bill_id
  );

  v_summary := 'Snap & Route committed ' || replace(v_doc_type, '_', ' ') || ' (' || v_doc_number || ')';

  insert into public.agent_action_ledger (
    workspace_id, agent_name, module, action_type, autonomy_mode,
    summary, impact_cents, before_state, after_state, status
  )
  values (
    p_workspace_id,
    'Snap & Route Engine',
    case when v_doc_type in ('vendor_invoice', 'receipt') then 'bookkeeping' else 'inventory' end,
    'snap_route_commit',
    v_mode,
    v_summary,
    greatest(0, v_total_cents)::integer,
    jsonb_build_object('capture_event_id', v_event.id, 'prev_status', v_event.status, 'po_prev_status', v_po_prev_status),
    v_committed_records,
    'executed'
  )
  returning id into v_ledger_id;

  update public.capture_events
  set status = 'committed',
      document_type = v_doc_type,
      committed_records = v_committed_records,
      action_ledger_id = v_ledger_id,
      updated_at = now()
  where id = v_event.id and workspace_id = p_workspace_id;

  return jsonb_build_object(
    'capture_event_id', v_event.id,
    'status', 'committed',
    'action_ledger_id', v_ledger_id,
    'committed_records', v_committed_records
  );
end;
$$;

-- 4. ATOMIC RPC 2: undo_capture_event_atomic
-- Atomically reverses every inventory movement, PO status/received_qty,
-- removes staged vendor bill, marks Action Ledger reversed, and sets status='undone'.
create or replace function public.undo_capture_event_atomic(
  p_workspace_id uuid,
  p_capture_event_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.capture_events%rowtype;
  v_inv jsonb;
  v_po jsonb;
  v_po_item jsonb;
  v_item_id uuid;
  v_qty_delta integer;
  v_cur_on_hand integer;
  v_bill_id uuid;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id;
  end if;

  select * into v_event
  from public.capture_events
  where id = p_capture_event_id
    and workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Capture event % not found', p_capture_event_id;
  end if;

  if v_event.status = 'undone' then
    return jsonb_build_object(
      'capture_event_id', v_event.id,
      'status', 'undone',
      'already_undone', true
    );
  end if;

  if v_event.status <> 'committed' then
    raise exception 'Only committed capture events can be undone (current: %)', v_event.status;
  end if;

  -- Reverse inventory deltas
  for v_inv in select * from jsonb_array_elements(coalesce(v_event.committed_records->'inventory', '[]'::jsonb))
  loop
    v_item_id := nullif(v_inv->>'item_id', '')::uuid;
    v_qty_delta := coalesce((v_inv->>'qty_delta')::integer, 0);
    if v_item_id is not null and v_qty_delta <> 0 then
      select on_hand_qty into v_cur_on_hand
      from public.inventory_items
      where id = v_item_id and workspace_id = p_workspace_id
      for update;

      if found then
        update public.inventory_items
        set on_hand_qty = v_cur_on_hand - v_qty_delta,
            updated_at = now()
        where id = v_item_id and workspace_id = p_workspace_id;

        insert into public.inventory_movements (
          workspace_id, item_id, kind, quantity, balance, reason,
          movement_type, qty_delta, reference_type, reference_id, notes
        )
        values (
          p_workspace_id,
          v_item_id,
          'adjust',
          abs(v_qty_delta),
          v_cur_on_hand - v_qty_delta,
          '1-Click Undo Snap & Route (' || v_event.id::text || ')',
          'undo',
          -v_qty_delta,
          'capture_event_undo',
          v_event.id::text,
          'Atomic 1-Click Undo reversal'
        );
      end if;
    end if;
  end loop;

  -- Restore PO status & item received_qty
  v_po := v_event.committed_records->'po';
  if v_po is not null and jsonb_typeof(v_po) = 'object' then
    for v_po_item in select * from jsonb_array_elements(coalesce(v_po->'items', '[]'::jsonb))
    loop
      update public.purchase_order_items
      set received_qty = coalesce((v_po_item->>'prev_received_qty')::integer, received_qty)
      where id = (v_po_item->>'po_item_id')::uuid
        and workspace_id = p_workspace_id;
    end loop;

    if nullif(v_po->>'po_id', '') is not null and nullif(v_po->>'prev_status', '') is not null then
      update public.purchase_orders
      set status = v_po->>'prev_status',
          updated_at = now()
      where id = (v_po->>'po_id')::uuid
        and workspace_id = p_workspace_id;
    end if;
  end if;

  -- Remove staged draft vendor bill created by this capture
  v_bill_id := nullif(v_event.committed_records->>'vendor_bill_id', '')::uuid;
  if v_bill_id is not null then
    delete from public.vendor_bills
    where id = v_bill_id and workspace_id = p_workspace_id;
  end if;

  -- Mark Action Ledger reversed
  if v_event.action_ledger_id is not null then
    update public.agent_action_ledger
    set status = 'reversed',
        reversed_at = now()
    where id = v_event.action_ledger_id and workspace_id = p_workspace_id;
  end if;

  update public.capture_events
  set status = 'undone',
      updated_at = now()
  where id = v_event.id and workspace_id = p_workspace_id;

  return jsonb_build_object(
    'capture_event_id', v_event.id,
    'status', 'undone',
    'action_ledger_id', v_event.action_ledger_id
  );
end;
$$;
