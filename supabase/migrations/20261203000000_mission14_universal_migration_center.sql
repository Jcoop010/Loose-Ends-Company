-- ============================================================================
-- Loose Ends OS — Mission 14: Universal Migration Center & Full System Transfer
-- Strictly additive migration (zero DROP statements, multi-tenant owner RLS,
-- integer-cent BIGINT/INTEGER money, and atomic commit/undo RPCs).
-- ============================================================================

-- 1. public.vendors (Tenant-isolated vendor directory)
create table if not exists public.vendors (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  external_id    text,
  name           text not null check (length(trim(name)) between 1 and 200),
  contact_name   text,
  email          text,
  phone          text,
  payment_terms  text,
  account_number text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create unique index if not exists vendors_workspace_lower_name_idx
  on public.vendors (workspace_id, lower(trim(name)));

create index if not exists vendors_workspace_created_idx
  on public.vendors (workspace_id, created_at desc);

-- 2. public.migration_batches (Audit log + 1-Click Undo state for full imports)
create table if not exists public.migration_batches (
  id                        uuid primary key default gen_random_uuid(),
  workspace_id              uuid not null references public.workspaces(id) on delete cascade,
  user_id                   uuid default auth.uid(),
  source_system             text not null default 'mixed',
  status                    text not null default 'committed' check (
    status in ('previewed', 'committed', 'rolled_back', 'failed')
  ),
  file_manifest_json        jsonb not null default '[]'::jsonb,
  summary_json              jsonb not null default '{}'::jsonb,
  validation_report_json    jsonb not null default '{}'::jsonb,
  committed_record_ids_json jsonb not null default '{}'::jsonb,
  action_ledger_id          uuid references public.agent_action_ledger(id) on delete set null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index if not exists idx_migration_batches_ws_created
  on public.migration_batches (workspace_id, created_at desc);

create index if not exists idx_migration_batches_action_ledger
  on public.migration_batches (action_ledger_id)
  where action_ledger_id is not null;

-- 3. Strict Workspace-Owner RLS on Mission 14 Tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array['vendors', 'migration_batches'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from public, anon', tbl);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', tbl);

    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('workspace owners select %s', tbl)) then
      execute format(
        'create policy "workspace owners select %s" on public.%I for select to authenticated using (public.is_workspace_owner(workspace_id))',
        tbl, tbl
      );
    end if;

    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('workspace owners insert %s', tbl)) then
      execute format(
        'create policy "workspace owners insert %s" on public.%I for insert to authenticated with check (public.is_workspace_owner(workspace_id))',
        tbl, tbl
      );
    end if;

    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('workspace owners update %s', tbl)) then
      execute format(
        'create policy "workspace owners update %s" on public.%I for update to authenticated using (public.is_workspace_owner(workspace_id)) with check (public.is_workspace_owner(workspace_id))',
        tbl, tbl
      );
    end if;

    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = format('workspace owners delete %s', tbl)) then
      execute format(
        'create policy "workspace owners delete %s" on public.%I for delete to authenticated using (public.is_workspace_owner(workspace_id))',
        tbl, tbl
      );
    end if;
  end loop;
end $$;

