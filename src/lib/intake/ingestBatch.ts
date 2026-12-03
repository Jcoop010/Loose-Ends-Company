import { parseIntakeSource, parseIntakeText, type ParsedIntakeSource } from './batchFormats.ts'
import type { CanonicalEntity, MappableField } from './canonical.ts'
import {
  buildMergePreview,
  type ExistingCanonicalRecord,
  type MergePreview,
  type MergeResolution,
} from './mergeEngine.ts'
import { mapIntakeSources, type MappedRecord, type MappedSource } from './schemaMap.ts'

export interface IngestPreparation {
  sources: ParsedIntakeSource[]
  mapped: MappedSource[]
  records: MappedRecord[]
  preview: MergePreview
}

export async function prepareIngestBatch(input: {
  files?: Array<{ fileName: string; text?: string; bytes?: Uint8Array }>
  paste?: string
  preset?: string
  existing?: readonly ExistingCanonicalRecord[]
  entityOverrides?: Readonly<Record<string, CanonicalEntity>>
  columnOverrides?: Readonly<Record<string, Readonly<Record<string, MappableField | 'source_metadata'>>>>
  resolutions?: Readonly<Record<string, MergeResolution>>
}): Promise<IngestPreparation> {
  const sources: ParsedIntakeSource[] = []
  for (const file of input.files ?? []) {
    sources.push(await parseIntakeSource(file))
  }
  if (input.paste && input.paste.trim()) {
    sources.push(parseIntakeText('paste.txt', input.paste))
  }
  const mapped = mapIntakeSources(sources, {
    preset: input.preset ?? 'auto',
    entityOverrides: input.entityOverrides,
    columnOverrides: input.columnOverrides,
  })
  const records = mapped.flatMap(source => source.records)
  const preview = buildMergePreview(records, input.existing ?? [], input.resolutions)
  return { sources, mapped, records, preview }
}
