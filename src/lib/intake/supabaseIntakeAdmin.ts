import type { SupabaseClient } from '@supabase/supabase-js'
import {
  IntakeKeyInactiveError,
  type IntakeAdmin,
  type IntakeKeyRecord,
  type StageIntakeArgs,
  type StageIntakeResult,
} from './types.ts'

interface KeyRow {
  id: string
  workspace_id: string
  key_prefix: string
  revoked_at: string | null
}

function isKeyRow(value: unknown): value is KeyRow {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<KeyRow>
  return typeof row.id === 'string' && typeof row.workspace_id === 'string' && typeof row.key_prefix === 'string'
}

function isStageResult(value: unknown): value is StageIntakeResult {
  if (!value || typeof value !== 'object') return false
  const status = (value as { status?: unknown }).status
  return status === 'accepted' || status === 'duplicate'
}

export function createSupabaseIntakeAdmin(client: SupabaseClient): IntakeAdmin {
  return {
    async findKeyByHash(keyHash: string): Promise<IntakeKeyRecord | null> {
      const { data, error } = await client
        .from('workspace_intake_keys')
        .select('id, workspace_id, key_prefix, revoked_at')
        .eq('key_hash', keyHash)
        .maybeSingle()
      if (error) {
        throw new Error('Intake key lookup failed')
      }
      if (!isKeyRow(data)) return null
      return {
        id: data.id,
        workspace_id: data.workspace_id,
        key_prefix: data.key_prefix,
        revoked_at: data.revoked_at,
      }
    },

    async stageShadowIntake(args: StageIntakeArgs): Promise<StageIntakeResult> {
      const { data, error } = await client.rpc('stage_universal_intake_event', {
        p_workspace_id: args.workspaceId,
        p_key_id: args.keyId,
        p_source_system: args.sourceSystem,
        p_event_type: args.eventType,
        p_external_event_id: args.externalEventId,
        p_record_count: args.recordCount,
        p_normalized: args.normalized,
        p_custom_fields: args.customFields,
        p_shadow_file_name: args.shadowFileName,
        p_findings: args.findings,
      })
      if (error) {
        if (/intake key is not active/i.test(error.message)) {
          throw new IntakeKeyInactiveError()
        }
        throw new Error('Intake staging failed')
      }
      if (!isStageResult(data)) {
        throw new Error('Intake staging failed')
      }
      return data
    },
  }
}
