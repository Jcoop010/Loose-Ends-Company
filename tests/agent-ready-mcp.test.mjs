import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import mcpHandler from '../api/well-known-mcp.mjs'
import { findApiImportProblems } from '../scripts/check-api-imports.mjs'
import { installDomGlobals, loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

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

// 1. API imports remain self-contained
assert.deepEqual(findApiImportProblems(), [])

// 2. public/llms.txt brand lock, exact 4-layer ladder, live links, zero DNC
const llmsTxt = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8')
for (const required of [
  'Loose Ends OS',
  'Justin Cooper',
  'Parkersburg, WV',
  '(304) 483-2253',
  'justin@looseendsos.app',
  'https://www.looseendsos.app/work',
  'https://looseendsos.app/check',
  'https://www.looseendsos.app/.well-known/mcp',
  'https://alcardwell-music.vercel.app',
  '$249',
  '$500',
  '$2,500–$4,500',
  '$2,500',
  '$750–$1,500',
  '$1,000/mo',
  '$199/mo',
  '$499/mo',
  'SAP',
  'QuickBooks',
  'Zoho Books',
  'IFS',
  'Sage 100',
]) {
  assert.ok(llmsTxt.includes(required), `public/llms.txt missing: ${required}`)
}
assert.equal(llmsTxt.includes('Loose Ends Co.'), false, 'Must never use "Loose Ends Co."')
for (const forbidden of DO_NOT_CONTACT) {
  assert.equal(llmsTxt.includes(forbidden), false, `public/llms.txt must not list DNC: ${forbidden}`)
}

// 3. vercel.json rewrite + /llms.txt header + aligned ard.json
const ardPath = new URL('../public/.well-known/ard.json', import.meta.url)
assert.ok(existsSync(ardPath))
const ardJson = JSON.parse(readFileSync(ardPath, 'utf8'))
assert.match(ardJson.description, /single-database business operations OS/i)
assert.match(ardJson.description, /\/check/)
assert.equal(ardJson.description.includes('Loose Ends Co.'), false)
assert.equal(/revenue-leak/i.test(ardJson.description), false)
const vercelConfig = JSON.parse(readSrc('vercel.json'))
assert.ok(
  vercelConfig.rewrites.some(
    rule => rule.source === '/.well-known/mcp' && rule.destination === '/api/well-known-mcp',
  ),
  'vercel.json must rewrite /.well-known/mcp to /api/well-known-mcp',
)
assert.ok(
  vercelConfig.headers.some(rule => rule.source === '/llms\\.txt'),
  'vercel.json must set headers for /llms.txt',
)

// 4. Public MCP endpoint: OPTIONS, GET, initialize, tools/list, tools/call, error codes, PUT
{
  const res = createMockRes()
  mcpHandler({ method: 'OPTIONS' }, res)
  assert.equal(res.statusCode, 204)
  assert.equal(res.headers['access-control-allow-origin'], '*')
  assert.match(res.headers['access-control-allow-methods'], /POST/)
}

{
  const res = createMockRes()
  mcpHandler({ method: 'GET' }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['access-control-allow-origin'], '*')
  assert.equal(res.payload.permissions, 'read-only')
  assert.equal(res.payload.brand, 'Loose Ends OS')
  assert.equal(res.payload.tools.length, 3)
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.jsonrpc, '2.0')
  assert.equal(res.payload.id, 1)
  assert.equal(res.payload.result.protocolVersion, '2025-03-26')
  assert.equal(res.payload.result.serverInfo.name, 'loose-ends-os-public-mcp')
}

{
  const res = createMockRes()
  mcpHandler({ method: 'POST', body: { jsonrpc: '2.0', id: 2, method: 'tools/list' } }, res)
  assert.equal(res.statusCode, 200)
  const toolNames = res.payload.result.tools.map(tool => tool.name)
  assert.deepEqual(toolNames, [
    'get_services_and_pricing',
    'list_live_work',
    'get_contact_and_booking',
  ])
  for (const tool of res.payload.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true)
    assert.equal(tool.annotations.destructiveHint, false)
  }
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_services_and_pricing', arguments: {} },
      },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  const data = res.payload.result.structuredContent
  assert.equal(data.tiers.length, 4)
  assert.deepEqual(data.erpExperience, ['SAP', 'QuickBooks', 'Zoho Books', 'IFS', 'Sage 100'])
  const serialized = JSON.stringify(data)
  assert.equal(serialized.includes('Loose Ends Co.'), false)
  for (const forbidden of DO_NOT_CONTACT) {
    assert.equal(serialized.includes(forbidden), false)
  }
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'get_services_and_pricing', arguments: { tier: 4 } },
      },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.result.structuredContent.tiers.length, 1)
  assert.equal(res.payload.result.structuredContent.tiers[0].tier, 4)
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'list_live_work', arguments: {} },
      },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  const work = res.payload.result.structuredContent
  const serialized = JSON.stringify(work)
  assert.ok(serialized.includes('https://www.looseendsos.app/work'))
  assert.ok(serialized.includes('https://alcardwell-music.vercel.app'))
  assert.ok(serialized.includes('Interactive 3D configurators'))
  assert.ok(serialized.includes('NDT inspection lenses'))
  assert.ok(serialized.includes('Persistent audio'))
  assert.ok(serialized.includes('Mobile lead drawers'))
  for (const forbidden of DO_NOT_CONTACT) {
    assert.equal(serialized.includes(forbidden), false)
  }
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'get_contact_and_booking', arguments: {} },
      },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  const contact = res.payload.result.structuredContent
  assert.equal(contact.email, 'justin@looseendsos.app')
  assert.equal(contact.phone, '(304) 483-2253')
  assert.equal(contact.checkUrl, 'https://looseendsos.app/check')
  assert.equal(contact.workUrl, 'https://www.looseendsos.app/work')
  assert.equal(contact.stripeLaunchDepositUrl, 'https://buy.stripe.com/28E9AU2de1IybT64Fy7Zu0a')
}

