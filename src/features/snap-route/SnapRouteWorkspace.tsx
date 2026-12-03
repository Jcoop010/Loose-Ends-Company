import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  FileText,
  Minus,
  PackagePlus,
  Plus,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  DEFAULT_AUTONOMY_CONFIG,
  type PurchaseOrderItemRecord,
  type PurchaseOrderRecord,
  type Release2InventoryItem,
  type VendorBillRecord,
  type WorkspaceAutonomyConfig,
} from '../../lib/autonomousOs'
import { formatCents } from '../../lib/format'
import {
  applyCaptureCommitLocal,
  buildDownstreamImpactPreview,
  compressCaptureImage,
  evaluateCaptureAutonomy,
  matchCaptureEntities,
  SAMPLE_PACKING_SLIP_IMAGE,
  SAMPLE_PACKING_SLIP_PAYLOAD,
  SAMPLE_VENDOR_BILL_IMAGE,
  SAMPLE_VENDOR_BILL_PAYLOAD,
  undoCaptureCommitLocal,
  validateCaptureDeterministically,
  type CaptureEventRecord,
  type ExtractedCapturePayload,
  type SnapRouteLiveApi,
  type SnapRouteWorkspaceSnapshot,
} from '../../lib/snapRoute'
import { Badge } from '../../components/ui/MetricCard'
import { useToast } from '../../components/ui/Toast'

export interface SnapRouteWorkspaceProps {
  modeContext: 'demo' | 'live'
  workspaceId: string
  inventoryItems: Release2InventoryItem[]
  purchaseOrders: PurchaseOrderRecord[]
  purchaseOrderItems: PurchaseOrderItemRecord[]
  vendorBills: VendorBillRecord[]
  autonomyConfig?: WorkspaceAutonomyConfig
  liveApi?: SnapRouteLiveApi
  onCreateSku?: (sku: string, name: string, unitCostCents: number) => Promise<Release2InventoryItem | null> | Release2InventoryItem | null
  onBarcodeAdjust?: (itemId: string, qtyDelta: number, reason: string) => Promise<void> | void
  onCommitSuccess?: () => Promise<void> | void
  initialTab?: 'barcode' | 'document'
}

