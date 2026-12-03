/**
 * The built-in Preset Library: starter motion presets bundled with the app
 * (presetLibrary.json), offered in the Library and in Live Motion's preset picker.
 *
 * Entries go through the same check as imported preset files. Visual properties an entry
 * leaves out take the medium's defaults, and the medium's current version is used, so the
 * JSON stays short and keeps working as mediums gain properties. Entries whose medium isn't
 * installed are skipped.
 */
import type { MaterialSettings } from '../engine/composition';
import { baselineValues } from '../materials/properties';
import { getVisualMaterial } from '../materials/registry';
import { visualMappingProperties } from '../materials/visual/lines/properties';
import type { MotionPreset } from './motionPresets';
import { presetFromJson } from './presetFile';
import data from './presetLibrary.json';

export interface LibraryPreset {
  /** Stable id, e.g. `still-water`. */
  id: string;
  /** One sentence for the Library card. */
  description: string;
  preset: MotionPreset;
}

/** Library presets open at `/studio/preset/library:<id>`, beside personal ones. */
export const LIBRARY_PRESET_PREFIX = 'library:';

export function libraryPresetRouteId(id: string): string {
  return `${LIBRARY_PRESET_PREFIX}${id}`;
}

/** The library id in a route id such as `library:still-water`, or null for a personal id. */
export function libraryIdFromRoute(routeId: string): string | null {
  return routeId.startsWith(LIBRARY_PRESET_PREFIX)
    ? routeId.slice(LIBRARY_PRESET_PREFIX.length)
    : null;
}

/** Fill in the medium's defaults and current version. Null if the medium isn't installed. */
export function completeVisual(visual: MaterialSettings): MaterialSettings | null {
  const entry = getVisualMaterial(visual.materialId);
  if (!entry) return null;
  const defs = visualMappingProperties(entry.meta.properties, visual.mapping);
  return {
    ...visual,
    materialVersion: entry.meta.version,
    properties: { ...baselineValues(defs), ...visual.properties },
  };
}

interface RawEntry {
  id?: unknown;
  description?: unknown;
  preset?: unknown;
}

function load(entries: readonly RawEntry[]): LibraryPreset[] {
  const seen = new Set<string>();
  const out: LibraryPreset[] = [];
  for (const entry of entries) {
    if (typeof entry.id !== 'string' || entry.id === '' || seen.has(entry.id)) continue;
    let preset: MotionPreset;
    try {
      preset = presetFromJson(entry.preset);
    } catch {
      continue;
    }
    const visual = completeVisual(preset.settings.visual);
    if (!visual) continue;
    seen.add(entry.id);
    out.push({
      id: entry.id,
      description: typeof entry.description === 'string' ? entry.description : '',
      preset: { ...preset, settings: { ...preset.settings, visual } },
    });
  }
  return out;
}

let cache: LibraryPreset[] | null = null;

/** The built-in presets, in the order the JSON lists them. */
export function listLibraryPresets(): readonly LibraryPreset[] {
  cache ??= load((data as { presets?: RawEntry[] }).presets ?? []);
  return cache;
}

export function getLibraryPreset(id: string): LibraryPreset | undefined {
  return listLibraryPresets().find((entry) => entry.id === id);
}

/** Exposed for tests: load entries other than the bundled ones. */
export const loadLibraryEntriesForTest = load;
