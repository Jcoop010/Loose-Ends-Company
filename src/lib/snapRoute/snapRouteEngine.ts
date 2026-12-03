import type {
  PurchaseOrderItemRecord,
  PurchaseOrderRecord,
  Release2InventoryItem,
  VendorBillRecord,
  WorkspaceAutonomyConfig,
} from '../autonomousOs'
import type {
  CaptureAutonomyDecision,
  CaptureCommitSnapshot,
  CaptureDocumentType,
  CaptureDownstreamImpact,
  CaptureEventRecord,
  CaptureMatchedEntities,
  CaptureValidationReport,
  ExtractedCaptureLineItem,
  ExtractedCapturePayload,
  MatchedCaptureLine,
  SnapRouteWorkspaceSnapshot,
  ValidationIssue,
} from './types'

const VALID_DOC_TYPES: readonly CaptureDocumentType[] = [
  'packing_slip',
  'purchase_order',
  'vendor_invoice',
  'receipt',
  'inventory_label',
  'unknown',
]

function assertSafeIntCents(value: unknown, fieldName: string, allowNull = false): number | null {
  if (value === null || value === undefined) {
    if (allowNull) return null
    return 0
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid integer-cent monetary field "${fieldName}": ${String(value)}`)
  }
  return value
}

function clampConfidence(v: unknown, fallback = 0.85): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.max(0, Math.min(1, v))
}

function normalizeToken(raw: string | null | undefined): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function toIntQty(v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  return Math.max(0, Math.round(v))
}

/**
 * Strict schema validation & normalization of extracted capture JSON.
 * Rejects any floating-point dollar values on monetary fields.
 */
export function parseAndValidateExtractedPayload(raw: unknown): ExtractedCapturePayload {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Extracted payload must be a JSON object.')
  }
  const obj = raw as Record<string, unknown>
  const docType = VALID_DOC_TYPES.includes(obj.document_type as CaptureDocumentType)
    ? (obj.document_type as CaptureDocumentType)
    : 'unknown'

  const headerObj = (typeof obj.header === 'object' && obj.header !== null ? obj.header : {}) as Record<string, unknown>
  const rawLines = Array.isArray(obj.line_items) ? obj.line_items : []
  const totalsObj = (typeof obj.totals === 'object' && obj.totals !== null ? obj.totals : {}) as Record<string, unknown>

  const line_items: ExtractedCaptureLineItem[] = rawLines.map((entry, idx) => {
    const l = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>
    return {
      id: typeof l.id === 'string' && l.id.trim() ? l.id.trim() : `line-${idx + 1}`,
      raw_sku: typeof l.raw_sku === 'string' && l.raw_sku.trim() ? l.raw_sku.trim() : null,
      description: typeof l.description === 'string' && l.description.trim() ? l.description.trim() : `Line Item ${idx + 1}`,
      qty_ordered: toIntQty(l.qty_ordered),
      qty_shipped: toIntQty(l.qty_shipped),
      qty_received: toIntQty(l.qty_received),
      unit_cost_cents: assertSafeIntCents(l.unit_cost_cents, `line_items[${idx}].unit_cost_cents`, true),
      line_total_cents: assertSafeIntCents(l.line_total_cents, `line_items[${idx}].line_total_cents`, true),
      field_confidence: clampConfidence(l.field_confidence, 0.85),
    }
  })

  return {
    document_type: docType,
    confidence_overall: clampConfidence(obj.confidence_overall, 0.85),
    header: {
      vendor_name: typeof headerObj.vendor_name === 'string' && headerObj.vendor_name.trim() ? headerObj.vendor_name.trim() : null,
      document_number: typeof headerObj.document_number === 'string' && headerObj.document_number.trim() ? headerObj.document_number.trim() : null,
      po_number: typeof headerObj.po_number === 'string' && headerObj.po_number.trim() ? headerObj.po_number.trim() : null,
      document_date: typeof headerObj.document_date === 'string' && headerObj.document_date.trim() ? headerObj.document_date.trim() : null,
      due_date: typeof headerObj.due_date === 'string' && headerObj.due_date.trim() ? headerObj.due_date.trim() : null,
      tracking_number: typeof headerObj.tracking_number === 'string' && headerObj.tracking_number.trim() ? headerObj.tracking_number.trim() : null,
      currency: typeof headerObj.currency === 'string' && headerObj.currency.trim() ? headerObj.currency.trim().toUpperCase() : 'USD',
    },
    line_items,
    totals: {
      subtotal_cents: assertSafeIntCents(totalsObj.subtotal_cents, 'totals.subtotal_cents') ?? 0,
      tax_cents: assertSafeIntCents(totalsObj.tax_cents, 'totals.tax_cents') ?? 0,
      shipping_cents: assertSafeIntCents(totalsObj.shipping_cents, 'totals.shipping_cents') ?? 0,
      grand_total_cents: assertSafeIntCents(totalsObj.grand_total_cents, 'totals.grand_total_cents') ?? 0,
    },
  }
}

export function effectiveLineQty(line: ExtractedCaptureLineItem, docType: CaptureDocumentType): number {
  if (docType === 'packing_slip') {
    return line.qty_received ?? line.qty_shipped ?? line.qty_ordered ?? 0
  }
  return line.qty_received ?? line.qty_shipped ?? line.qty_ordered ?? 1
}

/**
 * Matches extracted vendor, PO, SKUs, and existing vendor bills against tenant records.
 */
export function matchCaptureEntities(
  payload: ExtractedCapturePayload,
  records: {
    inventory_items: readonly Release2InventoryItem[]
    purchase_orders: readonly PurchaseOrderRecord[]
    purchase_order_items: readonly PurchaseOrderItemRecord[]
    vendor_bills: readonly VendorBillRecord[]
  },
): CaptureMatchedEntities {
  const poToken = normalizeToken(payload.header.po_number)
  const vendorToken = normalizeToken(payload.header.vendor_name)
  const docToken = normalizeToken(payload.header.document_number)

  // Match open/existing PO
  let matchedPo: PurchaseOrderRecord | null = null
  if (poToken) {
    matchedPo =
      records.purchase_orders.find(po => normalizeToken(po.po_number) === poToken) ??
      records.purchase_orders.find(po => normalizeToken(po.po_number).includes(poToken) || poToken.includes(normalizeToken(po.po_number))) ??
      null
  }

  const poItems = matchedPo
    ? records.purchase_order_items.filter(item => item.po_id === matchedPo!.id)
    : []

  // Duplicate vendor bill check (vendor + invoice_number + total_cents)
  let duplicateBill: VendorBillRecord | null = null
  if (payload.document_type === 'vendor_invoice' || payload.document_type === 'receipt') {
    duplicateBill =
      records.vendor_bills.find(bill => {
        const sameNumber = docToken && normalizeToken(bill.invoice_number) === docToken
        const sameVendor = !vendorToken || normalizeToken(bill.vendor_name) === vendorToken || normalizeToken(bill.vendor_name).includes(vendorToken)
        const sameTotal = payload.totals.grand_total_cents > 0 && bill.total_cents === payload.totals.grand_total_cents
        return Boolean(sameNumber && sameVendor && sameTotal)
      }) ?? null
  }

  const lines: MatchedCaptureLine[] = payload.line_items.map(line => {
    const skuToken = normalizeToken(line.raw_sku)
    const descToken = normalizeToken(line.description)

    // 1. Exact SKU/barcode match, then fuzzy name/description match
    const invMatch =
      (skuToken
        ? records.inventory_items.find(
            item =>
              normalizeToken(item.sku) === skuToken ||
              normalizeToken((item as { barcode?: string | null }).barcode) === skuToken,
          )
        : undefined) ??
      records.inventory_items.find(
        item =>
          (skuToken && (normalizeToken(item.sku).includes(skuToken) || skuToken.includes(normalizeToken(item.sku)))) ||
          (descToken.length >= 5 && normalizeToken(item.name).includes(descToken.slice(0, 10))),
      ) ??
      null

    // 2. Match PO line item
    const poItemMatch =
      poItems.find(pi => skuToken && normalizeToken(pi.sku) === skuToken) ??
      poItems.find(pi => invMatch && pi.inventory_item_id === invMatch.id) ??
      poItems.find(pi => descToken.length >= 5 && normalizeToken(pi.description).includes(descToken.slice(0, 10))) ??
      null

    const qtyDelta =
      payload.document_type === 'vendor_invoice' || payload.document_type === 'purchase_order'
        ? 0
        : effectiveLineQty(line, payload.document_type)

    let discrepancy_note: string | null = null
    if (poItemMatch && payload.document_type === 'packing_slip') {
      const expectedRemaining = Math.max(0, poItemMatch.ordered_qty - poItemMatch.received_qty)
      const shippedOrReceived = line.qty_received ?? line.qty_shipped ?? 0
      if (shippedOrReceived < expectedRemaining) {
        const diff = expectedRemaining - shippedOrReceived
        discrepancy_note = `Ordered ${expectedRemaining} · Shipped ${shippedOrReceived} — ${diff} short`
      } else if (shippedOrReceived > expectedRemaining) {
        const diff = shippedOrReceived - expectedRemaining
        discrepancy_note = `Ordered ${expectedRemaining} · Shipped ${shippedOrReceived} — ${diff} overage`
      }
    } else if (
      payload.document_type === 'packing_slip' &&
      line.qty_ordered !== null &&
      line.qty_shipped !== null &&
      line.qty_shipped !== line.qty_ordered
    ) {
      if (line.qty_shipped < line.qty_ordered) {
        discrepancy_note = `Ordered ${line.qty_ordered} · Shipped ${line.qty_shipped} — ${line.qty_ordered - line.qty_shipped} short`
      } else {
        discrepancy_note = `Ordered ${line.qty_ordered} · Shipped ${line.qty_shipped} — ${line.qty_shipped - line.qty_ordered} overage`
      }
    }

    return {
      line_id: line.id,
      inventory_item_id: invMatch?.id ?? poItemMatch?.inventory_item_id ?? null,
      matched_sku: invMatch?.sku ?? poItemMatch?.sku ?? line.raw_sku,
      matched_name: invMatch?.name ?? poItemMatch?.description ?? line.description,
      po_item_id: poItemMatch?.id ?? null,
      po_ordered_qty: poItemMatch?.ordered_qty ?? line.qty_ordered,
      po_already_received_qty: poItemMatch?.received_qty ?? null,
      qty_delta: qtyDelta,
      discrepancy_note,
    }
  })

  return {
    vendor_name: matchedPo?.vendor_name ?? payload.header.vendor_name,
    po_id: matchedPo?.id ?? null,
    po_number: matchedPo?.po_number ?? payload.header.po_number,
    po_prev_status: matchedPo?.status ?? null,
    duplicate_bill_id: duplicateBill?.id ?? null,
    lines,
  }
}

/**
 * Deterministic cent-level math validator — never trusts AI arithmetic.
 */
export function validateCaptureDeterministically(
  payload: ExtractedCapturePayload,
  matched: CaptureMatchedEntities,
): CaptureValidationReport {
  const issues: ValidationIssue[] = []
  const flagged_fields = new Set<string>()

  if (!payload.header.vendor_name) {
    flagged_fields.add('header.vendor_name')
    issues.push({
      code: 'MISSING_REQUIRED_FIELD',
      severity: 'error',
      field: 'header.vendor_name',
      message: 'Vendor / supplier name is required before committing.',
    })
  }

  if (payload.line_items.length === 0) {
    flagged_fields.add('line_items')
    issues.push({
      code: 'MISSING_REQUIRED_FIELD',
      severity: 'error',
      field: 'line_items',
      message: 'At least one line item is required.',
    })
  }

  if (matched.duplicate_bill_id) {
    flagged_fields.add('header.document_number')
    issues.push({
      code: 'DUPLICATE_VENDOR_BILL',
      severity: 'error',
      field: 'header.document_number',
      message: `Duplicate Vendor Charge: bill ${payload.header.document_number ?? ''} for ${payload.totals.grand_total_cents}¢ already exists in AP.`,
    })
  }

  let computedSubtotal = 0
  let hasPricedLines = false

  payload.line_items.forEach((line, idx) => {
    const qty = effectiveLineQty(line, payload.document_type)
    if (line.unit_cost_cents !== null && line.line_total_cents !== null) {
      hasPricedLines = true
      const expectedLineTotal = qty * line.unit_cost_cents
      computedSubtotal += expectedLineTotal
      if (expectedLineTotal !== line.line_total_cents) {
        const field = `line_items.${line.id}.line_total_cents`
        flagged_fields.add(field)
        issues.push({
          code: 'LINE_MATH_MISMATCH',
          severity: 'error',
          field,
          message: `Line ${idx + 1} math mismatch: ${qty} × ${line.unit_cost_cents}¢ = ${expectedLineTotal}¢, extracted ${line.line_total_cents}¢.`,
        })
      }
    } else if (line.line_total_cents !== null) {
      hasPricedLines = true
      computedSubtotal += line.line_total_cents
    }

    if (line.field_confidence < 0.85) {
      const field = `line_items.${line.id}.confidence`
      flagged_fields.add(field)
      issues.push({
        code: 'LOW_CONFIDENCE_FIELD',
        severity: 'warning',
        field,
        message: `Line ${idx + 1} (${line.raw_sku ?? line.description}) extracted at ${Math.round(line.field_confidence * 100)}% confidence (< 85%).`,
      })
    }
  })

  if (!hasPricedLines && payload.totals.subtotal_cents > 0) {
    computedSubtotal = payload.totals.subtotal_cents
  }

  const computedGrandTotal = computedSubtotal + payload.totals.tax_cents + payload.totals.shipping_cents
  const hasFinancialTotals = payload.totals.grand_total_cents > 0 || hasPricedLines
  const variance_cents = hasFinancialTotals ? payload.totals.grand_total_cents - computedGrandTotal : 0

  if (hasFinancialTotals && variance_cents !== 0) {
    flagged_fields.add('totals.grand_total_cents')
    issues.push({
      code: 'GRAND_TOTAL_MISMATCH',
      severity: 'error',
      field: 'totals.grand_total_cents',
      message: `Grand total mismatch: sum(lines) + tax + shipping = ${computedGrandTotal}¢, extracted ${payload.totals.grand_total_cents}¢ (variance ${variance_cents > 0 ? '+' : ''}${variance_cents}¢).`,
    })
  }

  matched.lines.forEach(ml => {
    if (ml.discrepancy_note) {
      const isOverage = ml.discrepancy_note.includes('overage')
      const field = `line_items.${ml.line_id}.qty`
      flagged_fields.add(field)
      issues.push({
        code: isOverage ? 'PO_OVERAGE' : 'PO_SHORT_SHIP',
        severity: 'warning',
        field,
        message: `${ml.matched_sku ?? ml.matched_name ?? 'SKU'}: ${ml.discrepancy_note}`,
      })
    }
    if (!ml.inventory_item_id && payload.document_type === 'packing_slip') {
      const field = `line_items.${ml.line_id}.sku`
      flagged_fields.add(field)
      issues.push({
        code: 'UNMATCHED_SKU',
        severity: 'warning',
        field,
        message: `SKU "${ml.matched_sku ?? ml.matched_name ?? 'Unknown'}" not yet matched to catalog.`,
      })
    }
  })

  const has_errors = issues.some(i => i.severity === 'error')
  const has_warnings = issues.some(i => i.severity === 'warning')
  const math_verified = !issues.some(
    i => i.code === 'LINE_MATH_MISMATCH' || i.code === 'GRAND_TOTAL_MISMATCH',
  )

  return {
    status: !has_errors && !has_warnings && payload.confidence_overall >= 0.85 ? 'CENT-VERIFIED' : 'REVIEW REQUIRED',
    math_verified,
    has_errors,
    has_warnings,
    computed_subtotal_cents: computedSubtotal,
    computed_grand_total_cents: computedGrandTotal,
    variance_cents,
    flagged_fields: Array.from(flagged_fields),
    issues,
  }
}

export function buildDownstreamImpactPreview(
  payload: ExtractedCapturePayload,
  matched: CaptureMatchedEntities,
  validation: CaptureValidationReport,
): CaptureDownstreamImpact {
  const totalUnits = matched.lines.reduce((sum, l) => sum + Math.max(0, l.qty_delta), 0)
  const matchedSkuCount = matched.lines.filter(l => l.inventory_item_id !== null && l.qty_delta !== 0).length

  const inventory_summary =
    totalUnits > 0
      ? `Inventory: +${totalUnits} units across ${Math.max(1, matchedSkuCount)} SKU${matchedSkuCount === 1 ? '' : 's'}`
      : 'Inventory: Reference scan only (0 stock delta)'

  let po_summary: string | null = null
  if (matched.po_id && matched.po_number) {
    const shortIssue = validation.issues.find(i => i.code === 'PO_SHORT_SHIP')
    po_summary = shortIssue
      ? `${matched.po_number}: Status → Partially Received (${shortIssue.message.split('—')[1]?.trim() ?? 'short-ship flagged'})`
      : `${matched.po_number}: Status → Received`
  }

  let ap_summary: string | null = null
  if (payload.document_type === 'vendor_invoice' || payload.document_type === 'receipt') {
    ap_summary = matched.duplicate_bill_id
      ? 'Bookkeeping & AP: Blocked — Duplicate vendor bill detected'
      : `Bookkeeping & AP: Stage draft vendor bill (${payload.header.document_number ?? 'Captured Bill'})`
  } else if (matched.po_id) {
    ap_summary = `Bookkeeping & AP: Linked to ${matched.po_number ?? 'PO'} for 3-way match`
  }

  const vault_summary = 'Compliance Vault: Original photo archived as permanent audit proof'

  return {
    inventory_summary,
    po_summary,
    ap_summary,
    vault_summary,
  }
}

export function evaluateCaptureAutonomy(
  payload: ExtractedCapturePayload,
  validation: CaptureValidationReport,
  config: WorkspaceAutonomyConfig,
): CaptureAutonomyDecision {
  const ruleKey =
    payload.document_type === 'vendor_invoice' || payload.document_type === 'receipt'
      ? 'approve_clean_vendor_bill'
      : 'stage_auto_po'

  const mode = config.autonomy_rules[ruleKey]
  const totalCents = payload.totals.grand_total_cents

  if (mode === 'manual') {
    return {
      eligible_for_full_auto: false,
      recommended_mode: 'manual',
      reason: 'Autonomy Dial is set to Manual.',
    }
  }

  if (validation.has_errors || validation.has_warnings) {
    return {
      eligible_for_full_auto: false,
      recommended_mode: 'approve_1tap',
      reason: '1-Tap Approval required due to validation discrepancies or flags.',
    }
  }

  if (payload.confidence_overall < 0.95) {
    return {
      eligible_for_full_auto: false,
      recommended_mode: 'approve_1tap',
      reason: `Confidence ${Math.round(payload.confidence_overall * 100)}% < 95% Full Auto threshold.`,
    }
  }

  if (totalCents > config.auto_limit_cents) {
    return {
      eligible_for_full_auto: false,
      recommended_mode: 'approve_1tap',
      reason: `Total exceeds Auto Cap (${config.auto_limit_cents}¢).`,
    }
  }

  if (mode === 'full_auto') {
    return {
      eligible_for_full_auto: true,
      recommended_mode: 'full_auto',
      reason: 'Clean cent-verified match within Auto Cap — eligible for Full Auto.',
    }
  }

  return {
    eligible_for_full_auto: false,
    recommended_mode: 'approve_1tap',
    reason: 'Ready for 1-Tap Owner Approval.',
  }
}

/**
 * Atomic in-memory commit for /demo sandbox & deterministic verification tests.
 */
export function applyCaptureCommitLocal(
  state: SnapRouteWorkspaceSnapshot,
  captureEventId: string,
  autonomyMode: 'manual' | 'approve_1tap' | 'full_auto' = 'approve_1tap',
): {
  nextState: SnapRouteWorkspaceSnapshot
  captureEvent: CaptureEventRecord
  ledgerEntryId: string
} {
  const target = state.capture_events.find(e => e.id === captureEventId)
  if (!target) {
    throw new Error(`Capture event ${captureEventId} not found.`)
  }
  if (target.status === 'committed' && target.action_ledger_id) {
    return { nextState: state, captureEvent: target, ledgerEntryId: target.action_ledger_id }
  }
  if (target.validation_report.has_errors) {
    throw new Error('Resolve validation errors before committing.')
  }

  const now = new Date().toISOString()
  const nextItems = state.inventory_items.map(i => ({ ...i }))
  const nextPoItems = state.purchase_order_items.map(i => ({ ...i }))
  const nextPos = state.purchase_orders.map(p => ({ ...p }))
  const nextBills = [...state.vendor_bills]

  const invSnapshots: CaptureCommitSnapshot['inventory'] = []
  const poItemSnapshots: NonNullable<CaptureCommitSnapshot['po']>['items'] = []

  for (const ml of target.matched_entities.lines) {
    if (ml.inventory_item_id && ml.qty_delta !== 0) {
      const idx = nextItems.findIndex(i => i.id === ml.inventory_item_id)
      if (idx >= 0) {
        const prev = nextItems[idx].on_hand_qty
        const nextQty = prev + ml.qty_delta
        nextItems[idx].on_hand_qty = nextQty
        nextItems[idx].updated_at = now
        invSnapshots.push({
          item_id: nextItems[idx].id,
          qty_delta: ml.qty_delta,
          prev_on_hand: prev,
          new_on_hand: nextQty,
        })
      }
    }

    if (target.matched_entities.po_id && ml.po_item_id && ml.qty_delta > 0) {
      const pIdx = nextPoItems.findIndex(pi => pi.id === ml.po_item_id)
      if (pIdx >= 0) {
        const prevRecv = nextPoItems[pIdx].received_qty
        const nextRecv = prevRecv + ml.qty_delta
        nextPoItems[pIdx].received_qty = nextRecv
        poItemSnapshots.push({
          po_item_id: nextPoItems[pIdx].id,
          prev_received_qty: prevRecv,
          new_received_qty: nextRecv,
        })
      }
    }
  }

  let poSnapshot: CaptureCommitSnapshot['po'] = null
  if (target.matched_entities.po_id) {
    const poIdx = nextPos.findIndex(p => p.id === target.matched_entities.po_id)
    if (poIdx >= 0) {
      const prevStatus = nextPos[poIdx].status
      const relatedItems = nextPoItems.filter(pi => pi.po_id === nextPos[poIdx].id)
      const allReceived = relatedItems.length > 0 && relatedItems.every(pi => pi.received_qty >= pi.ordered_qty)
      const anyReceived = relatedItems.some(pi => pi.received_qty > 0)
      const newStatus: PurchaseOrderRecord['status'] = allReceived
        ? 'received'
        : anyReceived
          ? 'partially_received'
          : prevStatus
      nextPos[poIdx].status = newStatus
      nextPos[poIdx].updated_at = now
      poSnapshot = {
        po_id: nextPos[poIdx].id,
        prev_status: prevStatus,
        new_status: newStatus,
        items: poItemSnapshots,
      }
    }
  }

  let vendor_bill_id: string | null = null
  if (
    (target.document_type === 'vendor_invoice' || target.document_type === 'receipt') &&
    target.extracted_payload.totals.grand_total_cents > 0
  ) {
    vendor_bill_id = `bill-snap-${Date.now().toString(36)}`
    nextBills.unshift({
      id: vendor_bill_id,
      workspace_id: state.workspace_id,
      po_id: target.matched_entities.po_id,
      vendor_name: target.matched_entities.vendor_name ?? 'Captured Vendor',
      invoice_number: target.extracted_payload.header.document_number ?? `SNAP-${captureEventId.slice(-4).toUpperCase()}`,
      subtotal_cents: target.extracted_payload.totals.subtotal_cents,
      tax_cents: target.extracted_payload.totals.tax_cents,
      total_cents: target.extracted_payload.totals.grand_total_cents,
      due_date: target.extracted_payload.header.due_date ?? now.slice(0, 10),
      items_json: target.extracted_payload.line_items.map(l => ({
        sku: l.raw_sku ?? 'UNMATCHED',
        description: l.description,
        quantity: effectiveLineQty(l, target.document_type),
        unit_cost_cents: l.unit_cost_cents ?? 0,
        line_total_cents: l.line_total_cents ?? 0,
      })),
      match_status: target.validation_report.has_warnings ? 'exception_flagged' : 'matched_clean',
      match_variance_cents: target.validation_report.variance_cents,
      discrepancy_summary: target.validation_report.issues[0]?.message ?? null,
      created_at: now,
      updated_at: now,
    })
  }

  const snapshot: CaptureCommitSnapshot = {
    inventory: invSnapshots,
    po: poSnapshot,
    vendor_bill_id,
  }

  const ledgerEntryId = `ledger-snap-${Date.now().toString(36)}`
  const ledgerEntry = {
    id: ledgerEntryId,
    workspace_id: state.workspace_id,
    agent_name: 'Snap & Route Engine',
    module: target.document_type === 'vendor_invoice' || target.document_type === 'receipt' ? 'bookkeeping' : 'inventory',
    action_type: 'snap_route_commit',
    autonomy_mode: autonomyMode,
    summary: `Snap & Route committed ${target.document_type.replace(/_/g, ' ')} (${target.extracted_payload.header.document_number ?? target.id})`,
    impact_cents: target.extracted_payload.totals.grand_total_cents,
    before_state: { capture_event_id: target.id, po_prev_status: poSnapshot?.prev_status ?? null },
    after_state: snapshot as unknown as Record<string, unknown>,
    status: 'executed' as const,
    reversed_at: null,
    created_at: now,
  }

  const updatedEvent: CaptureEventRecord = {
    ...target,
    status: 'committed',
    committed_records: snapshot,
    action_ledger_id: ledgerEntryId,
    updated_at: now,
  }

  return {
    nextState: {
      ...state,
      inventory_items: nextItems,
      purchase_orders: nextPos,
      purchase_order_items: nextPoItems,
      vendor_bills: nextBills,
      action_ledger: [ledgerEntry, ...state.action_ledger],
      capture_events: state.capture_events.map(e => (e.id === captureEventId ? updatedEvent : e)),
    },
    captureEvent: updatedEvent,
    ledgerEntryId,
  }
}

/**
 * Atomic in-memory 1-Click Undo rollback restoring exact prior inventory counts,
 * PO status/received_qty, removing staged AP bill, and marking ledger reversed.
 */
export function undoCaptureCommitLocal(
  state: SnapRouteWorkspaceSnapshot,
  captureEventId: string,
): {
  nextState: SnapRouteWorkspaceSnapshot
  captureEvent: CaptureEventRecord
} {
  const target = state.capture_events.find(e => e.id === captureEventId)
  if (!target) {
    throw new Error(`Capture event ${captureEventId} not found.`)
  }
  if (target.status !== 'committed' || !target.committed_records) {
    return { nextState: state, captureEvent: target }
  }

  const now = new Date().toISOString()
  const snap = target.committed_records
  const nextItems = state.inventory_items.map(i => ({ ...i }))
  const nextPoItems = state.purchase_order_items.map(i => ({ ...i }))
  const nextPos = state.purchase_orders.map(p => ({ ...p }))

  for (const inv of snap.inventory) {
    const idx = nextItems.findIndex(i => i.id === inv.item_id)
    if (idx >= 0) {
      nextItems[idx].on_hand_qty = nextItems[idx].on_hand_qty - inv.qty_delta
      nextItems[idx].updated_at = now
    }
  }

  if (snap.po) {
    for (const pi of snap.po.items) {
      const idx = nextPoItems.findIndex(p => p.id === pi.po_item_id)
      if (idx >= 0) {
        nextPoItems[idx].received_qty = pi.prev_received_qty
      }
    }
    const poIdx = nextPos.findIndex(p => p.id === snap.po!.po_id)
    if (poIdx >= 0) {
      nextPos[poIdx].status = snap.po.prev_status
      nextPos[poIdx].updated_at = now
    }
  }

  const nextBills = snap.vendor_bill_id
    ? state.vendor_bills.filter(b => b.id !== snap.vendor_bill_id)
    : state.vendor_bills

  const nextLedger = state.action_ledger.map(entry =>
    entry.id === target.action_ledger_id
      ? { ...entry, status: 'reversed' as const, reversed_at: now }
      : entry,
  )

  const undoneEvent: CaptureEventRecord = {
    ...target,
    status: 'undone',
    updated_at: now,
  }

  return {
    nextState: {
      ...state,
      inventory_items: nextItems,
      purchase_orders: nextPos,
      purchase_order_items: nextPoItems,
      vendor_bills: nextBills,
      action_ledger: nextLedger,
      capture_events: state.capture_events.map(e => (e.id === captureEventId ? undoneEvent : e)),
    },
    captureEvent: undoneEvent,
  }
}
