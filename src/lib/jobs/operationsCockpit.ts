import { formatCents } from '../autonomousOs/engine.ts'
import { evaluateJobMarginPortfolio } from '../autonomousOs/jobMarginEngine.ts'
import type { JobMarginRecord } from '../autonomousOs/types.ts'
import type { RadarInput, RadarException, ExceptionKind } from './exceptionRadar.ts'
import { detectExceptions } from './exceptionRadar.ts'
import type { BillBookRow, InvoiceBookRow } from './reconcilePlaybooks.ts'

export type CockpitRole = 'founder' | 'operations' | 'bookkeeper'
export type CockpitPanel = 'radar' | 'intake' | 'ledger'

export interface CockpitLens {
  role: CockpitRole
  title: string
  home: CockpitPanel
  panels: CockpitPanel[]
  kpis: Array<'margin' | 'cash' | 'ar' | 'jobs' | 'purchase_orders' | 'stock' | 'ap' | 'duplicates'>
  exceptionKinds: ExceptionKind[]
}

export interface LedgerActionRow {
  id: string
  summary: string
  action_type: string
  status: string
  impact_cents: number
  created_at: string
}

export interface OperationsViewModel {
  source: 'demo' | 'workspace'
  radar: RadarInput
  exceptions: RadarException[]
  jobs: JobMarginRecord[]
  invoices: InvoiceBookRow[]
  bills: BillBookRow[]
  openArCents: number
  openApCents: number
  cashCents: number
  marginBps: number
  jobCount: number
  purchaseOrderCount: number
  lowStockCount: number
  duplicateCount: number
  ledgerActions: LedgerActionRow[]
}

const FOUNDER_KINDS: ExceptionKind[] = ['overdue_ar', 'unbilled_work', 'vendor_price_creep']
const FLOOR_KINDS: ExceptionKind[] = ['po_short_ship', 'po_overage', 'low_stock', 'unbilled_work']
const BOOK_KINDS: ExceptionKind[] = ['overdue_ar', 'duplicate_vendor_charge', 'vendor_price_creep']

export function cockpitLens(role: CockpitRole): CockpitLens {
  if (role === 'operations') {
    return {
      role,
      title: 'Operations & Floor',
      home: 'radar',
      panels: ['radar', 'intake'],
      kpis: ['jobs', 'purchase_orders', 'stock'],
      exceptionKinds: FLOOR_KINDS,
    }
  }
  if (role === 'bookkeeper') {
    return {
      role,
      title: 'Bookkeeper',
      home: 'ledger',
      panels: ['ledger', 'radar', 'intake'],
      kpis: ['ar', 'ap', 'duplicates'],
      exceptionKinds: BOOK_KINDS,
    }
  }
  return {
    role: 'founder',
    title: 'Founder',
    home: 'radar',
    panels: ['radar', 'intake'],
    kpis: ['margin', 'cash', 'ar'],
    exceptionKinds: FOUNDER_KINDS,
  }
}

export function kpiPresentation(view: OperationsViewModel, role: CockpitRole): Array<{ label: string; value: string; subtitle: string }> {
  const lens = cockpitLens(role)
  return lens.kpis.map(kpi => {
    if (kpi === 'margin') {
      return {
        label: 'Gross margin',
        value: view.jobCount > 0 ? `${(view.marginBps / 100).toFixed(1)}%` : 'No jobs',
        subtitle: view.jobCount > 0 ? 'Weighted margin on open jobs' : 'No job margin records on this workspace',
      }
    }
    if (kpi === 'cash') {
      return { label: 'Cash movement', value: formatCents(view.cashCents), subtitle: 'Revenue minus costs on the ledger' }
    }
    if (kpi === 'ar') {
      return { label: 'Open receivables', value: formatCents(view.openArCents), subtitle: 'Unpaid invoice balances' }
    }
    if (kpi === 'ap') {
      return { label: 'Open payables', value: formatCents(view.openApCents), subtitle: 'Vendor bills not marked paid' }
    }
    if (kpi === 'jobs') {
      return { label: 'Jobs', value: String(view.jobCount), subtitle: 'Work with a margin record' }
    }
    if (kpi === 'purchase_orders') {
      return { label: 'Purchase orders', value: String(view.purchaseOrderCount), subtitle: 'Open procurement' }
    }
    if (kpi === 'stock') {
      return { label: 'Low stock', value: String(view.lowStockCount), subtitle: 'SKUs under the reorder point' }
    }
    return { label: 'Duplicate charges', value: String(view.duplicateCount), subtitle: 'Vendor bills with a matching amount' }
  })
}

