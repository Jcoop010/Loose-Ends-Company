import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import mcpHandler from '../api/well-known-mcp.mjs'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const DO_NOT_CONTACT = [
  '3D Construction',
  'J.C. Bosley',
  'Mondo Building',
  'North End Tavern',
]

function createMockRes() {
  return {
    statusCode: 0,
    headers: {},
    payload: undefined,
    ended: false,
    setHeader(key, value) {
      this.headers[key.toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.payload = body
      this.ended = true
      return this
    },
    end() {
      this.ended = true
      return this
    },
  }
}

// 1. Routing, Vercel rewrite, discovery links, and metadata
const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')
assert.equal(parseAppLocation('/overview').topRoute, 'overview')
assert.equal(parseAppLocation('/overview/print').topRoute, 'overview')

const vercelConfig = JSON.parse(readSrc('vercel.json'))
assert.ok(
  vercelConfig.rewrites.some(
    rule => rule.source === '/overview' && rule.destination === '/index.html',
  ),
  'vercel.json must rewrite /overview to /index.html',
)
assert.ok(
  vercelConfig.rewrites.some(
    rule => rule.source === '/overview/:path*' && rule.destination === '/index.html',
  ),
  'vercel.json must rewrite /overview/:path* to /index.html',
)

const appRootSrc = readSrc('src/AppRoot.tsx')
assert.match(appRootSrc, /import \{ OverviewPage \} from '\.\/pages\/OverviewPage'/)
assert.match(appRootSrc, /if \(topRoute === 'overview'\)/)

const footerSrc = readSrc('src/components/layout/SiteFooter.tsx')
for (const label of [
  'Executive Overview',
  'Free Self-Serve Check',
  'Live Work',
  'Cockpit Demo',
  'Live Demo',
  'Field Co-Pilot',
]) {
  assert.ok(footerSrc.includes(`label: '${label}'`), `SiteFooter missing Title Case label: ${label}`)
}

const llmsTxt = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8')
assert.ok(llmsTxt.includes('https://www.looseendsos.app/overview'))

const overviewPageSrc = readSrc('src/pages/OverviewPage.tsx')
assert.ok(overviewPageSrc.includes('Loose Ends OS — Interactive Executive Overview'))

// 2. Snap & Route state transitions & exact 2-decimal currency formatter
const engine = loadSrcModule('src/features/overview/overviewEngine.ts')
assert.equal(engine.formatExactCents(0), '$0.00')
assert.equal(engine.formatExactCents(3400), '$34.00')
assert.equal(engine.formatExactCents(99900), '$999.00')
assert.equal(engine.formatExactCents(185000), '$1,850.00')

const overviewData = loadSrcModule('src/features/overview/overviewData.ts')
assert.equal(overviewData.SURFACE_LAUNCHPAD_ITEMS.length, 8)
assert.ok(
  overviewData.SURFACE_LAUNCHPAD_ITEMS.some(item => item.path === '/security'),
  'SURFACE_LAUNCHPAD_ITEMS must include /security for balanced 4x2 grid',
)

const initialSnap = engine.createInitialSnapRouteState()
assert.equal(initialSnap.captured, false)
assert.equal(initialSnap.vendor, 'Atlas Mechanical Supply')
assert.equal(initialSnap.poNumber, 'PO-4821')
assert.equal(initialSnap.lineItems.length, 3)
assert.deepEqual(
  initialSnap.inventory.map(item => item.onHand),
  [6, 14, 9],
)
assert.equal(initialSnap.activeJob.postedMaterialCents, 842000)

const capturedSnap = engine.capturePackingSlip(initialSnap, '2026-12-30T12:00:00.000Z')
assert.equal(capturedSnap.captured, true)
assert.equal(capturedSnap.lastReceiptTotalCents, 99900)
assert.ok(capturedSnap.ledgerLog[0].includes('$999.00'))
assert.deepEqual(
  capturedSnap.inventory.map(item => item.onHand),
  [10, 26, 15],
)
assert.equal(capturedSnap.activeJob.postedMaterialCents, 941900)

// Double-capture must be idempotent
const capturedAgain = engine.capturePackingSlip(capturedSnap, '2026-12-30T12:01:00.000Z')
assert.equal(capturedAgain, capturedSnap)
assert.equal(capturedAgain.activeJob.postedMaterialCents, 941900)

// Reset restores clean baseline
const resetSnap = engine.resetSnapRouteState()
assert.equal(resetSnap.captured, false)
assert.deepEqual(
  resetSnap.inventory.map(item => item.onHand),
  [6, 14, 9],
)
assert.equal(resetSnap.activeJob.postedMaterialCents, 842000)

// 3. Autonomy Dial + dollar cap + immutable ledger + 1-Click Undo rollback
assert.equal(engine.clampAutonomyCap(100), 250)
assert.equal(engine.clampAutonomyCap(9000), 5000)
assert.equal(engine.clampAutonomyCap(1500), 1500)

{
  // Manual mode stages without committing total
  let state = engine.createInitialAutonomyState()
  state = { ...state, mode: 'manual', capDollars: 2500 }
  state = engine.runQueuedAction(state, 'act-inv-1850', '2026-12-30T12:00:00.000Z')
  assert.equal(state.ledger.length, 1)
  assert.equal(state.ledger[0].executionOutcome, 'staged_manual')
  assert.equal(state.ledger[0].capStatus, 'within_cap')
  assert.equal(state.committedTotalCents, 0)
  assert.equal(state.queuedActions.some(a => a.id === 'act-inv-1850'), false)
}

{
  // 1-Tap Approve commits and 1-Click Undo rolls back while preserving immutable row
  let state = engine.createInitialAutonomyState()
  state = { ...state, mode: 'one-tap', capDollars: 2500 }
  state = engine.runQueuedAction(state, 'act-inv-1850', '2026-12-30T12:02:00.000Z')
  assert.equal(state.ledger[0].executionOutcome, 'approved_one_tap')
  assert.equal(state.committedTotalCents, 185000)

  const entryId = state.ledger[0].entryId
  state = engine.undoLedgerEntry(state, entryId, '2026-12-30T12:02:15.000Z')
  assert.equal(state.ledger.length, 1, 'Rollback must retain immutable audit row')
  assert.equal(state.ledger[0].status, 'rolled_back')
  assert.equal(state.ledger[0].rolledBackAt, '2026-12-30T12:02:15.000Z')
  assert.equal(state.committedTotalCents, 0)
  assert.equal(state.queuedActions.some(a => a.id === 'act-inv-1850'), true)
}

{
  // Full Auto within cap executes; over cap holds without committing
  let state = engine.createInitialAutonomyState()
  state = { ...state, mode: 'full-auto', capDollars: 2500 }
  state = engine.runQueuedAction(state, 'act-inv-1850', '2026-12-30T12:03:00.000Z')
  assert.equal(state.ledger[0].executionOutcome, 'auto_executed')
  assert.equal(state.ledger[0].capStatus, 'within_cap')
  assert.equal(state.committedTotalCents, 185000)

  state = { ...state, capDollars: 1000 }
  state = engine.runQueuedAction(state, 'act-po-3400', '2026-12-30T12:04:00.000Z')
  assert.equal(state.ledger[0].executionOutcome, 'held_over_cap')
  assert.equal(state.ledger[0].capStatus, 'exceeds_cap')
  assert.equal(state.committedTotalCents, 185000)
}

// 4. TCO Calculator math & clamping
{
  const low = engine.calculateTcoComparison(1)
  assert.equal(low.teamSize, 3)
  assert.equal(low.benchmarkAnnualUsd, 3 * 180 * 12)
  assert.equal(low.coreAnnualUsd, 2388)
  assert.equal(low.foundingAnnualUsd, 999)
  assert.equal(low.annualSavingsVsCoreUsd, 6480 - 2388)
  assert.equal(low.annualSavingsVsFoundingUsd, 6480 - 999)

  const mid = engine.calculateTcoComparison(12)
  assert.equal(mid.teamSize, 12)
  assert.equal(mid.benchmarkAnnualUsd, 12 * 180 * 12)
  assert.equal(mid.annualSavingsVsCoreUsd, 25920 - 2388)
  assert.equal(mid.annualSavingsVsFoundingUsd, 25920 - 999)

  const high = engine.calculateTcoComparison(99)
  assert.equal(high.teamSize, 50)
  assert.equal(high.benchmarkAnnualUsd, 50 * 180 * 12)
  assert.equal(high.annualSavingsVsCoreUsd, 108000 - 2388)
  assert.equal(high.annualSavingsVsFoundingUsd, 108000 - 999)
  assert.equal(high.effectivePerSeatMonthlyUsd, 3.98)
}

// 5. MCP JSON-RPC 2.0 payload builder executed against real handler
{
  const listPayload = engine.buildMcpRpcPayload('tools/list', 1)
  assert.deepEqual(listPayload, { jsonrpc: '2.0', id: 1, method: 'tools/list' })
  const res = createMockRes()
  mcpHandler({ method: 'POST', body: listPayload }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.jsonrpc, '2.0')
  assert.equal(res.payload.result.tools.length, 3)
  assert.match(
    res.payload.result.tools[0].description,
    /5 Loose Ends OS Commercial Model tiers.*Self-Serve Evaluation/i,
  )
}

{
  const pricingPayload = engine.buildMcpRpcPayload('get_services_and_pricing', 2)
  assert.deepEqual(pricingPayload, {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'get_services_and_pricing', arguments: {} },
  })
  const res = createMockRes()
  mcpHandler({ method: 'POST', body: pricingPayload }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.jsonrpc, '2.0')
  assert.equal(res.payload.result.structuredContent.tiers.length, 4)
  assert.equal(res.payload.result.structuredContent.commercialTierCount, 5)
  assert.equal(res.payload.result.structuredContent.selfServeEvaluation.price, '$0')
}

