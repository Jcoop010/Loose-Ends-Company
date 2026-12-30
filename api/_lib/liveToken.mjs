/**
 * Live Field Co-Pilot interaction minting.
 *
 * The raw GEMINI_API_KEY never leaves the server. Browsers receive an
 * interaction-scoped ephemeral auth token that expires quickly and can only
 * be used to join one Live Interaction.
 *
 * Uses the Gemini REST endpoint directly so API routes stay self-contained
 * (see scripts/check-api-imports.mjs): no npm packages are imported here.
 */
export const LIVE_MODEL = 'gemini-live-duplex-1'

/**
 * Dual-model architecture:
 *   standard  turn-based voice with barge-in and session resumption
 *   duplex    full-duplex audio + 1 FPS camera troubleshooting
 */
export const LIVE_MODELS = {
  standard: 'gemini-live-1',
  duplex: 'gemini-live-duplex-1',
}

/**
 * Validates a requested live mode. Missing values default to `standard`;
 * unknown values return null so the route can answer 400.
 *
 * @param {unknown} value
 * @returns {'standard' | 'duplex' | null}
 */
export function resolveLiveMode(value) {
  if (value === undefined || value === null || value === '') return 'standard'
  if (value === 'standard' || value === 'duplex') return value
  return null
}

/** How long the ephemeral auth token can be used to send/receive live events. */
export const LIVE_TOKEN_TTL_MS = 30 * 60 * 1000

/** Duplex Live Camera cost/session guardrails. */
export const DUPLEX_DEFAULT_MONTHLY_MINUTES = 90
export const DUPLEX_MAX_SESSION_SECONDS = 240
export const DUPLEX_WARNING_REMAINING_SECONDS = 30
export const DUPLEX_IDLE_TIMEOUT_SECONDS = 60
export const DUPLEX_HIDDEN_DISCONNECT_MS = 15_000

/**
 * Resolves the monthly Live Camera allowance in seconds.
 * Configured via `FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES` (default 90 min/mo).
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {number}
 */
export function resolveDuplexMonthlyLimitSeconds(env = process.env) {
  const raw = env?.FIELD_COPILOT_DUPLEX_MONTHLY_MINUTES
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return DUPLEX_DEFAULT_MONTHLY_MINUTES * 60
  }
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DUPLEX_DEFAULT_MONTHLY_MINUTES * 60
  }
  return Math.floor(parsed * 60)
}

/**
 * UTC calendar month key (`YYYY-MM`).
 *
 * @param {number} [now]
 * @returns {string}
 */
export function getCurrentMonthKey(now = Date.now()) {
  const d = new Date(now)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

/**
 * Normalizes a workspace/shop identifier for monthly quota bucketing.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeWorkspaceId(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return 'default'
  return raw.slice(0, 128).replace(/[^a-zA-Z0-9._:@/-]/g, '_')
}

/**
 * In-memory per-instance ledger for duplex Live Camera seconds.
 * Keyed by `${month}:${workspaceId}`.
 * Tracks both finalized `usedSeconds` and in-flight `activeSessions` so
 * unclosed tabs still count up to `DUPLEX_MAX_SESSION_SECONDS`.
 *
 * @type {Map<string, { usedSeconds: number, activeSessions: Map<string, number> }>}
 */
const duplexUsageBuckets = new Map()

function getOrCreateUsageBucket(workspaceId, monthKey) {
  const id = `${monthKey}:${normalizeWorkspaceId(workspaceId)}`
  let bucket = duplexUsageBuckets.get(id)
  if (!bucket) {
    bucket = { usedSeconds: 0, activeSessions: new Map() }
    duplexUsageBuckets.set(id, bucket)
  }
  return bucket
}

function finalizeExpiredSessions(bucket, now) {
  for (const [sessionId, startedAt] of bucket.activeSessions.entries()) {
    const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000))
    if (elapsedSeconds >= DUPLEX_MAX_SESSION_SECONDS) {
      bucket.usedSeconds += DUPLEX_MAX_SESSION_SECONDS
      bucket.activeSessions.delete(sessionId)
    }
  }
}

