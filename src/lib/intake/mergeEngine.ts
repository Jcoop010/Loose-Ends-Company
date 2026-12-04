import { analyzeMigrationFiles } from '../migration/migrationEngine.ts'
import type { MigrationFileInput, MigrationNormalizedBundle } from '../migration/types.ts'
import { centsToDecimalString, orgNamesMatch } from './canonical.ts'
import type { MappedRecord } from './schemaMap.ts'

export type MergeResolution = 'merge_fill_blanks' | 'overwrite_existing' | 'create_separate' | 'skip_quarantine'

export interface ExistingCanonicalRecord {
  id: string
  canonical_entity: MappedRecord['canonical_entity']
  external_id: string | null
  email: string | null
  phone: string | null
  tax_id: string | null
  display_name: string
  fields: Record<string, string | number | null>
  source_metadata?: MappedRecord['source_metadata']
}

export type MergeMatchReason = 'external_id' | 'email' | 'phone' | 'tax_id' | 'organization_name' | 'batch_duplicate'

export interface MergeConflict {
  record_key: string
  match_id: string
  match_reason: MergeMatchReason
  field: string
  existing_value: string
  incoming_value: string
}

export interface MergePreviewRow {
  record: MappedRecord
  match_id: string | null
  match_reason: MergeMatchReason | null
  resolution: MergeResolution
  math_errors: string[]
}

export interface MergePreview {
  rows: MergePreviewRow[]
  conflicts: MergeConflict[]
  new_count: number
  merge_count: number
  quarantine_count: number
  impact_cents: number
  balance_ok: boolean
  linked_children: number
}

export interface CommitReceipt {
  before: ExistingCanonicalRecord[]
  inserted_ids: string[]
  after_ids: string[]
  quarantined_keys: string[]
  impact_cents: number
  ledger: {
    agent_name: string
    module: string
    action_type: 'commit_crm_ingest'
    autonomy_mode: 'manual' | 'approve_1tap' | 'full_auto'
    summary: string
    impact_cents: number
    before_state: Record<string, unknown>
    after_state: Record<string, unknown>
    status: 'executed'
  }
}

const COMPARE_FIELDS = ['display_name', 'email', 'phone', 'notes', 'status', 'amount_cents', 'tax_id'] as const

export function buildMergePreview(
  incoming: readonly MappedRecord[],
  existing: readonly ExistingCanonicalRecord[],
  resolutions: Readonly<Record<string, MergeResolution>> = {},
): MergePreview {
  const book: ExistingCanonicalRecord[] = existing.map(cloneExisting)
  const rows: MergePreviewRow[] = []
  const conflicts: MergeConflict[] = []

  for (const record of incoming) {
    const match = findMatch(record, book)
    const mathForced = record.math_errors.length > 0
    const chosen = resolutions[record.record_key]
    const resolution: MergeResolution = mathForced
      ? 'skip_quarantine'
      : chosen
        ?? (match ? 'merge_fill_blanks' : 'create_separate')
    if (match && resolution !== 'create_separate' && resolution !== 'skip_quarantine') {
      conflicts.push(...fieldConflicts(record, match.record, match.reason))
    }
    rows.push({
      record,
      match_id: match?.record.id ?? null,
      match_reason: match?.reason ?? null,
      resolution,
      math_errors: record.math_errors,
    })
    if (resolution === 'create_separate') {
      book.push(recordAsExisting(record, `preview:${record.record_key}`))
    }
  }

  const quarantine = rows.filter(row => row.resolution === 'skip_quarantine').length
  const merges = rows.filter(row => row.resolution === 'merge_fill_blanks' || row.resolution === 'overwrite_existing').length
  const created = rows.filter(row => row.resolution === 'create_separate').length
  const impact = rows
    .filter(row => row.resolution !== 'skip_quarantine')
    .reduce((sum, row) => sum + row.record.amount_cents, 0)

  return {
    rows,
    conflicts,
    new_count: created,
    merge_count: merges,
    quarantine_count: quarantine,
    impact_cents: impact,
    balance_ok: rows.every(row => row.math_errors.length === 0 || row.resolution === 'skip_quarantine'),
    linked_children: incoming.filter(record => Boolean(record.parent_ref) && record.canonical_entity !== 'company_account').length,
  }
}

