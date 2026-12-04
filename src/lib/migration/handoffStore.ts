import type { MigrationFileInput } from './types'

export interface PendingMigrationCsv {
  fileName: string
  csvText: string
}

let pendingCsv: PendingMigrationCsv | null = null
let pendingFiles: MigrationFileInput[] | null = null

export function setPendingMigrationCsv(input: PendingMigrationCsv): void {
  pendingCsv = input
}

export function consumePendingMigrationCsv(): PendingMigrationCsv | null {
  const value = pendingCsv
  pendingCsv = null
  return value
}

export function setPendingMigrationFiles(files: MigrationFileInput[]): void {
  pendingFiles = files
}

export function consumePendingMigrationFiles(): MigrationFileInput[] | null {
  const value = pendingFiles
  pendingFiles = null
  return value
}
