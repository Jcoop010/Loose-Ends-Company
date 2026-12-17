export type CaptionSpeaker = 'contractor' | 'copilot'

export interface CaptionLine {
  id: string
  speaker: CaptionSpeaker
  text: string
  /** Open lines keep receiving transcription chunks until the turn ends. */
  open: boolean
}

export type FieldItemKind = 'estimate_line' | 'field_note' | 'change_order'

export interface EstimateLineData {
  kind: 'estimate_line'
  title: string
  quantity: number
  unit: string
  estimated_unit_price: number
  notes: string
}

export interface FieldNoteData {
  kind: 'field_note'
  category: string
  summary: string
  photo_timestamp: string
}

export interface ChangeOrderData {
  kind: 'change_order'
  reason: string
  estimated_impact: number
  requires_customer_approval: boolean
}

export type FieldItemData = EstimateLineData | FieldNoteData | ChangeOrderData

export interface StagedFieldItem {
  id: string
  createdAt: number
  callId: string | null
  data: FieldItemData
}

export type FieldMode = 'idle' | 'connecting' | 'live' | 'simulated' | 'ended'

export interface QuoteDraft {
  id: string
  createdAt: number
  items: StagedFieldItem[]
}
