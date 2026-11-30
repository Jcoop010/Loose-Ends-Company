import React, { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound, Trash2 } from 'lucide-react'
import { formatDateTime } from '../../../lib/format'
import {
  buildMcpClientConfig,
  buildMcpVerifyCurl,
  getMcpEndpointUrl,
} from '../../../lib/mcpConnection'
import {
  fetchWorkspaceMcpTokens,
  mintWorkspaceMcpToken,
  revokeWorkspaceMcpToken,
} from '../../../lib/queries'
import type { WorkspaceMcpToken } from '../../../types/domain'
import { Badge } from '../../../components/ui/MetricCard'
import { useToast } from '../../../components/ui/Toast'

export interface McpTokenManagerProps {
  workspaceId: string
  isAdminOrOwner: boolean
  timezone?: string | null
  /** Compact embeds inside BYO hub / setup; full is the default Grok Bots card. */
  variant?: 'full' | 'compact'
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // fall through to execCommand
  }
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.left = '-9999px'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export function McpTokenManager({
  workspaceId,
  isAdminOrOwner,
  timezone,
  variant = 'full',
}: McpTokenManagerProps): React.ReactElement {
  const toast = useToast()
  const mcpEndpointUrl = getMcpEndpointUrl()
  const verifyCurl = buildMcpVerifyCurl({ endpointUrl: mcpEndpointUrl })
  const clientConfig = buildMcpClientConfig({ endpointUrl: mcpEndpointUrl })

  const [mcpTokens, setMcpTokens] = useState<WorkspaceMcpToken[]>([])
  const [loading, setLoading] = useState(true)
  const [tokenLabel, setTokenLabel] = useState('Anunnaki / Cursor Agent')
  const [mintingToken, setMintingToken] = useState(false)
  const [newlyMintedRawToken, setNewlyMintedRawToken] = useState<string | null>(null)
  const [revokingTokenId, setRevokingTokenId] = useState<string | null>(null)
  const [copiedKind, setCopiedKind] = useState<string | null>(null)

  const loadTokens = useCallback(async () => {
    setLoading(true)
    try {
      const tokens = await fetchWorkspaceMcpTokens(workspaceId)
      setMcpTokens(tokens)
    } catch (err) {
      toast.error(
        'Could not load MCP tokens',
        err instanceof Error ? err.message : 'Retry shortly.',
      )
    } finally {
      setLoading(false)
    }
  }, [toast, workspaceId])

  useEffect(() => {
    void loadTokens()
  }, [loadTokens])

  const markCopied = (kind: string) => {
    setCopiedKind(kind)
    window.setTimeout(() => {
      setCopiedKind(prev => (prev === kind ? null : prev))
    }, 2500)
  }

  const handleCopy = async (kind: string, value: string, successLabel: string) => {
    const ok = await copyText(value)
    if (!ok) {
      toast.error('Clipboard blocked', 'Select the text and copy manually.')
      return
    }
    markCopied(kind)
    toast.success(successLabel, 'Paste into Anunnaki / Cursor without wrapping quotes.')
  }

  const handleMintToken = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdminOrOwner || !tokenLabel.trim()) return
    setMintingToken(true)
    try {
      const { rawToken, tokenRecord } = await mintWorkspaceMcpToken({
        workspaceId,
        label: tokenLabel,
      })
      setNewlyMintedRawToken(rawToken)
      setMcpTokens(prev => [tokenRecord, ...prev])
      const copied = await copyText(rawToken)
      toast.success(
        'Workspace MCP token generated',
        copied
          ? 'Raw token copied to clipboard — store it now. Tokens never expire; revoke to invalidate.'
          : 'Copy the raw token now — only its SHA-256 hash is stored. Tokens never expire; revoke to invalidate.',
      )
      if (copied) markCopied('raw')
    } catch (err) {
      toast.error(
        'Could not generate MCP token',
        err instanceof Error ? err.message : 'Retry.',
      )
    } finally {
      setMintingToken(false)
    }
  }

  const handleRevokeToken = async (tokenId: string) => {
    if (!isAdminOrOwner || revokingTokenId) return
    setRevokingTokenId(tokenId)
    try {
      const updated = await revokeWorkspaceMcpToken({ workspaceId, tokenId })
      setMcpTokens(prev => prev.map(t => (t.id === updated.id ? updated : t)))
      toast.info('MCP token revoked', `${updated.label} (${updated.token_prefix}…)`)
    } catch (err) {
      toast.error('Revoke failed', err instanceof Error ? err.message : 'Retry.')
    } finally {
      setRevokingTokenId(null)
    }
  }

  const activeCount = mcpTokens.filter(t => !t.revoked_at).length

  return (
    <section
      aria-label="Remote HTTPS MCP Server and Workspace Tokens"
      className={
        variant === 'compact'
          ? 'space-y-3'
          : 'exec-surface p-5 sm:p-6 space-y-4'
      }
    >
      {variant === 'full' ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900">
                Remote HTTPS MCP Server (Cursor, Claude, Grok &amp; Anunnaki)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Non-expiring SHA-256 hashed bearer tokens · revoke anytime · prefer{' '}
              <code className="font-mono text-[11px]">x-mcp-token</code> header.
            </p>
          </div>
          <Badge tone="brand">Never expires · Revocable</Badge>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Workspace MCP Tokens</h3>
          <Badge tone="brand">Never expires · Revocable</Badge>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-2.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Remote HTTPS MCP Endpoint</span>
              <button
                type="button"
                onClick={() => void handleCopy('url', mcpEndpointUrl, 'MCP Endpoint URL copied')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950"
              >
                {copiedKind === 'url' ? (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
                Copy URL
              </button>
            </div>
            <code className="block break-all font-mono text-[11px] text-slate-900">
              {mcpEndpointUrl}
            </code>
          </div>

          <form onSubmit={handleMintToken} className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[180px]">
              <label htmlFor={`mcp-token-label-${variant}`} className="exec-label">
                New Workspace MCP Token Label
              </label>
              <input
                id={`mcp-token-label-${variant}`}
                type="text"
                required
                disabled={!isAdminOrOwner}
                value={tokenLabel}
                onChange={e => setTokenLabel(e.target.value)}
                className="exec-input !py-1.5 !text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={!isAdminOrOwner || mintingToken}
              className="exec-btn-primary !px-3.5 !py-2 !text-xs touch-target"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {mintingToken ? 'Minting…' : 'Generate MCP Token'}
            </button>
          </form>

          {!isAdminOrOwner ? (
            <p className="text-[11px] text-slate-500">
              Owner or admin role required to mint or revoke MCP tokens.
            </p>
          ) : null}

          {newlyMintedRawToken ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-950">
                  Copy New Token Now (Shown Once Only)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('raw', newlyMintedRawToken, 'MCP token copied to clipboard')
                  }
                  className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
                >
                  {copiedKind === 'raw' ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                  Copy Token
                </button>
              </div>
              <code
                className="block break-all font-mono text-[11px] text-emerald-950 select-all"
                onFocus={e => {
                  const selection = window.getSelection()
                  const range = document.createRange()
                  range.selectNodeContents(e.currentTarget)
                  selection?.removeAllRanges()
                  selection?.addRange(range)
                }}
                tabIndex={0}
              >
                {newlyMintedRawToken}
              </code>
              <p className="text-[11px] text-emerald-900">
                Paste the raw <code className="font-mono">le_mcp_…</code> value only — no wrapping
                quotes and no extra <code className="font-mono">Bearer</code> prefix.
              </p>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Verify with curl before Anunnaki</span>
              <button
                type="button"
                onClick={() => void handleCopy('curl', verifyCurl, 'Verify curl copied')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950"
              >
                {copiedKind === 'curl' ? (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
                Copy curl
              </button>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[10px] text-slate-800">
              {verifyCurl}
            </pre>
          </div>

          {variant === 'full' ? (
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">Client config (x-mcp-token)</span>
                <button
                  type="button"
                  onClick={() => void handleCopy('config', clientConfig, 'MCP JSON snippet copied')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950"
                >
                  {copiedKind === 'config' ? (
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                  Copy JSON
                </button>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[10px] text-slate-800">
                {clientConfig}
              </pre>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Issued Workspace MCP Tokens</span>
              <span>{loading ? '…' : `${activeCount} active`}</span>
            </div>
            {loading ? (
              <p className="p-3.5 text-xs text-slate-500">Loading tokens…</p>
            ) : mcpTokens.length === 0 ? (
              <p className="p-3.5 text-xs text-slate-500">
                No MCP tokens minted yet for this workspace.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 text-xs max-h-56 overflow-y-auto">
                {mcpTokens.map(tok => (
                  <li
                    key={tok.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 truncate">{tok.label}</span>
                        <code className="font-mono text-[11px] text-slate-500">
                          {tok.token_prefix}…
                        </code>
                        <Badge tone={tok.revoked_at ? 'rose' : 'emerald'}>
                          {tok.revoked_at ? 'revoked' : 'active'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Scopes: {(tok.scopes ?? []).join(', ')} · Last used:{' '}
                        {tok.last_used_at
                          ? formatDateTime(tok.last_used_at, timezone)
                          : 'never'}
                      </p>
                    </div>
                    {!tok.revoked_at && isAdminOrOwner ? (
                      <button
                        type="button"
                        disabled={revokingTokenId === tok.id}
                        onClick={() => void handleRevokeToken(tok.id)}
                        className="exec-btn-secondary !px-2.5 !py-1 !text-[11px]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Revoke
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
