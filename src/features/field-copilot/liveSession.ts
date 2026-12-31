/**
 * Field Co-Pilot live session over the Gemini Live Interactions API.
 *
 * Native WebRTC transport: the browser's own audio stack handles capture,
 * jitter buffering, acoustic echo cancellation, and full-duplex barge-in.
 * There is no manual PCM chunking or playback queue.
 */
import {
  GoogleGenAI,
  InteractionWebRTCTransport,
  type InteractionWebRTCConnection,
  type ServerEvent,
} from '@google/genai'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { createStagedItem, FIELD_LIVE_MODEL, type FieldCopilotMode } from './fieldTools'
import type { CaptionSpeaker, StagedFieldItem } from './types'

const FRAME_INTERVAL_MS = 1000
const FRAME_MAX_WIDTH = 768
const FRAME_JPEG_QUALITY = 0.68

const KNOWN_TOOLS = new Set(['stage_estimate_line_item', 'stage_field_note', 'flag_change_order'])

export interface FieldSessionCallbacks {
  onCaption: (speaker: CaptionSpeaker, text: string) => void
  onInterim: (text: string) => void
  onTurnComplete: () => void
  onToolCalls: (items: StagedFieldItem[]) => void
  onInterrupted: () => void
  onNotice: (message: string) => void
  onClosed: (reason: string) => void
}

export type FieldSessionErrorCode = 'permission' | 'unavailable' | 'connect' | 'quota'

export class FieldSessionError extends Error {
  readonly code: FieldSessionErrorCode
  readonly fallbackMode?: FieldCopilotMode

  constructor(code: FieldSessionErrorCode, message: string, fallbackMode?: FieldCopilotMode) {
    super(message)
    this.name = 'FieldSessionError'
    this.code = code
    this.fallbackMode = fallbackMode
  }
}

interface LiveTokenResponse {
  interactionId?: string
  authToken?: string
  model?: string
  expiresAt?: string
  error?: string
  code?: string
  fallbackMode?: FieldCopilotMode
  demoFallback?: boolean
}

async function getSupabaseAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  try {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  } catch {
    return null
  }
}

function reportDuplexSessionStop(
  sessionId: string,
  durationSeconds: number,
  accessToken: string | null,
): void {
  if (!sessionId || !accessToken) return
  const payload = JSON.stringify({
    action: 'stop',
    mode: 'duplex',
    sessionId,
    durationSeconds: Math.max(0, Math.floor(durationSeconds)),
  })
  try {
    void fetch('/api/live-token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: payload,
      keepalive: true,
    })
  } catch {
    // Best-effort accounting during tab close/unmount.
  }
}

async function fetchLiveToken(mode: FieldCopilotMode): Promise<{
  interactionId: string
  authToken: string
  model: string
  accessToken: string
}> {
  const accessToken = await getSupabaseAccessToken()
  if (!accessToken) {
    throw new FieldSessionError(
      'unavailable',
      'Sign in to your Loose Ends OS workspace to start a live Field Co-Pilot session, or run the simulated field walkthrough instead.',
    )
  }

  let response: Response
  try {
    response = await fetch('/api/live-token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ mode }),
    })
  } catch {
    throw new FieldSessionError(
      'unavailable',
      'The live token service is unreachable. Run the simulated field walkthrough instead.',
    )
  }

  let body: LiveTokenResponse = {}
  try {
    body = (await response.json()) as LiveTokenResponse
  } catch {
    // Non-JSON upstream response; handled below.
  }

  if (response.status === 401) {
    throw new FieldSessionError(
      'unavailable',
      'Your session expired. Sign in again to start a live Field Co-Pilot session, or run the simulated field walkthrough instead.',
    )
  }

  if (response.status === 429 && (body.code === 'DUPLEX_MONTHLY_CAP_REACHED' || body.fallbackMode === 'standard')) {
    throw new FieldSessionError(
      'quota',
      body.error ??
        'Monthly Live Camera allowance reached for this workspace. Switching to standard gemini-live-1 voice/text mode.',
      'standard',
    )
  }

  if (!response.ok || !body.interactionId || !body.authToken) {
    throw new FieldSessionError(
      'unavailable',
      body.error ??
        'The live co-pilot is not configured in this environment. Run the simulated field walkthrough instead.',
    )
  }
  return {
    interactionId: body.interactionId,
    authToken: body.authToken,
    model: body.model ?? FIELD_LIVE_MODEL,
    accessToken,
  }
}

