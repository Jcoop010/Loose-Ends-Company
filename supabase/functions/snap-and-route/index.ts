import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0'

const ALLOWED_ORIGINS = [
  'https://looseendsos.app',
  'https://www.looseendsos.app',
  'https://loose-ends-os.vercel.app',
]
const MAX_PAYLOAD_BYTES = 10 * 1024 * 1024
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const corsHeaders = (origin: string) => {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : 'https://www.looseendsos.app'
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function respond(cors: Record<string, string>, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

function normalizeToken(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function toSafeInt(v: unknown, fallback = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.max(0, Math.round(v))
}

async function callGeminiVision(base64: string, mimeType: string) {
  const apiKey = (Deno.env.get('GEMINI_API_KEY') ?? '').trim()
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Supabase Edge Function secrets.')
  }

  const prompt = `You are a strict financial and warehouse document extraction engine for Loose Ends OS.
Classify the image into one of: packing_slip, purchase_order, vendor_invoice, receipt, inventory_label.
Extract ALL monetary amounts strictly as INTEGER CENTS (never floats, e.g. $12.50 -> 1250).
Return ONLY valid JSON matching this exact structure:
{
  "document_type": "packing_slip | purchase_order | vendor_invoice | receipt | inventory_label",
  "confidence_overall": 0.0 to 1.0,
  "header": {
    "vendor_name": string | null,
    "document_number": string | null,
    "po_number": string | null,
    "document_date": "YYYY-MM-DD" | null,
    "due_date": "YYYY-MM-DD" | null,
    "tracking_number": string | null,
    "currency": "USD"
  },
  "line_items": [
    {
      "raw_sku": string | null,
      "description": string,
      "qty_ordered": integer | null,
      "qty_shipped": integer | null,
      "qty_received": integer | null,
      "unit_cost_cents": integer | null,
      "line_total_cents": integer | null,
      "field_confidence": 0.0 to 1.0
    }
  ],
  "totals": {
    "subtotal_cents": integer,
    "tax_cents": integer,
    "shipping_cents": integer,
    "grand_total_cents": integer
  }
}`

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    },
  )

  if (!res.ok) {
    const errTxt = await res.text()
    throw new Error(`Gemini vision extraction failed (${res.status}): ${errTxt.slice(0, 220)}`)
  }

  const json = await res.json()
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Gemini vision returned empty response.')
  }
  return JSON.parse(rawText)
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req.headers.get('Origin') || '')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return respond(cors, 405, { error: 'Method not allowed' })

  const contentLength = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return respond(cors, 413, { error: 'Payload exceeds 10 MB limit' })
  }

  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) return respond(cors, 401, { error: 'Authentication required' })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return respond(cors, 503, { error: 'Supabase environment is not configured' })
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: authData, error: authErr } = await userClient.auth.getUser(token)
    if (authErr || !authData.user) return respond(cors, 401, { error: 'Invalid session' })

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return respond(cors, 400, { error: 'Invalid JSON body' })

    const workspaceId = typeof body.workspace_id === 'string' ? body.workspace_id.trim() : ''
    if (!UUID_REGEX.test(workspaceId)) {
      return respond(cors, 400, { error: 'Valid workspace_id is required' })
    }

    const { data: member } = await userClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', authData.user.id)
      .maybeSingle()

    if (!member || !['owner', 'admin', 'member'].includes(member.role)) {
      return respond(cors, 403, { error: 'Workspace membership required' })
    }

    const action = String(body.action || '')

    // 1. Instant Barcode Lookup ($0 API cost)
    if (action === 'barcode_lookup') {
      const rawCode = typeof body.code === 'string' ? body.code.trim() : ''
      if (!rawCode) return respond(cors, 400, { error: 'Barcode code is required' })

      const { data: items, error: itemErr } = await userClient
        .from('inventory_items')
        .select('*')
        .eq('workspace_id', workspaceId)
        .limit(300)

      if (itemErr) return respond(cors, 500, { error: itemErr.message })
      const needle = normalizeToken(rawCode)
      const matched =
        (items ?? []).find(
          (it: Record<string, unknown>) =>
            normalizeToken(String(it.barcode ?? '')) === needle ||
            normalizeToken(String(it.sku ?? '')) === needle,
        ) ?? null

      return respond(cors, 200, { item: matched })
    }

    // 2. Document Extraction + Storage + Deterministic Validation
    if (action === 'extract') {
      const imageBase64 = typeof body.image_base64 === 'string' ? body.image_base64.trim() : ''
      const mimeType = typeof body.mime_type === 'string' ? body.mime_type.trim() : 'image/jpeg'
      if (!imageBase64) return respond(cors, 400, { error: 'image_base64 is required' })

      const admin = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })

      const bucket = (Deno.env.get('CAPTURE_STORAGE_BUCKET') ?? 'capture-vault').trim()
      const objectPath = `${workspaceId}/${crypto.randomUUID()}.jpg`
      const binary = Uint8Array.from(atob(imageBase64), c => c.charCodeAt(0))
      const uploadRes = await admin.storage.from(bucket).upload(objectPath, binary, {
        contentType: mimeType,
        upsert: false,
      })

      const imageUrl = uploadRes.error ? null : `${bucket}/${objectPath}`

      const extracted = await callGeminiVision(imageBase64, mimeType)

      // Normalize lines & totals deterministically on server
      const lines = Array.isArray(extracted.line_items)
        ? extracted.line_items.map((l: Record<string, unknown>, i: number) => ({
            id: `line-${i + 1}`,
            raw_sku: typeof l.raw_sku === 'string' ? l.raw_sku.trim() : null,
            description: typeof l.description === 'string' ? l.description.trim() : `Line ${i + 1}`,
            qty_ordered: l.qty_ordered != null ? toSafeInt(Number(l.qty_ordered)) : null,
            qty_shipped: l.qty_shipped != null ? toSafeInt(Number(l.qty_shipped)) : null,
            qty_received: l.qty_received != null ? toSafeInt(Number(l.qty_received)) : null,
            unit_cost_cents: l.unit_cost_cents != null ? toSafeInt(Number(l.unit_cost_cents)) : null,
            line_total_cents: l.line_total_cents != null ? toSafeInt(Number(l.line_total_cents)) : null,
            field_confidence: typeof l.field_confidence === 'number' ? Math.max(0, Math.min(1, l.field_confidence)) : 0.85,
          }))
        : []

      const subtotalCents = toSafeInt(Number(extracted?.totals?.subtotal_cents ?? 0))
      const taxCents = toSafeInt(Number(extracted?.totals?.tax_cents ?? 0))
      const shippingCents = toSafeInt(Number(extracted?.totals?.shipping_cents ?? 0))
      const grandTotalCents = toSafeInt(Number(extracted?.totals?.grand_total_cents ?? 0))

      const normalizedPayload = {
        document_type: extracted.document_type ?? 'unknown',
        confidence_overall: typeof extracted.confidence_overall === 'number' ? Math.max(0, Math.min(1, extracted.confidence_overall)) : 0.85,
        header: {
          vendor_name: extracted?.header?.vendor_name ?? null,
          document_number: extracted?.header?.document_number ?? null,
          po_number: extracted?.header?.po_number ?? null,
          document_date: extracted?.header?.document_date ?? null,
          due_date: extracted?.header?.due_date ?? null,
          tracking_number: extracted?.header?.tracking_number ?? null,
          currency: extracted?.header?.currency ?? 'USD',
        },
        line_items: lines,
        totals: {
          subtotal_cents: subtotalCents,
          tax_cents: taxCents,
          shipping_cents: shippingCents,
          grand_total_cents: grandTotalCents,
        },
      }

      // Deterministic server-side cent-math check
      const issues: Array<Record<string, unknown>> = []
      let calcSub = 0
      let hasPrices = false
      for (const l of lines) {
        const q = l.qty_received ?? l.qty_shipped ?? l.qty_ordered ?? 1
        if (l.unit_cost_cents !== null && l.line_total_cents !== null) {
          hasPrices = true
          const expected = q * l.unit_cost_cents
          calcSub += expected
          if (expected !== l.line_total_cents) {
            issues.push({
              code: 'LINE_MATH_MISMATCH',
              severity: 'error',
              field: `line_items.${l.id}.line_total_cents`,
              message: `Line math mismatch: ${q} x ${l.unit_cost_cents}c != ${l.line_total_cents}c`,
            })
          }
        }
      }
      if (!hasPrices) calcSub = subtotalCents
      const calcGrand = calcSub + taxCents + shippingCents
      const variance = grandTotalCents > 0 || hasPrices ? grandTotalCents - calcGrand : 0
      if (variance !== 0) {
        issues.push({
          code: 'GRAND_TOTAL_MISMATCH',
          severity: 'error',
          field: 'totals.grand_total_cents',
          message: `Grand total mismatch: expected ${calcGrand}c, got ${grandTotalCents}c`,
        })
      }

      const validationReport = {
        status: issues.length === 0 && normalizedPayload.confidence_overall >= 0.85 ? 'CENT-VERIFIED' : 'REVIEW REQUIRED',
        math_verified: issues.length === 0,
        has_errors: issues.some(i => i.severity === 'error'),
        has_warnings: issues.some(i => i.severity === 'warning'),
        computed_subtotal_cents: calcSub,
        computed_grand_total_cents: calcGrand,
        variance_cents: variance,
        flagged_fields: issues.map(i => String(i.field)),
        issues,
      }

      const { data: savedEvent, error: insertErr } = await userClient
        .from('capture_events')
        .insert({
          workspace_id: workspaceId,
          user_id: authData.user.id,
          mode: 'document',
          document_type: normalizedPayload.document_type,
          status: validationReport.has_errors ? 'needs_review' : 'extracted',
          image_url: imageUrl,
          extracted_payload: normalizedPayload,
          validation_report: validationReport,
          matched_entities: { vendor_name: normalizedPayload.header.vendor_name, po_id: null, po_number: normalizedPayload.header.po_number, po_prev_status: null, duplicate_bill_id: null, lines: [] },
        })
        .select('*')
        .single()

      if (insertErr) return respond(cors, 500, { error: insertErr.message })

      return respond(cors, 200, {
        capture_event: savedEvent,
        extracted_payload: normalizedPayload,
        matched_entities: savedEvent.matched_entities,
        validation_report: validationReport,
        autonomy_decision: {
          eligible_for_full_auto: false,
          recommended_mode: 'approve_1tap',
          reason: 'Ready for 1-Tap Owner Review.',
        },
      })
    }

    // 3. Atomic Commit via RPC
    if (action === 'commit') {
      const captureEventId = typeof body.capture_event_id === 'string' ? body.capture_event_id.trim() : ''
      if (!UUID_REGEX.test(captureEventId)) {
        return respond(cors, 400, { error: 'Valid capture_event_id is required' })
      }
      const { data, error } = await userClient.rpc('commit_capture_event_atomic', {
        p_workspace_id: workspaceId,
        p_capture_event_id: captureEventId,
        p_commit_payload: body.commit_payload ?? {},
        p_autonomy_mode: typeof body.autonomy_mode === 'string' ? body.autonomy_mode : 'approve_1tap',
      })
      if (error) return respond(cors, 400, { error: error.message })
      return respond(cors, 200, data as Record<string, unknown>)
    }

    // 4. Atomic 1-Click Undo via RPC
    if (action === 'undo') {
      const captureEventId = typeof body.capture_event_id === 'string' ? body.capture_event_id.trim() : ''
      if (!UUID_REGEX.test(captureEventId)) {
        return respond(cors, 400, { error: 'Valid capture_event_id is required' })
      }
      const { data, error } = await userClient.rpc('undo_capture_event_atomic', {
        p_workspace_id: workspaceId,
        p_capture_event_id: captureEventId,
      })
      if (error) return respond(cors, 400, { error: error.message })
      return respond(cors, 200, data as Record<string, unknown>)
    }

    return respond(cors, 400, { error: 'Unsupported action' })
  } catch (err) {
    return respond(cors, 500, { error: err instanceof Error ? err.message : 'Snap & Route failed' })
  }
})