export function exceptionsForLens(exceptions: readonly RadarException[], role: CockpitRole): RadarException[] {
  const allowed = new Set(cockpitLens(role).exceptionKinds)
  return exceptions.filter(item => allowed.has(item.kind))
}

export function projectWorkspaceOperations(input: {
  asOf: string
  invoices: InvoiceBookRow[]
  bills: BillBookRow[]
  jobs: JobMarginRecord[]
  purchaseOrders: RadarInput['purchase_orders']
  stock: RadarInput['stock']
  vendorCharges: RadarInput['vendor_charges']
  prices: RadarInput['prices']
  ledgerEntries: ReadonlyArray<{ entry_type: string; amount_cents: number }>
  ledgerActions: LedgerActionRow[]
}): OperationsViewModel {
  const radar: RadarInput = {
    as_of: input.asOf,
    work_orders: [],
    invoices: input.invoices.map(invoice => ({
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      customer_name: invoice.customer_name,
      due_date: invoice.due_date,
      open_cents: Math.max(0, invoice.total_cents - invoice.amount_paid_cents),
      status: invoice.status,
    })),
    vendor_charges: input.vendorCharges,
    prices: input.prices,
    purchase_orders: input.purchaseOrders,
    stock: input.stock,
  }
  const exceptions = detectExceptions(radar)
  const portfolio = evaluateJobMarginPortfolio(input.jobs)
  const openArCents = input.invoices.reduce(
    (sum, invoice) => sum + (invoice.status === 'void' || invoice.status === 'paid' ? 0 : Math.max(0, invoice.total_cents - invoice.amount_paid_cents)),
    0,
  )
  const openApCents = input.bills.reduce(
    (sum, bill) => sum + (bill.match_status === 'paid' ? 0 : bill.total_cents),
    0,
  )
  const cashCents = input.ledgerEntries.reduce((sum, entry) => {
    const amount = Math.trunc(entry.amount_cents)
    return sum + (entry.entry_type === 'revenue' ? amount : -Math.abs(amount))
  }, 0)
  return {
    source: 'workspace',
    radar,
    exceptions,
    jobs: input.jobs,
    invoices: input.invoices,
    bills: input.bills,
    openArCents,
    openApCents,
    cashCents,
    marginBps: portfolio.weighted_margin_bps,
    jobCount: input.jobs.length,
    purchaseOrderCount: new Set(input.purchaseOrders.map(row => row.po_number)).size,
    lowStockCount: exceptions.filter(item => item.kind === 'low_stock').length,
    duplicateCount: exceptions.filter(item => item.kind === 'duplicate_vendor_charge').length,
    ledgerActions: input.ledgerActions,
  }
}