export function commitMergePreview(
  book: readonly ExistingCanonicalRecord[],
  preview: MergePreview,
): { book: ExistingCanonicalRecord[]; receipt: CommitReceipt } {
  const before = book.map(cloneExisting)
  const next = book.map(cloneExisting)
  const inserted: string[] = []
  const touched: string[] = []
  const quarantined: string[] = []

  for (const row of preview.rows) {
    if (row.resolution === 'skip_quarantine') {
      quarantined.push(row.record.record_key)
      continue
    }
    const match = row.match_id ? next.find(record => record.id === row.match_id) ?? null : null
    if ((row.resolution === 'merge_fill_blanks' || row.resolution === 'overwrite_existing') && match) {
      const index = next.findIndex(record => record.id === match.id)
      next[index] = row.resolution === 'overwrite_existing' ? overwriteRecord(match, row.record) : fillRecord(match, row.record)
      touched.push(match.id)
      continue
    }
    const created = recordAsExisting(row.record, `new:${row.record.record_key}`)
    next.push(created)
    inserted.push(created.id)
  }

  const receipt: CommitReceipt = {
    before,
    inserted_ids: inserted,
    after_ids: touched,
    quarantined_keys: quarantined,
    impact_cents: preview.impact_cents,
    ledger: {
      agent_name: 'Universal CRM/ERP Intake',
      module: 'migrate',
      action_type: 'commit_crm_ingest',
      autonomy_mode: 'approve_1tap',
      summary: `Committed ${inserted.length} new and ${touched.length} updated records. ${quarantined.length} quarantined.`,
      impact_cents: preview.impact_cents,
      before_state: { records: before.filter(record => touched.includes(record.id)) },
      after_state: {
        inserted_ids: inserted,
        updated_ids: touched,
        quarantined_keys: quarantined,
      },
      status: 'executed',
    },
  }
  return { book: next, receipt }
}

export function rollbackMergeCommit(
  book: readonly ExistingCanonicalRecord[],
  receipt: CommitReceipt,
): ExistingCanonicalRecord[] {
  const restored = book
    .filter(record => !receipt.inserted_ids.includes(record.id))
    .map(cloneExisting)
  for (const snapshot of receipt.before) {
    const index = restored.findIndex(record => record.id === snapshot.id)
    if (index >= 0) restored[index] = cloneExisting(snapshot)
  }
  return restored
}

export function canonicalRecordsToMigrationFiles(records: readonly MappedRecord[]): MigrationFileInput[] {
  const groups = new Map<string, MappedRecord[]>()
  for (const record of records) {
    if (record.math_errors.length > 0) continue
    const list = groups.get(record.migration_kind) ?? []
    list.push(record)
    groups.set(record.migration_kind, list)
  }
  const files: MigrationFileInput[] = []
  for (const [kind, rows] of groups) {
    const body = rowsToCsv(kind, rows)
    if (!body.trim()) continue
    files.push({
      id: `crm-${kind}`,
      file_name: `crm_${kind}.csv`,
      content: body,
      override_kind: rows[0].migration_kind,
    })
  }
  return files
}

export function migrationBundleForRecords(records: readonly MappedRecord[]): MigrationNormalizedBundle {
  return analyzeMigrationFiles(canonicalRecordsToMigrationFiles(records), { sourceSystem: 'spreadsheet' })
}

