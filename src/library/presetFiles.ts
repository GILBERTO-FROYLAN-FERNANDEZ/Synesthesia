import type { MotionPreset, PersonalMotionPreset } from './motionPresets';
import { isPersonalMotionPreset, getPersonalMotionPreset } from './motionPresets';
import { getVisualMaterial } from '../materials/registry';
import { baselineValues } from '../materials/properties';
import { visualMappingProperties } from '../materials/visual/lines/properties';
import { cleanName, fileNameFor } from './util';
import { VISUAL_MAPPINGS } from '../materials/types';
import data from './presetLibrary.json';

export function parsePreset(raw: unknown): MotionPreset {
  if (!isPersonalMotionPreset({ id: 'import', preset: raw }))
    throw new Error('This file is not a valid Synesthesia preset (version 1).');
  const preset = structuredClone(raw) as MotionPreset;
  for (const material of [preset.settings.visual, preset.settings.sound]) {
    if (!material) continue;
    if (
      !Number.isInteger(material.materialVersion) ||
      !material.properties ||
      Array.isArray(material.properties) ||
      Object.values(material.properties).some((v) => typeof v !== 'number' || !Number.isFinite(v))
    )
      throw new Error('This preset has damaged material settings.');
  }
  const s = preset.settings;
  if (s.visual.mapping && !VISUAL_MAPPINGS.includes(s.visual.mapping))
    throw new Error('This preset has an unknown motion response.');
  for (const [v, max] of [
    [s.sensitivity, 2],
    [s.volume, 1],
    [s.intensity, 3],
  ] as const)
    if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max))
      throw new Error('This preset has invalid control values.');
  if (s.soundGrid) {
    const g = s.soundGrid;
    if (
      !Number.isInteger(g.size) ||
      g.size < 0 ||
      g.size > 3 ||
      !['hold', 'strike', 'both'].includes(g.mode) ||
      typeof g.voice !== 'string' ||
      typeof g.scale !== 'string' ||
      !Number.isFinite(g.root) ||
      [g.volume, g.response].some(
        (v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1,
      )
    )
      throw new Error('This preset has damaged sound grid settings.');
  }
  preset.name = cleanName(preset.name, 'Untitled');
  return preset;
}

export async function readPresetFile(file: File) {
  if (file.size > 256 * 1024) throw new Error('This file is too large to be a preset.');
  return parsePreset(JSON.parse(await file.text()));
}

export function exportPreset(preset: MotionPreset) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(preset, null, 2) + '\n'], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = fileNameFor(preset.name, '.sppreset.json');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const builtInPresets = data.presets.flatMap((entry) => {
  const preset = parsePreset(entry.preset);
  const visual = getVisualMaterial(preset.settings.visual.materialId);
  if (!visual) return [];
  preset.settings.visual = {
    ...preset.settings.visual,
    materialVersion: visual.meta.version,
    properties: {
      ...baselineValues(
        visualMappingProperties(visual.meta.properties, preset.settings.visual.mapping),
      ),
      ...preset.settings.visual.properties,
    },
  };
  return [{ id: `library:${entry.id}`, preset, description: entry.description }];
});

export async function resolvePreset(id: string): Promise<PersonalMotionPreset | undefined> {
  return builtInPresets.find((p) => p.id === id) ?? getPersonalMotionPreset(id);
}
