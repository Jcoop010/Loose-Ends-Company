import { buildDraftChangeOrderPlan, evaluateJobMargin } from '../autonomousOs/jobMarginEngine.ts'
import type { JobMarginRecord } from '../autonomousOs/types.ts'
import { formatCents } from '../autonomousOs/engine.ts'

export type PlaybookKind =
  | 'generate_draft_invoice'
  | 'flag_duplicate_bill'
  | 'record_short_ship_credit'
  | 'match_payment_to_invoice'
  | 'draft_change_order'

export interface LedgerDraft {
  agent_name: string
  module: string
  action_type: string
  autonomy_mode: 'manual' | 'approve_1tap' | 'full_auto'
  summary: string
  impact_cents: number
  before_state: Record<string, unknown>
  after_state: Record<string, unknown>
  status: 'executed'
}

export interface PlaybookPreview {
  kind: PlaybookKind
  title: string
  summary: string
  affected: Array<{ record_id: string; label: string; delta_cents: number }>
  before_state: Record<string, unknown>
  after_state: Record<string, unknown>
  impact_cents: number
  ledger: LedgerDraft
  blocked_reason: string | null
}

export interface InvoiceBookRow {
  id: string
  invoice_number: string
  customer_name: string
  customer_email: string | null
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  amount_paid_cents: number
  status: string
  due_date: string
}

export interface BillBookRow {
  id: string
  vendor_name: string
  invoice_number: string
  total_cents: number
  match_status: string
}

export interface ClaimBookRow {
  id: string
  po_number: string
  vendor_name: string
  claim_cents: number
  status: 'open' | 'void'
}

export interface PlaybookWorld {
  invoices: InvoiceBookRow[]
  bills: BillBookRow[]
  jobs: JobMarginRecord[]
  claims: ClaimBookRow[]
}

export function previewDraftInvoice(input: {
  customerName: string
  customerEmail?: string | null
  jobId: string
  unbilledCents: number
  dueDate: string
}): PlaybookPreview {
  const total = Math.max(0, Math.trunc(input.unbilledCents))
  const invoiceNumber = `DRF-${input.jobId.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'JOB'}`
  const after = {
    invoice_number: invoiceNumber,
    title: `Unbilled work ${input.jobId}`,
    customer_name: input.customerName,
    customer_email: input.customerEmail ?? null,
    subtotal_cents: total,
    tax_cents: 0,
    total_cents: total,
    due_date: input.dueDate,
    job_id: input.jobId,
  }
  return card('generate_draft_invoice', 'Generate Draft Invoice', `Draft ${invoiceNumber} for ${formatCents(total)} from unbilled ${input.jobId}.`, [
    { record_id: input.jobId, label: input.customerName, delta_cents: total },
  ], {}, after, total, total > 0 ? null : 'There is no unbilled balance to invoice.')
}

export function previewDuplicateBill(bill: BillBookRow): PlaybookPreview {
  const after = {
    bill_id: bill.id,
    match_status: 'disputed',
    discrepancy_summary: 'Flagged as a duplicate vendor charge.',
  }
  const before = { bill_id: bill.id, match_status: bill.match_status }
  return card('flag_duplicate_bill', 'Flag Duplicate Bill', `Mark ${bill.invoice_number} from ${bill.vendor_name} disputed.`, [
    { record_id: bill.id, label: bill.invoice_number, delta_cents: 0 },
  ], before, after, 0, bill.match_status === 'disputed' ? 'This bill is already disputed.' : null)
}

