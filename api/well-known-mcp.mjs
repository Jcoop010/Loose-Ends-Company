import {
  executePublicMcpRpc,
  PUBLIC_MCP_DISCOVERY,
  setCorsHeaders,
} from './_lib/publicMcp.mjs'

/**
 * Public read-only MCP endpoint exposed at /.well-known/mcp via vercel.json rewrite.
 * Supports GET discovery, OPTIONS CORS preflight, and POST JSON-RPC 2.0 calls.
 */
export default function handler(req, res) {
  setCorsHeaders(res)

  const method = String(req.method || 'GET').toUpperCase()

  if (method === 'OPTIONS') {
    res.status(204).end()
    return
  }

  if (method === 'GET') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.status(200).json(PUBLIC_MCP_DISCOVERY)
    return
  }

  if (method === 'POST') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')

    let payload = req.body
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload)
      } catch {
        res.status(400).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error: request body must be valid JSON.' },
        })
        return
      }
    }

    const result = executePublicMcpRpc(payload)
    if (result.body === null) {
      res.status(result.status).end()
      return
    }
    res.status(result.status).json(result.body)
    return
  }

  res.setHeader('Allow', 'GET, POST, OPTIONS')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.status(405).json({ error: 'Method not allowed. Use GET, POST, or OPTIONS.' })
}
