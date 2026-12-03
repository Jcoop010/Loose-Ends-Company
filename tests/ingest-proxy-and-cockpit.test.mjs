import assert from 'node:assert/strict'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import test from 'node:test'
import { forwardIngest, ingestWebhookUrl } from '../api/_lib/forwardIngest.mjs'
import { findApiImportProblems } from '../scripts/check-api-imports.mjs'
import { installDomGlobals, loadSrcModule } from './helpers/load-src-module.mjs'

test('api routes only import resolvable local modules', () => {
  assert.deepEqual(findApiImportProblems(), [])
})

test('vercel ingest routes forward the raw body and signature headers', async () => {
  const raw = '{"idempotency_key":"evt-1","mode":"shadow"}'
  let seen
  const result = await forwardIngest(async (url, init) => {
    seen = { url, init }
    return {
      status: 200,
      headers: { get: name => (name === 'content-type' ? 'application/json' : null) },
      async text() { return '{"status":"accepted","books_posted":false}' },
    }
  }, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer lei_abc',
      'Content-Type': 'application/json',
      'X-LooseEnds-Signature': 'sha256=deadbeef',
      'X-LooseEnds-Timestamp': '1700000000',
      Host: 'looseendsos.app',
    },
    body: raw,
  }, 'https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/ingest-records')
  assert.equal(seen.url, 'https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/ingest-records')
  assert.equal(seen.init.headers.authorization, 'Bearer lei_abc')
  assert.equal(seen.init.headers['x-looseends-signature'], 'sha256=deadbeef')
  assert.equal(seen.init.headers['x-looseends-timestamp'], '1700000000')
  assert.equal(seen.init.headers['content-type'], 'application/json')
  assert.equal(seen.init.headers.host, undefined)
  assert.equal(Buffer.from(seen.init.body).toString(), raw)
  assert.equal(result.status, 200)
  assert.equal(result.body, '{"status":"accepted","books_posted":false}')
  assert.equal(ingestWebhookUrl('jobber'), 'https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/ingest-webhook/jobber')
  assert.throws(() => ingestWebhookUrl(''), /source slug/)
})

test('cockpit lenses emphasize different parts of the same ledger', () => {
  const { cockpitLens, kpiPresentation, projectWorkspaceOperations, demoOperationsView, exceptionsForLens } = loadSrcModule('src/lib/jobs/operationsCockpit.ts')
  const founder = cockpitLens('founder')
  const floor = cockpitLens('operations')
  const books = cockpitLens('bookkeeper')
  assert.deepEqual(founder.kpis, ['margin', 'cash', 'ar'])
  assert.deepEqual(floor.kpis, ['jobs', 'purchase_orders', 'stock'])
  assert.deepEqual(books.kpis, ['ar', 'ap', 'duplicates'])
  assert.ok(floor.exceptionKinds.includes('po_short_ship'))
  assert.ok(floor.exceptionKinds.includes('low_stock'))
  assert.ok(!floor.exceptionKinds.includes('overdue_ar'))
  assert.ok(books.panels.includes('ledger'))
  assert.ok(!founder.panels.includes('ledger'))

  const empty = projectWorkspaceOperations({
    asOf: '2026-12-03',
    invoices: [],
    bills: [],
    jobs: [],
    purchaseOrders: [],
    stock: [],
    vendorCharges: [],
    prices: [],
    ledgerEntries: [],
    ledgerActions: [],
  })
  assert.equal(empty.source, 'workspace')
  assert.equal(empty.exceptions.length, 0)
  assert.equal(kpiPresentation(empty, 'founder')[0].value, 'No jobs')

  const demo = demoOperationsView()
  assert.equal(demo.source, 'demo')
  assert.ok(exceptionsForLens(demo.exceptions, 'founder').some(item => item.record_id === 'ar' || item.title.includes('INV-220') || item.kind === 'overdue_ar'))
  assert.ok(exceptionsForLens(demo.exceptions, 'operations').some(item => item.kind === 'po_short_ship'))
  assert.ok(exceptionsForLens(demo.exceptions, 'bookkeeper').some(item => item.kind === 'duplicate_vendor_charge'))
})

test('signed-in operations cockpit does not render the demo book', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url: 'https://looseendsos.app/dashboard/operate' })
  const w = installDomGlobals(dom)
  w.scrollTo = () => {}
  const opts = {
    globals: { window: w, document: w.document, history: w.history, KeyboardEvent: w.KeyboardEvent },
    cache: new Map(),
  }
  const { ToastProvider } = loadSrcModule('src/components/ui/Toast.tsx', opts)
  const { RouterProvider } = loadSrcModule('src/state/RouterContext.tsx', opts)
  const { OperationsOsWorkbench } = loadSrcModule('src/features/workspaces/operations-os/OperationsOsWorkbench.tsx', opts)
  const { projectWorkspaceOperations } = loadSrcModule('src/lib/jobs/operationsCockpit.ts', opts)
  const empty = projectWorkspaceOperations({
    asOf: '2026-12-03', invoices: [], bills: [], jobs: [], purchaseOrders: [], stock: [],
    vendorCharges: [], prices: [], ledgerEntries: [], ledgerActions: [],
  })
  const root = createRoot(w.document.getElementById('root'))
  try {
    await act(async () => {
      root.render(React.createElement(ToastProvider, null,
        React.createElement(RouterProvider, { initialPath: '/dashboard/operate' },
          React.createElement(OperationsOsWorkbench, {
            workspaceId: 'ws-live',
            variant: 'workspace',
            loadWorkspace: async () => empty,
          }))))
    })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) })
    const liveText = w.document.body.textContent
    assert.equal(w.document.querySelector('[data-source]')?.getAttribute('data-source'), 'workspace')
    assert.match(liveText, /No exceptions are open on this workspace/)
    assert.equal(liveText.includes('INV-220'), false)
    assert.equal(liveText.includes('Midwest Supply'), false)
    assert.match(liveText, /Gross margin/)

    const floor = [...w.document.querySelectorAll('button')].find(button => button.textContent === 'Operations & Floor')
    await act(async () => { floor.click() })
    const floorText = w.document.body.textContent
    assert.equal(w.document.querySelector('[data-cockpit]')?.getAttribute('data-cockpit'), 'operations')
    assert.match(floorText, /Purchase orders/)
    assert.equal(floorText.includes('Gross margin'), false)
    assert.match(floorText, /No exceptions are open on this workspace/)

    const book = [...w.document.querySelectorAll('button')].find(button => button.textContent === 'Bookkeeper')
    await act(async () => { book.click() })
    assert.match(w.document.body.textContent, /Open payables/)
    assert.match(w.document.body.textContent, /Agent Action Ledger/)
    assert.equal(w.document.body.textContent.includes('No agent actions are posted on this workspace.'), true)
  } finally {
    await act(async () => { root.unmount() })
    w.close()
  }
})
