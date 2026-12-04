export const INGEST_RECORDS_URL = 'https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/ingest-records'

const FORWARDED_HEADERS = ['authorization', 'content-type', 'x-looseends-signature', 'x-looseends-timestamp']

export function ingestWebhookUrl(sourceSlug) {
  const slug = String(sourceSlug ?? '').trim()
  if (!slug || slug.includes('/') || slug.includes('..')) {
    throw new Error('Webhook source slug is required.')
  }
  return `https://uehfvpnnoitgybsmdgef.supabase.co/functions/v1/ingest-webhook/${encodeURIComponent(slug)}`
}

export function forwardedHeaders(headers) {
  const source = normalizeHeaders(headers)
  const out = {}
  for (const name of FORWARDED_HEADERS) {
    const value = source[name]
    if (typeof value === 'string' && value.length > 0) out[name] = value
  }
  return out
}

export async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body
  if (typeof req.body === 'string') return Buffer.from(req.body)
  if (req.body instanceof Uint8Array) return Buffer.from(req.body)
  const chunks = []
  if (req && typeof req[Symbol.asyncIterator] === 'function') {
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    return Buffer.concat(chunks)
  }
  return Buffer.alloc(0)
}

export async function forwardIngest(fetchImpl, req, url) {
  const method = req.method || 'POST'
  const headers = forwardedHeaders(req.headers)
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readRawBody(req)
  const response = await fetchImpl(url, {
    method,
    headers,
    body,
  })
  const text = await response.text()
  return {
    status: response.status,
    body: text,
    contentType: response.headers?.get?.('content-type') ?? null,
  }
}

export async function sendForwarded(res, result) {
  res.status(result.status)
  if (result.contentType) res.setHeader('content-type', result.contentType)
  res.send(result.body)
}

function normalizeHeaders(headers) {
  const out = {}
  if (!headers) return out
  if (typeof headers.forEach === 'function' && typeof headers.get === 'function') {
    headers.forEach((value, key) => {
      out[String(key).toLowerCase()] = Array.isArray(value) ? value[0] : value
    })
    return out
  }
  for (const [key, value] of Object.entries(headers)) {
    out[key.toLowerCase()] = Array.isArray(value) ? value[0] : value
  }
  return out
}
