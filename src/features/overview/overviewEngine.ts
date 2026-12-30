/**
 * Pure domain logic for the /overview interactive executive briefing.
 * Zero DOM dependencies so tests can import and verify every calculation directly.
 * All currency math uses integer cents.
 */

// ---------------------------------------------------------------------------
// Module A — Snap & Route Field Capture Simulator
// ---------------------------------------------------------------------------

export interface PackingSlipLineItem {
  sku: string
  name: string
  qtyReceived: number
  unitCostCents: number
  lineTotalCents: number
}

export interface InventorySkuRecord {
  sku: string
  name: string
  bin: string
  onHand: number
  unitCostCents: number
}

export interface JobCostRecord {
  jobId: string
  jobName: string
  budgetCents: number
  postedMaterialCents: number
  laborCommittedCents: number
}

export interface SnapRouteState {
  captured: boolean
  captureTimestamp: string | null
  vendor: string
  poNumber: string
  lineItems: PackingSlipLineItem[]
  inventory: InventorySkuRecord[]
  activeJob: JobCostRecord
  lastReceiptTotalCents: number
  ledgerLog: string[]
}

const SAMPLE_VENDOR = 'Atlas Mechanical Supply'
const SAMPLE_PO_NUMBER = 'PO-4821'

const INITIAL_LINE_ITEMS: readonly PackingSlipLineItem[] = [
  {
    sku: 'VAL-200-FS',
    name: '2" Forged Steel Ball Valve',
    qtyReceived: 4,
    unitCostCents: 14250,
    lineTotalCents: 57000,
  },
  {
    sku: 'NIP-80-KIT',
    name: 'Schedule 80 Pipe Nipple Kit',
    qtyReceived: 12,
    unitCostCents: 1875,
    lineTotalCents: 22500,
  },
  {
    sku: 'GSK-HT-SET',
    name: 'High-Temp Flange Gasket Set',
    qtyReceived: 6,
    unitCostCents: 3400,
    lineTotalCents: 20400,
  },
]

const INITIAL_INVENTORY: readonly InventorySkuRecord[] = [
  {
    sku: 'VAL-200-FS',
    name: '2" Forged Steel Ball Valve',
    bin: 'A-04',
    onHand: 6,
    unitCostCents: 14250,
  },
  {
    sku: 'NIP-80-KIT',
    name: 'Schedule 80 Pipe Nipple Kit',
    bin: 'B-12',
    onHand: 14,
    unitCostCents: 1875,
  },
  {
    sku: 'GSK-HT-SET',
    name: 'High-Temp Flange Gasket Set',
    bin: 'B-19',
    onHand: 9,
    unitCostCents: 3400,
  },
]

const INITIAL_JOB: JobCostRecord = {
  jobId: 'JOB-2048',
  jobName: 'Boiler Room Piping Retrofit',
  budgetCents: 2450000,
  postedMaterialCents: 842000,
  laborCommittedCents: 915000,
}

export function formatExactCents(
  amountCents: number | null | undefined,
  currency = 'USD',
): string {
  const safeCents = typeof amountCents === 'number' && Number.isFinite(amountCents) ? amountCents : 0
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeCents / 100)
}

export function createInitialSnapRouteState(): SnapRouteState {
  return {
    captured: false,
    captureTimestamp: null,
    vendor: SAMPLE_VENDOR,
    poNumber: SAMPLE_PO_NUMBER,
    lineItems: INITIAL_LINE_ITEMS.map(item => ({ ...item })),
    inventory: INITIAL_INVENTORY.map(record => ({ ...record })),
    activeJob: { ...INITIAL_JOB },
    lastReceiptTotalCents: 0,
    ledgerLog: [
      `Waiting for field capture on ${SAMPLE_PO_NUMBER} (${SAMPLE_VENDOR}).`,
    ],
  }
}

