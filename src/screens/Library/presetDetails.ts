/** How preset cards describe a preset: its look (mapping, medium) and its sound grid. */
import { GRID_SIZES, PLAY_MODE_LABELS, VOICES } from '../../live/soundGrid';
import type { MotionPresetSettings } from '../../library/motionPresets';
import { getVisualMaterial, SIGNATURE_VIEW_ID } from '../../materials/registry';
import type { VisualMapping } from '../../materials/types';
import { mappingForVisual } from '../../materials/visual/movement';

export const mappingLabels: Record<VisualMapping, string> = {
  signature: 'Signature',
  wake: 'Movement · Full · Generated',
  displacement: 'Movement · Full · Existing',
  lines: 'Movement · Sampled · Generated',
  'sampled-displacement': 'Movement · Sampled · Existing',
  ripples: 'Ripples',
};

export function presetMapping(settings: MotionPresetSettings): VisualMapping {
  const { materialId, mapping } = settings.visual;
  return materialId === SIGNATURE_VIEW_ID ? 'signature' : mappingForVisual(materialId, mapping);
}

/** The medium's name ("Water"), or null for the Signature view. */
export function mediumName(settings: MotionPresetSettings): string | null {
  if (presetMapping(settings) === 'signature') return null;
  return getVisualMaterial(settings.visual.materialId)?.meta.name ?? 'Unavailable medium';
}

/** "Glass · Hold · 3 × 3 zones". */
export function soundSummary(settings: MotionPresetSettings): string {
  const { voice, mode, size } = settings.soundGrid;
  const grid = GRID_SIZES[size] ?? GRID_SIZES[1];
  return `${VOICES[voice]?.label ?? 'Glass'} · ${PLAY_MODE_LABELS[mode] ?? 'Both'} · ${grid.cols} × ${grid.rows} zones`;
}
