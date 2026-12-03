import { handleIngestWebhookRequest } from '../../../../src/lib/intake/ingestHttp'
import { createSupabaseIngestAdmin } from '../../../../src/lib/intake/supabaseIngestAdmin'
import { createClient } from '@supabase/supabase-js'

interface NodeRequest {
  method?: string
  headers?: Record<string, string | string[] | undefined>
  body?: unknown
  query?: Record<string, string | string[] | undefined>
}

interface NodeResponse {
  status: (code: number) => NodeResponse
  setHeader: (name: string, value: string) => void
  send: (body: string) => void
}

export default async function handler(req: NodeRequest, res: NodeResponse): Promise<void> {
  const slugValue = req.query?.sourceSlug
  const slug = Array.isArray(slugValue) ? slugValue[0] : slugValue
  const supabaseUrl = process.env.SUPABASE_URL ?? ''
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers ?? {})) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value) && typeof value[0] === 'string') headers.set(key, value[0])
  }
  if (!headers.has('content-type')) headers.set('content-type', 'application/json')
  const response = await handleIngestWebhookRequest(
    new Request(`https://looseendsos.app/api/v1/webhooks/ingest/${encodeURIComponent(slug ?? '')}`, {
      method: req.method ?? 'POST',
      headers,
      body: req.method === 'GET' || req.method === 'OPTIONS' ? undefined : raw,
    }),
    {
      supabaseUrl,
      serviceRoleKey,
      sourceSlug: slug ?? null,
      admin: supabaseUrl && serviceRoleKey
        ? createSupabaseIngestAdmin(createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }))
        : undefined,
    },
  )
  const text = await response.text()
  res.status(response.status)
  const contentType = response.headers.get('content-type')
  if (contentType) res.setHeader('content-type', contentType)
  res.send(text)
}
