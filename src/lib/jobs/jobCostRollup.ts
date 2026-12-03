import { evaluateJobMargin } from '../autonomousOs/jobMarginEngine.ts'
import type { JobMarginRecord } from '../autonomousOs/types.ts'

export type JobDocumentKind =
  | 'quote'
  | 'work_order'
  | 'snap_route'
  | 'receipt'
  | 'purchase_order'
  | 'inventory_consumption'
  | 'bill_ap'
  | 'invoice_ar'

export interface JobCostDocument {
  id: string
  job_id: string
  kind: JobDocumentKind
  status: string
  amount_cents: number
  estimate_cents?: number
  po_number?: string | null
  vendor_name?: string | null
}

export interface JobCostRollup {
  job_id: string
  revenue_cents: number
  direct_cost_cents: number
  gross_profit_cents: number
  margin_bps: number
  estimate_cents: number
  below_target: boolean
  over_estimate: boolean
  revenue_source: 'invoice_ar' | 'quote' | 'work_order' | 'none'
  counted_document_ids: string[]
  excluded_document_ids: string[]
  classic_margin_bps: number
}

const ACCEPTED_QUOTE = new Set(['accepted', 'signed', 'approved', 'won'])
const ACCEPTED_WORK = new Set(['accepted', 'approved', 'scheduled', 'in_progress', 'completed'])

export function rollupJobCost(
  jobId: string,
  documents: readonly JobCostDocument[],
  targetMarginBps = 3000,
): JobCostRollup {
  const mine = documents.filter(doc => doc.job_id === jobId)
  const billedPo = new Set(
    mine
      .filter(doc => doc.kind === 'bill_ap' && doc.po_number)
      .map(doc => doc.po_number as string),
  )
  const invoices = sum(mine.filter(doc => doc.kind === 'invoice_ar' && doc.status !== 'void' && doc.status !== 'draft'))
  const quotes = sum(mine.filter(doc => doc.kind === 'quote' && ACCEPTED_QUOTE.has(doc.status)))
  const work = sum(mine.filter(doc => doc.kind === 'work_order' && ACCEPTED_WORK.has(doc.status)))
  let revenue = 0
  let revenueSource: JobCostRollup['revenue_source'] = 'none'
  if (invoices > 0) {
    revenue = invoices
    revenueSource = 'invoice_ar'
  } else if (quotes > 0) {
    revenue = quotes
    revenueSource = 'quote'
  } else if (work > 0) {
    revenue = work
    revenueSource = 'work_order'
  }

  const counted: string[] = []
  const excluded: string[] = []
  let direct = 0
  for (const doc of mine) {
    if (doc.kind === 'invoice_ar' || doc.kind === 'quote' || doc.kind === 'work_order') {
      excluded.push(doc.id)
      continue
    }
    if (doc.kind === 'purchase_order' && doc.po_number && billedPo.has(doc.po_number)) {
      excluded.push(doc.id)
      continue
    }
    if (doc.amount_cents === 0) {
      excluded.push(doc.id)
      continue
    }
    direct += Math.trunc(doc.amount_cents)
    counted.push(doc.id)
  }
  const gross = revenue - direct
  const margin = revenue > 0 ? Math.round((gross * 10000) / revenue) : 0
  const estimate = mine.reduce((max, doc) => Math.max(max, Math.trunc(doc.estimate_cents ?? 0)), 0)
  const target = Math.min(10000, Math.max(0, Math.trunc(targetMarginBps)))
  const classicRecord: JobMarginRecord = {
    id: jobId,
    workspace_id: 'rollup',
    entity_id: null,
    job_name: jobId,
    client_name: jobId,
    quoted_revenue_cents: Math.max(0, revenue),
    material_po_cents: Math.max(0, direct),
    vendor_bill_cents: 0,
    labor_cents: 0,
    target_margin_bps: target,
    status: 'healthy',
  }
  const classic = evaluateJobMargin(classicRecord)
  return {
    job_id: jobId,
    revenue_cents: revenue,
    direct_cost_cents: direct,
    gross_profit_cents: gross,
    margin_bps: margin,
    estimate_cents: estimate,
    below_target: revenue > 0 && margin < target,
    over_estimate: estimate > 0 && direct > estimate,
    revenue_source: revenueSource,
    counted_document_ids: counted,
    excluded_document_ids: excluded,
    classic_margin_bps: classic.actual_margin_bps,
  }
}

function sum(docs: readonly JobCostDocument[]): number {
  return docs.reduce((total, doc) => total + Math.trunc(doc.amount_cents), 0)
}
