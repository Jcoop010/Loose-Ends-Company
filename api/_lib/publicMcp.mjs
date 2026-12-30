export const MCP_PROTOCOL_VERSION = '2025-03-26'

const SERVER_NAME = 'loose-ends-os-public-mcp'
const SERVER_VERSION = '1.0.0'

export const CONTACT_AND_BOOKING = Object.freeze({
  brand: 'Loose Ends OS',
  founder: 'Justin Cooper',
  location: 'Parkersburg, WV',
  email: 'justin@looseendsos.app',
  phone: '(304) 483-2253',
  websiteUrl: 'https://www.looseendsos.app',
  checkUrl: 'https://looseendsos.app/check',
  workUrl: 'https://www.looseendsos.app/work',
  mcpUrl: 'https://www.looseendsos.app/.well-known/mcp',
  llmsTxtUrl: 'https://www.looseendsos.app/llms.txt',
  stripeLaunchDepositUrl: 'https://buy.stripe.com/28E9AU2de1IybT64Fy7Zu0a',
  accessPolicy:
    'Read-only CSV only for /check and audits. I never request QuickBooks, Jobber, ServiceTitan, or Gusto logins.',
})

export const OFFER_TIERS = Object.freeze([
  Object.freeze({
    tier: 1,
    name: 'Fast Proof & Rescue',
    offers: Object.freeze([
      Object.freeze({
        name: 'Read-Only CSV Cash & Close Sweep',
        price: '$249',
        billing: 'one-time',
        turnaround: '48 hours',
        deliverables: Object.freeze([
          'Read-only review of exported anonymized CSV data (zero logins)',
          'Ranked list of unbilled work, overdue receivables, and close leaks',
          'Plain-English next-step action list',
        ]),
        requirements: 'Read-only CSV export only; no QuickBooks, Jobber, ServiceTitan, or Gusto logins.',
      }),
      Object.freeze({
        name: '48-Hr Mobile Website Rescue',
        price: '$500',
        billing: 'one-time',
        turnaround: '48 hours',
        deliverables: Object.freeze([
          'Mobile layout, spacing, and overflow fixes',
          'Speed, tap-target, and click-to-call conversion fixes',
          'Focused lead-capture path repair',
        ]),
      }),
    ]),
  }),
  Object.freeze({
    tier: 2,
    name: 'Custom Web Builds',
    offers: Object.freeze([
      Object.freeze({
        name: 'Custom-Engineered Next.js Websites',
        price: '$2,500–$4,500',
        billing: '50% deposit to start',
        turnaround: 'Scoped per build',
        deliverables: Object.freeze([
          'Fast, mobile-first custom Next.js website',
          'Clean lead capture, technical SEO, and accessibility baseline',
          'Direct engineering by Justin Cooper',
        ]),
      }),
      Object.freeze({
        name: '7-Day White-Label Agency Builds',
        price: '$2,500',
        billing: 'fixed',
        turnaround: '7 days',
        deliverables: Object.freeze([
          'Agency-ready frontend build delivered under your brand',
          'Responsive desktop and mobile QA',
          'Clean handoff-ready codebase',
        ]),
      }),
    ]),
  }),
  Object.freeze({
    tier: 3,
    name: 'Operations Audits & Retainers',
    offers: Object.freeze([
      Object.freeze({
        name: 'Fixed 7-Day Operations & Time-Leak Audit + 1st Workflow Fix',
        price: '$750–$1,500',
        billing: 'fixed',
        turnaround: '7 days',
        deliverables: Object.freeze([
          'Workflow and month-end time-leak map from read-only exports',
          'Prioritized bottleneck breakdown across quoting, billing, and close',
          'First agreed workflow fix built and delivered',
        ]),
      }),
      Object.freeze({
        name: 'Operations Retainer',
        price: '$1,000/mo',
        billing: 'monthly',
        turnaround: 'Ongoing',
        deliverables: Object.freeze([
          'Ongoing reconciliation checks and workflow improvements',
          'Practical operations support backed by SAP, QuickBooks, Zoho Books, IFS, and Sage 100 experience',
        ]),
      }),
    ]),
    erpExperience: Object.freeze(['SAP', 'QuickBooks', 'Zoho Books', 'IFS', 'Sage 100']),
  }),
  Object.freeze({
    tier: 4,
    name: 'Loose Ends OS Platform',
    offers: Object.freeze([
      Object.freeze({
        name: 'Loose Ends OS',
        price: '$199/mo',
        billing: 'monthly, unlimited seats',
        turnaround: 'Immediate after onboarding',
        deliverables: Object.freeze([
          'Single-shop operations OS with unlimited seats',
          'Command Center, CRM, Quotes & E-Sign, Invoices & AR',
          'Agent Ledger with 1-Click Undo and human approval before every customer write',
        ]),
      }),
      Object.freeze({
        name: 'CPA Firm Partner',
        price: '$499/mo',
        billing: 'monthly',
        turnaround: 'Immediate after onboarding',
        deliverables: Object.freeze([
          'Multi-client review queue for CPAs and bookkeeping firms',
          'Read-only CSV exception surfacing without autonomous ledger writes',
          'Human-in-the-loop approval guardrails per client',
        ]),
      }),
    ]),
  }),
])

