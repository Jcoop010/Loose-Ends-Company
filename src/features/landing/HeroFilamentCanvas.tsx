import React, { useEffect, useRef } from 'react'

interface FilamentThread {
  seed: number
  speed: number
  amp: number
  lane: number
  tone: 'orange' | 'white'
}

/**
 * "The Loose-End Convergence" backdrop.
 *
 * Loose slate threads drift on the left, cross a thin burnt-orange focal beam,
 * and pull taut into glowing orange/white parallel rails streaming right into
 * the HeroCommandCenter. Plain 2D canvas, DPR capped at 1.5, ~40 threads max.
 *
 * `prefers-reduced-motion: reduce` renders a single static frame instead of the
 * 60fps loop, and reacts live if the OS setting changes.
 */
export function HeroFilamentCanvas(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const reduceMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    let frame = 0
    let width = 0
    let height = 0
    let threads: FilamentThread[] = []

    const buildThreads = (): void => {
      const count = Math.max(16, Math.min(40, Math.round(width / 42)))
      threads = Array.from({ length: count }, (_, index) => ({
        seed: (index * 2.399) % (Math.PI * 2),
        speed: 0.28 + ((index * 37) % 100) / 260,
        amp: 10 + ((index * 53) % 34),
        lane: count === 1 ? 0.5 : index / (count - 1),
        tone: index % 3 === 0 ? 'white' : 'orange',
      }))
    }

    const draw = (timeMs: number): void => {
      if (width < 2 || height < 2) return
      const t = reduceMotion?.matches ? 0 : timeMs / 1000
      const beamX = width * 0.52
      ctx.clearRect(0, 0, width, height)

      // Soft focal glow behind the beam.
      const glow = ctx.createRadialGradient(beamX, height * 0.5, 0, beamX, height * 0.5, Math.max(140, width * 0.18))
      glow.addColorStop(0, 'rgba(249, 115, 22, 0.10)')
      glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.04)')
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      for (const thread of threads) {
        const baseY = height * (0.12 + thread.lane * 0.76)
        const railY = height * (0.3 + thread.lane * 0.4)

        // Loose, drifting threads on the left.
        ctx.beginPath()
        for (let x = -8; x <= beamX; x += 14) {
          const loose = 1 - Math.max(0, x) / beamX
          const y =
            baseY +
            Math.sin(x * 0.018 + t * thread.speed * 2 + thread.seed) *
              thread.amp *
              (0.35 + loose * 0.9)
          if (x === -8) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)'
        ctx.lineWidth = 0.8
        ctx.stroke()

        // Converged, taut rails streaming right.
        ctx.beginPath()
        for (let x = beamX; x <= width + 8; x += 14) {
          const progress = Math.min(1, (x - beamX) / Math.max(1, width - beamX))
          const ease = progress * progress * (3 - 2 * progress)
          const y =
            baseY +
            (railY - baseY) * ease +
            Math.sin(t * thread.speed + thread.seed) * 2 * (1 - ease)
          if (x === beamX) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle =
          thread.tone === 'orange'
            ? 'rgba(249, 115, 22, 0.42)'
            : 'rgba(226, 232, 240, 0.3)'
        ctx.lineWidth = 1
        ctx.stroke()

        // Single glow pass for the warm rails only.
        if (thread.tone === 'orange') {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.08)'
          ctx.lineWidth = 3.5
          ctx.stroke()
        }
      }

      // Thin burnt-orange focal beam.
      const beam = ctx.createLinearGradient(0, 0, 0, height)
      beam.addColorStop(0, 'rgba(249, 115, 22, 0)')
      beam.addColorStop(0.3, 'rgba(249, 115, 22, 0.55)')
      beam.addColorStop(0.7, 'rgba(249, 115, 22, 0.35)')
      beam.addColorStop(1, 'rgba(249, 115, 22, 0)')
      ctx.strokeStyle = beam
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(beamX, 0)
      ctx.lineTo(beamX, height)
      ctx.stroke()
    }

    const loop = (now: number): void => {
      draw(now)
      frame = window.requestAnimationFrame(loop)
    }

    const start = (): void => {
      window.cancelAnimationFrame(frame)
      if (reduceMotion?.matches) {
        draw(0)
        return
      }
      frame = window.requestAnimationFrame(loop)
    }

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      const dpr = Math.min(1.5, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      buildThreads()
      draw(0)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    reduceMotion?.addEventListener('change', start)
    resize()
    start()

    return () => {
      observer.disconnect()
      reduceMotion?.removeEventListener('change', start)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}
