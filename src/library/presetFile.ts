/**
 * Motion preset files (`.sppreset.json`): the same JSON object a personal preset stores
 * (`MotionPreset`, format `sp-motion-preset`, version 1), so a preset saved in Live Motion,
 * exported, shared and imported comes back exactly as it was. The bundled Preset Library
 * (presetLibrary.json) is written in this format too.
 *
 * `presetFromJson` checks untrusted JSON (an imported file, a bundled entry): known format
 * and version, a name, a visual medium, and sound grid settings. Missing or out-of-range
 * sound grid values fall back to the defaults so presets saved before a new setting existed
 * still open.
 */
import type { MaterialSettings } from '../engine/composition';
import {
  DEFAULT_SOUND_GRID,
  GRID_SIZES,
  PLAY_MODES,
  SCALE_IDS,
  VOICE_IDS,
  type SoundGridSettings,
} from '../live/soundGrid';
import { VISUAL_MAPPINGS, type VisualMapping } from '../materials/types';
import { FileFormatError, isJsonObject, parseJson } from '../signature/serialize';
import type { MotionPreset, MotionPresetSettings } from './motionPresets';
import { cleanName, fileNameFor } from './util';

export const PRESET_FORMAT = 'sp-motion-preset';
export const PRESET_VERSION = 1;
export const PRESET_FILE_EXTENSION = '.sppreset.json';

export const PRESET_MESSAGES = {
  unknown: "This file isn't a Synesthesia preset.",
  newer: 'This preset was made by a newer version of Synesthesia.',
  damaged: 'This preset file is damaged.',
  tooLarge: "This file is too large to be a preset, so it wasn't imported.",
} as const;

/** Presets are a few hundred bytes; anything far bigger isn't one. */
const MAX_PRESET_BYTES = 256 * 1024;

function clamp01(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function soundGridFromJson(raw: unknown): SoundGridSettings {
  const o = isJsonObject(raw) ? raw : {};
  const size =
    typeof o.size === 'number' &&
    Number.isInteger(o.size) &&
    o.size >= 0 &&
    o.size < GRID_SIZES.length
      ? o.size
      : DEFAULT_SOUND_GRID.size;
  const root =
    typeof o.root === 'number' && Number.isInteger(o.root) && o.root >= 24 && o.root <= 96
      ? o.root
      : DEFAULT_SOUND_GRID.root;
  return {
    size,
    mode: oneOf(o.mode, PLAY_MODES, DEFAULT_SOUND_GRID.mode),
    voice: oneOf(o.voice, VOICE_IDS, DEFAULT_SOUND_GRID.voice),
    scale: oneOf(o.scale, SCALE_IDS, DEFAULT_SOUND_GRID.scale),
    root,
    volume: clamp01(o.volume, DEFAULT_SOUND_GRID.volume),
    response: clamp01(o.response, DEFAULT_SOUND_GRID.response),
  };
}

function visualFromJson(raw: unknown): MaterialSettings {
  if (!isJsonObject(raw) || typeof raw.materialId !== 'string' || raw.materialId === '') {
    throw new FileFormatError('damaged', PRESET_MESSAGES.damaged, 'visual.materialId');
  }
  const properties: Record<string, number> = {};
  if (isJsonObject(raw.properties)) {
    for (const [id, value] of Object.entries(raw.properties)) {
      if (typeof value === 'number' && Number.isFinite(value)) properties[id] = value;
    }
  }
  const mapping =
    typeof raw.mapping === 'string' && (VISUAL_MAPPINGS as readonly string[]).includes(raw.mapping)
      ? (raw.mapping as VisualMapping)
      : undefined;
  return {
    ...(mapping ? { mapping } : {}),
    materialId: raw.materialId,
    materialVersion:
      typeof raw.materialVersion === 'number' && Number.isInteger(raw.materialVersion)
        ? raw.materialVersion
        : 1,
    properties,
  };
}

/** Check and normalize a preset from untrusted JSON. Throws FileFormatError. */
export function presetFromJson(raw: unknown): MotionPreset {
  if (!isJsonObject(raw) || raw.format !== PRESET_FORMAT) {
    throw new FileFormatError('wrong-kind', PRESET_MESSAGES.unknown, 'format');
  }
  if (typeof raw.version !== 'number' || raw.version > PRESET_VERSION) {
    throw new FileFormatError(
      'newer-version',
      PRESET_MESSAGES.newer,
      `version ${String(raw.version)}`,
    );
  }
  if (!isJsonObject(raw.settings)) {
    throw new FileFormatError('damaged', PRESET_MESSAGES.damaged, 'settings');
  }
  const settings: MotionPresetSettings = {
    visual: visualFromJson(raw.settings.visual),
    soundGrid: soundGridFromJson(raw.settings.soundGrid),
    sensitivity: clamp01(raw.settings.sensitivity, 0.5),
  };
  return {
    format: PRESET_FORMAT,
    version: PRESET_VERSION,
    name: cleanName(typeof raw.name === 'string' ? raw.name : '', 'Untitled'),
    settings,
  };
}

/** The file text for a preset: indented JSON, the same object the library stores. */
export function presetToJson(preset: MotionPreset): string {
  return `${JSON.stringify(preset, null, 2)}\n`;
}

/** `Calm-Water.sppreset.json` */
export function presetFileName(preset: MotionPreset): string {
  return fileNameFor(preset.name, PRESET_FILE_EXTENSION);
}

/** Read and check a preset file chosen by the person. Throws FileFormatError. */
export async function readPresetFile(file: File): Promise<MotionPreset> {
  if (file.size > MAX_PRESET_BYTES) {
    throw new FileFormatError('wrong-kind', PRESET_MESSAGES.tooLarge, `${file.size} bytes`);
  }
  return presetFromJson(parseJson(await file.text()));
}
