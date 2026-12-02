import React from 'react'
import { AbsoluteFill, Sequence } from 'remotion'
import { BRAND } from '../theme'
import { BrowserFrame } from './BrowserFrame'
import { CalloutBadge } from './CalloutBadge'

export function FeatureScene({
  videoSrc,
  stillFallback,
  urlLabel,
  callout,
  zoomTarget = 1.14,
}: {
  videoSrc: string
  stillFallback?: string
  urlLabel: string
  callout: string
  zoomTarget?: number
}): React.ReactElement {
  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.navyDeep }}>
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 90% 70% at 70% 30%, rgba(242,84,27,0.12) 0%, transparent 55%), radial-gradient(ellipse 60% 50% at 15% 80%, rgba(226,232,240,0.06) 0%, transparent 50%)',
        }}
      />
      <BrowserFrame
        videoSrc={videoSrc}
        stillFallback={stillFallback}
        urlLabel={urlLabel}
        delay={6}
        zoomTarget={zoomTarget}
      />
      <Sequence from={48}>
        <CalloutBadge text={callout} delay={0} />
      </Sequence>
    </AbsoluteFill>
  )
}