{
  const res = createMockRes()
  mcpHandler({ method: 'POST', body: { jsonrpc: '2.0', id: 7, method: 'unknown/method' } }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.error.code, -32601)
}

{
  const res = createMockRes()
  mcpHandler(
    {
      method: 'POST',
      body: { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'nonexistent_tool' } },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.error.code, -32602)
}

{
  const res = createMockRes()
  mcpHandler({ method: 'POST', body: '{not-valid-json' }, res)
  assert.equal(res.statusCode, 400)
  assert.equal(res.payload.error.code, -32700)
}

{
  const res = createMockRes()
  mcpHandler({ method: 'PUT' }, res)
  assert.equal(res.statusCode, 405)
  assert.match(res.headers.allow, /POST/)
}

// 5. WebMCP progressive enhancement: no-op without document.modelContext; registers/executes/cleans up with it
{
  const dom = new JSDOM('<!doctype html><body><div id="audit"></div></body>', {
    url: 'https://www.looseendsos.app/',
  })
  const w = installDomGlobals(dom)
  try {
    const webMcp = loadSrcModule('src/lib/webMcp.ts', {
      globals: { window: w, document: w.document, CustomEvent: w.CustomEvent },
      cache: new Map(),
    })

    // No modelContext -> safe no-op
    const noopCleanup = webMcp.registerLooseEndsWebMcpTools({ navigate: () => {} })
    assert.equal(typeof noopCleanup, 'function')
    assert.doesNotThrow(() => noopCleanup())

    // With modelContext -> registers all 3 tools and cleans up on unmount
    const registered = new Map()
    const unregistered = []
    w.document.modelContext = {
      registerTool(tool) {
        registered.set(tool.name, tool)
        return () => {
          unregistered.push(tool.name)
          registered.delete(tool.name)
        }
      },
    }

    const navigatedTo = []
    const events = []
    w.addEventListener(webMcp.PREFILL_INQUIRY_EVENT, evt => events.push(evt.detail))

    const cleanup = webMcp.registerLooseEndsWebMcpTools({
      navigate: to => navigatedTo.push(to),
    })

    assert.deepEqual([...registered.keys()], [
      'looseends_get_offers',
      'looseends_open_csv_check',
      'looseends_prefill_inquiry',
    ])

    const offersResult = registered.get('looseends_get_offers').execute({ tier: 1 })
    assert.equal(offersResult.tiers.length, 1)
    assert.equal(offersResult.tiers[0].tier, 1)

    const checkResult = registered.get('looseends_open_csv_check').execute({})
    assert.equal(checkResult.ok, true)
    assert.deepEqual(navigatedTo, ['/check'])

    const prefillResult = registered.get('looseends_prefill_inquiry').execute({
      name: 'Taylor',
      business: 'Riverfront HVAC',
      email: 'taylor@riverfronthvac.com',
      phone: '304-555-0199',
      notes: 'Unbilled service calls',
    })
    assert.equal(prefillResult.submitted, false)
    assert.equal(events.length, 1)
    assert.equal(events[0].business, 'Riverfront HVAC')
    assert.deepEqual(webMcp.consumePendingInquiryPrefill()?.name, 'Taylor')

    cleanup()
    assert.equal(registered.size, 0)
    assert.equal(unregistered.length, 3)
  } finally {
    w.close()
  }
}

// 6. Footer link & declarative WebMCP form attributes invariants
const footerSrc = readSrc('src/components/layout/SiteFooter.tsx')
assert.match(footerSrc, /href="\/\.well-known\/mcp"/)
assert.match(footerSrc, /Agent-Ready · MCP/)
assert.equal(/href="\/\.well-known\/mcp"[\s\S]{0,120}handleLink/.test(footerSrc), false)

const formSrc = readSrc('src/features/landing/PublicAuditLeadForm.tsx')
assert.match(formSrc, /toolname="looseends_request_readonly_audit"/)
assert.match(formSrc, /tooldescription="/)
assert.match(formSrc, /PREFILL_INQUIRY_EVENT/)

// 7. /work showcase route, footer phone, BrandLogo eager loading, and /demo/pipeline clean copy
const { parseAppLocation } = loadSrcModule('src/state/RouterContext.tsx')
assert.equal(parseAppLocation('/work').topRoute, 'work')
assert.ok(
  vercelConfig.rewrites.some(
    rule => rule.source === '/work' && rule.destination === '/index.html',
  ),
  'vercel.json must rewrite /work to /index.html',
)
assert.match(footerSrc, /href="tel:\+13044832253"/)
assert.match(footerSrc, /\(304\) 483-2253/)

const brandLogoSrc = readSrc('src/components/ui/BrandLogo.tsx')
assert.match(brandLogoSrc, /loading="eager"/)
assert.match(brandLogoSrc, /decoding="sync"/)

const demoPageSrc = readSrc('src/features/demo/DemoWorkspacePage.tsx')
assert.equal(demoPageSrc.includes('(`granted`)'), false, 'DemoWorkspacePage must not render literal backticks around granted')

console.log('Agent-ready llms.txt, public MCP endpoint, WebMCP bridge, and footer link checks passed')
