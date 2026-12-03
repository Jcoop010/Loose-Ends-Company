import { parseMoneyToCents } from '../autonomousOs/shadowEngine.ts'
import type { AutonomousInvoice } from '../autonomousOs/types.ts'

export interface IntentPreviewCard {
  intent: 'draft_invoice' | 'flag_duplicate_bill' | 'match_payment' | 'change_order' | 'quarantine_import'
  title: string
  summary: string
  affected: Array<{ record_id: string; label: string }>
  cent_deltas: Array<{ label: string; delta_cents: number }>
  requires_confirmation: true
  command: string
}

export function buildIntentPreview(
  command: string,
  context: { invoices?: readonly AutonomousInvoice[] } = {},
): IntentPreviewCard | null {
  const text = command.trim()
  if (!text) return null
  const lower = text.toLowerCase()

  const draft = /draft\s+invoice(?:\s+for(?:\s+job)?\s+(.+?))?(?:\s+\$?\(?[\d,]+(?:\.\d{2})?\)?)?$/i.exec(text)
  if (/^draft\s+invoice\b/i.test(lower)) {
    const amount = lastMoney(text)
    const name = draft?.[1]?.replace(/\$[\d,.()]+/g, '').trim() || 'named job'
    return {
      intent: 'draft_invoice',
      title: 'Preview before execute: draft invoice',
      summary: amount
        ? `A draft invoice for ${name} would add ${amount} cents of AR. Nothing is posted until you confirm.`
        : `A draft invoice for ${name} needs an amount before it can be posted.`,
      affected: [{ record_id: slug(name), label: name }],
      cent_deltas: amount ? [{ label: 'Draft AR', delta_cents: amount }] : [],
      requires_confirmation: true,
      command: text,
    }
  }

  if (/flag\s+duplicate\s+bill\b/i.test(lower)) {
    const bill = text.replace(/.*flag\s+duplicate\s+bill\s*/i, '').trim() || 'selected bill'
    return {
      intent: 'flag_duplicate_bill',
      title: 'Preview before execute: flag duplicate bill',
      summary: `${bill} would be marked disputed. The open AP balance does not change until you confirm.`,
      affected: [{ record_id: slug(bill), label: bill }],
      cent_deltas: [{ label: 'AP balance', delta_cents: 0 }],
      requires_confirmation: true,
      command: text,
    }
  }

  if (/match\b.*\binvoice\b/i.test(lower)) {
    const amount = lastMoney(text) ?? 0
    const invoiceNo = /invoice\s+([A-Za-z0-9-]+)/i.exec(text)?.[1] ?? ''
    const invoice = context.invoices?.find(item => item.invoice_number.toLowerCase() === invoiceNo.toLowerCase()) ?? null
    const open = invoice ? Math.max(0, invoice.total_cents - invoice.amount_paid_cents) : null
    const applied = open === null ? amount : Math.min(open, amount)
    return {
      intent: 'match_payment',
      title: 'Preview before execute: match payment',
      summary: invoice
        ? `Apply ${applied} cents to ${invoice.invoice_number}. Open balance is ${open} cents.`
        : `Apply ${applied} cents to ${invoiceNo || 'the named invoice'}.`,
      affected: [{ record_id: invoice?.id ?? slug(invoiceNo || 'invoice'), label: invoice?.invoice_number ?? (invoiceNo || 'invoice') }],
      cent_deltas: [{ label: 'AR collected', delta_cents: applied }],
      requires_confirmation: true,
      command: text,
    }
  }

  if (/change\s+order\b/i.test(lower)) {
    const name = text.replace(/.*change\s+order(?:\s+for(?:\s+job)?)?\s*/i, '').trim() || 'selected job'
    const amount = lastMoney(text)
    return {
      intent: 'change_order',
      title: 'Preview before execute: change order',
      summary: amount
        ? `Quoted revenue on ${name} would increase by ${amount} cents after confirmation.`
        : `A change order for ${name} will use the job's margin gap when you open the ledger card.`,
      affected: [{ record_id: slug(name), label: name }],
      cent_deltas: amount ? [{ label: 'Quoted revenue', delta_cents: amount }] : [],
      requires_confirmation: true,
      command: text,
    }
  }

  if (/quarantine\b/i.test(lower)) {
    return {
      intent: 'quarantine_import',
      title: 'Preview before execute: quarantine import rows',
      summary: 'Matching intake rows would be skipped and kept in source metadata. Confirmed rows are not posted.',
      affected: [{ record_id: 'ingest', label: text }],
      cent_deltas: [{ label: 'Posted amount', delta_cents: 0 }],
      requires_confirmation: true,
      command: text,
    }
  }

  return null
}

function lastMoney(text: string): number | null {
  const matches = text.match(/\(?\$?\d[\d,]*(?:\.\d{2})?\)?/g) ?? []
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const token = matches[i]
    if (!token || !/\d/.test(token)) continue
    if (!token.includes('$') && !token.includes('.') && !token.includes('(')) continue
    const cents = parseMoneyToCents(token)
    if (Number.isSafeInteger(cents)) return cents
  }
  return null
}

function slug(value: string): string {
  const clean = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return clean.slice(0, 80) || 'record'
}