/**
 * Returns total accounted duplex seconds (finalized + capped in-flight)
 * for the given workspace and calendar month.
 *
 * @param {string} [workspaceId]
 * @param {number} [now]
 * @returns {{ month: string, workspaceId: string, usedSeconds: number, activeCount: number }}
 */
export function getDuplexMonthlyUsage(workspaceId = 'default', now = Date.now()) {
  const month = getCurrentMonthKey(now)
  const normalized = normalizeWorkspaceId(workspaceId)
  const bucket = duplexUsageBuckets.get(`${month}:${normalized}`)
  if (!bucket) {
    return { month, workspaceId: normalized, usedSeconds: 0, activeCount: 0 }
  }
  finalizeExpiredSessions(bucket, now)
  let inFlightSeconds = 0
  for (const startedAt of bucket.activeSessions.values()) {
    inFlightSeconds += Math.min(
      DUPLEX_MAX_SESSION_SECONDS,
      Math.max(0, Math.floor((now - startedAt) / 1000)),
    )
  }
  return {
    month,
    workspaceId: normalized,
    usedSeconds: bucket.usedSeconds + inFlightSeconds,
    activeCount: bucket.activeSessions.size,
  }
}

/**
 * Checks whether a workspace still has monthly Live Camera quota remaining.
 *
 * @param {string} [workspaceId]
 * @param {number} [now]
 * @param {Record<string, string | undefined>} [env]
 */
export function checkDuplexMonthlyQuota(
  workspaceId = 'default',
  now = Date.now(),
  env = process.env,
) {
  const limitSeconds = resolveDuplexMonthlyLimitSeconds(env)
  const usage = getDuplexMonthlyUsage(workspaceId, now)
  const remainingSeconds = Math.max(0, limitSeconds - usage.usedSeconds)
  return {
    allowed: remainingSeconds > 0,
    month: usage.month,
    workspaceId: usage.workspaceId,
    usedSeconds: usage.usedSeconds,
    limitSeconds,
    remainingSeconds,
  }
}

/**
 * Records the start of a minted duplex Live Camera session.
 *
 * @param {string} workspaceId
 * @param {string} sessionId
 * @param {number} [now]
 */
export function recordDuplexSessionStart(workspaceId, sessionId, now = Date.now()) {
  if (!sessionId) return
  const month = getCurrentMonthKey(now)
  const bucket = getOrCreateUsageBucket(workspaceId, month)
  finalizeExpiredSessions(bucket, now)
  bucket.activeSessions.set(sessionId, now)
}

/**
 * Finalizes a duplex Live Camera session and records its elapsed seconds.
 * Duration is capped at `DUPLEX_MAX_SESSION_SECONDS` to prevent client skew.
 *
 * @param {string} workspaceId
 * @param {string} sessionId
 * @param {number} [reportedDurationSeconds]
 * @param {number} [now]
 */
export function recordDuplexSessionStop(
  workspaceId,
  sessionId,
  reportedDurationSeconds,
  now = Date.now(),
) {
  const month = getCurrentMonthKey(now)
  const bucket = getOrCreateUsageBucket(workspaceId, month)
  finalizeExpiredSessions(bucket, now)

  if (sessionId && bucket.activeSessions.has(sessionId)) {
    const startedAt = bucket.activeSessions.get(sessionId)
    bucket.activeSessions.delete(sessionId)
    const serverElapsed = Math.max(0, Math.floor((now - startedAt) / 1000))
    const reported =
      typeof reportedDurationSeconds === 'number' && Number.isFinite(reportedDurationSeconds)
        ? Math.max(0, Math.floor(reportedDurationSeconds))
        : serverElapsed
    // Prefer server elapsed time when larger, bounded by the hard per-session cap.
    const charged = Math.min(DUPLEX_MAX_SESSION_SECONDS, Math.max(serverElapsed, reported))
    bucket.usedSeconds += charged
    return getDuplexMonthlyUsage(workspaceId, now)
  }

  return getDuplexMonthlyUsage(workspaceId, now)
}

