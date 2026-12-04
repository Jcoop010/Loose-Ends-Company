import type { ParsedIntakeSource } from './batchFormats.ts'
import {
  DATE_FIELDS,
  INTEGER_FIELDS,
  MONEY_FIELDS,
  aliasForHeader,
  canonicalToMigrationKind,
  isCanonicalEntity,
  moneyStringToCents,
  normalizeEmail,
  normalizeHeaderKey,
  normalizePhone,
  normalizeTaxId,
  parseIntakeDate,
  voteCanonicalEntity,
  type CanonicalEntity,
  type MappableField,
} from './canonical.ts'

export interface SourceMetadata {
  source_file: string
  source_row: number
  unmapped: Record<string, string>
  originals: Record<string, string>
}

export interface CanonicalLine {
  description: string
  quantity: number
  unit_price_cents: number
  line_total_cents: number
}

export interface MappedRecord {
  record_key: string
  canonical_entity: CanonicalEntity
  migration_kind: ReturnType<typeof canonicalToMigrationKind>
  external_id: string | null
  display_name: string
  email: string | null
  phone: string | null
  tax_id: string | null
  parent_ref: string | null
  amount_cents: number
  fields: Record<string, string | number | null>
  lines: CanonicalLine[]
  source_metadata: SourceMetadata
  warnings: string[]
  math_errors: string[]
}

export interface ColumnMapping {
  header: string
  field: MappableField | 'source_metadata'
  source: 'alias' | 'sample' | 'override'
}

export interface MappedSource {
  file_name: string
  canonical_entity: CanonicalEntity
  columns: ColumnMapping[]
  records: MappedRecord[]
  warnings: string[]
}

export interface MapIntakeOptions {
  preset?: string
  entityOverrides?: Readonly<Record<string, CanonicalEntity>>
  columnOverrides?: Readonly<Record<string, Readonly<Record<string, MappableField | 'source_metadata'>>>>
}

export function mapIntakeSources(sources: readonly ParsedIntakeSource[], options: MapIntakeOptions = {}): MappedSource[] {
  const mapped = sources.map(source => mapOneSource(source, options))
  linkRelations(mapped.flatMap(source => source.records))
  return mapped
}

