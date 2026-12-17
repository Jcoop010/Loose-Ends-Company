/**
 * The Gemini Live API is WebSocket-based in the official SDK (WebRTC is
 * offered through partner integrations). This client uses the official
 * full-duplex @google/genai Live transport and keeps media/transport isolated
 * so a different transport can be swapped in without touching the field UI.
 */
import { GoogleGenAI, type LiveServerMessage, type Session } from '@google/genai'
import { buildFieldLiveConfig, createStagedItem, FIELD_LIVE_MODEL } from './fieldTools'
import { MicCapture, PcmPlayer } from './pcmAudio'
import type { CaptionSpeaker, StagedFieldItem } from './types'

const FRAME_INTERVAL_MS = 1000
const FRAME_MAX_WIDTH = 768
const FRAME_JPEG_QUALITY = 0.68

export interface FieldSessionCallbacks {
  onCaption: (speaker: CaptionSpeaker, text: string) => void
  onInterim: (text: string) => void
  onTurnComplete: () => void
  onToolCalls: (items: StagedFieldItem[]) => void
  onInterrupted: () => void
  onNotice: (message: string) => void
  onClosed: (reason: string) => void
}

export type FieldSessionErrorCode = 'permission' | 'unavailable' | 'connect'

export class FieldSessionError extends Error {
  readonly code: FieldSessionErrorCode

  constructor(code: FieldSessionErrorCode, message: string) {
    super(message)
    this.name = 'FieldSessionError'
    this.code = code
  }
}

interface LiveTokenResponse {
  token?: string
  model?: string
  expiresAt?: string
  error?: string
  demoFallback?: boolean
}