// 6. Brand, framing, DNC, and hype guardrails across all /overview files
const overviewFiles = [
  'src/pages/OverviewPage.tsx',
  'src/features/overview/overviewEngine.ts',
  'src/features/overview/overviewData.ts',
  'src/features/overview/OverviewTopBar.tsx',
  'src/features/overview/SingleDatabaseCoreCanvas.tsx',
  'src/features/overview/SnapRouteModule.tsx',
  'src/features/overview/AutonomyUndoModule.tsx',
  'src/features/overview/TcoCalculatorModule.tsx',
  'src/features/overview/LiveMcpConsole.tsx',
  'src/features/overview/EngineeringProofSection.tsx',
  'src/features/overview/CommercialLaunchpadSection.tsx',
]

for (const relPath of overviewFiles) {
  const src = readSrc(relPath)
  assert.equal(src.includes('Loose Ends Co.'), false, `${relPath} must never say "Loose Ends Co."`)
  assert.equal(
    /revenue leak/i.test(src),
    false,
    `${relPath} must not use "revenue leak" framing`,
  )
  assert.equal(
    /\bAI bot\b|\bLLM\b|\bGPT\b|\bAI-powered\b/i.test(src),
    false,
    `${relPath} must not contain AI hype buzzwords`,
  )
  for (const forbidden of DO_NOT_CONTACT) {
    assert.equal(src.includes(forbidden), false, `${relPath} must not list DNC: ${forbidden}`)
  }
}

