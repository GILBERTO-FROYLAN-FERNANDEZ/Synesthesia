import type { SignatureFrame } from './types';

export interface BodyTrackingPoint {
  x: number;
  y: number;
  visibility?: number;
}

/** Nose, shoulders, elbows, wrists, index fingers, hips, knees and ankles. */
export const BODY_PLAYING_LANDMARKS = [0, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28] as const;

export type LiveBodyTrackingResponse =
  | { frame: SignatureFrame | null; onset?: boolean; points?: BodyTrackingPoint[] }
  | { error: true; msg: string };