/** Clears the in-memory duplex usage store (tests only). */
export function resetDuplexUsageStore() {
  duplexUsageBuckets.clear()
}

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta'
const INTERACTIONS_URL = `${API_BASE}/interactions`

/**
 * Field Co-Pilot system instruction.
 *
 * Kept byte-for-byte in sync with FIELD_SYSTEM_INSTRUCTION in
 * src/features/field-copilot/fieldTools.ts. The server owns the live
 * interaction config, so a drift here changes what the model is told.
 */
const FIELD_SYSTEM_INSTRUCTION = [
  'You are the Loose Ends OS Field Co-Pilot, a voice and camera assistant for contractors and trades owners walking a jobsite.',
  'Keep spoken replies short, practical, and hands-free. Confirm what you saw or heard before staging it.',
  'Call a staging tool whenever the contractor describes a material, labor, measurement, site condition, or scope change worth capturing.',
  'Prices you invent are estimates: say "estimated" out loud and put context in notes.',
  'You can only stage work. You cannot email, text, call, charge, or write to QuickBooks or any customer record. Never claim that you did.',
  'If the contractor asks you to send something, explain that the item is staged and a human must approve it in the Field Queue.',
  'If the image is unclear, say what you cannot see instead of guessing.',
  'Units are US customary unless the contractor uses metric.',
].join(' ')

/**
 * Tool declarations for the live interaction.
 *
 * Mirror of FIELD_TOOL_DECLARATIONS in src/features/field-copilot/fieldTools.ts.
 * The Interactions API's function tool shape has no `behavior` field (that is a
 * BidiGenerateContent-only flag), so NON_BLOCKING routing is preserved by
 * answering `function_call` events asynchronously with `function_result`
 * frames while the voice turn keeps running.
 */
const FIELD_TOOLS = [
  {
    type: 'function',
    name: 'stage_estimate_line_item',
    description:
      'Stage one estimate line item in the human approval queue. This never writes to a customer record, sends a message, or touches QuickBooks.',
    parameters: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short material or labor description, e.g. "60A non-fused AC disconnect".',
        },
        quantity: {
          type: 'number',
          description: 'Positive quantity observed or agreed on site.',
        },
        unit: {
          type: 'string',
          description: 'Unit of measure: ea, hr, ft, lb, etc.',
        },
        estimated_unit_price: {
          type: 'number',
          description: 'Estimated USD unit price. Mark uncertain prices as estimates.',
        },
        notes: {
          type: 'string',
          description: 'Optional jobsite context, condition, or measurement behind the line.',
        },
      },
      required: ['title', 'quantity', 'unit', 'estimated_unit_price'],
    },
  },
  {
    type: 'function',
    name: 'stage_field_note',
    description:
      'Stage a timestamped field note about the jobsite, equipment condition, or a measurement. Photos stay on the device; only a timestamp reference is recorded.',
    parameters: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description:
            'Short category such as site_condition, equipment, safety, measurement, or material.',
        },
        summary: {
          type: 'string',
          description: 'What was seen or measured, in plain language.',
        },
        photo_timestamp: {
          type: 'string',
          description: 'ISO timestamp of the camera frame the note refers to, or a short frame label.',
        },
      },
      required: ['category', 'summary', 'photo_timestamp'],
    },
  },
  {
    type: 'function',
    name: 'flag_change_order',
    description:
      'Flag out-of-scope work as a change order for owner and customer approval. Never sends the change order or changes the quote on its own.',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Why the scope changed, in the customer\u2019s words when possible.',
        },
        estimated_impact: {
          type: 'number',
          description: 'Estimated USD impact of the change.',
        },
        requires_customer_approval: {
          type: 'boolean',
          description:
            'True unless the owner explicitly said no customer approval is needed.',
        },
      },
      required: ['reason', 'estimated_impact', 'requires_customer_approval'],
    },
  },
]

