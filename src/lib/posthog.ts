/**
 * PostHog product analytics + session replay for the public /check funnel.
 * Client-side only: no-ops in Node/test environments. Funnel events carry an
 * allowlisted set of non-sensitive properties so zero CSV rows, client names,
 * or financial amounts ever leave the browser.
 */

type ViteEnv = Record<string, string | undefined>

const viteEnv: ViteEnv = import.meta.env as unknown as ViteEnv

// Analytics is opt-in. A missing or invalid project key must not make every
// public page emit failed PostHog requests into the console.
export const POSTHOG_PROJECT_API_KEY = (viteEnv.VITE_POSTHOG_KEY ?? '').trim()
export const POSTHOG_API_HOST =
  (viteEnv.VITE_POSTHOG_HOST ?? '').trim() || 'https://us.i.posthog.com'
export const POSTHOG_ENABLED =
  (viteEnv.VITE_POSTHOG_ENABLED ?? '').trim().toLowerCase() === 'true' &&
  POSTHOG_PROJECT_API_KEY.length > 0

export type CheckFunnelEventName =
  | 'sample_csv_clicked'
  | 'csv_uploaded'
  | 'checkout_tier_clicked'

export type CheckFunnelProperties = Record<string, string>

interface PostHogClient {
  capture: (event: string, properties?: Record<string, unknown>) => void
}

const SAFE_FUNNEL_PROPERTY_KEYS = ['source', 'tier'] as const
const MAX_SAFE_PROPERTY_LENGTH = 64

let posthogClient: PostHogClient | null = null
let initStarted = false
const queuedEvents: Array<{ event: CheckFunnelEventName; properties: CheckFunnelProperties }> = []

export function sanitizeFunnelProperties(
  properties: CheckFunnelProperties,
): CheckFunnelProperties {
  const safe: CheckFunnelProperties = { surface: 'check' }
  for (const key of SAFE_FUNNEL_PROPERTY_KEYS) {
    const value = properties[key]
    if (typeof value === 'string' && value.length > 0 && value.length <= MAX_SAFE_PROPERTY_LENGTH) {
      safe[key] = value
    }
  }
  return safe
}

function flushQueuedEvents(): void {
  if (!posthogClient) return
  for (const queued of queuedEvents.splice(0)) {
    posthogClient.capture(queued.event, queued.properties)
  }
}

export function initPostHog(): void {
  if (!POSTHOG_ENABLED || initStarted || typeof window === 'undefined') return
  initStarted = true
  void import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(POSTHOG_PROJECT_API_KEY, {
        api_host: POSTHOG_API_HOST,
        person_profiles: 'identified_only',
        autocapture: false,
        capture_pageview: true,
        session_recording: {
          // Mask every input value; text marked `ph-mask` is masked too.
          maskAllInputs: true,
        },
      })
      // Replay still respects the PostHog project setting; this only clears
      // the SDK-side disable flag so the funnel page records when allowed.
      posthog.startSessionRecording()
      posthogClient = posthog
      flushQueuedEvents()
    })
    .catch(() => {
      // Analytics is best-effort; it must never block the public check page.
    })
}

export function captureCheckFunnelEvent(
  event: CheckFunnelEventName,
  properties: CheckFunnelProperties = {},
): void {
  const safeProperties = sanitizeFunnelProperties(properties)
  if (posthogClient) {
    posthogClient.capture(event, safeProperties)
    return
  }
  queuedEvents.push({ event, properties: safeProperties })
  if (queuedEvents.length > 20) queuedEvents.shift()
}
