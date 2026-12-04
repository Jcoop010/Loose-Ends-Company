import type { ReactElement } from 'react'
import { OperationsOsWorkbench } from './OperationsOsWorkbench'
import { useSession } from '../../../state/SessionContext'

export function OperationsOsPage(): ReactElement {
  const { workspace } = useSession()
  return <OperationsOsWorkbench workspaceId={workspace?.id ?? null} variant="workspace" />
}
