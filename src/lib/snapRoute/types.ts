import type {
  AgentActionLedgerEntry,
  AutonomyMode,
  PurchaseOrderItemRecord,
  PurchaseOrderRecord,
  Release2InventoryItem,
  VendorBillRecord,
  WorkspaceAutonomyConfig,
} from '../autonomousOs'

export type CaptureMode = 'barcode' | 'document'

export type CaptureDocumentType =
  | 'packing_slip'
  | 'purchase_order'
  | 'vendor_invoice'
  | 'receipt'
  | 'inventory_label'
  | 'unknown'

export type CaptureEventStatus =
  | 'extracted'
  | 'needs_review'
  | 'committed'
  | 'undone'
  | 'failed'

export interface ExtractedCaptureHeader {
  vendor_name: string | null
  document_number: string | null
  po_number: string | null
  document_date: string | null
  due_date: string | null
  tracking_number: string | null
  currency: string
}

export interface ExtractedCaptureLineItem {
  id: string
  raw_sku: string | null
  description: string
  qty_ordered: number | null
  qty_shipped: number | null
  qty_received: number | null
  unit_cost_cents: number | null
  line_total_cents: number | null
  field_confidence: number
}

export interface ExtractedCaptureTotals {
  subtotal_cents: number
  tax_cents: number
  shipping_cents: number
  grand_total_cents: number
}

export interface ExtractedCapturePayload {
  document_type: CaptureDocumentType
  confidence_overall: number
  header: ExtractedCaptureHeader
  line_items: ExtractedCaptureLineItem[]
  totals: ExtractedCaptureTotals
}

export interface ValidationIssue {
  code:
    | 'LINE_MATH_MISMATCH'
    | 'GRAND_TOTAL_MISMATCH'
    | 'MISSING_REQUIRED_FIELD'
    | 'LOW_CONFIDENCE_FIELD'
    | 'DUPLICATE_VENDOR_BILL'
    | 'PO_SHORT_SHIP'
    | 'PO_OVERAGE'
    | 'UNMATCHED_SKU'
  severity: 'error' | 'warning'
  field: string
  message: string
}

export interface CaptureValidationReport {
  status: 'CENT-VERIFIED' | 'REVIEW REQUIRED'
  math_verified: boolean
  has_errors: boolean
  has_warnings: boolean
  computed_subtotal_cents: number
  computed_grand_total_cents: number
  variance_cents: number
  flagged_fields: string[]
  issues: ValidationIssue[]
}

export interface MatchedCaptureLine {
  line_id: string
  inventory_item_id: string | null
  matched_sku: string | null
  matched_name: string | null
  po_item_id: string | null
  po_ordered_qty: number | null
  po_already_received_qty: number | null
  qty_delta: number
  discrepancy_note: string | null
}

export interface CaptureMatchedEntities {
  vendor_name: string | null
  po_id: string | null
  po_number: string | null
  po_prev_status: PurchaseOrderRecord['status'] | null
  duplicate_bill_id: string | null
  lines: MatchedCaptureLine[]
}

export interface CaptureDownstreamImpact {
  inventory_summary: string
  po_summary: string | null
  ap_summary: string | null
  vault_summary: string
}

export interface CaptureAutonomyDecision {
  eligible_for_full_auto: boolean
  recommended_mode: AutonomyMode
  reason: string
}

export interface CaptureCommitSnapshot {
  inventory: Array<{
    item_id: string
    qty_delta: number
    prev_on_hand: number
    new_on_hand: number
  }>
  po: {
    po_id: string
    prev_status: PurchaseOrderRecord['status']
    new_status: PurchaseOrderRecord['status']
    items: Array<{
      po_item_id: string
      prev_received_qty: number
      new_received_qty: number
    }>
  } | null
  vendor_bill_id: string | null
}

export interface CaptureEventRecord {
  id: string
  workspace_id: string
  mode: CaptureMode
  document_type: CaptureDocumentType
  status: CaptureEventStatus
  image_url: string | null
  extracted_payload: ExtractedCapturePayload
  validation_report: CaptureValidationReport
  matched_entities: CaptureMatchedEntities
  committed_records: CaptureCommitSnapshot | null
  action_ledger_id: string | null
  created_at: string
  updated_at: string
}

export interface SnapRouteWorkspaceSnapshot {
  workspace_id: string
  inventory_items: Release2InventoryItem[]
  purchase_orders: PurchaseOrderRecord[]
  purchase_order_items: PurchaseOrderItemRecord[]
  vendor_bills: VendorBillRecord[]
  action_ledger: AgentActionLedgerEntry[]
  capture_events: CaptureEventRecord[]
  autonomy_config: WorkspaceAutonomyConfig
}

export interface SnapRouteLiveApi {
  lookupBarcode: (workspaceId: string, code: string) => Promise<{ item: Release2InventoryItem | null }>
  extractDocument: (params: {
    workspaceId: string
    imageBase64: string
    mimeType: string
    fileName?: string
  }) => Promise<{
    capture_event: CaptureEventRecord
    extracted_payload: ExtractedCapturePayload
    matched_entities: CaptureMatchedEntities
    validation_report: CaptureValidationReport
    autonomy_decision: CaptureAutonomyDecision
  }>
  commitCapture: (params: {
    workspaceId: string
    captureEventId: string
    commitPayload: Record<string, unknown>
    autonomyMode: AutonomyMode
  }) => Promise<{
    capture_event_id: string
    status: string
    action_ledger_id: string
  }>
  undoCapture: (
    workspaceId: string,
    captureEventId: string,
  ) => Promise<{ capture_event_id: string; status: string }>
}
