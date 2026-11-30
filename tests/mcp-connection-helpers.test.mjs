import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(path.join(root, 'src/lib/mcpConnection.ts'), 'utf8')
const mintScript = readFileSync(path.join(root, 'scripts/mintMcpToken.ts'), 'utf8')
const configToml = readFileSync(path.join(root, 'supabase/config.toml'), 'utf8')
const mcpFn = readFileSync(path.join(root, 'supabase/functions/loose-ends-mcp/index.ts'), 'utf8')
const setupSrc = readFileSync(
  path.join(root, 'src/features/workspaces/autopilot-billing/WorkspaceSetupHealth.tsx'),
  'utf8',
)
const managerSrc = readFileSync(
  path.join(root, 'src/features/workspaces/autopilot-billing/McpTokenManager.tsx'),
  'utf8',
)

assert.match(src, /export function getMcpEndpointUrl/)
assert.match(src, /x-mcp-token/)
assert.match(src, /<YOUR_WORKSPACE_MCP_TOKEN>/)
assert.match(src, /buildMcpVerifyCurl/)
assert.match(src, /non_expiring_revocable/)

assert.match(configToml, /\[functions\.loose-ends-mcp\]/)
assert.match(configToml, /verify_jwt\s*=\s*false/)

assert.match(mcpFn, /function normalizeMcpBearerToken/)
assert.match(mcpFn, /function looksLikeJwt/)
assert.match(mcpFn, /LOOSE_ENDS_MCP_TOKEN/)
assert.match(mcpFn, /LOOSE_ENDS_MCP_WORKSPACE_ID/)
assert.match(mcpFn, /token_ttl:\s*"non_expiring_revocable"/)
assert.match(mcpFn, /version:\s*"2\.6\.1"/)
assert.match(mcpFn, /Workspace MCP token lookup failed/)

assert.match(setupSrc, /Settings → Integrations \/ MCP/)
assert.match(setupSrc, /McpTokenManager/)
assert.match(managerSrc, /Copy Token/)
assert.match(managerSrc, /Verify with curl before Anunnaki/)
assert.match(managerSrc, /Never expires/)

assert.match(mintScript, /workspace_mcp_tokens/)
assert.match(mintScript, /le_mcp_/)
assert.match(mintScript, /x-mcp-token/)

console.log('mcp-connection-helpers.test.mjs: ok')
