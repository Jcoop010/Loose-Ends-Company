import assert from 'node:assert/strict'
import { createHmac, webcrypto } from 'node:crypto'
import test from 'node:test'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const { normalizeUniversalIntake } = loadSrcModule('src/lib/intake/normalizeIntake.ts')
const { handleUniversalIntakeRequest } = loadSrcModule('src/lib/intake/intakeRequest.ts')
const { parseMoneyToCents, parseFlexibleDateToIso } = loadSrcModule('src/lib/autonomousOs/shadowEngine.ts')

const EXAMPLE = {
  source_system: 'any-crm-or-erp',
  event_type: 'invoice.created',
  external_event_id: 'evt_984721',
  mode: 'shadow',
  records: [
    {
      entity_hint: 'invoice_ar',
      external_id: 'INV-8821',
      data: {
        client_name: 'Summit Mechanical',
        client_email: 'ap@summitmech.com',
        invoice_total: '1,450.00',
        tax: '0.00',
        issued_at: '2026-12-03',
        custom_field_rep: 'J. Miller',
        site_code: 'OH-4',
      },
    },
  ],
}

const TOKEN = `lei_${'ab'.repeat(20)}`
const WORKSPACE_ID = '11111111-1111-4111-8111-111111111111'

async function sha256Hex(raw) {
  const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function createAdmin(keys) {
  const seen = new Set()
  const stages = []
  return {
    stages,
    async findKeyByHash(hash) {
      return keys.get(hash) ?? null
    },
    async stageShadowIntake(args) {
      const id = `${args.workspaceId}|${args.sourceSystem}|${args.externalEventId}`
      if (seen.has(id)) return { status: 'duplicate' }
      seen.add(id)
      stages.push(args)
      return {
        status: 'accepted',
        event_id: '33333333-3333-4333-8333-333333333333',
        shadow_session_id: '44444444-4444-4444-8444-444444444444',
        record_count: args.recordCount,
      }
    },
  }
}

async function post(admin, body, extra = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body)
  const headers = { 'content-type': extra.contentType ?? 'application/json' }
  if (extra.token) headers.authorization = `Bearer ${extra.token}`
  if (extra.signature) headers['x-looseends-signature'] = extra.signature
  if (extra.contentLength !== undefined) headers['content-length'] = String(extra.contentLength)
  const response = await handleUniversalIntakeRequest(
    new Request('https://example.invalid/functions/v1/universal-intake', {
      method: extra.method ?? 'POST',
      headers,
      body: extra.method === 'GET' ? undefined : raw,
    }),
    {
      supabaseUrl: 'https://example.invalid',
      serviceRoleKey: 'fixture-service-role-not-a-secret',
      admin,
    },
  )
  const text = await response.text()
  return { status: response.status, text, json: text ? JSON.parse(text) : null }
}

test('money and date parsers used by intake stay exact', () => {
  assert.equal(parseMoneyToCents('1,450.00'), 145000)
  assert.equal(parseMoneyToCents('0.00'), 0)
  assert.equal(parseFlexibleDateToIso('2026-12-03'), '2026-12-03')
})

test('normalization maps invoice_ar, preserves custom fields, and stays shadow-only', () => {
  const result = normalizeUniversalIntake(EXAMPLE, { asOfDate: '2026-12-03' })
  assert.equal(result.ok, true)
  const invoice = result.value.bundle.payload.invoices[0]
  assert.equal(invoice.invoice_number, 'INV-8821')
  assert.equal(invoice.customer_name, 'Summit Mechanical')
  assert.equal(invoice.customer_email, 'ap@summitmech.com')
  assert.equal(invoice.total_cents, 145000)
  assert.equal(invoice.tax_cents, 0)
  assert.equal(invoice.due_date, '2026-12-03')
  assert.equal(result.value.records[0].canonical_module, 'invoices')
  assert.equal(result.value.records[0].custom_fields.custom_field_rep, 'J. Miller')
  assert.equal(result.value.records[0].custom_fields.site_code, 'OH-4')
  assert.equal(result.value.mode, 'shadow')
  assert.equal(result.value.findings.some(item => item.category === 'staged_intake' && item.amount_cents === 145000), true)
  assert.equal(result.value.findings.some(item => item.category === 'overdue_ar'), false)
  const staged = result.value.findings.find(item => item.category === 'staged_intake')
  assert.match(String(staged.evidence_json.custom_fields), /J\. Miller/)
  assert.match(String(staged.evidence_json.custom_fields), /OH-4/)
})

