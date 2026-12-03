import { sha256Hex } from '../csv.ts'
import type { IntakeKeyRecord } from './types.ts'
import { prepareIngestBatch } from './ingestBatch.ts'
import { isCanonicalEntity, type CanonicalEntity } from './canonical.ts'
import { resolveIngestRoute, type IngestDialMode, type IngestRouteMode } from './ingestPolicy.ts'
import type { ExistingCanonicalRecord, MergeResolution } from './mergeEngine.ts'
import type { MappedRecord } from './schemaMap.ts'

export const MAX_INGEST_BODY_BYTES = 2_000_000
export const INGEST_TIMESTAMP_WINDOW_SECONDS = 300

const INTAKE_KEY_PATTERN = /^lei_[0-9a-f]{32,128}$/
const JSON_CONTENT_TYPE = /^application\/json(?:\s*;|$)/i

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': 'https://looseendsos.app',
  'Access-Control-Allow-Headers': 'authorization, content-type, idempotency-key, x-looseends-signature, x-looseends-timestamp, x-looseends-source',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

export interface IngestAutonomySnapshot {
  mode: IngestDialMode
  dollar_cap_cents: number
}

export interface IngestIdempotencyHit {
  batch_id: string
  request_hash: string
}

export interface CommitIngestArgs {
  workspaceId: string
  keyId: string
  idempotencyKey: string
  requestHash: string
  sourceSystem: string
  sourceSlug: string | null
  decision: ReturnType<typeof resolveIngestRoute>
  records: MappedRecord[]
  impactCents: number
}

export interface CommitIngestResult {
  batch_id: string
  status: 'accepted'
}

export interface IngestAdmin {
  findKeyByHash(keyHash: string): Promise<IntakeKeyRecord | null>
  loadAutonomy(workspaceId: string): Promise<IngestAutonomySnapshot>
  findIdempotency(workspaceId: string, key: string): Promise<IngestIdempotencyHit | null>
  commitIngest(args: CommitIngestArgs): Promise<CommitIngestResult>
}

export interface IngestHttpOptions {
  supabaseUrl: string
  serviceRoleKey: string
  admin?: IngestAdmin
  nowMs?: number
  sourceSlug?: string | null
}

export function sourceSlugFromUrl(url: string): string | null {
  try {
    const path = new URL(url).pathname
    for (const marker of ['/ingest-webhook/', '/api/v1/webhooks/ingest/']) {
      const index = path.indexOf(marker)
      if (index < 0) continue
      const slug = decodeURIComponent(path.slice(index + marker.length).split('/')[0] ?? '').trim()
      if (slug && slug !== 'ingest-webhook') return slug.slice(0, 80)
    }
  } catch {
    return null
  }
  return null
}

export async function handleIngestRecordsRequest(req: Request, options: IngestHttpOptions): Promise<Response> {
  return handleIngestRequest(req, options, false)
}

export async function handleIngestWebhookRequest(req: Request, options: IngestHttpOptions): Promise<Response> {
  return handleIngestRequest(req, options, true)
}

