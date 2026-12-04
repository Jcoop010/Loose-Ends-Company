export const MAGIC_LINK_SCOPES = [
  'quote_view',
  'quote_sign',
  'invoice_view',
  'invoice_pay',
  'invoice_ack',
  'po_confirm',
  'packing_slip',
] as const

export type MagicLinkScope = (typeof MAGIC_LINK_SCOPES)[number]

const SINGLE_USE = new Set<MagicLinkScope>(['quote_sign', 'invoice_pay', 'invoice_ack', 'po_confirm', 'packing_slip'])

export interface MagicLinkRecord {
  token_hash: string
  scope: MagicLinkScope
  subject_type: 'quote' | 'invoice' | 'purchase_order'
  subject_id: string
  expires_at: string
  used_at: string | null
  revoked_at: string | null
}

export interface MagicLinkIssue {
  token: string
  record: MagicLinkRecord
}

export function isMagicLinkToken(token: string): boolean {
  return /^mel_[0-9a-f]{64}$/.test(token.trim())
}

export function isMagicLinkScope(value: string): value is MagicLinkScope {
  return (MAGIC_LINK_SCOPES as readonly string[]).includes(value)
}

export async function issueScopedMagicLink(input: {
  scope: MagicLinkScope
  subjectType: MagicLinkRecord['subject_type']
  subjectId: string
  ttlSeconds: number
  nowMs?: number
}): Promise<MagicLinkIssue> {
  const now = input.nowMs ?? Date.now()
  const ttl = Math.min(60 * 60 * 24 * 30, Math.max(60, Math.trunc(input.ttlSeconds)))
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  const token = `mel_${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}`
  return {
    token,
    record: {
      token_hash: await sha256(token),
      scope: input.scope,
      subject_type: input.subjectType,
      subject_id: input.subjectId,
      expires_at: new Date(now + ttl * 1000).toISOString(),
      used_at: null,
      revoked_at: null,
    },
  }
}

export async function previewScopedMagicLink(
  token: string,
  record: MagicLinkRecord | null,
  nowMs = Date.now(),
): Promise<{ ok: true; scope: MagicLinkScope; subject_type: string; subject_id: string; expires_at: string } | { ok: false; error: string }> {
  const gate = await gateToken(token, record, nowMs, null)
  if (!gate.ok) return gate
  return {
    ok: true,
    scope: gate.record.scope,
    subject_type: gate.record.subject_type,
    subject_id: gate.record.subject_id,
    expires_at: gate.record.expires_at,
  }
}

export async function redeemScopedMagicLink(input: {
  token: string
  record: MagicLinkRecord | null
  action: MagicLinkScope
  nowMs?: number
}): Promise<{ ok: true; record: MagicLinkRecord; audit: { action: MagicLinkScope; subject_id: string; at: string } } | { ok: false; error: string }> {
  const now = input.nowMs ?? Date.now()
  const gate = await gateToken(input.token, input.record, now, input.action)
  if (!gate.ok) return gate
  const usedAt = SINGLE_USE.has(gate.record.scope) ? new Date(now).toISOString() : gate.record.used_at
  return {
    ok: true,
    record: { ...gate.record, used_at: usedAt },
    audit: { action: input.action, subject_id: gate.record.subject_id, at: new Date(now).toISOString() },
  }
}

async function gateToken(
  token: string,
  record: MagicLinkRecord | null,
  nowMs: number,
  action: MagicLinkScope | null,
): Promise<{ ok: true; record: MagicLinkRecord } | { ok: false; error: string }> {
  if (!isMagicLinkToken(token)) return { ok: false, error: 'This link is not a Loose Ends magic link.' }
  if (!record) return { ok: false, error: 'This link is unknown.' }
  const hash = await sha256(token.trim())
  if (hash !== record.token_hash) return { ok: false, error: 'This link does not match the stored hash.' }
  if (record.revoked_at) return { ok: false, error: 'This link was revoked.' }
  if (Date.parse(record.expires_at) <= nowMs) return { ok: false, error: 'This link has expired.' }
  if (record.used_at && SINGLE_USE.has(record.scope)) return { ok: false, error: 'This link was already used.' }
  if (action && action !== record.scope) return { ok: false, error: 'This link is not authorized for that action.' }
  return { ok: true, record }
}

async function sha256(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}
