import { parseCsvMatrix } from '../csv.ts'
import { parseFlexibleDateToIso, parseMoneyToCents } from '../autonomousOs/shadowEngine.ts'
import type {
  MigrationBankTxInput,
  MigrationCustomerInput,
  MigrationEntityKind,
  MigrationFileClassification,
  MigrationFileInput,
  MigrationInventoryInput,
  MigrationInvoiceInput,
  MigrationJobInput,
  MigrationLedgerEntryInput,
  MigrationNormalizedBundle,
  MigrationPayload,
  MigrationPurchaseOrderInput,
  MigrationQuoteInput,
  MigrationSopInput,
  MigrationSourceSystem,
  MigrationVaultItemInput,
  MigrationVendorBillInput,
  MigrationVendorInput,
  MigrationWorkflowInput,
} from './types'

export const MIGRATION_MAX_FILES = 100
export const MIGRATION_MAX_ROWS = 50_000
export const MIGRATION_BUDGET_MS = 30_000

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectDelimiterFormat(fileName: string, content: string): 'csv' | 'tsv' | 'json' | 'markdown' | 'text' {
  const lower = fileName.toLowerCase()
  const trimmed = content.replace(/^\uFEFF/, '').trim()
  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return 'json'
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return 'markdown'
  }
  if (lower.endsWith('.tsv')) {
    return 'tsv'
  }
  const firstLine = trimmed.split(/\r?\n/)[0] ?? ''
  const tabCount = (firstLine.match(/\t/g) ?? []).length
  const commaCount = (firstLine.match(/,/g) ?? []).length
  if (tabCount > 0 && tabCount >= commaCount) {
    return 'tsv'
  }
  if (lower.endsWith('.txt') && commaCount === 0) {
    return 'text'
  }
  return 'csv'
}

function parseTabularObjects(content: string, isTsv: boolean): {
  headers: string[]
  rows: Array<Record<string, string>>
} {
  const normalizedContent = isTsv
    ? content
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map(line =>
          line
            .split('\t')
            .map(cell => `"${cell.replace(/"/g, '""')}"`)
            .join(','),
        )
        .join('\n')
    : content

  const matrix = parseCsvMatrix(normalizedContent)
  if (matrix.length < 2) {
    return { headers: matrix[0]?.map(normalizeHeader) ?? [], rows: [] }
  }
  const headers = matrix[0].map(normalizeHeader)
  const rows: Array<Record<string, string>> = []
  for (let r = 1; r < matrix.length; r += 1) {
    if (rows.length >= MIGRATION_MAX_ROWS) {
      throw new Error(`budget_exceeded: row count exceeds MAX_ROWS (${MIGRATION_MAX_ROWS})`)
    }
    const cells = matrix[r]
    const obj: Record<string, string> = {}
    let hasValue = false
    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c]
      if (!key) continue
      const val = (cells[c] ?? '').trim()
      if (val) hasValue = true
      obj[key] = val
    }
    if (hasValue) rows.push(obj)
  }
  return { headers, rows }
}

function pickField(row: Record<string, string>, aliases: readonly string[]): string {
  for (const alias of aliases) {
    const val = row[alias]
    if (val !== undefined && val !== '') {
      return val.trim()
    }
  }
  return ''
}

