import { extractTextFromPdfBytes } from '../autonomousOs/documentParser.ts'
import { parseCsvMatrix } from '../csv.ts'

export type IntakeFormat = 'csv' | 'tsv' | 'json' | 'ndjson' | 'xml' | 'xlsx' | 'markdown' | 'text' | 'pdf'

export interface ParsedIntakeSource {
  file_name: string
  format: IntakeFormat
  delimiter: string | null
  headers: string[]
  rows: Array<Record<string, string>>
  document_text: string | null
  warnings: string[]
}

const MAX_XLSX_BYTES = 5 * 1024 * 1024

export async function parseIntakeSource(input: {
  fileName: string
  text?: string
  bytes?: Uint8Array
}): Promise<ParsedIntakeSource> {
  const fileName = input.fileName.trim() || 'paste.txt'
  const lower = fileName.toLowerCase()
  const warnings: string[] = []

  if (input.bytes && (lower.endsWith('.xlsx') || looksLikeZip(input.bytes))) {
    return parseXlsxBytes(fileName, input.bytes, warnings)
  }
  if (input.bytes && (lower.endsWith('.pdf') || looksLikePdf(input.bytes))) {
    const extracted = await extractTextFromPdfBytes(input.bytes)
    return {
      file_name: fileName,
      format: 'pdf',
      delimiter: null,
      headers: [],
      rows: [],
      document_text: extracted.extracted_text || null,
      warnings: extracted.warning ? [...warnings, extracted.warning] : warnings,
    }
  }

  const text = input.text ?? (input.bytes ? new TextDecoder('utf-8').decode(input.bytes) : '')
  return parseIntakeText(fileName, text)
}

export function parseIntakeText(fileName: string, rawText: string): ParsedIntakeSource {
  const text = rawText.replace(/^\uFEFF/, '')
  const lower = fileName.toLowerCase()
  const warnings: string[] = []
  const format = detectFormat(fileName, text)

  if (format === 'json') {
    return parseJsonSource(fileName, text, warnings)
  }
  if (format === 'ndjson') {
    return parseNdjsonSource(fileName, text, warnings)
  }
  if (format === 'xml') {
    return parseXmlSource(fileName, text, warnings)
  }
  if (format === 'csv' || format === 'tsv') {
    const delimiter = format === 'tsv' ? '\t' : detectDelimiter(text)
    let matrix: string[][]
    try {
      matrix = parseCsvMatrix(text, delimiter)
    } catch (err) {
      return emptySource(fileName, format, delimiter, err instanceof Error ? err.message : 'Delimited file could not be read.')
    }
    return matrixToSource(fileName, format, delimiter, matrix, warnings)
  }
  if (lower.endsWith('.pdf')) {
    warnings.push('PDF text was not supplied as bytes, so the file stays a document rather than a table.')
  }
  return {
    file_name: fileName,
    format: format === 'markdown' ? 'markdown' : 'text',
    delimiter: null,
    headers: [],
    rows: [],
    document_text: text.trim() || null,
    warnings,
  }
}

export function detectFormat(fileName: string, text: string): IntakeFormat {
  const lower = fileName.toLowerCase()
  const sample = text.trim()
  if (lower.endsWith('.xlsx')) return 'xlsx'
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.ndjson') || lower.endsWith('.jsonl')) return 'ndjson'
  if (lower.endsWith('.xml')) return 'xml'
  if (lower.endsWith('.json')) return 'json'
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown'
  if (lower.endsWith('.tsv')) return 'tsv'
  if (lower.endsWith('.csv')) return 'csv'
  if (sample.startsWith('{') || sample.startsWith('[')) return 'json'
  if (sample.startsWith('<') && /<\/[A-Za-z]/.test(sample)) return 'xml'
  const lines = sample.split(/\r?\n/).filter(line => line.trim())
  if (lines.length > 1 && lines.every(line => line.trim().startsWith('{'))) return 'ndjson'
  if (detectDelimiter(sample) === '\t' || lower.endsWith('.txt') && sample.includes('\t')) return 'tsv'
  if (sample.includes(',') && lines.length > 1) return 'csv'
  if (sample.startsWith('#')) return 'markdown'
  return 'text'
}

export function detectDelimiter(text: string): string {
  const line = firstLogicalLine(text)
  const counts: Record<string, number> = { ',': 0, '\t': 0, ';': 0, '|': 0 }
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') i += 1
      else inQuotes = !inQuotes
      continue
    }
    if (!inQuotes && Object.prototype.hasOwnProperty.call(counts, ch)) counts[ch] += 1
  }
  let best = ','
  let bestCount = counts[',']
  for (const candidate of ['\t', ';', '|'] as const) {
    if (counts[candidate] > bestCount) {
      best = candidate
      bestCount = counts[candidate]
    }
  }
  return bestCount > 0 ? best : ','
}

