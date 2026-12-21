import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BrowserWindow, Caption, Cursor, EASE_IN_OUT, Outline, OutlineData, ramp } from '../components';
import data from '../../public/outlines.json';
import { C, MONO } from '../theme';
import { beat, Voice } from '../voice';

const outlines = data.outlines as OutlineData[];
const target = data.target; // the "New project" button (NvButtonComponent)
const centre = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const first = (label: string) => outlines.find((o) => o.label === label)!;

// Outlines appear top to bottom, left to right; the page-wide <app-root> last.
const order = [...outlines].sort((a, b) => (a.w * a.h > 600000 ? 1 : 0) - (b.w * b.h > 600000 ? 1 : 0) || a.y - b.y || a.x - b.x);

// Phase starts, in this scene's local frames.
const Q = 0; // "which one built this?"
// Each phase lasts at least its animation and long enough for its narration.
const HOVER = Q + beat('problem', 120);
const OUTLINES = HOVER + beat('hover', 180);
const MAP = OUTLINES + beat('outlines', 180);
export const APP_DEMO_LENGTH = MAP + beat('map', 195);

// "?" boxes for the opening question.
const QUESTION_BOXES = [target, first('LgButtonDirective'), first('NvBadgeComponent')];

/** Cursor keyframes in content pixels: [frame, x, y]. */
const PATH: [number, number, number][] = [
  [10, 760, 640],
  [70, 520, 470],
  [110, 640, 300],
  [HOVER + 40, centre(target).x + 6, centre(target).y + 4],
  [OUTLINES + 10, centre(target).x + 6, centre(target).y + 4],
  [OUTLINES + 40, 980, 700],
];

const cursorAt = (frame: number) => {
  const f = PATH.map((p) => p[0]);
  const opts = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN_OUT } as const;
  // Interpolate segment by segment so each move eases in and out.
  for (let i = 0; i < PATH.length - 1; i++) {
    if (frame <= PATH[i + 1][0]) {
      return {
        x: interpolate(frame, [PATH[i][0], PATH[i + 1][0]], [PATH[i][1], PATH[i + 1][1]], opts),
        y: interpolate(frame, [PATH[i][0], PATH[i + 1][0]], [PATH[i][2], PATH[i + 1][2]], opts),
      };
    }
  }
  return { x: PATH[f.length - 1][1], y: PATH[f.length - 1][2] };
};

/** A zoom into the content: scale z around (ox, oy). */
const camera = (frame: number) => {
  const inCard = ramp(frame, HOVER + 85, HOVER + 120, EASE_IN_OUT) - ramp(frame, HOVER + 158, HOVER + 180, EASE_IN_OUT);
  const inMap = ramp(frame, MAP + 70, MAP + 105, EASE_IN_OUT) - ramp(frame, MAP + 160, MAP + 185, EASE_IN_OUT);
  // Origins sit at the top right so the card and the panel header stay in view.
  if (inMap > 0) return { z: 1 + 0.5 * inMap, ox: 1280, oy: 0 };
  return { z: 1 + 0.55 * inCard, ox: 1270, oy: 30 };
};