-- 4. Atomic Full-System Migration Commit RPC
create or replace function public.commit_migration_batch_atomic(
  p_workspace_id uuid,
  p_source_system text,
  p_file_manifest jsonb,
  p_validation_report jsonb,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_source text := coalesce(nullif(trim(p_source_system), ''), 'mixed');
  v_batch_id uuid;
  v_ledger_id uuid;

  v_customer_map jsonb := '{}'::jsonb;
  v_inventory_map jsonb := '{}'::jsonb;
  v_po_map jsonb := '{}'::jsonb;

  v_created_customer_ids jsonb := '[]'::jsonb;
  v_created_vendor_ids jsonb := '[]'::jsonb;
  v_created_inventory_ids jsonb := '[]'::jsonb;
  v_updated_inventory_snapshots jsonb := '[]'::jsonb;
  v_created_movement_ids jsonb := '[]'::jsonb;
  v_created_quote_ids jsonb := '[]'::jsonb;
  v_created_job_ids jsonb := '[]'::jsonb;
  v_created_po_ids jsonb := '[]'::jsonb;
  v_created_invoice_ids jsonb := '[]'::jsonb;
  v_created_bill_ids jsonb := '[]'::jsonb;
  v_created_ledger_entry_ids jsonb := '[]'::jsonb;
  v_created_bank_tx_ids jsonb := '[]'::jsonb;
  v_created_workflow_ids jsonb := '[]'::jsonb;
  v_created_sop_ids jsonb := '[]'::jsonb;
  v_created_vault_ids jsonb := '[]'::jsonb;

  v_rec jsonb;
  v_child jsonb;
  v_id uuid;
  v_parent_id uuid;
  v_existing_id uuid;
  v_existing_inv public.inventory_items%rowtype;

  v_first_name text;
  v_last_name text;
  v_full_name text;
  v_email text;
  v_ext_id text;
  v_sku text;
  v_name text;
  v_on_hand integer;
  v_cost_cents integer;
  v_price_cents integer;
  v_reorder_pt integer;
  v_reorder_q integer;
  v_supplier text;
  v_location text;
  v_category text;

  v_cust_id uuid;
  v_inv_id uuid;
  v_po_id uuid;
  v_po_number text;
  v_status text;
  v_priority text;
  v_portal_token text;
  v_tax_bps integer;
  v_subtotal integer;
  v_tax integer;
  v_total integer;
  v_paid integer;
  v_due_date date;
  v_occ_date date;
  v_pos integer;
  v_qty integer;
  v_unit_cents integer;
  v_line_cents integer;
  v_sop_title text;
  v_sop_module text;

  v_prev_modules jsonb;
  v_next_modules jsonb;
  v_modules_changed boolean := false;

  v_summary jsonb;
  v_committed jsonb;
  v_impact_cents bigint := 0;
  v_total_records integer := 0;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;

  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Invalid migration payload';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_workspace_id::text, 73099));

  -- 1) Customers
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'customers', '[]'::jsonb)) loop
    v_first_name := left(coalesce(nullif(trim(v_rec->>'first_name'), ''), 'Customer'), 100);
    v_last_name := nullif(left(trim(coalesce(v_rec->>'last_name', '')), 100), '');
    v_full_name := lower(trim(v_first_name || ' ' || coalesce(v_last_name, '')));
    v_email := nullif(lower(trim(coalesce(v_rec->>'email', ''))), '');
    v_ext_id := nullif(trim(coalesce(v_rec->>'external_id', '')), '');
    v_existing_id := null;

    if v_ext_id is not null then
      select id into v_existing_id from public.customers
      where workspace_id = p_workspace_id and external_id = v_ext_id limit 1;
    end if;

    if v_existing_id is null and v_email is not null then
      select id into v_existing_id from public.customers
      where workspace_id = p_workspace_id and lower(trim(email)) = v_email limit 1;
    end if;

    if v_existing_id is null and length(v_full_name) > 0 then
      select id into v_existing_id from public.customers
      where workspace_id = p_workspace_id
        and lower(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, ''))) = v_full_name
      limit 1;
    end if;

    if v_existing_id is null then
      insert into public.customers (
        workspace_id, external_id, first_name, last_name, email, phone, notes
      ) values (
        p_workspace_id,
        v_ext_id,
        v_first_name,
        v_last_name,
        v_email,
        nullif(left(trim(coalesce(v_rec->>'phone', '')), 50), ''),
        nullif(left(trim(coalesce(v_rec->>'notes', '')), 5000), '')
      )
      returning id into v_id;

      v_created_customer_ids := v_created_customer_ids || to_jsonb(v_id::text);
    else
      v_id := v_existing_id;
    end if;

    if length(v_full_name) > 0 then
      v_customer_map := jsonb_set(v_customer_map, array[v_full_name], to_jsonb(v_id::text), true);
    end if;
    if v_email is not null then
      v_customer_map := jsonb_set(v_customer_map, array[v_email], to_jsonb(v_id::text), true);
    end if;
  end loop;

  -- 2) Vendors
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'vendors', '[]'::jsonb)) loop
    v_name := left(coalesce(nullif(trim(v_rec->>'name'), ''), 'Vendor'), 200);
    select id into v_existing_id from public.vendors
    where workspace_id = p_workspace_id and lower(trim(name)) = lower(trim(v_name)) limit 1;

    if v_existing_id is null then
      insert into public.vendors (
        workspace_id, external_id, name, contact_name, email, phone, payment_terms, account_number, notes
      ) values (
        p_workspace_id,
        nullif(trim(coalesce(v_rec->>'external_id', '')), ''),
        v_name,
        nullif(trim(coalesce(v_rec->>'contact_name', '')), ''),
        nullif(lower(trim(coalesce(v_rec->>'email', ''))), ''),
        nullif(trim(coalesce(v_rec->>'phone', '')), ''),
        nullif(trim(coalesce(v_rec->>'payment_terms', '')), ''),
        nullif(trim(coalesce(v_rec->>'account_number', '')), ''),
        nullif(trim(coalesce(v_rec->>'notes', '')), '')
      )
      returning id into v_id;

      v_created_vendor_ids := v_created_vendor_ids || to_jsonb(v_id::text);
    end if;
  end loop;

  -- 3) Inventory & Opening Stock
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'inventory', '[]'::jsonb)) loop
    v_sku := left(coalesce(nullif(trim(v_rec->>'sku'), ''), 'SKU-' || upper(substr(gen_random_uuid()::text, 1, 6))), 100);
    v_name := left(coalesce(nullif(trim(v_rec->>'name'), ''), v_sku), 200);
    v_on_hand := greatest(0, coalesce((v_rec->>'on_hand_qty')::integer, 0));
    v_cost_cents := greatest(0, coalesce((v_rec->>'unit_cost_cents')::integer, 0));
    v_price_cents := greatest(0, coalesce((v_rec->>'unit_price_cents')::integer, 0));
    v_reorder_pt := greatest(0, coalesce((v_rec->>'reorder_point_qty')::integer, 0));
    v_reorder_q := greatest(1, coalesce((v_rec->>'reorder_qty')::integer, 1));
    v_supplier := nullif(trim(coalesce(v_rec->>'supplier', '')), '');
    v_location := nullif(trim(coalesce(v_rec->>'location', '')), '');
    v_category := nullif(trim(coalesce(v_rec->>'category', '')), '');

    select * into v_existing_inv from public.inventory_items
    where workspace_id = p_workspace_id and sku = v_sku limit 1;

    if found then
      v_updated_inventory_snapshots := v_updated_inventory_snapshots || jsonb_build_array(
        jsonb_build_object(
          'id', v_existing_inv.id,
          'name', v_existing_inv.name,
          'category', v_existing_inv.category,
          'supplier', v_existing_inv.preferred_vendor,
          'location', v_existing_inv.location,
          'unit_cost_cents', v_existing_inv.unit_cost_cents,
          'unit_price_cents', v_existing_inv.unit_price_cents,
          'on_hand_qty', v_existing_inv.on_hand_qty,
          'reorder_point_qty', v_existing_inv.reorder_point_qty,
          'reorder_qty', v_existing_inv.reorder_qty
        )
      );

      update public.inventory_items set
        name = v_name,
        barcode = coalesce(nullif(trim(coalesce(v_rec->>'barcode', '')), ''), barcode),
        category = coalesce(v_category, category),
        description = coalesce(nullif(trim(coalesce(v_rec->>'description', '')), ''), description),
        preferred_vendor = coalesce(v_supplier, preferred_vendor),
        location = coalesce(v_location, location),
        bin_code = coalesce(nullif(trim(coalesce(v_rec->>'bin_code', '')), ''), bin_code),
        unit_cost_cents = v_cost_cents,
        unit_price_cents = v_price_cents,
        on_hand_qty = greatest(v_on_hand, reserved_qty),
        reorder_point_qty = v_reorder_pt,
        reorder_qty = v_reorder_q,
        updated_at = now()
      where id = v_existing_inv.id and workspace_id = p_workspace_id;

      v_inv_id := v_existing_inv.id;
    else
      insert into public.inventory_items (
        workspace_id, name, sku, barcode, category, description,
        supplier, preferred_vendor, location, bin_code,
        purchase_cost, selling_price, quantity, reserved,
        reorder_threshold, reorder_quantity,
        unit_cost_cents, unit_price_cents, on_hand_qty, reserved_qty,
        reorder_point_qty, reorder_qty
      ) values (
        p_workspace_id,
        v_name,
        v_sku,
        nullif(trim(coalesce(v_rec->>'barcode', '')), ''),
        v_category,
        nullif(trim(coalesce(v_rec->>'description', '')), ''),
        v_supplier,
        v_supplier,
        v_location,
        nullif(trim(coalesce(v_rec->>'bin_code', '')), ''),
        round((v_cost_cents::numeric / 100.0), 2),
        round((v_price_cents::numeric / 100.0), 2),
        v_on_hand::numeric(14,3),
        0,
        v_reorder_pt::numeric(14,3),
        v_reorder_q::numeric(14,3),
        v_cost_cents,
        v_price_cents,
        v_on_hand,
        0,
        v_reorder_pt,
        v_reorder_q
      )
      returning id into v_inv_id;

      v_created_inventory_ids := v_created_inventory_ids || to_jsonb(v_inv_id::text);

      if v_on_hand > 0 then
        insert into public.inventory_movements (
          workspace_id, item_id, kind, quantity, balance, reason, actor_id
        ) values (
          p_workspace_id, v_inv_id, 'receipt', v_on_hand::numeric(14,3), v_on_hand::numeric(14,3),
          'Universal Migration opening stock', v_actor_id
        )
        returning id into v_id;

        v_created_movement_ids := v_created_movement_ids || to_jsonb(v_id::text);
      end if;
    end if;

    v_inventory_map := jsonb_set(v_inventory_map, array[lower(v_sku)], to_jsonb(v_inv_id::text), true);
    v_impact_cents := v_impact_cents + (v_on_hand::bigint * v_cost_cents::bigint);
  end loop;

  -- 4) Quotes & Sales Orders
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'quotes', '[]'::jsonb)) loop
    v_name := coalesce(nullif(trim(v_rec->>'customer_name'), ''), 'Migrated Customer');
    v_email := nullif(lower(trim(coalesce(v_rec->>'customer_email', ''))), '');
    v_cust_id := nullif(coalesce(v_customer_map->>lower(v_name), v_customer_map->>coalesce(v_email, '')), '')::uuid;

    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'draft');
    if v_status not in ('draft', 'sent', 'signed', 'declined', 'expired') then
      v_status := 'draft';
    end if;

    v_tax_bps := greatest(0, least(5000, coalesce((v_rec->>'tax_bps')::integer, 0)));
    v_subtotal := greatest(0, coalesce((v_rec->>'subtotal_cents')::integer, 0));
    v_tax := greatest(0, coalesce((v_rec->>'tax_cents')::integer, 0));
    v_total := greatest(0, coalesce((v_rec->>'total_cents')::integer, v_subtotal + v_tax));
    v_portal_token := 'mig_' || replace(gen_random_uuid()::text, '-', '');

    begin
      v_due_date := nullif(trim(coalesce(v_rec->>'valid_until', '')), '')::date;
    exception when others then
      v_due_date := null;
    end;

    insert into public.quotes (
      workspace_id, customer_id, quote_number, title, customer_name, customer_email,
      subtotal_cents, tax_bps, tax_cents, total_cents, status, portal_token, valid_until, notes
    ) values (
      p_workspace_id,
      v_cust_id,
      coalesce(nullif(trim(v_rec->>'quote_number'), ''), 'QTE-' || upper(substr(gen_random_uuid()::text, 1, 6))),
      coalesce(nullif(trim(v_rec->>'title'), ''), 'Migrated Quote'),
      v_name,
      v_email,
      v_subtotal,
      v_tax_bps,
      v_tax,
      v_total,
      v_status,
      v_portal_token,
      v_due_date,
      nullif(trim(coalesce(v_rec->>'notes', '')), '')
    )
    returning id into v_parent_id;

    v_created_quote_ids := v_created_quote_ids || to_jsonb(v_parent_id::text);
    v_impact_cents := v_impact_cents + v_total::bigint;

    v_pos := 0;
    for v_child in select value from jsonb_array_elements(coalesce(v_rec->'items', '[]'::jsonb)) loop
      v_qty := greatest(1, coalesce((v_child->>'quantity')::integer, 1));
      v_unit_cents := greatest(0, coalesce((v_child->>'unit_price_cents')::integer, 0));
      v_line_cents := greatest(0, coalesce((v_child->>'line_total_cents')::integer, v_qty * v_unit_cents));
      insert into public.quote_items (
        workspace_id, quote_id, position, description, quantity, unit_price_cents, line_total_cents
      ) values (
        p_workspace_id,
        v_parent_id,
        v_pos,
        coalesce(nullif(trim(v_child->>'description'), ''), 'Line Item'),
        v_qty,
        v_unit_cents,
        v_line_cents
      );
      v_pos := v_pos + 1;
    end loop;
  end loop;

  -- 5) Ops Jobs / Work Orders
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'jobs', '[]'::jsonb)) loop
    v_name := coalesce(nullif(trim(v_rec->>'customer_name'), ''), '');
    v_cust_id := nullif(v_customer_map->>lower(v_name), '')::uuid;

    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'draft');
    if v_status not in ('draft', 'quoted', 'approved', 'scheduled', 'in_progress', 'completed', 'cancelled') then
      v_status := 'draft';
    end if;

    v_priority := coalesce(nullif(trim(v_rec->>'priority'), ''), 'normal');
    if v_priority not in ('low', 'normal', 'high', 'urgent') then
      v_priority := 'normal';
    end if;

    v_total := greatest(0, coalesce((v_rec->>'labor_total_cents')::integer, 0));

    insert into public.ops_jobs (
      workspace_id, customer_id, title, status, priority, notes, checklist, labor_total
    ) values (
      p_workspace_id,
      v_cust_id,
      left(coalesce(nullif(trim(v_rec->>'title'), ''), 'Migrated Work Order'), 200),
      v_status,
      v_priority,
      nullif(trim(coalesce(v_rec->>'notes', '')), ''),
      case when jsonb_typeof(v_rec->'checklist') = 'array' then v_rec->'checklist' else '[]'::jsonb end,
      round((v_total::numeric / 100.0), 2)
    )
    returning id into v_id;

    v_created_job_ids := v_created_job_ids || to_jsonb(v_id::text);
  end loop;

  -- 6) Purchase Orders
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'purchase_orders', '[]'::jsonb)) loop
    v_po_number := coalesce(nullif(trim(v_rec->>'po_number'), ''), 'PO-' || upper(substr(gen_random_uuid()::text, 1, 6)));
    if exists (select 1 from public.purchase_orders where workspace_id = p_workspace_id and po_number = v_po_number) then
      v_po_number := v_po_number || '-MIG-' || upper(substr(gen_random_uuid()::text, 1, 4));
    end if;

    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'sent');
    if v_status not in ('draft', 'pending_approval', 'sent', 'partially_received', 'received', 'closed') then
      v_status := 'sent';
    end if;

    v_total := greatest(0, coalesce((v_rec->>'total_cents')::integer, 0));
    begin
      v_due_date := nullif(trim(coalesce(v_rec->>'expected_date', '')), '')::date;
    exception when others then
      v_due_date := null;
    end;

    insert into public.purchase_orders (
      workspace_id, po_number, vendor_name, status, total_cents, expected_date, notes
    ) values (
      p_workspace_id,
      v_po_number,
      coalesce(nullif(trim(v_rec->>'vendor_name'), ''), 'Vendor'),
      v_status,
      v_total,
      v_due_date,
      nullif(trim(coalesce(v_rec->>'notes', '')), '')
    )
    returning id into v_parent_id;

    v_created_po_ids := v_created_po_ids || to_jsonb(v_parent_id::text);
    v_po_map := jsonb_set(v_po_map, array[lower(coalesce(nullif(trim(v_rec->>'po_number'), ''), v_po_number))], to_jsonb(v_parent_id::text), true);

    for v_child in select value from jsonb_array_elements(coalesce(v_rec->'items', '[]'::jsonb)) loop
      v_sku := coalesce(nullif(trim(v_child->>'sku'), ''), 'MISC-ITEM');
      v_inv_id := nullif(v_inventory_map->>lower(v_sku), '')::uuid;
      v_qty := greatest(1, coalesce((v_child->>'ordered_qty')::integer, 1));
      v_unit_cents := greatest(0, coalesce((v_child->>'unit_cost_cents')::integer, 0));
      v_line_cents := greatest(0, coalesce((v_child->>'line_total_cents')::integer, v_qty * v_unit_cents));

      insert into public.purchase_order_items (
        workspace_id, po_id, inventory_item_id, sku, description, ordered_qty, received_qty, unit_cost_cents, line_total_cents
      ) values (
        p_workspace_id,
        v_parent_id,
        v_inv_id,
        v_sku,
        coalesce(nullif(trim(v_child->>'description'), ''), v_sku),
        v_qty,
        greatest(0, coalesce((v_child->>'received_qty')::integer, 0)),
        v_unit_cents,
        v_line_cents
      );
    end loop;
  end loop;

  -- 7) Invoices (AR)
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'invoices', '[]'::jsonb)) loop
    v_name := coalesce(nullif(trim(v_rec->>'customer_name'), ''), 'Migrated Customer');
    v_email := nullif(lower(trim(coalesce(v_rec->>'customer_email', ''))), '');
    v_cust_id := nullif(coalesce(v_customer_map->>lower(v_name), v_customer_map->>coalesce(v_email, '')), '')::uuid;

    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'sent');
    if v_status not in ('draft', 'sent', 'paid', 'overdue', 'void') then
      v_status := 'sent';
    end if;

    v_tax_bps := greatest(0, least(5000, coalesce((v_rec->>'tax_bps')::integer, 0)));
    v_subtotal := greatest(0, coalesce((v_rec->>'subtotal_cents')::integer, 0));
    v_tax := greatest(0, coalesce((v_rec->>'tax_cents')::integer, 0));
    v_total := greatest(0, coalesce((v_rec->>'total_cents')::integer, v_subtotal + v_tax));
    v_paid := greatest(0, least(v_total, coalesce((v_rec->>'amount_paid_cents')::integer, 0)));

    begin
      v_due_date := coalesce(nullif(trim(coalesce(v_rec->>'due_date', '')), '')::date, current_date + 14);
    exception when others then
      v_due_date := current_date + 14;
    end;

    insert into public.invoices (
      workspace_id, customer_id, invoice_number, title, customer_name, customer_email,
      subtotal_cents, tax_bps, tax_cents, total_cents, amount_paid_cents, due_date, status
    ) values (
      p_workspace_id,
      v_cust_id,
      coalesce(nullif(trim(v_rec->>'invoice_number'), ''), 'INV-' || upper(substr(gen_random_uuid()::text, 1, 6))),
      coalesce(nullif(trim(v_rec->>'title'), ''), 'Migrated Invoice'),
      v_name,
      v_email,
      v_subtotal,
      v_tax_bps,
      v_tax,
      v_total,
      v_paid,
      v_due_date,
      v_status
    )
    returning id into v_parent_id;

    v_created_invoice_ids := v_created_invoice_ids || to_jsonb(v_parent_id::text);
    v_impact_cents := v_impact_cents + v_total::bigint;

    v_pos := 0;
    for v_child in select value from jsonb_array_elements(coalesce(v_rec->'items', '[]'::jsonb)) loop
      v_qty := greatest(1, coalesce((v_child->>'quantity')::integer, 1));
      v_unit_cents := greatest(0, coalesce((v_child->>'unit_price_cents')::integer, 0));
      v_line_cents := greatest(0, coalesce((v_child->>'line_total_cents')::integer, v_qty * v_unit_cents));

      insert into public.invoice_items (
        workspace_id, invoice_id, position, description, quantity, unit_price_cents, line_total_cents
      ) values (
        p_workspace_id,
        v_parent_id,
        v_pos,
        coalesce(nullif(trim(v_child->>'description'), ''), 'Invoice Line Item'),
        v_qty,
        v_unit_cents,
        v_line_cents
      );
      v_pos := v_pos + 1;
    end loop;
  end loop;

  -- 8) Vendor Bills (AP)
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'vendor_bills', '[]'::jsonb)) loop
    v_po_id := nullif(v_po_map->>lower(trim(coalesce(v_rec->>'po_number', ''))), '')::uuid;
    v_status := coalesce(nullif(trim(v_rec->>'match_status'), ''), 'unmatched');
    if v_status not in ('unmatched', 'matched_clean', 'exception_flagged', 'disputed', 'paid') then
      v_status := 'unmatched';
    end if;

    v_subtotal := greatest(0, coalesce((v_rec->>'subtotal_cents')::integer, 0));
    v_tax := greatest(0, coalesce((v_rec->>'tax_cents')::integer, 0));
    v_total := greatest(0, coalesce((v_rec->>'total_cents')::integer, v_subtotal + v_tax));

    begin
      v_due_date := coalesce(nullif(trim(coalesce(v_rec->>'due_date', '')), '')::date, current_date + 30);
    exception when others then
      v_due_date := current_date + 30;
    end;

    insert into public.vendor_bills (
      workspace_id, po_id, vendor_name, invoice_number, subtotal_cents, tax_cents, total_cents,
      due_date, items_json, match_status, match_variance_cents, discrepancy_summary
    ) values (
      p_workspace_id,
      v_po_id,
      coalesce(nullif(trim(v_rec->>'vendor_name'), ''), 'Vendor'),
      coalesce(nullif(trim(v_rec->>'invoice_number'), ''), 'BILL-' || upper(substr(gen_random_uuid()::text, 1, 6))),
      v_subtotal,
      v_tax,
      v_total,
      v_due_date,
      case when jsonb_typeof(v_rec->'items_json') = 'array' then v_rec->'items_json' else '[]'::jsonb end,
      v_status,
      0,
      nullif(trim(coalesce(v_rec->>'discrepancy_summary', '')), '')
    )
    returning id into v_id;

    v_created_bill_ids := v_created_bill_ids || to_jsonb(v_id::text);
    v_impact_cents := v_impact_cents + v_total::bigint;
  end loop;

  -- 9) Ledger Entries (Bookkeeping)
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'ledger_entries', '[]'::jsonb)) loop
    v_status := coalesce(nullif(trim(v_rec->>'entry_type'), ''), 'expense');
    if v_status not in ('revenue', 'cogs', 'expense', 'ap_scheduled') then
      v_status := 'expense';
    end if;

    begin
      v_occ_date := coalesce(nullif(trim(coalesce(v_rec->>'occurred_on', '')), '')::date, current_date);
    exception when others then
      v_occ_date := current_date;
    end;

    insert into public.ledger_entries (
      workspace_id, entry_type, category, description, amount_cents, occurred_on, source_ref
    ) values (
      p_workspace_id,
      v_status,
      coalesce(nullif(trim(v_rec->>'category'), ''), 'Migrated'),
      coalesce(nullif(trim(v_rec->>'description'), ''), 'Migrated Ledger Entry'),
      coalesce((v_rec->>'amount_cents')::integer, 0),
      v_occ_date,
      nullif(trim(coalesce(v_rec->>'source_ref', '')), '')
    )
    returning id into v_id;

    v_created_ledger_entry_ids := v_created_ledger_entry_ids || to_jsonb(v_id::text);
  end loop;

  -- 10) Bank Feed Transactions
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'bank_transactions', '[]'::jsonb)) loop
    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'unmatched');
    if v_status not in ('unmatched', 'auto_matched', 'reconciled', 'excluded') then
      v_status := 'unmatched';
    end if;

    begin
      v_occ_date := coalesce(nullif(trim(coalesce(v_rec->>'posted_date', '')), '')::date, current_date);
    exception when others then
      v_occ_date := current_date;
    end;

    insert into public.bank_feed_transactions (
      workspace_id, source, posted_date, merchant_name, amount_cents, direction, status, proof_summary
    ) values (
      p_workspace_id,
      case when (v_rec->>'source') in ('plaid_webhook', 'ofx_qbo', 'bank_csv') then (v_rec->>'source') else 'bank_csv' end,
      v_occ_date,
      coalesce(nullif(trim(v_rec->>'merchant_name'), ''), 'Bank Transaction'),
      greatest(0, coalesce((v_rec->>'amount_cents')::integer, 0)),
      case when (v_rec->>'direction') in ('inflow', 'outflow') then (v_rec->>'direction') else 'outflow' end,
      v_status,
      coalesce(nullif(trim(v_rec->>'proof_summary'), ''), 'Imported via Universal Migration')
    )
    returning id into v_id;

    v_created_bank_tx_ids := v_created_bank_tx_ids || to_jsonb(v_id::text);
  end loop;

  -- 11) Workflows
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'workflows', '[]'::jsonb)) loop
    v_status := coalesce(nullif(trim(v_rec->>'mode'), ''), 'approval');
    if v_status not in ('manual', 'automatic', 'approval') then
      v_status := 'approval';
    end if;

    v_priority := coalesce(nullif(trim(v_rec->>'trigger_type'), ''), 'manual');
    if v_priority not in ('record_created', 'record_updated', 'record_due', 'manual', 'schedule') then
      v_priority := 'manual';
    end if;

    insert into public.workflows (
      workspace_id, name, description, enabled, mode, trigger_type, trigger_config, conditions, actions
    ) values (
      p_workspace_id,
      coalesce(nullif(trim(v_rec->>'name'), ''), 'Migrated Workflow'),
      nullif(trim(coalesce(v_rec->>'description', '')), ''),
      coalesce((v_rec->>'enabled')::boolean, false),
      v_status,
      v_priority,
      case when jsonb_typeof(v_rec->'trigger_config') = 'object' then v_rec->'trigger_config' else '{}'::jsonb end,
      case when jsonb_typeof(v_rec->'conditions') = 'array' then v_rec->'conditions' else '[]'::jsonb end,
      case when jsonb_typeof(v_rec->'actions') = 'array' then v_rec->'actions' else '[]'::jsonb end
    )
    returning id into v_id;

    v_created_workflow_ids := v_created_workflow_ids || to_jsonb(v_id::text);
  end loop;

  -- 12) Living SOPs
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'sops', '[]'::jsonb)) loop
    v_sop_module := coalesce(nullif(trim(v_rec->>'module_key'), ''), 'operations');
    v_sop_title := coalesce(nullif(trim(v_rec->>'title'), ''), 'Migrated SOP');
    if exists (
      select 1 from public.living_sops
      where workspace_id = p_workspace_id and module_key = v_sop_module and title = v_sop_title
    ) then
      v_sop_title := v_sop_title || ' (' || upper(substr(gen_random_uuid()::text, 1, 4)) || ')';
    end if;

    insert into public.living_sops (
      workspace_id, module_key, title, trigger_event, steps_json, version, auto_generated
    ) values (
      p_workspace_id,
      v_sop_module,
      v_sop_title,
      coalesce(nullif(trim(v_rec->>'trigger_event'), ''), 'Manual or migrated trigger'),
      case when jsonb_typeof(v_rec->'steps') = 'array' then v_rec->'steps' else '[]'::jsonb end,
      1,
      false
    )
    returning id into v_id;

    v_created_sop_ids := v_created_sop_ids || to_jsonb(v_id::text);
  end loop;

  -- 13) Compliance Vault Items
  for v_rec in select value from jsonb_array_elements(coalesce(p_payload->'compliance_vault', '[]'::jsonb)) loop
    v_priority := coalesce(nullif(trim(v_rec->>'doc_type'), ''), 'contract');
    if v_priority not in ('contract', 'coi', 'license', 'saas_renewal', 'lease') then
      v_priority := 'contract';
    end if;

    v_status := coalesce(nullif(trim(v_rec->>'status'), ''), 'active');
    if v_status not in ('active', 'expiring_soon', 'notice_staged', 'expired', 'cancelled') then
      v_status := 'active';
    end if;

    begin
      v_due_date := coalesce(nullif(trim(coalesce(v_rec->>'expires_on', '')), '')::date, current_date + 365);
    exception when others then
      v_due_date := current_date + 365;
    end;

    insert into public.compliance_vault_items (
      workspace_id, doc_type, title, counterparty, expires_on, notice_window_days, annual_value_cents, status, notes
    ) values (
      p_workspace_id,
      v_priority,
      coalesce(nullif(trim(v_rec->>'title'), ''), 'Migrated Agreement'),
      coalesce(nullif(trim(v_rec->>'counterparty'), ''), 'Counterparty'),
      v_due_date,
      greatest(0, coalesce((v_rec->>'notice_window_days')::integer, 45)),
      greatest(0, coalesce((v_rec->>'annual_value_cents')::integer, 0)),
      v_status,
      nullif(trim(coalesce(v_rec->>'notes', '')), '')
    )
    returning id into v_id;

    v_created_vault_ids := v_created_vault_ids || to_jsonb(v_id::text);
  end loop;

  -- Auto-enable workspace modules corresponding to imported data
  select modules_enabled into v_prev_modules
  from public.workspace_settings
  where workspace_id = p_workspace_id;

  v_next_modules := coalesce(
    v_prev_modules,
    '{"crm":true,"quotes":true,"billing":true,"inventory":false,"bookkeeping":false,"projects":false,"vault":true}'::jsonb
  );

  if jsonb_array_length(v_created_inventory_ids) > 0
     or jsonb_array_length(v_updated_inventory_snapshots) > 0
     or jsonb_array_length(v_created_po_ids) > 0 then
    v_next_modules := jsonb_set(v_next_modules, '{inventory}', 'true'::jsonb, true);
    v_modules_changed := true;
  end if;

  if jsonb_array_length(v_created_bill_ids) > 0
     or jsonb_array_length(v_created_ledger_entry_ids) > 0
     or jsonb_array_length(v_created_bank_tx_ids) > 0 then
    v_next_modules := jsonb_set(v_next_modules, '{bookkeeping}', 'true'::jsonb, true);
    v_modules_changed := true;
  end if;

  if jsonb_array_length(v_created_job_ids) > 0 then
    v_next_modules := jsonb_set(v_next_modules, '{projects}', 'true'::jsonb, true);
    v_modules_changed := true;
  end if;

  if jsonb_array_length(v_created_sop_ids) > 0
     or jsonb_array_length(v_created_vault_ids) > 0 then
    v_next_modules := jsonb_set(v_next_modules, '{vault}', 'true'::jsonb, true);
    v_modules_changed := true;
  end if;

  if v_modules_changed then
    insert into public.workspace_settings (workspace_id, modules_enabled, updated_at)
    values (p_workspace_id, v_next_modules, now())
    on conflict (workspace_id) do update set
      modules_enabled = excluded.modules_enabled,
      updated_at = now();
  end if;

  v_summary := jsonb_build_object(
    'customers', jsonb_array_length(v_created_customer_ids),
    'vendors', jsonb_array_length(v_created_vendor_ids),
    'inventory', jsonb_array_length(v_created_inventory_ids) + jsonb_array_length(v_updated_inventory_snapshots),
    'quotes', jsonb_array_length(v_created_quote_ids),
    'jobs', jsonb_array_length(v_created_job_ids),
    'purchase_orders', jsonb_array_length(v_created_po_ids),
    'invoices', jsonb_array_length(v_created_invoice_ids),
    'vendor_bills', jsonb_array_length(v_created_bill_ids),
    'ledger_entries', jsonb_array_length(v_created_ledger_entry_ids),
    'bank_transactions', jsonb_array_length(v_created_bank_tx_ids),
    'workflows', jsonb_array_length(v_created_workflow_ids),
    'sops', jsonb_array_length(v_created_sop_ids),
    'compliance_vault', jsonb_array_length(v_created_vault_ids)
  );

  v_total_records :=
    jsonb_array_length(v_created_customer_ids) +
    jsonb_array_length(v_created_vendor_ids) +
    jsonb_array_length(v_created_inventory_ids) +
    jsonb_array_length(v_updated_inventory_snapshots) +
    jsonb_array_length(v_created_quote_ids) +
    jsonb_array_length(v_created_job_ids) +
    jsonb_array_length(v_created_po_ids) +
    jsonb_array_length(v_created_invoice_ids) +
    jsonb_array_length(v_created_bill_ids) +
    jsonb_array_length(v_created_ledger_entry_ids) +
    jsonb_array_length(v_created_bank_tx_ids) +
    jsonb_array_length(v_created_workflow_ids) +
    jsonb_array_length(v_created_sop_ids) +
    jsonb_array_length(v_created_vault_ids);

  v_committed := jsonb_build_object(
    'created_customer_ids', v_created_customer_ids,
    'created_vendor_ids', v_created_vendor_ids,
    'created_inventory_ids', v_created_inventory_ids,
    'updated_inventory_snapshots', v_updated_inventory_snapshots,
    'created_movement_ids', v_created_movement_ids,
    'created_quote_ids', v_created_quote_ids,
    'created_job_ids', v_created_job_ids,
    'created_po_ids', v_created_po_ids,
    'created_invoice_ids', v_created_invoice_ids,
    'created_bill_ids', v_created_bill_ids,
    'created_ledger_entry_ids', v_created_ledger_entry_ids,
    'created_bank_tx_ids', v_created_bank_tx_ids,
    'created_workflow_ids', v_created_workflow_ids,
    'created_sop_ids', v_created_sop_ids,
    'created_vault_ids', v_created_vault_ids,
    'previous_modules_enabled', case when v_modules_changed then v_prev_modules else null end
  );

  insert into public.migration_batches (
    workspace_id,
    user_id,
    source_system,
    status,
    file_manifest_json,
    summary_json,
    validation_report_json,
    committed_record_ids_json
  ) values (
    p_workspace_id,
    v_actor_id,
    v_source,
    'committed',
    coalesce(p_file_manifest, '[]'::jsonb),
    v_summary,
    coalesce(p_validation_report, '{}'::jsonb),
    v_committed
  )
  returning id into v_batch_id;

  insert into public.agent_action_ledger (
    workspace_id,
    agent_name,
    module,
    action_type,
    autonomy_mode,
    summary,
    impact_cents,
    before_state,
    after_state,
    status
  ) values (
    p_workspace_id,
    'Universal Migration Engine',
    'migration',
    'universal_migration_commit',
    'approve_1tap',
    format('Imported %s organized records from %s into Loose Ends OS', v_total_records, v_source),
    least(v_impact_cents, 2147483647)::integer,
    jsonb_build_object(
      'migration_batch_id', v_batch_id,
      'previous_modules_enabled', case when v_modules_changed then v_prev_modules else null end
    ),
    jsonb_build_object(
      'migration_batch_id', v_batch_id,
      'source_system', v_source,
      'summary', v_summary
    ),
    'executed'
  )
  returning id into v_ledger_id;

  update public.migration_batches
  set action_ledger_id = v_ledger_id,
      updated_at = now()
  where id = v_batch_id;

  return jsonb_build_object(
    'batch_id', v_batch_id,
    'action_ledger_id', v_ledger_id,
    'status', 'committed',
    'summary', v_summary,
    'committed_record_ids', v_committed
  );
