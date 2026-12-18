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
