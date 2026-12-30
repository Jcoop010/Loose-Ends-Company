import type { CockpitAdapter } from './types'

export const sampleAgencyAdapter: CockpitAdapter = {
  config: {
    id: 'agency',
    toggleLabel: 'Agency (14 Clients)',
    workspaceName: 'Northstar Growth Studio',
    industryBadge: '14-Client Marketing & SEO Agency',
    subtitle: 'Active monthly retainers · 6 strategists & contractors · Read-only sample',
    autoCapDailyUsd: 5000,
    seatFeeLabel: '$0 PER-SEAT FEES',
    defaultAutonomyMode: 'one-tap',
    autonomyNotes: {
      manual:
        'Visibility only. Tracks approvals and retainer aging while account leads handle every client touchpoint.',
      'one-tap':
        '1-Tap Approve releases approved retainers, add-on invoices, and Client Pulse links with instant 1-Click Undo.',
      'full-auto':
        'Automates payment reminders and portal status refreshes up to $5,000/day while holding custom scope charges.',
    },
    dataSources: [
      {
        id: 'csv-readonly',
        label: 'CSV Read-Only',
        detail: 'Scope & deliverable tracker export · zero passwords',
        status: 'read-only',
      },
      {
        id: 'stripe',
        label: 'Stripe',
        detail: 'Retainer invoice & ACH settlement check',
        status: 'connected',
      },
      {
        id: 'sheets',
        label: 'Sheets',
        detail: '14-client approval & renewal calendar',
        status: 'read-only',
      },
      {
        id: 'webhook-ready',
        label: 'Webhook-Ready',
        detail: 'Ready for client form & payment webhook feeds',
        status: 'ready',
      },
    ],
  },
  kpis: {
    monthlyCashCollectedUsd: 31500,
    monthlyCashTargetUsd: 40000,
    recoveredThisWeekUsd: 4200,
    atRiskLeakUsd: 7850,
    cashPeriodLabel: 'Monthly Retainers Collected',
    openExceptionsCount: 3,
  },
  funnel: {
    title: 'Retainer & Delivery Funnel',
    subtitle: 'Live monthly cycle across 14 active SEO and paid-media accounts',
    stages: [
      {
        id: 'active-retainers',
        label: 'Active Retainers',
        count: 14,
        valueUsd: 40000,
        conversionLabel: '100% baseline',
        tone: 'cyan',
      },
      {
        id: 'deliverables-staged',
        label: 'Deliverables Staged',
        count: 14,
        valueUsd: 40000,
        conversionLabel: '100% scoped',
        tone: 'cyan',
      },
      {
        id: 'client-approvals',
        label: 'Client Approvals',
        count: 11,
        valueUsd: 34250,
        conversionLabel: '79% signed',
        tone: 'orange',
        isBottleneck: true,
      },
      {
        id: 'retainers-paid',
        label: 'Retainers Paid',
        count: 10,
        valueUsd: 31500,
        conversionLabel: '79% collected',
        tone: 'emerald',
      },
    ],
  },
  pendingActions: [
    {
      id: 'agy-act-1',
      idempotencyKey: 'idem_agy_hdg_ret09',
      title: 'Release & Bill Q3 SEO Sprint — Harbor Dental Group',
      summary:
        'Content batch and technical fixes are marked complete in Sheets, waiting on one final sign-off before releasing the monthly retainer invoice.',
      dollarImpactUsd: 3500,
      source: 'Sheets Read-Only · Retainers',
      category: 'Pending Approval',
      executionDetail: 'Marked sprint signed and queued Harbor Dental retainer invoice ($3,500).',
      undoDetail: 'Returned Harbor Dental sprint to pending client approval.',
    },
    {
      id: 'agy-act-2',
      idempotencyKey: 'idem_agy_krc_add04',
      title: 'Invoice Approved Landing Page Add-On — Keystone Roofing',
      summary:
        'Client approved extra storm-season conversion page over email 6 days ago, but the $2,750 add-on never hit the billing export.',
      dollarImpactUsd: 2750,
      source: 'CSV Export · Scope Tracker',
      category: 'Scope Add-On',
      executionDetail: 'Created add-on invoice draft KRC-ADD04 and linked deliverable proof.',
      undoDetail: 'Reversed draft KRC-ADD04 back to unbilled scope tracker.',
    },
    {
      id: 'agy-act-3',
      idempotencyKey: 'idem_agy_sms_inv882',
      title: 'Send Revocable Client Pulse & Stripe Link — Summit MedSpa',
      summary:
        'Invoice #882 is 8 days past due. Bundle the monthly KPI snapshot inside a scoped read-only Pulse link next to the pay button.',
      dollarImpactUsd: 1600,
      source: 'Stripe Read-Only · Inv #882',
      category: 'Overdue Retainer',
      executionDetail: 'Generated revocable Pulse link and staged Stripe reminder for Summit MedSpa.',
      undoDetail: 'Revoked staged Pulse reminder and reset invoice #882 queue state.',
    },
  ],
  auditLedger: [
    {
      id: 'agy-base-1',
      timestamp: '08:15 AM',
      idempotencyKey: 'idem_agy_sht_0815',
      title: 'Sheets Retainer Export Synced',
      detail: 'Imported 14 active retainers ($40,000 target) and flagged 3 pending client approvals.',
      dollarImpactUsd: 0,
      status: 'baseline',
      actor: 'Read-Only Importer',
    },
    {
      id: 'agy-base-2',
      timestamp: '08:50 AM',
      idempotencyKey: 'idem_agy_str_0850',
      title: 'Stripe Retainer Status Verified',
      detail: 'Confirmed 10 cleared monthly retainers ($31,500) with zero per-seat tool fees.',
      dollarImpactUsd: 31500,
      status: 'baseline',
      actor: 'Stripe Connector (Sample)',
    },
  ],
  a2uiResponses: [
    {
      chipId: 'leaks',
      chipLabel: 'Where are we leaking cash?',
      keywords: ['leak', 'cash', 'retainer', 'scope', 'approval', 'where', 'gap', 'money'],
      summaryText:
        'Across 14 active retainers, $7,850 is held up by three missed handoffs—not churn. Clearing Harbor Dental and Keystone recovers 80% of it.',
      card: {
        kind: 'leak-breakdown',
        title: 'Retainer & Scope Leak Breakdown',
        subtitle: 'Read-only cross-check of Sheets tracker vs. Stripe status',
        totalLeakUsd: 7850,
        items: [
          {
            label: 'Pending Approval — Harbor Dental',
            amountUsd: 3500,
            pct: 45,
            tone: 'orange',
          },
          {
            label: 'Unbilled Add-On — Keystone Roofing',
            amountUsd: 2750,
            pct: 35,
            tone: 'cyan',
          },
          {
            label: 'Overdue Retainer — Summit MedSpa',
            amountUsd: 1600,
            pct: 20,
            tone: 'amber',
          },
        ],
        recommendation:
          'Release Harbor Dental ($3,500) to push monthly retainers collected from $31,500 to $35,000 (88% of $40K goal).',
      },
    },
    {
      chipId: 'followup',
      chipLabel: 'Draft overdue follow-up',
      keywords: ['draft', 'followup', 'follow-up', 'overdue', 'email', 'sms', 'message', 'remind'],
      summaryText:
        'Drafted a friendly status-first nudge for Summit MedSpa that pairs their deliverables summary with the open Invoice #882 link.',
      card: {
        kind: 'followup-draft',
        title: 'Overdue Retainer Follow-Up Draft',
        recipient: 'billing@summitmedspa.example',
        subject: 'Monthly KPI Pulse + Open Invoice #882 ($1,600)',
        channel: 'Email Draft · Human Approval Required',
        body: 'Hi Summit MedSpa team,\n\nThis month’s search pages and local listing updates are live. You can inspect everything in your private read-only Pulse link anytime—no password required.\n\nFriendly note that Invoice #882 ($1,600) is showing 8 days open. Let me know if you want to settle via the Stripe ACH link inside the Pulse card or need a refreshed PDF.\n\nBest,\nNorthstar Growth Studio',
        dollarImpactUsd: 1600,
        guardNote: 'Draft only. Nothing goes to your client until you copy or approve it.',
      },
    },
    {
      chipId: 'pulse',
      chipLabel: 'Preview Client Pulse link',
      keywords: ['pulse', 'link', 'portal', 'client', 'revoke', 'share', 'status', 'readonly'],
      summaryText:
        'Client Pulse gives each retainer client a clean, revocable link to deliverables, approvals, and invoices—without exposing your internal workspace.',
      card: {
        kind: 'client-pulse',
        title: 'Client Pulse Read-Only Portal Preview',
        clientName: 'Harbor Dental Group',
        pulsePath: '/client/pulse/agy-harbor-9c4e',
        tokenMask: 'tok_ro_9c4e••••3b07',
        expiresLabel: 'Expires in 14 days · Revocable in 1 click',
        metrics: [
          { label: 'Retainer', value: '$3,500/mo' },
          { label: 'Deliverables', value: '8/8 Staged' },
          { label: 'Client Sign-Off', value: 'Pending' },
        ],
        revocable: true,
        summaryNote: 'Zero client logins required. Revoking the link cuts access immediately.',
      },
    },
  ],
}
