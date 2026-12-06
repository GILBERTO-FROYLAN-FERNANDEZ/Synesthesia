import {
  DEFAULT_SOUND_GRID,
  GRID_SIZES,
  PLAY_MODES,
  SCALE_IDS,
  VOICE_IDS,
  type SoundGridSettings,
} from '../../live/soundGrid';
import type { SoundGridSettings as StoredSoundGridSettings } from '../../library/motionPresets';

/** Older presets used loose strings; keep them readable without feeding invalid values to audio. */
export function playableSoundGridSettings(stored: StoredSoundGridSettings | undefined): SoundGridSettings | undefined {
  if (!stored) return undefined;
  return {
    size: Number.isInteger(stored.size) && stored.size >= 0 && stored.size < GRID_SIZES.length ? stored.size : DEFAULT_SOUND_GRID.size,
    mode: PLAY_MODES.includes(stored.mode) ? stored.mode : DEFAULT_SOUND_GRID.mode,
    voice: VOICE_IDS.find((id) => id === stored.voice) ?? DEFAULT_SOUND_GRID.voice,
    scale: SCALE_IDS.find((id) => id === stored.scale) ?? DEFAULT_SOUND_GRID.scale,
    root: Number.isFinite(stored.root) ? Math.max(0, Math.min(127, Math.round(stored.root))) : DEFAULT_SOUND_GRID.root,
    volume: Number.isFinite(stored.volume) ? Math.max(0, Math.min(1, stored.volume)) : DEFAULT_SOUND_GRID.volume,
    response: Number.isFinite(stored.response) ? Math.max(0, Math.min(1, stored.response)) : DEFAULT_SOUND_GRID.response,
  };
}
