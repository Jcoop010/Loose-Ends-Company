export interface InquiryPrefillPayload {
  name?: string
  business?: string
  email?: string
  phone?: string
  businessType?: string
  notes?: string
}

export interface WebMcpToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  execute: (args?: Record<string, unknown>) => unknown | Promise<unknown>
}

interface ModelContextRegistrationHandle {
  unregister?: () => void
}

interface DocumentModelContext {
  registerTool: (
    tool: WebMcpToolDefinition,
  ) => void | (() => void) | ModelContextRegistrationHandle
  unregisterTool?: (name: string) => void
}

type DocumentWithModelContext = Document & {
  modelContext?: DocumentModelContext
}

export const PREFILL_INQUIRY_EVENT = 'looseends:prefill-inquiry'

export const LOOSE_ENDS_PUBLIC_OFFERS = {
  brand: 'Loose Ends OS',
  founder: 'Justin Cooper',
  location: 'Parkersburg, WV',
  phone: '(304) 483-2253',
  email: 'justin@looseendsos.app',
  workUrl: 'https://www.looseendsos.app/work',
  checkUrl: 'https://looseendsos.app/check',
  mcpUrl: 'https://www.looseendsos.app/.well-known/mcp',
  stripeLaunchDepositUrl: 'https://buy.stripe.com/28E9AU2de1IybT64Fy7Zu0a',
  erpExperience: ['SAP', 'QuickBooks', 'Zoho Books', 'IFS', 'Sage 100'],
  readOnlyPolicy:
    'Read-only CSV only for /check and audits. I never request QuickBooks, Jobber, ServiceTitan, or Gusto logins.',
  tiers: [
    {
      tier: 1,
      name: 'Fast Proof & Rescue',
      offers: [
        {
          name: 'Read-Only CSV Cash & Close Sweep',
          price: '$249',
          turnaround: '48 hours',
          notes: 'Zero logins; anonymized CSV export only.',
        },
        {
          name: '48-Hr Mobile Website Rescue',
          price: '$500',
          turnaround: '48 hours',
          notes: 'Targeted mobile speed, layout, and lead-capture fixes.',
        },
      ],
    },
    {
      tier: 2,
      name: 'Custom Web Builds',
      offers: [
        {
          name: 'Custom-Engineered Next.js Websites',
          price: '$2,500–$4,500',
          turnaround: 'Scoped per build',
          notes: '50% deposit to start.',
        },
        {
          name: '7-Day White-Label Agency Builds',
          price: '$2,500',
          turnaround: '7 days',
          notes: 'Fixed-scope frontend build under your agency brand.',
        },
      ],
    },
    {
      tier: 3,
      name: 'Operations Audits & Retainers',
      offers: [
        {
          name: 'Fixed 7-Day Operations & Time-Leak Audit + 1st Workflow Fix',
          price: '$750–$1,500',
          turnaround: '7 days',
          notes: 'Maps workflow and close bottlenecks, then ships the first fix.',
        },
        {
          name: 'Operations Retainer',
          price: '$1,000/mo',
          turnaround: 'Ongoing',
          notes: 'Backed by SAP, QuickBooks, Zoho Books, IFS, and Sage 100 experience.',
        },
      ],
    },
    {
      tier: 4,
      name: 'Loose Ends OS Platform',
      offers: [
        {
          name: 'Loose Ends OS',
          price: '$199/mo',
          turnaround: 'Single shop, unlimited seats',
          notes: 'Human approval before every customer write and 1-Click Undo.',
        },
        {
          name: 'CPA Firm Partner',
          price: '$499/mo',
          turnaround: 'Multi-client review queue',
          notes: 'Read-only CSV exception review across client accounts.',
        },
      ],
    },
  ],
} as const

let pendingInquiryPrefill: InquiryPrefillPayload | null = null

function pickString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function sanitizeInquiryPrefill(raw: unknown): InquiryPrefillPayload {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
  const payload: InquiryPrefillPayload = {}
  const name = pickString(input.name)
  const business = pickString(input.business)
  const email = pickString(input.email)
  const phone = pickString(input.phone)
  const businessType = pickString(input.businessType)
  const notes = pickString(input.notes)

  if (name) payload.name = name
  if (business) payload.business = business
  if (email) payload.email = email
  if (phone) payload.phone = phone
  if (businessType) payload.businessType = businessType
  if (notes) payload.notes = notes
  return payload
}

