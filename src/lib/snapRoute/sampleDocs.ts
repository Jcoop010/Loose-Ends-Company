import type { ExtractedCapturePayload } from './types'

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const SAMPLE_PACKING_SLIP_IMAGE = svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 440" width="640" height="440">
  <rect width="640" height="440" fill="#F8FAFC"/>
  <rect x="24" y="24" width="592" height="392" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="24" y="24" width="592" height="64" rx="12" fill="#0D1B2A"/>
  <text x="48" y="64" fill="#FFFFFF" font-family="Inter, sans-serif" font-weight="800" font-size="22">MIDWEST SUPPLY WHOLESALE · PACKING SLIP</text>
  <text x="48" y="122" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="16">SLIP #: PS-2026-1042   |   PO REF: PO-2026-084</text>
  <text x="48" y="148" fill="#475569" font-family="Inter, sans-serif" font-size="14">Ship To: Ridgeway HVAC &amp; Mechanical · Date: 2026-12-02</text>
  <line x1="48" y1="168" x2="592" y2="168" stroke="#E2E8F0" stroke-width="2"/>
  <text x="48" y="198" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="15">SKU: CAPACITOR-35/5   |   Ord: 24  Shipped: 22  (2 SHORT)</text>
  <text x="48" y="232" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="15">SKU: FILT-MERV13-20   |   Ord: 20  Shipped: 20</text>
  <text x="48" y="266" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="15">SKU: TSTAT-WIFI-PRO   |   Ord: 6   Shipped: 6</text>
  <rect x="48" y="302" width="544" height="72" rx="8" fill="#FFF7ED" stroke="#F2541B" stroke-width="1.5"/>
  <text x="68" y="334" fill="#9A3412" font-family="Inter, sans-serif" font-weight="700" font-size="15">Carrier: R+L Freight · Tracking: 1Z999AA10123456784</text>
  <text x="68" y="358" fill="#C2410C" font-family="Inter, sans-serif" font-size="13">Note: 2 units CAPACITOR-35/5 backordered (Ordered 24 · Shipped 22)</text>
</svg>`)

export const SAMPLE_VENDOR_BILL_IMAGE = svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 440" width="640" height="440">
  <rect width="640" height="440" fill="#F8FAFC"/>
  <rect x="24" y="24" width="592" height="392" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="24" y="24" width="592" height="64" rx="12" fill="#0D1B2A"/>
  <text x="48" y="64" fill="#F2541B" font-family="Inter, sans-serif" font-weight="800" font-size="22">APEX MECHANICAL SUPPLY · VENDOR INVOICE</text>
  <text x="48" y="122" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="16">INV #: INV-APEX-991   |   PO REF: PO-2026-083</text>
  <text x="48" y="148" fill="#475569" font-family="Inter, sans-serif" font-size="14">Bill Date: 2026-12-01   |   Terms: Net 30</text>
  <line x1="48" y1="168" x2="592" y2="168" stroke="#E2E8F0" stroke-width="2"/>
  <text x="48" y="200" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="15">VALVE-BRASS-34    Qty: 12   @ $34.50   =   $414.00</text>
  <text x="48" y="234" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="15">REFRIG-R410A-25   Qty: 2    @ $285.00  =   $570.00</text>
  <line x1="48" y1="264" x2="592" y2="264" stroke="#E2E8F0" stroke-width="2"/>
  <text x="48" y="302" fill="#0D1B2A" font-family="monospace" font-weight="700" font-size="16">Subtotal: $984.00   |   Freight: $24.00   |   Tax: $0.00</text>
  <text x="48" y="344" fill="#F2541B" font-family="monospace" font-weight="800" font-size="22">TOTAL DUE: $1,008.00</text>
</svg>`)

export const SAMPLE_PACKING_SLIP_PAYLOAD: ExtractedCapturePayload = {
  document_type: 'packing_slip',
  confidence_overall: 0.94,
  header: {
    vendor_name: 'Midwest Supply Wholesale',
    document_number: 'PS-2026-1042',
    po_number: 'PO-2026-084',
    document_date: '2026-12-02',
    due_date: null,
    tracking_number: '1Z999AA10123456784',
    currency: 'USD',
  },
  line_items: [
    {
      id: 'ps-line-1',
      raw_sku: 'CAPACITOR-35/5',
      description: 'Dual Run Capacitor 35/5 MFD 440V',
      qty_ordered: 24,
      qty_shipped: 22,
      qty_received: 22,
      unit_cost_cents: 1850,
      line_total_cents: 40700,
      field_confidence: 0.96,
    },
    {
      id: 'ps-line-2',
      raw_sku: 'FILT-MERV13-20',
      description: 'MERV-13 Pleated Filter 20x25x1',
      qty_ordered: 20,
      qty_shipped: 20,
      qty_received: 20,
      unit_cost_cents: 2400,
      line_total_cents: 48000,
      field_confidence: 0.95,
    },
    {
      id: 'ps-line-3',
      raw_sku: 'TSTAT-WIFI-PRO',
      description: 'Commercial WiFi Smart Thermostat',
      qty_ordered: 6,
      qty_shipped: 6,
      qty_received: 6,
      unit_cost_cents: 8900,
      line_total_cents: 53400,
      field_confidence: 0.93,
    },
  ],
  totals: {
    subtotal_cents: 142100,
    tax_cents: 0,
    shipping_cents: 0,
    grand_total_cents: 142100,
  },
}

export const SAMPLE_VENDOR_BILL_PAYLOAD: ExtractedCapturePayload = {
  document_type: 'vendor_invoice',
  confidence_overall: 0.96,
  header: {
    vendor_name: 'Apex Mechanical Supply',
    document_number: 'INV-APEX-991',
    po_number: 'PO-2026-083',
    document_date: '2026-12-01',
    due_date: '2026-12-31',
    tracking_number: null,
    currency: 'USD',
  },
  line_items: [
    {
      id: 'vb-line-1',
      raw_sku: 'VALVE-BRASS-34',
      description: '3/4" Brass Ball Valve Heavy Duty',
      qty_ordered: 12,
      qty_shipped: 12,
      qty_received: 12,
      unit_cost_cents: 3450,
      line_total_cents: 41400,
      field_confidence: 0.97,
    },
    {
      id: 'vb-line-2',
      raw_sku: 'REFRIG-R410A-25',
      description: 'R-410A Refrigerant Cylinder (25 lb)',
      qty_ordered: 2,
      qty_shipped: 2,
      qty_received: 2,
      unit_cost_cents: 28500,
      line_total_cents: 57000,
      field_confidence: 0.95,
    },
  ],
  totals: {
    subtotal_cents: 98400,
    tax_cents: 0,
    shipping_cents: 2400,
    grand_total_cents: 100800,
  },
}
