/**
 * How a composition's timeline configures a signature sampler. The render uses this for
 * both of its samplers (sound and picture); the Studio preview should configure its
 * sampler the same way so preview and render agree (SPEC 7.5, 8.4).
 */
import { timelineDuration, type TimelineSettings } from '../engine/composition';
import { createSampler } from '../signature/sampler';
import {
  FEATURE_NAMES,
  type KineticSignature,
  type SamplerConfig,
  type SignatureFrame,
  type SignatureSampler,
} from '../signature/types';

export type ClipTrack = 'movement' | 'visual' | 'sound';
export type ClipWindows = NonNullable<TimelineSettings['clips']>;

export function clipWindows(timeline: TimelineSettings, duration: number): ClipWindows {
  const movementEnd = Math.max(0.1, duration - timeline.tailSec);
  const defaults: ClipWindows = {
    movement: { startSec: 0, endSec: movementEnd, sourceStartSec: 0 },
    visual: { startSec: 0, endSec: duration },
    sound: { startSec: 0, endSec: duration, sourceStartSec: 0 },
  };
  const clips = timeline.clips;
  if (!clips) return defaults;
  const safeDuration = Math.max(0.1, duration);
  const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
  const movementSourceStart = clamp(
    clips.movement.sourceStartSec,
    0,
    Math.max(0, movementEnd - 0.1),
  );
  const movementStart = clamp(clips.movement.startSec, 0, safeDuration - 0.1);
  const movementEndSec = clamp(
    clips.movement.endSec,
    movementStart + 0.1,
    Math.min(safeDuration, movementStart + movementEnd - movementSourceStart),
  );
  const bound = (window: { startSec: number; endSec: number }) => {
    const startSec = clamp(window.startSec, 0, safeDuration - 0.1);
    return { startSec, endSec: clamp(window.endSec, startSec + 0.1, safeDuration) };
  };
  return {
    movement: {
      startSec: movementStart,
      endSec: movementEndSec,
      sourceStartSec: movementSourceStart,
    },
    visual: bound(clips.visual),
    sound: { ...bound(clips.sound), sourceStartSec: clamp(clips.sound.sourceStartSec ?? 0, 0, safeDuration) },
  };
}

export function clipActive(
  timeline: TimelineSettings,
  track: 'visual' | 'sound',
  t: number,
  duration: number,
): boolean {
  const window = clipWindows(timeline, duration)[track];
  return t >= window.startSec && t < window.endSec;
}

export type ClipEditMode = 'move' | 'trim-start' | 'trim-end';

/** Clamp a drag or trim to the single source clip and the composition's time ruler. */
export function editClipWindow(
  window: ClipWindows[ClipTrack],
  mode: ClipEditMode,
  delta: number,
  duration: number,
  sourceEnd = duration,
): ClipWindows[ClipTrack] {
  const movement = 'sourceStartSec' in window;
  const sourceStart = movement ? window.sourceStartSec ?? 0 : 0;
  const min = Math.min(0.1, duration);
  const round = (v: number) => Math.round(v * 100) / 100;
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  if (mode === 'move') {
    const shift = clamp(delta, -window.startSec, duration - window.endSec);
    return {
      ...window,
      startSec: round(window.startSec + shift),
      endSec: round(window.endSec + shift),
    };
  }
  if (mode === 'trim-end') {
    const maxEnd = movement
      ? Math.min(duration, window.startSec + sourceEnd - sourceStart)
      : duration;
    return {
      ...window,
      endSec: round(clamp(window.endSec + delta, window.startSec + min, maxEnd)),
    };
  }
  if (movement) {
    const shift = clamp(
      delta,
      Math.max(-window.startSec, -sourceStart),
      Math.min(window.endSec - window.startSec - min, sourceEnd - sourceStart - min),
    );
    return {
      ...window,
      startSec: round(window.startSec + shift),
      sourceStartSec: round(sourceStart + shift),
    };
  }
  return { ...window, startSec: round(clamp(window.startSec + delta, 0, window.endSec - min)) };
}

function silentFrame(base: SignatureFrame): SignatureFrame {
  const features = Object.fromEntries(
    FEATURE_NAMES.map((key) => [key, 0]),
  ) as SignatureFrame['features'];
  return {
    ...base,
    t: 0,
    field: new Float32Array(base.field.length),
    features,
    normalized: { ...features },
    inTail: true,
  };
}

