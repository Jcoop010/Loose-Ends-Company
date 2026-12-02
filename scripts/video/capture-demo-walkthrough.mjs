#!/usr/bin/env node
/**
 * Playwright capture script for Loose Ends launch promo.
 * Records 1920x1080 retina-sharp walkthroughs of /demo, /demo/autopilot, /demo/inventory.
 * Outputs WebM clips + still frames into .video-build/captures/ (gitignored).
 *
 * Usage: node scripts/video/capture-demo-walkthrough.mjs [baseUrl]
 * Default baseUrl: http://127.0.0.1:5173
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const OUT = path.join(ROOT, '.video-build', 'captures')
const VIDEO_PUBLIC = path.join(ROOT, 'video', 'public', 'captures')
const BASE = process.argv[2] || process.env.PROMO_BASE_URL || 'http://127.0.0.1:5173'

const VIEWPORT = { width: 1920, height: 1080 }
const DEVICE_SCALE = 2

fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(VIDEO_PUBLIC, { recursive: true })

async function waitForAppReady(page) {
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {})
  await page.waitForTimeout(800)
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready
  })
  await page.waitForTimeout(400)
}

async function smoothMouseMove(page, x, y, steps = 18) {
  await page.mouse.move(x, y, { steps })
}

async function hoverLocator(page, loc, { hoverMs = 700, click = false } = {}) {
  await loc.waitFor({ state: 'visible', timeout: 25_000 })
  await loc.scrollIntoViewIfNeeded()
  const box = await loc.boundingBox()
  if (!box) throw new Error('No bounding box for hover target')
  const cx = box.x + Math.min(box.width / 2, 80)
  const cy = box.y + box.height / 2
  await smoothMouseMove(page, cx, cy, 24)
  await page.waitForTimeout(hoverMs)
  if (click) {
    await loc.click({ delay: 40 })
    await page.waitForTimeout(600)
  }
  return { cx, cy }
}

async function recordClip(browser, name, run) {
  const clipDir = path.join(OUT, name)
  fs.rmSync(clipDir, { recursive: true, force: true })
  fs.mkdirSync(clipDir, { recursive: true })

  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE,
    recordVideo: {
      dir: clipDir,
      size: VIEWPORT,
    },
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
  })

  const page = await context.newPage()
  page.setDefaultTimeout(30_000)

  console.log(`[capture] ▶ ${name}`)
  await run(page)

  const stillPath = path.join(OUT, `${name}-still.png`)
  await page.screenshot({ path: stillPath, fullPage: false, type: 'png' })

  await page.close()
  await context.close()

  const files = fs.readdirSync(clipDir).filter(f => f.endsWith('.webm'))
  if (files.length === 0) throw new Error(`No webm recorded for ${name}`)
  const src = path.join(clipDir, files[0])
  const dest = path.join(OUT, `${name}.webm`)
  const destPublic = path.join(VIDEO_PUBLIC, `${name}.webm`)
  fs.copyFileSync(src, dest)
  fs.copyFileSync(src, destPublic)
  fs.copyFileSync(stillPath, path.join(VIDEO_PUBLIC, `${name}-still.png`))
  console.log(`[capture] ✓ ${name} → ${dest} (${(fs.statSync(dest).size / 1e6).toFixed(1)} MB)`)
  return dest
}

async function captureCommand(page) {
  await page.goto(`${BASE}/demo`, { waitUntil: 'domcontentloaded' })
  await waitForAppReady(page)

  // Metric labels are uppercase via CSS but DOM text is title case
  const documented = page.getByText('Documented Leaks', { exact: true })
  await documented.first().waitFor({ state: 'visible', timeout: 30_000 })
  await page.waitForTimeout(1200)

  await hoverLocator(page, page.getByText('Open Estimates', { exact: true }).first(), {
    hoverMs: 1000,
    click: false,
  })
  await page.waitForTimeout(500)

  const leakHeading = page.getByRole('heading', {
    name: /Live Revenue & Billing Leak Scanner/i,
  })
  if (await leakHeading.count()) {
    await leakHeading.first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
  }

  const issueInvoice = page.getByRole('button', { name: /Issue Invoice/i }).first()
  const createTask = page.getByRole('button', { name: /Create Follow-Up Task|follow-up/i }).first()
  if (await issueInvoice.count()) {
    await hoverLocator(page, issueInvoice, { hoverMs: 900, click: true })
    await page.waitForTimeout(1500)
  } else if (await createTask.count()) {
    await hoverLocator(page, createTask, { hoverMs: 900, click: true })
    await page.waitForTimeout(1500)
  } else {
    const firstLeak = page.locator('.exec-surface ul.divide-y > li').first()
    if (await firstLeak.count()) {
      await hoverLocator(page, firstLeak, { hoverMs: 1100, click: false })
    }
  }

  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(900)
  await hoverLocator(page, documented.first(), { hoverMs: 1100, click: false })
  await page.waitForTimeout(1000)
}

async function captureAutopilot(page) {
  await page.goto(`${BASE}/demo/autopilot`, { waitUntil: 'domcontentloaded' })
  await waitForAppReady(page)

  await page
    .getByRole('heading', { name: /Human-in-the-Loop Workflow Approvals/i })
    .waitFor({ state: 'visible', timeout: 30_000 })
  await page.waitForTimeout(1000)

  const pending = page.getByText('Pending Approval', { exact: true }).first()
  if (await pending.count()) {
    await hoverLocator(page, pending, { hoverMs: 1000, click: false })
  }

  const approveBtn = page.getByRole('button', { name: /Approve & Execute/i }).first()
  if (await approveBtn.count()) {
    await hoverLocator(page, approveBtn, { hoverMs: 900, click: true })
    await page.waitForTimeout(1800)
    await page
      .getByText(/Approved & Completed/i)
      .first()
      .waitFor({ state: 'visible', timeout: 10_000 })
      .catch(() => {})
  }

  await page.evaluate(() => window.scrollBy({ top: 260, behavior: 'smooth' }))
  await page.waitForTimeout(1400)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(1100)
}

async function captureInventory(page) {
  await page.goto(`${BASE}/demo/inventory`, { waitUntil: 'domcontentloaded' })
  await waitForAppReady(page)

  await page
    .getByRole('heading', { name: /Parts & Refrigerant Stock Ledger/i })
    .waitFor({ state: 'visible', timeout: 30_000 })
  await page.waitForTimeout(1000)

  const lowStock = page.getByText('Low Stock', { exact: true }).first()
  if (await lowStock.count()) {
    await hoverLocator(page, lowStock, { hoverMs: 1000, click: false })
  }

  const draftBtn = page.getByRole('button', { name: /Draft Restock PO/i }).first()
  if (await draftBtn.count()) {
    await hoverLocator(page, draftBtn, { hoverMs: 800, click: true })
    await page.waitForTimeout(1200)
  }

  const approvePo = page.getByRole('button', { name: /Owner Approve PO/i }).first()
  if (await approvePo.count()) {
    await hoverLocator(page, approvePo, { hoverMs: 700, click: true })
    await page.waitForTimeout(1100)
  }

  const receiveBtn = page.getByRole('button', { name: /Receive & Post Stock/i }).first()
  if (await receiveBtn.count()) {
    await hoverLocator(page, receiveBtn, { hoverMs: 700, click: true })
    await page.waitForTimeout(1400)
  }

  await page.waitForTimeout(1000)
}

async function main() {
  console.log(`[capture] Base URL: ${BASE}`)
  const res = await fetch(BASE).catch(() => null)
  if (!res || !res.ok) {
    console.error(`[capture] App not reachable at ${BASE}. Start with: npm run dev`)
    process.exit(1)
  }

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--font-render-hinting=none'],
  })

  try {
    await recordClip(browser, '01-command', captureCommand)
    await recordClip(browser, '02-autopilot', captureAutopilot)
    await recordClip(browser, '03-inventory', captureInventory)
    console.log('[capture] All clips ready in .video-build/captures/ and video/public/captures/')
  } finally {
    await browser.close()
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
