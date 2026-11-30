import { SUPABASE_URL } from './supabase'

/** Canonical remote HTTPS MCP endpoint (Supabase Edge Function). */
export function getMcpEndpointUrl(supabaseUrl: string = SUPABASE_URL): string {
  return `${String(supabaseUrl).replace(/\/+$/, '')}/functions/v1/loose-ends-mcp`
}

/**
 * Client snippet for Claude / Cursor / Grok / Anunnaki.
 * Prefer `x-mcp-token` so clients cannot double-wrap `Bearer Bearer …`.
 */
export function buildMcpClientConfig(params: {
  endpointUrl?: string
  tokenPlaceholder?: string
}): string {
  const endpointUrl = params.endpointUrl ?? getMcpEndpointUrl()
  const tokenPlaceholder = params.tokenPlaceholder ?? '<YOUR_WORKSPACE_MCP_TOKEN>'
  return JSON.stringify(
    {
      mcpServers: {
        'loose-ends-os': {
          type: 'http',
          url: endpointUrl,
          headers: {
            'x-mcp-token': tokenPlaceholder,
          },
        },
      },
    },
    null,
    2,
  )
}

/** Shell-safe curl Justin can run after minting a token (does not print the secret). */
export function buildMcpVerifyCurl(params: {
  endpointUrl?: string
  tokenEnvVar?: string
}): string {
  const endpointUrl = params.endpointUrl ?? getMcpEndpointUrl()
  const tokenEnvVar = params.tokenEnvVar ?? 'LOOSE_ENDS_MCP_TOKEN'
  return [
    `# 1) Export the raw token you just minted (no quotes around the value):`,
    `export ${tokenEnvVar}='le_mcp_…'`,
    ``,
    `# 2) Confirm auth against the live MCP endpoint:`,
    `curl -sS -X POST '${endpointUrl}' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -H "x-mcp-token: \${${tokenEnvVar}}" \\`,
    `  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"token-check","version":"1.0.0"}}}'`,
    ``,
    `# Expect JSON with result.serverInfo.name="loose-ends-mcp" and token_ttl="non_expiring_revocable".`,
    `# If you see error code -32001, the secret is wrong/malformed — re-copy from the mint dialog (no wrapping quotes).`,
  ].join('\n')
}
