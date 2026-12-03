import { describe, expect, it } from 'vitest';
import { builtInPresets, parsePreset, readPresetFile } from '../../src/library/presetFiles';

describe('preset file exchange', () => {
  it('preserves current material audio and controls through JSON', () => {
    const preset = structuredClone(builtInPresets[0].preset);
    preset.settings.sound = {
      materialId: 'pulse',
      materialVersion: 1,
      properties: { intensity: 0.7 },
    };
    preset.settings.sensitivity = 1.8;
    preset.settings.intensity = 2.5;
    preset.settings.volume = 0.4;
    expect(parsePreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
  });

  it('loads all seven original starter presets and retains their grid settings', () => {
    expect(builtInPresets).toHaveLength(7);
    for (const record of builtInPresets) {
      expect(parsePreset(record.preset).settings.soundGrid).toEqual(
        record.preset.settings.soundGrid,
      );
      expect(record.preset.settings.visual.properties).toBeTypeOf('object');
    }
  });

  it('rejects damaged values and future formats', () => {
    const preset = structuredClone(builtInPresets[0].preset);
    expect(() => parsePreset({ ...preset, version: 2 })).toThrow();
    expect(() => parsePreset(null)).toThrow();
    preset.settings.visual.properties = { brightness: NaN };
    expect(() => parsePreset(preset)).toThrow();
    preset.settings.visual.properties = {};
    preset.settings.sensitivity = 50;
    expect(() => parsePreset(preset)).toThrow();
  });

  it('rejects oversized files before reading them', async () => {
    await expect(readPresetFile({ size: 300000 } as File)).rejects.toThrow('too large');
  });
});
