import React from 'react';
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ColourDashes, EASE_IN_OUT, ramp } from '../components';
import { C, MONO, SANS } from '../theme';
import { beat, Voice } from '../voice';

const TITLE = 'Component Lens';

export const INTRO_LENGTH = beat('intro', 120);

/** Logo, typed title, tagline. */
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const typed = Math.round(ramp(frame, 12, 42, (t) => t) * TITLE.length);
  const tagline = ramp(frame, 40, 60);
  const out = ramp(frame, INTRO_LENGTH - 20, INTRO_LENGTH, EASE_IN_OUT);

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out, transform: `scale(${1 + out * 0.04})` }}>
      <Voice id="intro" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 56 }}>
        <Img
          src={staticFile('icon-128.png')}
          style={{ width: 200, height: 200, transform: `scale(${pop}) rotate(${(1 - pop) * -20}deg)` }}
        />
        <div>
          <div style={{ font: `700 92px/1 ${MONO}`, color: C.fg, letterSpacing: -1, minHeight: 92, whiteSpace: 'pre' }}>
            {TITLE.slice(0, typed)}
            <span style={{ color: C.accent, opacity: frame < 60 && Math.floor(frame / 8) % 2 === 0 ? 1 : 0 }}>▍</span>
          </div>
          <div
            style={{
              font: `400 36px/1.4 ${SANS}`,
              color: C.fgSoft,
              marginTop: 22,
              marginBottom: 30,
              opacity: tagline,
              transform: `translateY(${(1 - tagline) * 16}px)`,
            }}
          >
            See which component library every element comes from.
          </div>
          <ColourDashes progress={ramp(frame, 55, 85)} width={56} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