export function dispatchInquiryPrefill(raw: unknown): InquiryPrefillPayload {
  const payload = sanitizeInquiryPrefill(raw)
  pendingInquiryPrefill = payload
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent<InquiryPrefillPayload>(PREFILL_INQUIRY_EVENT, { detail: payload }))
  }
  return payload
}

export function consumePendingInquiryPrefill(): InquiryPrefillPayload | null {
  const payload = pendingInquiryPrefill
  pendingInquiryPrefill = null
  return payload
}

function getModelContext(): DocumentModelContext | null {
  if (
    typeof document !== 'undefined' &&
    'modelContext' in document &&
    typeof (document as DocumentWithModelContext).modelContext?.registerTool === 'function'
  ) {
    return (document as DocumentWithModelContext).modelContext ?? null
  }
  return null
}

/**
 * Progressively registers read/prefill WebMCP tools when the host browser exposes
 * `document.modelContext.registerTool`. Returns a safe cleanup callback.
 */
export function registerLooseEndsWebMcpTools({
  navigate,
}: {
  navigate: (to: string) => void
}): () => void {
  const modelContext = getModelContext()
  if (!modelContext) {
    return () => {}
  }

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'looseends_get_offers',
      description:
        'Return Loose Ends OS pricing tiers, deliverables, ERP experience, contact details, and read-only CSV policy.',
      inputSchema: {
        type: 'object',
        properties: {
          tier: {
            type: 'integer',
            enum: [1, 2, 3, 4],
            description: 'Optional offer layer filter (1 through 4).',
          },
        },
        additionalProperties: false,
      },
      execute: (args) => {
        const tierFilter = args && typeof args === 'object' ? args.tier : undefined
        if (typeof tierFilter === 'number' && [1, 2, 3, 4].includes(tierFilter)) {
          return {
            ...LOOSE_ENDS_PUBLIC_OFFERS,
            tiers: LOOSE_ENDS_PUBLIC_OFFERS.tiers.filter(item => item.tier === tierFilter),
          }
        }
        return LOOSE_ENDS_PUBLIC_OFFERS
      },
    },
    {
      name: 'looseends_open_csv_check',
      description:
        'Navigate to the 100% browser-local, read-only CSV leak checker at /check (zero logins, zero server uploads).',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: () => {
        navigate('/check')
        return {
          ok: true,
          route: '/check',
          browserLocal: true,
          loginsRequired: false,
          serverUploads: 0,
        }
      },
    },
    {
      name: 'looseends_prefill_inquiry',
      description:
        'Navigate to the Loose Ends OS read-only audit inquiry form and prefill fields without submitting.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Contact name.' },
          business: { type: 'string', description: 'Company or shop name.' },
          email: { type: 'string', description: 'Work email address.' },
          phone: { type: 'string', description: 'Direct phone number.' },
          businessType: { type: 'string', description: 'Trade or industry label.' },
          notes: { type: 'string', description: 'Billing or operations gaps to review.' },
        },
        additionalProperties: false,
      },
      execute: (args) => {
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          navigate('/')
        }
        const prefilled = dispatchInquiryPrefill(args)
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(() => {
            document.querySelector('#audit')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          })
        }
        return {
          ok: true,
          prefilledFields: Object.keys(prefilled),
          submitted: false,
        }
      },
    },
  ]

  const cleanupCallbacks: Array<() => void> = []

  for (const tool of tools) {
    try {
      const handle = modelContext.registerTool(tool)
      if (typeof handle === 'function') {
        cleanupCallbacks.push(handle)
      } else if (handle && typeof handle.unregister === 'function') {
        cleanupCallbacks.push(() => handle.unregister?.())
      } else if (typeof modelContext.unregisterTool === 'function') {
        const unregister = modelContext.unregisterTool.bind(modelContext)
        cleanupCallbacks.push(() => unregister(tool.name))
      }
    } catch {
      // Progressive enhancement: ignore unsupported draft WebMCP errors in host browsers.
    }
  }

  return () => {
    for (const cleanup of cleanupCallbacks) {
      try {
        cleanup()
      } catch {
        // Ignore teardown errors from host WebMCP implementations.
      }
    }
  }
}
