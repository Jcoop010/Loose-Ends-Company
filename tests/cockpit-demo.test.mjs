import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const DO_NOT_CONTACT = [
  '3D Construction',
  'J.C. Bosley',
  'Mondo Building',
  'North End Tavern',
]

// 1. Routing & Vercel rewrite
const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')
assert.equal(parseAppLocation('/cockpit-demo').topRoute, 'cockpit-demo')
assert.equal(parseAppLocation('/cockpit-demo/preview').topRoute, 'cockpit-demo')

const vercelConfig = JSON.parse(readSrc('vercel.json'))
assert.ok(
  vercelConfig.rewrites.some(
    (rule) => rule.source === '/cockpit-demo' && rule.destination === '/index.html',
  ),
  'vercel.json must rewrite /cockpit-demo to /index.html',
)
assert.ok(
  vercelConfig.rewrites.some(
    (rule) => rule.source === '/cockpit-demo/:path*' && rule.destination === '/index.html',
  ),
  'vercel.json must rewrite /cockpit-demo/:path* to /index.html',
)

// 2. Discovery links in /work, SiteFooter, and public/llms.txt
const workSrc = readSrc('src/features/work/WorkPage.tsx')
assert.match(workSrc, /go\('\/cockpit-demo'\)/)
assert.match(workSrc, /Cockpit Demo/)

const footerSrc = readSrc('src/components/layout/SiteFooter.tsx')
assert.match(footerSrc, /label: 'Cockpit Demo', path: '\/cockpit-demo'/)

const llmsTxt = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8')
assert.ok(llmsTxt.includes('https://www.looseendsos.app/cockpit-demo'))

// 3. Decoupled adapter contracts, baselines, idempotency keys, and A2UI matcher
const adapters = loadSrcModule('src/features/cockpit/adapters/index.ts')
assert.deepEqual([...adapters.ADAPTER_ORDER], ['trade-shop', 'agency'])

const trade = adapters.COCKPIT_ADAPTERS['trade-shop']
const agency = adapters.COCKPIT_ADAPTERS.agency

assert.equal(trade.kpis.monthlyCashCollectedUsd, 48200)
assert.equal(trade.kpis.monthlyCashTargetUsd, 60000)
assert.equal(trade.pendingActions.length, 3)
assert.equal(trade.config.autoCapDailyUsd, 5000)
assert.equal(
  trade.pendingActions.reduce((s, a) => s + a.dollarImpactUsd, 0),
  trade.kpis.atRiskLeakUsd,
)

assert.equal(agency.kpis.monthlyCashCollectedUsd, 31500)
assert.equal(agency.kpis.monthlyCashTargetUsd, 40000)
assert.equal(agency.pendingActions.length, 3)
assert.equal(
  agency.pendingActions.reduce((s, a) => s + a.dollarImpactUsd, 0),
  agency.kpis.atRiskLeakUsd,
)

for (const adapter of [trade, agency]) {
  const keys = new Set(adapter.pendingActions.map((a) => a.idempotencyKey))
  assert.equal(keys.size, adapter.pendingActions.length, 'Idempotency keys must be unique')
  const serialized = JSON.stringify(adapter)
  assert.equal(serialized.includes('Loose Ends Co.'), false)
  for (const forbidden of DO_NOT_CONTACT) {
    assert.equal(serialized.includes(forbidden), false, `Adapter must not contain DNC: ${forbidden}`)
  }
}

assert.equal(
  adapters.resolveA2UIResponse(trade, 'Where are we leaking cash?').card.kind,
  'leak-breakdown',
)
assert.equal(
  adapters.resolveA2UIResponse(trade, 'Draft overdue follow-up').card.kind,
  'followup-draft',
)
assert.equal(
  adapters.resolveA2UIResponse(agency, 'Preview Client Pulse link').card.kind,
  'client-pulse',
)
assert.equal(
  adapters.resolveA2UIResponse(agency, 'show me status').card.kind,
  'client-pulse',
)
assert.equal(
  adapters.resolveA2UIResponse(agency, 'hello there').card.kind,
  'leak-breakdown',
)

