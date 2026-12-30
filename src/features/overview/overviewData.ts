/**
 * Structured copy and configuration data for the /overview executive briefing.
 * Brand strictly "Loose Ends OS" everywhere. Zero unsigned prospects.
 */

export interface OverviewChapter {
  id: string
  num: string
  label: string
}

export const OVERVIEW_CHAPTERS: readonly OverviewChapter[] = [
  { id: 'architecture', num: '01', label: 'Architecture' },
  { id: 'modules', num: '02', label: 'Interactive Modules' },
  { id: 'proof', num: '03', label: 'Live Engineering Proof' },
  { id: 'commercial', num: '04', label: 'Commercial Model' },
]

export interface CoreOperationalNode {
  id: string
  index: string
  label: string
  shortLabel: string
  angleDeg: number
  tableTargets: string
  upstreamInput: string
  downstreamHandoff: string
  workflowSummary: string
  ledgerInvariant: string
}

export const CORE_OPERATIONAL_NODES: readonly CoreOperationalNode[] = [
  {
    id: 'field-capture',
    index: '01',
    label: 'Field Capture',
    shortLabel: 'Field',
    angleDeg: -90,
    tableTargets: 'documents, receipt_lines, staging_events',
    upstreamInput: 'Packing slip photo, truck receipt, or barcode scan',
    downstreamHandoff: 'Purchasing & Receiving → Inventory Control',
    workflowSummary:
      'Turns field paperwork into validated line items in one pass—eliminating clipboards, cab photos, and Friday night spreadsheet re-entry.',
    ledgerInvariant: 'Every captured document keeps its source image reference and idempotency key.',
  },
  {
    id: 'purchasing',
    index: '02',
    label: 'Purchasing & Receiving',
    shortLabel: 'Purchasing',
    angleDeg: -38.57,
    tableTargets: 'purchase_orders, po_receipts, vendor_bills',
    upstreamInput: 'Approved material requests and captured delivery slips',
    downstreamHandoff: 'Inventory Control → Live Job Costing',
    workflowSummary:
      'Matches incoming shipments against open purchase orders, flags unit-price variance, and locks vendor terms before AP bills post.',
    ledgerInvariant: 'Three-way PO/receipt/bill match computed strictly in integer cents.',
  },
  {
    id: 'inventory',
    index: '03',
    label: 'Inventory Control',
    shortLabel: 'Inventory',
    angleDeg: 12.86,
    tableTargets: 'inventory_skus, stock_movements, warehouse_bins',
    upstreamInput: 'Verified PO receipts and cycle-count adjustments',
    downstreamHandoff: 'Live Job Costing → Quotes & Portals',
    workflowSummary:
      'Tracks shop, warehouse, and truck stock in real time from the same movement ledger that updates material cost on active jobs.',
    ledgerInvariant: 'Append-only stock movements prevent silent negative-inventory drift.',
  },
  {
    id: 'quotes-portals',
    index: '04',
    label: 'Quotes & Portals',
    shortLabel: 'Quotes',
    angleDeg: 64.29,
    tableTargets: 'quotes, quote_lines, portal_tokens',
    upstreamInput: 'CRM inquiries and live SKU cost baselines',
    downstreamHandoff: 'Live Job Costing → Invoicing & Close',
    workflowSummary:
      'Delivers scoped, token-protected client portals for estimate review, e-signature approval, and live progress visibility without customer logins.',
    ledgerInvariant: 'Signed quotes snapshot unit pricing directly onto the downstream work order.',
  },
  {
    id: 'job-costing',
    index: '05',
    label: 'Live Job Costing',
    shortLabel: 'Job Cost',
    angleDeg: 115.71,
    tableTargets: 'jobs, job_cost_entries, labor_commits',
    upstreamInput: 'Field labor logs, received materials, and PO commitments',
    downstreamHandoff: 'Invoicing & Close → Executive Command Center',
    workflowSummary:
      'Rolls committed POs, received stock, and approved labor straight into active job margins—while work is still in motion, not 45 days later.',
    ledgerInvariant: 'Actual vs. budgeted variance recalculates atomically on every posted line.',
  },
  {
    id: 'crm-followups',
    index: '06',
    label: 'CRM & Follow-Ups',
    shortLabel: 'CRM',
    angleDeg: 167.14,
    tableTargets: 'customers, contacts, consent_queue',
    upstreamInput: 'Inbound requests, open estimates, and aging AR status',
    downstreamHandoff: 'Quotes & Portals → Invoicing & Close',
    workflowSummary:
      'Keeps every account record, job history, and communication consent flag in one place so reminders run only with explicit approval.',
    ledgerInvariant: 'Zero outbound email or SMS leaves the queue without consent + policy pass.',
  },
  {
    id: 'invoicing-close',
    index: '07',
    label: 'Invoicing & Close',
    shortLabel: 'Invoicing',
    angleDeg: 218.57,
    tableTargets: 'invoices, ar_aging, autonomy_ledger',
    upstreamInput: 'Signed work orders, completed milestones, and verified costs',
    downstreamHandoff: 'Month-End Close & CPA Review Queue',
    workflowSummary:
      'Converts completed jobs into accurate invoices, tracks aging buckets, and records every automated or human action in an immutable audit ledger.',
    ledgerInvariant: 'Every committed action supports 1-Click Undo without deleting history.',
  },
]

