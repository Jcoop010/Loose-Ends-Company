import React, { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'

export function HeroLaunchPhonePlayer(): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [isMobile, setIsMobile] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [hasEnded, setHasEnded] = useState(false)
  const [videoError, setVideoError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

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
      }
    }
    applyPreference()
    mq.addEventListener?.('change', applyPreference)
    return () => mq.removeEventListener?.('change', applyPreference)
  }, [])

  // Reliable autoplay: Chrome/Safari/Edge require muted + explicit .play()
  useEffect(() => {
    if (prefersReducedMotion) return
    const el = videoRef.current
    if (!el) return
    el.muted = true
    void el.play().catch(() => {})
  }, [prefersReducedMotion, isMobile])

  const videoSrc = isMobile
    ? '/video/loose-ends-flagship-9x16.mp4'
    : '/video/loose-ends-flagship-16x9.mp4'
  const posterSrc = '/video/loose-ends-flagship-poster.jpg'

  const handleWatchWithSound = () => {
    const el = videoRef.current
    if (!el) return
    el.currentTime = 0
    el.muted = false
    el.loop = false
    setIsMuted(false)
    setHasEnded(false)
    void el.play().catch(() => {})
  }

  const containerClass = isMobile
    ? 'relative mx-auto flex w-full max-w-[360px] justify-center aspect-[9/16] max-h-[78vh]'
    : 'relative mx-auto w-full max-w-4xl aspect-video'

  return (
    <div className={containerClass}>
      <div className="relative w-full h-full overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0D1B2A] shadow-2xl">
        <video
          key={videoSrc}
          ref={videoRef}
          poster={posterSrc}
          autoPlay={!prefersReducedMotion}
          muted={isMuted}
          loop
          playsInline
          controls
          preload="auto"
          onClick={() => {
            if (isMuted && !hasEnded) {
              handleWatchWithSound()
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
          onEnded={() => setHasEnded(true)}
          onError={e => {
            const code = e.currentTarget.error?.code
            setVideoError(code ? `Video load error (code ${code})` : 'Video failed to load')
          }}
          className="h-full w-full object-cover cursor-pointer bg-[#0D1B2A]"
        >
          <source src={videoSrc} type="video/mp4" />
          {!isMobile && (
            <track
              kind="captions"
              src="/video/loose-ends-flagship-16x9.vtt"
              srcLang="en"
              label="English"
              default
            />
          )}
        </video>

        {videoError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F172A] text-slate-300 p-6 text-center backdrop-blur-md">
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

        {isMuted && !hasEnded && !videoError && (
          <div className="absolute inset-x-0 bottom-6 flex justify-center px-4 pointer-events-none">
            <button
              type="button"
              onClick={handleWatchWithSound}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-500/60 bg-slate-950/80 px-5 py-2.5 text-sm font-bold text-white shadow-xl backdrop-blur-md hover:border-[#EA580C] hover:bg-slate-900 transition"
            >
              <Volume2 className="h-4 w-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
              Unmute / Sound On
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