export const LIVE_WORK = Object.freeze({
  brand: 'Loose Ends OS',
  portfolioUrl: 'https://www.looseendsos.app/work',
  featuredLinks: Object.freeze([
    Object.freeze({
      title: 'Loose Ends OS Live Work',
      url: 'https://www.looseendsos.app/work',
      summary: 'Live portfolio of custom engineering builds and interactive product demos.',
    }),
    Object.freeze({
      title: 'Al Cardwell Music',
      url: 'https://alcardwell-music.vercel.app',
      summary: 'Live artist site featuring custom responsive design and persistent audio playback.',
    }),
  ]),
  anonymizedCapabilities: Object.freeze([
    Object.freeze({
      capability: 'Interactive 3D configurators',
      description: 'Browser-rendered product and option configurators built for mobile and desktop.',
    }),
    Object.freeze({
      capability: 'NDT inspection lenses',
      description: 'Interactive visual inspection and detail-zoom tools for technical and industrial demos.',
    }),
    Object.freeze({
      capability: 'Persistent audio',
      description: 'Continuous playback across navigation without interrupting the listening session.',
    }),
    Object.freeze({
      capability: 'Mobile lead drawers',
      description: 'Fast, thumb-friendly quote and inquiry drawers tuned for field and mobile visitors.',
    }),
  ]),
})

const READ_ONLY_ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
})

