import { describe, expect, it } from 'vitest';
import { DEFAULT_SOUND_GRID } from '../../src/live/soundGrid';
import {
  PRESET_FILE_EXTENSION,
  presetFileName,
  presetFromJson,
  presetToJson,
} from '../../src/library/presetFile';
import {
  getLibraryPreset,
  libraryIdFromRoute,
  libraryPresetRouteId,
  listLibraryPresets,
  loadLibraryEntriesForTest,
} from '../../src/library/presetLibrary';
import data from '../../src/library/presetLibrary.json';
import { getVisualMaterial } from '../../src/materials/registry';
import { visualMappingProperties } from '../../src/materials/visual/lines/properties';
import { FileFormatError } from '../../src/signature/serialize';

const VALID = {
  format: 'sp-motion-preset',
  version: 1,
  name: 'Test',
  settings: {
    visual: {
      mapping: 'ripples',
      materialId: 'water',
      materialVersion: 2,
      properties: { hue: 0.3 },
    },
    soundGrid: {
      size: 2,
      mode: 'strike',
      voice: 'bell',
      scale: 'minor',
      root: 53,
      volume: 0.4,
      response: 0.8,
    },
    sensitivity: 0.6,
  },
};

describe('bundled Preset Library', () => {
  const presets = listLibraryPresets();

  it('loads every entry in presetLibrary.json', () => {
    expect(presets).toHaveLength(data.presets.length);
    expect(presets.length).toBeGreaterThanOrEqual(5);
  });

  it('has unique ids, names and descriptions', () => {
    expect(new Set(presets.map((p) => p.id)).size).toBe(presets.length);
    expect(new Set(presets.map((p) => p.preset.name)).size).toBe(presets.length);
    for (const p of presets) expect(p.description.length).toBeGreaterThan(10);
  });

  it('uses installed mediums, at their current version, with every property set', () => {
    for (const { preset } of presets) {
      const { visual } = preset.settings;
      const entry = getVisualMaterial(visual.materialId);
      expect(entry, visual.materialId).toBeDefined();
      expect(visual.materialVersion).toBe(entry!.meta.version);
      for (const def of visualMappingProperties(entry!.meta.properties, visual.mapping)) {
        expect(typeof visual.properties[def.id], `${preset.name}: ${def.id}`).toBe('number');
      }
    }
  });

  it('round-trips through the preset file format unchanged', () => {
    for (const { preset } of presets)
      expect(presetFromJson(JSON.parse(presetToJson(preset)))).toEqual(preset);
  });

  it('opens library presets by route id', () => {
    const first = presets[0];
    const routeId = libraryPresetRouteId(first.id);
    expect(routeId).toBe(`library:${first.id}`);
    expect(libraryIdFromRoute(routeId)).toBe(first.id);
    expect(libraryIdFromRoute('3f2a-uuid')).toBeNull();
    expect(getLibraryPreset(first.id)).toBe(first);
    expect(getLibraryPreset('no-such-preset')).toBeUndefined();
  });

  it('skips entries with a duplicate id, a bad preset or a missing medium', () => {
    const loaded = loadLibraryEntriesForTest([
      { id: 'a', description: 'One', preset: VALID },
      { id: 'a', description: 'Duplicate', preset: VALID },
      { id: 'b', description: 'Not a preset', preset: { format: 'other' } },
      {
        id: 'c',
        description: 'Unknown medium',
        preset: { ...VALID, settings: { ...VALID.settings, visual: { materialId: 'lava' } } },
      },
      { description: 'No id', preset: VALID },
    ]);
    expect(loaded.map((p) => p.id)).toEqual(['a']);
    // Missing properties are filled with the medium's defaults; given ones are kept.
    expect(loaded[0].preset.settings.visual.properties.hue).toBe(0.3);
    expect(Object.keys(loaded[0].preset.settings.visual.properties).length).toBeGreaterThan(1);
  });
});

describe('preset files', () => {
  it('reads a valid preset as given', () => {
    const preset = presetFromJson(VALID);
    expect(preset.name).toBe('Test');
    expect(preset.settings.soundGrid).toEqual(VALID.settings.soundGrid);
    expect(preset.settings.visual.mapping).toBe('ripples');
    expect(preset.settings.sensitivity).toBe(0.6);
  });

  it('rejects other files, newer versions and missing mediums', () => {
    const code = (raw: unknown) => {
      try {
        presetFromJson(raw);
        return 'ok';
      } catch (error) {
        return error instanceof FileFormatError ? error.code : 'other';
      }
    };
    expect(code({ format: 'sp-signature' })).toBe('wrong-kind');
    expect(code([])).toBe('wrong-kind');
    expect(code({ ...VALID, version: 2 })).toBe('newer-version');
    expect(code({ ...VALID, settings: null })).toBe('damaged');
    expect(code({ ...VALID, settings: { ...VALID.settings, visual: {} } })).toBe('damaged');
  });

  it('falls back to defaults for missing or out-of-range sound grid values', () => {
    const preset = presetFromJson({
      ...VALID,
      name: '   ',
      settings: {
        visual: { materialId: 'water', properties: { hue: 'red', range: 0.5 } },
        soundGrid: { size: 9, mode: 'loud', voice: 'reed', root: 200, volume: 3, response: -1 },
        sensitivity: 'high',
      },
    });
    expect(preset.name).toBe('Untitled');
    expect(preset.settings.soundGrid).toEqual({
      ...DEFAULT_SOUND_GRID,
      voice: 'reed',
      volume: 1,
      response: 0,
    });
    expect(preset.settings.sensitivity).toBe(0.5);
    expect(preset.settings.visual.properties).toEqual({ range: 0.5 });
    expect(preset.settings.visual.mapping).toBeUndefined();
  });

  it('names files after the preset', () => {
    expect(presetFileName(presetFromJson({ ...VALID, name: 'Rain Ripples' }))).toBe(
      `Rain-Ripples${PRESET_FILE_EXTENSION}`,
    );
  });
});