async function handleIngestRequest(req: Request, options: IngestHttpOptions, webhook: boolean): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' })
  const contentType = req.headers.get('content-type') ?? ''
  if (!JSON_CONTENT_TYPE.test(contentType.trim())) return json(415, { error: 'Content-Type must be application/json' })

  const rawBody = await req.text()
  if (new TextEncoder().encode(rawBody).byteLength > MAX_INGEST_BODY_BYTES) {
    return json(413, { error: 'Payload exceeds 2 MB limit' })
  }
  const token = readBearer(req.headers.get('authorization'))
  if (!token) return json(401, { error: 'Invalid intake key' })
  if (!options.supabaseUrl || !options.serviceRoleKey || !options.admin) {
    return json(503, { error: 'Ingest service is not configured' })
  }

  const signature = (req.headers.get('x-looseends-signature') ?? '').trim()
  const timestampRaw = (req.headers.get('x-looseends-timestamp') ?? '').trim()
  if (signature || timestampRaw) {
    const timestamp = Number(timestampRaw)
    const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000)
    if (!Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > INGEST_TIMESTAMP_WINDOW_SECONDS) {
      return json(401, { error: 'Invalid intake timestamp' })
    }
  }
  if (signature) {
    const provided = signature.replace(/^sha256=/i, '').trim()
    const expected = await hmacSha256Hex(token, rawBody)
    if (!timingSafeHexEqual(provided, expected)) return json(401, { error: 'Invalid intake signature' })
  }

  let payload: Record<string, unknown>
  try {
    const parsed = JSON.parse(rawBody) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'body', message: 'JSON object is required.' }] })
    }
    payload = parsed as Record<string, unknown>
  } catch {
    return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'body', message: 'Body must be valid JSON.' }] })
  }

  const slug = webhook
    ? (options.sourceSlug ?? sourceSlugFromUrl(req.url) ?? headerSlug(req) ?? stringField(payload.source_slug))
    : (headerSlug(req) ?? stringField(payload.source_slug))
  if (webhook && !slug) {
    return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'source_slug', message: 'Webhook source slug is required.' }] })
  }

  const idempotencyKey = (req.headers.get('idempotency-key') ?? stringField(payload.idempotency_key) ?? stringField(payload.external_event_id) ?? '').trim()
  if (!idempotencyKey || idempotencyKey.length > 160) {
    return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'idempotency_key', message: 'A strict idempotency key is required.' }] })
  }

  try {
    const keyHash = await sha256Hex(token)
    const key = await options.admin.findKeyByHash(keyHash)
    if (!key || key.revoked_at) return json(401, { error: 'Invalid intake key' })

    const requestHash = await sha256Hex(rawBody)
    const commit = payload.commit !== false
    if (commit) {
      const prior = await options.admin.findIdempotency(key.workspace_id, idempotencyKey)
      if (prior) {
        if (prior.request_hash !== requestHash) {
          return json(409, { status: 'idempotency_conflict', batch_id: prior.batch_id })
        }
        return json(200, { status: 'duplicate', batch_id: prior.batch_id })
      }
    }

    const requested = parseMode(payload.mode)
    if (!requested) {
      return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'mode', message: 'Mode must be shadow, staged, or live.' }] })
    }

    const prepared = await prepareIngestBatch({
      paste: stringField(payload.raw_text) ?? undefined,
      files: filesFromPayload(payload, slug),
      preset: stringField(payload.source_preset) ?? slug ?? 'auto',
      existing: existingFromPayload(payload.existing),
      entityOverrides: entityOverridesFromRecords(payload.records, slug),
      resolutions: resolutionsFromPayload(payload.resolutions),
    })
    if (prepared.records.length === 0) {
      return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'records', message: 'At least one record is required.' }] })
    }
    if (prepared.records.length > 500) {
      return json(400, { error: 'Invalid ingest payload', field_errors: [{ field: 'records', message: 'A single ingest accepts at most 500 records.' }] })
    }

    const autonomy = await options.admin.loadAutonomy(key.workspace_id)
    const decision = resolveIngestRoute({
      requestedMode: requested,
      dial: autonomy.mode,
      impactCents: prepared.preview.impact_cents,
      dollarCapCents: autonomy.dollar_cap_cents,
    })
    const preview = {
      routed_mode: decision.routed_mode,
      route_reason: decision.route_reason,
      live_authorized: decision.live_authorized,
      books_posted: false,
      new_count: prepared.preview.new_count,
      merge_count: prepared.preview.merge_count,
      quarantine_count: prepared.preview.quarantine_count,
      impact_cents: prepared.preview.impact_cents,
      balance_ok: prepared.preview.balance_ok,
      conflicts: prepared.preview.conflicts,
      records: prepared.records.map(record => ({
        record_key: record.record_key,
        canonical_entity: record.canonical_entity,
        external_id: record.external_id,
        amount_cents: record.amount_cents,
        parent_ref: record.parent_ref,
        source_metadata: record.source_metadata,
        math_errors: record.math_errors,
      })),
    }
    if (!commit) return json(200, { status: 'preview', ...preview })

    const staged = await options.admin.commitIngest({
      workspaceId: key.workspace_id,
      keyId: key.id,
      idempotencyKey,
      requestHash,
      sourceSystem: stringField(payload.source_system) ?? slug ?? 'any-crm-or-erp',
      sourceSlug: slug,
      decision,
      records: prepared.records,
      impactCents: prepared.preview.impact_cents,
    })
    return json(200, {
      status: 'accepted',
      batch_id: staged.batch_id,
      ...preview,
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'duplicate') return json(200, { status: 'duplicate' })
    if (err instanceof Error && err.message === 'idempotency_conflict') {
      return json(409, { status: 'idempotency_conflict' })
    }
    return json(500, { error: 'Ingest could not be staged' })
  }
}

