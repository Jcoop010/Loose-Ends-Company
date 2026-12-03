import assert from 'node:assert/strict'
import { createHmac, webcrypto } from 'node:crypto'
import test from 'node:test'
import { loadSrcModule } from './helpers/load-src-module.mjs'

const { moneyStringToCents, parseIntakeDate } = loadSrcModule('src/lib/intake/canonical.ts')
const { parseIntakeSource, parseIntakeText, detectDelimiter } = loadSrcModule('src/lib/intake/batchFormats.ts')
const { mapIntakeSources } = loadSrcModule('src/lib/intake/schemaMap.ts')
const { buildMergePreview, commitMergePreview, rollbackMergeCommit, migrationBundleForRecords } = loadSrcModule('src/lib/intake/mergeEngine.ts')
const { resolveIngestRoute } = loadSrcModule('src/lib/intake/ingestPolicy.ts')
const { handleIngestRecordsRequest, handleIngestWebhookRequest } = loadSrcModule('src/lib/intake/ingestHttp.ts')
const { rollupJobCost } = loadSrcModule('src/lib/jobs/jobCostRollup.ts')
const { detectExceptions } = loadSrcModule('src/lib/jobs/exceptionRadar.ts')
const {
  executePlaybook,
  previewChangeOrder,
  previewDraftInvoice,
  previewDuplicateBill,
  previewMatchPayment,
  previewShortShip,
  undoPlaybook,
} = loadSrcModule('src/lib/jobs/reconcilePlaybooks.ts')
const { extractSmartDocument } = loadSrcModule('src/lib/documents/smartDocumentRoute.ts')
const { issueScopedMagicLink, previewScopedMagicLink, redeemScopedMagicLink } = loadSrcModule('src/lib/portal/scopedMagicLink.ts')
const { buildIntentPreview } = loadSrcModule('src/lib/command/intentPreview.ts')
const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')

test('currency strings become integer cents', () => {
  assert.equal(moneyStringToCents('$1,250.00'), 125000)
  assert.equal(moneyStringToCents('($450.00)'), -45000)
  assert.equal(moneyStringToCents('1250'), 125000)
})

test('day-first dates are read when the day is greater than 12', () => {
  assert.equal(parseIntakeDate('13/01/2026').iso, '2026-01-13')
  assert.equal(parseIntakeDate('2026/03/09').iso, '2026-03-09')
})

test('unfamiliar columns stay in source_metadata and money is cents', async () => {
  const parsed = parseIntakeText('accounts.csv', 'company_name,invoice_total,custom_territory\nSummit Mechanical,"$1,250.00",OH-4\n')
  const mapped = mapIntakeSources([parsed], { entityOverrides: { 'accounts.csv': 'invoice_ar' } })
  const record = mapped[0].records[0]
  assert.equal(record.amount_cents, 125000)
  assert.equal(record.source_metadata.unmapped.custom_territory, 'OH-4')
  assert.equal(record.fields.custom_territory, undefined)
})

test('semicolon files, xml, and stored xlsx all become rows', async () => {
  assert.equal(detectDelimiter('name;total\nAcme;10\n'), ';')
  const xml = parseIntakeText('feed.xml', '<records><record><customer_name>Summit</customer_name><invoice_total>($450.00)</invoice_total><custom_region>OH</custom_region></record></records>')
  assert.equal(xml.rows[0].invoice_total, '($450.00)')
  assert.equal(xml.rows[0].custom_region, 'OH')
  const sheet = `<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>customer_name</t></is></c><c r="B1" t="inlineStr"><is><t>invoice_total</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Summit</t></is></c><c r="B2" t="inlineStr"><is><t>1250</t></is></c></row></sheetData></worksheet>`
  const parsed = await parseIntakeSource({ fileName: 'book.xlsx', bytes: storedZip('xl/worksheets/sheet1.xml', sheet) })
  assert.equal(parsed.rows[0].customer_name, 'Summit')
  assert.equal(parsed.rows[0].invoice_total, '1250')
})