export interface HeroKpi {
  value: string
  label: string
  detail: string
  accent: 'orange' | 'cyan' | 'neutral'
}

export const HERO_KPIS: readonly HeroKpi[] = [
  {
    value: '1 Database',
    label: 'Single Source of Truth',
    detail: 'All core processes unified on PostgreSQL',
    accent: 'cyan',
  },
  {
    value: '$199/mo Flat',
    label: 'Unlimited Seats',
    detail: 'Field, warehouse, and office included',
    accent: 'orange',
  },
  {
    value: '1-Click Undo',
    label: 'Controlled Autonomy',
    detail: 'Autonomy Dial + immutable audit ledger',
    accent: 'cyan',
  },
  {
    value: '63+ Test Suites',
    label: 'Verified Production Build',
    detail: 'Automated tests + zero-secret dist scan',
    accent: 'orange',
  },
]

export interface ArchitectureRow {
  layer: string
  detail: string
  badge: string
}

export const ARCHITECTURE_ROWS: readonly ArchitectureRow[] = [
  {
    layer: 'Application & Hosting',
    detail:
      'TypeScript, React 18, and Vite deployed on Vercel with strict Content Security Policy (CSP) headers, SPA route rewrites, and zero third-party runtime trackers required for core workflows.',
    badge: 'Vercel · CSP',
  },
  {
    layer: 'Data & Financial Engine',
    detail:
      'Supabase / PostgreSQL unified single-ledger schema across operations, inventory, CRM, and billing. All financial calculations use integer-cents math alongside live Stripe payment infrastructure.',
    badge: 'PostgreSQL · Cents',
  },
  {
    layer: 'Quality & Security',
    detail:
      '63+ automated verification test suites executed prior to deployment plus build-time dist/ secret scanning confirming zero embedded API keys, provider tokens, or service-role credentials.',
    badge: '0 Secret Leaks',
  },
  {
    layer: 'Protocol Readiness',
    detail:
      'Live public read-only MCP endpoint at /.well-known/mcp (JSON-RPC 2.0), machine-readable specification at /llms.txt, and declarative WebMCP bridge for standards-based tool interoperability.',
    badge: 'MCP · WebMCP',
  },
  {
    layer: 'Non-Invasive Evaluation',
    detail:
      'Client-side /check diagnostic and interactive /demo sandbox execute locally with zero server uploads, zero database writes, and zero accounting passwords requested during evaluation.',
    badge: 'Read-Only First',
  },
]

export interface MarketPositioningRow {
  dimension: string
  legacyErp: string
  fieldApps: string
  looseEndsOs: string
}

export const MARKET_POSITIONING_ROWS: readonly MarketPositioningRow[] = [
  {
    dimension: 'Operational Scope',
    legacyErp: 'Broad accounting core, often fragmented across costly add-on modules',
    fieldApps: 'Dispatch and invoicing focus; weak purchasing, inventory, and job close',
    looseEndsOs: 'Single PostgreSQL ledger from field capture through job costing and close',
  },
  {
    dimension: 'Licensing Model',
    legacyErp: 'High annual contracts, seat tiers, and paid implementation partners',
    fieldApps: 'Per-seat / per-technician monthly fees that punish team growth',
    looseEndsOs: '$199/mo flat rate with unlimited field, warehouse, and office seats',
  },
  {
    dimension: 'Field Usability',
    legacyErp: 'Desktop-bound menus built for accountants, slow on jobsite phones',
    fieldApps: 'Good mobile dispatch, limited receiving and cost-variance capture',
    looseEndsOs: 'Mobile-first Snap & Route capture feeding office ledgers immediately',
  },
  {
    dimension: 'Automation Control',
    legacyErp: 'Rigid batch jobs requiring IT scripts or custom consultants',
    fieldApps: 'All-or-nothing reminders with opaque or irreversible rules',
    looseEndsOs: 'Autonomy Dial + dollar cap + immutable ledger with 1-Click Undo',
  },
  {
    dimension: 'Onboarding Risk',
    legacyErp: '6–18 month rollouts with heavy disruption to active operations',
    fieldApps: 'Requires immediate team migration and live connector credentials',
    looseEndsOs: 'Browser-local /check, live /demo sandbox, read-only evaluation first',
  },
]

export interface CommercialTier {
  id: string
  eyebrow: string
  name: string
  price: string
  subPrice: string
  summary: string
  highlights: readonly string[]
  featured: boolean
}