function rowsToCsv(kind: string, rows: readonly MappedRecord[]): string {
  if (kind === 'customers') {
    return toCsv(
      ['external_id', 'first_name', 'last_name', 'name', 'email', 'phone', 'notes'],
      rows.map(record => [
        record.external_id ?? '',
        text(record, 'first_name') || splitName(record.display_name).first,
        text(record, 'last_name') || splitName(record.display_name).last,
        record.display_name,
        record.email ?? '',
        text(record, 'phone') || record.phone || '',
        text(record, 'notes'),
      ]),
    )
  }
  if (kind === 'invoices') {
    return toCsv(
      ['invoice_number', 'title', 'customer_name', 'customer_email', 'status', 'description', 'quantity', 'unit_price', 'tax', 'amount_paid', 'due_date'],
      rows.map(record => {
        const line = record.lines[0]
        return [
          text(record, 'invoice_number') || record.external_id || record.record_key,
          text(record, 'title') || `Invoice ${record.external_id ?? ''}`.trim(),
          record.display_name,
          record.email ?? '',
          text(record, 'status') || 'sent',
          line?.description || text(record, 'description') || 'Imported line',
          String(line?.quantity || 1),
          centsToDecimalString(line?.unit_price_cents || record.amount_cents),
          centsToDecimalString(numberOf(record, 'tax_cents')),
          centsToDecimalString(numberOf(record, 'paid_cents')),
          text(record, 'due_date') || text(record, 'date') || '2026-12-31',
        ]
      }),
    )
  }
  if (kind === 'vendor_bills') {
    return toCsv(
      ['vendor_name', 'invoice_number', 'po_number', 'subtotal', 'tax', 'total', 'due_date', 'match_status'],
      rows.map(record => [
        record.display_name,
        text(record, 'invoice_number') || record.external_id || record.record_key,
        text(record, 'po_number'),
        centsToDecimalString(numberOf(record, 'subtotal_cents') || record.amount_cents),
        centsToDecimalString(numberOf(record, 'tax_cents')),
        centsToDecimalString(record.amount_cents),
        text(record, 'due_date') || text(record, 'date') || '2026-12-31',
        'unmatched',
      ]),
    )
  }
  if (kind === 'quotes') {
    return toCsv(
      ['quote_number', 'title', 'customer_name', 'customer_email', 'status', 'description', 'quantity', 'unit_price', 'valid_until'],
      rows.map(record => {
        const line = record.lines[0]
        return [
          text(record, 'quote_number') || record.external_id || record.record_key,
          text(record, 'title') || record.display_name,
          record.display_name,
          record.email ?? '',
          text(record, 'status') || 'draft',
          line?.description || 'Imported quote line',
          String(line?.quantity || 1),
          centsToDecimalString(line?.unit_price_cents || record.amount_cents),
          text(record, 'due_date') || text(record, 'date'),
        ]
      }),
    )
  }
  if (kind === 'purchase_orders') {
    return toCsv(
      ['po_number', 'vendor_name', 'status', 'sku', 'description', 'ordered_qty', 'unit_cost', 'expected_date'],
      rows.map(record => [
        text(record, 'po_number') || record.external_id || record.record_key,
        record.display_name,
        text(record, 'status') || 'sent',
        text(record, 'sku') || 'MISC-ITEM',
        text(record, 'description') || record.display_name,
        String(numberOf(record, 'ordered_qty') || 1),
        centsToDecimalString(numberOf(record, 'unit_cost_cents') || record.amount_cents),
        text(record, 'due_date') || text(record, 'date'),
      ]),
    )
  }
  if (kind === 'inventory') {
    return toCsv(
      ['sku', 'name', 'unit_cost', 'unit_price', 'on_hand_qty'],
      rows.map(record => [
        text(record, 'sku') || record.external_id || record.record_key,
        record.display_name,
        centsToDecimalString(numberOf(record, 'unit_cost_cents')),
        centsToDecimalString(numberOf(record, 'unit_price_cents')),
        String(numberOf(record, 'on_hand_qty')),
      ]),
    )
  }
  if (kind === 'jobs') {
    return toCsv(
      ['title', 'customer_name', 'status', 'priority', 'labor_total', 'notes'],
      rows.map(record => [
        text(record, 'job_name') || text(record, 'title') || record.display_name,
        record.display_name,
        text(record, 'status') || 'approved',
        'normal',
        centsToDecimalString(record.amount_cents),
        text(record, 'notes'),
      ]),
    )
  }
  if (kind === 'sops') {
    return toCsv(
      ['title', 'module_key', 'trigger_event', 'steps'],
      rows.map(record => [
        text(record, 'title') || record.display_name,
        'operations',
        'Imported document',
        text(record, 'notes') || record.display_name,
      ]),
    )
  }
  return ''
}

function findMatch(
  record: MappedRecord,
  book: readonly ExistingCanonicalRecord[],
): { record: ExistingCanonicalRecord; reason: MergeMatchReason } | null {
  const sameEntity = book.filter(item => item.canonical_entity === record.canonical_entity)
  if (record.external_id) {
    const hit = sameEntity.find(item => item.external_id?.toLowerCase() === record.external_id?.toLowerCase())
    if (hit) return { record: hit, reason: hit.id.startsWith('preview:') ? 'batch_duplicate' : 'external_id' }
  }
  if (record.email) {
    const hit = sameEntity.find(item => item.email === record.email)
    if (hit) return { record: hit, reason: 'email' }
  }
  if (record.phone) {
    const hit = sameEntity.find(item => item.phone === record.phone)
    if (hit) return { record: hit, reason: 'phone' }
  }
  if (record.tax_id) {
    const hit = sameEntity.find(item => item.tax_id === record.tax_id)
    if (hit) return { record: hit, reason: 'tax_id' }
  }
  if (record.canonical_entity === 'company_account' || record.canonical_entity === 'contact') {
    const hit = sameEntity.find(item => orgNamesMatch(item.display_name, record.display_name))
    if (hit) return { record: hit, reason: 'organization_name' }
  }
  return null
}

