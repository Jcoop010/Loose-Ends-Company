import React, { useRef, useState } from 'react'
import { Check, Copy, Play, Terminal } from 'lucide-react'
import {
  buildMcpRpcPayload,
  MCP_ENDPOINT_PATH,
  type McpConsoleAction,
} from './overviewEngine'

interface McpRunResult {
  action: McpConsoleAction
  status: number | null
  ok: boolean
  latencyMs: number
  rawJson: string
  errorMessage: string | null
  timestamp: string
}

export function LiveMcpConsole(): React.ReactElement {
  const [loadingAction, setLoadingAction] = useState<McpConsoleAction | null>(null)
  const [result, setResult] = useState<McpRunResult | null>(null)
  const [copied, setCopied] = useState(false)
  const requestCounterRef = useRef(0)
  const activeAction: McpConsoleAction = loadingAction ?? result?.action ?? 'tools/list'

  const getButtonClassName = (action: McpConsoleAction) =>
    activeAction === action
      ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#EA580C] bg-[#EA580C] px-3.5 py-2 font-mono text-xs font-semibold text-white transition hover:bg-[#F97316] disabled:opacity-60'
      : 'inline-flex items-center gap-1.5 rounded-lg border border-white/[0.11] bg-[#0D0F13] px-3.5 py-2 font-mono text-xs font-semibold text-[#D4D4D8] transition hover:border-white/20 hover:bg-[#191C22] hover:text-[#F8FAFC] disabled:opacity-60'

  const runLiveCall = async (action: McpConsoleAction) => {
    setLoadingAction(action)
    setCopied(false)
    requestCounterRef.current += 1
    const payload = buildMcpRpcPayload(action, requestCounterRef.current)
    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now()

    try {
      const response = await fetch(MCP_ENDPOINT_PATH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
      const latencyMs = Math.max(1, Math.round(endMs - startMs))
      const text = await response.text()

      let formatted = text
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2)
      } catch {
        // Leave raw text when response is not JSON (e.g., local static dev server)
      }

      setResult({
        action,
        status: response.status,
        ok: response.ok,
        latencyMs,
        rawJson: formatted,
        errorMessage: response.ok
          ? null
          : `Endpoint returned HTTP ${response.status}. Verify /.well-known/mcp rewrite is deployed.`,
        timestamp: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      })
    } catch (error) {
      const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
      const latencyMs = Math.max(1, Math.round(endMs - startMs))
      setResult({
        action,
        status: null,
        ok: false,
        latencyMs,
        rawJson: JSON.stringify(
          {
            error: 'Network request could not complete',
            endpoint: MCP_ENDPOINT_PATH,
            detail: error instanceof Error ? error.message : 'Offline or blocked connection',
          },
          null,
          2,
        ),
        errorMessage:
          'Unable to reach /.well-known/mcp from this environment (offline or local dev server).',
        timestamp: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      })
    } finally {
      setLoadingAction(null)
    }
  }

  const handleCopy = async () => {
    if (!result?.rawJson || typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(result.rawJson)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard denied — ignore silently
    }
  }

  return (
    <div className="overview-print-card overflow-hidden rounded-2xl border border-white/[0.11] bg-[#14161B]">
      <div className="flex flex-col gap-3 border-b border-white/[0.11] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F97316]">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              Run Live MCP Call
            </span>
            <span className="rounded border border-white/[0.11] bg-[#0D0F13] px-2 py-0.5 font-mono text-[10px] text-[#D4D4D8]">
              POST {MCP_ENDPOINT_PATH} · JSON-RPC 2.0
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#D4D4D8]">
            Executes a real browser <code className="font-mono text-[#FDBA74]">fetch()</code>{' '}
            against the public read-only MCP endpoint and prints the live response.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={activeAction === 'tools/list'}
            disabled={loadingAction !== null}
            onClick={() => {
              void runLiveCall('tools/list')
            }}
            className={getButtonClassName('tools/list')}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loadingAction === 'tools/list' ? 'Calling…' : 'tools/list'}</span>
          </button>
          <button
            type="button"
            aria-pressed={activeAction === 'get_services_and_pricing'}
            disabled={loadingAction !== null}
            onClick={() => {
              void runLiveCall('get_services_and_pricing')
            }}
            className={getButtonClassName('get_services_and_pricing')}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loadingAction === 'get_services_and_pricing'
                ? 'Calling…'
                : 'get_services_and_pricing'}
            </span>
          </button>
        </div>
      </div>

      {/* Dark Terminal Viewer */}
      <div className="bg-[#0D0F13] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {result ? (
              <>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums ${
                    result.ok
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {result.status !== null ? `HTTP ${result.status}` : 'Network Error'}
                </span>
                <span className="rounded-full border border-white/[0.11] bg-[#14161B] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4D4D8] tabular-nums">
                  {result.latencyMs} ms
                </span>
                <span className="font-mono text-[10px] text-[#A1A1AA]">
                  {result.action} · {result.timestamp}
                </span>
              </>
            ) : (
              <span className="font-mono text-[11px] text-[#A1A1AA]">
                Ready — select a JSON-RPC method above to verify the live endpoint.
              </span>
            )}
          </div>

          {result ? (
            <button
              type="button"
              onClick={() => {
                void handleCopy()
              }}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.11] bg-[#14161B] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#D4D4D8] transition hover:border-white/20 hover:bg-[#191C22] hover:text-[#F8FAFC]"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          ) : null}
        </div>

        {result?.errorMessage ? (
          <p className="mb-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {result.errorMessage}
          </p>
        ) : null}

        <pre className="max-h-80 overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-xl border border-white/[0.08] bg-[#090A0C] p-4 font-mono text-[11.5px] leading-relaxed text-[#D4D4D8]">
          {result
            ? result.rawJson
            : JSON.stringify(
                {
                  hint: 'Click "tools/list" or "get_services_and_pricing" to execute a real POST /.well-known/mcp call.',
                  sampleRequest: buildMcpRpcPayload('tools/list', 1),
                },
                null,
                2,
              )}
        </pre>
      </div>
    </div>
  )
}
