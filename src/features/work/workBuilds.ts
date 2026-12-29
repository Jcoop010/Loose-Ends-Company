export type WorkCategory =
  | 'All'
  | 'Industrial & Heavy Civil'
  | 'Commercial Trades'
  | 'Healthcare'
  | 'Music & Creative'

export interface WorkBuild {
  id: string
  slug: string
  name: string
  url: string
  category: Exclude<WorkCategory, 'All'>
  styleTag: string
  swatches: readonly [string, string, string]
  signature: string
  screenshot: string
}

export interface TransformationReel {
  id: string
  title: string
  client: string
  videoSrc: string
  posterSrc?: string
  duration?: string
}

export const WORK_CATEGORIES: readonly WorkCategory[] = [
  'All',
  'Industrial & Heavy Civil',
  'Commercial Trades',
  'Healthcare',
  'Music & Creative',
] as const

export const WORK_BUILDS: readonly WorkBuild[] = [
  {
    id: 'BUILD-01',
    slug: 'pioneer-pipe',
    name: 'Pioneer Pipe / Pioneer Group',
    url: 'https://pioneer-pipe.vercel.app',
    category: 'Industrial & Heavy Civil',
    styleTag: 'Deep Steel Navy 4-Shop Fabrication Spec Sheet',
    swatches: ['#0B192C', '#D92323', '#E2E8F0'],
    signature: 'Interactive 4-shop capacity matrix & WebGL NDT X-ray weld inspection ring.',
    screenshot: '/work/pioneer-pipe.png',
  },
  {
    id: 'BUILD-02',
    slug: 'murray-sheet-metal',
    name: 'Murray Sheet Metal',
    url: 'https://murray-sheet-metal.vercel.app',
    category: 'Commercial Trades',
    styleTag: 'Obsidian Cryo-Cyan 4-Division Waterjet Showcase',
    swatches: ['#0A0C10', '#06B6D4', '#CBD2D9'],
    signature: '4-division switcher with interactive brushed-metal Waterjet Slicer Lab.',
    screenshot: '/work/murray-sheet-metal.png',
  },
  {
    id: 'BUILD-03',
    slug: 'united-construction',
    name: 'United Construction Co. (UCCI)',
    url: 'https://united-construction-wv.vercel.app',
    category: 'Industrial & Heavy Civil',
    styleTag: 'Forged Graphite Industrial GC Monograph',
    swatches: ['#0F1115', '#B91C1C', '#C9D2DC'],
    signature: 'Serif annual-report safety ledger (0 OSHA recordables since 2012, EMR < 0.66) & division filter.',
    screenshot: '/work/united-construction.png',
  },
  {
    id: 'BUILD-04',
    slug: 'jc-bosley',
    name: 'J.C. Bosley Construction',
    url: 'https://jc-bosley.vercel.app',
    category: 'Industrial & Heavy Civil',
    styleTag: '1956 Heritage Broadsheet & Dispatch Terminal',
    swatches: ['#14100E', '#D4A359', '#C8282F'],
    signature: 'Daylight National Crane hero, FMCSA DOT/MC ticker & 2D blue-line boom load chart.',
    screenshot: '/work/jc-bosley.png',
  },
  {
    id: 'BUILD-05',
    slug: 'carvers-eph',
    name: "Carver's Electric, Plumbing & Heating",
    url: 'https://carvers-eph.vercel.app',
    category: 'Commercial Trades',
    styleTag: 'Dark Oxblood & Copper 3-Trade Dispatch Matrix',
    swatches: ['#1C090D', '#D97724', '#F5B041'],
    signature: '3-pillar trade switcher (Electric | Plumbing | Heating) & 1946 OH/WV license bar.',
    screenshot: '/work/carvers-eph.png',
  },
  {
    id: 'BUILD-06',
    slug: '3d-construction',
    name: '3D Construction, LLC',
    url: 'https://3d-construction-two.vercel.app',
    category: 'Commercial Trades',
    styleTag: 'Dark Forest Steel CAD Configurator',
    swatches: ['#0D1F18', '#D97706', '#AD190A'],
    signature: 'Numbered CAD spec tabs (01 STEEL–04 GLASS) & sticky live BOM readout.',
    screenshot: '/work/3d-construction.png',
  },
  {
    id: 'BUILD-07',
    slug: 'mondo-building',
    name: 'Mondo Building & Excavating',
    url: 'https://mondo-building.vercel.app',
    category: 'Industrial & Heavy Civil',
    styleTag: 'Dark Jet 3D Laser-Grade Cutaway',
    swatches: ['#09090B', '#DC2626', '#FFFFFF'],
    signature: 'Live 3D laser-grade datum plane & damped-spring cut/fill yardage playground.',
    screenshot: '/work/mondo-building.png',
  },
  {
    id: 'BUILD-08',
    slug: 'athens-dental-arts',
    name: 'Athens Dental Arts',
    url: 'https://athens-dental-arts.vercel.app',
    category: 'Healthcare',
    styleTag: 'Warm Cream Editorial Healthcare Sanctuary',
    swatches: ['#FBF9F6', '#2A6F6E', '#1D2A29'],
    signature: 'Calm patient-first visit strip, doctor portraits & clear appointment flow.',
    screenshot: '/work/athens-dental-arts.png',
  },
  {
    id: 'BUILD-09',
    slug: 'the-settlement',
    name: 'The Settlement',
    url: 'https://the-settlement-band.vercel.app',
    category: 'Music & Creative',
    styleTag: 'Persistent 3D Multiplane WebGL World',
    swatches: ['#1A1F1C', '#EA580C', '#E2E8F0'],
    signature: 'Concho Overlook 3D WebGL world, live weather/USGS river gauge & VaultAudioDock.',
    screenshot: '/work/the-settlement.png',
  },
  {
    id: 'BUILD-10',
    slug: 'al-cardwell-music',
    name: 'Al Cardwell Music',
    url: 'https://alcardwellmusic.com',
    category: 'Music & Creative',
    styleTag: 'WebGPU Brass Harmonic Console',
    swatches: ['#121212', '#D4A24C', '#F5EFE6'],
    signature: '4-Channel Studio Switchboard, 34 playable tracks & before/after reels.',
    screenshot: '/work/al-cardwell-music.png',
  },
] as const

/**
 * Drop exported MP4 + poster pairs from loose-ends-reel-studio into
 * public/work/reels/ and register them here. When empty, /work renders
 * a clean walkthrough request CTA instead of empty video placeholders.
 */
export const TRANSFORMATION_REELS: readonly TransformationReel[] = []
