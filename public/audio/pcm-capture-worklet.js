/**
 * Loose Ends OS Field Co-Pilot microphone worklet.
 * Accumulates ~100 ms of mono Float32 audio, then posts it to the main thread.
 */
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunks = []
    this.length = 0
    this.targetLength = 2048
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (!channel) return true

    this.chunks.push(new Float32Array(channel))
    this.length += channel.length

    if (this.length >= this.targetLength) {
      const merged = new Float32Array(this.length)
      let offset = 0
      for (const chunk of this.chunks) {
        merged.set(chunk, offset)
        offset += chunk.length
      }
      this.port.postMessage(merged, [merged.buffer])
      this.chunks = []
      this.length = 0
    }
    return true
  }
}

registerProcessor('pcm-capture', PcmCaptureProcessor)
