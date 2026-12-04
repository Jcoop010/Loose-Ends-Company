import { sha256Hex } from '../csv'
import { isMigrationEntityKind } from '../migration/entityHints'
import type { MigrationFileInput } from '../migration/types'
import { assertSupabaseConfigured, supabase } from '../supabase'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export interface WorkspaceIntakeKey {
  id: string
  workspace_id: string
  label: string
  key_prefix: string
  created_at: string
  revoked_at: string | null
  last_used_at: string | null
}

export interface IntakeEventSummary {
  id: string
  workspace_id: string
  source_system: string
  event_type: string
  external_event_id: string
  mode: string
  status: string
  record_count: number
  shadow_session_id: string | null
  created_at: string
}

const KEY_COLUMNS = 'id, workspace_id, label, key_prefix, created_at, revoked_at, last_used_at'
const EVENT_COLUMNS = 'id, workspace_id, source_system, event_type, external_event_id, mode, status, record_count, shadow_session_id, created_at'

function requireWorkspaceId(workspaceId: string): void {
  assertSupabaseConfigured()
  if (!UUID_PATTERN.test(workspaceId)) {
    throw new Error('Valid workspace UUID is required.')
  }
}

export async function fetchWorkspaceIntakeKeys(workspaceId: string): Promise<WorkspaceIntakeKey[]> {
  requireWorkspaceId(workspaceId)
  const { data, error } = await supabase
    .from('workspace_intake_keys')
    .select(KEY_COLUMNS)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as WorkspaceIntakeKey[]
}

export async function mintWorkspaceIntakeKey(params: {
  workspaceId: string
  label: string
}): Promise<{ rawKey: string; keyRecord: WorkspaceIntakeKey }> {
  requireWorkspaceId(params.workspaceId)
  const label = params.label.trim()
  if (label.length < 2 || label.length > 120) {
    throw new Error('Key label must be between 2 and 120 characters.')
  }

  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  const rawKey = `lei_${hex}`
  const keyPrefix = rawKey.slice(0, 12)
  const keyHash = await sha256Hex(rawKey)

  const { data, error } = await supabase
    .from('workspace_intake_keys')
    .insert({
      workspace_id: params.workspaceId,
      label,
      key_hash: keyHash,
      key_prefix: keyPrefix,
    })
    .select(KEY_COLUMNS)
    .single()
  if (error) throw error

  return {
    rawKey,
    keyRecord: data as WorkspaceIntakeKey,
  }
}

export async function revokeWorkspaceIntakeKey(params: {
  workspaceId: string
  keyId: string
}): Promise<WorkspaceIntakeKey> {
  requireWorkspaceId(params.workspaceId)
  if (!UUID_PATTERN.test(params.keyId)) {
    throw new Error('Valid intake key UUID is required.')
  }
  const { data, error } = await supabase
    .from('workspace_intake_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('workspace_id', params.workspaceId)
    .eq('id', params.keyId)
    .select(KEY_COLUMNS)
    .single()
  if (error) throw error
  return data as WorkspaceIntakeKey
}

export async function fetchRecentIntakeEvents(workspaceId: string): Promise<IntakeEventSummary[]> {
  requireWorkspaceId(workspaceId)
  const { data, error } = await supabase
    .from('intake_events')
    .select(EVENT_COLUMNS)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return (data ?? []) as IntakeEventSummary[]
}

export async function fetchIntakeStagingFiles(params: {
  workspaceId: string
  shadowSessionId: string
}): Promise<MigrationFileInput[]> {
  requireWorkspaceId(params.workspaceId)
  if (!UUID_PATTERN.test(params.shadowSessionId)) {
    throw new Error('Valid shadow session UUID is required.')
  }
  const { data, error } = await supabase
    .from('intake_events')
    .select('normalized_json')
    .eq('workspace_id', params.workspaceId)
    .eq('shadow_session_id', params.shadowSessionId)
    .maybeSingle()
  if (error) throw error
  const normalized = (data as { normalized_json?: unknown } | null)?.normalized_json
  if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized)) return []
  const files = (normalized as { staging_files?: unknown }).staging_files
  if (!Array.isArray(files)) return []

  const staged: MigrationFileInput[] = []
  for (const file of files) {
    if (!file || typeof file !== 'object') continue
    const row = file as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.file_name !== 'string' || typeof row.content !== 'string') {
      continue
    }
    const override = typeof row.override_kind === 'string' && isMigrationEntityKind(row.override_kind)
      ? row.override_kind
      : undefined
    staged.push({
      id: row.id,
      file_name: row.file_name,
      content: row.content,
      override_kind: override,
    })
  }
  return staged
}