export const PUBLIC_MCP_TOOLS = Object.freeze([
  Object.freeze({
    name: 'get_services_and_pricing',
    description:
      'Returns structured JSON of all 5 Loose Ends OS Commercial Model tiers (4 paid service & platform tiers plus $0 Self-Serve Evaluation at /demo and /check), deliverables, turnaround times, ERP background, and read-only CSV policy.',
    inputSchema: {
      type: 'object',
      properties: {
        tier: {
          type: 'integer',
          enum: [1, 2, 3, 4],
          description: 'Optional tier filter (1: Fast Proof & Rescue, 2: Custom Web Builds, 3: Operations Audits & Retainers, 4: Loose Ends OS Platform).',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  }),
  Object.freeze({
    name: 'list_live_work',
    description:
      'Returns live public portfolio URLs and anonymized capability highlights built by Justin Cooper at Loose Ends OS.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  }),
  Object.freeze({
    name: 'get_contact_and_booking',
    description:
      'Returns verified Loose Ends OS contact details, /check URL, /work URL, and the Stripe Launch Deposit link.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  }),
])

export const PUBLIC_MCP_DISCOVERY = Object.freeze({
  name: 'Loose Ends OS Public MCP',
  server: SERVER_NAME,
  version: SERVER_VERSION,
  protocolVersion: MCP_PROTOCOL_VERSION,
  brand: 'Loose Ends OS',
  founder: 'Justin Cooper',
  location: 'Parkersburg, WV',
  endpoint: CONTACT_AND_BOOKING.mcpUrl,
  llmsTxt: CONTACT_AND_BOOKING.llmsTxtUrl,
  transport: 'streamable-http',
  auth: 'none',
  permissions: 'read-only',
  methods: Object.freeze(['initialize', 'ping', 'tools/list', 'tools/call']),
  tools: PUBLIC_MCP_TOOLS.map(tool => ({
    name: tool.name,
    description: tool.description,
  })),
  contact: {
    email: CONTACT_AND_BOOKING.email,
    phone: CONTACT_AND_BOOKING.phone,
  },
})

function rpcSuccess(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

function toolResult(payload) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
  }
}

function runPublicTool(name, rawArgs) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {}

  if (name === 'get_services_and_pricing') {
    const requestedTier = args.tier
    if (requestedTier !== undefined && requestedTier !== null) {
      if (![1, 2, 3, 4].includes(requestedTier)) {
        return { error: 'tier must be an integer between 1 and 4.' }
      }
      const match = OFFER_TIERS.filter(item => item.tier === requestedTier)
      return {
        value: {
          brand: 'Loose Ends OS',
          founder: 'Justin Cooper',
          erpExperience: ['SAP', 'QuickBooks', 'Zoho Books', 'IFS', 'Sage 100'],
          readOnlyPolicy: CONTACT_AND_BOOKING.accessPolicy,
          commercialTierCount: 5,
          selfServeEvaluation: {
            tier: 0,
            name: 'Self-Serve Evaluation',
            price: '$0',
            demoUrl: 'https://www.looseendsos.app/demo',
            checkUrl: 'https://www.looseendsos.app/check',
            optionalSweep: '$249 48-hr CSV cash & close sweep',
          },
          tiers: match,
        },
      }
    }

    return {
      value: {
        brand: 'Loose Ends OS',
        founder: 'Justin Cooper',
        erpExperience: ['SAP', 'QuickBooks', 'Zoho Books', 'IFS', 'Sage 100'],
        readOnlyPolicy: CONTACT_AND_BOOKING.accessPolicy,
        commercialTierCount: 5,
        selfServeEvaluation: {
          tier: 0,
          name: 'Self-Serve Evaluation',
          price: '$0',
          demoUrl: 'https://www.looseendsos.app/demo',
          checkUrl: 'https://www.looseendsos.app/check',
          optionalSweep: '$249 48-hr CSV cash & close sweep',
        },
        tiers: OFFER_TIERS,
      },
    }
  }

  if (name === 'list_live_work') {
    return { value: LIVE_WORK }
  }

  if (name === 'get_contact_and_booking') {
    return { value: CONTACT_AND_BOOKING }
  }

  return { error: `Unknown tool: ${String(name)}` }
}

export function executePublicMcpRpc(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { status: 400, body: rpcError(null, -32600, 'Invalid Request: expected a JSON-RPC object.') }
  }

  const { jsonrpc, id, method, params } = payload
  const hasId = Object.prototype.hasOwnProperty.call(payload, 'id') && id !== undefined

  if (jsonrpc !== '2.0' || typeof method !== 'string' || method.length === 0) {
    return {
      status: 400,
      body: rpcError(hasId ? id : null, -32600, 'Invalid Request: jsonrpc must be "2.0" and method must be a string.'),
    }
  }

  if (method === 'notifications/initialized' && !hasId) {
    return { status: 202, body: null }
  }

  if (method === 'initialize') {
    const requestedVersion =
      params && typeof params === 'object' && typeof params.protocolVersion === 'string'
        ? params.protocolVersion
        : MCP_PROTOCOL_VERSION
    return {
      status: 200,
      body: rpcSuccess(id ?? null, {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: {
            listChanged: false,
          },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
        instructions:
          'Public read-only MCP endpoint for Loose Ends OS (Justin Cooper, Parkersburg, WV). Provides pricing tiers, live work links, and contact/booking information. Never requests accounting logins or writes to external systems.',
      }),
    }
  }

  if (method === 'ping') {
    return { status: 200, body: rpcSuccess(id ?? null, {}) }
  }

  if (method === 'tools/list') {
    return { status: 200, body: rpcSuccess(id ?? null, { tools: PUBLIC_MCP_TOOLS }) }
  }

  if (method === 'tools/call') {
    const toolName = params && typeof params === 'object' ? params.name : undefined
    if (typeof toolName !== 'string' || toolName.length === 0) {
      return {
        status: 200,
        body: rpcError(id ?? null, -32602, 'Invalid params: tool name is required.'),
      }
    }
    const toolArgs = params && typeof params === 'object' ? params.arguments : undefined
    const outcome = runPublicTool(toolName, toolArgs)
    if (outcome.error) {
      return {
        status: 200,
        body: rpcError(id ?? null, -32602, `Invalid params: ${outcome.error}`),
      }
    }
    return {
      status: 200,
      body: rpcSuccess(id ?? null, toolResult(outcome.value)),
    }
  }

  return {
    status: 200,
    body: rpcError(id ?? null, -32601, `Method not found: ${method}`),
  }
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id')
}