export function SnapRouteWorkspace({
  modeContext,
  workspaceId,
  inventoryItems,
  purchaseOrders,
  purchaseOrderItems,
  vendorBills,
  autonomyConfig = DEFAULT_AUTONOMY_CONFIG,
  liveApi,
  onCreateSku,
  onBarcodeAdjust,
  onCommitSuccess,
  initialTab = 'document',
}: SnapRouteWorkspaceProps): React.ReactElement {
  const toast = useToast()

  const [tab, setTab] = useState<'barcode' | 'document'>(initialTab)

  // Barcode Engine State ($0 API cost)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manualCode, setManualCode] = useState('')
  const [barcodeLoading, setBarcodeLoading] = useState(false)
  const [scannedCode, setScannedCode] = useState<string | null>(null)
  const [matchedSku, setMatchedSku] = useState<Release2InventoryItem | null>(null)
  const [skuNotFound, setSkuNotFound] = useState(false)
  const [barcodeQty, setBarcodeQty] = useState(1)
  const [newSkuName, setNewSkuName] = useState('')
  const [newSkuCostDollars, setNewSkuCostDollars] = useState('25.00')
  const [barcodeLastUndo, setBarcodeLastUndo] = useState<{ itemId: string; delta: number; label: string } | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const zxingControlsRef = useRef<{ stop: () => void } | null>(null)

  // Document Snap Engine State
  const [extracting, setExtracting] = useState(false)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const [activeEventId, setActiveEventId] = useState<string | null>(null)
  const [draftPayload, setDraftPayload] = useState<ExtractedCapturePayload | null>(null)
  const [committing, setCommitting] = useState(false)
  const [committedEvent, setCommittedEvent] = useState<CaptureEventRecord | null>(null)
  const [localSnapshot, setLocalSnapshot] = useState<SnapRouteWorkspaceSnapshot>({
    workspace_id: workspaceId,
    inventory_items: inventoryItems,
    purchase_orders: purchaseOrders,
    purchase_order_items: purchaseOrderItems,
    vendor_bills: vendorBills,
    action_ledger: [],
    capture_events: [],
    autonomy_config: autonomyConfig,
  })

  useEffect(() => {
    setLocalSnapshot(prev => ({
      ...prev,
      workspace_id: workspaceId,
      inventory_items: inventoryItems,
      purchase_orders: purchaseOrders,
      purchase_order_items: purchaseOrderItems,
      vendor_bills: vendorBills,
      autonomy_config: autonomyConfig,
    }))
  }, [workspaceId, inventoryItems, purchaseOrders, purchaseOrderItems, vendorBills, autonomyConfig])

  const stopCamera = useCallback(() => {
    if (zxingControlsRef.current) {
      try {
        zxingControlsRef.current.stop()
      } catch {
        // Ignore stop errors
      }
      zxingControlsRef.current = null
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(t => t.stop())
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => () => stopCamera(), [stopCamera])

  const lookupBarcode = useCallback(
    async (rawCode: string) => {
      const clean = rawCode.trim()
      if (!clean) return
      setScannedCode(clean)
      setSkuNotFound(false)
      setBarcodeLoading(true)
      try {
        const needle = clean.toLowerCase().replace(/[^a-z0-9]/g, '')
        let found =
          inventoryItems.find(
            it =>
              ((it as { barcode?: string | null }).barcode ?? '').toLowerCase().replace(/[^a-z0-9]/g, '') === needle ||
              it.sku.toLowerCase().replace(/[^a-z0-9]/g, '') === needle,
          ) ?? null

        if (!found && modeContext === 'live' && liveApi) {
          const res = await liveApi.lookupBarcode(workspaceId, clean)
          found = res.item
        }

        setMatchedSku(found)
        setSkuNotFound(!found)
        if (found) {
          toast.success(`Matched ${found.sku}`, `${found.name} · ${found.on_hand_qty} on hand`)
        }
      } catch (err) {
        toast.error('Barcode lookup failed', err instanceof Error ? err.message : 'Retry scan.')
      } finally {
        setBarcodeLoading(false)
      }
    },
    [inventoryItems, liveApi, modeContext, toast, workspaceId],
  )

  const startCamera = async () => {
    setCameraError(null)
    if (!videoRef.current || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser. Use manual barcode entry below.')
      return
    }
    try {
      setCameraActive(true)
      const reader = new BrowserMultiFormatReader()
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } },
        videoRef.current,
        result => {
          if (result) {
            const text = result.getText()
            if (text && text !== scannedCode) {
              void lookupBarcode(text)
              stopCamera()
            }
          }
        },
      )
      zxingControlsRef.current = controls
    } catch (err) {
      setCameraActive(false)
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera permission denied or unavailable. Enter barcode manually.',
      )
    }
  }

  const handleBarcodeAction = async (delta: number, label: string) => {
    if (!matchedSku || delta === 0) return
    try {
      if (onBarcodeAdjust) {
        await onBarcodeAdjust(matchedSku.id, delta, `Snap & Route: ${label}`)
      }
      setMatchedSku((prev: Release2InventoryItem | null) => (prev ? { ...prev, on_hand_qty: prev.on_hand_qty + delta } : null))
      setBarcodeLastUndo({ itemId: matchedSku.id, delta, label })
      toast.success(
        `${label} logged`,
        `${matchedSku.sku}: ${delta > 0 ? '+' : ''}${delta} units`,
      )
    } catch (err) {
      toast.error('Stock update failed', err instanceof Error ? err.message : 'Retry.')
    }
  }

  const handleUndoBarcode = async () => {
    if (!barcodeLastUndo) return
    try {
      if (onBarcodeAdjust) {
        await onBarcodeAdjust(barcodeLastUndo.itemId, -barcodeLastUndo.delta, `1-Click Undo: ${barcodeLastUndo.label}`)
      }
      if (matchedSku && matchedSku.id === barcodeLastUndo.itemId) {
        setMatchedSku((prev: Release2InventoryItem | null) => (prev ? { ...prev, on_hand_qty: prev.on_hand_qty - barcodeLastUndo.delta } : null))
      }
      toast.info('1-Click Undo complete', `Reversed ${barcodeLastUndo.label}.`)
      setBarcodeLastUndo(null)
    } catch (err) {
      toast.error('Undo failed', err instanceof Error ? err.message : 'Retry.')
    }
  }

  const handleCreateMissingSku = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scannedCode || !newSkuName.trim()) return
    const costCents = Math.max(0, Math.round((Number(newSkuCostDollars) || 0) * 100))
    if (onCreateSku) {
      const created = await onCreateSku(scannedCode.toUpperCase(), newSkuName.trim(), costCents)
      if (created) {
        setMatchedSku(created)
        setSkuNotFound(false)
        setNewSkuName('')
        toast.success('SKU created', `${created.sku} added to inventory catalog.`)
      }
    } else {
      toast.info('Catalog creation requires live inventory callback', `SKU ${scannedCode} staged.`)
    }
  }

  // Document Snap Handlers
  const loadExtractedIntoReview = (
    payload: ExtractedCapturePayload,
    imgUrl: string,
    eventId?: string,
  ) => {
    setDraftPayload(payload)
    setPreviewImage(imgUrl)
    setZoomed(false)
    setCommittedEvent(null)
    setActiveEventId(eventId ?? `cap-${Date.now().toString(36)}`)
  }

  const handleLoadSample = (kind: 'packing_slip' | 'vendor_bill') => {
    if (kind === 'packing_slip') {
      loadExtractedIntoReview(structuredClone(SAMPLE_PACKING_SLIP_PAYLOAD), SAMPLE_PACKING_SLIP_IMAGE)
      toast.info('Sample Packing Slip loaded', 'Matched against open PO with 2-unit short-ship detection.')
    } else {
      loadExtractedIntoReview(structuredClone(SAMPLE_VENDOR_BILL_PAYLOAD), SAMPLE_VENDOR_BILL_IMAGE)
      toast.info('Sample Vendor Bill loaded', 'Cent-verified invoice ready for AP & 3-way match.')
    }
  }

  const handleFileUpload = async (file: File | null | undefined) => {
    if (!file) return
    setExtracting(true)
    setCommittedEvent(null)
    try {
      const compressed = await compressCaptureImage(file)
      if (modeContext === 'live') {
        if (!liveApi) throw new Error('Live Snap & Route client unavailable.')
        const res = await liveApi.extractDocument({
          workspaceId,
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          fileName: file.name,
        })
        loadExtractedIntoReview(res.extracted_payload, compressed.dataUrl, res.capture_event.id)
        toast.success('Document extracted', `Classified as ${res.extracted_payload.document_type.replace(/_/g, ' ')}.`)
      } else {
        // In /demo air-gapped sandbox, preview compressed image with deterministic sample fallback
        loadExtractedIntoReview(structuredClone(SAMPLE_PACKING_SLIP_PAYLOAD), compressed.dataUrl)
        toast.info('Sandbox extraction ready', `Compressed to ${Math.round(compressed.bytes / 1024)} KB (1600px JPEG 0.82).`)
      }
    } catch (err) {
      toast.error('Extraction failed', err instanceof Error ? err.message : 'Retry upload or use sample document.')
    } finally {
      setExtracting(false)
    }
  }

  // Live deterministic matching, validation, impact & autonomy calculations on every edit
  const reviewAnalysis = useMemo(() => {
    if (!draftPayload) return null
    const matched = matchCaptureEntities(draftPayload, {
      inventory_items: localSnapshot.inventory_items,
      purchase_orders: localSnapshot.purchase_orders,
      purchase_order_items: localSnapshot.purchase_order_items,
      vendor_bills: localSnapshot.vendor_bills,
    })
    const validation = validateCaptureDeterministically(draftPayload, matched)
    const impact = buildDownstreamImpactPreview(draftPayload, matched, validation)
    const autonomy = evaluateCaptureAutonomy(draftPayload, validation, autonomyConfig)
    return { matched, validation, impact, autonomy }
  }, [draftPayload, localSnapshot, autonomyConfig])

  const handleCommitCapture = async () => {
    if (!draftPayload || !reviewAnalysis || !activeEventId || committing) return
    if (reviewAnalysis.validation.has_errors) {
      toast.error('Review required', 'Resolve flagged errors before committing.')
      return
    }
    setCommitting(true)
    try {
      if (modeContext === 'live') {
        const commitPayload = {
          document_type: draftPayload.document_type,
          vendor_name: reviewAnalysis.matched.vendor_name ?? draftPayload.header.vendor_name,
          document_number: draftPayload.header.document_number,
          po_id: reviewAnalysis.matched.po_id,
          subtotal_cents: draftPayload.totals.subtotal_cents,
          tax_cents: draftPayload.totals.tax_cents,
          grand_total_cents: draftPayload.totals.grand_total_cents,
          has_discrepancy: reviewAnalysis.validation.has_warnings,
          variance_cents: reviewAnalysis.validation.variance_cents,
          discrepancy_summary: reviewAnalysis.validation.issues[0]?.message ?? null,
          line_items: reviewAnalysis.matched.lines.map((ml, idx) => ({
            inventory_item_id: ml.inventory_item_id,
            po_item_id: ml.po_item_id,
            qty_delta: ml.qty_delta,
            unit_cost_cents: draftPayload.line_items[idx]?.unit_cost_cents ?? 0,
            description: draftPayload.line_items[idx]?.description ?? ml.matched_name ?? 'Item',
          })),
        }
        if (!liveApi) throw new Error('Live Snap & Route client unavailable.')
        const res = await liveApi.commitCapture({
          workspaceId,
          captureEventId: activeEventId,
          commitPayload,
          autonomyMode: reviewAnalysis.autonomy.recommended_mode,
        })
        setCommittedEvent({
          id: activeEventId,
          workspace_id: workspaceId,
          mode: 'document',
          document_type: draftPayload.document_type,
          status: 'committed',
          image_url: previewImage,
          extracted_payload: draftPayload,
          validation_report: reviewAnalysis.validation,
          matched_entities: reviewAnalysis.matched,
          committed_records: null,
          action_ledger_id: res.action_ledger_id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        if (onCommitSuccess) await onCommitSuccess()
      } else {
        const draftEvent: CaptureEventRecord = {
          id: activeEventId,
          workspace_id: workspaceId,
          mode: 'document',
          document_type: draftPayload.document_type,
          status: 'extracted',
          image_url: previewImage,
          extracted_payload: draftPayload,
          validation_report: reviewAnalysis.validation,
          matched_entities: reviewAnalysis.matched,
          committed_records: null,
          action_ledger_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        const seededSnapshot: SnapRouteWorkspaceSnapshot = {
          ...localSnapshot,
          capture_events: [draftEvent, ...localSnapshot.capture_events.filter(e => e.id !== activeEventId)],
        }
        const { nextState, captureEvent } = applyCaptureCommitLocal(
          seededSnapshot,
          activeEventId,
          reviewAnalysis.autonomy.recommended_mode,
        )
        setLocalSnapshot(nextState)
        setCommittedEvent(captureEvent)
      }
      toast.success('Committed cleanly', 'Inventory, PO & Action Ledger updated atomically.')
    } catch (err) {
      toast.error('Commit failed', err instanceof Error ? err.message : 'Retry commit.')
    } finally {
      setCommitting(false)
    }
  }

  const handleUndoCommit = async () => {
    if (!committedEvent) return
    try {
      if (modeContext === 'live') {
        if (!liveApi) throw new Error('Live Snap & Route client unavailable.')
        await liveApi.undoCapture(workspaceId, committedEvent.id)
        if (onCommitSuccess) await onCommitSuccess()
      } else {
        const { nextState, captureEvent } = undoCaptureCommitLocal(localSnapshot, committedEvent.id)
        setLocalSnapshot(nextState)
        setCommittedEvent(captureEvent)
      }
      setCommittedEvent(prev => (prev ? { ...prev, status: 'undone' } : null))
      toast.info('1-Click Undo executed', 'Inventory deltas, PO status & AP draft reversed atomically.')
    } catch (err) {
      toast.error('Undo failed', err instanceof Error ? err.message : 'Retry.')
    }
  }

  return (
    <div className="space-y-5 text-slate-100">
      {/* Two-Engine Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-[#0D1B2A] p-1.5">
        <button
          type="button"
          onClick={() => setTab('document')}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs sm:text-sm font-bold transition touch-target ${
            tab === 'document'
              ? 'bg-[#F2541B] text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Document Snap</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('barcode')
            stopCamera()
          }}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs sm:text-sm font-bold transition touch-target ${
            tab === 'barcode'
              ? 'bg-[#F2541B] text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <ScanBarcode className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Barcode / QR ($0)</span>
        </button>
      </div>

      {/* ENGINE 1: CLIENT-SIDE BARCODE / QR SCANNER */}
      {tab === 'barcode' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#070D17] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">Rear Camera Barcode / QR Scanner</p>
                <p className="text-xs text-slate-400">
                  Instant client-side UPC, EAN, Code-128, Code-39 &amp; QR decoding ($0 API cost).
                </p>
              </div>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 touch-target"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  Stop Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="exec-btn-primary !px-3.5 !py-2 !text-xs touch-target"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Start Rear Camera
                </button>
              )}
            </div>

            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0D1B2A]">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`w-full max-h-64 object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive ? (
                <div className="flex flex-col items-center justify-center py-8 px-4 text-center text-xs text-slate-400">
                  <ScanBarcode className="h-8 w-8 text-[#F2541B] mb-2" aria-hidden="true" />
                  Tap <strong className="text-white mx-1">Start Rear Camera</strong> or enter a barcode below.
                </div>
              ) : null}
            </div>

            {cameraError ? (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {cameraError}
              </p>
            ) : null}

            {/* Manual Barcode Fallback + Quick Demo Chips */}
            <form
              onSubmit={e => {
                e.preventDefault()
                void lookupBarcode(manualCode)
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                placeholder="Enter SKU or UPC/EAN barcode (e.g. CAPACITOR-35/5)"
                className="flex-1 rounded-xl border border-slate-700 bg-[#0D1B2A] px-3 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:border-[#F2541B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={barcodeLoading}
                className="exec-btn-primary !px-4 !text-xs touch-target"
              >
                {barcodeLoading ? 'Looking up…' : 'Lookup'}
              </button>
            </form>

            {inventoryItems.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-400">Quick test SKUs:</span>
                {inventoryItems.slice(0, 3).map(it => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      setManualCode(it.sku)
                      void lookupBarcode(it.sku)
                    }}
                    className="rounded-lg border border-slate-700 bg-[#0D1B2A] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-200 hover:border-[#F2541B]"
                  >
                    {it.sku}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Matched SKU Quick Actions */}
          {matchedSku ? (
            <div className="rounded-2xl border border-slate-700 bg-[#0D1B2A] p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone="emerald">SKU Matched</Badge>
                  <h3 className="mt-1.5 text-base font-bold text-white">{matchedSku.name}</h3>
                  <p className="font-mono text-xs text-slate-400">
                    SKU: {matchedSku.sku} · Cost: {formatCents(matchedSku.unit_cost_cents)} · Bin: {matchedSku.bin_code ?? 'MAIN'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">On Hand</span>
                  <p className="font-mono text-2xl font-extrabold text-white tabular-nums">
                    {matchedSku.on_hand_qty}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-slate-300" htmlFor="barcode-qty-input">
                  Qty:
                </label>
                <input
                  id="barcode-qty-input"
                  type="number"
                  min={1}
                  max={9999}
                  value={barcodeQty}
                  onChange={e => setBarcodeQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                  className="w-20 rounded-xl border border-slate-700 bg-[#070D17] px-2.5 py-2 text-sm font-mono font-bold text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleBarcodeAction(barcodeQty, 'Receive Stock')}
                  className="exec-btn-emerald !px-3.5 !py-2 !text-xs touch-target"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Receive (+{barcodeQty})
                </button>
                <button
                  type="button"
                  onClick={() => void handleBarcodeAction(-barcodeQty, 'Deduct for Job')}
                  className="exec-btn-primary !px-3.5 !py-2 !text-xs touch-target"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  Deduct (-{barcodeQty})
                </button>
                <button
                  type="button"
                  onClick={() => void handleBarcodeAction(0, 'Adjust Count')}
                  className="rounded-xl border border-slate-700 bg-[#070D17] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-[#F2541B] touch-target"
                >
                  Adjust Count
                </button>
              </div>

              {barcodeLastUndo ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs">
                  <span className="text-emerald-200">
                    Logged {barcodeLastUndo.label} ({barcodeLastUndo.delta > 0 ? '+' : ''}
                    {barcodeLastUndo.delta})
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUndoBarcode()}
                    className="inline-flex items-center gap-1 font-bold text-white hover:text-[#FF7849]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    1-Click Undo
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {skuNotFound && scannedCode ? (
            <form
              onSubmit={e => void handleCreateMissingSku(e)}
              className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-amber-200 text-sm font-bold">
                <PackagePlus className="h-4 w-4" aria-hidden="true" />
                Unrecognized Barcode: <span className="font-mono">{scannedCode}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={newSkuName}
                  onChange={e => setNewSkuName(e.target.value)}
                  placeholder="New item name"
                  className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#070D17] px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={newSkuCostDollars}
                  onChange={e => setNewSkuCostDollars(e.target.value)}
                  placeholder="Unit cost $"
                  className="rounded-xl border border-slate-700 bg-[#070D17] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <button type="submit" className="exec-btn-primary !py-2 !px-4 !text-xs touch-target">
                Create New SKU
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {/* ENGINE 2: DOCUMENT SNAP & AUTOFILL */}
      {tab === 'document' ? (
        <div className="space-y-4">
          {/* Upload / Camera Capture Dropzone */}
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault()
              void handleFileUpload(e.dataTransfer.files?.[0])
            }}
            className="rounded-2xl border-2 border-dashed border-slate-700 bg-[#070D17] p-5 text-center space-y-3"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2541B]/15 text-[#F2541B]">
              <Camera className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">
                Snap Packing Slip, PO, Vendor Bill, or Receipt
              </p>
              <p className="text-xs text-slate-400">
                Auto-compressed to 1600px JPEG (0.82) for fast cellular upload &amp; Compliance Vault archiving.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <label className="exec-btn-primary cursor-pointer !px-4 !py-2.5 !text-xs touch-target">
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>{extracting ? 'Extracting…' : 'Take Photo / Choose File'}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  className="sr-only"
                  onChange={e => void handleFileUpload(e.target.files?.[0])}
                />
              </label>

              <button
                type="button"
                onClick={() => handleLoadSample('packing_slip')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1B2A] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#F2541B] touch-target"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F2541B]" aria-hidden="true" />
                Load Sample Packing Slip
              </button>

              <button
                type="button"
                onClick={() => handleLoadSample('vendor_bill')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1B2A] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#F2541B] touch-target"
              >
                <Upload className="h-3.5 w-3.5 text-[#FF7849]" aria-hidden="true" />
                Load Sample Vendor Bill
              </button>
            </div>
          </div>

          {/* SPLIT CONFIRM & ROUTE REVIEW DRAWER */}
          {draftPayload && reviewAnalysis ? (
            <div className="rounded-2xl border border-slate-700 bg-[#0D1B2A] overflow-hidden">
              {/* Top Half: Preview + Proof Status Banner */}
              <div className="border-b border-slate-800 bg-[#070D17] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="brand">
                      {draftPayload.document_type.replace(/_/g, ' ').toUpperCase()}
                    </Badge>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        reviewAnalysis.validation.status === 'CENT-VERIFIED'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      }`}
                    >
                      {reviewAnalysis.validation.status === 'CENT-VERIFIED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {reviewAnalysis.validation.status}
                    </span>
                  </div>

                  {previewImage ? (
                    <button
                      type="button"
                      onClick={() => setZoomed(z => !z)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0D1B2A] px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                      {zoomed ? 'Reset Zoom' : 'Tap to Zoom'}
                    </button>
                  ) : null}
                </div>

                {previewImage ? (
                  <div className="overflow-auto max-h-60 rounded-xl border border-slate-800 bg-slate-950 flex justify-center">
                    <img
                      src={previewImage}
                      alt="Captured document preview"
                      onClick={() => setZoomed(z => !z)}
                      className={`cursor-zoom-in transition-transform duration-200 ${
                        zoomed ? 'scale-150 origin-top' : 'max-h-56 object-contain'
                      }`}
                    />
                  </div>
                ) : null}

                {reviewAnalysis.validation.issues.length > 0 ? (
                  <ul className="space-y-1.5">
                    {reviewAnalysis.validation.issues.map((iss, idx) => (
                      <li
                        key={idx}
                        className={`rounded-lg px-3 py-2 text-xs font-medium border ${
                          iss.severity === 'error'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                            : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {iss.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* Bottom Half: Editable Pre-Filled Form + Downstream Impact */}
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Vendor
                    </label>
                    <input
                      type="text"
                      value={draftPayload.header.vendor_name ?? ''}
                      onChange={e =>
                        setDraftPayload(prev =>
                          prev
                            ? { ...prev, header: { ...prev.header, vendor_name: e.target.value } }
                            : null,
                        )
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold text-white bg-[#070D17] ${
                        reviewAnalysis.validation.flagged_fields.includes('header.vendor_name')
                          ? 'border-amber-400'
                          : 'border-slate-700'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Document #
                    </label>
                    <input
                      type="text"
                      value={draftPayload.header.document_number ?? ''}
                      onChange={e =>
                        setDraftPayload(prev =>
                          prev
                            ? { ...prev, header: { ...prev.header, document_number: e.target.value } }
                            : null,
                        )
                      }
                      className={`w-full rounded-xl border px-3 py-2 font-mono text-xs font-semibold text-white bg-[#070D17] ${
                        reviewAnalysis.validation.flagged_fields.includes('header.document_number')
                          ? 'border-amber-400'
                          : 'border-slate-700'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Matched PO
                    </label>
                    <input
                      type="text"
                      value={draftPayload.header.po_number ?? ''}
                      onChange={e =>
                        setDraftPayload(prev =>
                          prev
                            ? { ...prev, header: { ...prev.header, po_number: e.target.value } }
                            : null,
                        )
                      }
                      className="w-full rounded-xl border border-slate-700 px-3 py-2 font-mono text-xs font-semibold text-white bg-[#070D17]"
                    />
                  </div>
                </div>

                {/* Line Items */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Matched Line Items (Integer Cents)
                  </p>
                  {draftPayload.line_items.map((line, idx) => {
                    const matchedLine = reviewAnalysis.matched.lines[idx]
                    const isFlagged = Boolean(matchedLine?.discrepancy_note) || line.field_confidence < 0.85
                    return (
                      <div
                        key={line.id}
                        className={`rounded-xl border p-3 bg-[#070D17] space-y-2 ${
                          isFlagged ? 'border-amber-400/70' : 'border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">
                              {matchedLine?.matched_sku ?? line.raw_sku ?? 'UNMATCHED'} · {line.description}
                            </p>
                            {matchedLine?.discrepancy_note ? (
                              <p className="text-[11px] font-semibold text-amber-300">
                                {matchedLine.discrepancy_note}
                              </p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                            <label className="text-slate-400">Qty:</label>
                            <input
                              type="number"
                              min={0}
                              value={line.qty_received ?? line.qty_shipped ?? line.qty_ordered ?? 0}
                              onChange={e => {
                                const q = Math.max(0, Number.parseInt(e.target.value, 10) || 0)
                                setDraftPayload(prev => {
                                  if (!prev) return null
                                  const nextLines = prev.line_items.map((l, i) =>
                                    i === idx
                                      ? {
                                          ...l,
                                          qty_received: q,
                                          qty_shipped: q,
                                          line_total_cents: l.unit_cost_cents !== null ? q * l.unit_cost_cents : l.line_total_cents,
                                        }
                                      : l,
                                  )
                                  const newSub = nextLines.reduce((s, l) => s + (l.line_total_cents ?? 0), 0)
                                  return {
                                    ...prev,
                                    line_items: nextLines,
                                    totals: {
                                      ...prev.totals,
                                      subtotal_cents: newSub,
                                      grand_total_cents: newSub + prev.totals.tax_cents + prev.totals.shipping_cents,
                                    },
                                  }
                                })
                              }}
                              className="w-16 rounded-lg border border-slate-700 bg-[#0D1B2A] px-2 py-1 text-right text-white"
                            />
                            {line.line_total_cents !== null ? (
                              <span className="text-slate-200 font-bold">
                                {formatCents(line.line_total_cents)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Downstream Impact Preview */}
                <div className="rounded-xl border border-slate-800 bg-[#070D17] p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF7849]">
                    Downstream Impact Preview
                  </p>
                  <p className="text-xs text-slate-200">• {reviewAnalysis.impact.inventory_summary}</p>
                  {reviewAnalysis.impact.po_summary ? (
                    <p className="text-xs text-slate-200">• {reviewAnalysis.impact.po_summary}</p>
                  ) : null}
                  {reviewAnalysis.impact.ap_summary ? (
                    <p className="text-xs text-slate-200">• {reviewAnalysis.impact.ap_summary}</p>
                  ) : null}
                  <p className="text-xs text-slate-300">• {reviewAnalysis.impact.vault_summary}</p>
                </div>

                {/* Commit or 1-Click Undo */}
                {committedEvent && committedEvent.status === 'committed' ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Committed atomically · Action Ledger #{committedEvent.action_ledger_id}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleUndoCommit()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#0D1B2A] px-3.5 py-2 text-xs font-bold text-white hover:border-[#F2541B] touch-target"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      1-Click Undo
                    </button>
                  </div>
                ) : committedEvent && committedEvent.status === 'undone' ? (
                  <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-semibold text-slate-300">
                    Reverted via 1-Click Undo — all inventory deltas, PO status, and AP draft restored.
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-slate-400">{reviewAnalysis.autonomy.reason}</span>
                    <button
                      type="button"
                      disabled={committing || reviewAnalysis.validation.has_errors}
                      onClick={() => void handleCommitCapture()}
                      className="exec-btn-primary !px-5 !py-2.5 !text-sm touch-target"
                    >
                      {committing
                        ? 'Committing…'
                        : reviewAnalysis.autonomy.eligible_for_full_auto
                          ? 'Auto-Commit Verified Capture'
                          : '1-Tap Approve & Commit'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
