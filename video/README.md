# Loose Ends launch promo

40-second, 1920×1080, 60fps film assembled in Remotion from live Playwright captures of the public sandbox.

## Output

- `public/videos/loose-ends-launch.mp4`
- `public/videos/loose-ends-launch-poster.jpg`

## Adjust copy or timing

Edit `video/src/LaunchPromo.tsx`, specifically the `SCENES` object at the top:

| Key | Clock | Copy field |
|---|---|---|
| `hook` | 0:00–0:04 | `headline` |
| `migration` | 0:04–0:12 | `callout` |
| `shadow` | 0:12–0:21 | `callout` |
| `workflows` | 0:21–0:32 | `callout` |
| `outro` | 0:32–0:40 | `line`, `url` |

`from` and `dur` are in frames at 60fps (240 frames = 4 seconds). Audio drop-in comments are in the same file.

## Recapture live UI

Requires the app running locally (for example `npm run dev -- --port 5177`).

```bash
LE_BASE_URL=http://127.0.0.1:5177 python3 scripts/capture-launch-promo.py
# then re-encode .video-build/captures/*.webm to .video-build/captures/mp4/ at 60fps
```

`.video-build/` is gitignored.

## Render

```bash
cd video
npx remotion render src/index.ts LaunchPromo ../public/videos/loose-ends-launch.mp4 --codec=h264 --crf=16 --muted --browser-executable=/usr/bin/google-chrome
npx remotion still src/index.ts LaunchPromo ../public/videos/loose-ends-launch-poster.jpg --frame=198 --browser-executable=/usr/bin/google-chrome
```