function filesFromPayload(payload: Record<string, unknown>, slug: string | null): Array<{ fileName: string; text?: string }> {
  const files: Array<{ fileName: string; text?: string }> = []
  if (Array.isArray(payload.records)) {
    const groups = new Map<string, unknown[]>()
    for (const record of payload.records) {
      const row = record && typeof record === 'object' ? record as Record<string, unknown> : {}
      const hint = stringField(row.entity_hint) ?? 'records'
      const data = row.data && typeof row.data === 'object' ? row.data as Record<string, unknown> : row
      const list = groups.get(hint) ?? []
      list.push({ ...data, external_id: row.external_id ?? data.external_id })
      groups.set(hint, list)
    }
    for (const [hint, rows] of groups) {
      files.push({ fileName: `${slug ? `${slug}-` : ''}${hint}.json`, text: JSON.stringify(rows) })
    }
  }
  if (Array.isArray(payload.documents)) {
    for (const document of payload.documents) {
      if (!document || typeof document !== 'object') continue
      const row = document as Record<string, unknown>
      const name = stringField(row.file_name) ?? 'document.txt'
      const text = stringField(row.content)
      if (text) files.push({ fileName: name, text })
    }
  }
  return files
}

function existingFromPayload(value: unknown): ExistingCanonicalRecord[] | undefined {
  if (!Array.isArray(value)) return undefined
  const rows: ExistingCanonicalRecord[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.display_name !== 'string' || typeof row.canonical_entity !== 'string') continue
    if (!isCanonicalEntity(row.canonical_entity)) continue
    rows.push({
      id: row.id,
      canonical_entity: row.canonical_entity,
      external_id: stringField(row.external_id),
      email: stringField(row.email),
      phone: stringField(row.phone),
      tax_id: stringField(row.tax_id),
      display_name: row.display_name,
      fields: row.fields && typeof row.fields === 'object' && !Array.isArray(row.fields)
        ? row.fields as Record<string, string | number | null>
        : {},
    })
  }
  return rows
}

function entityOverridesFromRecords(records: unknown, slug: string | null): Record<string, CanonicalEntity> | undefined {
  if (!Array.isArray(records)) return undefined
  const overrides: Record<string, CanonicalEntity> = {}
  for (const record of records) {
    if (!record || typeof record !== 'object') continue
    const hint = stringField((record as Record<string, unknown>).entity_hint)
    if (hint && isCanonicalEntity(hint)) {
      overrides[`${slug ? `${slug}-` : ''}${hint}.json`] = hint
    }
  }
  return Object.keys(overrides).length > 0 ? overrides : undefined
}

function resolutionsFromPayload(value: unknown): Record<string, MergeResolution> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const out: Record<string, MergeResolution> = {}
  for (const [key, resolution] of Object.entries(value as Record<string, unknown>)) {
    if (resolution === 'merge_fill_blanks' || resolution === 'overwrite_existing' || resolution === 'create_separate' || resolution === 'skip_quarantine') {
      out[key] = resolution
    }
  }
  return out
}

function parseMode(value: unknown): IngestRouteMode | null {
  if (value === undefined || value === null || value === '') return 'shadow'
  if (value === 'shadow' || value === 'staged' || value === 'live') return value
  return null
}

function stringField(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function headerSlug(req: Request): string | null {
  return stringField(req.headers.get('x-looseends-source'))
}

function readBearer(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  const token = match?.[1] ?? ''
  return INTAKE_KEY_PATTERN.test(token) ? token : null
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
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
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
