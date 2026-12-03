import { analyzeShadowCsv, parseFlexibleDateToIso, parseMoneyToCents } from '../autonomousOs/shadowEngine.ts'
import type { ShadowFindingCategory } from '../autonomousOs/types'
import { mapIntakeEntityHint } from '../migration/entityHints.ts'
import { analyzeMigrationFiles } from '../migration/migrationEngine.ts'
import type { MigrationEntityKind, MigrationNormalizedBundle } from '../migration/types'
import {
  LIVE_INTAKE_MESSAGE,
  MAX_INTAKE_RECORDS,
  type IntakeFieldError,
  type IntakeFindingDraft,
  type IntakeRecordPreservation,
  type NormalizeIntakeResult,
  type NormalizedIntake,
} from './types.ts'

const IDENTIFIER_PATTERN = /^[\w][\w .@:/+-]{0,159}$/
const DATE_KEYS = [
  'issued_at',
  'invoice_date',
  'due_date',
  'date',
  'posted_date',
  'expected_date',
  'occurred_on',
  'valid_until',
  'expires_on',
] as const
const MONEY_KEYS = [
  'invoice_total',
  'grand_total',
  'total',
  'amount',
  'unit_price',
  'rate',
  'tax',
  'tax_amount',
  'subtotal',
  'unit_cost',
  'labor_total',
  'payment_amount',
  'balance',
  'open_balance',
  'annual_value',
] as const

interface PreparedRecord {
  index: number
  entityHint: string
  kind: MigrationEntityKind
  externalId: string
  custom: Record<string, unknown>
  row: Record<string, string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function toCsv(headers: readonly string[], rows: ReadonlyArray<Record<string, string>>): string {
  const lines = [headers.join(',')]
  for (const row of rows) {
    lines.push(headers.map(header => csvEscape(row[header] ?? '')).join(','))
  }
  return `${lines.join('\n')}\n`
}

export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(cents))
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

function isZeroMoney(raw: string): boolean {
  const cleaned = raw.trim().replace(/[$€£¥,\s]/g, '')
  if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned.toLowerCase() === 'n/a') return true
  return /^\(?[+-]?0+(?:\.0+)?\)?$/.test(cleaned)
}

function interpretMoney(value: unknown): { ok: true; cents: number } | { ok: false } | { empty: true } {
  if (value === undefined || value === null || value === '') return { empty: true }
  try {
    const cents = parseMoneyToCents(typeof value === 'number' ? value : String(value))
    if (!Number.isSafeInteger(cents)) return { ok: false }
    if (typeof value === 'string' && cents === 0 && !isZeroMoney(value)) return { ok: false }
    return { ok: true, cents }
  } catch {
    return { ok: false }
  }
}

function cell(data: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (MONEY_KEYS.includes(key as (typeof MONEY_KEYS)[number])) {
        const money = interpretMoney(value)
        if ('ok' in money && money.ok) return centsToDecimalString(money.cents)
      }
      return String(value)
    }
  }
  return ''
}

function markUsed(data: Record<string, unknown>, keys: readonly string[], used: Set<string>): void {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(data, key)) used.add(key)
  }
}

function customFields(data: Record<string, unknown>, used: Set<string>): Record<string, unknown> {
  const custom: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (used.has(key) || value === undefined) continue
    custom[key] = value
  }
  return custom
}