function fieldConflicts(record: MappedRecord, existing: ExistingCanonicalRecord, reason: MergeMatchReason): MergeConflict[] {
  const conflicts: MergeConflict[] = []
  const incomingValues: Record<string, string> = {
    display_name: record.display_name,
    email: record.email ?? '',
    phone: record.phone ?? '',
    tax_id: record.tax_id ?? '',
    notes: text(record, 'notes'),
    status: text(record, 'status'),
    amount_cents: record.amount_cents ? String(record.amount_cents) : '',
  }
  const existingValues: Record<string, string> = {
    display_name: existing.display_name,
    email: existing.email ?? '',
    phone: existing.phone ?? '',
    tax_id: existing.tax_id ?? '',
    notes: typeof existing.fields.notes === 'string' ? existing.fields.notes : '',
    status: typeof existing.fields.status === 'string' ? existing.fields.status : '',
    amount_cents: typeof existing.fields.amount_cents === 'number' ? String(existing.fields.amount_cents) : '',
  }
  for (const field of COMPARE_FIELDS) {
    const left = existingValues[field] ?? ''
    const right = incomingValues[field] ?? ''
    if (!left || !right || left === right) continue
    conflicts.push({
      record_key: record.record_key,
      match_id: existing.id,
      match_reason: reason,
      field,
      existing_value: left,
      incoming_value: right,
    })
  }
  return conflicts
}

function fillRecord(existing: ExistingCanonicalRecord, incoming: MappedRecord): ExistingCanonicalRecord {
  return {
    ...existing,
    email: existing.email || incoming.email,
    phone: existing.phone || incoming.phone,
    tax_id: existing.tax_id || incoming.tax_id,
    display_name: existing.display_name || incoming.display_name,
    fields: fillFields(existing.fields, incoming.fields),
    source_metadata: mergeMetadata(existing.source_metadata, incoming.source_metadata),
  }
}

function overwriteRecord(existing: ExistingCanonicalRecord, incoming: MappedRecord): ExistingCanonicalRecord {
  return {
    ...existing,
    external_id: incoming.external_id || existing.external_id,
    email: incoming.email || existing.email,
    phone: incoming.phone || existing.phone,
    tax_id: incoming.tax_id || existing.tax_id,
    display_name: incoming.display_name || existing.display_name,
    fields: { ...existing.fields, ...definedFields(incoming.fields) },
    source_metadata: mergeMetadata(existing.source_metadata, incoming.source_metadata),
  }
}

function fillFields(
  existing: Record<string, string | number | null>,
  incoming: Record<string, string | number | null>,
): Record<string, string | number | null> {
  const next = { ...existing }
  for (const [key, value] of Object.entries(incoming)) {
    const current = next[key]
    const empty = current === undefined || current === null || current === ''
    if (empty && value !== null && value !== '') next[key] = value
  }
  return next
}

function definedFields(fields: Record<string, string | number | null>): Record<string, string | number | null> {
  const next: Record<string, string | number | null> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && value !== '') next[key] = value
  }
  return next
}

function mergeMetadata(
  existing: ExistingCanonicalRecord['source_metadata'],
  incoming: MappedRecord['source_metadata'],
): MappedRecord['source_metadata'] {
  return {
    source_file: incoming.source_file,
    source_row: incoming.source_row,
    unmapped: { ...(existing?.unmapped ?? {}), ...incoming.unmapped },
    originals: { ...(existing?.originals ?? {}), ...incoming.originals },
  }
}

function recordAsExisting(record: MappedRecord, id: string): ExistingCanonicalRecord {
  return {
    id,
    canonical_entity: record.canonical_entity,
    external_id: record.external_id,
    email: record.email,
    phone: record.phone,
    tax_id: record.tax_id,
    display_name: record.display_name,
    fields: { ...record.fields, amount_cents: record.amount_cents },
    source_metadata: record.source_metadata,
  }
}

function cloneExisting(record: ExistingCanonicalRecord): ExistingCanonicalRecord {
  return {
    ...record,
    fields: { ...record.fields },
    source_metadata: record.source_metadata
      ? {
          ...record.source_metadata,
          unmapped: { ...record.source_metadata.unmapped },
          originals: { ...record.source_metadata.originals },
        }
      : undefined,
  }
}

function text(record: MappedRecord, key: string): string {
  const value = record.fields[key]
  return typeof value === 'string' ? value : ''
}

function numberOf(record: MappedRecord, key: string): number {
  const value = record.fields[key]
  return typeof value === 'number' ? value : 0
}

function splitName(name: string): { first: string; last: string } {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return { first: name.trim(), last: '' }
  return { first: parts[0], last: parts.slice(1).join(' ') }
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function toCsv(headers: string[], rows: string[][]): string {
  return [headers.join(','), ...rows.map(row => row.map(csvCell).join(','))].join('\n') + '\n'
}
