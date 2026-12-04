import assert from 'node:assert/strict'
import { loadSrcModule, readSrc } from './helpers/load-src-module.mjs'

const wsId = '11111111-1111-4111-8111-111111111111'
const oppId = '22222222-2222-4222-8222-222222222222'
const custId = '33333333-3333-4333-8333-333333333333'

let latestConsentRows = [
  { id: 'consent-1', decision: 'revoked', evidence_reference: 'OPTIN-REF-2026' },
]
const insertedAudits = []
const invokedFunctions = []

const mockSupabase = {
  isSupabaseConfigured: true,
  assertSupabaseConfigured() {},
  supabase: {
    auth: {
      async getUser() {
        return { data: { user: { id: 'actor-uuid' } }, error: null }
      },
    },
    from(table) {
      if (table === 'customer_contact_consent_events') {
        const chain = {
          select() { return chain },
          eq() { return chain },
          order() { return chain },
          async limit() { return { data: latestConsentRows, error: null } },
        }
        return chain
      }
      if (table === 'audit_events') {
        return {
          insert(record) {
            insertedAudits.push(record)
            return {
              select() {
                return {
                  async single() {
                    return { data: { id: 'audit-row-1' }, error: null }
                  },
                }
              },
            }
          },
        }
      }
      throw new Error(`Unexpected table ${table}`)
    },
    functions: {
      async invoke(fnName, opts) {
        invokedFunctions.push({ fnName, body: opts.body })
        return {
          data: { queued: true, duplicate: false, delivery_enabled: false, status: 'not_sent' },
          error: null,
        }
      },
    },
  },
}

const edgeMod = loadSrcModule('src/lib/edgeFunctions.ts', {
  moduleOverrides: { 'src/lib/supabase.ts': mockSupabase },
})

// 1. Revoked consent strictly blocks approval before writing audit_events or invoking preflight
await assert.rejects(
  () =>
    edgeMod.approveAndEnqueueRecoveryDraft({
      workspaceId: wsId,
      opportunityId: oppId,
      customerId: custId,
      channel: 'sms',
      consentEvidenceReference: 'OPTIN-REF-2026',
      message: 'Checking in on your estimate.',
    }),
  /missing, mismatched, or revoked/,
)
assert.equal(insertedAudits.length, 0)
assert.equal(invokedFunctions.length, 0)

// 2. Granted consent with matching evidence writes audit_events (`not_sent`) and invokes preflight
latestConsentRows = [
  { id: 'consent-2', decision: 'granted', evidence_reference: 'OPTIN-REF-2026' },
]

const res = await edgeMod.approveAndEnqueueRecoveryDraft({
  workspaceId: wsId,
  opportunityId: oppId,
  customerId: custId,
  channel: 'sms',
  consentEvidenceReference: 'OPTIN-REF-2026',
  message: 'Checking in on your estimate.',
})

assert.equal(res.queued, true)
assert.equal(res.deliveryEnabled, false)
assert.equal(insertedAudits.length, 1)
assert.equal(insertedAudits[0].action, 'recovery_draft_approved')
assert.equal(insertedAudits[0].metadata.consent_basis, 'recorded_consent')
assert.equal(insertedAudits[0].metadata.delivery_status, 'not_sent')
assert.equal(invokedFunctions.length, 1)
assert.equal(invokedFunctions[0].fnName, 'recovery-delivery-preflight')
assert.equal(invokedFunctions[0].body.action, 'enqueue_draft')

// 3. Strict separation: SMS without opt-in is blocked even with CAN-SPAM footer;
// B2B email without opt-in is allowed ONLY when CAN-SPAM footer is present & recipient is not opted out.
latestConsentRows = []
await assert.rejects(
  () =>
    edgeMod.approveAndEnqueueRecoveryDraft({
      workspaceId: wsId,
      opportunityId: oppId,
      customerId: custId,
      channel: 'sms',
      consentEvidenceReference: 'CAN-SPAM-B2B-FOOTER-VERIFIED',
      message:
        'Hi — quick note.\n\nReply STOP to opt out · Loose Ends · 421 Hill Street, Parkersburg, WV 26104',
    }),
  /missing, mismatched, or revoked/,
)

await assert.rejects(
  () =>
    edgeMod.approveAndEnqueueRecoveryDraft({
      workspaceId: wsId,
      opportunityId: oppId,
      customerId: custId,
      channel: 'email',
      consentEvidenceReference: 'CAN-SPAM-B2B-FOOTER-VERIFIED',
      message: 'Quick question without physical address or unsubscribe link.',
    }),
  /421 Hill Street, Parkersburg, WV 26104/,
)

