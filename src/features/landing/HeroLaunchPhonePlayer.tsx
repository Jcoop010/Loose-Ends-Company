import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function HeroLaunchPhonePlayer(): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isMuted, setIsMuted] = useState(true)
  const [isLooping, setIsLooping] = useState(true)
  const [hasEnded, setHasEnded] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [videoError, setVideoError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyPreference = () => {
      const reduced = mq.matches
      setPrefersReducedMotion(reduced)
      const el = videoRef.current
      if (!el) return
      if (reduced) {
        el.pause()
        setIsPlaying(false)
      }
    }
    applyPreference()
    mq.addEventListener?.('change', applyPreference)
    return () => mq.removeEventListener?.('change', applyPreference)
  }, [])

  // Reliable autoplay: Chrome/Safari/Edge require muted + explicit .play() on mount
  useEffect(() => {
    if (prefersReducedMotion) return
    const el = videoRef.current
    if (!el) return
    el.muted = true
    void el.play().catch(() => {})
  }, [prefersReducedMotion])

  const handleWatchWithSound = () => {
    const el = videoRef.current
    if (!el) return
    el.currentTime = 0
    el.muted = false
    el.loop = false
    setIsMuted(false)
    setIsLooping(false)
    setHasEnded(false)
    setCurrentTime(0)
    void el.play().then(
      () => setIsPlaying(true),
      () => setIsPlaying(false),
    )
  }

  const handleTogglePlay = () => {
    const el = videoRef.current
    if (!el) return
    if (hasEnded) {
      handleWatchWithSound()
      return
    }
    if (el.paused) {
      void el.play().then(
        () => setIsPlaying(true),
        () => setIsPlaying(false),
      )
    } else {
      el.pause()
      setIsPlaying(false)
    }
  }

  const handleToggleMute = () => {
    const el = videoRef.current
    if (!el) return
    if (el.muted) {
      handleWatchWithSound()
      return
    }
    el.muted = true
    setIsMuted(true)
  }

  const handleScrub = (event: React.ChangeEvent<HTMLInputElement>) => {
    const el = videoRef.current
    if (!el) return
    const next = Number(event.target.value)
    if (Number.isFinite(next)) {
      el.currentTime = next
      setCurrentTime(next)
      setHasEnded(false)
    }
  }

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0

  return (
    <div className="relative mx-auto flex w-full max-w-[300px] sm:max-w-[340px] lg:max-w-[360px] justify-center">
      {/* Subtle warm ambient glow behind the brushed-titanium bezel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[52px] bg-radial from-[#EA580C]/20 via-[#EA580C]/5 to-transparent blur-2xl"
      />

      {/* Obsidian / brushed-titanium phone bezel */}
      <div className="relative w-full rounded-[38px] border border-slate-700/70 bg-gradient-to-b from-slate-800/90 via-[#0B1220] to-slate-900/95 p-[10px] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[30px] bg-[#070D17]">
          <video
            ref={videoRef}
            poster="/video/launch-poster.jpg"
            autoPlay={!prefersReducedMotion}
            muted={isMuted}
            loop={isLooping}
            playsInline
            preload="auto"
            onClick={() => {
              if (isMuted && !hasEnded) {
                handleWatchWithSound()
              } else {
                handleTogglePlay()
              }
            }}
            onCanPlay={() => {
              if (!prefersReducedMotion && isMuted) {
                const el = videoRef.current
                if (el) {
                  el.muted = true
                  void el.play().catch(() => {})
                }
              }
            }}
            onLoadedMetadata={e => {
              const d = e.currentTarget.duration
              if (Number.isFinite(d) && d > 0) setDuration(d)
            }}
            onTimeUpdate={e => {
              setCurrentTime(e.currentTarget.currentTime)
            }}
            onPlay={() => {
              setIsPlaying(true)
              setHasEnded(false)
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false)
              if (!isLooping) setHasEnded(true)
            }}
            onError={e => {
              const code = e.currentTarget.error?.code
              setVideoError(code ? `Video load error (code ${code})` : 'Video failed to load')
            }}
            className="h-full w-full cursor-pointer object-cover"
          >
            <source
              src="/video/loose-ends-os-launch-vertical-final.mp4"
              type="video/mp4"
            />
            <track
              kind="captions"
              src="/launch-captions.vtt"
              srcLang="en"
              label="English"
              default
            />
          </video>

          {/* Video load-error fallback (dark-navy, never fail silently) */}
          {videoError ? (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F172A] text-slate-300 p-6 text-center backdrop-blur-md"
            >
              <p className="text-sm font-medium mb-2">{videoError}</p>
              <button
                type="button"
                onClick={() => {
                  setVideoError(null)
                  const el = videoRef.current
                  if (el) {
                    el.load()
                    void el.play().catch(() => {})
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#EA580C] px-4 py-2 text-xs font-bold text-[#EA580C] hover:bg-[#EA580C] hover:text-white transition"
              >
                Retry
              </button>
            </div>
          ) : null}

          {/* Reduced-motion clean Play button over poster */}
          {prefersReducedMotion && !isPlaying && !hasEnded ? (
            <button
              type="button"
              onClick={handleWatchWithSound}
              aria-label="Play launch film with sound"
              className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-xl hover:bg-[#C2410C] transition"
            >
              <Play className="ml-0.5 h-7 w-7" aria-hidden="true" />
            </button>
          ) : null}

          {/* Floating "Watch with sound (0:57)" pill near bottom-center above caption cue area */}
          {isMuted && !hasEnded ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center px-4">
              <button
                type="button"
                onClick={handleWatchWithSound}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-500/60 bg-slate-950/75 px-4 py-2.5 text-xs font-bold text-white shadow-xl backdrop-blur-md hover:border-[#EA580C] hover:bg-slate-900/90 transition touch-target"
              >
                <Volume2 className="h-4 w-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
                <span>Watch with sound (0:57)</span>
              </button>
            </div>
          ) : null}

          {/* Minimal unobtrusive controls revealed once unmuted */}
          {!isMuted && !hasEnded ? (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent px-3.5 pb-3 pt-7">
              <input
                type="range"
                aria-label="Seek launch video"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                onChange={handleScrub}
                style={{
                  background: `linear-gradient(to right, #EA580C ${progressPct}%, rgba(148,163,184,0.35) ${progressPct}%)`,
                }}
                className="mb-2 h-1 w-full cursor-pointer appearance-none rounded-full accent-[#EA580C]"
              />
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-200">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? 'Pause launch video' : 'Play launch video'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-[#EA580C] transition"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? 'Unmute launch video' : 'Mute launch video'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-[#EA580C] transition"
                  >
                    {isMuted ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <span className="font-mono tabular-nums text-slate-300">
                  {formatClock(currentTime)} / {formatClock(duration)}
                </span>
              </div>
            </div>
          ) : null}

          {/* Clean Replay + Start Free Shadow Audit end overlay */}
          {hasEnded ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 bg-slate-950/85 p-6 text-center backdrop-blur-md">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FF9F7A]">
                Ready in 48 Hours
              </p>
              <p className="text-lg font-extrabold text-white leading-snug">
                See what&apos;s slipping through your ledger.
              </p>
              <a
                href="#audit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] px-4 py-3 text-sm font-bold text-white shadow-lg transition touch-target"
              >
                Start Free Shadow Audit
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={handleWatchWithSound}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-400 hover:text-white transition touch-target"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
