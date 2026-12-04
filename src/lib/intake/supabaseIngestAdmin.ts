import type { SupabaseClient } from '@supabase/supabase-js'
import type { IntakeKeyRecord } from './types.ts'
import type {
  CommitIngestArgs,
  CommitIngestResult,
  IngestAdmin,
  IngestAutonomySnapshot,
  IngestIdempotencyHit,
} from './ingestHttp.ts'
import type { IngestDialMode } from './ingestPolicy.ts'

const DIAL_MODES = new Set<IngestDialMode>(['observe', 'manual', 'draft_and_approve', 'approve_1tap', 'full_auto'])

export function createSupabaseIngestAdmin(client: SupabaseClient): IngestAdmin {
  return {
    async findKeyByHash(keyHash: string): Promise<IntakeKeyRecord | null> {
      const { data, error } = await client
        .from('workspace_intake_keys')
        .select('id, workspace_id, key_prefix, revoked_at')
        .eq('key_hash', keyHash)
        .maybeSingle()
      if (error) throw new Error('Intake key lookup failed')
      if (!data || typeof data.id !== 'string' || typeof data.workspace_id !== 'string') return null
      return {
        id: data.id,
        workspace_id: data.workspace_id,
        key_prefix: typeof data.key_prefix === 'string' ? data.key_prefix : '',
        revoked_at: typeof data.revoked_at === 'string' ? data.revoked_at : null,
      }
    },

    async loadAutonomy(workspaceId: string): Promise<IngestAutonomySnapshot> {
      const { data, error } = await client
        .from('workspace_settings')
        .select('autonomy_rules, auto_limit_cents')
        .eq('workspace_id', workspaceId)
        .maybeSingle()
      if (error || !data) return { mode: 'approve_1tap', dollar_cap_cents: 50000 }
      const rules = data.autonomy_rules && typeof data.autonomy_rules === 'object'
        ? data.autonomy_rules as Record<string, unknown>
        : {}
      const configured = rules.commit_live_ingest
      const mode = typeof configured === 'string' && DIAL_MODES.has(configured as IngestDialMode)
        ? configured as IngestDialMode
        : 'approve_1tap'
      const cap = typeof data.auto_limit_cents === 'number' ? data.auto_limit_cents : 50000
      return { mode, dollar_cap_cents: cap }
    },

    async findIdempotency(workspaceId: string, key: string): Promise<IngestIdempotencyHit | null> {
      const { data, error } = await client
        .from('crm_ingest_batches')
        .select('id, request_hash')
        .eq('workspace_id', workspaceId)
        .eq('idempotency_key', key)
        .maybeSingle()
      if (error) throw new Error('Idempotency lookup failed')
      if (!data || typeof data.id !== 'string' || typeof data.request_hash !== 'string') return null
      return { batch_id: data.id, request_hash: data.request_hash }
    },

    async commitIngest(args: CommitIngestArgs): Promise<CommitIngestResult> {
      const { data, error } = await client.rpc('apply_crm_ingest_atomic', {
        p_workspace_id: args.workspaceId,
        p_key_id: args.keyId,
        p_idempotency_key: args.idempotencyKey,
        p_request_hash: args.requestHash,
        p_source_system: args.sourceSystem,
        p_source_slug: args.sourceSlug,
        p_requested_mode: args.decision.requested_mode,
        p_routed_mode: args.decision.routed_mode,
        p_route_reason: args.decision.route_reason,
        p_impact_cents: args.impactCents,
        p_autonomy_mode: args.decision.autonomy_mode,
        p_ledger_status: args.decision.ledger_status,
        p_plan: {
          records: args.records.map(record => ({
            record_key: record.record_key,
            canonical_entity: record.canonical_entity,
            external_id: record.external_id,
            parent_key: record.parent_ref,
            amount_cents: record.amount_cents,
            fields: record.fields,
            source_metadata: record.source_metadata,
            math_errors: record.math_errors,
          })),
        },
      })
      if (error) {
        if (/idempotency_conflict/i.test(error.message)) throw new Error('idempotency_conflict')
        if (/duplicate ingest/i.test(error.message)) throw new Error('duplicate')
        throw new Error('Ingest commit failed')
      }
      if (!data || typeof data !== 'object' || typeof (data as { batch_id?: unknown }).batch_id !== 'string') {
        throw new Error('Ingest commit failed')
      }
      const status = (data as { status?: unknown }).status
      if (status === 'duplicate') throw new Error('duplicate')
      if (status === 'idempotency_conflict') throw new Error('idempotency_conflict')
      return { batch_id: (data as { batch_id: string }).batch_id, status: 'accepted' }
    },
  }
}
