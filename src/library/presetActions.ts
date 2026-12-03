/**
 * Preset actions shared by the Library and Live Motion: import a preset file into My
 * Presets, copy a library preset into My Presets, export a preset as a file, and a
 * same-tab event so every open preset list refreshes after a change.
 */
import { downloadText } from './download';
import {
  savePersonalMotionPreset,
  type MotionPreset,
  type PersonalMotionPreset,
} from './motionPresets';
import { presetFileName, presetToJson, readPresetFile } from './presetFile';
import { completeVisual } from './presetLibrary';
import { FileFormatError } from '../signature/serialize';

const CHANGED = 'sp-motion-presets-changed';

/** Tell open preset lists (Library sections, Live Motion's picker) to reload. */
export function announcePresetsChanged(): void {
  window.dispatchEvent(new Event(CHANGED));
}

/** Run `listener` whenever personal presets change in this tab. Returns an unsubscribe. */
export function onPresetsChanged(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

/** Save a copy of any preset (e.g. from the Preset Library) as a personal preset. */
export async function saveCopyToMyPresets(preset: MotionPreset): Promise<PersonalMotionPreset> {
  const record = await savePersonalMotionPreset(preset.name, preset.settings);
  announcePresetsChanged();
  return record;
}

/** Read a `.sppreset.json` file and add it to My Presets. Throws FileFormatError. */
export async function importPresetFile(file: File): Promise<PersonalMotionPreset> {
  const preset = await readPresetFile(file);
  const visual = completeVisual(preset.settings.visual);
  if (!visual) {
    throw new FileFormatError(
      'damaged',
      `The visual medium in “${preset.name}” isn't available in this version.`,
      preset.settings.visual.materialId,
    );
  }
  return saveCopyToMyPresets({ ...preset, settings: { ...preset.settings, visual } });
}

/** Download a preset as a `.sppreset.json` file. */
export function exportPreset(preset: MotionPreset): void {
  downloadText(presetToJson(preset), presetFileName(preset));
}
