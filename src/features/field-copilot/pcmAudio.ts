/** PCM helpers + browser audio plumbing for the Field Co-Pilot. */

type AudioContextCtor = typeof AudioContext

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  if (typeof AudioContext !== 'undefined') return AudioContext
  const win = window as Window & { webkitAudioContext?: AudioContextCtor }
  return win.webkitAudioContext ?? null
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Linear resample of float PCM, used when the browser ignores the 16 kHz hint. */
export function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input
  const ratio = toRate / fromRate
  const outLength = Math.max(1, Math.floor(input.length * ratio))
  const output = new Float32Array(outLength)
  for (let i = 0; i < outLength; i += 1) {
    const position = i / ratio
    const index = Math.floor(position)
    const next = Math.min(index + 1, input.length - 1)
    const fraction = position - index
    output[i] = input[index] * (1 - fraction) + input[next] * fraction
  }
  return output
}

/** Float32 [-1, 1] -> base64 of little-endian 16-bit PCM. */
export function encodePcm16Base64(samples: Float32Array): string {
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
  }
  const bytes = new Uint8Array(pcm.buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

/**
 * Captures microphone audio at 16 kHz mono PCM16. Prefers AudioWorklet and
 * falls back to ScriptProcessor on older WebViews.
 */
export class MicCapture {
  private ctx: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private worklet: AudioWorkletNode | null = null
  private processor: ScriptProcessorNode | null = null
  private sink: GainNode | null = null
  private muted = false

  async start(stream: MediaStream, onChunk: (base64Pcm: string) => void): Promise<void> {
    const Ctor = resolveAudioContextCtor()
    if (!Ctor) throw new Error('Web Audio is not supported in this browser.')

    const ctx = new Ctor({ sampleRate: 16_000 })
    this.ctx = ctx
    await ctx.resume().catch(() => undefined)
    this.source = ctx.createMediaStreamSource(stream)

    const handleSamples = (samples: Float32Array) => {
      if (this.muted || samples.length === 0) return
      const resampled = resampleLinear(samples, ctx.sampleRate, 16_000)
      onChunk(encodePcm16Base64(resampled))
    }

    try {
      await ctx.audioWorklet.addModule('/audio/pcm-capture-worklet.js')
      const node = new AudioWorkletNode(ctx, 'pcm-capture')
      node.port.onmessage = (event: MessageEvent<Float32Array>) => handleSamples(event.data)
      const sink = ctx.createGain()
      sink.gain.value = 0
      this.source.connect(node)
      node.connect(sink)
      sink.connect(ctx.destination)
      this.worklet = node
      this.sink = sink
    } catch {
      // Older Safari/WebViews: keep the field session usable.
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      processor.onaudioprocess = event => {
        handleSamples(event.inputBuffer.getChannelData(0).slice())
      }
      const sink = ctx.createGain()
      sink.gain.value = 0
      this.source.connect(processor)
      processor.connect(sink)
      sink.connect(ctx.destination)
      this.processor = processor
      this.sink = sink
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted
  }

  stop(): void {
    this.muted = true
    this.worklet?.port.close()
    this.worklet?.disconnect()
    this.processor?.disconnect()
    this.source?.disconnect()
    this.sink?.disconnect()
    this.worklet = null
    this.processor = null
    this.source = null
    this.sink = null
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
    }
  }
}

/**
 * Plays streamed 24 kHz PCM audio chunks back-to-back. `interrupt()` is the
 * barge-in path: it stops queued playback immediately.
 */
export class PcmPlayer {
  private ctx: AudioContext | null = null
  private nextStartTime = 0
  private sources = new Set<AudioBufferSourceNode>()

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx
    const Ctor = resolveAudioContextCtor()
    if (!Ctor) throw new Error('Web Audio is not supported in this browser.')
    this.ctx = new Ctor({ sampleRate: 24_000 })
    return this.ctx
  }

  async resume(): Promise<void> {
    const ctx = this.ensureContext()
    if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined)
  }

  enqueue(base64Pcm: string): void {
    let ctx: AudioContext
    try {
      ctx = this.ensureContext()
    } catch {
      return
    }
    const bytes = base64ToBytes(base64Pcm)
    const sampleCount = Math.floor(bytes.byteLength / 2)
    if (sampleCount === 0) return

    const buffer = ctx.createBuffer(1, sampleCount, 24_000)
    const channel = buffer.getChannelData(0)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let i = 0; i < sampleCount; i += 1) {
      channel[i] = view.getInt16(i * 2, true) / 0x8000
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    const startAt = Math.max(ctx.currentTime + 0.02, this.nextStartTime)
    source.start(startAt)
    this.nextStartTime = startAt + buffer.duration
    this.sources.add(source)
    source.onended = () => this.sources.delete(source)
  }

  /** Barge-in: drop everything queued. */
  interrupt(): void {
    for (const source of Array.from(this.sources)) {
      source.onended = null
      try {
        source.stop()
      } catch {
        // already stopped
      }
    }
    this.sources.clear()
    this.nextStartTime = 0
  }

  close(): void {
    this.interrupt()
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
    }
  }
}
