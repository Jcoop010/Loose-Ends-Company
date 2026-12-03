import type { MigrationEntityKind } from './types'

/**
 * CRM / ERP entity hints accepted by Universal Intake, mapped onto the
 * canonical modules Mission 14 already commits.
 */
export const ENTITY_HINT_TO_KIND: Readonly<Record<string, MigrationEntityKind>> = {
  invoice_ar: 'invoices',
  invoice: 'invoices',
  ar_invoice: 'invoices',
  customer: 'customers',
  client: 'customers',
  contact: 'customers',
  company_account: 'customers',
  account: 'customers',
  organization: 'customers',
  vendor: 'vendors',
  supplier: 'vendors',
  bill_ap: 'vendor_bills',
  vendor_bill: 'vendor_bills',
  ap_bill: 'vendor_bills',
  quote: 'quotes',
  estimate: 'quotes',
  sales_order: 'quotes',
  inventory_item: 'inventory',
  inventory: 'inventory',
  product: 'inventory',
  sku: 'inventory',
  purchase_order: 'purchase_orders',
  po: 'purchase_orders',
  payment: 'bank_transactions',
  bank_transaction: 'bank_transactions',
  journal_entry: 'ledger_entries',
  ledger_entry: 'ledger_entries',
  job: 'jobs',
  work_order: 'jobs',
  job_work_order: 'jobs',
  workflow: 'workflows',
  sop: 'sops',
  contract: 'compliance_vault',
  vault_item: 'compliance_vault',
}

const MIGRATION_ENTITY_KINDS = new Set<MigrationEntityKind>([
  'customers',
  'vendors',
  'inventory',
  'quotes',
  'jobs',
  'purchase_orders',
  'invoices',
  'vendor_bills',
  'ledger_entries',
  'bank_transactions',
  'workflows',
  'sops',
  'compliance_vault',
  'mixed_transactions',
])

export function mapIntakeEntityHint(raw: string): MigrationEntityKind | null {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_')
  return ENTITY_HINT_TO_KIND[key] ?? null
}

export function isMigrationEntityKind(value: string): value is MigrationEntityKind {
  return MIGRATION_ENTITY_KINDS.has(value as MigrationEntityKind)
}