async function fetchLiveToken(): Promise<{ token: string; model: string }> {
  let response: Response
  try {
    response = await fetch('/api/live-token', {
      method: 'POST',
      headers: { Accept: 'application/json' },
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

  if (!response.ok || !body.token) {
    throw new FieldSessionError(
      'unavailable',
      body.error ??
        'The live co-pilot is not configured in this environment. Run the simulated field walkthrough instead.',
    )
  }
  return { token: body.token, model: body.model ?? FIELD_LIVE_MODEL }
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
 * Owns one full-duplex Live session: mic PCM in, model audio out, 1 FPS camera
 * frames, rolling transcription, and non-blocking tool calls. All media is
 * released by `stop()`.
 */
export class FieldLiveSession {
  private session: Session | null = null
  private micStream: MediaStream | null = null
  private cameraStream: MediaStream | null = null
  private videoEl: HTMLVideoElement | null = null
  private capture: MicCapture | null = null
  private readonly player = new PcmPlayer()
  private frameTimer: number | null = null
  private canvas: HTMLCanvasElement | null = null
  private facingMode: 'environment' | 'user' = 'environment'
  private cameraPaused = false
  private stopped = false
  private callbacks: FieldSessionCallbacks | null = null

  async start(videoEl: HTMLVideoElement | null, callbacks: FieldSessionCallbacks): Promise<void> {
    this.callbacks = callbacks
    this.videoEl = videoEl

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new FieldSessionError(
        'permission',
        'Camera and microphone need an HTTPS browser context. Run the simulated field walkthrough instead.',
      )
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
    } catch (error) {
      throw new FieldSessionError('permission', mediaErrorMessage(error, 'microphone'))
    }

    this.ensureActive()

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })
    } catch (error) {
      this.stop()
      throw new FieldSessionError('permission', mediaErrorMessage(error, 'camera'))
    }

    this.ensureActive()

    await this.attachVideo()

    try {
      const token = await fetchLiveToken()
      this.ensureActive()
      const ai = new GoogleGenAI({
        apiKey: token.token,
        httpOptions: { apiVersion: 'v1beta' },
      })

      this.session = await ai.live.connect({
        model: token.model,
        config: buildFieldLiveConfig(),
        callbacks: {
          onmessage: (message: LiveServerMessage) => this.handleMessage(message),
          onerror: () => {
            this.callbacks?.onNotice(
              'The live connection reported an error. You can keep talking or restart the session.',
            )
          },
          onclose: event => {
            if (this.stopped) return
            const reason =
              event.reason ||
              (event.code === 1008
                ? 'The live session closed after a period of inactivity.'
                : 'The live session closed.')
            this.callbacks?.onClosed(reason)
          },
        },
      })

      this.ensureActive()
      await this.player.resume()

      this.capture = new MicCapture()
      await this.capture.start(this.micStream, chunk => {
        try {
          this.session?.sendRealtimeInput({
            audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
          })
        } catch {
          // The socket may have just closed; onclose handles the UI state.
        }
      })

      this.ensureActive()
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

  private startFrameLoop(): void {
    if (this.frameTimer !== null) window.clearInterval(this.frameTimer)
    this.sendFrame()
    this.frameTimer = window.setInterval(() => this.sendFrame(), FRAME_INTERVAL_MS)
  }

  /** Sends one compressed camera frame; the model sees ~1 FPS. */
  private sendFrame(): void {
    if (!this.session || this.cameraPaused) return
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

    try {
      this.session.sendRealtimeInput({ video: { data, mimeType: 'image/jpeg' } })
    } catch {
      // Ignore frames raced against a closing socket.
    }
  }

  private handleMessage(message: LiveServerMessage): void {
    const callbacks = this.callbacks
    if (!callbacks) return

    const content = message.serverContent
    if (content) {
      if (content.interrupted) {
        this.player.interrupt()
        callbacks.onInterrupted()
      }

      for (const part of content.modelTurn?.parts ?? []) {
        const audio = part.inlineData?.data
        if (audio) this.player.enqueue(audio)
      }

      if (content.inputTranscription?.text) {
        callbacks.onCaption('contractor', content.inputTranscription.text)
      }
      if (content.interimInputTranscription?.text) {
        callbacks.onInterim(content.interimInputTranscription.text)
      }
      if (content.outputTranscription?.text) {
        callbacks.onCaption('copilot', content.outputTranscription.text)
      }
      if (content.turnComplete) callbacks.onTurnComplete()
    }

    const calls = message.toolCall?.functionCalls ?? []
    if (calls.length > 0) {
      const known = new Set(['stage_estimate_line_item', 'stage_field_note', 'flag_change_order'])
      const items = calls
        .map(call => createStagedItem(call))
        .filter((item): item is StagedFieldItem => item !== null)
      if (items.length > 0) callbacks.onToolCalls(items)

      try {
        this.session?.sendToolResponse({
          functionResponses: calls.map(call => ({
            id: call.id,
            name: call.name,
            response: known.has(call.name ?? '')
              ? { status: 'staged_pending_approval', human_approval_required: true }
              : { error: 'Unsupported field tool.' },
          })),
        })
      } catch {
        // Socket already closing.
      }
    }

    if (message.goAway) {
      callbacks.onNotice(
        'The live session is approaching its time limit. End and restart if you need more time.',
      )
    }
  }

  setMuted(muted: boolean): void {
    this.capture?.setMuted(muted)
    if (muted) {
      try {
        this.session?.sendRealtimeInput({ audioStreamEnd: true })
      } catch {
        // Socket already closing.
      }
    }
  }

  setCameraPaused(paused: boolean): void {
    this.cameraPaused = paused
  }

  async flipCamera(): Promise<'environment' | 'user'> {
    const next = this.facingMode === 'environment' ? 'user' : 'environment'
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera switching is not supported in this browser.')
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
    if (this.videoEl) {
      this.videoEl.srcObject = stream
      try {
        await this.videoEl.play()
      } catch {
        // Keep the previous frame path alive; the user can tap to resume.
      }
    }
    previous?.getTracks().forEach(track => track.stop())
    return next
  }

  /** Releases every media track, audio node, interval, and socket. */
  stop(): void {
    this.stopped = true
    if (this.frameTimer !== null) {
      window.clearInterval(this.frameTimer)
      this.frameTimer = null
    }
    this.capture?.stop()
    this.capture = null
    this.micStream?.getTracks().forEach(track => track.stop())
    this.micStream = null
    this.cameraStream?.getTracks().forEach(track => track.stop())
    this.cameraStream = null
    if (this.videoEl) {
      this.videoEl.srcObject = null
      this.videoEl = null
    }
    try {
      this.session?.close()
    } catch {
      // Already closed.
    }
    this.session = null
    this.player.close()
    this.canvas = null
    this.callbacks = null
  }
}