function parsePositiveInt(raw: string, fallback = 1): number {
  const cleaned = raw.replace(/[^0-9.-]/g, '').trim()
  if (!cleaned) return fallback
  const n = Math.round(Number(cleaned))
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function parseNonNegInt(raw: string, fallback = 0): number {
  const cleaned = raw.replace(/[^0-9.-]/g, '').trim()
  if (!cleaned) return fallback
  const n = Math.round(Number(cleaned))
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

function splitFullName(full: string): { first_name: string; last_name: string | null } {
  const clean = full.trim().replace(/\s+/g, ' ')
  if (!clean) return { first_name: 'Customer', last_name: null }
  const parts = clean.split(' ')
  if (parts.length === 1) return { first_name: parts[0], last_name: null }
  return {
    first_name: parts[0],
    last_name: parts.slice(1).join(' '),
  }
}

export function detectSourceFromHeaders(headers: readonly string[], fileName = ''): MigrationSourceSystem {
  const set = new Set(headers.map(normalizeHeader).filter(Boolean))
  const lowerName = fileName.toLowerCase()

  if (lowerName.includes('qbo') || lowerName.includes('quickbooks') || set.has('transaction_type') || (set.has('open_balance') && (set.has('num') || set.has('memo_description')))) {
    return 'quickbooks'
  }
  if (lowerName.includes('zoho') || set.has('customer_vendor') || set.has('balance_due') || set.has('reference_no')) {
    return 'zoho'
  }
  if (lowerName.includes('xero') || set.has('contactname') || set.has('invoicenumber')) {
    return 'xero'
  }
  if (lowerName.includes('stripe') || set.has('reporting_category') || set.has('created_utc')) {
    return 'stripe'
  }
  if (lowerName.includes('jobber') || set.has('job_number') || set.has('client_name')) {
    return 'jobber'
  }
  if (lowerName.includes('servicetitan') || set.has('technician') || set.has('job_type')) {
    return 'servicetitan'
  }
  return 'spreadsheet'
}

export function classifyMigrationFile(file: MigrationFileInput): {
  classification: MigrationFileClassification
  tabular?: { headers: string[]; rows: Array<Record<string, string>> }
  parsedJson?: unknown
} {
  const format = detectDelimiterFormat(file.file_name, file.content)
  const lowerName = file.file_name.toLowerCase()
  const warnings: string[] = []

  if (format === 'json') {
    let parsed: unknown = null
    try {
      parsed = JSON.parse(file.content.replace(/^\uFEFF/, ''))
    } catch {
      warnings.push('Malformed JSON file; skipped.')
      return {
        classification: {
          id: file.id,
          file_name: file.file_name,
          format,
          detected_source: 'mixed',
          entity_kind: file.override_kind ?? 'workflows',
          row_count: 0,
          warnings,
        },
      }
    }

    let count = 0
    let kind: MigrationEntityKind = file.override_kind ?? 'workflows'
    if (Array.isArray(parsed)) {
      count = parsed.length
      if (!file.override_kind) {
        if (lowerName.includes('sop')) kind = 'sops'
        else if (lowerName.includes('vault') || lowerName.includes('contract')) kind = 'compliance_vault'
        else if (lowerName.includes('customer')) kind = 'customers'
        else if (lowerName.includes('vendor')) kind = 'vendors'
      }
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>
      for (const val of Object.values(obj)) {
        if (Array.isArray(val)) count += val.length
      }
      if (!file.override_kind) {
        if (Array.isArray(obj.sops) && !Array.isArray(obj.workflows)) kind = 'sops'
        else if (Array.isArray(obj.compliance_vault) && !Array.isArray(obj.workflows)) kind = 'compliance_vault'
      }
    }

    return {
      classification: {
        id: file.id,
        file_name: file.file_name,
        format,
        detected_source: 'mixed',
        entity_kind: kind,
        row_count: count,
        warnings,
      },
      parsedJson: parsed,
    }
  }

  if (format === 'markdown' || format === 'text') {
    const lines = file.content.split(/\r?\n/).filter(l => l.trim().length > 0)
    return {
      classification: {
        id: file.id,
        file_name: file.file_name,
        format,
        detected_source: 'spreadsheet',
        entity_kind: file.override_kind ?? 'sops',
        row_count: Math.max(1, lines.length > 0 ? 1 : 0),
        warnings,
      },
    }
  }

  const tabular = parseTabularObjects(file.content, format === 'tsv')
  const detectedSource = detectSourceFromHeaders(tabular.headers, file.file_name)
  const set = new Set(tabular.headers)

  let entityKind: MigrationEntityKind = file.override_kind ?? 'customers'
  if (!file.override_kind) {
    if (set.has('transaction_type') || set.has('reporting_category') || (set.has('type') && (set.has('open_balance') || set.has('balance_due')))) {
      entityKind = 'mixed_transactions'
    } else if ((set.has('invoice_number') && (set.has('vendor_name') || set.has('vendor') || set.has('match_status'))) || lowerName.includes('bill') || lowerName.includes('ap_')) {
      entityKind = 'vendor_bills'
    } else if (set.has('po_number') || lowerName.includes('purchase_order') || lowerName.includes('po_')) {
      entityKind = 'purchase_orders'
    } else if (set.has('sku') && (set.has('on_hand_qty') || set.has('quantity') || set.has('unit_cost') || set.has('purchase_cost') || set.has('unit_cost_cents'))) {
      entityKind = 'inventory'
    } else if (set.has('quote_number') || set.has('estimate_number') || lowerName.includes('quote') || lowerName.includes('estimate') || lowerName.includes('sales_order')) {
      entityKind = 'quotes'
    } else if (set.has('invoice_number') || set.has('amount_paid') || set.has('amount_paid_cents') || lowerName.includes('invoice') || lowerName.includes('ar_')) {
      entityKind = 'invoices'
    } else if (set.has('entry_type') || set.has('occurred_on') || lowerName.includes('ledger') || lowerName.includes('journal')) {
      entityKind = 'ledger_entries'
    } else if (set.has('posted_date') || set.has('merchant_name') || set.has('direction') || lowerName.includes('bank')) {
      entityKind = 'bank_transactions'
    } else if (set.has('labor_total') || set.has('labor_total_cents') || set.has('priority') || lowerName.includes('job') || lowerName.includes('work_order')) {
      entityKind = 'jobs'
    } else if (set.has('expires_on') || set.has('doc_type') || set.has('annual_value') || lowerName.includes('vault') || lowerName.includes('contract') || lowerName.includes('compliance')) {
      entityKind = 'compliance_vault'
    } else if (set.has('trigger_type') || set.has('trigger_event') || lowerName.includes('workflow')) {
      entityKind = 'workflows'
    } else if (set.has('payment_terms') || set.has('account_number') || set.has('vendor_name') || lowerName.includes('vendor') || lowerName.includes('supplier')) {
      entityKind = 'vendors'
    } else {
      entityKind = 'customers'
    }
  }

  return {
    classification: {
      id: file.id,
      file_name: file.file_name,
      format,
      detected_source: detectedSource,
      entity_kind: entityKind,
      row_count: tabular.rows.length,
      warnings,
    },
    tabular,
  }
}

function emptyPayload(): MigrationPayload {
  return {
    customers: [],
    vendors: [],
    inventory: [],
    quotes: [],
    jobs: [],
    purchase_orders: [],
    invoices: [],
    vendor_bills: [],
    ledger_entries: [],
    bank_transactions: [],
    workflows: [],
    sops: [],
    compliance_vault: [],
  }
}

function parseMarkdownOrTextSop(fileName: string, content: string): {
  sops: MigrationSopInput[]
  workflows: MigrationWorkflowInput[]
} {
  const lines = content.split(/\r?\n/)
  let title = fileName.replace(/\.(md|markdown|txt)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported SOP'
  let moduleKey = 'operations'
  let triggerEvent = 'Manual or scheduled trigger'
  const steps: string[] = []
  const workflows: MigrationWorkflowInput[] = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    if (line.startsWith('# ')) {
      title = line.slice(2).trim()
      continue
    }
    const modMatch = /^(?:module|department)[:\s]+(.+)$/i.exec(line)
    if (modMatch) {
      moduleKey = modMatch[1].trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_')
      continue
    }
    const trigMatch = /^(?:trigger|when)[:\s]+(.+)$/i.exec(line)
    if (trigMatch) {
      triggerEvent = trigMatch[1].trim()
      continue
    }
    const stepMatch = /^(?:\d+[.)]|[-*])\s+(.+)$/.exec(line)
    if (stepMatch) {
      steps.push(stepMatch[1].trim())
    }
    if (/^(?:if|when)\s+.+?\s+then\s+.+$/i.test(line)) {
      workflows.push({
        name: `${title}: Rule ${workflows.length + 1}`,
        description: line,
        enabled: false,
        mode: 'approval',
        trigger_type: 'record_updated',
        trigger_config: { imported_from: fileName },
        conditions: [{ expression: line }],
        actions: [{ type: 'stage_for_approval', summary: line }],
      })
    }
  }

  return {
    sops: [
      {
        module_key: moduleKey || 'operations',
        title,
        trigger_event: triggerEvent,
        steps: steps.length > 0 ? steps : ['Review imported operational checklist in Loose Ends OS.'],
      },
    ],
    workflows,
  }
}

function ingestJsonPayload(parsed: unknown, target: MigrationPayload): void {
  if (!parsed || typeof parsed !== 'object') return

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      if ('sku' in obj) {
        target.inventory.push({
          sku: String(obj.sku ?? ''),
          name: String(obj.name ?? obj.sku ?? 'Item'),
          barcode: obj.barcode ? String(obj.barcode) : null,
          category: obj.category ? String(obj.category) : null,
          description: obj.description ? String(obj.description) : null,
          supplier: obj.supplier ? String(obj.supplier) : null,
          location: obj.location ? String(obj.location) : null,
          bin_code: obj.bin_code ? String(obj.bin_code) : null,
          unit_cost_cents: typeof obj.unit_cost_cents === 'number' ? Math.round(obj.unit_cost_cents) : parseMoneyToCents(String(obj.unit_cost ?? 0)),
          unit_price_cents: typeof obj.unit_price_cents === 'number' ? Math.round(obj.unit_price_cents) : parseMoneyToCents(String(obj.unit_price ?? 0)),
          on_hand_qty: parseNonNegInt(String(obj.on_hand_qty ?? obj.quantity ?? 0), 0),
          reorder_point_qty: parseNonNegInt(String(obj.reorder_point_qty ?? obj.reorder_threshold ?? 0), 0),
          reorder_qty: parsePositiveInt(String(obj.reorder_qty ?? obj.reorder_quantity ?? 1), 1),
        })
      } else if ('trigger_type' in obj || 'actions' in obj) {
        target.workflows.push({
          name: String(obj.name ?? 'Migrated Workflow'),
          description: obj.description ? String(obj.description) : null,
          enabled: Boolean(obj.enabled ?? false),
          mode: (obj.mode as MigrationWorkflowInput['mode']) ?? 'approval',
          trigger_type: (obj.trigger_type as MigrationWorkflowInput['trigger_type']) ?? 'manual',
          trigger_config: (obj.trigger_config as Record<string, unknown>) ?? {},
          conditions: Array.isArray(obj.conditions) ? obj.conditions : [],
          actions: Array.isArray(obj.actions) ? obj.actions : [],
        })
      } else if ('steps' in obj || 'steps_json' in obj) {
        target.sops.push({
          module_key: String(obj.module_key ?? 'operations'),
          title: String(obj.title ?? 'Migrated SOP'),
          trigger_event: String(obj.trigger_event ?? 'Manual trigger'),
          steps: Array.isArray(obj.steps)
            ? obj.steps.map(String)
            : Array.isArray(obj.steps_json)
              ? obj.steps_json.map(String)
              : [],
        })
      } else if ('expires_on' in obj || 'doc_type' in obj) {
        target.compliance_vault.push({
          doc_type: (obj.doc_type as MigrationVaultItemInput['doc_type']) ?? 'contract',
          title: String(obj.title ?? 'Migrated Agreement'),
          counterparty: String(obj.counterparty ?? 'Counterparty'),
          expires_on: parseFlexibleDateToIso(String(obj.expires_on ?? '')) ?? '2027-12-31',
          notice_window_days: parseNonNegInt(String(obj.notice_window_days ?? 45), 45),
          annual_value_cents: typeof obj.annual_value_cents === 'number' ? Math.round(obj.annual_value_cents) : parseMoneyToCents(String(obj.annual_value ?? 0)),
          status: (obj.status as MigrationVaultItemInput['status']) ?? 'active',
          notes: obj.notes ? String(obj.notes) : null,
        })
      }
    }
    return
  }

  const root = parsed as Record<string, unknown>
  const keys: Array<keyof MigrationPayload> = [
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
  ]
  for (const key of keys) {
    const arr = root[key]
    if (Array.isArray(arr)) {
      ;(target[key] as unknown[]).push(...arr)
    }
  }
}

