import type { ShadowFindingCategory } from '../autonomousOs/types'
import type { MigrationEntityKind, MigrationFileInput, MigrationNormalizedBundle } from '../migration/types'

export const MAX_INTAKE_RECORDS = 500
export const MAX_INTAKE_BODY_BYTES = 1_048_576
export const LIVE_INTAKE_MESSAGE = 'live intake requires review in Migration Center'

export interface IntakeFieldError {
  field: string
  message: string
}

export interface IntakeRecordPreservation {
  external_id: string
  entity_hint: string
  canonical_module: MigrationEntityKind
  custom_fields: Record<string, unknown>
}

export interface IntakeFindingDraft {
  category: ShadowFindingCategory
  counterparty: string
  amount_cents: number
  proof_summary: string
  evidence_json: Record<string, string | number | boolean | null>
}

export interface NormalizedIntake {
  source_system: string
  event_type: string
  external_event_id: string
  mode: 'shadow'
  records: IntakeRecordPreservation[]
  bundle: MigrationNormalizedBundle
  staging_files: MigrationFileInput[]
  shadow_file_name: string
  findings: IntakeFindingDraft[]
  leak_cents: number
}

export type NormalizeIntakeResult =
  | { ok: true; value: NormalizedIntake }
  | { ok: false; status: 400 | 422; error: string; field_errors: IntakeFieldError[] }

export interface IntakeKeyRecord {
  id: string
  workspace_id: string
  key_prefix: string
  revoked_at: string | null
}

export interface StageIntakeArgs {
  workspaceId: string
  keyId: string
  sourceSystem: string
  eventType: string
  externalEventId: string
  recordCount: number
  normalized: Record<string, unknown>
  customFields: IntakeRecordPreservation[]
  shadowFileName: string
  findings: IntakeFindingDraft[]
}

export interface StageIntakeResult {
  status: 'accepted' | 'duplicate'
  event_id?: string
  shadow_session_id?: string
  record_count?: number
  finding_count?: number
}

export interface IntakeAdmin {
  findKeyByHash(keyHash: string): Promise<IntakeKeyRecord | null>
  stageShadowIntake(args: StageIntakeArgs): Promise<StageIntakeResult>
}

export class IntakeKeyInactiveError extends Error {
  constructor() {
    super('Intake key is not active')
    this.name = 'IntakeKeyInactiveError'
  }
}
