import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readSrc } from './helpers/load-src-module.mjs'

const vercelConfig = JSON.parse(readSrc('vercel.json'))
const landingPage = readSrc('src/features/landing/LandingPage.tsx')
const edgeFunctions = readSrc('src/lib/edgeFunctions.ts')

// Brief 002: /revenue-checkup.html is retired and must redirect to the homepage.
assert.ok(!existsSync(new URL('../public/revenue-checkup.html', import.meta.url)), 'revenue-checkup.html is retired')
assert.ok(
  vercelConfig.redirects.some(r => r.source === '/revenue-checkup.html' && r.destination === '/'),
  'Old /revenue-checkup.html links redirect to /',
)

// The live homepage sells the $199/mo unlimited-seats workspace.
// The hero CTA is Start Free Shadow Audit.
assert.match(landingPage, /Start Free Shadow Audit/)
assert.match(landingPage, /Start Workspace \(\$199\/mo\)/)
assert.match(landingPage, /href="#audit"/)
assert.match(landingPage, /\$500\+ in hidden leaks in 48 hours—or pay nothing\./)
assert.doesNotMatch(landingPage, /\$249|href="#pilot"/)
const checkout = readSrc('supabase/functions/create-subscription-checkout/index.ts')
assert.match(checkout, /STRIPE_PRICE_ID_REVENUE_RECOVERY/)
assert.doesNotMatch(checkout, /\$249|24900/)
assert.doesNotMatch(landingPage, /Free 10-Minute|Request a Demo \/ Leak ROI|Loose Ends Co\./)
assert.match(landingPage, /\$199/)
assert.match(landingPage, /navigate\('\/demo'\)/)
assert.match(landingPage, /navigate\('\/dashboard'\)/)
assert.match(edgeFunctions, /create-subscription-checkout/)
assert.match(edgeFunctions, /checkout\.stripe\.com/)

console.log('Sales journey copy and secure checkout link guards passed')