test('dedupe, conflict resolutions, balance quarantine, and undo restore the book', () => {
  const existing = [{
    id: 'acct-1',
    canonical_entity: 'company_account',
    external_id: 'ACME',
    email: 'ap@acme.example',
    phone: null,
    tax_id: '123456789',
    display_name: 'Acme Mechanical LLC',
    fields: { notes: 'Net 30' },
  }]
  const incomingCsv = parseIntakeText('companies.csv', 'external_id,company_name,phone,notes,custom_rep\nACME,Acme Mechanical,(555) 201-1000,Replacement note,J. Miller\n')
  const badInvoice = parseIntakeText('bad.csv', 'invoice_number,customer_name,subtotal,tax,invoice_total\nINV-9,Acme,10.00,0.00,25.00\n')
  const mapped = mapIntakeSources(
    [incomingCsv, badInvoice],
    { entityOverrides: { 'companies.csv': 'company_account', 'bad.csv': 'invoice_ar' } },
  )
  const records = mapped.flatMap(source => source.records)
  assert.equal(records[0].source_metadata.unmapped.custom_rep, 'J. Miller')
  const preview = buildMergePreview(records, existing)
  const company = preview.rows.find(row => row.record.canonical_entity === 'company_account')
  const invoice = preview.rows.find(row => row.record.canonical_entity === 'invoice_ar')
  assert.equal(company.match_reason, 'external_id')
  assert.equal(company.resolution, 'merge_fill_blanks')
  assert.equal(invoice.resolution, 'skip_quarantine')
  assert.equal(preview.balance_ok, true)
  assert.ok(preview.conflicts.some(conflict => conflict.field === 'notes'))

  const filled = commitMergePreview(existing, buildMergePreview(records, existing, { [company.record.record_key]: 'merge_fill_blanks' }))
  assert.equal(filled.book[0].fields.notes, 'Net 30')
  assert.equal(filled.book[0].phone, '5552011000')
  assert.equal(filled.book[0].source_metadata.unmapped.custom_rep, 'J. Miller')
  const restored = rollbackMergeCommit(filled.book, filled.receipt)
  assert.equal(restored.length, 1)
  assert.equal(restored[0].phone, null)
  assert.equal(restored[0].fields.notes, 'Net 30')
  assert.equal(restored[0].source_metadata, undefined)

  const overwritten = commitMergePreview(existing, buildMergePreview(records, existing, { [company.record.record_key]: 'overwrite_existing' }))
  assert.equal(overwritten.book[0].fields.notes, 'Replacement note')
  const separate = commitMergePreview(existing, buildMergePreview(records, existing, { [company.record.record_key]: 'create_separate' }))
  assert.equal(separate.book.length, 2)
  const skipped = commitMergePreview(existing, buildMergePreview(records, existing, { [company.record.record_key]: 'skip_quarantine' }))
  assert.equal(skipped.book.length, 1)
  assert.deepEqual(skipped.book[0].fields, existing[0].fields)
})

test('accepted rows become a cent-verified migration bundle', () => {
  const parsed = parseIntakeText('invoices.csv', 'invoice_number,customer_name,customer_email,description,quantity,unit_price,due_date\nINV-220,Summit Mechanical,ap@summit.example,Compressor,1,1250.00,2026-12-20\n')
  const records = mapIntakeSources([parsed], { entityOverrides: { 'invoices.csv': 'invoice_ar' } }).flatMap(source => source.records)
  const bundle = migrationBundleForRecords(records)
  assert.equal(bundle.validation.cent_verified, true)
  assert.equal(bundle.payload.invoices[0].total_cents, 125000)
})

