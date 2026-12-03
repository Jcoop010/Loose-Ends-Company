import { parseFlexibleDateToIso, parseMoneyToCents } from '../autonomousOs/shadowEngine.ts'
import { mapIntakeEntityHint } from '../migration/entityHints.ts'
import type { MigrationEntityKind } from '../migration/types.ts'

export const CANONICAL_ENTITIES = [
  'company_account',
  'contact',
  'quote',
  'invoice_ar',
  'bill_ap',
  'purchase_order',
  'inventory_item',
  'job_work_order',
  'sop',
] as const

export type CanonicalEntity = (typeof CANONICAL_ENTITIES)[number]

export const MAPPABLE_FIELDS = [
  'external_id',
  'display_name',
  'first_name',
  'last_name',
  'email',
  'phone',
  'tax_id',
  'amount_cents',
  'subtotal_cents',
  'tax_cents',
  'paid_cents',
  'open_cents',
  'estimate_cents',
  'unit_cost_cents',
  'unit_price_cents',
  'quantity',
  'on_hand_qty',
  'ordered_qty',
  'received_qty',
  'date',
  'due_date',
  'status',
  'sku',
  'description',
  'parent_ref',
  'po_number',
  'invoice_number',
  'quote_number',
  'job_name',
  'title',
  'notes',
] as const

export type MappableField = (typeof MAPPABLE_FIELDS)[number]

export const MONEY_FIELDS = new Set<MappableField>([
  'amount_cents',
  'subtotal_cents',
  'tax_cents',
  'paid_cents',
  'open_cents',
  'estimate_cents',
  'unit_cost_cents',
  'unit_price_cents',
])

export const INTEGER_FIELDS = new Set<MappableField>([
  'quantity',
  'on_hand_qty',
  'ordered_qty',
  'received_qty',
])

export const DATE_FIELDS = new Set<MappableField>(['date', 'due_date'])

const FIELD_ALIASES: Readonly<Record<string, MappableField>> = {
  external_id: 'external_id',
  id: 'external_id',
  customer_id: 'external_id',
  account_id: 'external_id',
  vendor_id: 'external_id',
  record_id: 'external_id',
  company: 'display_name',
  company_name: 'display_name',
  account_name: 'display_name',
  organization: 'display_name',
  organisation: 'display_name',
  customer: 'display_name',
  customer_name: 'display_name',
  client: 'display_name',
  client_name: 'display_name',
  name: 'display_name',
  vendor: 'display_name',
  vendor_name: 'display_name',
  supplier: 'display_name',
  supplier_name: 'display_name',
  first_name: 'first_name',
  firstname: 'first_name',
  last_name: 'last_name',
  lastname: 'last_name',
  email: 'email',
  customer_email: 'email',
  client_email: 'email',
  vendor_email: 'email',
  primary_email: 'email',
  phone: 'phone',
  mobile: 'phone',
  telephone: 'phone',
  tax_id: 'tax_id',
  taxid: 'tax_id',
  ein: 'tax_id',
  vat: 'tax_id',
  vat_number: 'tax_id',
  abn: 'tax_id',
  invoice_total: 'amount_cents',
  grand_total: 'amount_cents',
  total: 'amount_cents',
  amount: 'amount_cents',
  balance_due: 'open_cents',
  open_balance: 'open_cents',
  amount_due: 'open_cents',
  balance: 'open_cents',
  subtotal: 'subtotal_cents',
  tax: 'tax_cents',
  tax_amount: 'tax_cents',
  amount_paid: 'paid_cents',
  paid: 'paid_cents',
  payment_amount: 'paid_cents',
  unit_cost: 'unit_cost_cents',
  cost: 'unit_cost_cents',
  purchase_cost: 'unit_cost_cents',
  unit_price: 'unit_price_cents',
  price: 'unit_price_cents',
  rate: 'unit_price_cents',
  selling_price: 'unit_price_cents',
  estimate: 'estimate_cents',
  estimated_cost: 'estimate_cents',
  estimate_total: 'estimate_cents',
  qty: 'quantity',
  quantity: 'quantity',
  on_hand: 'on_hand_qty',
  on_hand_qty: 'on_hand_qty',
  stock: 'on_hand_qty',
  ordered_qty: 'ordered_qty',
  qty_ordered: 'ordered_qty',
  received_qty: 'received_qty',
  qty_received: 'received_qty',
  sku: 'sku',
  item_code: 'sku',
  part_number: 'sku',
  description: 'description',
  item_description: 'description',
  memo: 'notes',
  notes: 'notes',
  parent: 'parent_ref',
  parent_id: 'parent_ref',
  parent_ref: 'parent_ref',
  account: 'parent_ref',
  company_external_id: 'parent_ref',
  customer_external_id: 'parent_ref',
  po_number: 'po_number',
  po: 'po_number',
  purchase_order: 'po_number',
  invoice_number: 'invoice_number',
  invoice_no: 'invoice_number',
  bill_number: 'invoice_number',
  num: 'invoice_number',
  quote_number: 'quote_number',
  estimate_number: 'quote_number',
  job: 'job_name',
  job_name: 'job_name',
  work_order: 'job_name',
  work_order_number: 'job_name',
  due_date: 'due_date',
  invoice_date: 'date',
  issued_at: 'date',
  date: 'date',
  txn_date: 'date',
  posted_date: 'date',
  status: 'status',
  title: 'title',
}