test('past-due intake invoices are flagged by the existing shadow scanner', () => {
  const result = normalizeUniversalIntake({
    ...EXAMPLE,
    external_event_id: 'evt_overdue',
    records: [
      {
        ...EXAMPLE.records[0],
        external_id: 'INV-100',
        data: { ...EXAMPLE.records[0].data, issued_at: '2026-01-01' },
      },
    ],
  }, { asOfDate: '2026-12-03' })
  assert.equal(result.ok, true)
  assert.equal(result.value.findings.some(item => item.category === 'overdue_ar'), true)
  assert.equal(result.value.findings.some(item => item.category === 'staged_intake'), true)
  assert.ok(result.value.leak_cents > 0)
})

test('payment hint maps onto bank transactions and a tax-bearing total stays in integer cents', () => {
  const result = normalizeUniversalIntake({
    source_system: 'any-crm-or-erp',
    event_type: 'payment.received',
    external_event_id: 'evt_pay_1',
    records: [
      {
        entity_hint: 'payment',
        external_id: 'PAY-1',
        data: {
          client_name: 'Summit Mechanical',
          payment_amount: '25.50',
          issued_at: '2026-12-01',
          custom_field_batch: 'west',
        },
      },
      {
        entity_hint: 'invoice_ar',
        external_id: 'INV-77',
        data: {
          client_name: 'Summit Mechanical',
          invoice_total: '1,100.00',
          tax: '100.00',
          issued_at: '2026-12-02',
        },
      },
    ],
  }, { asOfDate: '2026-12-03' })
  assert.equal(result.ok, true)
  assert.equal(result.value.records[0].canonical_module, 'bank_transactions')
  assert.equal(result.value.records[0].custom_fields.custom_field_batch, 'west')
  assert.equal(result.value.bundle.payload.bank_transactions[0].amount_cents, 2550)
  assert.equal(result.value.bundle.payload.invoices[0].total_cents, 110000)
  assert.equal(result.value.bundle.payload.invoices[0].tax_cents, 10000)
  assert.equal(result.value.bundle.payload.invoices[0].subtotal_cents, 100000)
})

test('malformed intake returns field errors and live mode is rejected before staging', () => {
  const missing = normalizeUniversalIntake({ source_system: 'crm', event_type: 'invoice.created' })
  assert.equal(missing.ok, false)
  assert.equal(missing.status, 400)
  assert.ok(missing.field_errors.some(item => item.field === 'records'))

  const badHint = normalizeUniversalIntake({
    ...EXAMPLE,
    records: [{ entity_hint: 'not_a_module', external_id: 'X-1', data: { name: 'Acme' } }],
  })
  assert.equal(badHint.status, 400)
  assert.equal(badHint.field_errors[0].field, 'records[0].entity_hint')

  const badMoney = normalizeUniversalIntake({
    ...EXAMPLE,
    records: [{
      entity_hint: 'invoice_ar',
      external_id: 'INV-1',
      data: { client_name: 'Acme', invoice_total: 'not-money', issued_at: '2026-12-03' },
    }],
  })
  assert.equal(badMoney.status, 400)
  assert.equal(badMoney.field_errors[0].field, 'records[0].data.invoice_total')

  const badDate = normalizeUniversalIntake({
    ...EXAMPLE,
    records: [{
      entity_hint: 'invoice_ar',
      external_id: 'INV-1',
      data: { client_name: 'Acme', invoice_total: '10.00', issued_at: '13/40/2026' },
    }],
  })
  assert.equal(badDate.status, 400)
  assert.equal(badDate.field_errors[0].field, 'records[0].data.issued_at')

  const tooMany = normalizeUniversalIntake({
    ...EXAMPLE,
    records: Array.from({ length: 501 }, (_, index) => ({
      entity_hint: 'customer',
      external_id: `C-${index}`,
      data: { name: 'Acme' },
    })),
  })
  assert.equal(tooMany.status, 400)
  assert.match(tooMany.field_errors[0].message, /500/)

  const live = normalizeUniversalIntake({ ...EXAMPLE, mode: 'live' })
  assert.equal(live.ok, false)
  assert.equal(live.status, 422)
  assert.equal(live.error, 'live intake requires review in Migration Center')
})

