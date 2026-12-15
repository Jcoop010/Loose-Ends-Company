import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readSrc } from './helpers/load-src-module.mjs'

const vercelConfig = JSON.parse(readSrc('vercel.json'))
const landingPage = readSrc('src/features/landing/LandingPage.tsx')
const pricing = readSrc('src/lib/pricing.ts')
const edgeFunctions = readSrc('src/lib/edgeFunctions.ts')

// Brief 002: /revenue-checkup.html is retired and must redirect to the homepage.
assert.ok(!existsSync(new URL('../public/revenue-checkup.html', import.meta.url)), 'revenue-checkup.html is retired')
assert.ok(
  vercelConfig.redirects.some(r => r.source === '/revenue-checkup.html' && r.destination === '/'),
  'Old /revenue-checkup.html links redirect to /',
)

// One offer: primary CTA leads to the Free 48-Hour QuickBooks Leak Audit ($500+ found or $0).
assert.match(landingPage, /Get My Free 48-Hour Leak Audit/)
assert.match(landingPage, /href="#audit"/)
assert.match(landingPage, /\$500\+ in real, collectable leaks in 48 hours/)
assert.doesNotMatch(landingPage, /Free 10-Minute|Request a Demo \/ Leak ROI/)
assert.match(landingPage, /Built by Loose Ends Co\. · Parkersburg, WV/)
assert.match(pricing, /\$199/)
assert.match(landingPage, /navigate\('\/demo'\)/)
assert.match(landingPage, /navigate\('\/dashboard'\)/)
assert.match(edgeFunctions, /create-subscription-checkout/)
assert.match(edgeFunctions, /checkout\.stripe\.com/)

console.log('Sales journey copy and secure checkout link guards passed')