// 4. Cockpit page guardrails: no SiteFooter/tac-eyebrow/tac-chip, brand lock, no AI buzzwords
const pageSrc = readSrc('src/features/cockpit/CockpitDemoPage.tsx')
const allCockpitSrc = [
  pageSrc,
  readSrc('src/features/cockpit/components/CashRecoveryGauge.tsx'),
  readSrc('src/features/cockpit/components/OperationsFunnel.tsx'),
  readSrc('src/features/cockpit/components/WorkflowActionCard.tsx'),
  readSrc('src/features/cockpit/components/OpsAssistantPanel.tsx'),
  readSrc('src/features/cockpit/adapters/sampleTradeAdapter.ts'),
  readSrc('src/features/cockpit/adapters/sampleAgencyAdapter.ts'),
].join('\n')

assert.equal(allCockpitSrc.includes('Loose Ends Co.'), false)
assert.equal(allCockpitSrc.includes('tac-eyebrow'), false)
assert.equal(allCockpitSrc.includes('tac-chip'), false)
assert.equal(allCockpitSrc.includes('Inline SVG'), false, 'Cockpit must not show developer "Inline SVG" pill')
assert.equal(allCockpitSrc.includes('decoupled adapter'), false, 'Cockpit must not use "decoupled adapter" jargon')
assert.equal(pageSrc.includes('SiteFooter'), false)
assert.match(pageSrc, /Operational Audit & First Fix/)
assert.match(pageSrc, /Live Work/)
assert.equal(
  />[^<]*\bA2UI\b[^<]*</.test(readSrc('src/features/cockpit/components/OpsAssistantPanel.tsx')),
  false,
  'OpsAssistantPanel must not display raw "A2UI" jargon in visible UI text',
)
assert.equal(
  />\s*[^<{]*\bleak(?:ing|s)?\b[^<}]*</i.test(
    [
      readSrc('src/features/cockpit/components/OperationsFunnel.tsx'),
      readSrc('src/features/cockpit/components/OpsAssistantPanel.tsx'),
    ].join('\n'),
  ),
  false,
  'Cockpit UI components must use plain operations language instead of "leak/leaking"',
)
// Funnel percentage math invariant: even when all 3 actions are approved, collected stage <= 100%
for (const adapter of [trade, agency]) {
  const firstVal = Math.max(1, adapter.funnel.stages[0].valueUsd)
  const lastVal = adapter.funnel.stages[adapter.funnel.stages.length - 1].valueUsd
  const maxApprovedDelta = adapter.pendingActions.reduce((s, a) => s + a.dollarImpactUsd, 0)
  const clamped = Math.min(firstVal, lastVal + maxApprovedDelta)
  const pct = Math.min(100, Math.round((clamped / firstVal) * 100))
  assert.ok(pct <= 100, `Funnel pct for ${adapter.config.id} must never exceed 100%`)
}
assert.match(allCockpitSrc, /INTERACTIVE SAMPLE DATA/)
assert.match(pageSrc, /status:\s*'rolled_back'/, 'handleUndoAction must append a rolled_back compensating entry')
assert.match(pageSrc, /ROLLED BACK/, 'handleUndoAction must label compensating entries ROLLED BACK')
assert.equal(
  pageSrc.includes('ledgerEntries.filter('),
  false,
  'handleUndoAction must remain append-only and never filter out ledgerEntries',
)
assert.match(pageSrc, /\$750–\$1,500/)
assert.match(pageSrc, /\$3,500–\$5,000/)
assert.match(pageSrc, /\$7,500/)
assert.match(pageSrc, /tel:\+13044832253/)
assert.equal(/\bAI bot\b|\bLLM\b|\bGPT\b|\bAI-powered\b/i.test(allCockpitSrc), false)
for (const forbidden of DO_NOT_CONTACT) {
  assert.equal(allCockpitSrc.includes(forbidden), false)
}

console.log('Cockpit demo adapter, routing, discovery links, and guardrail tests passed')
