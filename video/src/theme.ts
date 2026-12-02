export const BRAND = {
  navy: '#0D1B2A',
  orange: '#F2541B',
  white: '#FFFFFF',
  slate: '#E2E8F0',
  slateMuted: '#94A3B8',
  navyDeep: '#08131F',
  orangeSoft: 'rgba(242, 84, 27, 0.16)',
} as const

export const FPS = 60
export const WIDTH = 1920
export const HEIGHT = 1080
/** 40 seconds @ 60fps */
export const DURATION_FRAMES = 40 * FPS

export const SECTIONS = {
  hook: { from: 0, frames: 4 * FPS }, // 0–4s
  feature1: { from: 4 * FPS, frames: 9 * FPS }, // 4–13s
  feature2: { from: 13 * FPS, frames: 10 * FPS }, // 13–23s
  feature3: { from: 23 * FPS, frames: 9 * FPS }, // 23–32s
  outro: { from: 32 * FPS, frames: 8 * FPS }, // 32–40s
} as const
