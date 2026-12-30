export type AdapterId = 'trade-shop' | 'agency'

export type AutonomyMode = 'manual' | 'one-tap' | 'full-auto'

export interface DataSourcePill {
  id: string
  label: string
  detail: string
  status: 'read-only' | 'connected' | 'ready'
}

export interface CockpitConfig {
  id: AdapterId
  toggleLabel: string
  workspaceName: string
  industryBadge: string
  subtitle: string
  autoCapDailyUsd: number
  seatFeeLabel: string
  defaultAutonomyMode: AutonomyMode
  autonomyNotes: Record<AutonomyMode, string>
  dataSources: DataSourcePill[]
}

export interface CockpitKpis {
  monthlyCashCollectedUsd: number
  monthlyCashTargetUsd: number
  recoveredThisWeekUsd: number
  atRiskLeakUsd: number
  cashPeriodLabel: string
  openExceptionsCount: number
}

export interface FunnelStage {
  id: string
  label: string
  count: number
  valueUsd: number
  conversionLabel: string
  tone: 'cyan' | 'orange' | 'emerald'
  isBottleneck?: boolean
}

export interface CockpitFunnel {
  title: string
  subtitle: string
  stages: FunnelStage[]
}

export interface PendingAction {
  id: string
  idempotencyKey: string
  title: string
  summary: string
  dollarImpactUsd: number
  source: string
  category: string
  executionDetail: string
  undoDetail: string
}

export interface AuditLedgerEntry {
  id: string
  timestamp: string
  actionId?: string
  idempotencyKey: string
  title: string
  detail: string
  dollarImpactUsd: number
  status: 'executed' | 'baseline' | 'rolled_back'
  rolledBack?: boolean
  actor: string
}

export interface LeakBreakdownItem {
  label: string
  amountUsd: number
  pct: number
  tone: 'orange' | 'cyan' | 'amber'
}

export interface A2UILeakBreakdownCard {
  kind: 'leak-breakdown'
  title: string
  subtitle: string
  totalLeakUsd: number
  items: LeakBreakdownItem[]
  recommendation: string
}

export interface A2UIFollowupDraftCard {
  kind: 'followup-draft'
  title: string
  recipient: string
  subject: string
  channel: string
  body: string
  dollarImpactUsd: number
  guardNote: string
}

export interface A2UIClientPulseMetric {
  label: string
  value: string
}

export interface A2UIClientPulseCard {
  kind: 'client-pulse'
  title: string
  clientName: string
  pulsePath: string
  tokenMask: string
  expiresLabel: string
  metrics: A2UIClientPulseMetric[]
  revocable: true
  summaryNote: string
}

export type A2UICardPayload =
  | A2UILeakBreakdownCard
  | A2UIFollowupDraftCard
  | A2UIClientPulseCard

export interface A2UIPromptResponse {
  chipId: 'leaks' | 'followup' | 'pulse'
  chipLabel: string
  keywords: string[]
  summaryText: string
  card: A2UICardPayload
}

export interface CockpitAdapter {
  config: CockpitConfig
  kpis: CockpitKpis
  funnel: CockpitFunnel
  pendingActions: PendingAction[]
  auditLedger: AuditLedgerEntry[]
  a2uiResponses: A2UIPromptResponse[]
}
