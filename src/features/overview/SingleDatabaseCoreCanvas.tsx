import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Database, ShieldCheck } from 'lucide-react'
import { CORE_OPERATIONAL_NODES, type CoreOperationalNode } from './overviewData'

interface NodePosition {
  id: string
  x: number
  y: number
  radius: number
  node: CoreOperationalNode
}

function computeNodePositions(width: number, height: number): NodePosition[] {
  const cx = width / 2
  const cy = height / 2
  const isCompact = width < 480
  const rx = isCompact ? Math.min(width * 0.31, 130) : Math.min(width * 0.31, 205)
  const ry = isCompact ? Math.min(height * 0.33, 108) : Math.min(height * 0.34, 138)
  const nodeRadius = isCompact ? 17 : 21

  return CORE_OPERATIONAL_NODES.map(node => {
    const rad = (node.angleDeg * Math.PI) / 180
    return {
      id: node.id,
      x: cx + Math.cos(rad) * rx,
      y: cy + Math.sin(rad) * ry,
      radius: nodeRadius,
      node,
    }
  })
}

export function SingleDatabaseCoreCanvas(): React.ReactElement {
  const [selectedId, setSelectedId] = useState<string>(CORE_OPERATIONAL_NODES[0].id)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const selectedIdRef = useRef<string>(selectedId)
  const positionsRef = useRef<NodePosition[]>([])
  const hoverIdRef = useRef<string | null>(null)

  selectedIdRef.current = selectedId

  const selectedNode = useMemo(
    () => CORE_OPERATIONAL_NODES.find(node => node.id === selectedId) ?? CORE_OPERATIONAL_NODES[0],
    [selectedId],
  )

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let prefersReduced = mediaQuery.matches
    let width = 640
    let height = 430
    let rafId: number | null = null
    let resizeRafId: number | null = null
    let lastWidth = 0
    let lastTs = 0
    let elapsed = 0

    // Deterministic pulse seeds so every node streams smooth telemetry into PostgreSQL
    const pulses = CORE_OPERATIONAL_NODES.map((node, index) => ({
      nodeId: node.id,
      phase: (index * 0.143) % 1,
      speed: 0.24 + (index % 3) * 0.04,
      secondaryPhase: (index * 0.143 + 0.5) % 1,
    }))

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const nextWidth = Math.max(260, Math.floor(rect.width))
      if (nextWidth === lastWidth) return
      lastWidth = nextWidth
      width = nextWidth
      height = width < 480 ? 316 : 390
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      positionsRef.current = computeNodePositions(width, height)
      drawFrame(elapsed)
    }

    const drawFrame = (timeSec: number) => {
      const cx = width / 2
      const cy = height / 2
      const positions = positionsRef.current
      const activeId = selectedIdRef.current
      const hoveredId = hoverIdRef.current
      const isCompact = width < 480
      const rx = isCompact ? Math.min(width * 0.31, 130) : Math.min(width * 0.31, 205)
      const ry = isCompact ? Math.min(height * 0.33, 108) : Math.min(height * 0.34, 138)

      ctx.clearRect(0, 0, width, height)

      // Subtle neutral + warm burnt-orange depth backdrop
      const bgGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(rx, ry) * 1.45)
      bgGlow.addColorStop(0, 'rgba(234, 88, 12, 0.11)')
      bgGlow.addColorStop(0.45, 'rgba(255, 255, 255, 0.025)')
      bgGlow.addColorStop(1, 'rgba(13, 15, 19, 0)')
      ctx.fillStyle = bgGlow
      ctx.fillRect(0, 0, width, height)

      // Architectural concentric rings (neutral hairlines)
      ctx.save()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.stroke()

      ctx.setLineDash([4, 6])
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Connection traces from each node into the PostgreSQL core
      for (const pos of positions) {
        const isActive = pos.id === activeId
        const isHovered = pos.id === hoveredId
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(pos.x, pos.y)
        ctx.lineTo(cx, cy)
        if (isActive) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.95)'
          ctx.lineWidth = 2.5
        } else if (isHovered) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
          ctx.lineWidth = 1.6
        } else {
          ctx.strokeStyle = 'rgba(161, 161, 170, 0.24)'
          ctx.lineWidth = 1.15
        }
        ctx.stroke()
        ctx.restore()
      }

      // Animated data pulses moving inward toward PostgreSQL
      for (const pulse of pulses) {
        const pos = positions.find(item => item.id === pulse.nodeId)
        if (!pos) continue
        const isActive = pos.id === activeId

        const phases = prefersReduced ? [0.42] : [pulse.phase, pulse.secondaryPhase]
        for (const basePhase of phases) {
          const t = prefersReduced ? basePhase : (basePhase + timeSec * pulse.speed) % 1
          const px = pos.x + (cx - pos.x) * t
          const py = pos.y + (cy - pos.y) * t
          const alpha = prefersReduced ? 0.9 : Math.sin(t * Math.PI)

          ctx.save()
          const glowRadius = isActive ? 9 : 5
          const dotRadius = isActive ? 3.8 : 2.3
          const color = isActive ? '249, 115, 22' : '212, 212, 216'
          const glow = ctx.createRadialGradient(px, py, 0, px, py, glowRadius)
          glow.addColorStop(0, `rgba(${color}, ${Math.min(1, alpha * 0.95)})`)
          glow.addColorStop(1, `rgba(${color}, 0)`)
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(px, py, glowRadius, 0, Math.PI * 2)
          ctx.fill()

          ctx.fillStyle = isActive ? '#FED7AA' : '#F8FAFC'
          ctx.beginPath()
          ctx.arc(px, py, dotRadius, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      }

      // Central PostgreSQL Single-Ledger Core
      const coreRadius = width < 420 ? 44 : 54
      const pulseScale = prefersReduced ? 1 : 1 + Math.sin(timeSec * 2.2) * 0.04
      ctx.save()
      const coreHalo = ctx.createRadialGradient(cx, cy, coreRadius * 0.4, cx, cy, coreRadius * 1.9 * pulseScale)
      coreHalo.addColorStop(0, 'rgba(234, 88, 12, 0.28)')
      coreHalo.addColorStop(0.55, 'rgba(249, 115, 22, 0.10)')
      coreHalo.addColorStop(1, 'rgba(13, 15, 19, 0)')
      ctx.fillStyle = coreHalo
      ctx.beginPath()
      ctx.arc(cx, cy, coreRadius * 1.9 * pulseScale, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#14161B'
      ctx.strokeStyle = '#F97316'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#191C22'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, coreRadius - 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#FB923C'
      ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      ctx.fillText('POSTGRESQL', cx, cy - 11)
      ctx.fillStyle = '#F8FAFC'
      ctx.font = `700 ${width < 420 ? 11 : 13}px Inter, system-ui, sans-serif`
      ctx.fillText('1 Ledger', cx, cy + 4)
      ctx.fillStyle = '#A1A1AA'
      ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      ctx.fillText('CORE DB', cx, cy + 18)
      ctx.restore()

      // 7 Operational Nodes
      for (const pos of positions) {
        const isActive = pos.id === activeId
        const isHovered = pos.id === hoveredId

        ctx.save()
        if (isActive) {
          const halo = ctx.createRadialGradient(pos.x, pos.y, pos.radius * 0.5, pos.x, pos.y, pos.radius * 1.9)
          halo.addColorStop(0, 'rgba(249, 115, 22, 0.42)')
          halo.addColorStop(1, 'rgba(249, 115, 22, 0)')
          ctx.fillStyle = halo
          ctx.beginPath()
          ctx.arc(pos.x, pos.y, pos.radius * 1.9, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.fillStyle = isActive ? '#1F1612' : '#14161B'
        ctx.strokeStyle = isActive
          ? '#F97316'
          : isHovered
            ? 'rgba(255, 255, 255, 0.45)'
            : 'rgba(255, 255, 255, 0.18)'
        ctx.lineWidth = isActive ? 2.4 : 1.5
        ctx.beginPath()
        ctx.arc(pos.x, pos.y, pos.radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()

        // Inner index code
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = isActive ? '#FDBA74' : '#A1A1AA'
        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        ctx.fillText(pos.node.index, pos.x, pos.y)

        // Label badge centered relative to each node and clamped strictly inside canvas bounds
        const label = isCompact ? pos.node.shortLabel : pos.node.label
        const rad = (pos.node.angleDeg * Math.PI) / 180
        const sinVal = Math.sin(rad)
        ctx.font = `${isActive ? 700 : 600} ${isCompact ? 10 : 11}px Inter, system-ui, sans-serif`
        ctx.textAlign = 'center'
        const halfWidth = ctx.measureText(label).width / 2
        const padX = 10
        const labelX = Math.max(halfWidth + padX, Math.min(width - halfWidth - padX, pos.x))
        const labelY =
          sinVal < -0.5 ? pos.y - pos.radius - 13 : pos.y + pos.radius + 14
        const clampedY = Math.max(13, Math.min(height - 10, labelY))

        ctx.fillStyle = isActive ? '#F8FAFC' : '#D4D4D8'
        ctx.fillText(label, labelX, clampedY)
        ctx.restore()
      }
    }

    const tick = (ts: number) => {
      if (lastTs === 0) lastTs = ts
      const dt = Math.min(0.05, (ts - lastTs) / 1000)
      lastTs = ts
      elapsed += dt
      drawFrame(elapsed)
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const onMotionChange = (event: MediaQueryListEvent) => {
      prefersReduced = event.matches
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      drawFrame(elapsed)
      if (!prefersReduced) {
        lastTs = 0
        rafId = window.requestAnimationFrame(tick)
      }
    }

    resize()
    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(tick)
    }

    const ro = new ResizeObserver(() => {
      if (resizeRafId !== null) return
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null
        resize()
      })
    })
    ro.observe(container)
    mediaQuery.addEventListener?.('change', onMotionChange)

    return () => {
      ro.disconnect()
      mediaQuery.removeEventListener?.('change', onMotionChange)
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId)
    }
  }, [])

  const findNodeAt = (clientX: number, clientY: number): NodePosition | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    for (const pos of positionsRef.current) {
      const dx = x - pos.x
      const dy = y - pos.y
      if (Math.hypot(dx, dy) <= pos.radius + 14) {
        return pos
      }
    }
    return null
  }

  return (
    <div className="mt-8 grid gap-5 lg:grid-cols-12 lg:items-stretch">
      {/* Orbital Canvas Stage */}
      <div className="overview-print-card flex min-w-0 flex-col rounded-2xl border border-white/[0.11] bg-[#14161B] p-4 sm:p-5 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-[#F97316]" aria-hidden="true" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4D4D8]">
              Interactive Single-Database Topology
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA]">
            Click any node to inspect handoff
          </span>
        </div>

        <div ref={containerRef} className="relative w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F13]">
          <canvas
            ref={canvasRef}
            aria-label="Orbital diagram of 7 core operational modules streaming into one PostgreSQL database"
            className="block w-full cursor-pointer select-none"
            onClick={event => {
              const hit = findNodeAt(event.clientX, event.clientY)
              if (hit) setSelectedId(hit.id)
            }}
            onMouseMove={event => {
              const hit = findNodeAt(event.clientX, event.clientY)
              hoverIdRef.current = hit?.id ?? null
              if (canvasRef.current) {
                canvasRef.current.style.cursor = hit ? 'pointer' : 'default'
              }
            }}
            onMouseLeave={() => {
              hoverIdRef.current = null
            }}
          />
        </div>

        {/* Accessible node selector pills (ideal for mobile & keyboard) */}
        <div
          className="mt-4 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Operational database nodes"
        >
          {CORE_OPERATIONAL_NODES.map(node => {
            const isActive = node.id === selectedNode.id
            return (
              <button
                key={node.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedId(node.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'border-[#F97316] bg-[#EA580C]/15 text-[#F8FAFC]'
                    : 'border-white/[0.11] bg-[#0D0F13] text-[#D4D4D8] hover:border-white/20 hover:bg-[#191C22] hover:text-[#F8FAFC]'
                }`}
              >
                <span className="font-mono text-[10px] text-[#F97316] tabular-nums">
                  {node.index}
                </span>
                <span>{node.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Live Workflow & Data Handoff Inspector */}
      <aside
        aria-live="polite"
        className="overview-print-card flex min-w-0 flex-col justify-between rounded-2xl border border-white/[0.11] bg-[#14161B] p-5 sm:p-6 lg:col-span-5"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/40 bg-[#EA580C]/12 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDBA74]">
              Node {selectedNode.index} · Active Path
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#A1A1AA]">
              <Database className="h-3 w-3 text-[#F97316]" aria-hidden="true" />
              PostgreSQL
            </span>
          </div>

          <h3 className="mt-4 text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-2xl">
            {selectedNode.label}
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#D4D4D8]">
            {selectedNode.workflowSummary}
          </p>

          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F13] p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A1A1AA]">
                Upstream Input
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#D4D4D8]">
                {selectedNode.upstreamInput}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F13] p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D4D4D8]">
                Canonical Database Tables
              </p>
              <p className="mt-1 break-words font-mono text-xs text-[#F8FAFC]">
                {selectedNode.tableTargets}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F13] p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F97316]">
                Downstream Handoff
              </p>
              <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#F8FAFC]">
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                <span>{selectedNode.downstreamHandoff}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-3.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-[#D4D4D8]">
            <span className="font-semibold text-[#F8FAFC]">Zero-rekeying invariant: </span>
            {selectedNode.ledgerInvariant}
          </p>
        </div>
      </aside>
    </div>
  )
}
