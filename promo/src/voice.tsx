import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import vo from './data/vo.json';

export type VoiceId = keyof typeof vo;

const FPS = 30;
/** Frames between a beat's start and its voice clip. */
const LEAD = 12;
/** Frames of quiet after a clip before the beat ends. */
const TAIL = 20;

/** A beat's length in frames: at least `min`, and long enough for its voice clip. */
export const beat = (id: VoiceId, min: number) => Math.max(min, LEAD + Math.ceil(vo[id] * FPS) + TAIL);

/** Plays the clip for `id`, starting LEAD frames after `at` (scene-local frames). */
export const Voice: React.FC<{ id: VoiceId; at?: number }> = ({ id, at = 0 }) => (
  <Sequence name={`Voice: ${id}`} from={at + LEAD} layout="none">
    <Audio src={staticFile(`vo/${id}.wav`)} />
  </Sequence>
);
