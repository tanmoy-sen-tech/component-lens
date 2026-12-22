import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { BrowserWindow, Caption, Chip, EASE_IN_OUT, ramp } from '../components';
import { beat, Voice } from '../voice';

export const PRESETS_LENGTH = beat('presets', 180);

/** The Presets dialog, grouped by framework, then filtered to Vue. No count, so new presets need no re-voice. */
export const Presets: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 28);
  const exit = ramp(frame, PRESETS_LENGTH - 15, PRESETS_LENGTH, EASE_IN_OUT);
  const filtered = ramp(frame, PRESETS_LENGTH * 0.55, PRESETS_LENGTH * 0.55 + 14);
  const push = 1 + 0.05 * ramp(frame, 10, PRESETS_LENGTH, EASE_IN_OUT);
  const chipsOut = 1 - ramp(frame, PRESETS_LENGTH - 27, PRESETS_LENGTH - 15);
  const shot = { position: 'absolute', width: 1280, height: 800, transform: `scale(${push})`, transformOrigin: '50% 30%' } as const;

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <Voice id="presets" />
      <Caption
        kicker="Presets"
        title={'Start from\na preset'}
        body="React, Angular, Vue, web components, CSS frameworks, design systems and site builders, each checked on its own site."
        from={15}
        to={PRESETS_LENGTH - 15}
        top={260}
      />
      <div style={{ position: 'absolute', left: 110, top: 700, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 }}>
        {['Grouped by framework', 'Search by name or rule', 'React names in dev builds'].map((t, i) => (
          <Chip key={t} opacity={Math.min(ramp(frame, 40 + i * 10, 55 + i * 10), chipsOut)} y={(1 - ramp(frame, 40 + i * 10, 55 + i * 10)) * 14}>
            {t}
          </Chip>
        ))}
      </div>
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
        <Img src={staticFile('presets.png')} style={shot} />
        <Img src={staticFile('presets-vue.png')} style={{ ...shot, opacity: filtered }} />
      </BrowserWindow>
    </AbsoluteFill>
  );
};