export function capturePackingSlip(
  state: SnapRouteState,
  timestamp = new Date().toISOString(),
): SnapRouteState {
  if (state.captured) {
    return state
  }

  const receivedBySku = new Map<string, PackingSlipLineItem>()
  let receiptTotalCents = 0
  for (const item of state.lineItems) {
    receivedBySku.set(item.sku, item)
    receiptTotalCents += item.qtyReceived * item.unitCostCents
  }

  const nextInventory = state.inventory.map(record => {
    const matched = receivedBySku.get(record.sku)
    if (!matched) return { ...record }
    return {
      ...record,
      onHand: record.onHand + matched.qtyReceived,
    }
  })

  const nextJob: JobCostRecord = {
    ...state.activeJob,
    postedMaterialCents: state.activeJob.postedMaterialCents + receiptTotalCents,
  }

  const totalFormatted = formatExactCents(receiptTotalCents)
  const nextLog = [
    `[${timestamp}] Posted ${totalFormatted} material cost to ${nextJob.jobId} (${nextJob.jobName}).`,
    `[${timestamp}] Incremented ${state.lineItems.length} inventory SKU records in PostgreSQL.`,
    `[${timestamp}] Parsed ${state.vendor} packing slip (${state.poNumber}) — 3 line items verified.`,
  ]

  return {
    ...state,
    captured: true,
    captureTimestamp: timestamp,
    inventory: nextInventory,
    activeJob: nextJob,
    lastReceiptTotalCents: receiptTotalCents,
    ledgerLog: nextLog,
  }
}

export function resetSnapRouteState(): SnapRouteState {
  return createInitialSnapRouteState()
}

// ---------------------------------------------------------------------------
// Module B — Controlled Autonomy & 1-Click Undo Simulator
// ---------------------------------------------------------------------------

export type AutonomyMode = 'manual' | 'one-tap' | 'full-auto'

export type ActionCategory = 'invoice' | 'followup' | 'purchase-order'

export type ExecutionOutcome =
  | 'staged_manual'
  | 'approved_one_tap'
  | 'auto_executed'
  | 'held_over_cap'

export interface QueuedOpsAction {
  id: string
  idempotencyKey: string
  label: string
  category: ActionCategory
  amountCents: number
  counterparty: string
  summary: string
}

export interface ImmutableLedgerEntry {
  entryId: string
  actionId: string
  idempotencyKey: string
  timestamp: string
  mode: AutonomyMode
  capCents: number
  amountCents: number
  label: string
  counterparty: string
  capStatus: 'within_cap' | 'exceeds_cap'
  executionOutcome: ExecutionOutcome
  status: 'committed' | 'rolled_back'
  rolledBackAt: string | null
}

export interface AutonomyState {
  mode: AutonomyMode
  capDollars: number
  queuedActions: QueuedOpsAction[]
  ledger: ImmutableLedgerEntry[]
  committedTotalCents: number
}

export const MIN_AUTONOMY_CAP_DOLLARS = 250
export const MAX_AUTONOMY_CAP_DOLLARS = 5000
export const DEFAULT_AUTONOMY_CAP_DOLLARS = 2500

const INITIAL_QUEUED_ACTIONS: readonly QueuedOpsAction[] = [
  {
    id: 'act-inv-1850',
    idempotencyKey: 'idem-inv-4092-v1',
    label: 'Issue approved invoice (INV-4092)',
    category: 'invoice',
    amountCents: 185000,
    counterparty: 'Ridgeline Industrial Services',
    summary: 'Completed valve manifold installation; work order signed on site.',
  },
  {
    id: 'act-fup-640',
    idempotencyKey: 'idem-fup-3988-v1',
    label: 'Stage consent-gated AR follow-up (INV-3988)',
    category: 'followup',
    amountCents: 64000,
    counterparty: 'Valley Fabrication LLC',
    summary: '19 days past due; respectful payment reminder awaiting policy gate.',
  },
  {
    id: 'act-po-3400',
    idempotencyKey: 'idem-po-4839-v1',
    label: 'Release verified vendor PO (PO-4839)',
    category: 'purchase-order',
    amountCents: 340000,
    counterparty: 'Atlas Mechanical Supply',
    summary: 'Restock assembly valves and gaskets mapped directly to JOB-2051.',
  },
]