export function mapOneSource(source: ParsedIntakeSource, options: MapIntakeOptions = {}): MappedSource {
  const preset = options.preset ?? 'auto'
  const overrideEntity = options.entityOverrides?.[source.file_name]
  const entity = overrideEntity && isCanonicalEntity(overrideEntity)
    ? overrideEntity
    : voteCanonicalEntity(source.headers, source.file_name, preset)
  const columnOverrides = options.columnOverrides?.[source.file_name] ?? {}
  const columns = source.headers.map(header => resolveColumn(header, source.rows, columnOverrides[header]))
  const warnings = [...source.warnings]

  if (source.rows.length === 0 && source.document_text) {
    const title = source.document_text.split(/\r?\n/).find(line => line.trim())?.replace(/^#+\s*/, '').slice(0, 160) || source.file_name
    return {
      file_name: source.file_name,
      canonical_entity: overrideEntity ?? 'sop',
      columns,
      warnings,
      records: [
        baseRecord({
          entity: overrideEntity ?? 'sop',
          fileName: source.file_name,
          rowNumber: 1,
          externalId: null,
          displayName: title,
          fields: { title, notes: source.document_text.slice(0, 20000) },
          unmapped: {},
          originals: {},
          warnings: [],
        }),
      ],
    }
  }

  const records = source.rows.map((row, index) => {
    const fields: Record<string, string | number | null> = {}
    const unmapped: Record<string, string> = {}
    const originals: Record<string, string> = {}
    const rowWarnings: string[] = []
    columns.forEach(column => {
      const raw = row[column.header] ?? ''
      if (!raw.trim()) return
      originals[column.header] = raw
      if (column.field === 'source_metadata') {
        unmapped[column.header] = raw
        return
      }
      const parsed = assignField(column.field, raw)
      if (parsed.warning) rowWarnings.push(`${column.header}: ${parsed.warning}`)
      if (parsed.value !== null) fields[column.field] = parsed.value
      else unmapped[column.header] = raw
    })
    const externalId = stringField(fields, 'external_id')
      || stringField(fields, 'invoice_number')
      || stringField(fields, 'quote_number')
      || stringField(fields, 'po_number')
      || stringField(fields, 'sku')
    const displayName = stringField(fields, 'display_name')
      || [stringField(fields, 'first_name'), stringField(fields, 'last_name')].filter(Boolean).join(' ')
      || stringField(fields, 'title')
      || stringField(fields, 'job_name')
      || externalId
      || `${entity} ${index + 1}`
    return baseRecord({
      entity,
      fileName: source.file_name,
      rowNumber: index + 2,
      externalId,
      displayName,
      fields,
      unmapped,
      originals,
      warnings: rowWarnings,
    })
  })

  return { file_name: source.file_name, canonical_entity: entity, columns, records, warnings }
}

function resolveColumn(
  header: string,
  rows: Array<Record<string, string>>,
  override: MappableField | 'source_metadata' | undefined,
): ColumnMapping {
  if (override) return { header, field: override, source: 'override' }
  const alias = aliasForHeader(header)
  if (alias) return { header, field: alias, source: 'alias' }
  const inferred = inferFromSamples(rows.map(row => row[header] ?? ''))
  if (inferred) return { header, field: inferred, source: 'sample' }
  return { header, field: 'source_metadata', source: 'alias' }
}

function inferFromSamples(values: string[]): MappableField | null {
  const sample = values.map(value => value.trim()).filter(Boolean).slice(0, 8)
  if (sample.length === 0) return null
  const need = Math.ceil(sample.length * 0.6)
  const emails = sample.filter(value => normalizeEmail(value)).length
  if (emails >= need) return 'email'
  const phones = sample.filter(value => normalizePhone(value)).length
  if (phones >= need) return 'phone'
  const dates = sample.filter(value => parseIntakeDate(value).iso).length
  if (dates >= need) return 'date'
  const money = sample.filter(value => moneyStringToCents(value) !== null && /[$€£¥(),.]/.test(value)).length
  if (money >= need) return 'amount_cents'
  return null
}

function assignField(field: MappableField, raw: string): { value: string | number | null; warning: string | null } {
  if (MONEY_FIELDS.has(field)) {
    const cents = moneyStringToCents(raw)
    if (cents === null) return { value: null, warning: 'Money value could not be parsed into integer cents.' }
    return { value: cents, warning: null }
  }
  if (INTEGER_FIELDS.has(field)) {
    const parsed = Number(raw.replace(/,/g, ''))
    if (!Number.isFinite(parsed)) return { value: null, warning: 'Quantity could not be parsed.' }
    return { value: Math.trunc(parsed), warning: null }
  }
  if (DATE_FIELDS.has(field)) {
    const parsed = parseIntakeDate(raw)
    if (!parsed.iso) return { value: null, warning: parsed.note ?? 'Date could not be read.' }
    return { value: parsed.iso, warning: parsed.note }
  }
  if (field === 'email') return { value: normalizeEmail(raw) ?? raw.trim().toLowerCase(), warning: normalizeEmail(raw) ? null : 'Email is not well formed and was kept as text.' }
  return { value: raw.trim(), warning: null }
}

function baseRecord(input: {
  entity: CanonicalEntity
  fileName: string
  rowNumber: number
  externalId: string | null
  displayName: string
  fields: Record<string, string | number | null>
  unmapped: Record<string, string>
  originals: Record<string, string>
  warnings: string[]
}): MappedRecord {
  const fields = { ...input.fields }
  const lines = buildLines(fields)
  const math = checkMath(fields, lines)
  return {
    record_key: `${input.entity}:${(input.externalId || `${input.fileName}:${input.rowNumber}`).toLowerCase()}`,
    canonical_entity: input.entity,
    migration_kind: canonicalToMigrationKind(input.entity),
    external_id: input.externalId,
    display_name: input.displayName,
    email: normalizeEmail(stringField(fields, 'email')),
    phone: normalizePhone(stringField(fields, 'phone')),
    tax_id: normalizeTaxId(stringField(fields, 'tax_id')),
    parent_ref: stringField(fields, 'parent_ref'),
    amount_cents: numberField(fields, 'amount_cents') || numberField(fields, 'subtotal_cents'),
    fields,
    lines,
    source_metadata: {
      source_file: input.fileName,
      source_row: input.rowNumber,
      unmapped: input.unmapped,
      originals: input.originals,
    },
    warnings: input.warnings.filter((warning): warning is string => Boolean(warning)),
    math_errors: math,
  }
}

function buildLines(fields: Record<string, string | number | null>): CanonicalLine[] {
  const description = stringField(fields, 'description')
  const quantity = numberField(fields, 'quantity') || (description ? 1 : 0)
  const unit = numberField(fields, 'unit_price_cents') || numberField(fields, 'unit_cost_cents')
  if (!description && !unit) return []
  const lineTotal = quantity * unit
  return [{
    description: description || 'Line',
    quantity: quantity || 1,
    unit_price_cents: unit,
    line_total_cents: lineTotal,
  }]
}

export function checkMath(
  fields: Record<string, string | number | null>,
  lines: readonly CanonicalLine[],
): string[] {
  const errors: string[] = []
  for (const line of lines) {
    if (line.quantity * line.unit_price_cents !== line.line_total_cents) {
      errors.push(`Line "${line.description}" does not equal quantity times unit price.`)
    }
  }
  const subtotal = numberField(fields, 'subtotal_cents')
  const tax = numberField(fields, 'tax_cents')
  const total = numberField(fields, 'amount_cents')
  const paid = numberField(fields, 'paid_cents')
  const open = numberField(fields, 'open_cents')
  const lineSum = lines.reduce((sum, line) => sum + line.line_total_cents, 0)
  if (lines.length > 0 && subtotal && lineSum !== subtotal) {
    errors.push(`Line items sum to ${lineSum} cents and the subtotal is ${subtotal} cents.`)
  }
  if (subtotal && total && subtotal + tax !== total) {
    errors.push(`Subtotal ${subtotal} plus tax ${tax} does not equal total ${total}.`)
  }
  if (total && open && total - paid !== open) {
    errors.push(`Total ${total} minus paid ${paid} does not equal open balance ${open}.`)
  }
  return errors
}

function linkRelations(records: MappedRecord[]): void {
  const accounts = records.filter(record => record.canonical_entity === 'company_account' || record.canonical_entity === 'contact')
  for (const record of records) {
    if (record.canonical_entity === 'company_account') continue
    const parent = findParent(record, accounts)
    if (!parent) continue
    record.parent_ref = parent.record_key
    record.fields.parent_account_key = parent.record_key
  }
}

function findParent(record: MappedRecord, accounts: readonly MappedRecord[]): MappedRecord | null {
  const ref = (record.parent_ref ?? '').trim().toLowerCase()
  if (ref) {
    const byId = accounts.find(account =>
      account.external_id?.toLowerCase() === ref || account.record_key.toLowerCase() === ref || account.display_name.toLowerCase() === ref,
    )
    if (byId) return byId
  }
  const name = record.display_name.trim().toLowerCase()
  return accounts.find(account => account.canonical_entity === 'company_account' && account.display_name.trim().toLowerCase() === name) ?? null
}

function stringField(fields: Record<string, string | number | null>, key: string): string | null {
  const value = fields[key]
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed || null
}

function numberField(fields: Record<string, string | number | null>, key: string): number {
  const value = fields[key]
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0
}

export function columnOverrideKey(header: string): string {
  return normalizeHeaderKey(header)
}
