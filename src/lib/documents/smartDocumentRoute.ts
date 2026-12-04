import { moneyStringToCents, parseIntakeDate } from '../intake/canonical.ts'
import type { IngestDialMode } from '../intake/ingestPolicy.ts'

export type DocumentRoute = 'ap' | 'shadow' | 'review'

export interface ExtractedDocumentLine {
  description: string
  quantity: number
  unit_price_cents: number
  line_total_cents: number
}

export interface SmartDocumentExtraction {
  document_number: string | null
  counterparty: string | null
  issued_on: string | null
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  lines: ExtractedDocumentLine[]
  math_ok: boolean
  math_errors: string[]
  content_hash: string
  route: DocumentRoute
  route_reason: string
}

export async function extractSmartDocument(input: {
  fileName: string
  text: string
  dial?: IngestDialMode
  dollarCapCents?: number
}): Promise<SmartDocumentExtraction> {
  const text = input.text.replace(/\r/g, '')
  const lines = parseLines(text)
  const subtotal = lines.reduce((sum, line) => sum + line.line_total_cents, 0)
  const tax = findLabeledMoney(text, ['tax', 'sales tax']) ?? 0
  const labeledTotal = findLabeledMoney(text, ['total', 'amount due', 'balance due', 'invoice total'])
  const total = labeledTotal ?? subtotal + tax
  const mathErrors: string[] = []
  for (const line of lines) {
    if (line.quantity * line.unit_price_cents !== line.line_total_cents) {
      mathErrors.push(`Line "${line.description}" fails quantity times price.`)
    }
  }
  if (lines.length > 0 && labeledTotal !== null && subtotal + tax !== labeledTotal) {
    mathErrors.push(`Lines plus tax equal ${subtotal + tax} cents. The document total is ${labeledTotal} cents.`)
  }
  const mathOk = mathErrors.length === 0 && (lines.length > 0 || labeledTotal !== null)
  const route = chooseRoute(mathOk, total, input.dial ?? 'approve_1tap', input.dollarCapCents ?? 50000)
  return {
    document_number: findLabeledText(text, ['invoice', 'invoice number', 'bill', 'document']),
    counterparty: findLabeledText(text, ['vendor', 'from', 'supplier', 'customer']),
    issued_on: findDate(text),
    subtotal_cents: subtotal,
    tax_cents: tax,
    total_cents: total,
    lines,
    math_ok: mathOk,
    math_errors: mathErrors,
    content_hash: await sha256(input.text),
    route: route.route,
    route_reason: route.reason,
  }
}

function chooseRoute(mathOk: boolean, total: number, dial: IngestDialMode, cap: number): { route: DocumentRoute; reason: string } {
  if (!mathOk) return { route: 'review', reason: 'Math check failed, so the document stays in review with the original file as proof.' }
  if (dial === 'observe') return { route: 'shadow', reason: 'Autonomy Dial is observe, so a balanced document is staged in Shadow.' }
  if (Math.abs(total) > cap) return { route: 'review', reason: 'The document total exceeds the live dollar cap.' }
  if (dial === 'full_auto') return { route: 'ap', reason: 'Math checks passed and full auto is within the dollar cap, so this routes to AP.' }
  return { route: 'review', reason: 'Math checks passed. An owner still confirms the AP posting.' }
}

function parseLines(text: string): ExtractedDocumentLine[] {
  const lines: ExtractedDocumentLine[] = []
  for (const raw of text.split('\n')) {
    const match = /^(.{3,}?)\s+(\d+)\s+(-?\$?\(?\d[\d,]*\.\d{2}\)?)\s+(-?\$?\(?\d[\d,]*\.\d{2}\)?)\s*$/.exec(raw.trim())
    if (!match) continue
    const unit = moneyStringToCents(match[3])
    const total = moneyStringToCents(match[4])
    if (unit === null || total === null) continue
    lines.push({
      description: match[1].trim(),
      quantity: Number(match[2]),
      unit_price_cents: unit,
      line_total_cents: total,
    })
  }
  return lines
}

function findLabeledMoney(text: string, labels: readonly string[]): number | null {
  for (const label of labels) {
    const pattern = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:#]?\\s*([^\\n]+)`, 'i')
    const match = pattern.exec(text)
    if (!match) continue
    const cents = moneyStringToCents(match[1])
    if (cents !== null) return cents
  }
  return null
}

function findLabeledText(text: string, labels: readonly string[]): string | null {
  for (const label of labels) {
    const pattern = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:#]\\s*([^\\n]+)`, 'i')
    const match = pattern.exec(text)
    const value = match?.[1]?.trim()
    if (value && !/^\$?\(?\d/.test(value)) return value.slice(0, 160)
  }
  return null
}

function findDate(text: string): string | null {
  const match = text.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/)
  if (!match) return null
  return parseIntakeDate(match[1]).iso
}

async function sha256(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}