function projectRecord(
  kind: MigrationEntityKind,
  externalId: string,
  data: Record<string, unknown>,
): Record<string, string> {
  const used = new Set<string>()
  const row: Record<string, string> = {}
  const take = (target: string, keys: readonly string[]): void => {
    markUsed(data, keys, used)
    const value = cell(data, keys)
    if (value) row[target] = value
  }

  if (kind === 'invoices') {
    row.invoice_number = externalId
    take('client_name', ['customer_name', 'client_name', 'customer', 'name', 'company'])
    take('client_email', ['customer_email', 'client_email', 'email'])
    take('tax', ['tax', 'tax_amount', 'tax_cents'])
    take('issued_at', ['due_date', 'issued_at', 'invoice_date', 'date'])
    take('status', ['status'])
    take('description', ['description', 'memo', 'title'])
    const explicitUnit = cell(data, ['unit_price', 'rate', 'amount'])
    markUsed(data, ['unit_price', 'rate', 'amount', 'invoice_total', 'grand_total', 'total'], used)
    if (explicitUnit) {
      row.unit_price = explicitUnit
      const qty = cell(data, ['quantity', 'qty'])
      markUsed(data, ['quantity', 'qty'], used)
      if (qty) row.quantity = qty
    } else {
      const grand = cell(data, ['invoice_total', 'grand_total'])
      if (grand) row.invoice_total = grand
      else {
        const total = cell(data, ['total'])
        if (total) row.total = total
      }
    }
    if (!row.client_name) row.client_name = 'Customer'
    if (!row.description) row.description = `Invoice ${externalId}`
  } else if (kind === 'customers') {
    row.external_id = externalId
    take('name', ['name', 'customer_name', 'client_name', 'customer', 'company'])
    take('email', ['email', 'customer_email', 'client_email'])
    take('phone', ['phone', 'mobile', 'telephone'])
    take('notes', ['notes', 'memo'])
    if (!row.name) row.name = externalId
  } else if (kind === 'vendors') {
    row.external_id = externalId
    take('name', ['name', 'vendor_name', 'vendor', 'supplier', 'company'])
    take('email', ['email', 'vendor_email'])
    take('phone', ['phone', 'telephone'])
    take('payment_terms', ['payment_terms', 'terms'])
    take('account_number', ['account_number'])
    take('notes', ['notes', 'memo'])
    if (!row.name) row.name = externalId
  } else if (kind === 'vendor_bills') {
    row.invoice_number = externalId
    take('vendor_name', ['vendor_name', 'vendor', 'supplier', 'name'])
    take('tax', ['tax', 'tax_amount'])
    take('due_date', ['due_date', 'issued_at', 'invoice_date', 'date'])
    take('po_number', ['po_number', 'po_ref'])
    take('match_status', ['match_status', 'status'])
    const total = cell(data, ['total', 'invoice_total', 'grand_total', 'amount', 'subtotal'])
    markUsed(data, ['total', 'invoice_total', 'grand_total', 'amount', 'subtotal'], used)
    if (total) row.total = total
    if (!row.vendor_name) row.vendor_name = 'Vendor'
  } else if (kind === 'quotes') {
    row.quote_number = externalId
    take('customer_name', ['customer_name', 'client_name', 'customer', 'name'])
    take('customer_email', ['customer_email', 'client_email', 'email'])
    take('tax', ['tax', 'tax_amount'])
    take('valid_until', ['valid_until', 'due_date', 'issued_at', 'date'])
    take('status', ['status'])
    take('title', ['title', 'memo', 'description'])
    const amount = cell(data, ['unit_price', 'rate', 'amount', 'total', 'invoice_total'])
    markUsed(data, ['unit_price', 'rate', 'amount', 'total', 'invoice_total'], used)
    if (amount) row.total = amount
    if (!row.customer_name) row.customer_name = 'Customer'
  } else if (kind === 'inventory') {
    row.sku = cell(data, ['sku', 'item_code', 'part_number']) || externalId
    markUsed(data, ['sku', 'item_code', 'part_number'], used)
    take('name', ['name', 'item_name', 'description', 'product'])
    take('unit_cost', ['unit_cost', 'purchase_cost', 'cost'])
    take('unit_price', ['unit_price', 'selling_price', 'price', 'rate'])
    take('on_hand_qty', ['on_hand_qty', 'quantity', 'qty', 'stock'])
    take('category', ['category'])
    take('supplier', ['supplier', 'vendor_name', 'vendor'])
    if (!row.name) row.name = row.sku
  } else if (kind === 'purchase_orders') {
    row.po_number = externalId
    take('vendor_name', ['vendor_name', 'vendor', 'supplier', 'name'])
    take('sku', ['sku', 'item_code'])
    take('description', ['description', 'item_name'])
    take('quantity', ['ordered_qty', 'quantity', 'qty'])
    take('unit_cost', ['unit_cost', 'cost', 'rate', 'amount', 'total'])
    take('expected_date', ['expected_date', 'due_date', 'issued_at', 'date'])
    take('status', ['status'])
    if (!row.vendor_name) row.vendor_name = 'Vendor'
  } else if (kind === 'bank_transactions') {
    take('posted_date', ['posted_date', 'issued_at', 'date'])
    take('merchant_name', ['merchant_name', 'client_name', 'customer_name', 'name', 'payee'])
    take('amount', ['amount', 'payment_amount', 'total', 'invoice_total'])
    take('direction', ['direction', 'type'])
    if (!row.merchant_name) row.merchant_name = externalId
    if (!row.direction) row.direction = 'inflow'
  } else if (kind === 'ledger_entries') {
    row.source_ref = externalId
    take('entry_type', ['entry_type', 'type'])
    take('category', ['category', 'account'])
    take('description', ['description', 'memo', 'name'])
    take('amount', ['amount', 'total'])
    take('occurred_on', ['occurred_on', 'issued_at', 'date'])
    if (!row.entry_type) row.entry_type = 'revenue'
    if (!row.description) row.description = externalId
  } else if (kind === 'jobs') {
    take('title', ['title', 'job_name', 'name', 'description'])
    take('customer_name', ['customer_name', 'client_name', 'customer', 'name'])
    take('labor_total', ['labor_total', 'amount', 'total'])
    take('status', ['status'])
    take('priority', ['priority'])
    take('notes', ['notes', 'memo'])
    if (!row.title) row.title = externalId
  } else if (kind === 'workflows') {
    take('name', ['name', 'title'])
    take('description', ['description', 'notes'])
    if (!row.name) row.name = externalId
  } else if (kind === 'sops') {
    take('title', ['title', 'name'])
    take('module_key', ['module_key', 'module'])
    take('trigger_event', ['trigger_event', 'trigger'])
    take('steps', ['steps', 'checklist'])
    if (!row.title) row.title = externalId
  } else if (kind === 'compliance_vault') {
    take('title', ['title', 'name'])
    take('counterparty', ['counterparty', 'client_name', 'vendor', 'name'])
    take('expires_on', ['expires_on', 'due_date', 'issued_at', 'date'])
    take('annual_value', ['annual_value', 'amount', 'total'])
    take('doc_type', ['doc_type', 'type'])
    take('notes', ['notes'])
    if (!row.title) row.title = externalId
  }

  const preserved = customFields(data, used)
  Object.defineProperty(row, '__custom', { value: preserved, enumerable: false })
  return row
}

