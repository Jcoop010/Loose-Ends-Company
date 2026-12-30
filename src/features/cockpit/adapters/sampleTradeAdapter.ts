import type { CockpitAdapter } from './types'

export const sampleTradeAdapter: CockpitAdapter = {
  config: {
    id: 'trade-shop',
    toggleLabel: 'Trade Shop ($2.4M)',
    workspaceName: 'Mid-Valley Commercial Mechanical',
    industryBadge: '$2.4M Commercial Trade Shop',
    subtitle: 'HVAC & mechanical service crew · 11 field techs · Read-only CSV sample',
    autoCapDailyUsd: 5000,
    seatFeeLabel: '$0 PER-SEAT FEES',
    defaultAutonomyMode: 'one-tap',
    autonomyNotes: {
      manual:
        'Read-only monitoring. Flags exceptions only; team sends invoices and follow-ups manually.',
      'one-tap':
        'Queued fixes stop at 1-Tap Approve. Nothing emails or posts until a human signs off (1-Click Undo active).',
      'full-auto':
        'Pre-approved low-risk nudges run automatically up to the $5,000/day auto-cap. Larger amounts hold for review.',
    },
    dataSources: [
      {
        id: 'csv-readonly',
        label: 'CSV Read-Only',
        detail: 'Completed jobs & aging export · zero passwords',
        status: 'read-only',
      },
      {
        id: 'stripe',
        label: 'Stripe',
        detail: 'Payment link & payout verification',
        status: 'connected',
      },
      {
        id: 'sheets',
        label: 'Sheets',
        detail: 'Receiving log & PO match tab',
        status: 'read-only',
      },
      {
        id: 'webhook-ready',
        label: 'Webhook-Ready',
        detail: 'Drop-in read/write sync contract for future QBO integration',
        status: 'ready',
      },
    ],
  },
  kpis: {
    monthlyCashCollectedUsd: 48200,
    monthlyCashTargetUsd: 60000,
    recoveredThisWeekUsd: 6450,
    atRiskLeakUsd: 9740,
    cashPeriodLabel: 'Monthly Cash Collected',
    openExceptionsCount: 3,
  },
  funnel: {
    title: 'Order-to-Cash Funnel',
    subtitle: 'Current 30-day rolling snapshot from exported job and invoice sheets',
    stages: [
      {
        id: 'quotes-issued',
        label: 'Quotes Issued',
        count: 42,
        valueUsd: 186000,
        conversionLabel: '100% baseline',
        tone: 'cyan',
      },
      {
        id: 'jobs-completed',
        label: 'Jobs Completed',
        count: 31,
        valueUsd: 112400,
        conversionLabel: '60% of baseline',
        tone: 'cyan',
      },
      {
        id: 'invoiced',
        label: 'Invoiced',
        count: 26,
        valueUsd: 68900,
        conversionLabel: '37% of baseline',
        tone: 'orange',
        isBottleneck: true,
      },
      {
        id: 'cash-collected',
        label: 'Cash Collected',
        count: 21,
        valueUsd: 48200,
        conversionLabel: '26% collected',
        tone: 'emerald',
      },
    ],
  },
  pendingActions: [
    {
      id: 'trd-act-1',
      idempotencyKey: 'idem_trd_wo4819_inv',
      title: 'Bill Completed RTU Retrofit — Oakridge Plaza',
      summary:
        'Work order #4819 closed 9 days ago with signed tech completion photo, but no invoice line appears in the AR export.',
      dollarImpactUsd: 4850,
      source: 'CSV Read-Only · Completed Jobs',
      category: 'Unbilled Job',
      executionDetail: 'Queued invoice draft INV-4819 and Stripe pay link (sample execution).',
      undoDetail: 'Reversed draft INV-4819 and restored job to unbilled queue.',
    },
    {
      id: 'trd-act-2',
      idempotencyKey: 'idem_trd_qt1094_fup',
      title: 'Convert Stale Accepted Quote — Tri-State Logistics',
      summary:
        'Accepted condenser coil replacement quote #1094 has sat idle for 11 days without a deposit invoice or scheduling confirmation.',
      dollarImpactUsd: 3250,
      source: 'Quotes CSV · 11d Unbilled',
      category: 'Stale Quote',
      executionDetail: 'Staged deposit billing and courteous follow-up draft for Tri-State Logistics.',
      undoDetail: 'Cancelled staged quote conversion and cleared ledger reservation.',
    },
    {
      id: 'trd-act-3',
      idempotencyKey: 'idem_trd_po4418_crd',
      title: 'Flag Short-Shipped PO #4418 — Apex Supply House',
      summary:
        '3-way receiving sheet shows 4 VFD drives billed by vendor, 2 received at shop dock. Hold payment and request credit memo.',
      dollarImpactUsd: 1640,
      source: 'Sheets · Receiving 3-Way Match',
      category: 'Short-Shipped PO',
      executionDetail: 'Logged vendor credit claim on PO #4418 and paused duplicate payout.',
      undoDetail: 'Removed credit hold flag on PO #4418.',
    },
  ],
  auditLedger: [
    {
      id: 'trd-base-1',
      timestamp: '08:05 AM',
      idempotencyKey: 'idem_trd_snap_0805',
      title: 'CSV Read-Only Snapshot Loaded',
      detail: 'Parsed 42 quotes, 31 completed jobs, and 26 invoices locally with zero accounting passwords.',
      dollarImpactUsd: 0,
      status: 'baseline',
      actor: 'Read-Only Importer',
    },
    {
      id: 'trd-base-2',
      timestamp: '08:42 AM',
      idempotencyKey: 'idem_trd_str_0842',
      title: 'Stripe Payout Check Verified',
      detail: 'Matched 21 settled deposits ($48,200) against the monthly cash target of $60,000.',
      dollarImpactUsd: 48200,
      status: 'baseline',
      actor: 'Stripe Connector (Sample)',
    },
  ],
  a2uiResponses: [
    {
      chipId: 'leaks',
      chipLabel: 'Stalled Cash',
      keywords: ['leak', 'stalled', 'cash', 'unbilled', 'short', 'po', 'quote', 'where', 'gap', 'money'],
      summaryText:
        'Three read-only exceptions account for $9,740 in stalled cash across this week’s exports. Start with the closed Oakridge Plaza retrofit first.',
      card: {
        kind: 'leak-breakdown',
        title: 'Stalled Cash Breakdown — Sample Export',
        subtitle: 'Ranked by dollar impact and fastest billing path',
        totalLeakUsd: 9740,
        items: [
          {
            label: 'Unbilled Completed Job (WO #4819)',
            amountUsd: 4850,
            pct: 50,
            tone: 'orange',
          },
          {
            label: 'Stale Accepted Quote (#1094)',
            amountUsd: 3250,
            pct: 33,
            tone: 'cyan',
          },
          {
            label: 'Short-Shipped PO Credit (#4418)',
            amountUsd: 1640,
            pct: 17,
            tone: 'amber',
          },
        ],
        recommendation:
          'Approve WO #4819 first to move monthly cash from $48,200 to $53,050 (88% of target) inside your $5,000/day auto-cap.',
      },
    },
    {
      chipId: 'followup',
      chipLabel: 'Follow-Up Draft',
      keywords: ['draft', 'followup', 'follow-up', 'overdue', 'email', 'sms', 'message', 'remind'],
      summaryText:
        'Prepared a plain-English billing follow-up for Oakridge Plaza. Review and copy before sending—nothing sends without your approval.',
      card: {
        kind: 'followup-draft',
        title: 'Overdue Billing Follow-Up Draft',
        recipient: 'ap@oakridgeplaza.example (Facilities AP)',
        subject: 'Completed RTU Retrofit — Work Order #4819 ($4,850)',
        channel: 'Email Draft · Human Approval Required',
        body: 'Hi Oakridge Facilities team,\n\nOur crew wrapped up the RTU retrofit on Work Order #4819 with your signed completion sheet on file. I realized the invoice slipped past our Friday close batch.\n\nAttached is the itemized total for $4,850 along with a direct Stripe card/ACH link for quick settlement. Reply here if you need a PO reference updated before processing.\n\nThanks,\nMid-Valley Commercial Mechanical',
        dollarImpactUsd: 4850,
        guardNote: 'Draft only. Zero outbound emails or ledger writes leave the cockpit automatically.',
      },
    },
    {
      chipId: 'pulse',
      chipLabel: 'Client Portal',
      keywords: ['pulse', 'link', 'portal', 'client', 'revoke', 'share', 'status', 'readonly'],
      summaryText:
        'Share a revocable read-only status card with commercial property managers so they can view job closeout and pay open invoices without logins.',
      card: {
        kind: 'client-pulse',
        title: 'Client Pulse Read-Only Portal Preview',
        clientName: 'Oakridge Plaza Facilities',
        pulsePath: '/client/pulse/trd-oakridge-7a2f',
        tokenMask: 'tok_ro_7a2f••••9d14',
        expiresLabel: 'Expires in 14 days · Revocable anytime',
        metrics: [
          { label: 'Work Order', value: '#4819 Closed' },
          { label: 'Balance Due', value: '$4,850' },
          { label: 'Docs Attached', value: '3 Photos' },
        ],
        revocable: true,
        summaryNote: 'Read-only scope only. No access to shop pricing, payroll, or internal ledger.',
      },
    },
  ],
}
