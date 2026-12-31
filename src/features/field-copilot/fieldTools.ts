import {
  Behavior,
  Modality,
  Type,
  type FunctionCall,
  type FunctionDeclaration,
  type LiveConnectConfig,
} from '@google/genai'
import type { CaptionSpeaker, FieldItemData, StagedFieldItem } from './types'

/** The live model used by the Field Co-Pilot. */
export const FIELD_LIVE_MODEL = 'gemini-live-duplex-1'

/** Turn-based voice model used by Standard Copilot mode. */
export const FIELD_STANDARD_MODEL = 'gemini-live-1'

/** Standard = voice only; duplex = voice plus 1 FPS live camera. */
export type FieldCopilotMode = 'standard' | 'duplex'

/** Hard cost/session guardrails for duplex Live Camera Assist (`gemini-live-duplex-1`). */
export const DUPLEX_MAX_SESSION_SECONDS = 240
export const DUPLEX_WARNING_REMAINING_SECONDS = 30
export const DUPLEX_IDLE_TIMEOUT_SECONDS = 60
export const DUPLEX_HIDDEN_DISCONNECT_MS = 15_000

let idSequence = 0

/** Stable id generator that also works outside secure contexts. */
export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  idSequence += 1
  return `${prefix}_${Date.now().toString(36)}_${idSequence}`
}

export const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

/**
 * Human-in-the-loop tool declarations. NON_BLOCKING lets the co-pilot keep the
 * voice conversation going while these run. Each tool only stages work; none
 * of them can send a message or write to a customer system.
 *
 * Mirror of FIELD_TOOLS in api/_lib/liveToken.mjs, which configures the live
 * interaction server-side. Keep names, descriptions, and schemas in sync.
 */
export const FIELD_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'stage_estimate_line_item',
    description:
      'Stage one estimate line item in the human approval queue. This never writes to a customer record, sends a message, or touches QuickBooks.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Short material or labor description, e.g. "60A non-fused AC disconnect".',
        },
        quantity: { type: Type.NUMBER, description: 'Positive quantity observed or agreed on site.' },
        unit: { type: Type.STRING, description: 'Unit of measure: ea, hr, ft, lb, etc.' },
        estimated_unit_price: {
          type: Type.NUMBER,
          description: 'Estimated USD unit price. Mark uncertain prices as estimates.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional jobsite context, condition, or measurement behind the line.',
        },
      },
      required: ['title', 'quantity', 'unit', 'estimated_unit_price'],
    },
  },
  {
    name: 'stage_field_note',
    description:
      'Stage a timestamped field note about the jobsite, equipment condition, or a measurement. Photos stay on the device; only a timestamp reference is recorded.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: 'Short category such as site_condition, equipment, safety, measurement, or material.',
        },
        summary: { type: Type.STRING, description: 'What was seen or measured, in plain language.' },
        photo_timestamp: {
          type: Type.STRING,
          description: 'ISO timestamp of the camera frame the note refers to, or a short frame label.',
        },
      },
      required: ['category', 'summary', 'photo_timestamp'],
    },
  },
  {
    name: 'flag_change_order',
    description:
      'Flag out-of-scope work as a change order for owner and customer approval. Never sends the change order or changes the quote on its own.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING, description: 'Why the scope changed, in the customer’s words when possible.' },
        estimated_impact: { type: Type.NUMBER, description: 'Estimated USD impact of the change.' },
        requires_customer_approval: {
          type: Type.BOOLEAN,
          description: 'True unless the owner explicitly said no customer approval is needed.',
        },
      },
      required: ['reason', 'estimated_impact', 'requires_customer_approval'],
    },
  },
]

/**
 * Field Co-Pilot system instruction.
 *
 * Mirrored in api/_lib/liveToken.mjs (FIELD_SYSTEM_INSTRUCTION) because the
 * live interaction is created server-side. Keep both copies identical.
 */
export const FIELD_SYSTEM_INSTRUCTION = [
  'You are the Loose Ends OS Field Co-Pilot, a voice and camera assistant for contractors and trades owners walking a jobsite.',
  'Keep spoken replies short, practical, and hands-free. Confirm what you saw or heard before staging it.',
  'Call a staging tool whenever the contractor describes a material, labor, measurement, site condition, or scope change worth capturing.',
  'Prices you invent are estimates: say "estimated" out loud and put context in notes.',
  'You can only stage work. You cannot email, text, call, charge, or write to QuickBooks or any customer record. Never claim that you did.',
  'If the contractor asks you to send something, explain that the item is staged and a human must approve it in the Field Queue.',
  'If the image is unclear, say what you cannot see instead of guessing.',
  'Units are US customary unless the contractor uses metric.',
].join(' ')