function mediaErrorMessage(error: unknown, label: 'microphone' | 'camera'): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return `${label === 'camera' ? 'Camera' : 'Microphone'} access was blocked. Allow it in your browser, or run the simulated field walkthrough.`
    }
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return `No usable ${label} was found on this device. Run the simulated field walkthrough instead.`
    }
  }
  return `Could not start the ${label}. Run the simulated field walkthrough instead.`
}

/**
 * Owns one full-duplex Live Interaction: native WebRTC mic/audio, 1 FPS camera
 * frames over the `"events"` data channel, rolling transcription, and
 * non-blocking tool calls. All media is released by `stop()`.
 */
export class FieldLiveSession {
  private ai: GoogleGenAI | null = null
  private transport: InteractionWebRTCTransport | null = null
  private connection: InteractionWebRTCConnection | null = null
  private audioEl: HTMLAudioElement | null = null
  private micStream: MediaStream | null = null
  private cameraStream: MediaStream | null = null
  private videoEl: HTMLVideoElement | null = null
  private frameTimer: number | null = null
  private canvas: HTMLCanvasElement | null = null
  private facingMode: 'environment' | 'user' = 'environment'
  private cameraPaused = false
  private copilotMode: FieldCopilotMode = 'standard'
  private stopped = false
  private closedNotified = false
  private stopReported = false
  private interactionId: string | null = null
  private accessToken: string | null = null
  private startedAtMs: number | null = null
  private callbacks: FieldSessionCallbacks | null = null
  private readonly transcriptSources = new Map<string, CaptionSpeaker>()

  async start(
    videoEl: HTMLVideoElement | null,
    callbacks: FieldSessionCallbacks,
    mode: FieldCopilotMode = 'standard',
  ): Promise<void> {
    this.callbacks = callbacks
    this.videoEl = videoEl
    this.copilotMode = mode
    this.cameraPaused = mode !== 'duplex'

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new FieldSessionError(
        'permission',
        'Camera and microphone need an HTTPS browser context. Run the simulated field walkthrough instead.',
      )
    }
    if (typeof RTCPeerConnection === 'undefined') {
      throw new FieldSessionError(
        'unavailable',
        'This browser does not support WebRTC. Run the simulated field walkthrough instead.',
      )
    }

    try {
      // Native DSP: echo cancellation keeps the co-pilot's own voice out of
      // the mic, so barge-in works without a manual half-duplex gate.
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
    } catch (error) {
      throw new FieldSessionError('permission', mediaErrorMessage(error, 'microphone'))
    }

    this.ensureActive()

    // Standard Copilot is voice-only; the camera is exclusive to Live Camera Assist.
    if (mode === 'duplex') {
      try {
        await this.enableCamera(this.facingMode)
      } catch (error) {
        this.stop()
        throw new FieldSessionError('permission', mediaErrorMessage(error, 'camera'))
      }
      this.ensureActive()
    }

