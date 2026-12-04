import React, { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound, Radar, Trash2 } from 'lucide-react'
import {
  fetchRecentIntakeEvents,
  fetchWorkspaceIntakeKeys,
  mintWorkspaceIntakeKey,
  revokeWorkspaceIntakeKey,
  type IntakeEventSummary,
  type WorkspaceIntakeKey,
} from '../../../lib/intake/intakeQueries'
import { formatDateTime } from '../../../lib/format'
import { SUPABASE_URL } from '../../../lib/supabase'
import { Badge, EmptyState } from '../../../components/ui/MetricCard'
import { useToast } from '../../../components/ui/Toast'

export interface UniversalIntakePanelProps {
  workspaceId: string
  isAdminOrOwner: boolean
  timezone?: string | null
}

export function UniversalIntakePanel({
  workspaceId,
  isAdminOrOwner,
  timezone,
}: UniversalIntakePanelProps): React.ReactElement {
  const toast = useToast()
  const endpointUrl = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/universal-intake`

  const [keys, setKeys] = useState<WorkspaceIntakeKey[]>([])
  const [events, setEvents] = useState<IntakeEventSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const [label, setLabel] = useState('CRM intake')
  const [minting, setMinting] = useState(false)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)
  const [copied, setCopied] = useState<'endpoint' | 'key' | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [nextKeys, nextEvents] = await Promise.all([
        fetchWorkspaceIntakeKeys(workspaceId),
        fetchRecentIntakeEvents(workspaceId),
      ])
      setKeys(nextKeys)
      setEvents(nextEvents)
      setUnavailable(false)
    } catch {
      setKeys([])
      setEvents([])
      setUnavailable(true)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void load()
  }, [load])

  const copyText = async (kind: 'endpoint' | 'key', value: string, title: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(prev => (prev === kind ? null : prev)), 2500)
      toast.success(title, kind === 'key' ? 'Store it in your integration. It will not be shown again.' : endpointUrl)
    } catch {
      toast.error('Copy failed', 'Select the value and copy it manually.')
    }
  }

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!isAdminOrOwner || minting) return
    setMinting(true)
    try {
      const { rawKey, keyRecord } = await mintWorkspaceIntakeKey({
        workspaceId,
        label,
      })
      setRevealedKey(rawKey)
      setKeys(prev => [keyRecord, ...prev])
      toast.success('Intake key created', 'Copy it now. Loose Ends OS stores only the SHA-256 hash.')
    } catch (err) {
      toast.error('Could not create intake key', err instanceof Error ? err.message : 'Retry.')
    } finally {
      setMinting(false)
    }
  }

  const handleRevoke = async (keyId: string) => {
    if (!isAdminOrOwner || revokingId) return
    setRevokingId(keyId)
    try {
      const updated = await revokeWorkspaceIntakeKey({ workspaceId, keyId })
      setKeys(prev => prev.map(item => (item.id === updated.id ? updated : item)))
      toast.info('Intake key revoked', `${updated.label} (${updated.key_prefix}…) can no longer post events.`)
    } catch (err) {
      toast.error('Revoke failed', err instanceof Error ? err.message : 'Retry.')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <section aria-label="Universal Intake" className="exec-surface p-5 sm:p-6 space-y-5 lg:col-span-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Radar className="h-4 w-4 text-[#F2541B]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Universal Intake</h2>
            <Badge tone="emerald">Shadow Mode only</Badge>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-slate-600">
            Let a CRM or ERP push records into this workspace. Events land in Shadow Mode for review
            and transfer into Migration Center. Live books stay unchanged until you commit that batch,
            which remains reversible with 1-Click Undo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyText('endpoint', endpointUrl, 'Intake endpoint copied')}
          className="exec-btn-secondary !px-3 !py-1.5 !text-xs self-start"
        >
          {copied === 'endpoint' ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Copy endpoint
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Endpoint</p>
        <code className="mt-1 block break-all font-mono text-[11px] text-slate-900">{endpointUrl}</code>
        <p className="mt-2 text-[11px] text-slate-500">
          Send <span className="font-mono">Authorization: Bearer lei_…</span> and JSON. An optional{' '}
          <span className="font-mono">X-LooseEnds-Signature</span> header carries HMAC-SHA256 of the raw body.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Intake keys</h3>
          <p className="text-xs text-slate-600">
            Create one key per connected system. The secret is shown once. Revoke a key to stop that system immediately.
          </p>
          {!isAdminOrOwner ? (
            <p className="text-xs text-slate-500">Only a workspace owner can create or revoke intake keys.</p>
          ) : null}
          <form onSubmit={event => void handleCreate(event)} className="flex flex-wrap items-end gap-2">
            <div className="min-w-[180px] flex-1">
              <label htmlFor="intake-key-label" className="exec-label">
                Key label
              </label>
              <input
                id="intake-key-label"
                type="text"
                required
                minLength={2}
                maxLength={120}
                disabled={!isAdminOrOwner || minting}
                value={label}
                onChange={event => setLabel(event.target.value)}
                className="exec-input !py-1.5 !text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={!isAdminOrOwner || minting}
              className="exec-btn-primary !px-3.5 !py-2 !text-xs touch-target"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {minting ? 'Creating…' : 'Create intake key'}
            </button>
          </form>

          {revealedKey ? (
            <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-emerald-950">Copy this key now. It cannot be displayed again.</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void copyText('key', revealedKey, 'Intake key copied')}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {copied === 'key' ? 'Copied' : 'Copy key'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevealedKey(null)}
                    className="font-semibold text-slate-700 underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <code className="block break-all font-mono text-[11px] text-emerald-950">{revealedKey}</code>
            </div>
          ) : null}

          {loading ? (
            <p className="text-xs text-slate-500">Loading intake keys…</p>
          ) : keys.length === 0 ? (
            <p className="text-xs text-slate-500">
              {unavailable ? 'Intake storage is not available in this workspace yet.' : 'No intake keys yet.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 text-xs">
              {keys.map(item => (
                <li key={item.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{item.label}</span>
                      <code className="font-mono text-[11px] text-slate-600">{item.key_prefix}…</code>
                      <Badge tone={item.revoked_at ? 'rose' : 'emerald'}>
                        {item.revoked_at ? 'Revoked' : 'Active'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Created {formatDateTime(item.created_at, timezone)}
                      {' · '}
                      Last used {item.last_used_at ? formatDateTime(item.last_used_at, timezone) : 'never'}
                    </p>
                  </div>
                  {!item.revoked_at && isAdminOrOwner ? (
                    <button
                      type="button"
                      disabled={revokingId === item.id}
                      onClick={() => void handleRevoke(item.id)}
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

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Recent events</h3>
          <p className="text-xs text-slate-600">The latest 20 accepted events for this workspace.</p>
          {loading ? (
            <p className="text-xs text-slate-500">Loading intake events…</p>
          ) : events.length === 0 ? (
            <EmptyState
              icon={<Radar className="h-5 w-5" aria-hidden="true" />}
              title="No intake events yet"
              description="When a connected system posts an event, its source, type, and record count appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 text-xs max-h-80 overflow-y-auto">
              {events.map(item => (
                <li key={item.id} className="space-y-1 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{item.source_system}</span>
                    <code className="font-mono text-[11px] text-slate-600">{item.event_type}</code>
                    <Badge tone="emerald">{item.status}</Badge>
                    <Badge tone="neutral">{item.mode}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {item.external_event_id} · {item.record_count} record{item.record_count === 1 ? '' : 's'} ·{' '}
                    {formatDateTime(item.created_at, timezone)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
