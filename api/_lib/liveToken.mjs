/**
 * Live Field Co-Pilot token minting.
 *
 * The raw GEMINI_API_KEY never leaves the server. Browsers receive a
 * single-use ephemeral token (`auth_tokens/...`) that expires quickly.
 *
 * Uses the Gemini REST endpoint directly so API routes stay self-contained
 * (see scripts/check-api-imports.mjs): no npm packages are imported here.
 */
export const LIVE_MODEL = 'gemini-live-duplex-1'

/** How long the ephemeral token can be used to send/receive live messages. */
export const LIVE_TOKEN_TTL_MS = 30 * 60 * 1000

/** How long a brand-new Live session may be opened with the token. */
export const LIVE_NEW_SESSION_TTL_MS = 60 * 1000

const AUTH_TOKENS_URL = 'https://generativelanguage.googleapis.com/v1beta/auth_tokens'

/**
 * Mint a short-lived ephemeral token scoped to the Live model.
 *
 * @param {string} apiKey Server-only Gemini API key.
 * @param {string} [model] Live model id.
 * @returns {Promise<{ token: string, model: string, expiresAt: string }>}
 */
export async function mintLiveToken(apiKey, model = LIVE_MODEL) {
  if (!apiKey) throw new Error('GEMINI_API_KEY is required to mint a live token.')
  if (!/^[a-z0-9-]+$/i.test(model)) throw new Error('Invalid live model id.')

  const now = Date.now()
  const expireTime = new Date(now + LIVE_TOKEN_TTL_MS).toISOString()
  const newSessionExpireTime = new Date(now + LIVE_NEW_SESSION_TTL_MS).toISOString()

  // Mirrors @google/genai's authTokens.create request body exactly:
  // POST v1beta/auth_tokens with bidiGenerateContentSetup.model scoped.
  const response = await fetch(AUTH_TOKENS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      uses: 1,
      expireTime,
      newSessionExpireTime,
      bidiGenerateContentSetup: { model: `models/${model}` },
    }),
    signal: AbortSignal.timeout(15_000),
  })

  let body = {}
  try {
    body = await response.json()
  } catch {
    // Non-JSON upstream response; handled below.
  }

  if (!response.ok) {
    const detail =
      typeof body?.error?.message === 'string' ? `: ${body.error.message}` : ''
    throw new Error(`Ephemeral token request failed (${response.status})${detail}`)
  }

  const token = typeof body?.name === 'string' ? body.name : ''
  if (!token.startsWith('auth_tokens/')) {
    throw new Error('Ephemeral token response did not include a token name.')
  }

  return {
    token,
    model,
    expiresAt: typeof body?.expireTime === 'string' ? body.expireTime : expireTime,
  }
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
