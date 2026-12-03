import type { SignatureFrame } from '../../signature/types';

export interface LiveRecordingFrame {
  frame: SignatureFrame;
  onset: boolean;
  timestampSec: number;
}

export interface LiveRecordingInput {
  onFrame?: (input: LiveRecordingFrame) => void;
  getVideoElement: () => HTMLVideoElement | null;
  getVideoTrack: () => MediaStreamTrack | null;
  getNoiseFloor: () => number;
  onRecordingStateChange: (active: boolean) => void;
  subscribeFrames: (listener: NonNullable<LiveRecordingInput['onFrame']>) => () => void;
}
