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

`from` and `dur` are in frames at 60fps (240 frames = 4 seconds).

The voiceover script, cue times, and music license are in `video/public/audio/VOICEOVER.md` and `video/public/audio/LICENSE.md`. To change VO copy, regenerate the stem, rebuild `soundtrack.wav`, and re-render (or remux) the MP4. Cue times and the current script are also documented at the top of `video/src/LaunchPromo.tsx`.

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
npx remotion render src/index.ts LaunchPromo ../public/videos/loose-ends-launch.mp4 --codec=h264 --crf=16 --audio-codec=aac --audio-bitrate=192k --browser-executable=/usr/bin/google-chrome
npx remotion still src/index.ts LaunchPromo ../public/videos/loose-ends-launch-poster.jpg --frame=198 --browser-executable=/usr/bin/google-chrome
```

A pixel-identical alternative, used for the narrated master so the picture stays exactly as already rendered, is to mux `video/public/audio/soundtrack.wav` onto the existing silent MP4 with ffmpeg (`-c:v copy -c:a aac`).