export const AppDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = ramp(frame, 0, 30);
  const exit = ramp(frame, APP_DEMO_LENGTH - 15, APP_DEMO_LENGTH, EASE_IN_OUT);
  const { x, y } = cursorAt(frame);
  const cam = camera(frame);

  const questions = Math.min(ramp(frame, 40, 55), 1 - ramp(frame, HOVER - 5, HOVER + 10));
  const hoverBox = Math.min(ramp(frame, HOVER + 40, HOVER + 46), 1 - ramp(frame, OUTLINES, OUTLINES + 10));
  const card = Math.min(ramp(frame, HOVER + 48, HOVER + 62), 1 - ramp(frame, OUTLINES, OUTLINES + 12));
  const press = frame >= HOVER + 60 && frame < HOVER + 75 ? (frame - HOVER - 60) / 15 : 0;
  const cursorOpacity = 1 - ramp(frame, OUTLINES + 25, OUTLINES + 40);
  const outlinesOut = 1 - ramp(frame, MAP, MAP + 12);
  const customFocus = ramp(frame, OUTLINES + 105, OUTLINES + 120) - ramp(frame, MAP - 15, MAP);
  const panel = ramp(frame, MAP + 8, MAP + 36);

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <Voice id="problem" at={Q} />
      <Voice id="hover" at={HOVER} />
      <Voice id="outlines" at={OUTLINES} />
      <Voice id="map" at={MAP} />
      <Caption
        kicker="The problem"
        title="Which library built this?"
        body="Big apps mix design systems, a legacy kit and one-off custom code. From the page alone, you can't tell them apart."
        from={Q + 15}
        to={HOVER}
      />
      <Caption
        kicker="Hover inspect"
        title="Point at anything"
        body="See its library, component class, source file and current inputs. Click to pin the card."
        from={HOVER}
        to={OUTLINES}
      />
      <Caption
        kicker="Outlines"
        title="Every component, coloured"
        body={
          <>
            Each library gets its own colour, so stray <span style={{ color: '#FB923C', fontWeight: 600 }}>custom code</span> stands out at a glance.
          </>
        }
        from={OUTLINES}
        to={MAP}
      />
      <Caption
        kicker="Page map"
        title="The whole page in one panel"
        body="Counts per library, coverage, ambiguous matches and a component tree. Copy it all as JSON."
        from={MAP}
        to={APP_DEMO_LENGTH - 15}
      />

      <BrowserWindow
        url="orbit.example.com/projects"
        style={{
          left: 652,
          top: 152,
          transform: `translateY(${(1 - enter) * 90}px) scale(0.92)`,
          transformOrigin: '0 0',
          opacity: enter,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${cam.z})`, transformOrigin: `${cam.ox}px ${cam.oy}px` }}>
          <Img src={staticFile('app-clean.png')} style={{ position: 'absolute', width: 1280, height: 800 }} />
          <Img src={staticFile('app-hover.png')} style={{ position: 'absolute', width: 1280, height: 800, opacity: card }} />

          {questions > 0 &&
            QUESTION_BOXES.map((b, i) => {
              const p = Math.min(questions, ramp(frame, 40 + i * 8, 55 + i * 8));
              const pulse = 0.75 + 0.25 * Math.sin((frame - i * 7) / 6);
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: b.x - 3,
                    top: b.y - 3,
                    width: b.w + 6,
                    height: b.h + 6,
                    border: `2px dashed ${C.muted}`,
                    borderRadius: 6,
                    opacity: p * pulse,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      right: -12,
                      top: -14,
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      background: '#475569',
                      color: '#fff',
                      font: `700 16px/26px ${MONO}`,
                      textAlign: 'center',
                    }}
                  >
                    ?
                  </span>
                </div>
              );
            })}

          {hoverBox > 0 && (
            <div
              style={{
                position: 'absolute',
                left: target.x,
                top: target.y,
                width: target.w,
                height: target.h,
                border: `2px solid ${C.nova}`,
                background: 'rgba(13,148,136,.12)',
                borderRadius: 4,
                boxSizing: 'border-box',
                opacity: hoverBox,
              }}
            />
          )}

          {frame >= OUTLINES &&
            order.map((o, i) => {
              const start = OUTLINES + 12 + i * 1.8;
              const isCustom = o.color === C.custom;
              const dim = 1 - customFocus * (isCustom ? 0 : 0.7);
              return <Outline key={i} o={o} progress={Math.min(ramp(frame, start, start + 10), outlinesOut)} dim={dim} />;
            })}

          {customFocus > 0 &&
            outlines
              .filter((o) => o.color === C.custom && o.w * o.h < 600000)
              .map((o, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: o.x - 6,
                    top: o.y - 6,
                    width: o.w + 12,
                    height: o.h + 12,
                    borderRadius: 8,
                    boxShadow: `0 0 0 ${3 + 2 * Math.sin(frame / 5)}px rgba(234,88,12,.55)`,
                    opacity: customFocus,
                  }}
                />
              ))}

          {panel > 0 && (
            <div
              style={{
                position: 'absolute',
                left: 860,
                top: 0,
                width: 420,
                height: 800,
                overflow: 'hidden',
                transform: `translateX(${(1 - panel) * 440}px)`,
                boxShadow: '-12px 0 32px rgba(0,0,0,.25)',
              }}
            >
              <Img src={staticFile('app-map.png')} style={{ position: 'absolute', left: -860, width: 1280, height: 800 }} />
            </div>
          )}

          <Cursor x={x} y={y} press={press} opacity={Math.min(ramp(frame, 8, 20), cursorOpacity)} />
        </div>
      </BrowserWindow>
    </AbsoluteFill>
  );
};
