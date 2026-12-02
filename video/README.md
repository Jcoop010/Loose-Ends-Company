# Loose Ends Launch Promo (Remotion)

40-second 1080p60 launch video composition.

## Commands

From repo root (with `npm run dev` on `:5173`):

```bash
npm run video:capture   # Playwright → .video-build/captures + video/public/captures
npm run video:render    # Remotion → public/videos/loose-ends-launch.mp4
npm run video:still     # Poster → public/videos/loose-ends-launch-poster.jpg
```

Or from this folder:

```bash
npm run studio          # Remotion Studio preview
npm run render
npm run still
```

## Timing / copy

Edit `src/LaunchPromo.tsx` and `src/theme.ts` (`SECTIONS`) to tweak scene boundaries and on-screen callouts.

## Brand assets

Copied into `public/brand/` from the app’s `public/brand/` (logo-dark, logo-mark, SVGs).