const ENTITY_HEADER_VOTES: Readonly<Record<string, CanonicalEntity>> = {
  invoice_number: 'invoice_ar',
  amount_due: 'invoice_ar',
  open_balance: 'invoice_ar',
  po_number: 'purchase_order',
  ordered_qty: 'purchase_order',
  quote_number: 'quote',
  estimate_number: 'quote',
  sku: 'inventory_item',
  on_hand_qty: 'inventory_item',
  job_name: 'job_work_order',
  work_order: 'job_work_order',
  procedure: 'sop',
  steps: 'sop',
  trigger_event: 'sop',
  vendor_name: 'bill_ap',
  bill_number: 'bill_ap',
  ein: 'company_account',
  tax_id: 'company_account',
  first_name: 'contact',
  last_name: 'contact',
}

const FILE_NAME_VOTES: ReadonlyArray<{ test: RegExp; entity: CanonicalEntity }> = [
  { test: /bill|ap_|vendor_bill/i, entity: 'bill_ap' },
  { test: /invoice|ar_/i, entity: 'invoice_ar' },
  { test: /purchase|po_/i, entity: 'purchase_order' },
  { test: /quote|estimate|sales_order/i, entity: 'quote' },
  { test: /inventor|sku|stock/i, entity: 'inventory_item' },
  { test: /job|work_order/i, entity: 'job_work_order' },
  { test: /sop|procedure|playbook/i, entity: 'sop' },
  { test: /contact|people/i, entity: 'contact' },
  { test: /account|compan|customer|client/i, entity: 'company_account' },
]

const MONTHS: Readonly<Record<string, number>> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}

export function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

export function aliasForHeader(header: string): MappableField | null {
  const key = normalizeHeaderKey(header)
  if (!key || key.startsWith('custom_') || key.startsWith('customfield')) return null
  return FIELD_ALIASES[key] ?? null
}

export function isCanonicalEntity(value: string): value is CanonicalEntity {
  return (CANONICAL_ENTITIES as readonly string[]).includes(value)
}

export function canonicalToMigrationKind(entity: CanonicalEntity): MigrationEntityKind {
  if (entity === 'company_account' || entity === 'contact') return 'customers'
  if (entity === 'bill_ap') return 'vendor_bills'
  if (entity === 'purchase_order') return 'purchase_orders'
  if (entity === 'inventory_item') return 'inventory'
  if (entity === 'job_work_order') return 'jobs'
  if (entity === 'sop') return 'sops'
  return mapIntakeEntityHint(entity) ?? 'customers'
}

