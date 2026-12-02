#!/usr/bin/env python3
"""Capture live Loose Ends demo UI for the 40s launch film.

Viewport 1920x1080, deviceScaleFactor 2.
Writes stills and Playwright recordings to .video-build/captures/.
Uses only the public sandbox at /demo — no production PII.
"""
from __future__ import annotations
import asyncio, os, shutil, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.video-build' / 'captures'
BASE = os.environ.get('LE_BASE_URL', 'http://127.0.0.1:5177')
CHROME = os.environ.get('CHROME_PATH', '/usr/bin/google-chrome')

async def settled(page, ms=800):
    await page.evaluate('() => document.fonts.ready')
    await page.wait_for_timeout(ms)

async def goto(page, path):
    await page.goto(BASE + path, wait_until='networkidle', timeout=60000)
    await settled(page, 1200)

async def shot(page, name):
    path = OUT / f'{name}.png'
    await page.screenshot(path=str(path), full_page=False)
    print('still', path.name)

async def move(page, x, y, steps=18):
    await page.mouse.move(x, y, steps=steps)

async def scroll_to_text(page, text):
    found = await page.evaluate(
        """(t) => {
          const e = [...document.querySelectorAll('body *')].find(
            el => el.childElementCount < 4 && (el.innerText || '').includes(t) && el.getClientRects().length
          );
          if (!e) return false;
          e.scrollIntoView({behavior: 'smooth', block: 'center'});
          return true;
        }""",
        text,
    )
    await page.wait_for_timeout(700)
    return found

async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # wipe previous clips so names stay stable
    for p in OUT.glob('*'):
        if p.is_file():
            p.unlink()

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        # One context per clip so each recording is a clean scene file.
        async def ctx():
            c = await browser.new_context(
                viewport={'width': 1920, 'height': 1080},
                device_scale_factor=2,
                record_video_dir=str(OUT),
                record_video_size={'width': 1920, 'height': 1080},
            )
            page = await c.new_page()
            return c, page

        async def close_named(c, page, name):
            await page.close()
            video = page.video
            await c.close()
            if video:
                dest = OUT / f'{name}.webm'
                src = await video.path()
                shutil.move(src, dest)
                print('clip', dest.name)

        # --- Landing: Easy Migration framing (No migration / Start read-only) ---
        c, page = await ctx()
        await goto(page, '/')
        await shot(page, '01_landing_hero')
        await move(page, 400, 400)
        await page.mouse.wheel(0, 280)
        await page.wait_for_timeout(800)
        await scroll_to_text(page, 'No migration')
        await shot(page, '02_landing_no_migration')
        await page.wait_for_timeout(1400)
        await close_named(c, page, '01_landing')

        # --- Demo command + Shadow Mode (zero-migration CSV, read-only) ---
        c, page = await ctx()
        await goto(page, '/demo')
        await shot(page, '03_demo_command')
        await move(page, 960, 400, steps=20)
        await scroll_to_text(page, 'ZERO-MIGRATION SHADOW MODE')
        await page.wait_for_timeout(600)
        await shot(page, '04_shadow_before')
        btn = page.get_by_role('button', name='Try Shadow Mode (QuickBooks CSV)')
        if await btn.count():
            box = await btn.first.bounding_box()
            if box:
                await move(page, box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, steps=24)
                await page.wait_for_timeout(400)
                await btn.first.click()
                await page.wait_for_timeout(1600)
                await shot(page, '05_shadow_after')
                await scroll_to_text(page, 'Harborview Medical Suites')
                await page.wait_for_timeout(700)
                await shot(page, '06_shadow_findings')
        else:
            print('WARN: Shadow Mode button not found')
        await page.wait_for_timeout(1200)
        await close_named(c, page, '02_shadow')

        # --- Autopilot: approvals / closed-loop ops ---
        c, page = await ctx()
        await goto(page, '/demo/autopilot')
        await shot(page, '07_autopilot')
        await move(page, 700, 500, steps=16)
        await scroll_to_text(page, 'Needs your approval')
        await page.wait_for_timeout(500)
        await shot(page, '08_autopilot_approvals')
        # hover first visible approval-ish button if any
        for label in ('Approve', 'Review', 'Allow'):
            loc = page.get_by_role('button', name=label).first
            if await loc.count() and await loc.is_visible():
                box = await loc.bounding_box()
                if box:
                    await move(page, box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, steps=16)
                    await page.wait_for_timeout(600)
                break
        await page.mouse.wheel(0, 240)
        await page.wait_for_timeout(1000)
        await shot(page, '09_autopilot_lower')
        await close_named(c, page, '03_autopilot')

        # --- Inventory: stock / fulfillment clarity ---
        c, page = await ctx()
        await goto(page, '/demo/inventory')
        await shot(page, '10_inventory')
        await move(page, 800, 420, steps=16)
        await scroll_to_text(page, 'Parts & Refrigerant Stock Ledger')
        await page.wait_for_timeout(600)
        await shot(page, '11_inventory_ledger')
        await page.mouse.wheel(0, 320)
        await page.wait_for_timeout(900)
        await shot(page, '12_inventory_pos')
        await close_named(c, page, '04_inventory')

        await browser.close()
        print('done', sorted(p.name for p in OUT.iterdir()))

if __name__ == '__main__':
    asyncio.run(main())