export const COMMERCIAL_TIERS: readonly CommercialTier[] = [
  {
    id: 'core',
    eyebrow: 'Flagship Platform',
    name: 'Loose Ends OS Core',
    price: '$199/mo',
    subPrice: 'Flat, unlimited seats · $999/yr Founding 10',
    summary:
      'Complete single-database operations OS covering field capture, purchasing, inventory control, quoting, job costing, CRM, portals, and invoicing.',
    highlights: [
      'Unlimited field, warehouse, and office users',
      'Autonomy Dial, dollar caps, and 1-Click Undo ledger',
      'Zero per-seat licensing creep as headcount grows',
    ],
    featured: true,
  },
  {
    id: 'cpa',
    eyebrow: 'Partner Program',
    name: 'CPA & Bookkeeping Partner',
    price: '$499/mo',
    subPrice: 'Multi-client review queue',
    summary:
      'Built for accounting and bookkeeping firms overseeing trades and small industrial clients with clean exception oversight and zero autonomous ledger writes.',
    highlights: [
      'Centralized review queue across multiple client books',
      'Read-only CSV exception surfacing and audit trail',
      'Human-approval guardrails before any external write',
    ],
    featured: false,
  },
  {
    id: 'audit',
    eyebrow: 'Fixed-Scope Entry',
    name: 'Operational Audit & First Fix',
    price: '$750–$1,500',
    subPrice: 'Fixed fee · Optional $1,000/mo ops retainer',
    summary:
      'Hands-on mapping of manual handoffs, close delays, and billing gaps across existing workflows, followed by shipping your first agreed operational fix.',
    highlights: [
      'Grounded in SAP, IFS, Sage 100, Zoho Books, & QuickBooks',
      'Plain-English bottleneck map from read-only exports',
      'Optional $1,000/mo ongoing operations retainer',
    ],
    featured: false,
  },
  {
    id: 'web',
    eyebrow: 'Custom Engineering',
    name: 'Custom Web & Client Portals',
    price: '$2,500–$4,500',
    subPrice: '$2,500 wholesale agency white-label',
    summary:
      'High-speed, mobile-first websites, product configurators, and scoped client portals engineered directly for lead capture and operational handoffs.',
    highlights: [
      'Production TypeScript/React architecture & mobile QA',
      'Token-scoped portals and lead-capture integration',
      'Fixed-scope white-label option for partner agencies',
    ],
    featured: false,
  },
  {
    id: 'eval',
    eyebrow: 'Zero-Risk Start',
    name: 'Self-Serve Evaluation',
    price: '$0',
    subPrice: '/demo & /check · Optional $249 48-hr sweep',
    summary:
      'Inspect workflows and run browser-local diagnostic checks before sharing any live systems. Add a fixed 48-hour CSV sweep whenever ready.',
    highlights: [
      'Interactive /demo workspace with zero signup wall',
      '100% browser-local /check (zero server uploads)',
      'Optional $249 48-hr CSV cash & close sweep',
    ],
    featured: false,
  },
]

export interface SurfaceLaunchItem {
  path: string
  title: string
  subtitle: string
  kind: 'spa' | 'external-path'
  tag: string
}

export const SURFACE_LAUNCHPAD_ITEMS: readonly SurfaceLaunchItem[] = [
  {
    path: '/',
    title: 'Main Platform Home',
    subtitle: 'Public product story, transparent pricing, and platform overview.',
    kind: 'spa',
    tag: 'Live Site',
  },
  {
    path: '/demo',
    title: 'Full OS Sandbox',
    subtitle: 'Interactive multi-module workspace preloaded with sample data.',
    kind: 'spa',
    tag: 'Interactive',
  },
  {
    path: '/cockpit-demo',
    title: 'Operational Cockpit Demo',
    subtitle: 'Order-to-cash cockpit with trade shop and agency adapters.',
    kind: 'spa',
    tag: 'Interactive',
  },
  {
    path: '/check',
    title: 'Browser-Local CSV Check',
    subtitle: 'Zero-upload local CSV diagnostic running entirely in browser memory.',
    kind: 'spa',
    tag: 'Read-Only',
  },
  {
    path: '/work',
    title: 'Live Engineering Showcase',
    subtitle: 'Shipped client builds, interactive tooling, and capabilities.',
    kind: 'spa',
    tag: 'Portfolio',
  },
  {
    path: '/.well-known/mcp',
    title: 'Public Read-Only MCP',
    subtitle: 'Live JSON-RPC 2.0 endpoint exposing structured capabilities & pricing.',
    kind: 'external-path',
    tag: 'JSON-RPC',
  },
  {
    path: '/llms.txt',
    title: 'Machine-Readable Spec',
    subtitle: 'Canonical plain-text platform overview and verified live links.',
    kind: 'external-path',
    tag: 'Plain Text',
  },
  {
    path: '/security',
    title: 'Security & Architecture',
    subtitle: 'Data-handling guarantees, read-only posture, and infrastructure safeguards.',
    kind: 'spa',
    tag: 'Trust',
  },
]

export const FOUNDER_CONTACT = {
  brand: 'Loose Ends OS',
  name: 'Justin Cooper',
  location: 'Parkersburg, WV',
  phoneDisplay: '(304) 483-2253',
  phoneHref: 'tel:+13044832253',
  email: 'justin@looseendsos.app',
  emailHref: 'mailto:justin@looseendsos.app',
  systemsExperience: ['SAP', 'IFS', 'Sage 100', 'Zoho Books', 'QuickBooks'],
} as const