export function voteCanonicalEntity(headers: readonly string[], fileName: string, preset = 'auto'): CanonicalEntity {
  const scores = new Map<CanonicalEntity, number>()
  const bump = (entity: CanonicalEntity, by: number) => scores.set(entity, (scores.get(entity) ?? 0) + by)
  for (const header of headers) {
    const key = normalizeHeaderKey(header)
    const vote = ENTITY_HEADER_VOTES[key]
    if (vote) bump(vote, 3)
    if (key === 'vendor_name' || key === 'supplier') bump('bill_ap', 1)
    if (key === 'customer_name' || key === 'client_name') bump('invoice_ar', 1)
  }
  for (const rule of FILE_NAME_VOTES) {
    if (rule.test.test(fileName)) bump(rule.entity, 2)
  }
  const presetKey = preset.trim().toLowerCase()
  if (presetKey === 'quickbooks' || presetKey === 'xero' || presetKey === 'zoho') bump('invoice_ar', 1)
  let best: CanonicalEntity = 'company_account'
  let bestScore = 0
  for (const entity of CANONICAL_ENTITIES) {
    const score = scores.get(entity) ?? 0
    if (score > bestScore) {
      best = entity
      bestScore = score
    }
  }
  return bestScore > 0 ? best : 'company_account'
}

export function moneyStringToCents(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const cents = parseMoneyToCents(trimmed)
  if (!Number.isSafeInteger(cents)) return null
  if (cents === 0 && !isZeroMoney(trimmed)) return null
  return cents
}

function isZeroMoney(raw: string): boolean {
  const cleaned = raw.trim().replace(/[$€£¥,\s]/g, '')
  return /^\(?[+-]?0+(?:\.0+)?\)?$/.test(cleaned)
}

export function parseIntakeDate(raw: string): { iso: string | null; note: string | null } {
  const trimmed = raw.trim()
  if (!trimmed) return { iso: null, note: null }
  const existing = parseFlexibleDateToIso(trimmed)
  if (existing) {
    return { iso: existing, note: trimmed.includes('/') ? 'Ambiguous slash dates use month/day/year.' : null }
  }
  const ymd = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(trimmed)
  if (ymd) {
    const iso = isoDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]))
    return { iso, note: iso ? null : 'Date could not be read.' }
  }
  const named = /^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s,](\d{4})$/.exec(trimmed)
  if (named) {
    const month = MONTHS[named[2].toLowerCase()]
    const iso = month ? isoDate(Number(named[3]), month, Number(named[1])) : null
    return { iso, note: iso ? null : 'Date could not be read.' }
  }
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed)
  if (dmy) {
    const day = Number(dmy[1])
    const month = Number(dmy[2])
    if (day > 12 && month <= 12) {
      const iso = isoDate(Number(dmy[3]), month, day)
      return { iso, note: iso ? 'Read as day/month/year because the first number is greater than 12.' : null }
    }
  }
  return { iso: null, note: 'Date could not be read.' }
}

function isoDate(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function normalizeEmail(raw: string | null | undefined): string | null {
  const value = String(raw ?? '').trim().toLowerCase()
  if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null
  return value
}

export function normalizePhone(raw: string | null | undefined): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (digits.length < 10) return null
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1)
  return digits
}

export function normalizeTaxId(raw: string | null | undefined): string | null {
  const value = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return value.length >= 4 ? value : null
}

export function normalizeOrgName(raw: string | null | undefined): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(incorporated|corporation|company|limited|llc|inc|ltd|corp|co|plc)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function orgNamesMatch(left: string, right: string): boolean {
  const a = normalizeOrgName(left)
  const b = normalizeOrgName(right)
  if (!a || !b) return false
  if (a === b) return true
  const ta = new Set(a.split(' ').filter(token => token.length > 1))
  const tb = new Set(b.split(' ').filter(token => token.length > 1))
  if (ta.size === 0 || tb.size === 0) return false
  let shared = 0
  for (const token of ta) if (tb.has(token)) shared += 1
  const union = ta.size + tb.size - shared
  return union > 0 && shared / union >= 0.8
}

export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(cents))
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}