    try {
      const token = await fetchLiveToken(this.copilotMode)
      this.ensureActive()
      this.interactionId = token.interactionId
      this.accessToken = token.accessToken
      this.startedAtMs = Date.now()

      this.ai = new GoogleGenAI({
        apiKey: token.authToken,
        apiVersion: 'v1beta',
      })

      const transport = new InteractionWebRTCTransport({
        mediaStream: this.micStream,
        audioElement: this.ensureAudioElement(),
        rtcConfiguration: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
      })
      this.transport = transport

      this.connection = await this.ai.interactions.connect(token.interactionId, {
        transport,
        api_version: 'v1beta',
      })
      this.ensureActive()

      void this.pumpEvents()
      this.startFrameLoop()
    } catch (error) {
      this.stop()
      if (error instanceof FieldSessionError) throw error
      throw new FieldSessionError(
        'connect',
        error instanceof Error
          ? error.message
          : 'The live co-pilot could not start. Run the simulated field walkthrough instead.',
      )
    }
  }

  /**
   * Aborts startup if the user ended the session or started the simulated
   * walkthrough while a permission prompt or network call was pending.
   */
  private ensureActive(): void {
    if (this.stopped) {
      this.stop()
      throw new FieldSessionError('unavailable', 'Live session cancelled.')
    }
  }

  /** Hidden native audio element that receives the model's remote track. */
  private ensureAudioElement(): HTMLAudioElement {
    if (this.audioEl) return this.audioEl
    const audio = document.createElement('audio')
    audio.autoplay = true
    audio.setAttribute('playsinline', '')
    audio.setAttribute('aria-hidden', 'true')
    audio.style.display = 'none'
    document.body.appendChild(audio)
    this.audioEl = audio
    return audio
  }

  private async attachVideo(): Promise<void> {
    if (!this.videoEl || !this.cameraStream) return
    this.videoEl.srcObject = this.cameraStream
    this.videoEl.muted = true
    this.videoEl.playsInline = true
    try {
      await this.videoEl.play()
    } catch {
      // Muted autoplay is normally allowed; a tap on the viewport retries it.
    }
  }

  /** Acquires the camera, shows the preview, and restarts the frame loop. */
  private async enableCamera(facing: 'environment' | 'user'): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new FieldSessionError('permission', 'Camera access is not supported in this browser.')
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    })

    if (this.stopped) {
      stream.getTracks().forEach(track => track.stop())
      return
    }

    this.cameraStream?.getTracks().forEach(track => track.stop())
    this.cameraStream = stream
    this.facingMode = facing
    this.cameraPaused = false
    await this.attachVideo()
    this.startFrameLoop()
  }

  private startFrameLoop(): void {
    this.stopFrameLoop()
    if (this.copilotMode !== 'duplex' || this.cameraPaused) return
    this.sendFrame()
    this.frameTimer = window.setInterval(() => this.sendFrame(), FRAME_INTERVAL_MS)
  }

  private stopFrameLoop(): void {
    if (this.frameTimer !== null) {
      window.clearInterval(this.frameTimer)
      this.frameTimer = null
    }
  }

  /** Sends one compressed camera frame over the events channel; ~1 FPS. */
  private sendFrame(): void {
    if (!this.connection || this.cameraPaused) return
    const video = this.videoEl
    if (!video || video.readyState < 2 || video.videoWidth === 0) return

    const scale = Math.min(1, FRAME_MAX_WIDTH / video.videoWidth)
    const width = Math.max(1, Math.round(video.videoWidth * scale))
    const height = Math.max(1, Math.round(video.videoHeight * scale))

    if (!this.canvas) this.canvas = document.createElement('canvas')
    this.canvas.width = width
    this.canvas.height = height
    const context = this.canvas.getContext('2d')
    if (!context) return
    context.drawImage(video, 0, 0, width, height)
    const dataUrl = this.canvas.toDataURL('image/jpeg', FRAME_JPEG_QUALITY)
    const data = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (!data) return

    void this.sendEvent({
      event_type: 'input.video.append',
      data,
      mime_type: 'image/jpeg',
      stream_id: 'camera',
    })
  }

  private async sendEvent(event: { event_type: string } & Record<string, unknown>): Promise<void> {
    try {
      await this.connection?.send(event)
    } catch {
      // The connection may have just closed; the receive loop handles UI state.
    }
  }

  /** Reads server events until the interaction ends or the session stops. */
  private async pumpEvents(): Promise<void> {
    const connection = this.connection
    if (!connection) return
    try {
      for await (const event of connection.receive()) {
        if (this.stopped) break
        this.handleServerEvent(event as ServerEvent)
      }
    } catch {
      if (!this.stopped) {
        this.callbacks?.onNotice(
          'The live connection ended unexpectedly. Start the session again to continue.',
        )
      }
    } finally {
      this.notifyClosed('The live session ended. Start again if you need another walkthrough.')
    }
  }

  private handleServerEvent(event: ServerEvent): void {
    const callbacks = this.callbacks
    if (!callbacks) return

    switch (event.event_type) {
      case 'output.transcript.start':
        if (event.transcript_id) {
          this.transcriptSources.set(
            event.transcript_id,
            event.source === 'user' ? 'contractor' : 'copilot',
          )
        }
        break

      case 'output.transcript.delta': {
        const text = event.text ?? ''
        if (!text) break
        const speaker =
          (event.transcript_id && this.transcriptSources.get(event.transcript_id)) || 'copilot'
        if (event.transcription_type === 'interim' && speaker === 'contractor') {
          callbacks.onInterim(text)
        } else {
          callbacks.onCaption(speaker, text)
        }
        break
      }

      case 'output.transcript.stop':
        if (event.transcript_id) this.transcriptSources.delete(event.transcript_id)
        callbacks.onTurnComplete()
        break

      case 'output.interrupted':
        callbacks.onInterrupted()
        break

      case 'function_call':
        void this.handleFunctionCall(event)
        break

      case 'interaction.requires_reconnection':
        callbacks.onNotice('The live session needs to reconnect. End and restart to continue.')
        break

      case 'interaction.completed':
      case 'interaction.cancelled':
        this.notifyClosed('The live session ended. Start again if you need another walkthrough.')
        break

      case 'media.standby':
        callbacks.onNotice(
          'The live session went idle. Speak or restart the session to wake it back up.',
        )
        break

      case 'error':
        callbacks.onNotice(
          event.error?.message
            ? `Live session error: ${event.error.message}`
            : 'The live session reported an error. You can keep talking or restart.',
        )
        break

      default:
        break
    }
  }

  private async handleFunctionCall(
    event: Extract<ServerEvent, { event_type: 'function_call' }>,
  ): Promise<void> {
    const item = createStagedItem({
      id: event.call_id,
      name: event.name,
      args: event.arguments,
    })
    if (item) this.callbacks?.onToolCalls([item])

    await this.sendEvent({
      event_type: 'function_result',
      call_id: event.call_id,
      name: event.name,
      result: KNOWN_TOOLS.has(event.name ?? '')
        ? { status: 'staged_pending_approval', human_approval_required: true }
        : { error: 'Unsupported field tool.' },
    })
  }

  private notifyClosed(reason: string): void {
    if (this.closedNotified || this.stopped) return
    this.closedNotified = true
    this.callbacks?.onClosed(reason)
  }

  setMuted(muted: boolean): void {
    this.transport?.setAudioEnabled(!muted)
    this.micStream?.getAudioTracks().forEach(track => {
      track.enabled = !muted
    })
  }

  /**
   * Pausing fully stops and removes the camera track: a disabled track keeps
   * sending black frames and keeps video billing active.
   */
  setCameraPaused(paused: boolean): void {
    if (this.copilotMode !== 'duplex') return
    if (paused) {
      this.cameraPaused = true
      this.stopFrameLoop()
      this.cameraStream?.getTracks().forEach(track => track.stop())
      this.cameraStream = null
      if (this.videoEl) this.videoEl.srcObject = null
      return
    }

    this.cameraPaused = false
    void this.enableCamera(this.facingMode).catch(error => {
      this.cameraPaused = true
      this.callbacks?.onNotice(
        error instanceof FieldSessionError
          ? error.message
          : 'Could not resume the camera. The live session is still running audio-only.',
      )
    })
  }

  get mode(): FieldCopilotMode {
    return this.copilotMode
  }

  async flipCamera(): Promise<'environment' | 'user'> {
    if (this.copilotMode !== 'duplex') return this.facingMode
    const next = this.facingMode === 'environment' ? 'user' : 'environment'
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera switching is not supported in this browser.')
    }
    if (this.cameraPaused) {
      this.facingMode = next
      return next
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: next },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    })
    const previous = this.cameraStream
    this.cameraStream = stream
    this.facingMode = next
    await this.attachVideo()
    previous?.getTracks().forEach(track => track.stop())
    this.startFrameLoop()
    return next
  }

  /** Releases every media track, the peer connection, and the interaction. */
  stop(): void {
    const alreadyStopped = this.stopped
    this.stopped = true
    this.stopFrameLoop()

    if (
      !this.stopReported &&
      this.copilotMode === 'duplex' &&
      this.interactionId &&
      this.startedAtMs !== null
    ) {
      this.stopReported = true
      const elapsedSeconds = Math.max(0, Math.floor((Date.now() - this.startedAtMs) / 1000))
      reportDuplexSessionStop(this.interactionId, elapsedSeconds, this.accessToken)
    }
    this.accessToken = null

    if (alreadyStopped && !this.connection && !this.transport) return

    try {
      // Sends a best-effort interaction.disconnect frame, then closes the
      // RTCPeerConnection and the events data channel.
      this.connection?.detach()
    } catch {
      // Already detached.
    }
    this.connection = null

    try {
      this.transport?.close()
    } catch {
      // Already closed.
    }
    this.transport = null
    this.ai = null

    this.micStream?.getTracks().forEach(track => track.stop())
    this.micStream = null
    this.cameraStream?.getTracks().forEach(track => track.stop())
    this.cameraStream = null

    if (this.videoEl) {
      this.videoEl.srcObject = null
      this.videoEl = null
    }
    if (this.audioEl) {
      this.audioEl.pause()
      this.audioEl.srcObject = null
      this.audioEl.remove()
      this.audioEl = null
    }

    this.canvas = null
    this.transcriptSources.clear()
    this.callbacks = null
  }
}