function readCustom(row: Record<string, string>): Record<string, unknown> {
  const hidden = (row as { __custom?: Record<string, unknown> }).__custom
  return hidden ?? {}
}

function publicRow(row: Record<string, string>): Record<string, string> {
  const copy: Record<string, string> = {}
  for (const [key, value] of Object.entries(row)) {
    if (key.startsWith('__')) continue
    copy[key] = value
  }
  return copy
}

function shadowType(kind: MigrationEntityKind): string {
  switch (kind) {
    case 'invoices':
      return 'Invoice'
    case 'quotes':
      return 'Estimate'
    case 'vendor_bills':
      return 'Bill'
    case 'purchase_orders':
      return 'Purchase Order'
    case 'bank_transactions':
      return 'Payment'
    case 'ledger_entries':
      return 'Journal'
    case 'jobs':
      return 'Job'
    case 'inventory':
      return 'Inventory'
    case 'customers':
      return 'Customer'
    case 'vendors':
      return 'Vendor'
    case 'workflows':
      return 'Workflow'
    case 'sops':
      return 'SOP'
    case 'compliance_vault':
      return 'Contract'
    default:
      return 'Record'
  }
}

function invoiceMatch(bundle: MigrationNormalizedBundle, externalId: string) {
  return bundle.payload.invoices.find(item => item.invoice_number === externalId) ?? null
}

