import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Caption, Chip, Cursor, EASE_IN_OUT, ramp } from '../components';
import { C } from '../theme';
import { beat, Voice } from '../voice';

export const POPUP_LENGTH = beat('popup', 150);
const SCALE = 1.5; // popup.png is the 340×420 popup at 2x
const LEFT = 1110;
const TOP = 225;

/** The toolbar popup and the privacy promises. */
export const Popup: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 24);
  const exit = ramp(frame, POPUP_LENGTH - 15, POPUP_LENGTH, EASE_IN_OUT);
  const opts = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT } as const;
  const cx = interpolate(frame, [20, 60], [430, 300], opts);
  const cy = interpolate(frame, [20, 60], [460, 150], opts);
  const press = frame >= 62 && frame < 77 ? (frame - 62) / 15 : 0;
  const row = ramp(frame, 62, 72);

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <Voice id="popup" />
      <Caption
        kicker="On demand"
        title={"One click,\nany page"}
        body="Nothing runs until you turn it on from the toolbar."
        from={15}
        to={POPUP_LENGTH - 15}
        top={300}
      />
      <div style={{ position: 'absolute', left: 110, top: 620, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 }}>
        {['No host permissions', 'No data leaves your browser', 'Open source, MIT licence'].map((t, i) => (
          <Chip key={t} opacity={Math.min(ramp(frame, 30 + i * 10, 45 + i * 10), 1 - ramp(frame, POPUP_LENGTH - 27, POPUP_LENGTH - 15))} y={(1 - ramp(frame, 30 + i * 10, 45 + i * 10)) * 14}>
            {t}
          </Chip>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: LEFT,
          top: TOP,
          width: 340,
          height: 420,
          transform: `translateY(${(1 - enter) * 60}px) scale(${SCALE})`,
          transformOrigin: '0 0',
          opacity: enter,
          borderRadius: 12,
          border: `1px solid ${C.border}`,
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(0,0,0,.55)',
        }}
      >
        <Img src={staticFile('popup.png')} style={{ width: 340, height: 420, display: 'block' }} />
        <div
          style={{
            position: 'absolute',
            left: 6,
            top: 124,
            width: 328,
            height: 40,
            borderRadius: 8,
            border: `2px solid ${C.accent}`,
            opacity: row,
          }}
        />
        <Cursor x={cx} y={cy} press={press} opacity={ramp(frame, 18, 26)} />
      </div>
    </AbsoluteFill>
  );
};