// 7. Regression guards from audit
assert.equal(
  /offer ladder/i.test(readSrc('src/features/overview/overviewData.ts')),
  false,
  'overviewData.ts must not use "offer ladder" jargon',
)
assert.ok(
  readSrc('src/features/overview/CommercialLaunchpadSection.tsx').includes(', and ${'),
  'CommercialLaunchpadSection must format founder systems with ", and " before QuickBooks',
)
const tcoFileSrc = readSrc('src/features/overview/TcoCalculatorModule.tsx')
assert.ok(tcoFileSrc.includes('first 10 businesses'), 'TcoCalculatorModule must say "first 10 businesses"')
assert.ok(
  (tcoFileSrc.match(/illustrative/gi) || []).length <= 1,
  'TcoCalculatorModule must include at most one "illustrative" note',
)
assert.equal(
  /font-mono[^>]*>[^<]*formatCurrency\(calc\.annualSavingsVsCoreUsd\)/.test(tcoFileSrc),
  false,
  'TcoCalculatorModule must use proportional os-kpi (not font-mono) for large dollar figures',
)
assert.ok(
  readSrc('src/features/overview/OverviewTopBar.tsx').includes(
    'placeholder="Search modules, run demo, or jump to section..."',
  ),
  'OverviewTopBar must pass concise non-truncating placeholder to CommandBarModal',
)
assert.ok(
  readSrc('src/components/shell/CommandBarModal.tsx').includes('matchingWorkspaces.length > 0'),
  'CommandBarModal must hide empty Workspaces heading when zero rows match',
)

console.log('Overview page routing, interactive modules, TCO math, MCP payload, and guardrail tests passed')