function amountAndParty(
  kind: MigrationEntityKind,
  externalId: string,
  bundle: MigrationNormalizedBundle,
): { amountCents: number; openCents: number; counterparty: string; due: string; status: string } {
  if (kind === 'invoices') {
    const invoice = invoiceMatch(bundle, externalId)
    const amount = invoice?.total_cents ?? 0
    const open = invoice ? Math.max(0, invoice.total_cents - invoice.amount_paid_cents) : 0
    return {
      amountCents: amount,
      openCents: open,
      counterparty: invoice?.customer_name || externalId,
      due: invoice?.due_date || '',
      status: invoice?.status || 'sent',
    }
  }
  if (kind === 'quotes') {
    const quote = bundle.payload.quotes.find(item => item.quote_number === externalId)
    return {
      amountCents: quote?.total_cents ?? 0,
      openCents: quote?.total_cents ?? 0,
      counterparty: quote?.customer_name || externalId,
      due: quote?.valid_until || '',
      status: quote?.status || 'draft',
    }
  }
  if (kind === 'vendor_bills') {
    const bill = bundle.payload.vendor_bills.find(item => item.invoice_number === externalId)
    return {
      amountCents: bill?.total_cents ?? 0,
      openCents: bill?.total_cents ?? 0,
      counterparty: bill?.vendor_name || externalId,
      due: bill?.due_date || '',
      status: bill?.match_status || 'unmatched',
    }
  }
  if (kind === 'purchase_orders') {
    const po = bundle.payload.purchase_orders.find(item => item.po_number === externalId)
    return {
      amountCents: po?.total_cents ?? 0,
      openCents: po?.total_cents ?? 0,
      counterparty: po?.vendor_name || externalId,
      due: po?.expected_date || '',
      status: po?.status || 'sent',
    }
  }
  if (kind === 'bank_transactions') {
    const tx = bundle.payload.bank_transactions.find(item => item.merchant_name === externalId)
      ?? bundle.payload.bank_transactions[bundle.payload.bank_transactions.length - 1]
    return {
      amountCents: tx?.amount_cents ?? 0,
      openCents: tx?.amount_cents ?? 0,
      counterparty: tx?.merchant_name || externalId,
      due: tx?.posted_date || '',
      status: tx?.direction || 'inflow',
    }
  }
  if (kind === 'jobs') {
    const job = bundle.payload.jobs.find(item => item.title === externalId)
    return {
      amountCents: job?.labor_total_cents ?? 0,
      openCents: job?.labor_total_cents ?? 0,
      counterparty: job?.customer_name || externalId,
      due: '',
      status: job?.status || 'draft',
    }
  }
  if (kind === 'customers') {
    const customer = bundle.payload.customers.find(item => item.external_id === externalId)
    const name = customer ? `${customer.first_name} ${customer.last_name ?? ''}`.trim() : externalId
    return { amountCents: 0, openCents: 0, counterparty: name, due: '', status: 'staged' }
  }
  if (kind === 'vendors') {
    const vendor = bundle.payload.vendors.find(item => item.external_id === externalId)
    return { amountCents: 0, openCents: 0, counterparty: vendor?.name || externalId, due: '', status: 'staged' }
  }
  return { amountCents: 0, openCents: 0, counterparty: externalId, due: '', status: 'staged' }
}

function scalarEvidence(
  evidence: Record<string, string | number | boolean | null>,
): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {}
  for (const [key, value] of Object.entries(evidence)) {
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[key] = typeof value === 'string' ? value.slice(0, 4000) : value
    }
  }
  return out
}

function shadowFileName(source: string, externalEventId: string): string {
  const clean = `${source}-${externalEventId}`.replace(/[^\w.+-]+/g, '-').replace(/-+/g, '-').slice(0, 120)
  return `intake-${clean}.json`
}

