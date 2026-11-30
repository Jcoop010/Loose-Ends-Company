/// <reference path="./node-ambient.d.ts" />
/**
 * Mint a long-lived workspace MCP token via the service role
 * (use when the Vercel UI is unavailable).
 *
 * Usage:
 *   SUPABASE_SERVICE_ROLE_KEY=… DEFAULT_WORKSPACE_ID=… \
 *     npx tsx scripts/mintMcpToken.ts --label "Anunnaki Daily"
 *
 * Prints the raw token once to stdout. Store it immediately; only the SHA-256
 * hash is persisted. Tokens never expire — revoke from the UI or SQL.
 */
import { createClient } from '@supabase/supabase-js'

function argValue(flag: string): string | null {
  const idx = process.argv.indexOf(flag)
  if (idx < 0 || idx + 1 >= process.argv.length) return null
  return process.argv[idx + 1] ?? null
}

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

async function main(): Promise<void> {
  const supabaseUrl = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://uehfvpnnoitgybsmdgef.supabase.co'
  ).replace(/\/+$/, '')
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? ''
  const workspaceId = (
    argValue('--workspace') ||
    process.env.DEFAULT_WORKSPACE_ID ||
    ''
  ).trim()
  const label = (argValue('--label') || 'Agent MCP Token').trim()

  if (!serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required.')
  }
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) {
    throw new Error('Pass --workspace <uuid> or set DEFAULT_WORKSPACE_ID.')
  }
  if (label.length < 2 || label.length > 120) {
    throw new Error('Label must be 2–120 characters.')
  }

  const rawToken = `le_mcp_${randomHex(32)}`
  const tokenHash = await sha256Hex(rawToken)
  const tokenPrefix = rawToken.slice(0, 14)

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await admin
    .from('workspace_mcp_tokens')
    .insert({
      workspace_id: workspaceId,
      label,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
      scopes: ['read_all', 'stage_actions'],
      role: 'owner',
      owner_user_id: null,
    })
    .select('id, label, token_prefix, created_at')
    .single()

  if (error) throw error

  const endpoint = `${supabaseUrl}/functions/v1/loose-ends-mcp`
  console.log(
    [
      `Minted MCP token ${data.id}`,
      `label=${data.label}`,
      `prefix=${data.token_prefix}…`,
      `created_at=${data.created_at}`,
      ``,
      `RAW_TOKEN (copy once, never commit):`,
      rawToken,
      ``,
      `Verify:`,
      `curl -sS -X POST '${endpoint}' \\`,
      `  -H 'Content-Type: application/json' \\`,
      `  -H 'x-mcp-token: ${rawToken}' \\`,
      `  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"mint-check","version":"1.0.0"}}}'`,
      ``,
    ].join('\n'),
  )
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