const ACTIONS_BY_ID = new Map<string, QueuedOpsAction>(
  INITIAL_QUEUED_ACTIONS.map(action => [action.id, action]),
)

export function clampAutonomyCap(dollars: number): number {
  if (!Number.isFinite(dollars)) return DEFAULT_AUTONOMY_CAP_DOLLARS
  return Math.min(
    MAX_AUTONOMY_CAP_DOLLARS,
    Math.max(MIN_AUTONOMY_CAP_DOLLARS, Math.round(dollars)),
  )
}

export function createInitialAutonomyState(): AutonomyState {
  return {
    mode: 'one-tap',
    capDollars: DEFAULT_AUTONOMY_CAP_DOLLARS,
    queuedActions: INITIAL_QUEUED_ACTIONS.map(action => ({ ...action })),
    ledger: [],
    committedTotalCents: 0,
  }
}

export function isOutcomeCommitted(outcome: ExecutionOutcome): boolean {
  return outcome === 'approved_one_tap' || outcome === 'auto_executed'
}

export function runQueuedAction(
  state: AutonomyState,
  actionId: string,
  timestamp = new Date().toISOString(),
): AutonomyState {
  const action = state.queuedActions.find(item => item.id === actionId)
  if (!action) {
    return state
  }

  const safeCapDollars = clampAutonomyCap(state.capDollars)
  const capCents = safeCapDollars * 100
  const capStatus: 'within_cap' | 'exceeds_cap' =
    action.amountCents <= capCents ? 'within_cap' : 'exceeds_cap'

  let executionOutcome: ExecutionOutcome
  if (state.mode === 'manual') {
    executionOutcome = 'staged_manual'
  } else if (state.mode === 'one-tap') {
    executionOutcome = 'approved_one_tap'
  } else {
    executionOutcome = capStatus === 'within_cap' ? 'auto_executed' : 'held_over_cap'
  }

  const entryNumber = state.ledger.length + 1
  const entry: ImmutableLedgerEntry = {
    entryId: `led-${String(entryNumber).padStart(3, '0')}-${action.id}`,
    actionId: action.id,
    idempotencyKey: action.idempotencyKey,
    timestamp,
    mode: state.mode,
    capCents,
    amountCents: action.amountCents,
    label: action.label,
    counterparty: action.counterparty,
    capStatus,
    executionOutcome,
    status: 'committed',
    rolledBackAt: null,
  }

  const nextCommittedTotalCents = isOutcomeCommitted(executionOutcome)
    ? state.committedTotalCents + action.amountCents
    : state.committedTotalCents

  return {
    ...state,
    capDollars: safeCapDollars,
    queuedActions: state.queuedActions.filter(item => item.id !== actionId),
    ledger: [entry, ...state.ledger],
    committedTotalCents: nextCommittedTotalCents,
  }
}

export function undoLedgerEntry(
  state: AutonomyState,
  entryId: string,
  rollbackTimestamp = new Date().toISOString(),
): AutonomyState {
  const target = state.ledger.find(entry => entry.entryId === entryId)
  if (!target || target.status === 'rolled_back') {
    return state
  }

  const nextLedger = state.ledger.map(entry =>
    entry.entryId === entryId
      ? {
          ...entry,
          status: 'rolled_back' as const,
          rolledBackAt: rollbackTimestamp,
        }
      : entry,
  )

  const originalAction = ACTIONS_BY_ID.get(target.actionId)
  const alreadyQueued = state.queuedActions.some(item => item.id === target.actionId)
  const nextQueuedActions =
    originalAction && !alreadyQueued
      ? [{ ...originalAction }, ...state.queuedActions]
      : state.queuedActions

  const nextCommittedTotalCents = isOutcomeCommitted(target.executionOutcome)
    ? Math.max(0, state.committedTotalCents - target.amountCents)
    : state.committedTotalCents

  return {
    ...state,
    queuedActions: nextQueuedActions,
    ledger: nextLedger,
    committedTotalCents: nextCommittedTotalCents,
  }
}