function firstLogicalLine(text: string): string {
  let inQuotes = false
  let line = ''
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        line += '"'
        i += 1
        continue
      }
      inQuotes = !inQuotes
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) break
    line += ch
  }
  return line
}

function matrixToSource(
  fileName: string,
  format: IntakeFormat,
  delimiter: string,
  matrix: string[][],
  warnings: string[],
): ParsedIntakeSource {
  if (matrix.length === 0) {
    return emptySource(fileName, format, delimiter, 'The file has no rows.')
  }
  const headers = matrix[0].map((header, index) => header.trim() || `column_${index + 1}`)
  if (headers.every(header => /^\d+(\.\d+)?$/.test(header))) {
    warnings.push('The first row looks like data. It was still treated as the header.')
  }
  const rows = matrix.slice(1).map(row => {
    const record: Record<string, string> = {}
    headers.forEach((header, index) => {
      record[header] = row[index] ?? ''
    })
    return record
  })
  return { file_name: fileName, format, delimiter, headers, rows, document_text: null, warnings }
}

function parseJsonSource(fileName: string, text: string, warnings: string[]): ParsedIntakeSource {
  try {
    const parsed = JSON.parse(text) as unknown
    const rows = jsonToRows(parsed)
    const headers = headersFromRows(rows)
    return { file_name: fileName, format: 'json', delimiter: null, headers, rows, document_text: null, warnings }
  } catch {
    return emptySource(fileName, 'json', null, 'JSON could not be parsed.')
  }
}

function parseNdjsonSource(fileName: string, text: string, warnings: string[]): ParsedIntakeSource {
  const rows: Array<Record<string, string>> = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        rows.push(flattenRecord(parsed as Record<string, unknown>))
      } else {
        warnings.push('A NDJSON line was not an object and was skipped.')
      }
    } catch {
      warnings.push('A NDJSON line was not valid JSON and was skipped.')
    }
  }
  return {
    file_name: fileName,
    format: 'ndjson',
    delimiter: null,
    headers: headersFromRows(rows),
    rows,
    document_text: null,
    warnings,
  }
}

function parseXmlSource(fileName: string, text: string, warnings: string[]): ParsedIntakeSource {
  const blocks = text.match(/<(record|row|item|invoice|customer|bill|account|entry)\b[^>]*>[\s\S]*?<\/\1>/gi) ?? []
  const chunks = blocks.length > 0 ? blocks : [text]
  const rows = chunks.map(chunk => {
    const record: Record<string, string> = {}
    const field = /<([A-Za-z_][\w:.-]*)[^>]*>([^<]*)<\/\1>/g
    let match: RegExpExecArray | null = field.exec(chunk)
    while (match) {
      const key = match[1].split(':').pop() ?? match[1]
      if (!/^(record|row|item|invoice|customer|bill|account|entry)$/i.test(key)) {
        record[key] = decodeXml(match[2].trim())
      }
      match = field.exec(chunk)
    }
    return record
  }).filter(row => Object.keys(row).length > 0)
  if (rows.length === 0) warnings.push('XML did not contain repeating record fields.')
  return {
    file_name: fileName,
    format: 'xml',
    delimiter: null,
    headers: headersFromRows(rows),
    rows,
    document_text: rows.length === 0 ? text.trim() : null,
    warnings,
  }
}

function jsonToRows(parsed: unknown): Array<Record<string, string>> {
  if (Array.isArray(parsed)) {
    return parsed
      .filter(item => item && typeof item === 'object' && !Array.isArray(item))
      .map(item => flattenRecord(item as Record<string, unknown>))
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>
    for (const key of ['records', 'data', 'items', 'rows']) {
      if (Array.isArray(obj[key])) return jsonToRows(obj[key])
    }
    return [flattenRecord(obj)]
  }
  return []
}

function flattenRecord(record: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(record)) {
    const name = prefix ? `${prefix}_${key}` : key
    if (value === null || value === undefined) out[name] = ''
    else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') out[name] = String(value)
    else if (Array.isArray(value)) out[name] = JSON.stringify(value)
    else if (typeof value === 'object') Object.assign(out, flattenRecord(value as Record<string, unknown>, name))
  }
  return out
}

function headersFromRows(rows: Array<Record<string, string>>): string[] {
  const headers: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (seen.has(key)) continue
      seen.add(key)
      headers.push(key)
    }
  }
  return headers
}

function emptySource(fileName: string, format: IntakeFormat, delimiter: string | null, warning: string): ParsedIntakeSource {
  return { file_name: fileName, format, delimiter, headers: [], rows: [], document_text: null, warnings: [warning] }
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b
}