export function previewShortShip(input: {
  poNumber: string
  vendorName: string
  sku: string
  orderedQty: number
  receivedQty: number
  unitCostCents: number
}): PlaybookPreview {
  const missing = Math.max(0, Math.trunc(input.orderedQty) - Math.trunc(input.receivedQty))
  const claim = missing * Math.max(0, Math.trunc(input.unitCostCents))
  const after = {
    po_number: input.poNumber,
    vendor_name: input.vendorName,
    sku: input.sku,
    ordered_qty: input.orderedQty,
    received_qty: input.receivedQty,
    unit_cost_cents: input.unitCostCents,
    claim_cents: claim,
    status: 'open',
  }
  return card('record_short_ship_credit', 'Record Short-Ship Credit', `${input.poNumber} is short ${missing} ${input.sku}. Claim ${formatCents(claim)}.`, [
    { record_id: input.poNumber, label: input.vendorName, delta_cents: -claim },
  ], {}, after, -claim, claim > 0 ? null : 'Received quantity is not below the order.')
}

export function previewMatchPayment(invoice: InvoiceBookRow, paymentCents: number): PlaybookPreview {
  const payment = Math.max(0, Math.trunc(paymentCents))
  const nextPaid = Math.min(invoice.total_cents, invoice.amount_paid_cents + payment)
  const applied = nextPaid - invoice.amount_paid_cents
  const status = nextPaid >= invoice.total_cents ? 'paid' : invoice.status
  const before = {
    invoice_id: invoice.id,
    amount_paid_cents: invoice.amount_paid_cents,
    invoice_status: invoice.status,
  }
  const after = {
    invoice_id: invoice.id,
    amount_paid_cents: nextPaid,
    status,
    applied_cents: applied,
  }
  return card('match_payment_to_invoice', 'Match Payment to Invoice', `Apply ${formatCents(applied)} to ${invoice.invoice_number}.`, [
    { record_id: invoice.id, label: invoice.invoice_number, delta_cents: applied },
  ], before, after, applied, applied > 0 ? null : 'This payment does not reduce the open balance.')
}

export function previewChangeOrder(workspaceId: string, job: JobMarginRecord): PlaybookPreview {
  const evaluated = evaluateJobMargin(job)
  const plan = buildDraftChangeOrderPlan({ workspaceId, job })
  const blocked = plan.change_order_cents <= 0 ? 'The job already meets its margin target.' : null
  const beforeState = { ...(plan.ledger_draft.before_state ?? {}) }
  const afterState = {
    ...(plan.ledger_draft.after_state ?? {}),
    change_order_cents: plan.change_order_cents,
    margin_bps_before: evaluated.actual_margin_bps,
    margin_bps_after: evaluateJobMargin(plan.updated_job).actual_margin_bps,
  }
  return {
    kind: 'draft_change_order',
    title: 'Draft Change Order',
    summary: plan.ledger_draft.summary,
    affected: [{ record_id: job.id, label: job.job_name, delta_cents: plan.change_order_cents }],
    before_state: beforeState,
    after_state: afterState,
    impact_cents: plan.change_order_cents,
    ledger: {
      agent_name: plan.ledger_draft.agent_name,
      module: plan.ledger_draft.module,
      action_type: plan.ledger_draft.action_type,
      autonomy_mode: 'approve_1tap',
      summary: plan.ledger_draft.summary,
      impact_cents: plan.change_order_cents,
      before_state: beforeState,
      after_state: afterState,
      status: 'executed',
    },
    blocked_reason: blocked,
  }
}