export function analyzeMigrationFiles(
  files: readonly MigrationFileInput[],
  options?: { sourceSystem?: MigrationSourceSystem },
): MigrationNormalizedBundle {
  const payload = emptyPayload()
  const manifest: MigrationFileClassification[] = []
  const errors: string[] = []
  const warnings: string[] = []
  const detectedSources = new Set<MigrationSourceSystem>()
  const startTime = Date.now()
  let filesProcessed = 0

  for (const file of files) {
    if (filesProcessed >= MIGRATION_MAX_FILES) {
      throw new Error(`budget_exceeded: file count exceeds MAX_FILES (${MIGRATION_MAX_FILES})`)
    }
    if (Date.now() - startTime > MIGRATION_BUDGET_MS) {
      throw new Error(`budget_exceeded: migration deadline exceeded (${MIGRATION_BUDGET_MS}ms)`)
    }
    filesProcessed += 1
    const classified = classifyMigrationFile(file)
    manifest.push(classified.classification)
    warnings.push(...classified.classification.warnings)
    if (classified.classification.detected_source !== 'mixed') {
      detectedSources.add(classified.classification.detected_source)
    }

    if (classified.classification.format === 'json' && classified.parsedJson) {
      ingestJsonPayload(classified.parsedJson, payload)
      continue
    }

    if (classified.classification.format === 'markdown' || classified.classification.format === 'text') {
      const parsedDoc = parseMarkdownOrTextSop(file.file_name, file.content)
      payload.sops.push(...parsedDoc.sops)
      payload.workflows.push(...parsedDoc.workflows)
      continue
    }

    const rows = classified.tabular?.rows ?? []
    const kind = classified.classification.entity_kind

    if (kind === 'customers') {
      for (const row of rows) {
        const rawFirst = pickField(row, ['first_name', 'firstname'])
        const rawLast = pickField(row, ['last_name', 'lastname'])
        const displayName = pickField(row, ['name', 'customer', 'customer_name', 'company', 'display_name', 'client_name'])
        const split = rawFirst ? { first_name: rawFirst, last_name: rawLast || null } : splitFullName(displayName)
        payload.customers.push({
          external_id: pickField(row, ['external_id', 'id', 'customer_id']) || null,
          first_name: split.first_name,
          last_name: split.last_name,
          email: pickField(row, ['email', 'customer_email', 'client_email', 'primary_email']) || null,
          phone: pickField(row, ['phone', 'mobile', 'telephone']) || null,
          notes: pickField(row, ['notes', 'memo', 'billing_address']) || null,
        })
      }
    } else if (kind === 'vendors') {
      for (const row of rows) {
        const name = pickField(row, ['name', 'vendor', 'vendor_name', 'company', 'supplier', 'display_name'])
        if (!name) continue
        payload.vendors.push({
          external_id: pickField(row, ['external_id', 'id', 'vendor_id']) || null,
          name,
          contact_name: pickField(row, ['contact_name', 'contact', 'primary_contact']) || null,
          email: pickField(row, ['email', 'vendor_email']) || null,
          phone: pickField(row, ['phone', 'telephone']) || null,
          payment_terms: pickField(row, ['payment_terms', 'terms']) || null,
          account_number: pickField(row, ['account_number', 'account_no']) || null,
          notes: pickField(row, ['notes', 'memo']) || null,
        })
      }
    } else if (kind === 'inventory') {
      for (const row of rows) {
        const sku = pickField(row, ['sku', 'item_code', 'part_number', 'code'])
        const name = pickField(row, ['name', 'item_name', 'description', 'product']) || sku
        if (!sku && !name) continue
        const rawCostCents = pickField(row, ['unit_cost_cents', 'cost_cents'])
        const rawPriceCents = pickField(row, ['unit_price_cents', 'price_cents'])
        const costCents = rawCostCents
          ? parseNonNegInt(rawCostCents, 0)
          : parseMoneyToCents(pickField(row, ['unit_cost', 'purchase_cost', 'cost']))
        const priceCents = rawPriceCents
          ? parseNonNegInt(rawPriceCents, 0)
          : parseMoneyToCents(pickField(row, ['unit_price', 'selling_price', 'price', 'rate']))
        payload.inventory.push({
          sku: sku || `SKU-${payload.inventory.length + 1}`,
          name,
          barcode: pickField(row, ['barcode', 'upc', 'ean']) || null,
          category: pickField(row, ['category', 'type']) || null,
          description: pickField(row, ['description', 'memo']) || null,
          supplier: pickField(row, ['supplier', 'preferred_vendor', 'vendor', 'vendor_name']) || null,
          location: pickField(row, ['location', 'warehouse']) || null,
          bin_code: pickField(row, ['bin_code', 'bin', 'shelf']) || null,
          unit_cost_cents: Math.max(0, costCents),
          unit_price_cents: Math.max(0, priceCents),
          on_hand_qty: parseNonNegInt(pickField(row, ['on_hand_qty', 'quantity', 'qty', 'stock']), 0),
          reorder_point_qty: parseNonNegInt(pickField(row, ['reorder_point_qty', 'reorder_threshold', 'min_qty']), 0),
          reorder_qty: parsePositiveInt(pickField(row, ['reorder_qty', 'reorder_quantity']), 1),
        })
      }
    } else if (kind === 'quotes') {
      const grouped = new Map<string, MigrationQuoteInput>()
      for (const row of rows) {
        const quoteNum = pickField(row, ['quote_number', 'estimate_number', 'order_number', 'num', 'reference']) || `QTE-${grouped.size + 1}`
        const customerName = pickField(row, ['customer_name', 'customer', 'client_name', 'name']) || 'Customer'
        const qty = parsePositiveInt(pickField(row, ['quantity', 'qty']), 1)
        const unitCents = pickField(row, ['unit_price_cents'])
          ? parseNonNegInt(pickField(row, ['unit_price_cents']), 0)
          : parseMoneyToCents(pickField(row, ['unit_price', 'rate', 'amount', 'total']))
        const lineCents = pickField(row, ['line_total_cents'])
          ? parseNonNegInt(pickField(row, ['line_total_cents']), qty * unitCents)
          : qty * unitCents
        const desc = pickField(row, ['item_description', 'description', 'memo', 'title']) || 'Migrated Item'
        const rawStatus = pickField(row, ['status']).toLowerCase()
        const status: MigrationQuoteInput['status'] =
          rawStatus === 'signed' || rawStatus === 'accepted' || rawStatus === 'approved'
            ? 'signed'
            : rawStatus === 'sent'
              ? 'sent'
              : rawStatus === 'declined'
                ? 'declined'
                : rawStatus === 'expired'
                  ? 'expired'
                  : 'draft'

        const existing = grouped.get(quoteNum)
        if (existing) {
          existing.items.push({ description: desc, quantity: qty, unit_price_cents: unitCents, line_total_cents: lineCents })
          existing.subtotal_cents += lineCents
          existing.total_cents = existing.subtotal_cents + existing.tax_cents
        } else {
          const taxCents = parseMoneyToCents(pickField(row, ['tax', 'tax_amount']))
          grouped.set(quoteNum, {
            quote_number: quoteNum,
            title: pickField(row, ['title', 'subject', 'memo']) || `Quote ${quoteNum}`,
            customer_name: customerName,
            customer_email: pickField(row, ['customer_email', 'client_email', 'email']) || null,
            subtotal_cents: lineCents,
            tax_bps: 0,
            tax_cents: Math.max(0, taxCents),
            total_cents: lineCents + Math.max(0, taxCents),
            status,
            valid_until: parseFlexibleDateToIso(pickField(row, ['valid_until', 'due_date', 'expiration_date'])),
            notes: pickField(row, ['notes']) || null,
            items: [{ description: desc, quantity: qty, unit_price_cents: unitCents, line_total_cents: lineCents }],
          })
        }
      }
      payload.quotes.push(...grouped.values())
    } else if (kind === 'jobs') {
      for (const row of rows) {
        const title = pickField(row, ['title', 'job_name', 'job_title', 'subject', 'description'])
        if (!title) continue
        const rawStatus = pickField(row, ['status']).toLowerCase()
        const status: MigrationJobInput['status'] =
          rawStatus === 'completed' || rawStatus === 'closed'
            ? 'completed'
            : rawStatus === 'scheduled'
              ? 'scheduled'
              : rawStatus === 'in_progress' || rawStatus === 'active'
                ? 'in_progress'
                : rawStatus === 'approved'
                  ? 'approved'
                  : rawStatus === 'quoted'
                    ? 'quoted'
                    : rawStatus === 'cancelled'
                      ? 'cancelled'
                      : 'draft'
        const rawPriority = pickField(row, ['priority']).toLowerCase()
        const priority: MigrationJobInput['priority'] =
          rawPriority === 'urgent' || rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'normal'
        const laborCents = pickField(row, ['labor_total_cents'])
          ? parseNonNegInt(pickField(row, ['labor_total_cents']), 0)
          : parseMoneyToCents(pickField(row, ['labor_total', 'amount', 'total']))
        payload.jobs.push({
          title,
          customer_name: pickField(row, ['customer_name', 'customer', 'client_name', 'name']) || 'Customer',
          status,
          priority,
          labor_total_cents: Math.max(0, laborCents),
          notes: pickField(row, ['notes', 'memo']) || null,
          checklist: [],
        })
      }
    } else if (kind === 'purchase_orders') {
      const grouped = new Map<string, MigrationPurchaseOrderInput>()
      for (const row of rows) {
        const poNumber = pickField(row, ['po_number', 'num', 'reference', 'order_number']) || `PO-${grouped.size + 1}`
        const vendorName = pickField(row, ['vendor_name', 'vendor', 'supplier', 'name']) || 'Vendor'
        const sku = pickField(row, ['sku', 'item_code', 'part_number']) || 'MISC-ITEM'
        const qty = parsePositiveInt(pickField(row, ['ordered_qty', 'quantity', 'qty']), 1)
        const receivedQty = parseNonNegInt(pickField(row, ['received_qty']), 0)
        const unitCostCents = pickField(row, ['unit_cost_cents'])
          ? parseNonNegInt(pickField(row, ['unit_cost_cents']), 0)
          : parseMoneyToCents(pickField(row, ['unit_cost', 'cost', 'rate', 'amount']))
        const lineCents = qty * unitCostCents
        const rawStatus = pickField(row, ['status']).toLowerCase()
        const status: MigrationPurchaseOrderInput['status'] =
          rawStatus === 'received'
            ? 'received'
            : rawStatus === 'partially_received'
              ? 'partially_received'
              : rawStatus === 'closed'
                ? 'closed'
                : rawStatus === 'draft'
                  ? 'draft'
                  : 'sent'

        const existing = grouped.get(poNumber)
        if (existing) {
          existing.items.push({
            sku,
            description: pickField(row, ['description', 'item_name']) || sku,
            ordered_qty: qty,
            received_qty: receivedQty,
            unit_cost_cents: unitCostCents,
            line_total_cents: lineCents,
          })
          existing.total_cents += lineCents
        } else {
          grouped.set(poNumber, {
            po_number: poNumber,
            vendor_name: vendorName,
            status,
            total_cents: lineCents,
            expected_date: parseFlexibleDateToIso(pickField(row, ['expected_date', 'due_date'])),
            notes: pickField(row, ['notes', 'memo']) || null,
            items: [
              {
                sku,
                description: pickField(row, ['description', 'item_name']) || sku,
                ordered_qty: qty,
                received_qty: receivedQty,
                unit_cost_cents: unitCostCents,
                line_total_cents: lineCents,
              },
            ],
          })
        }
      }
      payload.purchase_orders.push(...grouped.values())
    } else if (kind === 'invoices') {
      const grouped = new Map<string, MigrationInvoiceInput>()
      for (const row of rows) {
        const invNum = pickField(row, ['invoice_number', 'num', 'reference', 'external_id']) || `INV-${grouped.size + 1}`
        const customerName = pickField(row, ['customer_name', 'customer', 'client_name', 'name']) || 'Customer'
        const qty = parsePositiveInt(pickField(row, ['quantity', 'qty']), 1)
        const taxCents = Math.max(
          0,
          parseMoneyToCents(pickField(row, ['tax', 'tax_amount', 'tax_cents'])),
        )
        const explicitUnitCents = pickField(row, ['unit_price_cents'])
        const explicitUnit = pickField(row, ['unit_price', 'rate', 'amount'])
        const grandRaw = pickField(row, ['invoice_total', 'grand_total'])
        const usingGrandTotal = !explicitUnitCents && !explicitUnit && grandRaw !== ''
        const unitCents = explicitUnitCents
          ? parseNonNegInt(explicitUnitCents, 0)
          : explicitUnit
            ? parseMoneyToCents(explicitUnit)
            : usingGrandTotal
              ? Math.max(0, parseMoneyToCents(grandRaw) - taxCents)
              : parseMoneyToCents(pickField(row, ['total']))
        const pricedQty = usingGrandTotal ? 1 : qty
        const lineCents = pricedQty * unitCents
        const rawStatus = pickField(row, ['status']).toLowerCase()
        const status: MigrationInvoiceInput['status'] =
          rawStatus === 'paid'
            ? 'paid'
            : rawStatus === 'overdue' || rawStatus === 'past_due'
              ? 'overdue'
              : rawStatus === 'draft'
                ? 'draft'
                : rawStatus === 'void'
                  ? 'void'
                  : 'sent'

        const existing = grouped.get(invNum)
        if (existing) {
          existing.items.push({
            description: pickField(row, ['item_description', 'description', 'memo']) || 'Line Item',
            quantity: pricedQty,
            unit_price_cents: unitCents,
            line_total_cents: lineCents,
          })
          existing.subtotal_cents += lineCents
          existing.total_cents = existing.subtotal_cents + existing.tax_cents
          if (status === 'paid') existing.amount_paid_cents = existing.total_cents
        } else {
          const totalCents = lineCents + taxCents
          const paidRaw = pickField(row, ['amount_paid', 'amount_paid_cents'])
          const amountPaidCents =
            status === 'paid'
              ? totalCents
              : paidRaw
                ? Math.min(totalCents, Math.max(0, paidRaw.includes('.') ? parseMoneyToCents(paidRaw) : parseNonNegInt(paidRaw, 0)))
                : 0
          grouped.set(invNum, {
            invoice_number: invNum,
            title: pickField(row, ['title', 'memo', 'description']) || `Invoice ${invNum}`,
            customer_name: customerName,
            customer_email: pickField(row, ['customer_email', 'client_email', 'email']) || null,
            subtotal_cents: lineCents,
            tax_bps: 0,
            tax_cents: taxCents,
            total_cents: totalCents,
            amount_paid_cents: amountPaidCents,
            due_date: parseFlexibleDateToIso(pickField(row, ['due_date', 'issued_at', 'invoice_date', 'date'])) ?? '2026-12-31',
            status,
            items: [
              {
                description: pickField(row, ['item_description', 'description', 'memo']) || 'Invoice Item',
                quantity: pricedQty,
                unit_price_cents: unitCents,
                line_total_cents: lineCents,
              },
            ],
          })
        }
      }
      payload.invoices.push(...grouped.values())
    } else if (kind === 'vendor_bills') {
      for (const row of rows) {
        const vendorName = pickField(row, ['vendor_name', 'vendor', 'supplier', 'name']) || 'Vendor'
        const invNum = pickField(row, ['invoice_number', 'bill_number', 'num', 'reference']) || `BILL-${payload.vendor_bills.length + 1}`
        const subtotalCents = Math.max(0, parseMoneyToCents(pickField(row, ['subtotal', 'amount', 'total'])))
        const taxCents = Math.max(0, parseMoneyToCents(pickField(row, ['tax'])))
        const totalCents = Math.max(subtotalCents + taxCents, parseMoneyToCents(pickField(row, ['total', 'amount'])))
        const rawStatus = pickField(row, ['match_status', 'status']).toLowerCase()
        const matchStatus: MigrationVendorBillInput['match_status'] =
          rawStatus === 'paid'
            ? 'paid'
            : rawStatus === 'matched_clean' || rawStatus === 'matched'
              ? 'matched_clean'
              : rawStatus === 'disputed'
                ? 'disputed'
                : 'unmatched'
        payload.vendor_bills.push({
          vendor_name: vendorName,
          invoice_number: invNum,
          po_number: pickField(row, ['po_number', 'po_ref']) || null,
          subtotal_cents: subtotalCents || totalCents,
          tax_cents: taxCents,
          total_cents: totalCents,
          due_date: parseFlexibleDateToIso(pickField(row, ['due_date', 'issued_at', 'invoice_date', 'date'])) ?? '2026-12-31',
          match_status: matchStatus,
          discrepancy_summary: null,
          items_json: [],
        })
      }
    } else if (kind === 'ledger_entries') {
      for (const row of rows) {
        const rawType = pickField(row, ['entry_type', 'type']).toLowerCase()
        const entryType: MigrationLedgerEntryInput['entry_type'] =
          rawType === 'revenue' || rawType === 'income'
            ? 'revenue'
            : rawType === 'cogs'
              ? 'cogs'
              : rawType === 'ap_scheduled'
                ? 'ap_scheduled'
                : 'expense'
        const amountCents = pickField(row, ['amount_cents'])
          ? parseNonNegInt(pickField(row, ['amount_cents']), 0)
          : Math.abs(parseMoneyToCents(pickField(row, ['amount', 'total'])))
        payload.ledger_entries.push({
          entry_type: entryType,
          category: pickField(row, ['category', 'account']) || 'General',
          description: pickField(row, ['description', 'memo', 'name']) || 'Imported Entry',
          amount_cents: amountCents,
          occurred_on: parseFlexibleDateToIso(pickField(row, ['occurred_on', 'date'])) ?? '2026-12-01',
          source_ref: pickField(row, ['source_ref', 'reference', 'num']) || null,
        })
      }
    } else if (kind === 'bank_transactions') {
      for (const row of rows) {
        const rawAmount = parseMoneyToCents(pickField(row, ['amount', 'total']))
        const rawDir = pickField(row, ['direction', 'type']).toLowerCase()
        const direction: MigrationBankTxInput['direction'] =
          rawDir === 'inflow' || rawDir === 'credit' || rawDir === 'deposit' || rawAmount > 0 && rawDir === '' && pickField(row, ['credit']) !== ''
            ? 'inflow'
            : 'outflow'
        payload.bank_transactions.push({
          source: 'bank_csv',
          posted_date: parseFlexibleDateToIso(pickField(row, ['posted_date', 'date'])) ?? '2026-12-01',
          merchant_name: pickField(row, ['merchant_name', 'description', 'payee', 'name']) || 'Bank Item',
          amount_cents: Math.abs(rawAmount),
          direction,
          status: 'unmatched',
          proof_summary: 'Imported via Universal Migration Center',
        })
      }
    } else if (kind === 'workflows') {
      for (const row of rows) {
        const name = pickField(row, ['name', 'title', 'workflow_name'])
        if (!name) continue
        payload.workflows.push({
          name,
          description: pickField(row, ['description', 'notes']) || null,
          enabled: pickField(row, ['enabled']).toLowerCase() === 'true',
          mode: 'approval',
          trigger_type: 'manual',
          trigger_config: {},
          conditions: [],
          actions: [],
        })
      }
    } else if (kind === 'sops') {
      for (const row of rows) {
        const title = pickField(row, ['title', 'name'])
        if (!title) continue
        const stepsRaw = pickField(row, ['steps', 'checklist'])
        payload.sops.push({
          module_key: pickField(row, ['module_key', 'module', 'department']) || 'operations',
          title,
          trigger_event: pickField(row, ['trigger_event', 'trigger']) || 'Manual trigger',
          steps: stepsRaw ? stepsRaw.split(/[|;\n]+/).map(s => s.trim()).filter(Boolean) : [],
        })
      }
    } else if (kind === 'compliance_vault') {
      for (const row of rows) {
        const title = pickField(row, ['title', 'name', 'contract_name'])
        if (!title) continue
        const rawType = pickField(row, ['doc_type', 'type']).toLowerCase()
        const docType: MigrationVaultItemInput['doc_type'] =
          rawType === 'coi' || rawType === 'license' || rawType === 'saas_renewal' || rawType === 'lease'
            ? rawType
            : 'contract'
        payload.compliance_vault.push({
          doc_type: docType,
          title,
          counterparty: pickField(row, ['counterparty', 'vendor', 'provider']) || 'Counterparty',
          expires_on: parseFlexibleDateToIso(pickField(row, ['expires_on', 'expiration_date', 'due_date'])) ?? '2027-12-31',
          notice_window_days: parseNonNegInt(pickField(row, ['notice_window_days', 'notice_days']), 45),
          annual_value_cents: Math.max(0, parseMoneyToCents(pickField(row, ['annual_value', 'annual_value_cents', 'amount']))),
          status: 'active',
          notes: pickField(row, ['notes']) || null,
        })
      }
    } else if (kind === 'mixed_transactions') {
      for (const row of rows) {
        const txType = pickField(row, ['transaction_type', 'type', 'reporting_category', 'record_type']).toLowerCase()
        const ref = pickField(row, ['num', 'reference', 'reference_no', 'charge_id']) || `REF-${payload.ledger_entries.length + 1}`
        const counterparty = pickField(row, ['name', 'customer_vendor', 'customer', 'vendor', 'customer_email']) || 'Counterparty'
        const memo = pickField(row, ['memo_description', 'description', 'memo', 'title']) || ref
        const statusRaw = pickField(row, ['status']).toLowerCase()
        const dateIso = parseFlexibleDateToIso(pickField(row, ['date', 'created_utc'])) ?? '2026-12-01'
        const dueIso = parseFlexibleDateToIso(pickField(row, ['due_date'])) ?? dateIso
        const amountCents = Math.abs(parseMoneyToCents(pickField(row, ['amount', 'total', 'gross'])))
        const openBalRaw = pickField(row, ['open_balance', 'balance_due'])
        const openBalanceCents = openBalRaw ? Math.max(0, parseMoneyToCents(openBalRaw)) : amountCents

        if (txType.includes('estimate') || txType.includes('quote') || txType.includes('sales order')) {
          payload.quotes.push({
            quote_number: ref,
            title: memo,
            customer_name: counterparty,
            customer_email: pickField(row, ['customer_email', 'client_email', 'email']) || null,
            subtotal_cents: amountCents,
            tax_bps: 0,
            tax_cents: 0,
            total_cents: amountCents,
            status: statusRaw === 'accepted' || statusRaw === 'approved' || statusRaw === 'signed' ? 'signed' : 'sent',
            valid_until: dueIso,
            notes: memo,
            items: [{ description: memo, quantity: 1, unit_price_cents: amountCents, line_total_cents: amountCents }],
          })
        } else if (txType.includes('purchase order') || txType === 'po') {
          payload.purchase_orders.push({
            po_number: ref,
            vendor_name: counterparty,
            status: statusRaw === 'received' ? 'received' : 'sent',
            total_cents: amountCents,
            expected_date: dueIso,
            notes: memo,
            items: [{ sku: 'MIG-PO-ITEM', description: memo, ordered_qty: 1, received_qty: 0, unit_cost_cents: amountCents, line_total_cents: amountCents }],
          })
        } else if (txType.includes('bill')) {
          payload.vendor_bills.push({
            vendor_name: counterparty,
            invoice_number: ref,
            po_number: null,
            subtotal_cents: amountCents,
            tax_cents: 0,
            total_cents: amountCents,
            due_date: dueIso,
            match_status: statusRaw === 'paid' ? 'paid' : 'unmatched',
            discrepancy_summary: null,
            items_json: [],
          })
        } else if (txType.includes('invoice')) {
          const isPaid = statusRaw === 'paid' || openBalanceCents === 0
          const isOverdue = !isPaid && (statusRaw === 'overdue' || statusRaw === 'past_due')
          payload.invoices.push({
            invoice_number: ref,
            title: memo,
            customer_name: counterparty,
            customer_email: pickField(row, ['customer_email', 'client_email', 'email']) || null,
            subtotal_cents: amountCents,
            tax_bps: 0,
            tax_cents: 0,
            total_cents: amountCents,
            amount_paid_cents: isPaid ? amountCents : Math.max(0, amountCents - openBalanceCents),
            due_date: dueIso,
            status: isPaid ? 'paid' : isOverdue ? 'overdue' : 'sent',
            items: [{ description: memo, quantity: 1, unit_price_cents: amountCents, line_total_cents: amountCents }],
          })
        } else {
          const isInflow = txType.includes('deposit') || txType.includes('payment') || txType.includes('charge') || txType.includes('income')
          payload.ledger_entries.push({
            entry_type: isInflow ? 'revenue' : 'expense',
            category: txType || 'General',
            description: `${counterparty} — ${memo}`,
            amount_cents: amountCents,
            occurred_on: dateIso,
            source_ref: ref,
          })
          if (isInflow && counterparty.includes('@')) {
            const split = splitFullName(counterparty.split('@')[0])
            payload.customers.push({
              external_id: null,
              first_name: split.first_name,
              last_name: split.last_name,
              email: counterparty,
              phone: null,
              notes: 'Auto-extracted from Stripe/Deposit row',
            })
          } else if (!isInflow) {
            payload.vendors.push({
              external_id: null,
              name: counterparty,
              contact_name: null,
              email: null,
              phone: null,
              payment_terms: null,
              account_number: null,
              notes: 'Auto-extracted from Expense row',
            })
          }
        }
      }
    }
  }

  // Deduplication & Cross-Module Auto-Linking
  let deduplicatedCount = 0
  let autoLinkedCustomers = 0
  let autoLinkedVendors = 0

  const customerMap = new Map<string, MigrationCustomerInput>()
  const customerNameSet = new Set<string>()
  for (const c of payload.customers) {
    const nameKey = normalizeKey(`${c.first_name} ${c.last_name ?? ''}`)
    const primaryKey = c.email ? c.email.toLowerCase() : nameKey
    if (!primaryKey) continue
    if (customerMap.has(primaryKey) || (nameKey && customerNameSet.has(nameKey))) {
      deduplicatedCount += 1
    } else {
      customerMap.set(primaryKey, c)
      if (nameKey) customerNameSet.add(nameKey)
    }
  }
  const ensureCustomer = (name: string, email: string | null) => {
    const nameKey = normalizeKey(name)
    const primaryKey = email ? email.toLowerCase() : nameKey
    if (!primaryKey || customerMap.has(primaryKey) || (nameKey && customerNameSet.has(nameKey))) {
      return
    }
    const split = splitFullName(name)
    customerMap.set(primaryKey, {
      external_id: null,
      first_name: split.first_name,
      last_name: split.last_name,
      email,
      phone: null,
      notes: 'Auto-created from linked Quote/Job/Invoice',
    })
    if (nameKey) customerNameSet.add(nameKey)
    autoLinkedCustomers += 1
  }
  for (const q of payload.quotes) ensureCustomer(q.customer_name, q.customer_email)
  for (const j of payload.jobs) ensureCustomer(j.customer_name, null)
  for (const inv of payload.invoices) ensureCustomer(inv.customer_name, inv.customer_email)
  payload.customers = Array.from(customerMap.values())

  const vendorMap = new Map<string, MigrationVendorInput>()
  for (const v of payload.vendors) {
    const key = normalizeKey(v.name)
    if (!key) continue
    if (vendorMap.has(key)) {
      deduplicatedCount += 1
    } else {
      vendorMap.set(key, v)
    }
  }
  const ensureVendor = (name: string | null) => {
    if (!name) return
    const key = normalizeKey(name)
    if (!key || vendorMap.has(key)) return
    vendorMap.set(key, {
      external_id: null,
      name: name.trim(),
      contact_name: null,
      email: null,
      phone: null,
      payment_terms: null,
      account_number: null,
      notes: 'Auto-created from linked Inventory/PO/Bill',
    })
    autoLinkedVendors += 1
  }
  for (const inv of payload.inventory) ensureVendor(inv.supplier)
  for (const po of payload.purchase_orders) ensureVendor(po.vendor_name)
  for (const bill of payload.vendor_bills) ensureVendor(bill.vendor_name)
  payload.vendors = Array.from(vendorMap.values())

  const skuMap = new Map<string, MigrationInventoryInput>()
  for (const item of payload.inventory) {
    const key = item.sku.trim().toLowerCase()
    if (skuMap.has(key)) {
      deduplicatedCount += 1
    } else {
      skuMap.set(key, item)
    }
  }
  payload.inventory = Array.from(skuMap.values())

  // Deterministic Integer-Cent Verification
  const quotesTotalCents = payload.quotes.reduce((sum, q) => sum + q.total_cents, 0)
  const invoicesArTotalCents = payload.invoices.reduce((sum, i) => sum + i.total_cents, 0)
  const invoicesOpenArCents = payload.invoices.reduce(
    (sum, i) => sum + (i.status === 'void' ? 0 : Math.max(0, i.total_cents - i.amount_paid_cents)),
    0,
  )
  const posTotalCents = payload.purchase_orders.reduce((sum, p) => sum + p.total_cents, 0)
  const billsApTotalCents = payload.vendor_bills.reduce((sum, b) => sum + b.total_cents, 0)
  const inventoryValCents = payload.inventory.reduce((sum, i) => sum + i.on_hand_qty * i.unit_cost_cents, 0)
  const ledgerNetCents = payload.ledger_entries.reduce(
    (sum, l) => sum + (l.entry_type === 'revenue' ? l.amount_cents : -l.amount_cents),
    0,
  )
  const vaultAnnualCents = payload.compliance_vault.reduce((sum, v) => sum + v.annual_value_cents, 0)

  const totalRecords =
    payload.customers.length +
    payload.vendors.length +
    payload.inventory.length +
    payload.quotes.length +
    payload.jobs.length +
    payload.purchase_orders.length +
    payload.invoices.length +
    payload.vendor_bills.length +
    payload.ledger_entries.length +
    payload.bank_transactions.length +
    payload.workflows.length +
    payload.sops.length +
    payload.compliance_vault.length

  if (totalRecords === 0) {
    errors.push('No importable records were detected in the uploaded files.')
  }

  for (const v of [
    quotesTotalCents,
    invoicesArTotalCents,
    invoicesOpenArCents,
    posTotalCents,
    billsApTotalCents,
    inventoryValCents,
    ledgerNetCents,
    vaultAnnualCents,
  ]) {
    if (!Number.isSafeInteger(v)) {
      errors.push('Calculated integer-cent total exceeded safe integer range.')
    }
  }

  const resolvedSource: MigrationSourceSystem =
    options?.sourceSystem ??
    (detectedSources.size === 1 ? Array.from(detectedSources)[0] : detectedSources.size > 1 ? 'mixed' : 'spreadsheet')

  return {
    source_system: resolvedSource,
    file_manifest: manifest,
    payload,
    validation: {
      cent_verified: errors.length === 0,
      errors,
      warnings,
      deduplicated_count: deduplicatedCount,
      auto_linked_customers: autoLinkedCustomers,
      auto_linked_vendors: autoLinkedVendors,
      total_records: totalRecords,
      financial_totals_cents: {
        quotes_total_cents: quotesTotalCents,
        invoices_ar_total_cents: invoicesArTotalCents,
        invoices_open_ar_cents: invoicesOpenArCents,
        purchase_orders_total_cents: posTotalCents,
        vendor_bills_ap_total_cents: billsApTotalCents,
        inventory_valuation_cents: inventoryValCents,
        ledger_net_cents: ledgerNetCents,
        vault_annual_value_cents: vaultAnnualCents,
      },
    },
  }
}

