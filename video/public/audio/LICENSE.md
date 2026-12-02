# Audio licenses — Loose Ends 40s launch film

## Voiceover

Generated with ElevenLabs, then placed on the locked 40-second picture.

- Engine: ElevenLabs Creative Studio / text-to-speech
- Model: `eleven_v4` (highest-quality model available on the connected workspace)
- Voice: Daniel — Steady Broadcaster (`onwK4e9ZLuTAKqWW03F9`), a premade middle-aged British male broadcast voice
- Auditioned against: Brian — Deep, Resonant and Comforting (`nPczCjzI2devNBz1zQrb`) and Adam — Dominant, Firm (`pNInz6obpgDQGcFmaJgB`)
- Speed: the ElevenLabs MCP speech tool has no numeric speed, stability, or style controls. Native Daniel delivery on the full-script take was about 147 words per minute. A post-render `ffmpeg atempo=1.06` (speed 1.06) was applied so the cadence is brisk and not drawn out. Lines were sliced from that take and placed on the original cue starts; they finish early rather than stretching to fill each beat.
- Processing: light ffmpeg `deesser`, EBU R128 loudnorm to −16.0 LUFS on the VO stem (true peak −1.5 dBFS)

Credits spent on this pass: 864 (three full-script auditions × 288 credits, about $0.17 at the quoted rate). The six film lines were sliced from the Daniel take, so they did not incur a second generation. Account usage / remaining quota could not be read: `account_get_usage` requires the `user_read` permission, which this connection does not yet have.

### Commercial use (important)

ElevenLabs’ published terms (https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform):

- The **free plan does not include a commercial license** and cannot be used for any commercial purpose (including ads, a launch site, or a monetized channel). Non-commercial publishing must attribute ElevenLabs by including `elevenlabs.io` or `11.ai` in the title.
- **Paid plans include a commercial license** (except Beta Services). Upgrading later does not retroactively license output made on the free plan; regenerate after upgrading if needed.
- This workspace’s plan could not be confirmed from here. Confirm the account is on a paid plan before using this cut in a commercial launch.

## Music bed

- Title: Echoes
- Artist: Andrew Ev
- Source: Mixkit, https://mixkit.co/free-stock-music/ (asset https://assets.mixkit.co/music/188/188.mp3)
- Genre: Atmospheres
- License: Mixkit Stock Music Free License
  https://mixkit.co/license/#musicFree
- Use in this film: 40-second excerpt starting at 0:16 of the source, faded in 1.6s and out 2.4s, leveled to about −28 LUFS, then sidechain-ducked under the voiceover in the program mix.

The Mixkit Stock Music Free License permits commercial and non-commercial use in web and social video, podcasts, and online advertisements, including modification as part of a larger work. Attribution is appreciated but not required. It does not permit use in CDs or DVDs, video games, or TV or radio broadcast, and the raw track may not be redistributed or claimed as original music.

No UI whooshes or ticks were added.

## Program mix

`soundtrack.wav` is the ElevenLabs VO stem plus the ducked bed, loudnormed to about −17.0 LUFS with a WAV true peak of −1.5 dBFS (about −1.2 dBFS after AAC encode). No sample clipping.