test('ingest routes, idempotency, signature, and timestamp', async () => {
  assert.equal(resolveIngestRoute({ requestedMode: 'live', dial: 'observe', impactCents: 100, dollarCapCents: 50000 }).routed_mode, 'shadow')
  assert.equal(resolveIngestRoute({ requestedMode: 'live', dial: 'draft_and_approve', impactCents: 100, dollarCapCents: 50000 }).routed_mode, 'staged')
  assert.equal(resolveIngestRoute({ requestedMode: 'live', dial: 'full_auto', impactCents: 200000, dollarCapCents: 50000 }).routed_mode, 'staged')
  assert.equal(resolveIngestRoute({ requestedMode: 'live', dial: 'full_auto', impactCents: 1000, dollarCapCents: 50000 }).routed_mode, 'live')
  assert.equal(resolveIngestRoute({ requestedMode: 'shadow', dial: 'full_auto', impactCents: 1000, dollarCapCents: 50000 }).routed_mode, 'shadow')

  const token = `lei_${'ab'.repeat(20)}`
  const body = JSON.stringify({
    idempotency_key: 'evt-100',
    source_system: 'any-crm',
    mode: 'live',
    records: [{ entity_hint: 'invoice_ar', external_id: 'INV-1', data: { customer_name: 'Summit', invoice_total: '$1,250.00', custom_territory: 'OH-4' } }],
  })
  const admin = memoryAdmin('full_auto', 500000)
  const first = await postRecords(admin, token, body)
  assert.equal(first.status, 200)
  const accepted = await first.json()
  assert.equal(accepted.status, 'accepted')
  assert.equal(accepted.routed_mode, 'live')
  assert.equal(accepted.books_posted, false)
  assert.equal(accepted.records[0].amount_cents, 125000)
  assert.equal(accepted.records[0].source_metadata.unmapped.custom_territory, 'OH-4')
  const duplicate = await postRecords(admin, token, body)
  assert.equal((await duplicate.json()).status, 'duplicate')
  assert.equal(admin.commits.length, 1)
  const changed = body.replace('Summit', 'Other')
  const conflict = await postRecords(admin, token, changed)
  assert.equal(conflict.status, 409)

  const observed = memoryAdmin('observe', 500000)
  const held = await postRecords(observed, token, body.replace('evt-100', 'evt-101'))
  assert.equal((await held.json()).routed_mode, 'shadow')

  const now = 1_700_000_000_000
  const stale = await handleIngestRecordsRequest(new Request('https://example.invalid/api/v1/ingest/records', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      'x-looseends-signature': 'sha256=00',
      'x-looseends-timestamp': '10',
    },
    body,
  }), { supabaseUrl: 'https://example.invalid', serviceRoleKey: 'fixture', admin, nowMs: now })
  assert.equal(stale.status, 401)

  const sig = createHmac('sha256', token).update(body).digest('hex')
  const signed = await handleIngestWebhookRequest(new Request('https://example.invalid/api/v1/webhooks/ingest/jobber', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      'idempotency-key': 'hook-1',
      'x-looseends-signature': `sha256=${sig}`,
      'x-looseends-timestamp': String(Math.floor(now / 1000)),
    },
    body,
  }), { supabaseUrl: 'https://example.invalid', serviceRoleKey: 'fixture', admin: memoryAdmin('full_auto', 500000), nowMs: now, sourceSlug: 'jobber' })
  const signedBody = await signed.json()
  assert.equal(signed.status, 200)
  assert.equal(signedBody.status, 'accepted')
})

test('job margin excludes a billed purchase order and flags estimate and target', () => {
  const rollup = rollupJobCost('JOB-18', [
    { id: 'inv', job_id: 'JOB-18', kind: 'invoice_ar', status: 'sent', amount_cents: 100000, estimate_cents: 30000 },
    { id: 'po', job_id: 'JOB-18', kind: 'purchase_order', status: 'received', amount_cents: 40000, po_number: 'PO-18' },
    { id: 'bill', job_id: 'JOB-18', kind: 'bill_ap', status: 'open', amount_cents: 45000, po_number: 'PO-18' },
    { id: 'use', job_id: 'JOB-18', kind: 'inventory_consumption', status: 'posted', amount_cents: 5000 },
  ], 6000)
  assert.equal(rollup.revenue_cents, 100000)
  assert.equal(rollup.direct_cost_cents, 50000)
  assert.equal(rollup.gross_profit_cents, 50000)
  assert.equal(rollup.margin_bps, 5000)
  assert.equal(rollup.classic_margin_bps, 5000)
  assert.equal(rollup.below_target, true)
  assert.equal(rollup.over_estimate, true)
  assert.deepEqual(rollup.excluded_document_ids, ['inv', 'po'])
})

