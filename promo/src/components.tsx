import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, SANS } from './theme';

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0 → 1 between frames a and b, eased. */
export const ramp = (frame: number, a: number, b: number, easing = EASE_OUT) =>
  interpolate(frame, [a, b], [0, 1], { ...clamp, easing });

/** Fades in over [a, b] and out over [c, d]. */
export const window4 = (frame: number, a: number, b: number, c: number, d: number) =>
  Math.min(ramp(frame, a, b), 1 - ramp(frame, c, d, EASE_IN_OUT));

export const Background: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(circle at 82% 8%, ${C.glow} 0, transparent 52%), radial-gradient(circle at 8% 100%, #13233d 0, transparent 45%), ${C.deep}`,
    }}
  />
);

/** The four library colours from the promo tile. */
export const ColourDashes: React.FC<{ progress: number; width?: number }> = ({ progress, width = 40 }) => (
  <div style={{ display: 'flex', gap: 14 }}>
    {[C.blue, C.nova, C.legacy, C.custom].map((c, i) => (
      <div
        key={c}
        style={{
          width: width * Math.max(0, Math.min(1, progress * 4 - i)),
          height: 8,
          borderRadius: 4,
          background: c,
        }}
      />
    ))}
  </div>
);

/** A dark browser frame whose content area is 1280×800 CSS pixels. */
export const BrowserWindow: React.FC<{ url: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  url,
  children,
  style,
}) => (
  <div
    style={{
      position: 'absolute',
      width: 1280,
      borderRadius: 14,
      overflow: 'hidden',
      border: `1px solid ${C.border}`,
      background: C.bg,
      boxShadow: '0 40px 120px rgba(0,0,0,.55), 0 12px 32px rgba(0,0,0,.45)',
      ...style,
    }}
  >
    <div style={{ height: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', background: C.surface, borderBottom: `1px solid ${C.border}` }}>
      {['#F87171', '#FBBF24', '#4ADE80'].map((c) => (
        <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />
      ))}
      <div
        style={{
          marginLeft: 16,
          flex: 1,
          height: 26,
          borderRadius: 7,
          background: C.bg,
          color: C.muted,
          font: `500 14px/26px ${SANS}`,
          padding: '0 12px',
        }}
      >
        {url}
      </div>
    </div>
    <div style={{ position: 'relative', width: 1280, height: 800, overflow: 'hidden', background: '#F1F5F9' }}>{children}</div>
  </div>
);

/** macOS-style arrow pointer; its tip is at (x, y). */
export const Cursor: React.FC<{ x: number; y: number; press?: number; opacity?: number }> = ({ x, y, press = 0, opacity = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y, opacity, pointerEvents: 'none', zIndex: 20 }}>
    {press > 0 && (
      <div
        style={{
          position: 'absolute',
          left: -28 * press,
          top: -28 * press,
          width: 56 * press,
          height: 56 * press,
          borderRadius: '50%',
          border: `3px solid ${C.warn}`,
          opacity: 1 - press,
        }}
      />
    )}
    <svg width="30" height="36" viewBox="0 0 30 36" style={{ display: 'block', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.35))', transform: `scale(${1 - 0.12 * Math.sin(Math.PI * press)})`, transformOrigin: '0 0' }}>
      <path d="M2 2 L2 29 L9 22.5 L13.5 33 L18.5 31 L14 20.5 L23.5 20.5 Z" fill="#fff" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  </div>
);

/** Left-column heading and supporting line. */
export const Caption: React.FC<{
  kicker?: string;
  title: string;
  body: React.ReactNode;
  from: number;
  to: number;
  top?: number;
}> = ({ kicker, title, body, from, to, top = 330 }) => {
  const frame = useCurrentFrame();
  const inP = ramp(frame, from, from + 18);
  const outP = ramp(frame, to - 12, to, EASE_IN_OUT);
  const opacity = Math.min(inP, 1 - outP);
  if (opacity <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 110,
        top,
        width: 470,
        opacity,
        transform: `translateY(${(1 - inP) * 24 - outP * 16}px)`,
      }}
    >
      {kicker && (
        <div style={{ font: `600 20px/1 ${MONO}`, color: C.accent, letterSpacing: 1, marginBottom: 22, textTransform: 'uppercase' }}>{kicker}</div>
      )}
      <div style={{ font: `700 54px/1.12 ${MONO}`, color: C.fg, marginBottom: 24, letterSpacing: -0.5, whiteSpace: 'pre-line' }}>{title}</div>
      <div style={{ font: `400 27px/1.5 ${SANS}`, color: C.fgSoft }}>{body}</div>
    </div>
  );
};

export type Box = { x: number; y: number; w: number; h: number };
export type OutlineData = Box & { color: string; label: string; ink: string };

/** Same look as the extension's .outline boxes. */
export const Outline: React.FC<{ o: OutlineData; progress: number; dim?: number }> = ({ o, progress, dim = 1 }) => {
  if (progress <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: o.x,
        top: o.y,
        width: o.w,
        height: o.h,
        border: `1px dashed ${o.color}`,
        borderRadius: 2,
        boxSizing: 'border-box',
        opacity: progress * dim,
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: -18,
          left: -1,
          font: `600 12px/18px ${MONO}`,
          padding: '0 5px',
          borderRadius: '4px 4px 0 0',
          whiteSpace: 'nowrap',
          background: o.color,
          color: o.ink,
          transform: `translateY(${(1 - progress) * 6}px)`,
        }}
      >
        {o.label}
      </span>
    </div>
  );
};

export const Chip: React.FC<{ children: React.ReactNode; opacity: number; y: number }> = ({ children, opacity, y }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: '10px 18px',
      borderRadius: 999,
      border: `1px solid ${C.border}`,
      background: C.surface,
      color: C.fg,
      font: `500 22px/1 ${SANS}`,
      opacity,
      transform: `translateY(${y}px)`,
    }}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
    {children}
  </div>
);
