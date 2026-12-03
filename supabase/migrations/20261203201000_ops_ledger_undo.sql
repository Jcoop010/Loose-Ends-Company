-- Extends 1-Click Undo for intake batches, playbooks, and magic-link actions.
-- Replaces reverse_agent_action_atomic with the prior body plus the new branches.

create or replace function public.reverse_agent_action_atomic(
  p_workspace_id uuid,
  p_ledger_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_entry public.agent_action_ledger%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_now timestamptz := now();
  v_le_id uuid;
  v_le public.ledger_entries%rowtype;
  v_capture_id uuid;
  v_alert_id uuid;
  v_linked_cap_id uuid;
begin
  if not public.is_workspace_owner(p_workspace_id) then
    raise exception 'Workspace owner or admin permission required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_workspace_id::text || ':reverse_action', 9094));

  select * into v_entry
  from public.agent_action_ledger
  where workspace_id = p_workspace_id and id = p_ledger_id
  for update;

  if not found then
    raise exception 'Agent action ledger entry not found in workspace';
  end if;
  if v_entry.status <> 'executed'
     and not (v_entry.status = 'pending_approval' and v_entry.action_type = 'stage_crm_ingest') then
    raise exception 'Only executed ledger entries can be reversed (current status: %)', v_entry.status;
  end if;

  v_before := coalesce(v_entry.before_state, '{}'::jsonb);
  v_after := coalesce(v_entry.after_state, '{}'::jsonb);

  if v_entry.action_type = 'create_invoice' and nullif(v_after->>'invoice_id', '') is not null then
    update public.invoices
    set status = 'void', updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'invoice_id')::uuid;
  elsif v_entry.action_type = 'mark_invoice_paid' and nullif(v_after->>'invoice_id', '') is not null then
    update public.invoices
    set status = coalesce(nullif(v_before->>'invoice_status', ''), 'sent'),
        amount_paid_cents = coalesce((v_before->>'amount_paid_cents')::integer, 0),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'invoice_id')::uuid;
  elsif v_entry.action_type = 'stage_auto_po' and nullif(v_after->>'po_id', '') is not null then
    update public.purchase_orders
    set status = 'closed', updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'po_id')::uuid;
  elsif v_entry.action_type in ('approve_vendor_bill', 'dispute_vendor_bill', 'mark_vendor_bill_paid')
        and nullif(v_after->>'bill_id', '') is not null then
    update public.vendor_bills
    set match_status = coalesce(nullif(v_before->>'bill_match_status', ''), 'matched_clean'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'bill_id')::uuid;

    if nullif(v_after->>'ledger_entry_id', '') is not null then
      v_le_id := (v_after->>'ledger_entry_id')::uuid;
      select * into v_le from public.ledger_entries where workspace_id = p_workspace_id and id = v_le_id;
      if found and not exists (
        select 1 from public.ledger_entries where workspace_id = p_workspace_id and reversal_of_entry_id = v_le_id
      ) then
        insert into public.ledger_entries (
          workspace_id, entity_id, entry_type, category, description,
          amount_cents, occurred_on, source_ref, reversal_of_entry_id
        ) values (
          p_workspace_id, v_le.entity_id, v_le.entry_type, v_le.category,
          'REVERSAL: ' || v_le.description, -v_le.amount_cents, v_now::date, v_le.source_ref, v_le_id
        );
      end if;
    end if;
  elsif v_entry.action_type = 'stage_compliance_notice' and nullif(v_after->>'vault_item_id', '') is not null then
    update public.compliance_vault_items
    set status = coalesce(nullif(v_before->>'vault_status', ''), 'expiring_soon'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'vault_item_id')::uuid;
  elsif v_entry.action_type = 'promote_shadow_session' and nullif(v_after->>'shadow_session_id', '') is not null then
    if jsonb_typeof(v_before->'open_finding_ids') = 'array' then
      update public.shadow_findings
      set status = 'open', updated_at = v_now
      where workspace_id = p_workspace_id
        and session_id = (v_after->>'shadow_session_id')::uuid
        and id in (select (elem #>> '{}')::uuid from jsonb_array_elements(v_before->'open_finding_ids') elem);
    end if;
    update public.shadow_sessions
    set status = coalesce(nullif(v_before->>'session_status', ''), 'ready'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'shadow_session_id')::uuid;
  elsif v_entry.action_type = 'stage_collections_run' and jsonb_typeof(v_after->'touch_ids') = 'array' then
    update public.collection_touches
    set status = 'reversed', updated_at = v_now
    where workspace_id = p_workspace_id
      and id in (select (elem #>> '{}')::uuid from jsonb_array_elements(v_after->'touch_ids') elem);
  elsif v_entry.action_type = 'execute_compiled_sop' and nullif(v_before->>'executable_sop_id', '') is not null then
    update public.executable_sops
    set status = coalesce(nullif(v_before->>'sop_status', ''), 'paused'),
        run_count = coalesce((v_before->>'run_count')::integer, 0),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'executable_sop_id')::uuid;
  elsif v_entry.action_type = 'override_vendor_fraud_alert' and nullif(v_before->>'alert_id', '') is not null then
    v_alert_id := (v_before->>'alert_id')::uuid;
    update public.vendor_fraud_alerts
    set status = coalesce(nullif(v_before->>'alert_status', ''), 'frozen'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = v_alert_id
    returning capture_id into v_linked_cap_id;
    if v_linked_cap_id is not null then
      update public.inbound_bill_captures
      set match_status = 'fraud_frozen', updated_at = v_now
      where workspace_id = p_workspace_id and id = v_linked_cap_id and match_status <> 'posted';
    end if;
  elsif v_entry.action_type = 'post_inbound_bill_capture' and nullif(v_before->>'capture_id', '') is not null then
    v_capture_id := (v_before->>'capture_id')::uuid;
    update public.inbound_bill_captures
    set match_status = coalesce(nullif(v_before->>'previous_match_status', ''), '3way_matched'),
        human_verified = false,
        posted_ledger_entry_id = null,
        idempotency_key = null,
        updated_at = v_now
    where workspace_id = p_workspace_id and id = v_capture_id;

    if nullif(v_after->>'ledger_entry_id', '') is not null then
      v_le_id := (v_after->>'ledger_entry_id')::uuid;
      select * into v_le from public.ledger_entries where workspace_id = p_workspace_id and id = v_le_id;
      if found and not exists (
        select 1 from public.ledger_entries where workspace_id = p_workspace_id and reversal_of_entry_id = v_le_id
      ) then
        insert into public.ledger_entries (
          workspace_id, entity_id, entry_type, category, description,
          amount_cents, occurred_on, source_ref, reversal_of_entry_id
        ) values (
          p_workspace_id, v_le.entity_id, v_le.entry_type, v_le.category,
          'REVERSAL: ' || v_le.description, -v_le.amount_cents, v_now::date, v_le.source_ref, v_le_id
        );
      end if;
    end if;
  elsif v_entry.action_type = 'reconcile_bank_feed' and jsonb_typeof(v_before->'tx_ids') = 'array' then
    update public.bank_feed_transactions
    set status = coalesce(nullif(v_before->>'previous_status', ''), 'auto_matched'),
        updated_at = v_now
    where workspace_id = p_workspace_id
      and id in (select (elem #>> '{}')::uuid from jsonb_array_elements(v_before->'tx_ids') elem);
  elsif v_entry.action_type = 'draft_job_change_order' and nullif(v_before->>'job_margin_id', '') is not null then
    update public.job_margin_records
    set quoted_revenue_cents = coalesce((v_before->>'quoted_revenue_cents')::integer, quoted_revenue_cents),
        status = coalesce(nullif(v_before->>'status', ''), 'margin_warning'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'job_margin_id')::uuid;
  elsif v_entry.action_type = 'generate_draft_invoice' and nullif(v_after->>'invoice_id', '') is not null then
    update public.invoices
    set status = 'void', updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_after->>'invoice_id')::uuid;
  elsif v_entry.action_type = 'flag_duplicate_bill' and nullif(v_before->>'bill_id', '') is not null then
    update public.vendor_bills
    set match_status = coalesce(nullif(v_before->>'match_status', ''), 'unmatched'),
        discrepancy_summary = null,
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'bill_id')::uuid;
  elsif v_entry.action_type = 'record_short_ship_credit' and nullif(v_after->>'claim_id', '') is not null then
    update public.ops_claims
    set status = 'void'
    where workspace_id = p_workspace_id and id = (v_after->>'claim_id')::uuid;
  elsif v_entry.action_type in ('match_payment_to_invoice', 'magic_link_invoice_pay')
        and nullif(v_before->>'invoice_id', '') is not null then
    update public.invoices
    set amount_paid_cents = coalesce((v_before->>'amount_paid_cents')::integer, 0),
        status = coalesce(nullif(v_before->>'invoice_status', ''), 'sent'),
        updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'invoice_id')::uuid;
  elsif v_entry.action_type = 'magic_link_quote_sign' and nullif(v_before->>'quote_id', '') is not null then
    update public.quotes
    set status = 'sent', signed_by_name = null, signed_at = null, updated_at = v_now
    where workspace_id = p_workspace_id and id = (v_before->>'quote_id')::uuid;
  elsif v_entry.action_type = 'stage_crm_ingest' and nullif(v_after->>'batch_id', '') is not null then
    update public.crm_ingest_records
    set status = 'rolled_back'
    where workspace_id = p_workspace_id and batch_id = (v_after->>'batch_id')::uuid and status <> 'quarantined';
    update public.crm_ingest_batches
    set status = 'rolled_back'
    where workspace_id = p_workspace_id and id = (v_after->>'batch_id')::uuid;
  end if;

  update public.agent_action_ledger
  set status = 'reversed',
      reversed_at = v_now
  where workspace_id = p_workspace_id and id = p_ledger_id and status = v_entry.status
  returning * into v_entry;

  return to_jsonb(v_entry);
end;
$$;

revoke all on function public.reverse_agent_action_atomic(uuid, uuid) from public, anon;
grant execute on function public.reverse_agent_action_atomic(uuid, uuid) to authenticated, service_role;
