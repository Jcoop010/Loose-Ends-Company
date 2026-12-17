import assert from 'node:assert/strict'
import { loadSrcModule } from './helpers/load-src-module.mjs'

const { parseCsvMatrix } = loadSrcModule('src/lib/csv.ts')
const { analyzeShadowCsv, isValidMoneyCell, parseMoneyToCents } = loadSrcModule(
  'src/lib/autonomousOs/shadowEngine.ts'
)

// UTF-8 BOM, quoted commas, blank/whitespace rows.
const matrix = parseCsvMatrix(
  '\uFEFFTransaction Type,Status,Amount\n' +
    '"Accepted, Quote",Open,"$1,200.00"\n' +
    '\n' +
    '   \n' +
    'Invoice,Paid,($250.00)\n'
)
assert.equal(matrix.length, 3, 'blank rows are dropped')
assert.equal(matrix[0][0], 'Transaction Type', 'BOM stripped from first header')
assert.equal(matrix[1][0], 'Accepted, Quote', 'quoted comma preserved')
assert.equal(matrix[1][2], '$1,200.00')

// Money cells: $, commas, negative parens, trailing minus, junk never NaN.
const moneyCases = [
  ['$4,850.00', 485000],
  ['($250.00)', -25000],
  ['$ (250.00)', -25000],
  ['250.00-', -25000],
  ['-$89.99', -8999],
  ['1,200', 120000],
  ['', 0],
  ['-', 0],
  ['n/a', 0],
  ['$', 0],
  ['(', 0],
  ['abc', 0],
  ['1.2.3', 0]
]
for (const [raw, expected] of moneyCases) {
  const value = parseMoneyToCents(raw)
  assert.ok(Number.isFinite(value), `"${raw}" produced ${value}`)
  assert.equal(value, expected, `"${raw}" -> ${value}`)
}
assert.equal(isValidMoneyCell('($250.00)'), true)
assert.equal(isValidMoneyCell('abc'), false)

// Malformed header -> clean Error, never a NaN leak.
assert.throws(
  () => analyzeShadowCsv('foo,bar\n1,2\n'),
  (error) =>
    error instanceof Error && /header/i.test(error.message) && !/NaN/.test(error.message)
)

// Valid CSV with BOM, blank row, $ and parens produces finite cents only.
const analysis = analyzeShadowCsv(
  '\uFEFFTransaction Type,Status,Amount,Customer\n' +
    'Accepted Quote,Open,"$1,200.00",Acme\n' +
    '\n' +
    'Invoice,Overdue,($250.00),Beta\n'
)
assert.ok(analysis.findings.length > 0, 'findings produced')
for (const finding of analysis.findings) {
  assert.ok(Number.isFinite(finding.amount_cents), `finding ${finding.id} is NaN`)
}

console.log('csv-hardening: ok')
