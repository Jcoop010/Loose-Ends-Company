import { sampleAgencyAdapter } from './sampleAgencyAdapter'
import { sampleTradeAdapter } from './sampleTradeAdapter'
import type { A2UIPromptResponse, AdapterId, CockpitAdapter } from './types'

export const ADAPTER_ORDER: readonly AdapterId[] = ['trade-shop', 'agency']

export const COCKPIT_ADAPTERS: Record<AdapterId, CockpitAdapter> = {
  'trade-shop': sampleTradeAdapter,
  agency: sampleAgencyAdapter,
}

export function resolveA2UIResponse(
  adapter: CockpitAdapter,
  rawQuery: string,
): A2UIPromptResponse {
  const normalized = rawQuery.trim().toLowerCase()
  const fallback = adapter.a2uiResponses[0]

  if (!normalized) {
    return fallback
  }

  for (const candidate of adapter.a2uiResponses) {
    if (candidate.keywords.some((kw) => normalized.includes(kw))) {
      return candidate
    }
  }

  return {
    ...fallback,
    summaryText: `Showing the latest read-only sample snapshot for "${rawQuery.trim()}". Use the quick chips above to draft a follow-up or preview a revocable Client Pulse link.`,
  }
}

export type {
  A2UICardPayload,
  A2UIClientPulseCard,
  A2UIFollowupDraftCard,
  A2UILeakBreakdownCard,
  A2UIPromptResponse,
  AdapterId,
  AuditLedgerEntry,
  AutonomyMode,
  CockpitAdapter,
  CockpitConfig,
  CockpitFunnel,
  CockpitKpis,
  DataSourcePill,
  FunnelStage,
  LeakBreakdownItem,
  PendingAction,
} from './types'