export function buildMigrationBundleFromShadowCsv(
  csvText: string,
  fileName = 'shadow_export.csv',
): MigrationNormalizedBundle {
  return analyzeMigrationFiles(
    [
      {
        id: 'shadow-handoff-1',
        file_name: fileName,
        content: csvText,
        override_kind: 'mixed_transactions',
      },
    ],
    { sourceSystem: 'shadow_promotion' },
  )
}

export function getCsvTemplateForEntity(kind: MigrationEntityKind): string {
  switch (kind) {
    case 'customers':
      return 'first_name,last_name,email,phone,notes\nHannah,Mercer,hannah@mercerdental.example,(555) 390-1120,VIP dental clinic'
    case 'vendors':
      return 'name,contact_name,email,phone,payment_terms,account_number\nMidwest Supply Wholesale,Dana Cole,orders@midwestsupply.example,(555) 210-8840,Net 30,ACCT-9921'
    case 'inventory':
      return 'sku,name,category,supplier,location,unit_cost,unit_price,on_hand_qty,reorder_point_qty,reorder_qty\nCAP-35-5,Dual Run Capacitor 35/5 MFD,Electrical,Midwest Supply Wholesale,Truck Bin B-4,$18.50,$54.00,14,8,24'
    case 'quotes':
      return 'quote_number,title,customer_name,customer_email,status,description,quantity,unit_price,valid_until\nQTE-401,RTU Retrofit,Harborview Medical,ap@harborview.example,sent,3-Ton Rooftop Unit Swap,1,$1850.00,2026-12-30'
    case 'jobs':
      return 'title,customer_name,status,priority,labor_total,notes\nQuarterly PM Visit,Mercer Family Dental,scheduled,high,$450.00,Check belt tension'
    case 'purchase_orders':
      return 'po_number,vendor_name,status,sku,description,ordered_qty,unit_cost,expected_date\nPO-8801,Midwest Supply Wholesale,sent,CAP-35-5,Dual Run Capacitor 35/5 MFD,24,$18.50,2026-12-15'
    case 'invoices':
      return 'invoice_number,title,customer_name,customer_email,status,description,quantity,unit_price,amount_paid,due_date\nINV-9101,Coil Replacement,Oak Street Bakery,billing@oakstreet.example,sent,Walk-in condenser coil,1,$920.00,$0.00,2026-12-20'
    case 'vendor_bills':
      return 'vendor_name,invoice_number,po_number,subtotal,tax,total,due_date,match_status\nMidwest Supply Wholesale,BILL-551,PO-8801,$444.00,$0.00,$444.00,2026-12-25,unmatched'
    case 'ledger_entries':
      return 'entry_type,category,description,amount,occurred_on,source_ref\nexpense,Software,CloudDispatch Pro seat license,$245.00,2026-11-01,SUB-1101'
    case 'bank_transactions':
      return 'posted_date,merchant_name,amount,direction\n2026-11-15,Appalachian Power,$312.40,outflow'
    default:
      return 'title,module_key,trigger_event,steps\nMorning Dispatch Check,dispatch,07:00 daily,Inspect trucks | Verify PO receipts'
  }
}