test('exception radar flags each requested condition', () => {
  const found = detectExceptions({
    as_of: '2026-12-03',
    work_orders: [{ id: 'wo', job_id: 'JOB-1', status: 'completed', completed_on: '2026-11-01', customer_name: 'Summit', unbilled_cents: 9000 }],
    invoices: [{ id: 'ar', invoice_number: 'INV-1', customer_name: 'Summit', due_date: '2026-11-01', open_cents: 9000, status: 'sent' }],
    vendor_charges: [
      { id: 'a', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-20', reference: 'B-1' },
      { id: 'b', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-22', reference: 'B-2' },
    ],
    prices: [
      { vendor_name: 'Midwest Supply', sku: 'CAP', unit_cost_cents: 1000, observed_on: '2026-10-01' },
      { vendor_name: 'Midwest Supply', sku: 'CAP', unit_cost_cents: 1200, observed_on: '2026-12-01' },
    ],
    purchase_orders: [
      { id: 'short', po_number: 'PO-1', vendor_name: 'Midwest', sku: 'CAP', ordered_qty: 10, received_qty: 8, unit_cost_cents: 100 },
      { id: 'over', po_number: 'PO-2', vendor_name: 'Midwest', sku: 'CAP', ordered_qty: 4, received_qty: 6, unit_cost_cents: 100 },
    ],
    stock: [{ sku: 'CAP', name: 'Cap', on_hand_qty: 1, required_qty: 4, job_id: 'JOB-1' }],
  })
  const kinds = found.map(item => item.kind).sort()
  assert.deepEqual(kinds, ['duplicate_vendor_charge', 'low_stock', 'overdue_ar', 'po_overage', 'po_short_ship', 'unbilled_work', 'vendor_price_creep'])
  assert.equal(found.find(item => item.kind === 'po_short_ship').amount_cents, 200)
})

test('playbooks preview exact cent changes and undo restores the book', () => {
  const world = {
    invoices: [{ id: 'inv-1', invoice_number: 'INV-1', customer_name: 'Summit', customer_email: null, subtotal_cents: 10000, tax_cents: 0, total_cents: 10000, amount_paid_cents: 0, status: 'sent', due_date: '2026-12-01' }],
    bills: [{ id: 'bill-1', vendor_name: 'Midwest', invoice_number: 'B-1', total_cents: 45000, match_status: 'unmatched' }],
    jobs: [{
      id: 'job-1', workspace_id: 'ws', entity_id: null, job_name: 'JOB-1', client_name: 'Summit',
      quoted_revenue_cents: 10000, material_po_cents: 8000, vendor_bill_cents: 0, labor_cents: 0,
      target_margin_bps: 3000, status: 'margin_warning',
    }],
    claims: [],
  }
  const draft = previewDraftInvoice({ customerName: 'Summit', jobId: 'JOB-1', unbilledCents: 9000, dueDate: '2026-12-20' })
  assert.equal(draft.impact_cents, 9000)
  let next = executePlaybook(world, draft).world
  assert.equal(next.invoices.at(-1).total_cents, 9000)
  next = undoPlaybook(next, draft)
  assert.equal(next.invoices.length, 1)

  const flag = previewDuplicateBill(world.bills[0])
  next = executePlaybook(world, flag).world
  assert.equal(next.bills[0].match_status, 'disputed')
  assert.equal(undoPlaybook(next, flag).bills[0].match_status, 'unmatched')

  const claim = previewShortShip({ poNumber: 'PO-1', vendorName: 'Midwest', sku: 'CAP', orderedQty: 10, receivedQty: 8, unitCostCents: 1800 })
  assert.equal(claim.impact_cents, -3600)
  next = executePlaybook(world, claim).world
  assert.equal(next.claims[0].claim_cents, 3600)
  assert.equal(undoPlaybook(next, claim).claims[0].status, 'void')

  const payment = previewMatchPayment(world.invoices[0], 4000)
  assert.equal(payment.after_state.amount_paid_cents, 4000)
  next = executePlaybook(world, payment).world
  assert.equal(next.invoices[0].amount_paid_cents, 4000)
  assert.equal(undoPlaybook(next, payment).invoices[0].amount_paid_cents, 0)

  const change = previewChangeOrder('ws', world.jobs[0])
  assert.ok(change.impact_cents > 0)
  next = executePlaybook(world, change).world
  assert.ok(next.jobs[0].quoted_revenue_cents > 10000)
  assert.equal(undoPlaybook(next, change).jobs[0].quoted_revenue_cents, 10000)
})

test('documents route on math, and magic links are hashed single-use tokens', async () => {
  const balanced = await extractSmartDocument({
    fileName: 'bill.txt',
    text: 'Invoice: INV-77\nVendor: Midwest Supply\nDate: 2026-12-01\nSubtotal: $80.00\nTax: $0.00\nTotal: $80.00\nFilter 1 $40.00 $40.00\nGasket 1 $40.00 $40.00\n',
    dial: 'full_auto',
    dollarCapCents: 50000,
  })
  assert.equal(balanced.math_ok, true)
  assert.equal(balanced.total_cents, 8000)
  assert.equal(balanced.route, 'ap')
  const broken = await extractSmartDocument({
    fileName: 'bill.txt',
    text: 'Total: $90.00\nFilter 1 $40.00 $40.00\n',
    dial: 'full_auto',
    dollarCapCents: 50000,
  })
  assert.equal(broken.route, 'review')
  const observed = await extractSmartDocument({
    fileName: 'bill.txt',
    text: 'Total: $40.00\nFilter 1 $40.00 $40.00\n',
    dial: 'observe',
    dollarCapCents: 50000,
  })
  assert.equal(observed.route, 'shadow')

  const now = Date.parse('2026-12-03T00:00:00Z')
  const issued = await issueScopedMagicLink({ scope: 'invoice_ack', subjectType: 'invoice', subjectId: 'inv-1', ttlSeconds: 3600, nowMs: now })
  assert.notEqual(issued.token, issued.record.token_hash)
  assert.equal(issued.token.startsWith('mel_'), true)
  const preview = await previewScopedMagicLink(issued.token, issued.record, now)
  assert.equal(preview.ok, true)
  const wrong = await redeemScopedMagicLink({ token: issued.token, record: issued.record, action: 'quote_sign', nowMs: now })
  assert.equal(wrong.ok, false)
  const first = await redeemScopedMagicLink({ token: issued.token, record: issued.record, action: 'invoice_ack', nowMs: now })
  assert.equal(first.ok, true)
  const second = await redeemScopedMagicLink({ token: issued.token, record: first.record, action: 'invoice_ack', nowMs: now })
  assert.equal(second.ok, false)
  const expired = await previewScopedMagicLink(issued.token, { ...issued.record, expires_at: '2020-01-01T00:00:00.000Z' }, now)
  assert.equal(expired.ok, false)
})

test('command preview names cent deltas and the operations route resolves', () => {
  const card = buildIntentPreview('draft invoice for Harbor RTU $1,850')
  assert.equal(card.requires_confirmation, true)
  assert.equal(card.cent_deltas[0].delta_cents, 185000)
  const match = buildIntentPreview('match $920 to invoice INV-9101', {
    invoices: [{ id: 'i1', invoice_number: 'INV-9101', total_cents: 92000, amount_paid_cents: 0, status: 'sent', customer_name: 'Summit', title: 'Coil', due_date: '2026-12-01', workspace_id: 'ws', quote_id: null, lead_id: null, customer_id: null, customer_email: null, subtotal_cents: 92000, tax_bps: 0, tax_cents: 0 }],
  })
  assert.equal(match.cent_deltas[0].delta_cents, 92000)
  assert.equal(match.affected[0].record_id, 'i1')
  assert.equal(parseAppLocation('/dashboard/operate').section, 'operate')
  assert.equal(parseAppLocation('/dashboard/operations').section, 'operate')
})

function memoryAdmin(mode, cap) {
  const commits = []
  const seen = new Map()
  return {
    commits,
    async findKeyByHash() {
      return { id: 'key-1', workspace_id: 'ws-1', key_prefix: 'lei_abcd', revoked_at: null }
    },
    async loadAutonomy() {
      return { mode, dollar_cap_cents: cap }
    },
    async findIdempotency(_workspaceId, key) {
      return seen.get(key) ?? null
    },
    async commitIngest(args) {
      const prior = seen.get(args.idempotencyKey)
      if (prior && prior.request_hash !== args.requestHash) {
        throw new Error('idempotency_conflict')
      }
      if (prior) throw new Error('duplicate')
      const batchId = `batch-${seen.size + 1}`
      seen.set(args.idempotencyKey, { batch_id: batchId, request_hash: args.requestHash })
      commits.push(args)
      return { batch_id: batchId, status: 'accepted' }
    },
  }
}

async function postRecords(admin, token, body) {
  return handleIngestRecordsRequest(new Request('https://example.invalid/api/v1/ingest/records', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body,
  }), { supabaseUrl: 'https://example.invalid', serviceRoleKey: 'fixture', admin, nowMs: Date.now() })
}

function storedZip(name, xml) {
  const nameBuf = Buffer.from(name)
  const body = Buffer.from(xml)
  const u16 = value => {
    const out = Buffer.alloc(2)
    out.writeUInt16LE(value)
    return out
  }
  const u32 = value => {
    const out = Buffer.alloc(4)
    out.writeUInt32LE(value)
    return out
  }
  return new Uint8Array(Buffer.concat([
    u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0),
    u32(0), u32(body.length), u32(body.length), u16(nameBuf.length), u16(0),
    nameBuf, body,
  ]))
}

void webcrypto
