/**
 * Loose Ends — 40s launch promo (1920×1080, 60fps)
 *
 * HOW TO ADJUST COPY, PACING, OR TIMING
 * -------------------------------------
 * Edit the SCENES object below. `from` and `dur` are in frames (60 frames = 1 second).
 * Headlines and callouts are the on-screen copy for each beat. Change the strings
 * here; you do not need to hunt through layout components.
 *
 *   hook       0:00–0:04  Brand logo reveal + headline
 *   migration  0:04–0:12  Live landing UI (closest real “easy migration” screen)
 *   shadow     0:12–0:21  Live /demo Shadow Mode (read-only CSV audit)
 *   workflows  0:21–0:32  Live /demo/autopilot then /demo/inventory
 *   outro      0:32–0:40  Logo, closing line, looseendsos.app
 *
 * AUDIO
 * -----
 * The film plays a pre-mixed 40s program from video/public/audio/soundtrack.wav
 * (ElevenLabs Daniel VO + ducked Mixkit bed, about –17 LUFS, true peak –1.5 dBFS).
 * Stems:
 *
 *   public/audio/soundtrack.wav  — final mix used by <Audio />
 *   public/audio/voiceover.wav   — 40s ElevenLabs VO stem, –16.0 LUFS, light de-ess, speed 1.06
 *   public/audio/bed.wav         — 40s music stem (unducked), about –28 LUFS
 *
 * VO cue times (seconds from start; lines do not read the on-screen supers):
 *   0.80  Nothing falls through.
 *   4.80  A read-only export is enough to begin. Your live books stay untouched.
 *  12.80  Shadow Mode catches unbilled work and unpaid invoices.
 *  22.00  Every action waits for your approval.
 *  27.20  Stock, orders, and fulfillment stay in one view.
 *  33.50  This is Loose Ends.
 *
 * Scene-start frame numbers: hook 0 | migration 240 | shadow 720 | workflows 1260 | outro 1920
 *
 * Captures live in .video-build/captures/ (gitignored). Re-run:
 *   python3 scripts/capture-launch-promo.py
 * then re-encode mp4s into .video-build/captures/mp4/ if you recapture.
 */
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  interpolate,
  staticFile,
  useCurrentFrame,
  Easing,
  delayRender,
  continueRender,
} from 'remotion';

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION_SEC = 40;
export const DURATION_FRAMES = DURATION_SEC * FPS;

export const NAVY = '#0D1B2A';
export const ORANGE = '#F2541B';
export const WHITE = '#FFFFFF';
export const SLATE = '#E2E8F0';

export const SCENES = {
  hook: {
    from: 0,
    dur: 4 * FPS,
    headline: 'Stop losing money to open loops.',
  },
  migration: {
    from: 4 * FPS,
    dur: 8 * FPS,
    callout: 'Easy migration. Zero operational disruption.',
  },
  shadow: {
    from: 12 * FPS,
    dur: 9 * FPS,
    callout: 'Test in shadow mode before going live.',
  },
  workflows: {
    from: 21 * FPS,
    dur: 11 * FPS,
    callout: 'Streamlined daily ops. Fewer costly slip-ups.',
  },
  outro: {
    from: 32 * FPS,
    dur: 8 * FPS,
    line: 'Operations, closed cleanly.',
    url: 'looseendsos.app',
  },
} as const;