export function demoOperationsView(asOf = '2026-12-03'): OperationsViewModel {
  const jobs: JobMarginRecord[] = [{
    id: 'job-margin-18',
    workspace_id: 'sample',
    entity_id: null,
    job_name: 'JOB-18',
    client_name: 'Summit Mechanical',
    quoted_revenue_cents: 100000,
    material_po_cents: 80000,
    vendor_bill_cents: 0,
    labor_cents: 0,
    target_margin_bps: 3000,
    status: 'margin_warning',
  }]
  const invoices: InvoiceBookRow[] = [{
    id: 'inv-220',
    invoice_number: 'INV-220',
    customer_name: 'Summit Mechanical',
    customer_email: 'ap@summit.example',
    subtotal_cents: 125000,
    tax_cents: 0,
    total_cents: 125000,
    amount_paid_cents: 0,
    status: 'sent',
    due_date: '2026-11-01',
  }]
  const bills: BillBookRow[] = [{
    id: 'bill-19',
    vendor_name: 'Midwest Supply',
    invoice_number: 'BILL-19',
    total_cents: 45000,
    match_status: 'unmatched',
  }]
  const projected = projectWorkspaceOperations({
    asOf,
    invoices,
    bills,
    jobs,
    purchaseOrders: [{ id: 'po-18', po_number: 'PO-18', vendor_name: 'Midwest Supply', sku: 'CAP-35', ordered_qty: 10, received_qty: 8, unit_cost_cents: 1800 }],
    stock: [{ sku: 'CAP-35', name: 'Capacitor', on_hand_qty: 2, required_qty: 6, job_id: 'JOB-18' }],
    vendorCharges: [
      { id: 'c1', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-20', reference: 'BILL-18' },
      { id: 'c2', vendor_name: 'Midwest Supply', amount_cents: 45000, bill_date: '2026-11-22', reference: 'BILL-19' },
    ],
    prices: [
      { vendor_name: 'Midwest Supply', sku: 'CAP-35', unit_cost_cents: 1800, observed_on: '2026-10-01' },
      { vendor_name: 'Midwest Supply', sku: 'CAP-35', unit_cost_cents: 2100, observed_on: '2026-12-01' },
    ],
    ledgerEntries: [{ entry_type: 'revenue', amount_cents: 125000 }, { entry_type: 'expense', amount_cents: 45000 }],
    ledgerActions: [{
      id: 'demo-ledger',
      summary: 'Sample ledger entry for the demo cockpit',
      action_type: 'demo',
      status: 'executed',
      impact_cents: 0,
      created_at: '2026-12-03T00:00:00.000Z',
    }],
  })
  projected.source = 'demo'
  projected.radar.work_orders = [{
    id: 'wo-18',
    job_id: 'JOB-18',
    status: 'completed',
    completed_on: '2026-11-01',
    customer_name: 'Summit Mechanical',
    unbilled_cents: 0,
  }]
  projected.exceptions = detectExceptions(projected.radar)
  return projected
}

export async function loadWorkspaceOperations(workspaceId: string, asOf: string): Promise<OperationsViewModel> {
  const [{ fetchAgentActionLedger, fetchInvoicesAndItems }, { fetchBookkeepingData, fetchRelease2InventoryData }, { fetchJobMarginRecords }] = await Promise.all([
    import('../autonomousOs/queries.ts'),
    import('../autonomousOs/release2Queries.ts'),
    import('../autonomousOs/release5Queries.ts'),
  ])
  const [invoiceBundle, inventory, jobs, books, actions] = await Promise.all([
    fetchInvoicesAndItems(workspaceId),
    fetchRelease2InventoryData(workspaceId),
    fetchJobMarginRecords(workspaceId),
    fetchBookkeepingData(workspaceId),
    fetchAgentActionLedger(workspaceId),
  ])
  const poById = new Map(inventory.purchaseOrders.map(po => [po.id, po]))
  const purchaseOrders = []
  const prices = []
  for (const [poId, items] of inventory.poItemsByPo) {
    const po = poById.get(poId)
    for (const item of items) {
      purchaseOrders.push({
        id: item.id,
        po_number: po?.po_number ?? poId,
        vendor_name: po?.vendor_name ?? 'Vendor',
        sku: item.sku,
        ordered_qty: Math.trunc(item.ordered_qty),
        received_qty: Math.trunc(item.received_qty),
        unit_cost_cents: Math.trunc(item.unit_cost_cents),
      })
      if (item.created_at && item.unit_cost_cents > 0) {
        prices.push({
          vendor_name: po?.vendor_name ?? 'Vendor',
          sku: item.sku,
          unit_cost_cents: Math.trunc(item.unit_cost_cents),
          observed_on: item.created_at.slice(0, 10),
        })
      }
    }
  }
  return projectWorkspaceOperations({
    asOf,
    invoices: invoiceBundle.invoices.map(invoice => ({
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      customer_name: invoice.customer_name,
      customer_email: invoice.customer_email,
      subtotal_cents: invoice.subtotal_cents,
      tax_cents: invoice.tax_cents,
      total_cents: invoice.total_cents,
      amount_paid_cents: invoice.amount_paid_cents,
      status: invoice.status,
      due_date: invoice.due_date,
    })),
    bills: books.vendorBills.map(bill => ({
      id: bill.id,
      vendor_name: bill.vendor_name,
      invoice_number: bill.invoice_number,
      total_cents: bill.total_cents,
      match_status: bill.match_status,
    })),
    jobs,
    purchaseOrders,
    stock: inventory.inventoryItems.filter(item => !item.archived).map(item => ({
      sku: item.sku,
      name: item.name,
      on_hand_qty: Math.trunc(item.on_hand_qty),
      required_qty: Math.trunc(item.reorder_point_qty),
      job_id: item.sku,
    })),
    vendorCharges: books.vendorBills.map(bill => ({
      id: bill.id,
      vendor_name: bill.vendor_name,
      amount_cents: bill.total_cents,
      bill_date: (bill.bill_date || bill.created_at || bill.due_date).slice(0, 10),
      reference: bill.invoice_number,
    })),
    prices,
    ledgerEntries: books.ledgerEntries.map(entry => ({ entry_type: entry.entry_type, amount_cents: entry.amount_cents })),
    ledgerActions: actions.map(entry => ({
      id: entry.id,
      summary: entry.summary,
      action_type: entry.action_type,
      status: entry.status,
      impact_cents: entry.impact_cents,
      created_at: entry.created_at,
    })),
  })
}

export const DEMO_INTAKE_PASTE = [
  'customer_name,email,invoice_total,custom_territory',
  'Summit Mechanical LLC,ap@summit.example,"$1,250.00",OH-4',
].join('\n')
