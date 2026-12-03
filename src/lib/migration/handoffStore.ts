export interface PendingMigrationCsv {
  fileName: string
  csvText: string
}

let pendingCsv: PendingMigrationCsv | null = null

export function setPendingMigrationCsv(input: PendingMigrationCsv): void {
  pendingCsv = input
}

export function consumePendingMigrationCsv(): PendingMigrationCsv | null {
  const value = pendingCsv
  pendingCsv = null
  return value
}
