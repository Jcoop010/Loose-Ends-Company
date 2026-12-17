import {
  allowLiveTokenRequest,
  isSameOriginRequest,
  mintLiveToken,
} from './_lib/liveToken.mjs'

/**
 * POST /api/live-token
 *
 * Mints a single-use ephemeral token for the Live Field Co-Pilot. The raw
 * GEMINI_API_KEY stays in the server environment and is never returned.
 *
 * 200 -> { token, model, expiresAt }
 * 503 -> { error, demoFallback: true } when the key is not configured
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST to mint a live session token.' })
    return
  }

  if (!isSameOriginRequest(req)) {
    res.status(403).json({ error: 'Cross-origin live token requests are not allowed.' })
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
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in this environment. Run the simulated field walkthrough instead.',
      demoFallback: true,
    })
    return
  }

  try {
    const payload = await mintLiveToken(apiKey)
    res.status(200).json(payload)
  } catch (error) {
    // Log server-side only; never echo key material or upstream details.
    console.error('[live-token] failed to mint ephemeral token:', error)
    res.status(502).json({
      error:
        'The live co-pilot could not start a session right now. Run the simulated field walkthrough instead.',
      demoFallback: true,
    })
  }
}
