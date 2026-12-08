import { describe, expect, it } from 'vitest';
import { defaultTimeline } from '../../src/engine/composition';
import {
  SoundClipSampler,
  clipActive,
  clipWindows,
  createTimelineSampler,
  editClipWindow,
} from '../../src/render/timeline';
import { makeSignature } from './helpers/signatureFactory';

const signature = makeSignature({
  frameRate: 10,
  frameCount: 20,
  features: { energy: (frame) => frame + 1 },
  onsets: [2, 12],
});
const timeline = {
  ...defaultTimeline(),
  tailSec: 0,
  smoothing: 0,
  clips: {
    movement: { startSec: 0.5, endSec: 1.5, sourceStartSec: 0.2 },
    visual: { startSec: 0.25, endSec: 1.75 },
    sound: { startSec: 0.75, endSec: 1.25 },
  },
};

describe('single-clip timeline', () => {
  it('moves and trims clip windows within the ruler and source', () => {
    const windows = clipWindows(timeline, 2);
    expect(editClipWindow(windows.movement, 'move', 0.3, 2, 2)).toEqual({
      startSec: 0.8,
      endSec: 1.8,
      sourceStartSec: 0.2,
    });
    expect(editClipWindow(windows.movement, 'trim-start', 0.2, 2, 2)).toEqual({
      startSec: 0.7,
      endSec: 1.5,
      sourceStartSec: 0.4,
    });
    expect(editClipWindow(windows.movement, 'trim-end', 10, 2, 2)).toEqual({
      startSec: 0.5,
      endSec: 2,
      sourceStartSec: 0.2,
    });
    expect(editClipWindow(windows.sound, 'trim-end', -10, 2)).toEqual({
      startSec: 0.75,
      endSec: 0.85,
      sourceStartSec: 0,
    });
    expect(editClipWindow(windows.sound, 'trim-start', 0.2, 2)).toEqual({
      startSec: 0.95,
      endSec: 1.25,
      sourceStartSec: 0.2,
    });
  });

  it('keeps saved clips inside the ruler when global speed shortens the composition', () => {
    const shorter = clipWindows(timeline, 1);
    expect(shorter.movement.endSec).toBeLessThanOrEqual(1);
    expect(shorter.visual.endSec).toBe(1);
    expect(shorter.sound.endSec).toBe(1);
  });

  it('uses moved source time and gives silence outside the movement and sound clips', () => {
    const movement = createTimelineSampler(signature, timeline);
    const sound = new SoundClipSampler(movement, timeline);
    expect(movement.sample(0.1).features.energy).toBe(0);
    expect(movement.sample(0.5).features.energy).toBeCloseTo(3);
    expect(movement.sample(0.7).features.energy).toBeCloseTo(5);
    expect(movement.sample(1.5).features.energy).toBe(0);
    expect(movement.onsetsBetween(0, 2)).toEqual([0.5]);
    expect(sound.sample(0.7).features.energy).toBe(0);
    expect(sound.sample(0.8).features.energy).toBeGreaterThan(0);
    expect(sound.sample(1.3).features.energy).toBe(0);
    expect(clipActive(timeline, 'visual', 0.2, 2)).toBe(false);
    expect(clipActive(timeline, 'visual', 0.3, 2)).toBe(true);
    expect(clipActive(timeline, 'visual', 1.75, 2)).toBe(false);
  });
});
