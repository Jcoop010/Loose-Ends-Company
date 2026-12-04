import { useEffect, useState, type ReactElement } from 'react'
import { supabase } from '../../lib/supabase'
import { isMagicLinkScope, type MagicLinkScope } from '../../lib/portal/scopedMagicLink'

interface Preview {
  scope: MagicLinkScope
  subject_type: string
  subject_id: string
  expires_at: string
}

export function MagicLinkPortal({ token }: { token: string }): ReactElement {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signer, setSigner] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void supabase.rpc('preview_scoped_magic_link', { p_token: token }).then(({ data, error: rpcError }) => {
      if (cancelled) return
      if (rpcError || !data || typeof data !== 'object' || (data as { ok?: unknown }).ok !== true) {
        setError(rpcError?.message || (data && typeof data === 'object' ? String((data as { error?: unknown }).error ?? '') : '') || 'This link is not active.')
        return
      }
      const row = data as { scope?: unknown; subject_type?: unknown; subject_id?: unknown; expires_at?: unknown }
      if (typeof row.scope !== 'string' || !isMagicLinkScope(row.scope)) {
        setError('This link is not active.')
        return
      }
      setPreview({
        scope: row.scope,
        subject_type: typeof row.subject_type === 'string' ? row.subject_type : 'record',
        subject_id: typeof row.subject_id === 'string' ? row.subject_id : '',
        expires_at: typeof row.expires_at === 'string' ? row.expires_at : '',
      })
    })
    return () => {
      cancelled = true
    }
  }, [token])

  async function redeem() {
    if (!preview) return
    setBusy(true)
    const { data, error: rpcError } = await supabase.rpc('redeem_scoped_magic_link', {
      p_token: token,
      p_action: preview.scope,
      p_signer_name: signer,
    })
    setBusy(false)
    if (rpcError || !data || typeof data !== 'object' || (data as { ok?: unknown }).ok !== true) {
      setError(rpcError?.message || 'The action was not recorded.')
      return
    }
    setDone('Recorded. The ledger has the audit event, and this link will not repeat a one-time action.')
  }

  return (
    <main className="min-h-screen bg-[#0B0E11] px-4 py-10 text-white">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-[#12171e] p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF5A1F]">Loose Ends OS</p>
        <h1 className="mt-2 text-2xl font-semibold">Secure record link</h1>
        {error ? <p className="mt-4 text-sm text-rose-200">{error}</p> : null}
        {preview ? (
          <div className="mt-4 space-y-3 text-sm text-slate-200">
            <p>Scope: {preview.scope.replace(/_/g, ' ')}</p>
            <p>Expires {preview.expires_at.slice(0, 16).replace('T', ' ')} UTC</p>
            {preview.scope === 'quote_sign' || preview.scope === 'po_confirm' ? (
              <label className="block text-xs text-slate-400">
                Your name
                <input value={signer} onChange={event => setSigner(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              </label>
            ) : null}
            <button type="button" disabled={busy || Boolean(done)} onClick={() => void redeem()} className="rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {labelFor(preview.scope)}
            </button>
          </div>
        ) : null}
        {done ? <p className="mt-4 text-sm text-white">{done}</p> : null}
      </div>
    </main>
  )
}

function labelFor(scope: MagicLinkScope): string {
  if (scope === 'quote_sign') return 'Sign quote'
  if (scope === 'invoice_pay') return 'Acknowledge payment'
  if (scope === 'invoice_ack') return 'Acknowledge invoice'
  if (scope === 'po_confirm') return 'Confirm fulfillment'
  if (scope === 'packing_slip') return 'Confirm packing slip'
  return 'View record'
}
