import {
  allowLiveTokenRequest,
  createLiveInteractionForMode,
  isSameOriginRequest,
  resolveLiveMode,
} from './_lib/liveToken.mjs'

/**
 * POST /api/live-token
 *
 * Creates a Live Interaction and mints its ephemeral, interaction-scoped auth
 * token for the Field Co-Pilot. The raw GEMINI_API_KEY stays in the server
 * environment and is never returned.
 *
 * 200 -> { interactionId, authToken, model, expiresAt }
 * 200 -> { error, demoFallback: true } when the key is not configured
 * 502 -> { error, demoFallback: true } when the upstream request fails
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST to start a live session.' })
    return
  }

  if (!isSameOriginRequest(req)) {
    res.status(403).json({ error: 'Cross-origin live token requests are not allowed.' })
    return
  }

  // Accept { mode: 'standard' | 'duplex' }; anything else is a 400.
  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = {}
    }
  }
  const mode = resolveLiveMode(body?.mode)
  if (!mode) {
    res.status(400).json({ error: "mode must be 'standard' or 'duplex'." })
    return
  }

  const forwardedFor = req.headers['x-forwarded-for']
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

  const apiKey = process.env.GEMINI_API_KEY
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
