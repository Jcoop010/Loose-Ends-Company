import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { loadSrcModule, readSrc, repoRoot } from './helpers/load-src-module.mjs'

// 1. PostHog client config, privacy allowlist, and non-browser no-op
const posthog = loadSrcModule('src/lib/posthog.ts')
assert.equal(posthog.POSTHOG_ENABLED, false, 'PostHog must stay disabled without an explicit opt-in')
assert.equal(posthog.POSTHOG_PROJECT_API_KEY, '')
assert.equal(posthog.POSTHOG_API_HOST, 'https://us.i.posthog.com')

const sanitized = posthog.sanitizeFunnelProperties({
  source: 'file_upload',
  tier: 'Bookkeeping Firm Partner',
  fileName: 'Acme-HVAC-client.csv',
  amount: '$9,860',
  counterparty: 'Acme HVAC',
})
assert.deepEqual(sanitized, {
  surface: 'check',
  source: 'file_upload',
  tier: 'Bookkeeping Firm Partner',
})

assert.doesNotThrow(() => posthog.initPostHog())
assert.doesNotThrow(() => posthog.captureCheckFunnelEvent('csv_uploaded', { source: 'file_upload' }))

const posthogSrc = readSrc('src/lib/posthog.ts')
assert.ok(posthogSrc.includes("person_profiles: 'identified_only'"))
assert.ok(posthogSrc.includes('maskAllInputs: true'))
assert.ok(posthogSrc.includes('autocapture: false'))
assert.ok(posthogSrc.includes('VITE_POSTHOG_ENABLED'))
assert.ok(posthogSrc.includes('if (!POSTHOG_ENABLED'))

const mainSrc = readSrc('src/main.tsx')
assert.ok(mainSrc.includes('initPostHog()'), 'client entry must initialize PostHog')

// 2. /check polish: shared pricing, high-contrast result text, funnel events, replay masking
const pageSrc = readSrc('src/features/check/InstantLeakCheckPage.tsx')
const pricingSrc = readSrc('src/lib/pricing.ts')
// Public price sheet: free check, $249 pilot, $199/mo, $999/yr, $499/mo partner, $1,500 sprint.
assert.ok(pricingSrc.includes("name: 'Free 60-Sec Browser-Local Check'"))
assert.ok(pricingSrc.includes("name: 'Done-For-You 48-Hr Pilot'"))
assert.ok(pricingSrc.includes("price: '$249'"))
assert.ok(pricingSrc.includes("name: 'Single-Shop Unlimited Seats'"))
assert.ok(pricingSrc.includes("price: '$199'"))
assert.ok(pricingSrc.includes("name: 'Founding 10 Annual Pass'"))
assert.ok(pricingSrc.includes("name: 'Bookkeeping Firm Partner License'"))
assert.ok(pricingSrc.includes('20% recurring rev-share'))
assert.ok(pricingSrc.includes("name: '48-Hr Deep Recovery Sprint'"))
// Result figures stay high-contrast on the paper worksheet and use mono tabular numerals.
assert.ok(pageSrc.includes('text-[#FB923C]'))
assert.ok(pageSrc.includes('text-[#34D399]'))
assert.ok(pageSrc.includes('fd-mono'))
assert.equal(pageSrc.includes('text-3xl font-extrabold text-white tabular-nums'), false)

for (const event of ['sample_csv_clicked', 'csv_uploaded', 'checkout_tier_clicked']) {
  assert.ok(pageSrc.includes(`captureCheckFunnelEvent('${event}'`), `missing ${event} capture`)
}
assert.ok(pageSrc.includes('ph-mask'), 'sensitive result text must be masked in session replay')
assert.ok(pageSrc.includes('ph-no-capture'), 'CSV file input must be blocked from session replay')
assert.equal(/captureCheckFunnelEvent\([^)]*file\.name/.test(pageSrc), false)
assert.equal(/captureCheckFunnelEvent\([^)]*(amount|price|total)/i.test(pageSrc), false)

// 3. GEO FAQ content: four topics, 40-60 word answer-first snippets with concrete facts
const { FAQ_ITEMS } = loadSrcModule('src/features/landing/FaqSection.tsx')
assert.equal(FAQ_ITEMS.length, 4)
const expectedTopics = ['QuickBooks, Jobber, and Gusto', '/check', '1099-NEC', '$499/mo']
FAQ_ITEMS.forEach((item, index) => {
  assert.ok(
    `${item.question} ${item.answer}`.includes(expectedTopics[index]),
    `FAQ item ${index + 1} must cover "${expectedTopics[index]}"`,
  )
  const wordCount = item.answer.trim().split(/\s+/).length
  assert.ok(
    wordCount >= 40 && wordCount <= 60,
    `FAQ answer ${index + 1} has ${wordCount} words; GEO answers must stay 40-60`,
  )
})
assert.ok(FAQ_ITEMS[1].answer.includes('Transaction Type, Status, Amount'))
assert.ok(FAQ_ITEMS[2].answer.includes('$2,000'))
assert.ok(FAQ_ITEMS[2].answer.includes('February 1, 2027'))
assert.ok(FAQ_ITEMS[3].answer.includes('15 clients'))
assert.ok(FAQ_ITEMS[3].answer.includes('20%'))

// 4. index.html JSON-LD stays parseable and in sync with the visible FAQ
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8')
const jsonLdBlocks = [
  ...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
].map(match => JSON.parse(match[1]))
assert.equal(jsonLdBlocks.length, 2)

const softwareApplication = jsonLdBlocks.find(block => block['@type'] === 'SoftwareApplication')
const faqPage = jsonLdBlocks.find(block => block['@type'] === 'FAQPage')
assert.ok(softwareApplication, 'SoftwareApplication JSON-LD missing from index.html')
assert.equal(softwareApplication.name, 'Loose Ends OS')
assert.equal(softwareApplication.offers.price, '199')
assert.equal(softwareApplication.offers.priceCurrency, 'USD')

assert.ok(faqPage, 'FAQPage JSON-LD missing from index.html')
assert.deepEqual(
  faqPage.mainEntity.map(entry => ({
    question: entry.name,
    answer: entry.acceptedAnswer.text,
  })),
  FAQ_ITEMS.map(item => ({ question: item.question, answer: item.answer })),
)

console.log('PostHog privacy, /check polish, and GEO FAQ/JSON-LD tests passed')