export function executePlaybook(world: PlaybookWorld, preview: PlaybookPreview): { world: PlaybookWorld; ledger: LedgerDraft } {
  if (preview.blocked_reason) {
    throw new Error(preview.blocked_reason)
  }
  const next = cloneWorld(world)
  if (preview.kind === 'generate_draft_invoice') {
    const after = preview.after_state
    next.invoices.push({
      id: `inv:${String(after.invoice_number)}`,
      invoice_number: String(after.invoice_number),
      customer_name: String(after.customer_name),
      customer_email: typeof after.customer_email === 'string' ? after.customer_email : null,
      subtotal_cents: numberOf(after.subtotal_cents),
      tax_cents: numberOf(after.tax_cents),
      total_cents: numberOf(after.total_cents),
      amount_paid_cents: 0,
      status: 'draft',
      due_date: String(after.due_date),
    })
  } else if (preview.kind === 'flag_duplicate_bill') {
    const bill = next.bills.find(item => item.id === preview.after_state.bill_id)
    if (!bill) throw new Error('Bill was not found.')
    bill.match_status = 'disputed'
  } else if (preview.kind === 'record_short_ship_credit') {
    next.claims.push({
      id: `claim:${String(preview.after_state.po_number)}`,
      po_number: String(preview.after_state.po_number),
      vendor_name: String(preview.after_state.vendor_name),
      claim_cents: numberOf(preview.after_state.claim_cents),
      status: 'open',
    })
  } else if (preview.kind === 'match_payment_to_invoice') {
    const invoice = next.invoices.find(item => item.id === preview.after_state.invoice_id)
    if (!invoice) throw new Error('Invoice was not found.')
    invoice.amount_paid_cents = numberOf(preview.after_state.amount_paid_cents)
    invoice.status = String(preview.after_state.status)
  } else if (preview.kind === 'draft_change_order') {
    const job = next.jobs.find(item => item.id === preview.before_state.job_margin_id)
    if (!job) throw new Error('Job margin record was not found.')
    job.quoted_revenue_cents = numberOf(preview.after_state.quoted_revenue_cents)
    job.status = preview.after_state.status === 'healthy' || preview.after_state.status === 'margin_warning' || preview.after_state.status === 'over_budget'
      ? preview.after_state.status
      : job.status
  }
  return { world: next, ledger: preview.ledger }
}

export function undoPlaybook(world: PlaybookWorld, preview: PlaybookPreview): PlaybookWorld {
  const next = cloneWorld(world)
  if (preview.kind === 'generate_draft_invoice') {
    next.invoices = next.invoices.filter(invoice => invoice.invoice_number !== preview.after_state.invoice_number)
  } else if (preview.kind === 'flag_duplicate_bill') {
    const bill = next.bills.find(item => item.id === preview.before_state.bill_id)
    if (bill) bill.match_status = String(preview.before_state.match_status)
  } else if (preview.kind === 'record_short_ship_credit') {
    const claim = next.claims.find(item => item.po_number === preview.after_state.po_number && item.status === 'open')
    if (claim) claim.status = 'void'
  } else if (preview.kind === 'match_payment_to_invoice') {
    const invoice = next.invoices.find(item => item.id === preview.before_state.invoice_id)
    if (invoice) {
      invoice.amount_paid_cents = numberOf(preview.before_state.amount_paid_cents)
      invoice.status = String(preview.before_state.invoice_status)
    }
  } else if (preview.kind === 'draft_change_order') {
    const job = next.jobs.find(item => item.id === preview.before_state.job_margin_id)
    if (job) {
      job.quoted_revenue_cents = numberOf(preview.before_state.quoted_revenue_cents)
      const status = preview.before_state.status
      if (status === 'healthy' || status === 'margin_warning' || status === 'over_budget') job.status = status
    }
  }
  return next
}

function card(
  kind: PlaybookKind,
  title: string,
  summary: string,
  affected: PlaybookPreview['affected'],
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  impact: number,
  blocked: string | null,
): PlaybookPreview {
  return {
    kind,
    title,
    summary,
    affected,
    before_state: before,
    after_state: after,
    impact_cents: impact,
    blocked_reason: blocked,
    ledger: {
      agent_name: 'Fix & Reconcile',
      module: 'bookkeeping',
      action_type: kind === 'draft_change_order' ? 'draft_job_change_order' : kind,
      autonomy_mode: 'approve_1tap',
      summary,
      impact_cents: impact,
      before_state: before,
      after_state: after,
      status: 'executed',
    },
  }
}

function cloneWorld(world: PlaybookWorld): PlaybookWorld {
  return {
    invoices: world.invoices.map(row => ({ ...row })),
    bills: world.bills.map(row => ({ ...row })),
    jobs: world.jobs.map(row => ({ ...row })),
    claims: world.claims.map(row => ({ ...row })),
  }
}

function numberOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0
}