function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
}

async function parseXlsxBytes(fileName: string, bytes: Uint8Array, warnings: string[]): Promise<ParsedIntakeSource> {
  if (bytes.byteLength > MAX_XLSX_BYTES) {
    return emptySource(fileName, 'xlsx', null, 'Spreadsheet exceeds the 5 MB intake limit.')
  }
  let entries: Map<string, string>
  try {
    entries = await readZipTextEntries(bytes)
  } catch (err) {
    return emptySource(fileName, 'xlsx', null, err instanceof Error ? err.message : 'Spreadsheet could not be unzipped.')
  }
  const sheetName = [...entries.keys()].find(name => /xl\/worksheets\/sheet\d+\.xml$/i.test(name))
  if (!sheetName) return emptySource(fileName, 'xlsx', null, 'Workbook has no worksheet XML.')
  const shared = parseSharedStrings(entries.get('xl/sharedStrings.xml') ?? '')
  const matrix = parseSheetMatrix(entries.get(sheetName) ?? '', shared)
  return matrixToSource(fileName, 'xlsx', ',', matrix, warnings)
}

async function readZipTextEntries(bytes: Uint8Array): Promise<Map<string, string>> {
  const entries = new Map<string, string>()
  let offset = 0
  while (offset + 30 < bytes.length) {
    if (readU32(bytes, offset) !== 0x04034b50) break
    const method = readU16(bytes, offset + 8)
    const compressedSize = readU32(bytes, offset + 18)
    const nameLength = readU16(bytes, offset + 26)
    const extraLength = readU16(bytes, offset + 28)
    const nameStart = offset + 30
    const dataStart = nameStart + nameLength + extraLength
    const name = new TextDecoder('utf-8').decode(bytes.subarray(nameStart, nameStart + nameLength))
    const data = bytes.subarray(dataStart, dataStart + compressedSize)
    if (!name.endsWith('/') && (name.endsWith('.xml') || name.endsWith('.rels'))) {
      const raw = method === 0 ? data : await inflateZip(data, method)
      entries.set(name, new TextDecoder('utf-8').decode(raw))
    }
    offset = dataStart + compressedSize
  }
  if (entries.size === 0) throw new Error('Spreadsheet archive did not contain XML parts.')
  return entries
}

async function inflateZip(data: Uint8Array, method: number): Promise<Uint8Array> {
  if (method !== 8) throw new Error(`Unsupported spreadsheet compression method ${method}.`)
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This runtime cannot inflate a compressed spreadsheet.')
  }
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  const attempt = async (format: 'deflate-raw' | 'deflate'): Promise<Uint8Array | null> => {
    try {
      const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream(format))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    } catch {
      return null
    }
  }
  const inflated = (await attempt('deflate-raw')) ?? (await attempt('deflate'))
  if (!inflated) throw new Error('Spreadsheet worksheet could not be inflated.')
  return inflated
}

function parseSharedStrings(xml: string): string[] {
  if (!xml) return []
  const values: string[] = []
  const items = xml.match(/<si\b[\s\S]*?<\/si>/g) ?? []
  for (const item of items) {
    const texts = [...item.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(match => decodeXml(match[1]))
    values.push(texts.join(''))
  }
  return values
}

function parseSheetMatrix(xml: string, shared: readonly string[]): string[][] {
  const rows: string[][] = []
  const rowMatches = xml.match(/<row\b[\s\S]*?<\/row>/g) ?? []
  for (const rowXml of rowMatches) {
    const cells = [...rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)]
    if (cells.length === 0) continue
    let width = 0
    const placed: Array<{ index: number; value: string }> = []
    for (const cell of cells) {
      const attrs = cell[1]
      const body = cell[2]
      const ref = /r="([A-Z]+)\d+"/i.exec(attrs)?.[1] ?? ''
      const index = ref ? columnIndex(ref) : width
      const type = /t="([^"]+)"/.exec(attrs)?.[1] ?? ''
      const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? ''
      const inline = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(match => decodeXml(match[1])).join('')
      let value = inline
      if (!value && type === 's') value = shared[Number(raw)] ?? ''
      else if (!value) value = decodeXml(raw)
      placed.push({ index, value })
      width = Math.max(width, index + 1)
    }
    const row = Array.from({ length: width }, () => '')
    for (const cell of placed) row[cell.index] = cell.value
    rows.push(row)
  }
  return rows
}

function columnIndex(letters: string): number {
  let value = 0
  for (const char of letters.toUpperCase()) value = value * 26 + (char.charCodeAt(0) - 64)
  return value - 1
}

function readU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
}
