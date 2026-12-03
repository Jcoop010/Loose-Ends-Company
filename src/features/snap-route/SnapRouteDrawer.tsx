import React, { useEffect } from 'react'
import { ScanLine, X } from 'lucide-react'
import { SnapRouteWorkspace, type SnapRouteWorkspaceProps } from './SnapRouteWorkspace'

export interface SnapRouteDrawerProps extends SnapRouteWorkspaceProps {
  open: boolean
  onClose: () => void
}

export function SnapRouteDrawer({
  open,
  onClose,
  ...workspaceProps
}: SnapRouteDrawerProps): React.ReactElement | null {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Snap & Route Capture"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#0D1B2A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2541B]/20 text-[#F2541B]">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Snap &amp; Route</h2>
              <p className="text-xs text-slate-400">
                Barcode Scan · Packing Slip &amp; Invoice Autofill · 1-Click Undo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Snap & Route"
            className="rounded-xl border border-slate-700 bg-[#070D17] p-2 text-slate-300 hover:text-white touch-target"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <SnapRouteWorkspace {...workspaceProps} />
        </div>
      </div>
    </div>
  )
}
