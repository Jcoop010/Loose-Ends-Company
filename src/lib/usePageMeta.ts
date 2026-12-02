import { useEffect } from 'react'

/**
 * Sets the document title and meta description for a public route while it is mounted,
 * then restores the previous values. Copy for each route lives in briefs/002-copy-overhaul.md.
 */
export function usePageMeta(title: string, description: string): void {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const prevTitle = document.title
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const prevDescription = meta?.getAttribute('content') ?? null
    document.title = title
    meta?.setAttribute('content', description)
    return () => {
      document.title = prevTitle
      if (meta && prevDescription !== null) meta.setAttribute('content', prevDescription)
    }
  }, [title, description])
}
