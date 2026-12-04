import { sha256Hex } from '../csv.ts'
import { normalizeUniversalIntake } from './normalizeIntake.ts'
import {
  IntakeKeyInactiveError,
  MAX_INTAKE_BODY_BYTES,
  type IntakeAdmin,
  type StageIntakeResult,
} from './types.ts'

const INTAKE_KEY_PATTERN = /^lei_[0-9a-f]{32,128}$/
const JSON_CONTENT_TYPE = /^application\/json(?:\s*;|$)/i

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': 'https://looseendsos.app',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-looseends-signature',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

export interface IntakeRequestOptions {
  supabaseUrl: string
  serviceRoleKey: string
  admin?: IntakeAdmin
  createAdmin?: () => IntakeAdmin
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const a = aHex.trim().toLowerCase()
  const b = bHex.trim().toLowerCase()
  if (!a || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

async function hmacSha256Hex(secret: string, rawBody: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(rawBody))
  return Array.from(new Uint8Array(sig), byte => byte.toString(16).padStart(2, '0')).join('')
}

function readBearer(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  const token = match?.[1] ?? ''
  if (!INTAKE_KEY_PATTERN.test(token)) return null
  return token
}

function isStageResult(value: unknown): value is StageIntakeResult {
  if (!value || typeof value !== 'object') return false
  const status = (value as { status?: unknown }).status
  return status === 'accepted' || status === 'duplicate'
}

export async function handleUniversalIntakeRequest(
  req: Request,
  options: IntakeRequestOptions,
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' })
  }

  const contentType = req.headers.get('content-type') ?? ''
  if (!JSON_CONTENT_TYPE.test(contentType.trim())) {
    return json(415, { error: 'Content-Type must be application/json' })
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > MAX_INTAKE_BODY_BYTES) {
    return json(413, { error: 'Payload exceeds 1 MB limit' })
  }

  const rawBody = await req.text()
  if (new TextEncoder().encode(rawBody).byteLength > MAX_INTAKE_BODY_BYTES) {
    return json(413, { error: 'Payload exceeds 1 MB limit' })
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody) as unknown
  } catch {
    return json(400, {
      error: 'Invalid intake payload',
      field_errors: [{ field: 'body', message: 'Body must be valid JSON.' }],
    })
  }

  const token = readBearer(req.headers.get('authorization'))
  if (!token) {
    return json(401, { error: 'Invalid intake key' })
  }

  if (!options.supabaseUrl || !options.serviceRoleKey) {
    return json(503, { error: 'Intake service is not configured' })
  }

  const admin = options.admin ?? options.createAdmin?.()
  if (!admin) {
    return json(503, { error: 'Intake service is not configured' })
  }

  try {
    const keyHash = await sha256Hex(token)
    const key = await admin.findKeyByHash(keyHash)
    if (!key || key.revoked_at) {
      return json(401, { error: 'Invalid intake key' })
    }

    const signature = (req.headers.get('x-looseends-signature') ?? '').trim()
    if (signature) {
      const provided = signature.replace(/^sha256=/i, '').trim()
      const expected = await hmacSha256Hex(token, rawBody)
      if (!timingSafeHexEqual(provided, expected)) {
        return json(401, { error: 'Invalid intake signature' })
      }
    }

    const normalized = normalizeUniversalIntake(payload)
    if (!normalized.ok) {
      return json(normalized.status, {
        error: normalized.error,
        ...(normalized.field_errors.length > 0 ? { field_errors: normalized.field_errors } : {}),
      })
    }

    const { value } = normalized
    const staged = await admin.stageShadowIntake({
      workspaceId: key.workspace_id,
      keyId: key.id,
      sourceSystem: value.source_system,
      eventType: value.event_type,
      externalEventId: value.external_event_id,
      recordCount: value.records.length,
      normalized: {
        source_system: value.source_system,
        event_type: value.event_type,
        external_event_id: value.external_event_id,
        mode: 'shadow',
        records: value.records,
        staging_files: value.staging_files,
        bundle: value.bundle,
      },
      customFields: value.records,
      shadowFileName: value.shadow_file_name,
      findings: value.findings,
    })

    if (!isStageResult(staged)) {
      return json(500, { error: 'Intake could not be staged' })
    }
    if (staged.status === 'duplicate') {
      return json(200, { status: 'duplicate' })
    }

    return json(200, {
      status: 'accepted',
      event_id: staged.event_id ?? null,
      shadow_session_id: staged.shadow_session_id ?? null,
      record_count: staged.record_count ?? value.records.length,
    })
  } catch (err) {
    if (err instanceof IntakeKeyInactiveError) {
      return json(401, { error: 'Invalid intake key' })
    }
    return json(500, { error: 'Intake could not be staged' })
  }
}
