import { assertSupabaseConfigured, supabase } from '../supabase'
import type { AutonomyMode, Release2InventoryItem } from '../autonomousOs'
import type {
  CaptureAutonomyDecision,
  CaptureEventRecord,
  CaptureMatchedEntities,
  CaptureValidationReport,
  ExtractedCapturePayload,
  SnapRouteLiveApi,
} from './types'

export async function invokeSnapRouteBarcode(
  workspaceId: string,
  code: string,
): Promise<{ item: Release2InventoryItem | null }> {
  assertSupabaseConfigured()
  const { data, error } = await supabase.functions.invoke('snap-and-route', {
    body: { action: 'barcode_lookup', workspace_id: workspaceId, code },
  })
  if (error) throw error
  return { item: (data?.item as Release2InventoryItem | null) ?? null }
}

export async function invokeSnapRouteExtract(params: {
  workspaceId: string
  imageBase64: string
  mimeType: string
  fileName?: string
}): Promise<{
  capture_event: CaptureEventRecord
  extracted_payload: ExtractedCapturePayload
  matched_entities: CaptureMatchedEntities
  validation_report: CaptureValidationReport
  autonomy_decision: CaptureAutonomyDecision
}> {
  assertSupabaseConfigured()
  const { data, error } = await supabase.functions.invoke('snap-and-route', {
    body: {
      action: 'extract',
      workspace_id: params.workspaceId,
      image_base64: params.imageBase64,
      mime_type: params.mimeType,
      file_name: params.fileName ?? 'capture.jpg',
    },
  })
  if (error) throw error
  return data as {
    capture_event: CaptureEventRecord
    extracted_payload: ExtractedCapturePayload
    matched_entities: CaptureMatchedEntities
    validation_report: CaptureValidationReport
    autonomy_decision: CaptureAutonomyDecision
  }
}

export async function invokeSnapRouteCommit(params: {
  workspaceId: string
  captureEventId: string
  commitPayload: Record<string, unknown>
  autonomyMode: AutonomyMode
}): Promise<{
  capture_event_id: string
  status: string
  action_ledger_id: string
}> {
  assertSupabaseConfigured()
  const { data, error } = await supabase.functions.invoke('snap-and-route', {
    body: {
      action: 'commit',
      workspace_id: params.workspaceId,
      capture_event_id: params.captureEventId,
      commit_payload: params.commitPayload,
      autonomy_mode: params.autonomyMode,
    },
  })
  if (error) throw error
  return data as { capture_event_id: string; status: string; action_ledger_id: string }
}

export async function invokeSnapRouteUndo(
  workspaceId: string,
  captureEventId: string,
): Promise<{ capture_event_id: string; status: string }> {
  assertSupabaseConfigured()
  const { data, error } = await supabase.functions.invoke('snap-and-route', {
    body: {
      action: 'undo',
      workspace_id: workspaceId,
      capture_event_id: captureEventId,
    },
  })
  if (error) throw error
  return data as { capture_event_id: string; status: string }
}

export async function fetchRecentCaptureEvents(
  workspaceId: string,
): Promise<CaptureEventRecord[]> {
  assertSupabaseConfigured()
  const { data, error } = await supabase
    .from('capture_events')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return (data ?? []) as unknown as CaptureEventRecord[]
}

export const snapRouteLiveClient: SnapRouteLiveApi = {
  lookupBarcode: invokeSnapRouteBarcode,
  extractDocument: invokeSnapRouteExtract,
  commitCapture: invokeSnapRouteCommit,
  undoCapture: invokeSnapRouteUndo,
}
