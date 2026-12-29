import { useEffect } from 'react'
import { useAppRouter } from '../../state/RouterContext'
import { registerLooseEndsWebMcpTools } from '../../lib/webMcp'

/**
 * Mounts progressive-enhancement WebMCP tools on browsers exposing
 * `document.modelContext.registerTool`. Renders nothing.
 */
export function WebMcpBridge(): null {
  const { navigate } = useAppRouter()

  useEffect(() => {
    return registerLooseEndsWebMcpTools({ navigate })
  }, [navigate])

  return null
}
