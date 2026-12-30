import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  ALLOWED_PROD_CORS_ORIGINS,
  allowLiveTokenRequest,
  buildLiveInteractionRequest,
  checkDuplexMonthlyQuota,
  createLiveInteraction,
  DUPLEX_DEFAULT_MONTHLY_MINUTES,
  DUPLEX_HIDDEN_DISCONNECT_MS,
  DUPLEX_IDLE_TIMEOUT_SECONDS,
  DUPLEX_MAX_SESSION_SECONDS,
  DUPLEX_WARNING_REMAINING_SECONDS,
  extractBearerToken,
  getDuplexMonthlyUsage,
  isSameOriginRequest,
  LIVE_MODEL,
  recordDuplexSessionStart,
  recordDuplexSessionStop,
  resetDuplexUsageStore,
  resolveAllowedCorsOrigin,
  resolveDuplexMonthlyLimitSeconds,
  verifySupabaseUserJwt,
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

// JWT auth + CORS restrictions on /api/live-token.
{
  assert.deepEqual(ALLOWED_PROD_CORS_ORIGINS, [
    'https://www.looseendsos.app',
    'https://looseendsos.app',
  ])
  assert.equal(resolveAllowedCorsOrigin('https://www.looseendsos.app', { VERCEL_ENV: 'production' }), 'https://www.looseendsos.app')
  assert.equal(resolveAllowedCorsOrigin('https://looseendsos.app', { VERCEL_ENV: 'production' }), 'https://looseendsos.app')
  assert.equal(resolveAllowedCorsOrigin('http://localhost:5173', { VERCEL_ENV: 'development' }), 'http://localhost:5173')
  assert.equal(resolveAllowedCorsOrigin('http://127.0.0.1:4173', {}), 'http://127.0.0.1:4173')
  assert.equal(resolveAllowedCorsOrigin('http://localhost:5173', { VERCEL_ENV: 'production' }), null)
  assert.equal(resolveAllowedCorsOrigin('http://127.0.0.1:4173', { NODE_ENV: 'production' }), null)
  assert.equal(resolveAllowedCorsOrigin('https://evil.example', { VERCEL_ENV: 'development' }), null)

  assert.equal(extractBearerToken({ headers: { authorization: 'Bearer a.b.c' } }), 'a.b.c')
  assert.equal(extractBearerToken({ headers: { Authorization: 'bearer x.y.z' } }), 'x.y.z')
  assert.equal(extractBearerToken({ headers: { authorization: 'Basic abc' } }), null)
  assert.equal(extractBearerToken({ headers: {} }), null)

  // verifySupabaseUserJwt unit checks
  let fetchCalled = false
  assert.equal(
    await verifySupabaseUserJwt('not-a-jwt', {
      fetchImpl: async () => {
        fetchCalled = true
        return new Response('{}', { status: 200 })
      },
    }),
    null,
  )
  assert.equal(fetchCalled, false)

  assert.deepEqual(
    await verifySupabaseUserJwt('hdr.pay.sig', {
      env: { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_ANON_KEY: 'anon-key' },
      fetchImpl: async (url, init) => {
        assert.equal(url, 'https://test.supabase.co/auth/v1/user')
        assert.equal(init.headers.Authorization, 'Bearer hdr.pay.sig')
        assert.equal(init.headers.apikey, 'anon-key')
        return new Response(JSON.stringify({ id: 'usr_123', email: 'owner@example.com' }), {
          status: 200,
        })
      },
    }),
    { id: 'usr_123', email: 'owner@example.com' },
  )
  assert.equal(
    await verifySupabaseUserJwt('hdr.pay.sig', {
      fetchImpl: async () => new Response(JSON.stringify({ msg: 'invalid' }), { status: 401 }),
    }),
    null,
  )
  assert.equal(
    await verifySupabaseUserJwt('hdr.pay.sig', {
      fetchImpl: async () => {
        throw new Error('network down')
      },
    }),
    null,
  )

  const { default: defaultHandler, createLiveTokenHandler } = await import('../api/live-token.mjs')
  const makeAuthRes = () => ({
    statusCode: 0,
    payload: null,
    headers: {},
    ended: false,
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
    end() {
      this.ended = true
      return this
    },
  })

  // Missing Authorization header -> 401 { error: 'Authentication required' }
  const noAuthRes = makeAuthRes()
  await defaultHandler({ method: 'POST', headers: {}, socket: {} }, noAuthRes)
  assert.equal(noAuthRes.statusCode, 401)
  assert.deepEqual(noAuthRes.payload, { error: 'Authentication required' })
  assert.equal('stack' in noAuthRes.payload, false)

  // Malformed Authorization header -> 401
  const badFmtRes = makeAuthRes()
  await defaultHandler(
    { method: 'POST', headers: { authorization: 'Basic 123' }, socket: {} },
    badFmtRes,
  )
  assert.equal(badFmtRes.statusCode, 401)
  assert.deepEqual(badFmtRes.payload, { error: 'Authentication required' })

  // Invalid JWT / verifier throws -> 401 with zero stack trace
  const badJwtHandler = createLiveTokenHandler({
    verifyJwt: async () => {
      throw new Error('boom secret stack')
    },
    env: { VERCEL_ENV: 'production' },
  })
  const badJwtRes = makeAuthRes()
  await badJwtHandler(
    { method: 'POST', headers: { authorization: 'Bearer a.b.c' }, socket: {} },
    badJwtRes,
  )
  assert.equal(badJwtRes.statusCode, 401)
  assert.deepEqual(badJwtRes.payload, { error: 'Authentication required' })
  assert.equal('stack' in badJwtRes.payload, false)

  // Disallowed cross-origin -> 403 without ACAO header
  const evilCorsRes = makeAuthRes()
  await badJwtHandler(
    {
      method: 'POST',
      headers: { origin: 'https://evil.example', authorization: 'Bearer a.b.c' },
      socket: {},
    },
    evilCorsRes,
  )
  assert.equal(evilCorsRes.statusCode, 403)
  assert.equal(evilCorsRes.headers['Access-Control-Allow-Origin'], undefined)

  // Allowed prod origin OPTIONS preflight -> 204 with ACAO header
  const preflightRes = makeAuthRes()
  await badJwtHandler(
    { method: 'OPTIONS', headers: { origin: 'https://www.looseendsos.app' }, socket: {} },
    preflightRes,
  )
  assert.equal(preflightRes.statusCode, 204)
  assert.equal(preflightRes.headers['Access-Control-Allow-Origin'], 'https://www.looseendsos.app')

  // Localhost rejected when VERCEL_ENV=production
  const prodLocalRes = makeAuthRes()
  await badJwtHandler(
    { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' }, socket: {} },
    prodLocalRes,
  )
  assert.equal(prodLocalRes.statusCode, 403)
  assert.equal(prodLocalRes.headers['Access-Control-Allow-Origin'], undefined)
}

// The authenticated API handler returns { demoFallback: true } when GEMINI_API_KEY is unset.
{
  const { createLiveTokenHandler } = await import('../api/live-token.mjs')
  const authedHandler = createLiveTokenHandler({
    verifyJwt: async () => ({ id: 'user_test_1', email: 'owner@example.com' }),
    env: {},
  })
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
  await authedHandler(
    { method: 'POST', headers: { authorization: 'Bearer hdr.pay.sig' }, socket: {} },
    res,
  )
  assert.equal(res.statusCode, 200)
  assert.equal(res.payload.demoFallback, true)
  assert.match(res.payload.error, /simulated field walkthrough/)
}

// Duplex cost/session guardrails: 90 min/mo cap + 240s hard per-session timer + 60s idle timeout.
{
  assert.equal(DUPLEX_DEFAULT_MONTHLY_MINUTES, 90)
  assert.equal(DUPLEX_MAX_SESSION_SECONDS, 240)
  assert.equal(DUPLEX_WARNING_REMAINING_SECONDS, 30)
  assert.equal(DUPLEX_IDLE_TIMEOUT_SECONDS, 60)
  assert.equal(DUPLEX_HIDDEN_DISCONNECT_MS, 15_000)

  assert.equal(resolveDuplexMonthlyLimitSeconds({}), 90 * 60)
  assert.equal(resolveDuplexMonthlyLimitSeconds({ FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: '15' }), 15 * 60)
  assert.equal(resolveDuplexMonthlyLimitSeconds({ FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: '0' }), 0)
  assert.equal(resolveDuplexMonthlyLimitSeconds({ FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: '-5' }), 90 * 60)
  assert.equal(resolveDuplexMonthlyLimitSeconds({ FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: 'abc' }), 90 * 60)

  resetDuplexUsageStore()
  const baseNow = Date.UTC(2026, 11, 20, 12, 0, 0)
  const env10 = { FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: '10' }

  // Workspace A starts and stops a 180s session.
  recordDuplexSessionStart('shop-a', 'sess_1', baseNow)
  recordDuplexSessionStop('shop-a', 'sess_1', 180, baseNow + 180_000)
  let usageA = getDuplexMonthlyUsage('shop-a', baseNow + 180_000)
  assert.equal(usageA.usedSeconds, 180)
  assert.equal(usageA.activeCount, 0)

  // Oversized reported duration is capped at DUPLEX_MAX_SESSION_SECONDS (240s).
  recordDuplexSessionStart('shop-a', 'sess_2', baseNow + 200_000)
  recordDuplexSessionStop('shop-a', 'sess_2', 9999, baseNow + 210_000)
  usageA = getDuplexMonthlyUsage('shop-a', baseNow + 210_000)
  assert.equal(usageA.usedSeconds, 180 + 240)

  // Forgotten unclosed session auto-finalizes at the 240s hard cap.
  recordDuplexSessionStart('shop-a', 'sess_3', baseNow + 300_000)
  usageA = getDuplexMonthlyUsage('shop-a', baseNow + 300_000 + 600_000)
  assert.equal(usageA.usedSeconds, 180 + 240 + 240)
  assert.equal(usageA.activeCount, 0)

  // Workspace B is isolated from Workspace A's usage.
  const quotaB = checkDuplexMonthlyQuota('shop-b', baseNow + 300_000 + 600_000, env10)
  assert.equal(quotaB.allowed, true)
  assert.equal(quotaB.usedSeconds, 0)
  assert.equal(quotaB.remainingSeconds, 600)

  // Cap reached -> 429 JSON with fallbackMode: 'standard' on duplex, while standard still proceeds.
  const { createLiveTokenHandler } = await import('../api/live-token.mjs')
  const mockEnv = { FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES: '0' }
  const authedHandler = createLiveTokenHandler({
    verifyJwt: async () => ({ id: 'user_test_1', email: 'owner@example.com' }),
    env: mockEnv,
  })

  const makeRes = () => ({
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
  })

  const duplexRes = makeRes()
  await authedHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer hdr.pay.sig' },
      body: { mode: 'duplex', workspaceId: 'shop-cap' },
      socket: {},
    },
    duplexRes,
  )
  assert.equal(duplexRes.statusCode, 429)
  assert.equal(duplexRes.payload.code, 'DUPLEX_MONTHLY_CAP_REACHED')
  assert.equal(duplexRes.payload.fallbackMode, 'standard')
  assert.equal(duplexRes.payload.remainingSeconds, 0)

  // Standard mode stays available when duplex cap is exhausted.
  const standardRes = makeRes()
  await authedHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer hdr.pay.sig' },
      body: { mode: 'standard', workspaceId: 'shop-cap' },
      socket: {},
    },
    standardRes,
  )
  assert.equal(standardRes.statusCode, 200)
  assert.equal(standardRes.payload.demoFallback, true)

  // Stop endpoint responds 200 with updated quota summary.
  mockEnv.FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES = '90'
  recordDuplexSessionStart('shop-stop', 'sess_stop_1', Date.now() - 5_000)
  const stopRes = makeRes()
  await authedHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer hdr.pay.sig' },
      body: { action: 'stop', mode: 'duplex', workspaceId: 'shop-stop', sessionId: 'sess_stop_1', durationSeconds: 12 },
      socket: {},
    },
    stopRes,
  )
  assert.equal(stopRes.statusCode, 200)
  assert.equal(stopRes.payload.ok, true)
  assert.equal(stopRes.payload.usedSeconds, 12)
  assert.equal(stopRes.payload.limitSeconds, 90 * 60)

  // Clear store.
  resetDuplexUsageStore()

  // Client drift check: constants match server & lifecycle cleanup hooks are wired.
  const fieldCopilotSource = readFileSync(
    new URL('../src/features/field-copilot/FieldCopilot.tsx', import.meta.url),
    'utf8',
  )
  assert.match(fieldCopilotSource, /Start Live Camera/)
  assert.match(fieldCopilotSource, /Session ended to save credits/)
  assert.match(fieldCopilotSource, /pagehide/)
  assert.match(fieldCopilotSource, /beforeunload/)
  assert.match(fieldCopilotSource, /visibilitychange/)
  assert.match(fieldToolsSource, /DUPLEX_MAX_SESSION_SECONDS = 240/)
  assert.match(fieldToolsSource, /DUPLEX_IDLE_TIMEOUT_SECONDS = 60/)
}

console.log('PASS: live interaction token + fallback contract')