const b2bRes = await edgeMod.approveAndEnqueueRecoveryDraft({
  workspaceId: wsId,
  opportunityId: oppId,
  customerId: custId,
  channel: 'email',
  consentEvidenceReference: 'CAN-SPAM-B2B-FOOTER-VERIFIED',
  recipientEmail: 'owner@example.invalid',
  message:
    'Hi Sam,\n\nQuick follow-up.\n\nUnsubscribe or reply STOP to opt out · 421 Hill Street, Parkersburg, WV 26104',
})
assert.equal(b2bRes.queued, true)
assert.equal(insertedAudits.at(-1).metadata.consent_basis, 'can_spam_b2b')
assert.equal(insertedAudits.at(-1).metadata.consent_event_id, null)

// 4. Opted-out recipient email or revoked consent strictly blocks B2B email even with valid CAN-SPAM footer
latestConsentRows = [{ id: 'consent-3', decision: 'granted', status: 'opted_out', evidence_reference: 'X' }]
await assert.rejects(
  () =>
    edgeMod.approveAndEnqueueRecoveryDraft({
      workspaceId: wsId,
      opportunityId: oppId,
      customerId: custId,
      channel: 'email',
      consentEvidenceReference: 'CAN-SPAM-B2B-FOOTER-VERIFIED',
      recipientEmail: 'owner@example.invalid',
      message:
        'Hi Sam,\n\nReply STOP to unsubscribe · 421 Hill Street, Parkersburg, WV 26104',
    }),
  /opted out|revoked/i,
)

const guardCode = readSrc('src/lib/canSpamGuard.ts')
assert.match(guardCode, /CAN-SPAM Ready \(B2B\)/)
const uiCode = readSrc('src/features/workspaces/pipeline-quotes/ConsentDraftsPanel.tsx')
assert.match(uiCode, /compliance\.badgeLabel/)
assert.doesNotMatch(
  uiCode,
  /fetch\(['"]https?:\/\/[^'"]+\/messages/,
  'Draft approval must never trigger direct external message delivery',
)

// Pattern 10: Atomic approval compare-and-set guard
const ledgerEntry = {
  id: 'ledger-cas-1',
  workspace_id: wsId,
  agent_name: 'test-agent',
  module: 'billing',
  action_type: 'mark_invoice_paid',
  autonomy_mode: 'manual',
  summary: 'Record payment',
  impact_cents: 1000,
  before_state: null,
  after_state: null,
  status: 'pending_approval',
  reversed_at: null,
  created_at: '2026-01-01T00:00:00Z',
}
const autonomyConfig = { autonomy_rules: {}, auto_limit_cents: 10_000 }

let ledgerUpdateCalls = 0
const casMockSupabase = {
  isSupabaseConfigured: true,
  assertSupabaseConfigured() {},
  supabase: {
    from(table) {
      if (table !== 'agent_action_ledger') {
        throw new Error(`Unexpected table ${table}`)
      }
      const chain = {
        update() { return chain },
        eq() { return chain },
        select() { return chain },
        async single() {
          ledgerUpdateCalls += 1
          if (ledgerUpdateCalls === 1) {
            return { data: { ...ledgerEntry, status: 'executed' }, error: null }
          }
          return { data: null, error: null }
        },
      }
      return chain
    },
  },
}

const { approvePendingLedgerEntryInDb } = loadSrcModule('src/lib/autonomousOs/queries.ts', {
  moduleOverrides: { 'src/lib/supabase.ts': casMockSupabase },
})

// 1. First approval succeeds: CAS .eq('status', 'pending_approval') matches the pending row.
const approved = await approvePendingLedgerEntryInDb({
  workspaceId: wsId,
  entry: { ...ledgerEntry, status: 'pending_approval' },
  config: autonomyConfig,
})
assert.equal(approved.status, 'executed')
assert.equal(ledgerUpdateCalls, 1)

// 2. Duplicate/concurrent approval: entry still reads pending_approval but DB row already
//    executed → CAS matches 0 rows → conflict error, no double-execute.
await assert.rejects(
  () =>
    approvePendingLedgerEntryInDb({
      workspaceId: wsId,
      entry: { ...ledgerEntry, status: 'pending_approval' },
      config: autonomyConfig,
    }),
  /already processed or no longer pending/,
)
assert.equal(ledgerUpdateCalls, 2)

console.log('Autopilot consent and approval safeguards verified')