export function loadSampleFullBusinessMigrationPack(): MigrationFileInput[] {
  return [
    {
      id: 'sample-1',
      file_name: 'qbo_customers.csv',
      content: [
        'first_name,last_name,email,phone,notes',
        'Hannah,Mercer,hannah@mercerdental.example,(555) 390-1120,Multi-site dental group',
        'Grant,Calloway,gcalloway@oakstreetbakery.example,(555) 390-4418,Commercial refrigeration client',
        'Elena,Vance,ap@harborviewmed.example,(555) 480-9001,Medical suites net-15',
      ].join('\n'),
    },
    {
      id: 'sample-2',
      file_name: 'qbo_vendors.csv',
      content: [
        'name,contact_name,email,phone,payment_terms,account_number',
        'Midwest Supply Wholesale,Dana Cole,orders@midwestsupply.example,(555) 210-8840,Net 30,MWS-4421',
        'Apex Mechanical Supply,Carl Reeves,ar@apexmech.example,(555) 610-3320,Net 15,APX-109',
      ].join('\n'),
    },
    {
      id: 'sample-3',
      file_name: 'inventory_catalog.csv',
      content: [
        'sku,name,category,supplier,location,unit_cost,unit_price,on_hand_qty,reorder_point_qty,reorder_qty',
        'CAP-35-5,Dual Run Capacitor 35/5 MFD,Electrical,Midwest Supply Wholesale,Truck Bin B-4,$18.50,$54.00,20,8,24',
        'REF-410A,R-410A Refrigerant 25lb,Refrigerants,Apex Mechanical Supply,Cage A-1,$168.00,$295.00,6,4,8',
      ].join('\n'),
    },
    {
      id: 'sample-4',
      file_name: 'sales_quotes.csv',
      content: [
        'quote_number,title,customer_name,customer_email,status,description,quantity,unit_price,valid_until',
        'QTE-2041,Rooftop Chiller Retrofit,Elena Vance,ap@harborviewmed.example,sent,3-Ton Chiller Retrofit,1,$1850.00,2026-12-28',
      ].join('\n'),
    },
    {
      id: 'sample-5',
      file_name: 'work_orders_jobs.csv',
      content: [
        'title,customer_name,status,priority,labor_total,notes',
        'Quarterly RTU Maintenance,Hannah Mercer,scheduled,high,$450.00,Replace belts and test static pressure',
      ].join('\n'),
    },
    {
      id: 'sample-6',
      file_name: 'purchase_orders.csv',
      content: [
        'po_number,vendor_name,status,sku,description,ordered_qty,unit_cost,expected_date',
        'PO-2026-104,Midwest Supply Wholesale,sent,CAP-35-5,Dual Run Capacitor 35/5 MFD,24,$18.50,2026-12-15',
      ].join('\n'),
    },
    {
      id: 'sample-7',
      file_name: 'ar_invoices.csv',
      content: [
        'invoice_number,title,customer_name,customer_email,status,description,quantity,unit_price,amount_paid,due_date',
        'INV-3188,Quarterly RTU + Belt Kit,Hannah Mercer,hannah@mercerdental.example,overdue,RTU service + belt kit,1,$1620.00,$0.00,2026-10-18',
        'INV-3150,Condenser Coil Swap,Grant Calloway,gcalloway@oakstreetbakery.example,paid,Walk-in condenser coil,1,$920.00,$920.00,2026-11-13',
      ].join('\n'),
    },
    {
      id: 'sample-8',
      file_name: 'ap_bills_and_bank.csv',
      content: [
        'vendor_name,invoice_number,po_number,subtotal,tax,total,due_date,match_status',
        'Midwest Supply Wholesale,BILL-901,PO-2026-104,$444.00,$0.00,$444.00,2026-12-20,unmatched',
      ].join('\n'),
    },
    {
      id: 'sample-9',
      file_name: 'workflows_ledger_and_vault.json',
      content: JSON.stringify(
        {
          ledger_entries: [
            {
              entry_type: 'expense',
              category: 'Software',
              description: 'CloudDispatch Pro GPS Seat License',
              amount_cents: 24500,
              occurred_on: '2026-11-01',
              source_ref: 'SUB-1101',
            },
          ],
          bank_transactions: [
            {
              source: 'bank_csv',
              posted_date: '2026-11-15',
              merchant_name: 'Appalachian Power',
              amount_cents: 31240,
              direction: 'outflow',
              status: 'unmatched',
              proof_summary: 'Imported bank feed line',
            },
          ],
          workflows: [
            {
              name: 'Auto-Draft Overdue AR Follow-Up',
              description: 'Stage polite reminder when invoice is 7 days past due',
              enabled: false,
              mode: 'approval',
              trigger_type: 'record_due',
              trigger_config: { days_overdue: 7 },
              conditions: [{ field: 'status', op: 'eq', value: 'overdue' }],
              actions: [{ type: 'stage_ar_reminder' }],
            },
          ],
          compliance_vault: [
            {
              doc_type: 'coi',
              title: 'General Liability COI 2027',
              counterparty: 'Travelers Commercial',
              expires_on: '2027-06-30',
              notice_window_days: 45,
              annual_value_cents: 420000,
              status: 'active',
              notes: 'Migrated from legacy compliance folder',
            },
          ],
        },
        null,
        2,
      ),
    },
    {
      id: 'sample-10',
      file_name: 'field_dispatch_sop.md',
      content: [
        '# Loading Dock & Truck Restock SOP',
        'Module: inventory',
        'Trigger: When packing slip arrives at shop bay',
        '1. Snap packing slip photo in Snap & Route.',
        '2. Verify SKU counts against open Purchase Order.',
        '3. Commit receiving delta to update truck bin stock.',
      ].join('\n'),
    },
  ]
}
