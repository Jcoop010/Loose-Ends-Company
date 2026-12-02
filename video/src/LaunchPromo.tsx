import React from 'react'
import { AbsoluteFill, Sequence } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Outfit'
import { BrandHook } from './components/BrandHook'
import { FeatureScene } from './components/FeatureScene'
import { OutroScene } from './components/OutroScene'
import { BRAND, SECTIONS } from './theme'

const { fontFamily } = loadFont()

/**
 * 40s / 1080p60 Loose Ends launch promo.
 *
 * Timing (edit here to tweak copy/pacing):
 * - 0–4s   BrandHook headline
 * - 4–13s  Command Center capture + callout
 * - 13–23s Autopilot capture + callout
 * - 23–32s Inventory capture + callout
 * - 32–40s ROI cards → end card CTA
 *
 * Capture sources live in video/public/captures/ (from scripts/video/capture-demo-walkthrough.mjs).
 */
export const LaunchPromo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.navy, fontFamily }}>
      <Sequence from={SECTIONS.hook.from} durationInFrames={SECTIONS.hook.frames}>
        <BrandHook />
      </Sequence>

      <Sequence from={SECTIONS.feature1.from} durationInFrames={SECTIONS.feature1.frames}>
        <FeatureScene
          videoSrc="captures/01-command.webm"
          stillFallback="captures/01-command-still.png"
          urlLabel="looseendsos.app/demo"
          callout="Recover missed revenue automatically."
          zoomTarget={1.16}
        />
      </Sequence>

      <Sequence from={SECTIONS.feature2.from} durationInFrames={SECTIONS.feature2.frames}>
        <FeatureScene
          videoSrc="captures/02-autopilot.webm"
          stillFallback="captures/02-autopilot-still.png"
          urlLabel="looseendsos.app/demo/autopilot"
          callout="Cut hours of manual admin every week."
          zoomTarget={1.12}
        />
      </Sequence>

      <Sequence from={SECTIONS.feature3.from} durationInFrames={SECTIONS.feature3.frames}>
        <FeatureScene
          videoSrc="captures/03-inventory.webm"
          stillFallback="captures/03-inventory-still.png"
          urlLabel="looseendsos.app/demo/inventory"
          callout="Eliminate costly errors & delays."
          zoomTarget={1.13}
        />
      </Sequence>

      <Sequence from={SECTIONS.outro.from} durationInFrames={SECTIONS.outro.frames}>
        <OutroScene />
      </Sequence>
    </AbsoluteFill>
  )
}