const FONT = 'InterPromo';
let fontLoaded = false;
const useFont = () => {
  const [handle] = React.useState(() => (fontLoaded ? null : delayRender('font')));
  React.useEffect(() => {
    if (fontLoaded || handle === null) return;
    const ff = new FontFace(FONT, `url(${staticFile('Inter.ttf')})`, {weight: '100 900'});
    ff.load()
      .then((f) => {
        (document as unknown as {fonts: FontFaceSet}).fonts.add(f);
        fontLoaded = true;
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);
};

const ease = Easing.bezier(0.4, 0, 0.2, 1);
const clamp = (a: number, b: number, x: number) =>
  interpolate(x, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});

const Stage: React.FC<{children?: React.ReactNode; bg?: string}> = ({children, bg = NAVY}) => (
  <AbsoluteFill style={{background: bg, overflow: 'hidden', fontFamily: FONT}}>{children}</AbsoluteFill>
);

/** Typographic callout — no box, no drop shadow on the logo, generous margins. */
const Callout: React.FC<{text: string; local: number; appear?: number}> = ({text, local, appear = 18}) => {
  const p = clamp(appear, appear + 28, local);
  const y = interpolate(p, [0, 1], [18, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        left: 80,
        right: 80,
        bottom: 56,
        opacity: p,
        transform: `translateY(${y}px)`,
        pointerEvents: 'none',
      }}
    >
      <div style={{width: 64, height: 3, background: ORANGE, marginBottom: 18, transform: `scaleX(${p})`, transformOrigin: 'left'}} />
      <div
        style={{
          color: WHITE,
          fontSize: 40,
          fontWeight: 620,
          letterSpacing: '-0.03em',
          lineHeight: 1.2,
          textShadow: '0 2px 24px rgba(13,27,42,0.85)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const LivePlate: React.FC<{
  src: string;
  local: number;
  dur: number;
  startFrom?: number;
  still?: boolean;
  zoomFrom?: number;
  zoomTo?: number;
}> = ({src, local, dur, startFrom = 0, still = false, zoomFrom = 1.0, zoomTo = 1.08}) => {
  const z = interpolate(local, [0, dur], [zoomFrom, zoomTo], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
  const fadeIn = clamp(0, 16, local);
  const fadeOut = 1 - clamp(dur - 16, dur, local);
  return (
    <AbsoluteFill style={{opacity: fadeIn * fadeOut, transform: `scale(${z})`, transformOrigin: '50% 50%'}}>
      {still ? (
        <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      ) : (
        <OffthreadVideo src={src} muted startFrom={startFrom} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      )}
      {/* bottom gradient so the callout stays legible, without boxing the UI */}
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(13,27,42,0.04) 45%, rgba(13,27,42,0.62) 78%, rgba(13,27,42,0.92) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

const Hook: React.FC<{local: number; dur: number}> = ({local, dur}) => {
  const logoIn = clamp(8, 50, local);
  const headIn = clamp(90, 140, local);
  const logoY = interpolate(logoIn, [0, 1], [16, 0]);
  const fadeOut = 1 - clamp(dur - 18, dur, local);
  return (
    <Stage>
      <AbsoluteFill style={{opacity: fadeOut}}>
        <Img
          src={staticFile('logo-lockup.png')}
          style={{
            width: 1600,
            height: 900,
            position: 'absolute',
            left: 160,
            top: interpolate(logoIn, [0, 1], [70, 40]),
            opacity: logoIn,
            transform: `translateY(${logoY}px) scale(${0.96 + 0.04 * logoIn})`,
            objectFit: 'contain',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 760,
            textAlign: 'center',
            color: WHITE,
            fontSize: 52,
            fontWeight: 650,
            letterSpacing: '-0.035em',
            opacity: headIn,
            transform: `translateY(${interpolate(headIn, [0, 1], [14, 0])}px)`,
          }}
        >
          {SCENES.hook.headline}
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

const Outro: React.FC<{local: number; dur: number}> = ({local, dur}) => {
  const inP = clamp(0, 40, local);
  const line = clamp(50, 100, local);
  const url = clamp(140, 200, local);
  const fadeOut = 1 - clamp(dur - 24, dur, local);
  return (
    <Stage>
      <AbsoluteFill style={{opacity: inP * fadeOut}}>
        <Img
          src={staticFile('logo-lockup.png')}
          style={{
            width: 1400,
            height: 788,
            position: 'absolute',
            left: 260,
            top: 40,
            objectFit: 'contain',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 720,
            textAlign: 'center',
            color: WHITE,
            fontSize: 48,
            fontWeight: 620,
            letterSpacing: '-0.03em',
            opacity: line,
          }}
        >
          {SCENES.outro.line}
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 800,
            textAlign: 'center',
            color: ORANGE,
            fontSize: 32,
            fontWeight: 600,
            letterSpacing: '0.04em',
            opacity: url,
          }}
        >
          {SCENES.outro.url}
          <div
            style={{
              width: 260,
              height: 2,
              background: ORANGE,
              margin: '12px auto 0',
              transform: `scaleX(${url})`,
              transformOrigin: 'center',
            }}
          />
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

const Scene: React.FC<{from: number; dur: number; children: (local: number) => React.ReactNode}> = ({
  from,
  dur,
  children,
}) => {
  const f = useCurrentFrame();
  if (f < from - 2 || f >= from + dur) return null;
  return <AbsoluteFill>{children(f - from)}</AbsoluteFill>;
};

export const LaunchPromo: React.FC = () => {
  useFont();
  const f = useCurrentFrame();
  const {hook, migration, shadow, workflows, outro} = SCENES;

  return (
    <AbsoluteFill style={{background: NAVY}}>
      <Scene from={hook.from} dur={hook.dur}>
        {(local) => <Hook local={local} dur={hook.dur} />}
      </Scene>

      <Scene from={migration.from} dur={migration.dur}>
        {(local) => (
          <Stage>
            <LivePlate src={staticFile('captures/stills/01_landing_hero.png')} local={local} dur={migration.dur} still zoomFrom={1.0} zoomTo={1.04} />
            <Callout text={migration.callout} local={local} appear={24} />
          </Stage>
        )}
      </Scene>

      <Scene from={shadow.from} dur={shadow.dur}>
        {(local) => (
          <Stage>
            <LivePlate src={staticFile('captures/mp4/02_shadow.mp4')} local={local} dur={shadow.dur} startFrom={20} zoomFrom={1.0} zoomTo={1.03} />
            <Callout text={shadow.callout} local={local} appear={20} />
          </Stage>
        )}
      </Scene>

      <Scene from={workflows.from} dur={workflows.dur}>
        {(local) => {
          // Autopilot first half, inventory second half, with a short crossfade.
          const split = Math.round(workflows.dur * 0.52);
          const aOp = 1 - clamp(split - 12, split + 12, local);
          const iOp = clamp(split - 12, split + 12, local);
          return (
            <Stage>
              <AbsoluteFill style={{opacity: aOp}}>
                <LivePlate src={staticFile('captures/mp4/03_autopilot.mp4')} local={local} dur={split + 24} zoomFrom={1.0} zoomTo={1.03} />
              </AbsoluteFill>
              <AbsoluteFill style={{opacity: iOp}}>
                <LivePlate src={staticFile('captures/mp4/04_inventory.mp4')} local={Math.max(0, local - split + 12)} dur={workflows.dur - split + 24} zoomFrom={1.0} zoomTo={1.03} />
              </AbsoluteFill>
              <Callout text={workflows.callout} local={local} appear={18} />
            </Stage>
          );
        }}
      </Scene>

      <Scene from={outro.from} dur={outro.dur}>
        {(local) => <Outro local={local} dur={outro.dur} />}
      </Scene>

      {/*
        Stems are also in video/public/audio/ (voiceover.wav, bed.wav) if you
        need to remix. The program mix already ducks the bed under the VO,
        so do not play the stems at the same time as soundtrack.wav.
      */}
      <Audio src={staticFile('audio/soundtrack.wav')} />
      {f /* keep frame hook referenced so timing comments stay accurate */ && null}
    </AbsoluteFill>
  );
};