export function normalizeUniversalIntake(
  payload: unknown,
  options?: { asOfDate?: string },
): NormalizeIntakeResult {
  if (!isRecord(payload)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid intake payload',
      field_errors: [{ field: 'body', message: 'JSON object is required.' }],
    }
  }

  const modeValue = payload.mode === undefined || payload.mode === null || payload.mode === ''
    ? 'shadow'
    : payload.mode
  if (modeValue === 'live') {
    return { ok: false, status: 422, error: LIVE_INTAKE_MESSAGE, field_errors: [] }
  }
  if (modeValue !== 'shadow') {
    return {
      ok: false,
      status: 400,
      error: 'Invalid intake payload',
      field_errors: [{ field: 'mode', message: 'Mode must be "shadow".' }],
    }
  }

  const fieldErrors: IntakeFieldError[] = []
  const source = typeof payload.source_system === 'string' ? payload.source_system.trim() : ''
  const eventType = typeof payload.event_type === 'string' ? payload.event_type.trim() : ''
  const externalEventId = typeof payload.external_event_id === 'string' ? payload.external_event_id.trim() : ''

  if (source.length > 80 || !IDENTIFIER_PATTERN.test(source)) {
    fieldErrors.push({ field: 'source_system', message: 'Source system must be 1–80 characters.' })
  }
  if (eventType.length > 80 || !IDENTIFIER_PATTERN.test(eventType)) {
    fieldErrors.push({ field: 'event_type', message: 'Event type must be 1–80 characters.' })
  }
  if (!IDENTIFIER_PATTERN.test(externalEventId)) {
    fieldErrors.push({ field: 'external_event_id', message: 'External event id must be 1–160 characters.' })
  }
  if (!Array.isArray(payload.records)) {
    fieldErrors.push({ field: 'records', message: 'Records must be an array.' })
  } else if (payload.records.length === 0) {
    fieldErrors.push({ field: 'records', message: 'At least one record is required.' })
  } else if (payload.records.length > MAX_INTAKE_RECORDS) {
    fieldErrors.push({
      field: 'records',
      message: `A single intake event accepts at most ${MAX_INTAKE_RECORDS} records.`,
    })
  }

  if (fieldErrors.length > 0 || !Array.isArray(payload.records)) {
    return { ok: false, status: 400, error: 'Invalid intake payload', field_errors: fieldErrors }
  }

  const prepared: PreparedRecord[] = []
  const seen = new Set<string>()
  payload.records.forEach((raw, index) => {
    const prefix = `records[${index}]`
    if (!isRecord(raw)) {
      fieldErrors.push({ field: prefix, message: 'Each record must be an object.' })
      return
    }
    const hintRaw = typeof raw.entity_hint === 'string' ? raw.entity_hint.trim() : ''
    const kind = hintRaw ? mapIntakeEntityHint(hintRaw) : null
    if (!kind) {
      fieldErrors.push({
        field: `${prefix}.entity_hint`,
        message: 'Entity hint does not map to a Loose Ends OS module.',
      })
    }
    const externalId = typeof raw.external_id === 'string' ? raw.external_id.trim() : ''
    if (!IDENTIFIER_PATTERN.test(externalId)) {
      fieldErrors.push({
        field: `${prefix}.external_id`,
        message: 'External id must be 1–160 characters.',
      })
    }
    if (!isRecord(raw.data)) {
      fieldErrors.push({ field: `${prefix}.data`, message: 'Record data must be an object.' })
      return
    }
    if (!kind || !IDENTIFIER_PATTERN.test(externalId)) return

    const duplicateKey = `${kind}:${externalId.toLowerCase()}`
    if (seen.has(duplicateKey)) {
      fieldErrors.push({
        field: `${prefix}.external_id`,
        message: 'Duplicate external id for the same module in this event.',
      })
    }
    seen.add(duplicateKey)

    for (const key of MONEY_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(raw.data, key)) continue
      const money = interpretMoney(raw.data[key])
      if ('ok' in money && money.ok === false) {
        fieldErrors.push({
          field: `${prefix}.data.${key}`,
          message: 'Money value could not be parsed into integer cents.',
        })
      }
    }
    for (const key of DATE_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(raw.data, key)) continue
      const rawDate = raw.data[key]
      if (rawDate === undefined || rawDate === null || rawDate === '') continue
      if (typeof rawDate !== 'string' || !parseFlexibleDateToIso(rawDate)) {
        fieldErrors.push({
          field: `${prefix}.data.${key}`,
          message: 'Date must be an ISO (YYYY-MM-DD) or US (M/D/YYYY) date.',
        })
      }
    }
    if (Object.keys(raw.data).length > 200) {
      fieldErrors.push({ field: `${prefix}.data`, message: 'A record may include at most 200 fields.' })
    }

    const projected = projectRecord(kind, externalId, raw.data)
    const custom = readCustom(projected)
    if (Object.keys(custom).length > 100) {
      fieldErrors.push({
        field: `${prefix}.data`,
        message: 'A record may preserve at most 100 custom fields.',
      })
    }
    prepared.push({
      index,
      entityHint: hintRaw.toLowerCase().replace(/[\s-]+/g, '_'),
      kind,
      externalId,
      custom,
      row: publicRow(projected),
    })
  })

  if (fieldErrors.length > 0) {
    return { ok: false, status: 400, error: 'Invalid intake payload', field_errors: fieldErrors }
  }

  const byKind = new Map<MigrationEntityKind, PreparedRecord[]>()
  for (const record of prepared) {
    const list = byKind.get(record.kind)
    if (list) list.push(record)
    else byKind.set(record.kind, [record])
  }

  const stagingFiles = Array.from(byKind.entries()).map(([kind, records]) => {
    const headers = Array.from(new Set(records.flatMap(record => Object.keys(record.row))))
    return {
      id: `intake-${kind}`,
      file_name: `intake_${kind}.csv`,
      content: toCsv(headers, records.map(record => record.row)),
      override_kind: kind,
    }
  })

  let bundle: MigrationNormalizedBundle
  try {
    bundle = analyzeMigrationFiles(stagingFiles, { sourceSystem: 'shadow_promotion' })
  } catch (err) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid intake payload',
      field_errors: [{
        field: 'records',
        message: err instanceof Error ? err.message : 'Records could not be normalized.',
      }],
    }
  }

  if (!bundle.validation.cent_verified) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid intake payload',
      field_errors: bundle.validation.errors.map((message, index) => ({
        field: `records.validation[${index}]`,
        message,
      })),
    }
  }

  const asOfDate = options?.asOfDate && /^\d{4}-\d{2}-\d{2}$/.test(options.asOfDate)
    ? options.asOfDate
    : new Date().toISOString().slice(0, 10)

  const shadowHeaders = [
    'transaction_type',
    'num',
    'name',
    'memo_description',
    'date',
    'due_date',
    'status',
    'amount',
    'open_balance',
  ]
  const details = prepared.map(record => {
    const detail = amountAndParty(record.kind, record.externalId, bundle)
    return { record, detail }
  })
  const shadowCsv = toCsv(
    shadowHeaders,
    details.map(({ record, detail }) => ({
      transaction_type: shadowType(record.kind),
      num: record.externalId,
      name: detail.counterparty,
      memo_description: record.entityHint,
      date: detail.due,
      due_date: detail.due,
      status: detail.status,
      amount: centsToDecimalString(detail.amountCents),
      open_balance: centsToDecimalString(detail.openCents),
    })),
  )

  const leakFindings: IntakeFindingDraft[] = []
  try {
    const analysis = analyzeShadowCsv(shadowCsv, {
      fileName: shadowFileName(source, externalEventId),
      sourceSystem: 'generic',
      asOfDate,
    })
    for (const finding of analysis.findings) {
      const category: ShadowFindingCategory = finding.category
      if (category === 'staged_intake') continue
      leakFindings.push({
        category,
        counterparty: finding.counterparty.slice(0, 200),
        amount_cents: Math.max(0, Math.trunc(finding.amount_cents)),
        proof_summary: finding.proof_summary.slice(0, 2000),
        evidence_json: scalarEvidence(finding.evidence_json),
      })
    }
  } catch {
    // A scan with no counterparty/amount mapping still stages the records.
  }

  const stagedFindings: IntakeFindingDraft[] = details.map(({ record, detail }) => ({
    category: 'staged_intake',
    counterparty: detail.counterparty.slice(0, 200) || record.externalId,
    amount_cents: Math.max(0, Math.min(2_147_483_647, Math.trunc(detail.amountCents))),
    proof_summary: `Staged ${record.entityHint} ${record.externalId} for ${detail.counterparty} from ${source} at ${Math.max(0, Math.trunc(detail.amountCents)).toLocaleString('en-US')} cents. Live books were not changed.`,
    evidence_json: {
      reference: record.externalId,
      entity_hint: record.entityHint,
      canonical_module: record.kind,
      source_system: source,
      external_event_id: externalEventId,
      custom_fields: JSON.stringify(record.custom),
      reason: 'Staged by Universal Intake. Live books were not changed.',
      recommended_action: 'Review the scan in Shadow Mode, then transfer it into Migration Center.',
    },
  }))

  const records: IntakeRecordPreservation[] = prepared.map(record => ({
    external_id: record.externalId,
    entity_hint: record.entityHint,
    canonical_module: record.kind,
    custom_fields: record.custom,
  }))

  const leakCents = leakFindings.reduce((sum, finding) => {
    const next = sum + finding.amount_cents
    return next > 2_147_483_647 ? 2_147_483_647 : next
  }, 0)

  const value: NormalizedIntake = {
    source_system: source,
    event_type: eventType,
    external_event_id: externalEventId,
    mode: 'shadow',
    records,
    bundle,
    staging_files: stagingFiles,
    shadow_file_name: shadowFileName(source, externalEventId),
    findings: [...leakFindings, ...stagedFindings],
    leak_cents: leakCents,
  }

  return { ok: true, value }
}
