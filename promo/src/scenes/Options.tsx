import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserWindow, Caption, EASE_IN_OUT, ramp } from '../components';
import { beat, Voice } from '../voice';

export const OPTIONS_LENGTH = beat('options', 150);

/** The options page: libraries and JSON packs. */
export const Options: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 28);
  const exit = ramp(frame, OPTIONS_LENGTH - 15, OPTIONS_LENGTH, EASE_IN_OUT);
  const push = 1 + 0.06 * ramp(frame, 10, OPTIONS_LENGTH, EASE_IN_OUT);

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <Voice id="options" />
      <Caption
        kicker="Any design system"
        title="Bring your own libraries"
        body="Describe each library with selectors, prefixes or a component list, or import a JSON pack built from your source."
        from={15}
        to={OPTIONS_LENGTH - 15}
      />
      <BrowserWindow
        url="Component Lens · Options"
        style={{
          left: 652,
          top: 152,
          transform: `translateY(${(1 - enter) * 90}px) scale(0.92)`,
          transformOrigin: '0 0',
          opacity: enter,
        }}
      >
        <Img
          src={staticFile('options.png')}
          style={{ position: 'absolute', width: 1280, height: 800, transform: `scale(${push})`, transformOrigin: '30% 20%' }}
        />
      </BrowserWindow>
    </AbsoluteFill>
  );
};
