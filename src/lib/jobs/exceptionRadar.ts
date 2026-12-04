export interface RadarWorkOrder {
  id: string
  job_id: string
  status: string
  completed_on: string | null
  customer_name: string
  unbilled_cents: number
}

export interface RadarInvoice {
  id: string
  invoice_number: string
  customer_name: string
  due_date: string
  open_cents: number
  status: string
}

export interface RadarVendorCharge {
  id: string
  vendor_name: string
  amount_cents: number
  bill_date: string
  reference: string
}

export interface RadarPricePoint {
  vendor_name: string
  sku: string
  unit_cost_cents: number
  observed_on: string
}

export interface RadarPurchaseOrder {
  id: string
  po_number: string
  vendor_name: string
  sku: string
  ordered_qty: number
  received_qty: number
  unit_cost_cents: number
}

export interface RadarStockNeed {
  sku: string
  name: string
  on_hand_qty: number
  required_qty: number
  job_id: string
}

export type ExceptionKind =
  | 'unbilled_work'
  | 'overdue_ar'
  | 'duplicate_vendor_charge'
  | 'vendor_price_creep'
  | 'po_short_ship'
  | 'po_overage'
  | 'low_stock'

export interface RadarException {
  kind: ExceptionKind
  record_id: string
  title: string
  detail: string
  amount_cents: number
}

export interface RadarInput {
  as_of: string
  unbilled_after_days?: number
  duplicate_window_days?: number
  price_creep_bps?: number
  work_orders: readonly RadarWorkOrder[]
  invoices: readonly RadarInvoice[]
  vendor_charges: readonly RadarVendorCharge[]
  prices: readonly RadarPricePoint[]
  purchase_orders: readonly RadarPurchaseOrder[]
  stock: readonly RadarStockNeed[]
}

export function detectExceptions(input: RadarInput): RadarException[] {
  const unbilledDays = input.unbilled_after_days ?? 7
  const windowDays = input.duplicate_window_days ?? 14
  const creepBps = input.price_creep_bps ?? 500
  const found: RadarException[] = []

  for (const order of input.work_orders) {
    const done = order.status === 'completed' || order.status === 'approved'
    if (!done || order.unbilled_cents <= 0 || !order.completed_on) continue
    const age = daysBetween(order.completed_on, input.as_of)
    if (age < unbilledDays) continue
    found.push({
      kind: 'unbilled_work',
      record_id: order.id,
      title: `${order.customer_name} work is completed and unbilled`,
      detail: `${order.job_id} has been ${order.status} for ${age} days.`,
      amount_cents: order.unbilled_cents,
    })
  }

  for (const invoice of input.invoices) {
    if (invoice.open_cents <= 0 || invoice.status === 'void' || invoice.status === 'paid') continue
    if (invoice.due_date >= input.as_of) continue
    found.push({
      kind: 'overdue_ar',
      record_id: invoice.id,
      title: `${invoice.invoice_number} is past due`,
      detail: `${invoice.customer_name} still owes ${invoice.open_cents} cents. Due ${invoice.due_date}.`,
      amount_cents: invoice.open_cents,
    })
  }

  const charges = [...input.vendor_charges].sort((a, b) => a.bill_date.localeCompare(b.bill_date))
  const used = new Set<string>()
  for (let i = 0; i < charges.length; i += 1) {
    for (let j = i + 1; j < charges.length; j += 1) {
      const left = charges[i]
      const right = charges[j]
      if (used.has(right.id)) continue
      if (normalize(left.vendor_name) !== normalize(right.vendor_name)) continue
      if (left.amount_cents !== right.amount_cents || left.amount_cents === 0) continue
      if (left.reference === right.reference) continue
      if (daysBetween(left.bill_date, right.bill_date) > windowDays) continue
      used.add(right.id)
      found.push({
        kind: 'duplicate_vendor_charge',
        record_id: right.id,
        title: `Possible duplicate charge from ${right.vendor_name}`,
        detail: `${right.reference} matches ${left.reference} at ${right.amount_cents} cents.`,
        amount_cents: right.amount_cents,
      })
    }
  }

  const groups = new Map<string, RadarPricePoint[]>()
  for (const point of input.prices) {
    const key = `${normalize(point.vendor_name)}|${point.sku.trim().toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push(point)
    groups.set(key, list)
  }
  for (const points of groups.values()) {
    const ordered = [...points].sort((a, b) => a.observed_on.localeCompare(b.observed_on))
    if (ordered.length < 2) continue
    const prior = ordered[ordered.length - 2]
    const latest = ordered[ordered.length - 1]
    if (prior.unit_cost_cents <= 0 || latest.unit_cost_cents <= prior.unit_cost_cents) continue
    const deltaBps = Math.round(((latest.unit_cost_cents - prior.unit_cost_cents) * 10000) / prior.unit_cost_cents)
    if (deltaBps < creepBps) continue
    found.push({
      kind: 'vendor_price_creep',
      record_id: `${latest.sku}:${latest.observed_on}`,
      title: `${latest.vendor_name} raised ${latest.sku}`,
      detail: `Unit cost moved from ${prior.unit_cost_cents} to ${latest.unit_cost_cents} cents (${deltaBps} bps).`,
      amount_cents: latest.unit_cost_cents - prior.unit_cost_cents,
    })
  }

  for (const po of input.purchase_orders) {
    if (po.received_qty < po.ordered_qty) {
      const missing = po.ordered_qty - po.received_qty
      found.push({
        kind: 'po_short_ship',
        record_id: po.id,
        title: `${po.po_number} short-shipped ${po.sku}`,
        detail: `Received ${po.received_qty} of ${po.ordered_qty}.`,
        amount_cents: missing * po.unit_cost_cents,
      })
    } else if (po.received_qty > po.ordered_qty) {
      const extra = po.received_qty - po.ordered_qty
      found.push({
        kind: 'po_overage',
        record_id: po.id,
        title: `${po.po_number} received more ${po.sku} than ordered`,
        detail: `Received ${po.received_qty} against ${po.ordered_qty} ordered.`,
        amount_cents: extra * po.unit_cost_cents,
      })
    }
  }

  for (const item of input.stock) {
    if (item.on_hand_qty >= item.required_qty) continue
    found.push({
      kind: 'low_stock',
      record_id: `${item.job_id}:${item.sku}`,
      title: `${item.sku} is short for ${item.job_id}`,
      detail: `${item.name} has ${item.on_hand_qty} on hand and the job needs ${item.required_qty}.`,
      amount_cents: 0,
    })
  }

  return found
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function daysBetween(earlier: string, later: string): number {
  const a = Date.parse(`${earlier.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${later.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  return Math.round((b - a) / 86_400_000)
}
