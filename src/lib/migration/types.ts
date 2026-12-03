export type MigrationSourceSystem =
  | 'quickbooks'
  | 'zoho'
  | 'xero'
  | 'stripe'
  | 'jobber'
  | 'servicetitan'
  | 'spreadsheet'
  | 'shadow_promotion'
  | 'mixed'

export type MigrationEntityKind =
  | 'customers'
  | 'vendors'
  | 'inventory'
  | 'quotes'
  | 'jobs'
  | 'purchase_orders'
  | 'invoices'
  | 'vendor_bills'
  | 'ledger_entries'
  | 'bank_transactions'
  | 'workflows'
  | 'sops'
  | 'compliance_vault'
  | 'mixed_transactions'

export interface MigrationCustomerInput {
  external_id: string | null
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  notes: string | null
}

export interface MigrationVendorInput {
  external_id: string | null
  name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  payment_terms: string | null
  account_number: string | null
  notes: string | null
}

export interface MigrationInventoryInput {
  sku: string
  name: string
  barcode: string | null
  category: string | null
  description: string | null
  supplier: string | null
  location: string | null
  bin_code: string | null
  unit_cost_cents: number
  unit_price_cents: number
  on_hand_qty: number
  reorder_point_qty: number
  reorder_qty: number
}

export interface MigrationLineItemInput {
  description: string
  quantity: number
  unit_price_cents: number
  line_total_cents: number
}

export interface MigrationQuoteInput {
  quote_number: string
  title: string
  customer_name: string
  customer_email: string | null
  subtotal_cents: number
  tax_bps: number
  tax_cents: number
  total_cents: number
  status: 'draft' | 'sent' | 'signed' | 'declined' | 'expired'
  valid_until: string | null
  notes: string | null
  items: MigrationLineItemInput[]
}

export interface MigrationJobInput {
  title: string
  customer_name: string
  status: 'draft' | 'quoted' | 'approved' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  labor_total_cents: number
  notes: string | null
  checklist: Array<{ id: string; text: string; done: boolean }>
}

export interface MigrationPoItemInput {
  sku: string
  description: string
  ordered_qty: number
  received_qty: number
  unit_cost_cents: number
  line_total_cents: number
}

export interface MigrationPurchaseOrderInput {
  po_number: string
  vendor_name: string
  status: 'draft' | 'pending_approval' | 'sent' | 'partially_received' | 'received' | 'closed'
  total_cents: number
  expected_date: string | null
  notes: string | null
  items: MigrationPoItemInput[]
}

export interface MigrationInvoiceInput {
  invoice_number: string
  title: string
  customer_name: string
  customer_email: string | null
  subtotal_cents: number
  tax_bps: number
  tax_cents: number
  total_cents: number
  amount_paid_cents: number
  due_date: string
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void'
  items: MigrationLineItemInput[]
}

export interface MigrationVendorBillInput {
  vendor_name: string
  invoice_number: string
  po_number: string | null
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  due_date: string
  match_status: 'unmatched' | 'matched_clean' | 'exception_flagged' | 'disputed' | 'paid'
  discrepancy_summary: string | null
  items_json: Array<{
    sku?: string
    description: string
    quantity: number
    unit_cost_cents: number
    line_total_cents: number
  }>
}

export interface MigrationLedgerEntryInput {
  entry_type: 'revenue' | 'cogs' | 'expense' | 'ap_scheduled'
  category: string
  description: string
  amount_cents: number
  occurred_on: string
  source_ref: string | null
}

export interface MigrationBankTxInput {
  source: 'plaid_webhook' | 'ofx_qbo' | 'bank_csv'
  posted_date: string
  merchant_name: string
  amount_cents: number
  direction: 'inflow' | 'outflow'
  status: 'unmatched' | 'auto_matched' | 'reconciled' | 'excluded'
  proof_summary: string
}

export interface MigrationWorkflowInput {
  name: string
  description: string | null
  enabled: boolean
  mode: 'manual' | 'automatic' | 'approval'
  trigger_type: 'record_created' | 'record_updated' | 'record_due' | 'manual' | 'schedule'
  trigger_config: Record<string, unknown>
  conditions: unknown[]
  actions: unknown[]
}

export interface MigrationSopInput {
  module_key: string
  title: string
  trigger_event: string
  steps: string[]
}

export interface MigrationVaultItemInput {
  doc_type: 'contract' | 'coi' | 'license' | 'saas_renewal' | 'lease'
  title: string
  counterparty: string
  expires_on: string
  notice_window_days: number
  annual_value_cents: number
  status: 'active' | 'expiring_soon' | 'notice_staged' | 'expired' | 'cancelled'
  notes: string | null
}

export interface MigrationFileInput {
  id: string
  file_name: string
  content: string
  override_kind?: MigrationEntityKind | null
}

export interface MigrationFileClassification {
  id: string
  file_name: string
  format: 'csv' | 'tsv' | 'json' | 'markdown' | 'text'
  detected_source: MigrationSourceSystem
  entity_kind: MigrationEntityKind
  row_count: number
  warnings: string[]
}

export interface MigrationPayload {
  customers: MigrationCustomerInput[]
  vendors: MigrationVendorInput[]
  inventory: MigrationInventoryInput[]
  quotes: MigrationQuoteInput[]
  jobs: MigrationJobInput[]
  purchase_orders: MigrationPurchaseOrderInput[]
  invoices: MigrationInvoiceInput[]
  vendor_bills: MigrationVendorBillInput[]
  ledger_entries: MigrationLedgerEntryInput[]
  bank_transactions: MigrationBankTxInput[]
  workflows: MigrationWorkflowInput[]
  sops: MigrationSopInput[]
  compliance_vault: MigrationVaultItemInput[]
}

export interface MigrationFinancialTotalsCents {
  quotes_total_cents: number
  invoices_ar_total_cents: number
  invoices_open_ar_cents: number
  purchase_orders_total_cents: number
  vendor_bills_ap_total_cents: number
  inventory_valuation_cents: number
  ledger_net_cents: number
  vault_annual_value_cents: number
}

export interface MigrationValidationReport {
  cent_verified: boolean
  errors: string[]
  warnings: string[]
  deduplicated_count: number
  auto_linked_customers: number
  auto_linked_vendors: number
  total_records: number
  financial_totals_cents: MigrationFinancialTotalsCents
}

export interface MigrationNormalizedBundle {
  source_system: MigrationSourceSystem
  file_manifest: MigrationFileClassification[]
  payload: MigrationPayload
  validation: MigrationValidationReport
}

export interface MigrationBatchRecord {
  id: string
  workspace_id: string
  user_id: string | null
  source_system: string
  status: 'previewed' | 'committed' | 'rolled_back' | 'failed'
  file_manifest_json: MigrationFileClassification[]
  summary_json: Record<string, number>
  validation_report_json: MigrationValidationReport
  committed_record_ids_json: Record<string, unknown>
  action_ledger_id: string | null
  created_at: string
  updated_at: string
}

export interface MigrationCommitResult {
  batch_id: string
  action_ledger_id: string | null
  status: 'committed'
  summary: Record<string, number>
  committed_record_ids: Record<string, unknown>
}