/** Request body for a live interaction. `store` must be false for Live. */
export function buildLiveInteractionRequestForMode(mode = 'standard') {
  const resolved = mode === 'duplex' ? 'duplex' : 'standard'
  return {
    model: LIVE_MODELS[resolved],
    store: false,
    system_instruction: FIELD_SYSTEM_INSTRUCTION,
    tools: FIELD_TOOLS,
    generation_config: {
      speech_config: [{ language: 'en-US' }],
      transcription_config: { language_codes: ['en-US'] },
    },
  }
}

/** Legacy duplex-default builder kept for the existing token contract. */
export function buildLiveInteractionRequest() {
  return buildLiveInteractionRequestForMode('duplex')
}

async function readJson(response) {
  try {
    return await response.json()
  } catch {
    return {}
  }
}

function upstreamError(label, response, body) {
  const detail =
    typeof body?.error?.message === 'string' ? `: ${body.error.message}` : ''
  return new Error(`${label} failed (${response.status})${detail}`)
}

/**
 * Create a Live Interaction and mint its ephemeral browser auth token.
 *
 * @param {string} apiKey Server-only Gemini API key.
 * @param {typeof fetch} [fetchImpl] Injectable fetch for tests.
 * @returns {Promise<{ interactionId: string, authToken: string, model: string, expiresAt: string }>}
 */
async function mintLiveInteraction(apiKey, mode, fetchImpl) {
  if (!apiKey) throw new Error('GEMINI_API_KEY is required to start a live interaction.')
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.')

  const resolvedMode = mode === 'duplex' ? 'duplex' : 'standard'
  const createResponse = await fetchImpl(INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(buildLiveInteractionRequestForMode(resolvedMode)),
    signal: AbortSignal.timeout(15_000),
  })

  const interaction = await readJson(createResponse)
  if (!createResponse.ok) throw upstreamError('Live interaction request', createResponse, interaction)

  const interactionId = typeof interaction?.id === 'string' ? interaction.id : ''
  if (!interactionId) throw new Error('Live interaction response did not include an id.')

  const expireTime = new Date(Date.now() + LIVE_TOKEN_TTL_MS).toISOString()
  const tokenResponse = await fetchImpl(
    `${INTERACTIONS_URL}/${encodeURIComponent(interactionId)}/auth_tokens`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({ expire_time: expireTime }),
      signal: AbortSignal.timeout(15_000),
    },
  )

  const token = await readJson(tokenResponse)
  if (!tokenResponse.ok) throw upstreamError('Live auth token request', tokenResponse, token)

  const authToken = typeof token?.auth_token === 'string' ? token.auth_token : ''
  if (!authToken) throw new Error('Live auth token response did not include a token.')

  return {
    interactionId,
    authToken,
    model: LIVE_MODELS[resolvedMode],
    expiresAt: typeof token?.expires_at === 'string' ? token.expires_at : expireTime,
  }
}

/** Legacy duplex-default entry point. */
export function createLiveInteraction(apiKey, fetchImpl = globalThis.fetch) {
  return mintLiveInteraction(apiKey, 'duplex', fetchImpl)
}

/** Mode-aware entry point used by /api/live-token. */
export function createLiveInteractionForMode(apiKey, mode, fetchImpl = globalThis.fetch) {
  return mintLiveInteraction(apiKey, mode, fetchImpl)
}

/** Best-effort per-instance rate limit for the public demo endpoint. */
const RATE_WINDOW_MS = 60_000
const RATE_MAX_REQUESTS = 12
const rateBuckets = new Map()

