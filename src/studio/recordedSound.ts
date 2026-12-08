import type { Composition } from '../engine/composition';

export function hasRecordedSound(composition: Composition): boolean {
  const performance = composition.performance;
  return Boolean(performance.generatedVideoAssetId && (performance.mappingSettings?.usedSoundGrid || performance.mappingSettings?.liveSoundSource === 'grid'));
}

export function usesRecordedSound(composition: Composition): boolean {
  return hasRecordedSound(composition) && composition.performance.studioSoundSource !== 'material';
}
