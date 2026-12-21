import React from 'react';
import { Composition } from 'remotion';
import { Promo, PROMO_LENGTH } from './Promo';
import { FPS, HEIGHT, WIDTH } from './theme';

export const Root: React.FC = () => (
  <Composition id="Promo" component={Promo} durationInFrames={PROMO_LENGTH} fps={FPS} width={WIDTH} height={HEIGHT} />
);
