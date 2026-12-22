import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { Background } from './components';
import { AppDemo, APP_DEMO_LENGTH } from './scenes/AppDemo';
import { Intro, INTRO_LENGTH } from './scenes/Intro';
import { Options, OPTIONS_LENGTH } from './scenes/Options';
import { Outro, OUTRO_LENGTH } from './scenes/Outro';
import { Popup, POPUP_LENGTH } from './scenes/Popup';
import { Presets, PRESETS_LENGTH } from './scenes/Presets';

// Scenes overlap by 15 frames so each fades out while the next fades in.
// Captions stay out of the overlap so two never show at once.
const OVERLAP = 15;
const SCENES = [
  { name: 'Intro', Component: Intro, length: INTRO_LENGTH },
  { name: 'App demo', Component: AppDemo, length: APP_DEMO_LENGTH },
  { name: 'Popup', Component: Popup, length: POPUP_LENGTH },
  { name: 'Options', Component: Options, length: OPTIONS_LENGTH },
  { name: 'Presets', Component: Presets, length: PRESETS_LENGTH },
  { name: 'Outro', Component: Outro, length: OUTRO_LENGTH },
];

let at = 0;
const TIMELINE = SCENES.map((s) => {
  const from = at;
  at += s.length - OVERLAP;
  return { ...s, from };
});
export const PROMO_LENGTH = at + OVERLAP;

export const Promo: React.FC = () => (
  <AbsoluteFill>
    <Background />
    {TIMELINE.map(({ name, Component, from, length }) => (
      <Sequence key={name} name={name} from={from} durationInFrames={length}>
        <Component />
      </Sequence>
    ))}
  </AbsoluteFill>
);