/** Shifts and trims the one movement clip without changing the source signature. */
export class ClipTimelineSampler implements SignatureSampler {
  private silent: SignatureFrame | null = null;
  constructor(
    private readonly base: SignatureSampler,
    private timeline: TimelineSettings,
  ) {}
  get duration() {
    return this.base.duration;
  }
  get signatureDuration() {
    return this.base.signatureDuration;
  }
  get config() {
    return this.base.config;
  }
  configure(opts: Partial<SamplerConfig>) {
    this.base.configure(opts);
  }
  setTimeline(timeline: TimelineSettings) {
    this.timeline = timeline;
    this.base.configure(samplerConfigFor(timeline));
  }
  sample(t: number): SignatureFrame {
    const window = clipWindows(this.timeline, this.duration).movement;
    const sourceTime = t - window.startSec + window.sourceStartSec;
    const naturalEnd = this.duration - this.timeline.tailSec;
    const allowTail = window.sourceStartSec + window.endSec - window.startSec >= naturalEnd - 1e-3;
    if (t < window.startSec || t >= window.endSec + (allowTail ? this.timeline.tailSec : 0)) {
      this.silent ??= silentFrame(this.base.sample(0));
      this.silent.t = t;
      return this.silent;
    }
    return this.base.sample(sourceTime);
  }
  onsetsBetween(t0: number, t1: number): number[] {
    const window = clipWindows(this.timeline, this.duration).movement;
    const offset = window.startSec - window.sourceStartSec;
    return this.base
      .onsetsBetween(Math.max(0, t0 - offset), Math.max(0, t1 - offset))
      .map((onset) => onset + offset)
      .filter(
        (onset) => onset >= window.startSec && onset < window.endSec && onset >= t0 && onset < t1,
      );
  }
}

export class SoundClipSampler implements SignatureSampler {
  private silent: SignatureFrame | null = null;
  constructor(
    private readonly movement: ClipTimelineSampler,
    private timeline: TimelineSettings,
  ) {}
  get duration() {
    return this.movement.duration;
  }
  get signatureDuration() {
    return this.movement.signatureDuration;
  }
  get config() {
    return this.movement.config;
  }
  configure(opts: Partial<SamplerConfig>) {
    this.movement.configure(opts);
  }
  setTimeline(timeline: TimelineSettings) {
    this.timeline = timeline;
  }
  sample(t: number): SignatureFrame {
    if (clipActive(this.timeline, 'sound', t, this.duration)) return this.movement.sample(t);
    this.silent ??= silentFrame(this.movement.sample(0));
    this.silent.t = t;
    return this.silent;
  }
  onsetsBetween(t0: number, t1: number): number[] {
    const window = clipWindows(this.timeline, this.duration).sound;
    return this.movement.onsetsBetween(Math.max(t0, window.startSec), Math.min(t1, window.endSec));
  }
}

export function samplerConfigFor(timeline: TimelineSettings): SamplerConfig {
  return {
    speed: timeline.speed,
    loops: timeline.loops,
    tailSec: timeline.tailSec,
    loopMode: timeline.loopMode,
    smoothing: timeline.smoothing,
    strength: timeline.signatureStrength,
  };
}

/** A fresh sampler for a signature, configured from a composition's timeline. */
export function createTimelineSampler(
  signature: KineticSignature,
  timeline: TimelineSettings,
): ClipTimelineSampler {
  return new ClipTimelineSampler(createSampler(signature, samplerConfigFor(timeline)), timeline);
}

/** One pass of the signature at speed 1, in seconds. */
export function signatureDurationOf(
  signature: Pick<KineticSignature, 'frameCount' | 'frameRate'>,
): number {
  return signature.frameRate > 0 ? signature.frameCount / signature.frameRate : 0;
}

/** The composition's full timeline (loops and tail included), in seconds. */
export function compositionDuration(
  signature: Pick<KineticSignature, 'frameCount' | 'frameRate'>,
  timeline: TimelineSettings,
): number {
  return timelineDuration(signatureDurationOf(signature), timeline);
}
