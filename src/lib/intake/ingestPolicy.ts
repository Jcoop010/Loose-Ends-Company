export type IngestRouteMode = 'shadow' | 'staged' | 'live'

export type IngestDialMode = 'observe' | 'manual' | 'draft_and_approve' | 'approve_1tap' | 'full_auto'

export interface IngestRouteDecision {
  requested_mode: IngestRouteMode
  routed_mode: IngestRouteMode
  route_reason: string
  books_posted: false
  live_authorized: boolean
  ledger_status: 'executed' | 'pending_approval'
  autonomy_mode: 'manual' | 'approve_1tap' | 'full_auto'
}

export function resolveIngestRoute(input: {
  requestedMode: IngestRouteMode
  dial: IngestDialMode
  impactCents: number
  dollarCapCents: number
}): IngestRouteDecision {
  const cap = Math.max(0, Math.trunc(input.dollarCapCents))
  const impact = Math.max(0, Math.trunc(input.impactCents))
  if (input.requestedMode === 'shadow') {
    return decision('shadow', 'shadow', 'Shadow was requested. Live books are not changed.', false, 'executed', 'manual')
  }
  if (input.requestedMode === 'staged') {
    return decision('staged', 'staged', 'Staged intake waits for an owner to post it.', false, 'pending_approval', 'approve_1tap')
  }
  if (input.dial === 'observe') {
    return decision('live', 'shadow', 'Autonomy Dial is observe, so the live request was held in Shadow.', false, 'executed', 'manual')
  }
  if (input.dial === 'manual' || input.dial === 'draft_and_approve' || input.dial === 'approve_1tap') {
    return decision('live', 'staged', 'Autonomy Dial requires approval before a live write.', false, 'pending_approval', 'approve_1tap')
  }
  if (impact > cap) {
    return decision(
      'live',
      'staged',
      `Impact of ${impact} cents exceeds the ${cap} cent live dollar cap.`,
      false,
      'pending_approval',
      'approve_1tap',
    )
  }
  return decision(
    'live',
    'live',
    'Full auto is on and the impact is within the dollar cap. The batch is live-authorized for the owner to post.',
    true,
    'executed',
    'full_auto',
  )
}

function decision(
  requested: IngestRouteMode,
  routed: IngestRouteMode,
  reason: string,
  liveAuthorized: boolean,
  ledgerStatus: 'executed' | 'pending_approval',
  autonomy: 'manual' | 'approve_1tap' | 'full_auto',
): IngestRouteDecision {
  return {
    requested_mode: requested,
    routed_mode: routed,
    route_reason: reason,
    books_posted: false,
    live_authorized: liveAuthorized,
    ledger_status: ledgerStatus,
    autonomy_mode: autonomy,
  }
}