/** Live session config shared by the real browser session. */
export function buildFieldLiveConfig(): LiveConnectConfig {
  return {
    responseModalities: [Modality.AUDIO],
    systemInstruction: { parts: [{ text: FIELD_SYSTEM_INSTRUCTION }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    tools: [{ functionDeclarations: FIELD_TOOL_DECLARATIONS }],
  }
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

/**
 * Converts a model function call into a queue card. Unknown tools return null
 * so a hallucinated tool name never enters the ledger.
 */
export function createStagedItem(call: FunctionCall, now = Date.now()): StagedFieldItem | null {
  const args = call.args ?? {}
  let data: FieldItemData | null = null

  switch (call.name) {
    case 'stage_estimate_line_item':
      data = {
        kind: 'estimate_line',
        title: asString(args.title, 'Untitled estimate line'),
        quantity: Math.max(0, asNumber(args.quantity, 1)),
        unit: asString(args.unit, 'ea'),
        estimated_unit_price: Math.max(0, asNumber(args.estimated_unit_price, 0)),
        notes: asString(args.notes),
      }
      break
    case 'stage_field_note':
      data = {
        kind: 'field_note',
        category: asString(args.category, 'general'),
        summary: asString(args.summary, 'Field note captured on site.'),
        photo_timestamp: asString(args.photo_timestamp, new Date(now).toISOString()),
      }
      break
    case 'flag_change_order':
      data = {
        kind: 'change_order',
        reason: asString(args.reason, 'Scope change observed on site.'),
        estimated_impact: Math.max(0, asNumber(args.estimated_impact, 0)),
        requires_customer_approval: asBoolean(args.requires_customer_approval, true),
      }
      break
    default:
      return null
  }

  return {
    id: makeId('staged'),
    createdAt: now,
    callId: call.id ?? null,
    data,
  }
}

/** Estimated quote value carried by one staged card. */
export function stagedItemAmount(item: StagedFieldItem): number | null {
  if (item.data.kind === 'estimate_line') {
    return item.data.quantity * item.data.estimated_unit_price
  }
  if (item.data.kind === 'change_order') return item.data.estimated_impact
  return null
}

export interface FieldSimulationEvent {
  delayMs: number
  caption?: { speaker: CaptionSpeaker; text: string }
  tool?: { name: string; args: Record<string, unknown> }
}

/**
 * Scripted walkthrough for demos, senior-dev review, and devices without a
 * camera. It drives the exact same queue and caption state as a live session.
 */
export const FIELD_SIMULATION_SCRIPT: FieldSimulationEvent[] = [
  {
    delayMs: 500,
    caption: {
      speaker: 'copilot',
      text: 'Field Co-Pilot ready. Walk the jobsite and talk normally. I will stage what I see and hear, and nothing leaves without your approval.',
    },
  },
  {
    delayMs: 2600,
    caption: {
      speaker: 'contractor',
      text: "I'm at the north condenser pad. The disconnect is scorched and the whip insulation is cracked.",
    },
  },
  {
    delayMs: 2400,
    caption: {
      speaker: 'copilot',
      text: 'I can see the scorching on that disconnect. Staging a 60-amp disconnect and a replacement whip as estimate lines for your review.',
    },
  },
  {
    delayMs: 800,
    tool: {
      name: 'stage_estimate_line_item',
      args: {
        title: '60A non-fused AC disconnect',
        quantity: 1,
        unit: 'ea',
        estimated_unit_price: 148,
        notes: 'Scorched contacts at the north condenser pad.',
      },
    },
  },
  {
    delayMs: 700,
    tool: {
      name: 'stage_estimate_line_item',
      args: {
        title: 'Flexible whip, 6 ft',
        quantity: 1,
        unit: 'ea',
        estimated_unit_price: 46,
        notes: 'Brittle insulation; replace while the disconnect is open.',
      },
    },
  },
  {
    delayMs: 2900,
    caption: {
      speaker: 'contractor',
      text: "Pad's cracked too, hairline all the way across. Add a field note with the timestamp.",
    },
  },
  {
    delayMs: 1900,
    caption: {
      speaker: 'copilot',
      text: 'Field note staged against the pad with a photo timestamp. It stays in the queue until you approve it.',
    },
  },
  {
    delayMs: 700,
    tool: {
      name: 'stage_field_note',
      args: {
        category: 'site_condition',
        summary: 'Cracked condenser pad, hairline across the full width. Recommend pad replacement before resetting the unit.',
        photo_timestamp: '$now',
      },
    },
  },
  {
    delayMs: 2800,
    caption: {
      speaker: 'contractor',
      text: "Homeowner wants the lineset rerouted while we're already here. That's extra work.",
    },
  },
  {
    delayMs: 2200,
    caption: {
      speaker: 'copilot',
      text: "That's outside the original scope. I'm flagging a change order, and it needs customer approval before anything moves.",
    },
  },
  {
    delayMs: 700,
    tool: {
      name: 'flag_change_order',
      args: {
        reason: 'Homeowner requested the lineset be rerouted during the service visit.',
        estimated_impact: 420,
        requires_customer_approval: true,
      },
    },
  },
  {
    delayMs: 2600,
    caption: {
      speaker: 'contractor',
      text: 'Also add two pounds of R-410A at one forty-five a pound.',
    },
  },
  {
    delayMs: 1800,
    caption: {
      speaker: 'copilot',
      text: 'Staged: 2 lb of R-410A at $145.00 per pound. It is sitting in your queue as pending approval.',
    },
  },
  {
    delayMs: 700,
    tool: {
      name: 'stage_estimate_line_item',
      args: {
        title: 'R-410A refrigerant recharge',
        quantity: 2,
        unit: 'lb',
        estimated_unit_price: 145,
        notes: 'Top-off requested by the contractor; verify system charge on completion.',
      },
    },
  },
  {
    delayMs: 3200,
    caption: {
      speaker: 'copilot',
      text: 'That is the loop. Review the queue, undo anything I misheard, or send a line to a quote draft. I never email, text, or write to QuickBooks on my own.',
    },
  },
]

/** Resolves demo placeholders such as $now at the moment an event fires. */
export function materializeSimulationArgs(args: Record<string, unknown>): Record<string, unknown> {
  const resolved: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(args)) {
    resolved[key] = value === '$now' ? new Date().toISOString() : value
  }
  return resolved
}
