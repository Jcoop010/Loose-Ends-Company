import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  ClipboardList,
  FileText,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  StickyNote,
  SwitchCamera,
  Undo2,
  Video,
  VideoOff,
  Wrench,
} from 'lucide-react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAppRouter } from '../../state/RouterContext'
import {
  createStagedItem,
  DUPLEX_HIDDEN_DISCONNECT_MS,
  DUPLEX_IDLE_TIMEOUT_SECONDS,
  DUPLEX_MAX_SESSION_SECONDS,
  DUPLEX_WARNING_REMAINING_SECONDS,
  FIELD_LIVE_MODEL,
  FIELD_SIMULATION_SCRIPT,
  FIELD_STANDARD_MODEL,
  makeId,
  materializeSimulationArgs,
  usdFormatter,
  type FieldCopilotMode,
} from './fieldTools'
import { FieldLiveSession, FieldSessionError } from './liveSession'
import type {
  CaptionLine,
  CaptionSpeaker,
  FieldMode,
  QuoteDraft,
  StagedFieldItem,
} from './types'

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function StatusChip({ mode }: { mode: FieldMode }): React.ReactElement {
  const config: Record<FieldMode, { label: string; className: string }> = {
    idle: { label: 'STANDBY', className: 'border-slate-600 bg-slate-800/70 text-slate-300' },
    connecting: { label: 'CONNECTING', className: 'border-amber-400/40 bg-amber-400/10 text-amber-200' },
    live: { label: 'LIVE', className: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' },
    simulated: { label: 'SIMULATED', className: 'border-[#FF7849]/50 bg-[#F2541B]/15 text-[#FFB089]' },
    ended: { label: 'ENDED', className: 'border-slate-600 bg-slate-800/70 text-slate-300' },
  }
  const entry = config[mode]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold tracking-wider ${entry.className}`}
    >
      <Radio className="h-3 w-3" aria-hidden="true" />
      {entry.label}
    </span>
  )
}

interface StagedCardMeta {
  label: string
  title: string
  detail: string
  amount: number | null
  Icon: React.ComponentType<{ className?: string }>
}

function describeStagedItem(item: StagedFieldItem): StagedCardMeta {
  if (item.data.kind === 'estimate_line') {
    const line = item.data
    return {
      label: 'Estimate line',
      title: line.title,
      detail: `${line.quantity} ${line.unit} × ${usdFormatter.format(line.estimated_unit_price)}${
        line.notes ? ` · ${line.notes}` : ''
      }`,
      amount: line.quantity * line.estimated_unit_price,
      Icon: Wrench,
    }
  }
  if (item.data.kind === 'field_note') {
    const note = item.data
    return {
      label: `Field note · ${note.category.replace(/_/g, ' ')}`,
      title: note.summary,
      detail: `Photo reference: ${note.photo_timestamp}`,
      amount: null,
      Icon: StickyNote,
    }
  }
  const change = item.data
  return {
    label: 'Change order',
    title: change.reason,
    detail: `Estimated impact ${usdFormatter.format(change.estimated_impact)}${
      change.requires_customer_approval ? ' · customer approval required' : ' · owner approval only'
    }`,
    amount: change.estimated_impact,
    Icon: AlertTriangle,
  }
}

function StagedFieldCard({
  item,
  onRemove,
  onSendToDraft,
}: {
  item: StagedFieldItem
  onRemove: (id: string) => void
  onSendToDraft: (id: string) => void
}): React.ReactElement {
  const meta = describeStagedItem(item)
  const Icon = meta.Icon
  return (
    <article className="rounded-xl border border-amber-300/20 bg-[#101f2f] p-3">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{meta.label}</span>
        </span>
        <span className="shrink-0 rounded border border-amber-300/30 bg-amber-300/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-amber-200">
          PENDING APPROVAL
        </span>
      </div>

      <h3 className="mt-1.5 text-sm font-semibold leading-snug text-white">{meta.title}</h3>
      <p className="mt-0.5 break-words text-[11px] leading-relaxed text-slate-400">{meta.detail}</p>

      {meta.amount !== null ? (
        <p className="mt-1.5 text-sm font-bold text-[#FFB089] tabular-nums">
          {usdFormatter.format(meta.amount)}
        </p>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-slate-400 hover:text-white"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          Undo / Remove
        </button>
        <button
          type="button"
          onClick={() => onSendToDraft(item.id)}
          className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-[#FF7849]/40 bg-[#F2541B]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#FFB089] transition hover:bg-[#F2541B]/25 hover:text-white"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Send to Quote Draft
        </button>
      </div>
    </article>
  )
}

export function FieldCopilot(): React.ReactElement {
  usePageMeta(
    'Field Co-Pilot — Loose Ends OS',
    'Walk the jobsite with live camera and voice. Stage estimate lines, field notes, and change orders for human approval.',
  )
  const { navigate } = useAppRouter()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const sessionRef = useRef<FieldLiveSession | null>(null)
  const captionsRef = useRef<HTMLDivElement | null>(null)
  const lastActivityAtRef = useRef<number>(Date.now())
  const hiddenTimerRef = useRef<number | null>(null)
  const modeRef = useRef<FieldMode>('idle')
  const copilotModeRef = useRef<FieldCopilotMode>('standard')

  const [mode, setMode] = useState<FieldMode>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const [offerStandardFallback, setOfferStandardFallback] = useState(false)
  const [captions, setCaptions] = useState<CaptionLine[]>([])
  const [interim, setInterim] = useState('')
  const [staged, setStaged] = useState<StagedFieldItem[]>([])
  const [drafts, setDrafts] = useState<QuoteDraft[]>([])
  const [muted, setMuted] = useState(false)
  const [cameraPaused, setCameraPaused] = useState(false)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [simulationRun, setSimulationRun] = useState(0)
  const [copilotMode, setCopilotMode] = useState<FieldCopilotMode>('standard')
  const [fallbackText, setFallbackText] = useState('')

  modeRef.current = mode
  copilotModeRef.current = copilotMode

  const sessionActive = mode === 'live' || mode === 'simulated'
  const cameraVisible = mode === 'live' && copilotMode === 'duplex'
  // Duplex audio+video runs ~$0.105/min; shown live so a tech can watch spend.
  const runningCostUsd = (elapsedSeconds / 60) * 0.105
  const duplexRemainingSeconds = Math.max(0, DUPLEX_MAX_SESSION_SECONDS - elapsedSeconds)
  const showDuplexWarning =
    mode === 'live' &&
    copilotMode === 'duplex' &&
    duplexRemainingSeconds > 0 &&
    duplexRemainingSeconds <= DUPLEX_WARNING_REMAINING_SECONDS

  const markActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (!sessionActive) return undefined
    const timer = window.setInterval(() => setElapsedSeconds(seconds => seconds + 1), 1000)
    return () => window.clearInterval(timer)
  }, [sessionActive])

  useEffect(() => {
    const node = captionsRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [captions, interim])

  const pushCaption = useCallback((speaker: CaptionSpeaker, text: string) => {
    if (!text) return
    setInterim('')
    setCaptions(previous => {
      const next = [...previous]
      const last = next[next.length - 1]
      if (last && last.open && last.speaker === speaker) {
        next[next.length - 1] = { ...last, text: last.text + text }
      } else {
        next.push({ id: makeId('caption'), speaker, text, open: true })
      }
      return next.slice(-10)
    })
  }, [])

  const closeCaptionTurn = useCallback(() => {
    setCaptions(previous =>
      previous.map(line => (line.open ? { ...line, open: false } : line)),
    )
  }, [])

  const addStagedItems = useCallback((items: StagedFieldItem[]) => {
    if (items.length === 0) return
    // Functional update + id dedupe: queued tool calls append in arrival order
    // even when several callbacks land in the same tick (no lost or doubled cards).
    setStaged(previous => {
      const known = new Set(previous.map(item => item.id))
      const fresh = items.filter(item => !known.has(item.id))
      return fresh.length === 0 ? previous : [...previous, ...fresh]
    })
  }, [])

  const stopSession = useCallback(() => {
    if (hiddenTimerRef.current !== null) {
      window.clearTimeout(hiddenTimerRef.current)
      hiddenTimerRef.current = null
    }
    sessionRef.current?.stop()
    sessionRef.current = null
    setMuted(false)
    setCameraPaused(false)
    setInterim('')
  }, [])

  /** Hard per-session timer (240s) + 60s idle auto-end for duplex Live Camera only. */
  useEffect(() => {
    if (mode !== 'live' || copilotMode !== 'duplex') return undefined
    if (elapsedSeconds >= DUPLEX_MAX_SESSION_SECONDS) {
      stopSession()
      closeCaptionTurn()
      setMode('ended')
      setOfferStandardFallback(true)
      setNotice(
        'Live Camera session reached the 4-minute cap and ended automatically. Continue in standard gemini-live-1 voice/text mode.',
      )
      return undefined
    }
    const idleMs = Date.now() - lastActivityAtRef.current
    if (idleMs >= DUPLEX_IDLE_TIMEOUT_SECONDS * 1000) {
      stopSession()
      closeCaptionTurn()
      setMode('ended')
      setOfferStandardFallback(true)
      setNotice('Session ended to save credits.')
      return undefined
    }
    return undefined
  }, [mode, copilotMode, elapsedSeconds, stopSession, closeCaptionTurn])

  /**
   * Switching models ends any running session first so no media keeps billing.
   */
  const switchCopilotMode = (next: FieldCopilotMode): void => {
    if (next === copilotMode) return
    if (mode === 'connecting' || mode === 'live' || mode === 'simulated') {
      stopSession()
      closeCaptionTurn()
      setMode('ended')
      setNotice('Session ended so you can switch modes. Start again when ready.')
    }
    setOfferStandardFallback(false)
    setCopilotMode(next)
  }

  const handleContinueInStandard = (): void => {
    setOfferStandardFallback(false)
    setCopilotMode('standard')
    setNotice('Switched to standard gemini-live-1 voice/text mode.')
  }

  /**
   * Text fallback for Standard mode. The Live 1 API has no mid-session text
   * input, so typed notes are staged locally in the same approval queue.
   */
  const handleTextFallback = (event: React.FormEvent): void => {
    event.preventDefault()
    const text = fallbackText.trim()
    if (!text) return
    const item = createStagedItem({
      id: makeId('text_fallback'),
      name: 'stage_field_note',
      args: {
        category: 'field_text',
        summary: text,
        photo_timestamp: new Date().toISOString(),
      },
    })
    if (item) addStagedItems([item])
    pushCaption('contractor', text)
    setFallbackText('')
  }

  useEffect(() => {
    const terminateForLifecycle = (message?: string): void => {
      if (!sessionRef.current && modeRef.current !== 'live' && modeRef.current !== 'connecting') {
        return
      }
      sessionRef.current?.stop()
      sessionRef.current = null
      setMuted(false)
      setCameraPaused(false)
      setInterim('')
      setMode('ended')
      if (message) {
        setOfferStandardFallback(copilotModeRef.current === 'duplex')
        setNotice(message)
      }
    }

    const handlePageExit = (): void => {
      terminateForLifecycle()
    }

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        if (!sessionRef.current) return
        if (hiddenTimerRef.current !== null) return
        hiddenTimerRef.current = window.setTimeout(() => {
          hiddenTimerRef.current = null
          if (document.visibilityState === 'hidden') {
            terminateForLifecycle('Session ended to save credits.')
          }
        }, DUPLEX_HIDDEN_DISCONNECT_MS)
      } else if (hiddenTimerRef.current !== null) {
        window.clearTimeout(hiddenTimerRef.current)
        hiddenTimerRef.current = null
      }
    }

    window.addEventListener('pagehide', handlePageExit)
    window.addEventListener('beforeunload', handlePageExit)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('pagehide', handlePageExit)
      window.removeEventListener('beforeunload', handlePageExit)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (hiddenTimerRef.current !== null) {
        window.clearTimeout(hiddenTimerRef.current)
        hiddenTimerRef.current = null
      }
      sessionRef.current?.stop()
      sessionRef.current = null
    }
  }, [])

  const handleStartLive = async (): Promise<void> => {
    if (mode === 'connecting' || mode === 'live') return
    stopSession()
    setMode('connecting')
    setNotice(null)
    setOfferStandardFallback(false)
    setCaptions([])
    setInterim('')
    setElapsedSeconds(0)
    lastActivityAtRef.current = Date.now()

    const session = new FieldLiveSession()
    sessionRef.current = session
    try {
      await session.start(videoRef.current, {
        onCaption: (speaker, text) => {
          markActivity()
          pushCaption(speaker, text)
        },
        onInterim: text => {
          markActivity()
          setInterim(text)
        },
        onTurnComplete: () => {
          markActivity()
          closeCaptionTurn()
        },
        onToolCalls: items => {
          markActivity()
          addStagedItems(items)
        },
        onInterrupted: () => {
          markActivity()
          setInterim('')
        },
        onNotice: setNotice,
        onClosed: reason => {
          setNotice(reason)
          setMode('ended')
          stopSession()
        },
      }, copilotMode)
      // The user may have started the simulated walkthrough (or left the
      // page) while the permission prompt was open. Never override that.
      if (sessionRef.current !== session) {
        session.stop()
        return
      }
      lastActivityAtRef.current = Date.now()
      setMode('live')
    } catch (error) {
      session.stop()
      if (sessionRef.current !== session) return
      sessionRef.current = null
      setMode('idle')
      if (error instanceof FieldSessionError && error.code === 'quota') {
        setCopilotMode(error.fallbackMode ?? 'standard')
        setOfferStandardFallback(false)
        setNotice(error.message)
        return
      }
      setNotice(
        error instanceof FieldSessionError
          ? error.message
          : 'The live co-pilot could not start. Run the simulated field walkthrough instead.',
      )
    }
  }

  const startSimulation = useCallback(() => {
    stopSession()
    setMode('simulated')
    setNotice(null)
    setCaptions([])
    setInterim('')
    setElapsedSeconds(0)
    setStaged([])
    setDrafts([])
    setSimulationRun(run => run + 1)
  }, [stopSession])

  useEffect(() => {
    if (mode !== 'simulated') return undefined
    let cancelled = false
    const timers: number[] = []
    let at = 0

    for (const event of FIELD_SIMULATION_SCRIPT) {
      at += event.delayMs
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return
          if (event.caption) {
            pushCaption(event.caption.speaker, event.caption.text)
            closeCaptionTurn()
          }
          if (event.tool) {
            const item = createStagedItem({
              id: makeId('sim_call'),
              name: event.tool.name,
              args: materializeSimulationArgs(event.tool.args),
            })
            if (item) addStagedItems([item])
          }
        }, at),
      )
    }

    return () => {
      cancelled = true
      timers.forEach(timer => window.clearTimeout(timer))
    }
  }, [mode, simulationRun, pushCaption, closeCaptionTurn, addStagedItems])

  const handleToggleSimulation = (): void => {
    if (mode === 'simulated') {
      stopSession()
      setMode('ended')
    } else {
      startSimulation()
    }
  }

  const handleCancelConnect = (): void => {
    stopSession()
    setMode('idle')
    setNotice('Live connection cancelled. Start again or run the simulated walkthrough.')
  }

  const handleEndSession = (): void => {
    stopSession()
    closeCaptionTurn()
    setMode('ended')
  }

  const handleToggleMute = (): void => {
    markActivity()
    const next = !muted
    setMuted(next)
    sessionRef.current?.setMuted(next)
  }

  const handleToggleCamera = (): void => {
    markActivity()
    const next = !cameraPaused
    setCameraPaused(next)
    sessionRef.current?.setCameraPaused(next)
  }

  const handleFlipCamera = async (): Promise<void> => {
    markActivity()
    const session = sessionRef.current
    if (!session) {
      setFacing(previous => (previous === 'environment' ? 'user' : 'environment'))
      return
    }
    try {
      setFacing(await session.flipCamera())
    } catch {
      setNotice('Could not switch cameras on this device. The current camera is still active.')
    }
  }

  const handleRemoveStaged = (id: string): void => {
    setStaged(previous => previous.filter(item => item.id !== id))
  }

  const handleSendToDraft = (id: string): void => {
    const item = staged.find(entry => entry.id === id)
    if (!item) return
    setStaged(previous => previous.filter(entry => entry.id !== id))
    setDrafts(previous => {
      if (previous.length === 0) {
        return [{ id: makeId('draft'), createdAt: Date.now(), items: [item] }]
      }
      const [latest, ...rest] = previous
      return [{ ...latest, items: [...latest.items, item] }, ...rest]
    })
  }

  const handleDiscardDraft = (id: string): void => {
    setDrafts(previous => previous.filter(draft => draft.id !== id))
  }

  const pendingEstimateTotal = useMemo(
    () =>
      staged.reduce((total, item) => {
        if (item.data.kind !== 'estimate_line') return total
        return total + item.data.quantity * item.data.estimated_unit_price
      }, 0),
    [staged],
  )

  const pendingChangeOrderTotal = useMemo(
    () =>
      staged.reduce((total, item) => {
        if (item.data.kind !== 'change_order') return total
        return total + item.data.estimated_impact
      }, 0),
    [staged],
  )

  const placeholderCopy = (() => {
    if (mode === 'connecting') {
      return {
        title: 'Opening Field Capture',
        body: 'Requesting camera and microphone, then minting a single-use live token.',
      }
    }
    if (mode === 'simulated') {
      return {
        title: 'Simulated field walkthrough',
        body: 'Captions and staged items are scripted. The camera feed is not used in this mode.',
      }
    }
    if (mode === 'live') {
      return {
        title: 'Standard Copilot · voice only',
        body: 'Live audio is running. Switch to Live Camera Assist to share 1 FPS camera frames with the co-pilot.',
      }
    }
    if (mode === 'ended') {
      return {
        title: 'Field session ended',
        body: 'Media tracks were released. Restart the live session or replay the walkthrough.',
      }
    }
    return {
      title: 'Field Co-Pilot · Standby',
      body: 'Start a live camera + voice session, or run the simulated walkthrough to test the full approval loop.',
    }
  })()

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] pb-[calc(5rem+env(safe-area-inset-bottom))] text-white">
      <a href="#field-copilot-main" className="skip-link">
        Skip to Field Co-Pilot
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[#0D1B2A]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Command Center</span>
          </button>

          <BrandLogo variant="mark" surface="dark" height={36} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-white sm:text-base">Field Co-Pilot</h1>
              <span className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 md:inline-flex">
                {copilotMode === 'duplex' ? FIELD_LIVE_MODEL : FIELD_STANDARD_MODEL}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-slate-400 sm:block">
              Camera + voice · every write needs a human
            </p>
          </div>

          <StatusChip mode={mode} />
        </div>
      </header>

      <main id="field-copilot-main" tabIndex={-1} className="mx-auto max-w-7xl space-y-5 px-4 py-5 outline-none sm:px-6">
        <div
          role="group"
          aria-label="Field Co-Pilot mode"
          className="grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-900/70 p-1"
        >
          <button
            type="button"
            aria-pressed={copilotMode === 'standard'}
            onClick={() => switchCopilotMode('standard')}
            className={`rounded-lg px-2 py-2 text-[11px] font-bold transition active:scale-[0.99] sm:text-xs ${
              copilotMode === 'standard'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Standard Copilot · gemini-live-1
          </button>
          <button
            type="button"
            aria-pressed={copilotMode === 'duplex'}
            onClick={() => switchCopilotMode('duplex')}
            className={`rounded-lg px-2 py-2 text-[11px] font-bold transition active:scale-[0.99] sm:text-xs ${
              copilotMode === 'duplex'
                ? 'bg-[#F2541B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Live Camera Assist · gemini-live-duplex-1
          </button>
        </div>

        {showDuplexWarning ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-100"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>
                Live Camera session ends in {duplexRemainingSeconds}s (4-minute cap). Continue in
                standard voice/text mode afterward.
              </span>
            </span>
          </div>
        ) : null}

        {notice ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span role="status">{notice}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {offerStandardFallback && (mode === 'idle' || mode === 'ended') ? (
                <button
                  type="button"
                  onClick={handleContinueInStandard}
                  className="shrink-0 rounded-lg border border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 text-[11px] font-bold text-emerald-100 transition hover:bg-emerald-400/25"
                >
                  Continue in Standard Voice / Text
                </button>
              ) : null}
              {mode === 'idle' || mode === 'ended' ? (
                <button
                  type="button"
                  onClick={startSimulation}
                  className="shrink-0 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-1.5 text-[11px] font-bold text-amber-100 transition hover:bg-amber-300/20"
                >
                  Run simulated walkthrough
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section aria-label="Live camera and captions" className="space-y-3 lg:col-span-7">
            <div className="relative aspect-[4/3] min-h-[260px] overflow-hidden rounded-2xl border border-white/10 bg-black sm:aspect-video sm:min-h-0">
              <video
                ref={videoRef}
                muted
                playsInline
                aria-label="Live camera feed from the jobsite"
                className={`h-full w-full object-cover transition-opacity duration-200 ${
                  cameraVisible ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {!cameraVisible ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_50%_35%,rgba(242,84,27,0.12),transparent_60%)] px-6 text-center">
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <span className="absolute inset-0 rounded-full border border-dashed border-slate-600" aria-hidden="true" />
                    <span className="absolute left-1/2 top-0 h-3 w-px -translate-x-1/2 bg-[#FF7849]/60" aria-hidden="true" />
                    <span className="absolute bottom-0 left-1/2 h-3 w-px -translate-x-1/2 bg-[#FF7849]/60" aria-hidden="true" />
                    <span className="absolute left-0 top-1/2 h-px w-3 -translate-y-1/2 bg-[#FF7849]/60" aria-hidden="true" />
                    <span className="absolute right-0 top-1/2 h-px w-3 -translate-y-1/2 bg-[#FF7849]/60" aria-hidden="true" />
                    <Camera className="h-8 w-8 text-[#FF7849]" aria-hidden="true" />
                  </div>
                  <div className="max-w-sm space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#FFB089]">
                      {placeholderCopy.title}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-400">{placeholderCopy.body}</p>
                  </div>
                </div>
              ) : null}

              {mode === 'live' && cameraPaused ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-500 bg-slate-900/90 px-4 py-2 text-xs font-bold text-slate-100">
                    <CameraOff className="h-4 w-4" aria-hidden="true" />
                    Camera paused
                  </span>
                </div>
              ) : null}

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-200">
                    {mode === 'live'
                      ? copilotMode === 'duplex'
                        ? facing === 'environment'
                          ? 'REAR CAM'
                          : 'FRONT CAM'
                        : 'VOICE ONLY'
                      : 'Field Capture'}
                  </span>
                  {mode === 'live' && copilotMode === 'duplex' ? (
                    <span className="rounded border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-200">
                      1 FPS VISION
                    </span>
                  ) : null}
                  {mode === 'live' && muted ? (
                    <span className="rounded border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                      MIC MUTED
                    </span>
                  ) : null}
                </div>
                {sessionActive ? (
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        showDuplexWarning
                          ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                          : 'border-white/15 bg-black/50 text-slate-200'
                      }`}
                    >
                      {copilotMode === 'duplex'
                        ? `${formatElapsed(duplexRemainingSeconds)} left / ${formatElapsed(DUPLEX_MAX_SESSION_SECONDS)}`
                        : formatElapsed(elapsedSeconds)}
                    </span>
                    {copilotMode === 'duplex' ? (
                      <span className="rounded border border-[#F97316]/35 bg-black/50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FFB089] tabular-nums">
                        ~$0.105/min · ${runningCostUsd.toFixed(3)}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10">
                <div
                  ref={captionsRef}
                  role="log"
                  aria-live="polite"
                  aria-label="Rolling captions"
                  className="max-h-[min(7rem,30dvh)] space-y-1.5 overflow-y-auto overscroll-contain scroll-pb-1 pr-1 text-xs leading-snug sm:max-h-[min(9rem,30dvh)] sm:text-sm"
                >
                  {captions.length === 0 && !interim ? (
                    <p className="text-slate-500">
                      Rolling captions appear here · your words and the co-pilot’s replies
                    </p>
                  ) : null}
                  {captions.map(line => (
                    <p key={line.id}>
                      <span
                        className={`mr-1.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          line.speaker === 'contractor' ? 'text-[#FFB089]' : 'text-emerald-300'
                        }`}
                      >
                        {line.speaker === 'contractor' ? 'You' : 'Co-Pilot'}
                      </span>
                      <span className={line.speaker === 'contractor' ? 'text-slate-100' : 'text-emerald-50'}>
                        {line.text}
                      </span>
                    </p>
                  ))}
                  {interim ? (
                    <p>
                      <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFB089]">
                        You
                      </span>
                      <span className="italic text-slate-400">{interim}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {mode === 'live' ? (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-pressed={muted}
                    className={`touch-target inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      muted
                        ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    {muted ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                    {muted ? 'Unmute Mic' : 'Mute Mic'}
                  </button>
                  {copilotMode === 'duplex' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleCamera}
                        aria-pressed={cameraPaused}
                        className={`touch-target inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          cameraPaused
                            ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                        }`}
                      >
                        {cameraPaused ? <VideoOff className="h-4 w-4" aria-hidden="true" /> : <Video className="h-4 w-4" aria-hidden="true" />}
                        {cameraPaused ? 'Resume Cam' : 'Pause Cam'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFlipCamera()}
                        className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-slate-800"
                      >
                        <SwitchCamera className="h-4 w-4" aria-hidden="true" />
                        Flip Cam
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleEndSession}
                    className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
                  >
                    <PhoneOff className="h-4 w-4" aria-hidden="true" />
                    {copilotMode === 'duplex' ? 'End Live Camera Session' : 'End Session'}
                  </button>
                </>
              ) : mode === 'simulated' ? (
                <>
                  <button
                    type="button"
                    onClick={handleEndSession}
                    className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 sm:col-span-2"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    Stop Walkthrough
                  </button>
                  <button
                    type="button"
                    onClick={startSimulation}
                    className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-slate-800 sm:col-span-2"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Replay Walkthrough
                  </button>
                </>
              ) : mode === 'connecting' ? (
                <button
                  type="button"
                  onClick={handleCancelConnect}
                  className="touch-target col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 sm:col-span-4"
                >
                  <PhoneOff className="h-4 w-4" aria-hidden="true" />
                  Cancel Connection
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleStartLive()}
                    className="exec-btn-primary touch-target col-span-2 !text-xs"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    {copilotMode === 'duplex' ? 'Start Live Camera' : 'Start Live Session'}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSimulation}
                    className="touch-target col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-[#FF7849]/40 bg-[#F2541B]/10 px-3 py-2.5 text-xs font-bold text-[#FFB089] transition hover:bg-[#F2541B]/20 hover:text-white disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Run Simulated Field Walkthrough
                  </button>
                </>
              )}
            </div>

            {copilotMode === 'standard' && sessionActive ? (
              <form
                onSubmit={handleTextFallback}
                className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 p-2"
              >
                <input
                  value={fallbackText}
                  onChange={event => setFallbackText(event.target.value)}
                  placeholder="Text fallback · type a field note"
                  aria-label="Text fallback field note"
                  className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-[#0B1424] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#F97316] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[#F2541B] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#D9430E]"
                >
                  Stage
                </button>
              </form>
            ) : null}

            <div className="rounded-xl border border-slate-800 bg-[#101f2f] px-3.5 py-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-semibold text-slate-200">Field privacy:</span> camera frames are
              sent at 1 FPS only while the session is live. Nothing is recorded or stored by this
              screen. The co-pilot never emails, texts, or writes to QuickBooks on its own.
            </div>
          </section>

          <aside aria-label="Staged field queue and quote drafts" className="space-y-4 lg:col-span-5">
            <section className="exec-surface overflow-hidden">
              <header className="border-b border-[var(--border-hairline)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                      <ClipboardList className="h-4 w-4 text-[#FF7849]" aria-hidden="true" />
                      Staged Field Queue
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Human approval required · nothing auto-sends
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 tabular-nums">
                    {staged.length} pending
                  </span>
                </div>

                {staged.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                    <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
                      Estimate value{' '}
                      <span className="text-[#FFB089] tabular-nums">
                        {usdFormatter.format(pendingEstimateTotal)}
                      </span>
                    </span>
                    {pendingChangeOrderTotal > 0 ? (
                      <span className="rounded border border-rose-400/25 bg-rose-400/10 px-2 py-0.5 text-rose-200">
                        Change orders{' '}
                        <span className="tabular-nums">{usdFormatter.format(pendingChangeOrderTotal)}</span>
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </header>

              <div className="max-h-[380px] space-y-2.5 overflow-y-auto p-3">
                {staged.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-slate-600 text-slate-500">
                      <ClipboardList className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="text-xs font-semibold text-slate-300">No staged items yet</p>
                    <p className="max-w-[240px] text-[11px] leading-relaxed text-slate-500">
                      Talk through the job or run the simulated walkthrough. Tool calls land here as
                      pending-approval cards.
                    </p>
                  </div>
                ) : (
                  staged.map(item => (
                    <StagedFieldCard
                      key={item.id}
                      item={item}
                      onRemove={handleRemoveStaged}
                      onSendToDraft={handleSendToDraft}
                    />
                  ))
                )}
              </div>
            </section>

            {drafts.length > 0 ? (
              <section className="rounded-xl border border-sky-400/25 bg-sky-950/20 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-sky-100">
                    <FileText className="h-4 w-4 text-sky-300" aria-hidden="true" />
                    Quote Draft
                  </h2>
                  <span className="shrink-0 rounded border border-sky-300/30 bg-sky-300/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-sky-200">
                    DRAFT · NOT SENT
                  </span>
                </div>

                {drafts.map(draft => (
                  <div key={draft.id} className="mt-2.5 space-y-2">
                    <ul className="divide-y divide-sky-300/10 rounded-lg border border-sky-300/15">
                      {draft.items.map(item => {
                        const meta = describeStagedItem(item)
                        return (
                          <li key={item.id} className="flex items-start justify-between gap-2 px-2.5 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-sky-50">{meta.title}</p>
                              <p className="truncate text-[10px] text-sky-200/60">{meta.label}</p>
                            </div>
                            {meta.amount !== null ? (
                              <span className="shrink-0 text-xs font-bold text-sky-200 tabular-nums">
                                {usdFormatter.format(meta.amount)}
                              </span>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] leading-relaxed text-sky-200/70">
                        Local draft only. Nothing was emailed, texted, or written to QuickBooks.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDiscardDraft(draft.id)}
                        className="shrink-0 rounded border border-sky-300/20 bg-sky-300/5 px-2 py-1 text-[10px] font-semibold text-sky-200 transition hover:bg-sky-300/15"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            ) : null}

            <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 px-4 py-3">
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-emerald-100">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>
                  <strong className="font-bold">Human in the loop.</strong> Every field item is
                  staged for approval. Nothing is emailed, texted, or written to QuickBooks without
                  explicit human approval.
                </span>
              </p>
            </div>
          </aside>
        </div>

        <footer className="flex flex-col gap-1 border-t border-[var(--border-hairline)] pt-3 text-[10px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Loose Ends OS · Field Co-Pilot · {FIELD_LIVE_MODEL}</span>
          <span>Staged work only. Human approval gates every customer write.</span>
        </footer>
      </main>
    </div>
  )
}
