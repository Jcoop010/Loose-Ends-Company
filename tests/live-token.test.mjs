import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  allowLiveTokenRequest,
  buildLiveInteractionRequest,
  createLiveInteraction,
  isSameOriginRequest,
  LIVE_MODEL,
} from '../api/_lib/liveToken.mjs'

const request = buildLiveInteractionRequest()

// Live interactions must be stateless and scoped to the duplex live model.
assert.equal(request.model, 'gemini-live-duplex-1')
assert.equal(LIVE_MODEL, 'gemini-live-duplex-1')
assert.equal(request.store, false)
assert.equal(typeof request.system_instruction, 'string')
assert.ok(request.system_instruction.length > 100)
assert.equal(request.tools.length, 3)
for (const tool of request.tools) {
  assert.equal(tool.type, 'function')
  assert.equal(typeof tool.name, 'string')
  assert.equal(tool.parameters.type, 'object')
  assert.ok(Array.isArray(tool.parameters.required))
}
assert.deepEqual(
  request.tools.map(tool => tool.name).sort(),
  ['flag_change_order', 'stage_estimate_line_item', 'stage_field_note'],
)
assert.ok(request.generation_config.speech_config.length > 0)

// Drift guard: the server-owned interaction config must match the client
// declarations in src/features/field-copilot/fieldTools.ts.
const fieldToolsSource = readFileSync(
  new URL('../src/features/field-copilot/fieldTools.ts', import.meta.url),
  'utf8',
)
const declarationsStart = fieldToolsSource.indexOf('export const FIELD_TOOL_DECLARATIONS')
const declarationsEnd = fieldToolsSource.indexOf('export const FIELD_SYSTEM_INSTRUCTION')
assert.ok(declarationsStart >= 0 && declarationsEnd > declarationsStart)
const clientToolNames = [
  ...fieldToolsSource
    .slice(declarationsStart, declarationsEnd)
    .matchAll(/name: '(stage_estimate_line_item|stage_field_note|flag_change_order)'/g),
].map(match => match[1])
assert.deepEqual(clientToolNames.sort(), request.tools.map(tool => tool.name).sort())

const promptStart = fieldToolsSource.indexOf('export const FIELD_SYSTEM_INSTRUCTION = [')
const promptEnd = fieldToolsSource.indexOf("].join(' ')", promptStart)
assert.ok(promptStart >= 0 && promptEnd > promptStart)
const clientPrompt = [
  ...fieldToolsSource
    .slice(promptStart, promptEnd)
    .matchAll(/'([^']*)'/g),
].map(match => match[1]).join(' ')
assert.equal(request.system_instruction, clientPrompt)

// createLiveInteraction creates the interaction, then mints its scoped token.
{
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init })
    if (String(url).endsWith('/v1beta/interactions')) {
      return new Response(JSON.stringify({ id: 'int_test_123' }), { status: 200 })
    }
    return new Response(
      JSON.stringify({ auth_token: 'auth_tokens/test', expires_at: '2026-12-17T01:00:00Z' }),
      { status: 200 },
    )
  }

  const result = await createLiveInteraction('server-key', fetchImpl)
  assert.deepEqual(result, {
    interactionId: 'int_test_123',
    authToken: 'auth_tokens/test',
    model: 'gemini-live-duplex-1',
    expiresAt: '2026-12-17T01:00:00Z',
  })

  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/interactions')
  assert.equal(calls[0].init.headers['x-goog-api-key'], 'server-key')
  assert.equal(JSON.parse(calls[0].init.body).store, false)
  assert.equal(
    calls[1].url,
    'https://generativelanguage.googleapis.com/v1beta/interactions/int_test_123/auth_tokens',
  )
  assert.ok(Date.parse(JSON.parse(calls[1].init.body).expire_time) > Date.now())
}

// Upstream failures surface as errors (the route converts them to demoFallback).
await assert.rejects(
  createLiveInteraction('server-key', async () =>
    new Response(JSON.stringify({ error: { message: 'quota' } }), { status: 429 }),
  ),
  /failed \(429\)/,
)
await assert.rejects(
  createLiveInteraction('server-key', async () => new Response(JSON.stringify({}), { status: 200 })),
  /did not include an id/,
)
await assert.rejects(createLiveInteraction(''), /GEMINI_API_KEY is required/)

// Same-origin + rate limit guards.
assert.equal(isSameOriginRequest({ headers: { origin: 'https://looseendsos.app', host: 'looseendsos.app' } }), true)
assert.equal(isSameOriginRequest({ headers: { origin: 'https://evil.example', host: 'looseendsos.app' } }), false)
assert.equal(isSameOriginRequest({ headers: {} }), true)
const bucketKey = `test-${Math.random()}`
for (let i = 0; i < 12; i += 1) assert.equal(allowLiveTokenRequest(bucketKey, 1000), true)
assert.equal(allowLiveTokenRequest(bucketKey, 1000), false)
assert.equal(allowLiveTokenRequest(bucketKey, 1000 + 61_000), true)

// The API handler returns { demoFallback: true } when GEMINI_API_KEY is unset.
{
  const { default: handler } = await import('../api/live-token.mjs')
  const saved = process.env.GEMINI_API_KEY
  delete process.env.GEMINI_API_KEY
  const res = {
    statusCode: 0,
    payload: null,
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.payload = body
      return this
    },
  }
  await handler({ method: 'POST', headers: {}, socket: {} }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.demoFallback, true)
  assert.match(res.payload.error, /simulated field walkthrough/)
  if (saved === undefined) delete process.env.GEMINI_API_KEY
  else process.env.GEMINI_API_KEY = saved
}

console.log('PASS: live interaction token + fallback contract')
