import React, { useCallback, useEffect, useState } from 'react'
import { ScanLine } from 'lucide-react'
import {
  DEFAULT_AUTONOMY_CONFIG,
  type PurchaseOrderItemRecord,
  type PurchaseOrderRecord,
  type Release2InventoryItem,
  type VendorBillRecord,
  type WorkspaceAutonomyConfig,
} from '../../lib/autonomousOs'
import * as autonomousQueries from '../../lib/autonomousOs/queries'
import * as release2Queries from '../../lib/autonomousOs/release2Queries'
import { useSession } from '../../state/SessionContext'
import { snapRouteLiveClient } from '../../lib/snapRoute/client'
import { SnapRouteWorkspace } from './SnapRouteWorkspace'

export function SnapRoutePage(): React.ReactElement {
  const { workspace } = useSession()
  const workspaceId = workspace?.id ?? ''

  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Release2InventoryItem[]>([])
  const [pos, setPos] = useState<PurchaseOrderRecord[]>([])
  const [poItems, setPoItems] = useState<PurchaseOrderItemRecord[]>([])
  const [bills, setBills] = useState<VendorBillRecord[]>([])
  const [autonomyConfig, setAutonomyConfig] = useState<WorkspaceAutonomyConfig>(DEFAULT_AUTONOMY_CONFIG)

  const loadWorkspaceData = useCallback(async () => {
    if (!workspaceId) return
    setLoading(true)
    try {
      const [invData, cfg] = await Promise.all([
        release2Queries.fetchRelease2InventoryData(workspaceId),
        autonomousQueries.fetchWorkspaceAutonomySettings(workspaceId),
      ])
      setItems(invData.inventoryItems)
      setPos(invData.purchaseOrders)
      setPoItems(Array.from(invData.poItemsByPo.values()).flat())
      setBills(invData.vendorBills)
      setAutonomyConfig(cfg)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void loadWorkspaceData()
  }, [loadWorkspaceData])

  if (!workspaceId) {
    return <div className="exec-surface p-6 text-sm text-slate-300">Select a workspace to use Snap &amp; Route.</div>
  }

  return (
    <div className="space-y-6">
      <div className="exec-surface p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2541B]/20 text-[#F2541B]">
            <ScanLine className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Snap &amp; Route Capture</h2>
            <p className="text-xs text-slate-400">
              Scan inventory barcodes ($0) or snap packing slips, POs, and vendor bills with cent-level verification.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="exec-surface p-6 text-sm text-slate-400">Loading workspace catalog &amp; open POs…</div>
      ) : (
        <SnapRouteWorkspace
          modeContext="live"
          workspaceId={workspaceId}
          inventoryItems={items}
          purchaseOrders={pos}
          purchaseOrderItems={poItems}
          vendorBills={bills}
          autonomyConfig={autonomyConfig}
          liveApi={snapRouteLiveClient}
          onCommitSuccess={loadWorkspaceData}
        />
      )}
    </div>
  )
}