test('HTTP auth, signature, idempotency, and shadow-only staging', async () => {
  const hash = await sha256Hex(TOKEN)
  const keys = new Map([
    [hash, {
      id: '55555555-5555-4555-8555-555555555555',
      workspace_id: WORKSPACE_ID,
      key_prefix: TOKEN.slice(0, 12),
      revoked_at: null,
    }],
  ])
  const admin = createAdmin(keys)
  const raw = JSON.stringify(EXAMPLE)

  const missing = await post(admin, raw)
  assert.equal(missing.status, 401)
  assert.equal(missing.json.error, 'Invalid intake key')
  assert.equal(admin.stages.length, 0)

  const unknown = await post(admin, raw, { token: `lei_${'cd'.repeat(20)}` })
  assert.equal(unknown.status, 401)
  assert.equal(admin.stages.length, 0)

  keys.set(await sha256Hex(`lei_${'ef'.repeat(20)}`), {
    id: '66666666-6666-4666-8666-666666666666',
    workspace_id: WORKSPACE_ID,
    key_prefix: 'lei_efefefef',
    revoked_at: '2026-12-01T00:00:00.000Z',
  })
  const revoked = await post(admin, raw, { token: `lei_${'ef'.repeat(20)}` })
  assert.equal(revoked.status, 401)
  assert.equal(admin.stages.length, 0)

  const badSig = await post(admin, raw, { token: TOKEN, signature: 'sha256=0000' })
  assert.equal(badSig.status, 401)
  assert.equal(badSig.json.error, 'Invalid intake signature')
  assert.equal(admin.stages.length, 0)

  const live = await post(admin, { ...EXAMPLE, mode: 'live' }, { token: TOKEN })
  assert.equal(live.status, 422)
  assert.equal(live.json.error, 'live intake requires review in Migration Center')
  assert.equal(admin.stages.length, 0)

  const oversized = await post(admin, raw, { token: TOKEN, contentLength: 2_000_000 })
  assert.equal(oversized.status, 413)

  const wrongType = await post(admin, raw, { token: TOKEN, contentType: 'text/plain' })
  assert.equal(wrongType.status, 415)

  const get = await post(admin, raw, { token: TOKEN, method: 'GET' })
  assert.equal(get.status, 405)

  const signature = createHmac('sha256', TOKEN).update(raw).digest('hex')
  const accepted = await post(admin, raw, { token: TOKEN, signature: `sha256=${signature}` })
  assert.equal(accepted.status, 200)
  assert.equal(accepted.json.status, 'accepted')
  assert.equal(accepted.json.record_count, 1)
  assert.equal(admin.stages.length, 1)
  assert.equal(admin.stages[0].normalized.mode, 'shadow')
  assert.equal(admin.stages[0].customFields[0].custom_fields.custom_field_rep, 'J. Miller')
  assert.equal(admin.stages[0].findings.some(item => item.category === 'staged_intake'), true)
  assert.equal(JSON.stringify(admin.stages[0]).includes('insert into public.invoices'), false)

  const duplicate = await post(admin, raw, { token: TOKEN })
  assert.equal(duplicate.status, 200)
  assert.deepEqual(duplicate.json, { status: 'duplicate' })
  assert.equal(admin.stages.length, 1, 'a duplicate event must not stage again')

  for (const response of [missing, unknown, revoked, badSig, live, accepted, duplicate]) {
    assert.equal(response.text.includes(TOKEN), false)
  }
})

test('schema, function, and UI keep intake shadow-only and hashed', () => {
  const sql = readSrc('supabase/migrations/20261203181500_universal_intake_webhook.sql')
  assert.match(sql, /unique \(workspace_id, source_system, external_event_id\)/)
  assert.match(sql, /on conflict \(workspace_id, source_system, external_event_id\) do nothing/)
  assert.match(sql, /is_workspace_owner\(workspace_id\)/)
  assert.match(sql, /enable row level security/)
  assert.match(sql, /key_hash/)
  assert.match(sql, /key_prefix/)
  assert.match(sql, /revoked_at/)
  assert.match(sql, /last_used_at/)
  assert.match(sql, /'shadow'/)
  assert.equal(/insert into public\.(invoices|customers|vendors|ledger_entries|vendor_bills)\b/i.test(sql), false)
  assert.match(sql, /revoke all on function public\.stage_universal_intake_event/)

  const config = readSrc('supabase/config.toml')
  assert.match(config, /\[functions\.universal-intake\]/)
  assert.match(config, /verify_jwt = false/)

  const handler = readSrc('src/lib/intake/intakeRequest.ts')
  const normalizer = readSrc('src/lib/intake/normalizeIntake.ts')
  assert.equal(/console\./.test(handler), false)
  assert.match(normalizer, /analyzeMigrationFiles/)
  assert.match(normalizer, /parseMoneyToCents|analyzeShadowCsv/)
  assert.match(readSrc('src/lib/migration/migrationEngine.ts'), /invoice_total/)

  const shadowPage = readSrc('src/features/workspaces/shadow-mode/ShadowModePage.tsx')
  assert.equal(shadowPage.includes('commitMigrationBundleInDb'), false)
  assert.match(shadowPage, /setPendingMigrationFiles/)
  assert.match(shadowPage, /Transfer All Records to Live OS/)
  assert.match(shadowPage, /setPendingMigrationCsv\(lastCsvInput\)/)

  const panel = readSrc('src/features/workspaces/autopilot-billing/UniversalIntakePanel.tsx')
  assert.equal(/Profit Pulse/.test(panel), false)
  assert.match(panel, /functions\/v1\/universal-intake/)
  assert.equal(panel.includes('key_hash'), false)
})