export function resetAutonomyState(): AutonomyState {
  return createInitialAutonomyState()
}

// ---------------------------------------------------------------------------
// Module C — Flat-Rate Licensing vs. Per-Seat TCO Calculator
// ---------------------------------------------------------------------------

export const MIN_TEAM_USERS = 3
export const MAX_TEAM_USERS = 50
export const DEFAULT_TEAM_USERS = 12
export const BENCHMARK_PER_SEAT_MONTHLY_USD = 180
export const LOOSE_ENDS_CORE_MONTHLY_USD = 199
export const LOOSE_ENDS_CORE_ANNUAL_USD = 2388
export const LOOSE_ENDS_FOUNDING_ANNUAL_USD = 999

export interface TcoComparison {
  teamSize: number
  benchmarkMonthlyUsd: number
  benchmarkAnnualUsd: number
  coreMonthlyUsd: number
  coreAnnualUsd: number
  foundingAnnualUsd: number
  annualSavingsVsCoreUsd: number
  annualSavingsVsFoundingUsd: number
  effectivePerSeatMonthlyUsd: number
}

export function calculateTcoComparison(teamSizeInput: number): TcoComparison {
  const safeTeamSize = Number.isFinite(teamSizeInput)
    ? Math.min(MAX_TEAM_USERS, Math.max(MIN_TEAM_USERS, Math.round(teamSizeInput)))
    : DEFAULT_TEAM_USERS

  const benchmarkMonthlyUsd = safeTeamSize * BENCHMARK_PER_SEAT_MONTHLY_USD
  const benchmarkAnnualUsd = benchmarkMonthlyUsd * 12
  const annualSavingsVsCoreUsd = benchmarkAnnualUsd - LOOSE_ENDS_CORE_ANNUAL_USD
  const annualSavingsVsFoundingUsd = benchmarkAnnualUsd - LOOSE_ENDS_FOUNDING_ANNUAL_USD
  const effectivePerSeatMonthlyUsd =
    Math.round((LOOSE_ENDS_CORE_MONTHLY_USD / safeTeamSize) * 100) / 100

  return {
    teamSize: safeTeamSize,
    benchmarkMonthlyUsd,
    benchmarkAnnualUsd,
    coreMonthlyUsd: LOOSE_ENDS_CORE_MONTHLY_USD,
    coreAnnualUsd: LOOSE_ENDS_CORE_ANNUAL_USD,
    foundingAnnualUsd: LOOSE_ENDS_FOUNDING_ANNUAL_USD,
    annualSavingsVsCoreUsd,
    annualSavingsVsFoundingUsd,
    effectivePerSeatMonthlyUsd,
  }
}

// ---------------------------------------------------------------------------
// Act 3 — Live MCP JSON-RPC 2.0 Payload Builder
// ---------------------------------------------------------------------------

export const MCP_ENDPOINT_PATH = '/.well-known/mcp'

export type McpConsoleAction = 'tools/list' | 'get_services_and_pricing'

export interface McpJsonRpcRequest {
  jsonrpc: '2.0'
  id: number
  method: 'tools/list' | 'tools/call'
  params?: {
    name: 'get_services_and_pricing'
    arguments: Record<string, never>
  }
}

export function buildMcpRpcPayload(action: McpConsoleAction, id = 1): McpJsonRpcRequest {
  if (action === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      method: 'tools/list',
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    method: 'tools/call',
    params: {
      name: 'get_services_and_pricing',
      arguments: {},
    },
  }
}
