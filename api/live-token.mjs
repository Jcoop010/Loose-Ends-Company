import {
  allowLiveTokenRequest,
  checkDuplexMonthlyQuota,
  createLiveInteractionForMode,
  DUPLEX_MAX_SESSION_SECONDS,
  extractBearerToken,
  normalizeWorkspaceId,
  recordDuplexSessionStart,
  recordDuplexSessionStop,
  resolveAllowedCorsOrigin,
  resolveLiveMode,
  verifySupabaseUserJwt,
} from './_lib/liveToken.mjs'

/**
 * POST /api/live-token
 *
 * Creates a Live Interaction and mints its ephemeral, interaction-scoped auth
 * token for the Field Co-Pilot. Requires a valid authenticated Supabase user
 * JWT in `Authorization: Bearer <jwt>` verified server-side against Supabase Auth.
 * The raw GEMINI_API_KEY stays in the server environment and is never returned.
 *
 * Supports `{ action: 'stop', mode: 'duplex', sessionId, workspaceId, durationSeconds }`
 * to finalize duplex Live Camera session seconds against the monthly cap.
 *
 * 200 -> { interactionId, authToken, model, expiresAt, duplexSession? }
 * 200 -> { error, demoFallback: true } when the key is not configured
 * 401 -> { error: 'Authentication required' } when JWT is missing or invalid
 * 403 -> { error } when Origin is not in the CORS allowlist
 * 429 -> { error, code: 'DUPLEX_MONTHLY_CAP_REACHED', fallbackMode: 'standard', ... }
 * 502 -> { error, demoFallback: true } when the upstream request fails
 */
export function createLiveTokenHandler({
  verifyJwt = verifySupabaseUserJwt,
  env = process.env,
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Vary', 'Origin')

    const originHeader = req.headers?.origin
    if (originHeader !== undefined && originHeader !== null && String(originHeader).trim() !== '') {
      const allowedOrigin = resolveAllowedCorsOrigin(String(originHeader), env)
      if (!allowedOrigin) {
        res.status(403).json({ error: 'Cross-origin live token requests are not allowed.' })
        return
      }
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Workspace-Id')
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Use POST to start a live session.' })
      return
    }

    const bearerToken = extractBearerToken(req)
    if (!bearerToken) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    let verifiedUser = null
    try {
      verifiedUser = await verifyJwt(bearerToken, { env })
    } catch {
      verifiedUser = null
    }
    if (!verifiedUser?.id) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }

    // Accept { mode: 'standard' | 'duplex' } or { action: 'stop', sessionId, ... }.
    let body = req.body
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        body = {}
      }
    }

    const workspaceId = normalizeWorkspaceId(
      body?.workspaceId ?? req.headers?.['x-workspace-id'],
    )

    if (body?.action === 'stop') {
      const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : ''
      const durationSeconds =
        typeof body?.durationSeconds === 'number' ? body.durationSeconds : undefined
      const usage = recordDuplexSessionStop(workspaceId, sessionId, durationSeconds)
      const quota = checkDuplexMonthlyQuota(workspaceId, Date.now(), env)
      res.status(200).json({
        ok: true,
        month: usage.month,
        usedSeconds: quota.usedSeconds,
        limitSeconds: quota.limitSeconds,
        remainingSeconds: quota.remainingSeconds,
      })
      return
    }

    const mode = resolveLiveMode(body?.mode)
    if (!mode) {
      res.status(400).json({ error: "mode must be 'standard' or 'duplex'." })
      return
    }

    const forwardedFor = req.headers?.['x-forwarded-for']
    const clientKey = String(
      (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) ??
        req.socket?.remoteAddress ??
        'unknown',
    )
      .split(',')[0]
      .trim()

    if (!allowLiveTokenRequest(clientKey)) {
      res.status(429).json({ error: 'Too many live sessions requested. Try again in a minute.' })
      return
    }

    if (mode === 'duplex') {
      const quota = checkDuplexMonthlyQuota(workspaceId, Date.now(), env)
      if (!quota.allowed) {
        const limitMinutes = Math.round(quota.limitSeconds / 60)
        res.status(429).json({
          error: `Monthly Live Camera allowance (${limitMinutes} min/mo) reached for this workspace. Switching to standard gemini-live-1 voice/text mode.`,
          code: 'DUPLEX_MONTHLY_CAP_REACHED',
          fallbackMode: 'standard',
          month: quota.month,
          usedSeconds: quota.usedSeconds,
          limitSeconds: quota.limitSeconds,
          remainingSeconds: 0,
        })
        return
      }
    }

    const apiKey = env?.GEMINI_API_KEY
    if (!apiKey) {
      // 200 keeps the deliberate fallback out of the browser's error console;
      // `demoFallback` tells the client to offer the simulated walkthrough.
      res.status(200).json({
        error:
          'GEMINI_API_KEY is not configured in this environment. Run the simulated field walkthrough instead.',
        demoFallback: true,
      })
      return
    }

    try {
      const payload = await createLiveInteractionForMode(apiKey, mode)
      if (mode === 'duplex') {
        recordDuplexSessionStart(workspaceId, payload.interactionId)
        const quota = checkDuplexMonthlyQuota(workspaceId, Date.now(), env)
        res.status(200).json({
          ...payload,
          duplexSession: {
            id: payload.interactionId,
            maxDurationSeconds: DUPLEX_MAX_SESSION_SECONDS,
            monthlyLimitSeconds: quota.limitSeconds,
            monthlyUsedSeconds: quota.usedSeconds,
            monthlyRemainingSeconds: quota.remainingSeconds,
          },
        })
        return
      }
      res.status(200).json(payload)
    } catch (error) {
      // Log server-side only; never echo key material or upstream details.
      console.error('[live-token] failed to create live interaction:', error)
      res.status(502).json({
        error:
          'The live co-pilot could not start a session right now. Run the simulated field walkthrough instead.',
        demoFallback: true,
      })
    }
  }
}

export default createLiveTokenHandler()