end;
$$;

-- 5. Atomic 1-Click Undo Migration Batch RPC
create or replace function public.undo_migration_batch_atomic(
  p_workspace_id uuid,
  p_batch_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_batch public.migration_batches%rowtype;
  v_committed jsonb;
  v_snap jsonb;
  v_ids uuid[];
  v_now timestamptz := now();
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Access denied for workspace %', p_workspace_id using errcode = '42501';
  end if;

  select * into v_batch
  from public.migration_batches
  where id = p_batch_id and workspace_id = p_workspace_id
  for update;

  if not found then
    raise exception 'Migration batch % not found', p_batch_id;
  end if;

  if v_batch.status = 'rolled_back' then
    return jsonb_build_object(
      'batch_id', v_batch.id,
      'action_ledger_id', v_batch.action_ledger_id,
      'status', 'rolled_back',
      'already_rolled_back', true
    );
  end if;

  v_committed := coalesce(v_batch.committed_record_ids_json, '{}'::jsonb);

  -- Reverse dependency order deletions
  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_vault_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.compliance_vault_items where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_sop_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.living_sops where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_workflow_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.workflows where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_bank_tx_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.bank_feed_transactions where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_ledger_entry_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.ledger_entries where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_bill_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.vendor_bills where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_invoice_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.invoices where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_po_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.purchase_orders where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_job_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.ops_jobs where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_quote_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.quotes where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_movement_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.inventory_movements where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_inventory_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.inventory_items where workspace_id = p_workspace_id and id = any(v_ids); end if;

  for v_snap in select value from jsonb_array_elements(coalesce(v_committed->'updated_inventory_snapshots', '[]'::jsonb)) loop
    update public.inventory_items set
      name = coalesce(nullif(trim(v_snap->>'name'), ''), name),
      category = v_snap->>'category',
      preferred_vendor = v_snap->>'supplier',
      location = v_snap->>'location',
      unit_cost_cents = greatest(0, coalesce((v_snap->>'unit_cost_cents')::integer, unit_cost_cents)),
      unit_price_cents = greatest(0, coalesce((v_snap->>'unit_price_cents')::integer, unit_price_cents)),
      on_hand_qty = greatest(reserved_qty, coalesce((v_snap->>'on_hand_qty')::integer, on_hand_qty)),
      reorder_point_qty = greatest(0, coalesce((v_snap->>'reorder_point_qty')::integer, reorder_point_qty)),
      reorder_qty = greatest(1, coalesce((v_snap->>'reorder_qty')::integer, reorder_qty)),
      updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_snap->>'id')::uuid;
  end loop;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_vendor_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.vendors where workspace_id = p_workspace_id and id = any(v_ids); end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(v_committed->'created_customer_ids', '[]'::jsonb)) x;
  if v_ids is not null then delete from public.customers where workspace_id = p_workspace_id and id = any(v_ids); end if;

  if (v_committed->'previous_modules_enabled') is not null and jsonb_typeof(v_committed->'previous_modules_enabled') = 'object' then
    update public.workspace_settings
    set modules_enabled = v_committed->'previous_modules_enabled',
        updated_at = v_now
    where workspace_id = p_workspace_id;
  end if;

  update public.migration_batches
  set status = 'rolled_back',
      updated_at = v_now
  where id = p_batch_id and workspace_id = p_workspace_id;

  if v_batch.action_ledger_id is not null then
    update public.agent_action_ledger
    set status = 'reversed',
        reversed_at = v_now
    where id = v_batch.action_ledger_id and workspace_id = p_workspace_id;
  end if;

  return jsonb_build_object(
    'batch_id', p_batch_id,
    'action_ledger_id', v_batch.action_ledger_id,
    'status', 'rolled_back'
  );
end;
$$;

revoke all on function public.commit_migration_batch_atomic(uuid, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.commit_migration_batch_atomic(uuid, text, jsonb, jsonb, jsonb) to authenticated;

revoke all on function public.undo_migration_batch_atomic(uuid, uuid) from public, anon;
grant execute on function public.undo_migration_batch_atomic(uuid, uuid) to authenticated;
