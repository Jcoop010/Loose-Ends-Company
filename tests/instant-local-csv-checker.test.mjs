import assert from 'node:assert/strict'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')
const {
  SAMPLE_CONTRACTOR_THREE_COL_CSV,
  MAX_CHECK_CSV_BYTES,
  cleanProofSummary,
  partitionLeakFindings,
  runLocalLeakCheck,
  validateCsvFile,
} = loadSrcModule('src/features/check/InstantLeakCheckPage.tsx')

// 1. Route parsing
const parsed = parseAppLocation('/check')
assert.equal(parsed.topRoute, 'check')
assert.equal(parsed.pathname, '/check')

// 2. 3-column anonymized CSV parsing & sample data mode (100% local)
const sampleResult = runLocalLeakCheck(SAMPLE_CONTRACTOR_THREE_COL_CSV, 'sample-contractor-3col.csv')
assert.equal(sampleResult.file_name, 'sample-contractor-3col.csv')
assert.equal(sampleResult.findings.length, 4)
assert.equal(sampleResult.total_leak_cents, 1_231_000)

// 3. Top-leak unlock + lock gating logic
const { topLeak, lockedLeaks } = partitionLeakFindings(sampleResult.findings)
assert.ok(topLeak, 'Expected #1 highest-dollar leak to be unlocked')
assert.equal(topLeak.amount_cents, 485_000)
assert.equal(lockedLeaks.length, 3)
assert.deepEqual(
  lockedLeaks.map(item => item.amount_cents),
  [312_000, 245_000, 189_000],
)

// 4. Empty findings edge case
const emptyPartition = partitionLeakFindings([])
assert.equal(emptyPartition.topLeak, null)
assert.equal(emptyPartition.lockedLeaks.length, 0)

// 3b. Raw integer-cent internals never reach contractor-facing proof copy
assert.equal(
  cleanProofSummary(
    'Accepted quote Row-2 for Anonymized Record #1 ($4,850.00 / 485,000 cents) has 0 matching invoice rows.',
  ),
  'Accepted quote Row-2 for Anonymized Record #1 ($4,850.00) has 0 matching invoice rows.',
)
assert.equal(
  cleanProofSummary(
    'Invoice Row-4 for Anonymized Record #3 (1d past due since unspecified due date) leaves $2,450.00 (245,000 cents) uncollected.',
  ),
  'Invoice Row-4 for Anonymized Record #3 (1d past due since unspecified due date) leaves $2,450.00 uncollected.',
)
assert.equal(cleanProofSummary('No cents here, just $1,890.00.'), 'No cents here, just $1,890.00.')

// 5. Drag/drop CSV guard: extension/MIME and 25 MB byte cap
assert.equal(validateCsvFile({ name: 'jobs.csv', size: 1024, type: 'text/csv' }), null)
assert.equal(validateCsvFile({ name: 'jobs.csv', size: 1024, type: '' }), null)
assert.match(
  validateCsvFile({ name: 'notes.txt', size: 1024, type: 'text/plain' }),
  /\.csv/,
)
assert.match(
  validateCsvFile({ name: 'fake.csv', size: 1024, type: 'application/pdf' }),
  /\.csv/,
)
assert.match(
  validateCsvFile({ name: 'huge.csv', size: MAX_CHECK_CSV_BYTES + 1, type: 'text/csv' }),
  /25 MB/,
)
assert.match(
  validateCsvFile({ name: 'empty.csv', size: 0, type: 'text/csv' }),
  /empty/,
)

// 6. Client-only & checkout path invariants on InstantLeakCheckPage
const pageSrc = readSrc('src/features/check/InstantLeakCheckPage.tsx')
const pricingSrc = readSrc('src/lib/pricing.ts')
assert.equal(/\bfetch\s*\(/.test(pageSrc), false, 'InstantLeakCheckPage must not call fetch()')
assert.equal(/supabase/i.test(pageSrc), false, 'InstantLeakCheckPage must not import or call Supabase')
assert.ok(pageSrc.includes('Browser-local'))
assert.ok(pageSrc.includes('No server upload'))
assert.ok(pricingSrc.includes('https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07'))
assert.ok(pricingSrc.includes('https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08'))
assert.ok(pricingSrc.includes('https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06'))
assert.ok(pricingSrc.includes("href: '/#audit'"), 'the $199 CTA must not send logged-out visitors to a sign-in wall')
assert.equal(pageSrc.includes("navigate('/dashboard/autopilot')"), false)
assert.ok(pageSrc.includes('Back to Overview'))
assert.ok(pageSrc.includes('aria-controls="check-mobile-nav"'))

console.log('Instant /check browser-local CSV parser, sample mode, and leak gating tests passed')