/**
 * @param {string} key Usually the client IP.
 * @param {number} [now]
 * @returns {boolean} true when the request is allowed.
 */
export function allowLiveTokenRequest(key, now = Date.now()) {
  const bucket = rateBuckets.get(key)
  if (!bucket || now - bucket.startedAt > RATE_WINDOW_MS) {
    rateBuckets.set(key, { startedAt: now, count: 1 })
    return true
  }
  if (bucket.count >= RATE_MAX_REQUESTS) return false
  bucket.count += 1
  return true
}

/** Allowed CORS origins for /api/live-token in production. */
export const ALLOWED_PROD_CORS_ORIGINS = [
  'https://www.looseendsos.app',
  'https://looseendsos.app',
]

/**
 * Resolves an allowed CORS origin for /api/live-token.
 * Production strictly permits only https://www.looseendsos.app and https://looseendsos.app.
 * Non-production dev environments also allow http://localhost and http://127.0.0.1 (any port).
 *
 * @param {string | undefined | null} origin
 * @param {Record<string, string | undefined>} [env]
 * @returns {string | null}
 */
export function resolveAllowedCorsOrigin(origin, env = process.env) {
  if (typeof origin !== 'string' || origin.trim() === '') return null
  const normalized = origin.trim()
  if (ALLOWED_PROD_CORS_ORIGINS.includes(normalized)) return normalized

  const isProd = env?.VERCEL_ENV === 'production' || env?.NODE_ENV === 'production'
  if (isProd) return null

  try {
    const parsed = new URL(normalized)
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return normalized
    }
  } catch {
    return null
  }
  return null
}

/**
 * Extracts a Bearer token from the Authorization header.
 *
 * @param {{ headers?: Record<string, string | string[] | undefined> }} req
 * @returns {string | null}
 */
export function extractBearerToken(req) {
  const raw = req?.headers?.authorization ?? req?.headers?.Authorization
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^Bearer\s+([^\s]+)$/i)
  return match ? match[1] : null
}

const DEFAULT_SUPABASE_URL = 'https://uehfvpnnoitgybsmdgef.supabase.co'
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_Lxk1H5zRhlKkx8IVHV7Aiw_EXC4BC2g'

/**
 * Verifies a Supabase user JWT server-side against Supabase Auth (/auth/v1/user).
 * Fails closed (returns null) on malformed tokens, non-2xx responses, or errors.
 *
 * @param {string | null | undefined} token
 * @param {{ env?: Record<string, string | undefined>, fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<{ id: string, email: string | null } | null>}
 */
export async function verifySupabaseUserJwt(
  token,
  { env = process.env, fetchImpl = globalThis.fetch } = {},
) {
  if (typeof token !== 'string' || token.split('.').length !== 3) return null
  if (typeof fetchImpl !== 'function') return null

  const supabaseUrl = (env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, '')
  const supabaseKey = (
    env?.SUPABASE_ANON_KEY ||
    env?.VITE_SUPABASE_ANON_KEY ||
    env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim()

  if (!supabaseUrl.startsWith('https://') || !supabaseKey) return null

  try {
    const response = await fetchImpl(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return null
    const user = await readJson(response)
    const id = typeof user?.id === 'string' ? user.id : ''
    if (!id) return null
    return {
      id,
      email: typeof user?.email === 'string' ? user.email : null,
    }
  } catch {
    return null
  }
}

/**
 * Same-origin guard for browser requests. Non-browser callers without an
 * Origin header are left to the rate limit.
 *
 * @param {{ headers?: Record<string, string | string[] | undefined> }} req
 * @returns {boolean}
 */
export function isSameOriginRequest(req) {
  const origin = req.headers?.origin
  const host = req.headers?.host
  if (!origin || !host) return true
  try {
    return new URL(String(origin)).host === String(host)
  } catch {
    return false
  }
}
