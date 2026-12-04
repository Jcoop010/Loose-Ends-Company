import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const {
  analyzeMigrationFiles,
  buildMigrationBundleFromShadowCsv,
  classifyMigrationFile,
  loadSampleFullBusinessMigrationPack,
  MIGRATION_MAX_FILES,
  MIGRATION_MAX_ROWS,
} = loadSrcModule('src/lib/migration/migrationEngine.ts')

const { loadSampleQuickBooksExport } = loadSrcModule('src/lib/autonomousOs/shadowEngine.ts')
const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')

test('Mission 14 Air-Gap: migrationEngine.ts never imports Supabase, edgeFunctions, opsCommand, or queries', () => {
  const raw = readSrc('src/lib/migration/migrationEngine.ts')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
  assert.equal(
    /supabase|edgeFunctions|opsCommand|queries/.test(raw),
    false,
    'migrationEngine.ts must stay 100% air-gapped',
  )
})

test('Mission 14 Full Business Pack: classifies, deduplicates, auto-links, and cent-verifies all 13 modules', () => {
  const sampleFiles = loadSampleFullBusinessMigrationPack()
  const bundle = analyzeMigrationFiles(sampleFiles)

  assert.equal(bundle.validation.cent_verified, true)
  assert.equal(bundle.validation.errors.length, 0)
  assert.equal(bundle.file_manifest.length, 10)

  assert.equal(bundle.payload.customers.length, 3)
  assert.equal(bundle.payload.vendors.length, 2)
  assert.equal(bundle.payload.inventory.length, 2)
  assert.equal(bundle.payload.quotes.length, 1)
  assert.equal(bundle.payload.jobs.length, 1)
  assert.equal(bundle.payload.purchase_orders.length, 1)
  assert.equal(bundle.payload.invoices.length, 2)
  assert.equal(bundle.payload.vendor_bills.length, 1)
  assert.equal(bundle.payload.ledger_entries.length, 1)
  assert.equal(bundle.payload.bank_transactions.length, 1)
  assert.equal(bundle.payload.workflows.length, 1)
  assert.equal(bundle.payload.sops.length, 1)
  assert.equal(bundle.payload.compliance_vault.length, 1)

  const totals = bundle.validation.financial_totals_cents
  assert.equal(totals.quotes_total_cents, 185000)
  assert.equal(totals.invoices_ar_total_cents, 254000)
  assert.equal(totals.invoices_open_ar_cents, 162000)
  assert.equal(totals.purchase_orders_total_cents, 44400)
  assert.equal(totals.vendor_bills_ap_total_cents, 44400)
  assert.equal(totals.inventory_valuation_cents, 20 * 1850 + 6 * 16800)
  assert.equal(totals.ledger_net_cents, -24500)
  assert.equal(totals.vault_annual_value_cents, 420000)
})

test('Mission 14 Combined Transaction Splitter: QuickBooks Shadow CSV expands into customers, vendors, quotes, invoices & ledger', () => {
  const sampleQbo = loadSampleQuickBooksExport()
  const bundle = buildMigrationBundleFromShadowCsv(sampleQbo.csv_text, sampleQbo.file_name)

  assert.equal(bundle.source_system, 'shadow_promotion')
  assert.equal(bundle.validation.cent_verified, true)
  assert.equal(bundle.payload.quotes.length, 2)
  assert.equal(bundle.payload.invoices.length, 3)
  assert.equal(bundle.payload.ledger_entries.length, 6)
  assert.ok(bundle.payload.customers.length >= 4, 'Customers must be auto-extracted from quotes & invoices')
  assert.ok(bundle.payload.vendors.length >= 3, 'Vendors must be auto-extracted from expenses')
})

test('Mission 14 File Classification & Override + Router Support', () => {
  const classified = classifyMigrationFile({
    id: 'override-1',
    file_name: 'custom_sheet.csv',
    content: 'name,email\nAcme Corp,ap@acme.example',
    override_kind: 'vendors',
  })
  assert.equal(classified.classification.entity_kind, 'vendors')

  assert.equal(parseAppLocation('/dashboard/migrate').section, 'migrate')
  assert.equal(parseAppLocation('/dashboard/migration').section, 'migrate')
  assert.equal(parseAppLocation('/dashboard/import').section, 'migrate')
})

test('Mission 14 SQL Migration & Action Ledger Undo Contracts', () => {
  const sql = readSrc('supabase/migrations/20261203000000_mission14_universal_migration_center.sql')
  assert.equal(/\bdrop\s+table\b/i.test(sql), false, 'Strictly additive migration must not drop tables')
  assert.match(sql, /create table if not exists public\.vendors/i)
  assert.match(sql, /create table if not exists public\.migration_batches/i)
  assert.match(sql, /public\.is_workspace_owner\(workspace_id\)/i)
  assert.match(sql, /create or replace function public\.commit_migration_batch_atomic/i)
  assert.match(sql, /create or replace function public\.undo_migration_batch_atomic/i)
  assert.match(sql, /universal_migration_commit/i)

  const queriesSrc = readSrc('src/lib/autonomousOs/queries.ts')
  assert.match(queriesSrc, /entry\.action_type === 'universal_migration_commit'/)
  assert.match(queriesSrc, /undo_migration_batch_atomic/)
})

test('Pattern 01: migration budget — MAX_FILES exceeded halts fail-closed', () => {
  const manyFiles = []
  for (let k = 0; k < MIGRATION_MAX_FILES + 1; k += 1) {
    manyFiles.push({
      id: `f-${k}`,
      file_name: `f${k}.csv`,
      content: 'name,email\nAcme,ap@acme.example\n',
      override_kind: 'customers',
    })
  }
  assert.throws(() => analyzeMigrationFiles(manyFiles), /budget_exceeded.*MAX_FILES/)
})

test('Pattern 01: migration budget — MAX_ROWS exceeded halts fail-closed', () => {
  const header = 'name,email\n'
  const rows = []
  for (let k = 0; k < MIGRATION_MAX_ROWS + 1; k += 1) {
    rows.push(`Name${k},email${k}@example.com`)
  }
  const bigFile = [{
    id: 'big-1',
    file_name: 'big.csv',
    content: [header, ...rows].join('\n'),
    override_kind: 'customers',
  }]
  assert.throws(() => analyzeMigrationFiles(bigFile), /budget_exceeded.*MAX_ROWS/)
})
