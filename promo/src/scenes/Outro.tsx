import React from 'react';
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ColourDashes, ramp } from '../components';
import { C, MONO, SANS } from '../theme';
import { beat, Voice } from '../voice';

// Holds the end card for a second after the narration.
export const OUTRO_LENGTH = beat('outro', 165) + 30;

/** Logo and call to action. */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const line = (a: number) => ({ opacity: ramp(frame, a, a + 18), transform: `translateY(${(1 - ramp(frame, a, a + 18)) * 18}px)` });

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <Voice id="outro" />
      <Img src={staticFile('icon-128.png')} style={{ width: 170, height: 170, transform: `scale(${pop})`, marginBottom: 36 }} />
      <div style={{ font: `700 84px/1 ${MONO}`, color: C.fg, letterSpacing: -1, ...line(8) }}>Component Lens</div>
      <div style={{ font: `400 34px/1.4 ${SANS}`, color: C.fgSoft, marginTop: 24, ...line(18) }}>
        Know where every component on the page comes from.
      </div>
      <div style={{ marginTop: 40, ...line(28) }}>
        <ColourDashes progress={ramp(frame, 28, 58)} width={56} />
      </div>
      <div
        style={{
          marginTop: 52,
          padding: '18px 34px',
          borderRadius: 12,
          background: C.accent,
          color: C.bg,
          font: `700 30px/1 ${SANS}`,
          ...line(44),
        }}
      >
        Free on the Chrome Web Store
      </div>
      <div style={{ marginTop: 30, font: `500 24px/1 ${MONO}`, color: C.muted, ...line(56) }}>
        github.com/tanmoy-sen-tech/component-lens
      </div>
    </AbsoluteFill>
  );
};
