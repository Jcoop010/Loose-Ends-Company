import { fetchAllWorkspaceRows } from '../queries'
import { assertSupabaseConfigured, supabase } from '../supabase'
import type {
  MigrationBatchRecord,
  MigrationCommitResult,
  MigrationNormalizedBundle,
} from './types'

export async function fetchMigrationBatches(
  workspaceId: string,
): Promise<MigrationBatchRecord[]> {
  return (
    (await fetchAllWorkspaceRows<MigrationBatchRecord>({
      table: 'migration_batches',
      workspaceId,
      orderBy: 'created_at',
      ascending: false,
    })) ?? []
  )
}

export async function commitMigrationBundleInDb(params: {
  workspaceId: string
  bundle: MigrationNormalizedBundle
}): Promise<MigrationCommitResult> {
  assertSupabaseConfigured()
  if (!params.bundle.validation.cent_verified || params.bundle.validation.errors.length > 0) {
    throw new Error(
      params.bundle.validation.errors[0] ||
        'Migration bundle failed deterministic cent-math validation.',
    )
  }

  const { data, error } = await supabase.rpc('commit_migration_batch_atomic', {
    p_workspace_id: params.workspaceId,
    p_source_system: params.bundle.source_system,
    p_file_manifest: params.bundle.file_manifest,
    p_validation_report: params.bundle.validation,
    p_payload: params.bundle.payload,
  })

  if (error) {
    throw error
  }
  if (!data) {
    throw new Error('Migration commit returned no result.')
  }
  return data as MigrationCommitResult
}

export async function undoMigrationBatchInDb(params: {
  workspaceId: string
  batchId: string
}): Promise<{
  batch_id: string
  action_ledger_id: string | null
  status: 'rolled_back'
}> {
  assertSupabaseConfigured()
  const { data, error } = await supabase.rpc('undo_migration_batch_atomic', {
    p_workspace_id: params.workspaceId,
    p_batch_id: params.batchId,
  })
  if (error) {
    throw error
  }
  if (!data) {
    throw new Error('Migration undo returned no result.')
  }
  return data as {
    batch_id: string
    action_ledger_id: string | null
    status: 'rolled_back'
  }
}
