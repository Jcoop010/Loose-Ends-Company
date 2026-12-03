import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { loadSrcModule } from './helpers/load-src-module.mjs'

const {
  parseAndValidateExtractedPayload,
  matchCaptureEntities,
  validateCaptureDeterministically,
  buildDownstreamImpactPreview,
  evaluateCaptureAutonomy,
  applyCaptureCommitLocal,
  undoCaptureCommitLocal,
} = loadSrcModule('src/lib/snapRoute/snapRouteEngine.ts')

const { DEFAULT_AUTONOMY_CONFIG } = loadSrcModule('src/lib/autonomousOs/types.ts')

const ROOT = process.cwd()

function baseRecords() {
  return {
    inventory_items: [
      {
        id: 'inv-1',
        workspace_id: 'ws-1',
        sku: 'CAPACITOR-35/5',
        name: 'Dual Run Capacitor 35/5 MFD',
        barcode: '084910200355',
        category: 'HVAC',
        unit_cost_cents: 1850,
        unit_price_cents: 5400,
        on_hand_qty: 10,
        reserved_qty: 0,
        reorder_point_qty: 8,
        reorder_qty: 24,
        preferred_vendor: 'Midwest Supply Wholesale',
        bin_code: 'A-12',
        archived: false,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ],
    purchase_orders: [
      {
        id: 'po-1',
        workspace_id: 'ws-1',
        po_number: 'PO-2026-084',
        vendor_name: 'Midwest Supply Wholesale',
        status: 'sent',
        total_cents: 44400,
        expected_date: '2026-12-05',
        notes: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ],
    purchase_order_items: [
      {
        id: 'poi-1',
        workspace_id: 'ws-1',
        po_id: 'po-1',
        inventory_item_id: 'inv-1',
        sku: 'CAPACITOR-35/5',
        description: 'Dual Run Capacitor 35/5 MFD',
        ordered_qty: 50,
        received_qty: 0,
        unit_cost_cents: 1850,
        line_total_cents: 92500,
        created_at: '2026-12-01T00:00:00Z',
      },
    ],
    vendor_bills: [
      {
        id: 'bill-existing-1',
        workspace_id: 'ws-1',
        po_id: 'po-1',
        vendor_name: 'Apex Mechanical Supply',
        invoice_number: 'INV-APEX-991',
        subtotal_cents: 98400,
        tax_cents: 0,
        total_cents: 100800,
        due_date: '2026-12-31',
        items_json: [],
        match_status: 'matched_clean',
        match_variance_cents: 0,
        discrepancy_summary: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ],
  }
}

test('Mission 13 Cent-Math Validator: valid match returns CENT-VERIFIED, rejects float cents & catches math mismatches', () => {
  assert.throws(() =>
    parseAndValidateExtractedPayload({
      document_type: 'vendor_invoice',
      confidence_overall: 0.96,
      header: { vendor_name: 'Apex Supply' },
      line_items: [],
      totals: { subtotal_cents: 12.5, tax_cents: 0, shipping_cents: 0, grand_total_cents: 1250 },
    }),
  )

  const cleanPayload = parseAndValidateExtractedPayload({
    document_type: 'vendor_invoice',
    confidence_overall: 0.97,
    header: { vendor_name: 'Clean Supply Co', document_number: 'INV-5001', po_number: null },
    line_items: [
      {
        id: 'l-1',
        raw_sku: 'CAPACITOR-35/5',
        description: 'Capacitor',
        qty_ordered: 10,
        qty_shipped: 10,
        qty_received: 10,
        unit_cost_cents: 1850,
        line_total_cents: 18500,
        field_confidence: 0.95,
      },
    ],
    totals: { subtotal_cents: 18500, tax_cents: 1110, shipping_cents: 500, grand_total_cents: 20110 },
  })
  const recs = baseRecords()
  const matchedClean = matchCaptureEntities(cleanPayload, recs)
  const reportClean = validateCaptureDeterministically(cleanPayload, matchedClean)
  assert.equal(reportClean.status, 'CENT-VERIFIED')
  assert.equal(reportClean.math_verified, true)
  assert.equal(reportClean.has_errors, false)

  // Line math error + grand total mismatch + low confidence field
  const badPayload = parseAndValidateExtractedPayload({
    ...cleanPayload,
    line_items: [
      {
        ...cleanPayload.line_items[0],
        line_total_cents: 19900, // wrong: 10 * 1850 = 18500
        field_confidence: 0.72,
      },
    ],
    totals: { subtotal_cents: 18500, tax_cents: 1110, shipping_cents: 500, grand_total_cents: 25000 },
  })
  const reportBad = validateCaptureDeterministically(badPayload, matchedClean)
  assert.equal(reportBad.status, 'REVIEW REQUIRED')
  assert.equal(reportBad.math_verified, false)
  assert.equal(reportBad.has_errors, true)
  assert.ok(reportBad.issues.some(i => i.code === 'LINE_MATH_MISMATCH'))
  assert.ok(reportBad.issues.some(i => i.code === 'GRAND_TOTAL_MISMATCH'))
  assert.ok(reportBad.issues.some(i => i.code === 'LOW_CONFIDENCE_FIELD'))
})

test('Mission 13 Packing Slip Short-Ship Detection & Duplicate Vendor Bill Guardrail', () => {
  const recs = baseRecords()

  // Short-ship: PO-2026-084 ordered 50, shipped 48 -> "Ordered 50 · Shipped 48 — 2 short"
  const slipPayload = parseAndValidateExtractedPayload({
    document_type: 'packing_slip',
    confidence_overall: 0.96,
    header: {
      vendor_name: 'Midwest Supply Wholesale',
      document_number: 'PS-1042',
      po_number: 'PO-2026-084',
    },
    line_items: [
      {
        id: 'l-1',
        raw_sku: 'CAPACITOR-35/5',
        description: 'Dual Run Capacitor 35/5 MFD',
        qty_ordered: 50,
        qty_shipped: 48,
        qty_received: 48,
        unit_cost_cents: 1850,
        line_total_cents: 88800,
        field_confidence: 0.96,
      },
    ],
    totals: { subtotal_cents: 88800, tax_cents: 0, shipping_cents: 0, grand_total_cents: 88800 },
  })
  const matchedSlip = matchCaptureEntities(slipPayload, recs)
  const reportSlip = validateCaptureDeterministically(slipPayload, matchedSlip)
  assert.equal(matchedSlip.po_id, 'po-1')
  assert.ok(matchedSlip.lines[0].discrepancy_note?.includes('Ordered 50 · Shipped 48 — 2 short'))
  assert.equal(reportSlip.status, 'REVIEW REQUIRED')
  assert.ok(reportSlip.issues.some(i => i.code === 'PO_SHORT_SHIP'))
  const impact = buildDownstreamImpactPreview(slipPayload, matchedSlip, reportSlip)
  assert.ok(impact.inventory_summary.includes('+48 units'))
  assert.ok(impact.po_summary?.includes('Partially Received'))

  // Duplicate vendor bill check
  const dupBillPayload = parseAndValidateExtractedPayload({
    document_type: 'vendor_invoice',
    confidence_overall: 0.98,
    header: {
      vendor_name: 'Apex Mechanical Supply',
      document_number: 'INV-APEX-991',
      po_number: 'PO-2026-083',
    },
    line_items: [
      {
        id: 'l-1',
        raw_sku: 'VALVE-BRASS-34',
        description: 'Brass Valve',
        qty_ordered: 1,
        qty_shipped: 1,
        qty_received: 1,
        unit_cost_cents: 100800,
        line_total_cents: 100800,
        field_confidence: 0.98,
      },
    ],
    totals: { subtotal_cents: 100800, tax_cents: 0, shipping_cents: 0, grand_total_cents: 100800 },
  })
  const matchedDup = matchCaptureEntities(dupBillPayload, recs)
  const reportDup = validateCaptureDeterministically(dupBillPayload, matchedDup)
  assert.equal(matchedDup.duplicate_bill_id, 'bill-existing-1')
  assert.equal(reportDup.has_errors, true)
  assert.ok(reportDup.issues.some(i => i.code === 'DUPLICATE_VENDOR_BILL'))
})

test('Mission 13 Bounded Autonomy + Transactional Commit & 1-Click Undo Rollback', () => {
  const recs = baseRecords()

  const cleanInvoice = parseAndValidateExtractedPayload({
    document_type: 'vendor_invoice',
    confidence_overall: 0.97,
    header: { vendor_name: 'Clean Supply Co', document_number: 'INV-NEW-77', po_number: null },
    line_items: [
      {
        id: 'l-1',
        raw_sku: 'CAPACITOR-35/5',
        description: 'Capacitor',
        qty_ordered: 2,
        qty_shipped: 2,
        qty_received: 2,
        unit_cost_cents: 1850,
        line_total_cents: 3700,
        field_confidence: 0.97,
      },
    ],
    totals: { subtotal_cents: 3700, tax_cents: 0, shipping_cents: 0, grand_total_cents: 3700 },
  })
  const matchedInv = matchCaptureEntities(cleanInvoice, recs)
  const reportInv = validateCaptureDeterministically(cleanInvoice, matchedInv)
  const autoDecision = evaluateCaptureAutonomy(cleanInvoice, reportInv, DEFAULT_AUTONOMY_CONFIG)
  assert.equal(autoDecision.eligible_for_full_auto, true)
  assert.equal(autoDecision.recommended_mode, 'full_auto')

  // Packing slip commit + 1-Click Undo rollback restoring exact prior state
  const slipPayload = parseAndValidateExtractedPayload({
    document_type: 'packing_slip',
    confidence_overall: 0.96,
    header: { vendor_name: 'Midwest Supply Wholesale', document_number: 'PS-1042', po_number: 'PO-2026-084' },
    line_items: [
      {
        id: 'l-1',
        raw_sku: 'CAPACITOR-35/5',
        description: 'Dual Run Capacitor 35/5 MFD',
        qty_ordered: 50,
        qty_shipped: 48,
        qty_received: 48,
        unit_cost_cents: 1850,
        line_total_cents: 88800,
        field_confidence: 0.96,
      },
    ],
    totals: { subtotal_cents: 88800, tax_cents: 0, shipping_cents: 0, grand_total_cents: 88800 },
  })
  const matchedSlip = matchCaptureEntities(slipPayload, recs)
  const reportSlip = validateCaptureDeterministically(slipPayload, matchedSlip)

  const initialSnapshot = {
    workspace_id: 'ws-1',
    inventory_items: recs.inventory_items,
    purchase_orders: recs.purchase_orders,
    purchase_order_items: recs.purchase_order_items,
    vendor_bills: recs.vendor_bills,
    action_ledger: [],
    capture_events: [
      {
        id: 'cap-1',
        workspace_id: 'ws-1',
        mode: 'document',
        document_type: 'packing_slip',
        status: 'needs_review',
        image_url: null,
        extracted_payload: slipPayload,
        validation_report: reportSlip,
        matched_entities: matchedSlip,
        committed_records: null,
        action_ledger_id: null,
        created_at: '2026-12-02T00:00:00Z',
        updated_at: '2026-12-02T00:00:00Z',
      },
    ],
    autonomy_config: DEFAULT_AUTONOMY_CONFIG,
  }

  const { nextState: committedState } = applyCaptureCommitLocal(initialSnapshot, 'cap-1', 'approve_1tap')
  assert.equal(committedState.inventory_items[0].on_hand_qty, 58) // 10 + 48
  assert.equal(committedState.purchase_orders[0].status, 'partially_received')
  assert.equal(committedState.purchase_order_items[0].received_qty, 48)
  assert.equal(committedState.action_ledger.length, 1)
  assert.equal(committedState.action_ledger[0].status, 'executed')
  assert.equal(committedState.capture_events[0].status, 'committed')

  const { nextState: undoneState } = undoCaptureCommitLocal(committedState, 'cap-1')
  assert.equal(undoneState.inventory_items[0].on_hand_qty, 10)
  assert.equal(undoneState.purchase_orders[0].status, 'sent')
  assert.equal(undoneState.purchase_order_items[0].received_qty, 0)
  assert.equal(undoneState.action_ledger[0].status, 'reversed')
  assert.equal(undoneState.capture_events[0].status, 'undone')
})

test('Mission 13 SQL Migration & Edge Function Security Contracts', () => {
  const sql = readFileSync(
    path.join(ROOT, 'supabase', 'migrations', '20261202000000_mission13_snap_and_route.sql'),
    'utf8',
  )
  assert.match(sql, /create table if not exists public\.capture_events/i)
  assert.match(sql, /enable row level security/i)
  assert.match(sql, /public\.commit_capture_event_atomic/i)
  assert.match(sql, /public\.undo_capture_event_atomic/i)
  assert.match(sql, /set search_path = public, pg_temp/i)
  assert.doesNotMatch(sql, /\bdrop\s+table\b/i)

  const fn = readFileSync(
    path.join(ROOT, 'supabase', 'functions', 'snap-and-route', 'index.ts'),
    'utf8',
  )
  assert.match(fn, /gemini-2\.5-flash/)
  assert.match(fn, /commit_capture_event_atomic/)
  assert.match(fn, /undo_capture_event_atomic/)
})
