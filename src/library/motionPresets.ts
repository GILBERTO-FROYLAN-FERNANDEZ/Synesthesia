import type { MaterialSettings } from '../engine/composition';
import { openLibraryDb } from './db';
import { cleanName, newId } from './util';

/** Katie's version-one format remains readable in the same settings keys. */
export interface SoundGridSettings {
  size: number;
  mode: 'hold' | 'strike' | 'both';
  voice: string;
  scale: string;
  root: number;
  volume: number;
  response: number;
}

export interface MotionPresetSettings {
  visual: MaterialSettings;
  soundGrid?: SoundGridSettings;
  sensitivity: number;
  /** Current Perform and Studio sound material, absent from Katie's grid presets. */
  sound?: MaterialSettings;
  intensity?: number;
  volume?: number;
}

export interface MotionPreset {
  format: 'sp-motion-preset';
  version: 1;
  name: string;
  settings: MotionPresetSettings;
}

export interface PersonalMotionPreset {
  id: string;
  preset: MotionPreset;
}

const PREFIX = 'motion-preset:';

export function isPersonalMotionPreset(value: unknown): value is PersonalMotionPreset {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<PersonalMotionPreset>;
  const settings = record.preset?.settings;
  return typeof record.id === 'string' && record.preset?.format === 'sp-motion-preset'
    && record.preset.version === 1 && typeof record.preset.name === 'string'
    && typeof settings?.visual?.materialId === 'string'
    && typeof settings.visual.materialVersion === 'number'
    && settings.visual.properties !== null && typeof settings.visual.properties === 'object'
    && Number.isFinite(settings.sensitivity)
    && (!settings.sound || (typeof settings.sound.materialId === 'string'
      && settings.sound.properties !== null && typeof settings.sound.properties === 'object'));
}

export async function listPersonalMotionPresets(): Promise<PersonalMotionPreset[]> {
  const db = await openLibraryDb();
  const records = await db.getAll('settings', IDBKeyRange.bound(PREFIX, PREFIX + '\uffff'));
  return records.filter(isPersonalMotionPreset).sort((a, b) => a.preset.name.localeCompare(b.preset.name));
}

export async function getPersonalMotionPreset(id: string): Promise<PersonalMotionPreset | undefined> {
  const db = await openLibraryDb();
  const record = await db.get('settings', PREFIX + id);
  return isPersonalMotionPreset(record) ? record : undefined;
}

export async function savePersonalMotionPreset(name: string, settings: MotionPresetSettings): Promise<PersonalMotionPreset> {
  const record: PersonalMotionPreset = {
    id: newId(),
    preset: { format: 'sp-motion-preset', version: 1, name: cleanName(name, 'Untitled'), settings: structuredClone(settings) },
  };
  const db = await openLibraryDb();
  await db.add('settings', record, PREFIX + record.id);
  return record;
}

export async function renamePersonalMotionPreset(id: string, name: string): Promise<PersonalMotionPreset> {
  const db = await openLibraryDb();
  const key = PREFIX + id;
  const tx = db.transaction('settings', 'readwrite');
  const record = await tx.store.get(key);
  if (!isPersonalMotionPreset(record)) throw new Error('Preset not found');
  const renamed = { ...record, preset: { ...record.preset, name: cleanName(name, record.preset.name) } };
  await tx.store.put(renamed, key);
  await tx.done;
  return renamed;
}

export async function deletePersonalMotionPreset(id: string): Promise<void> {
  const db = await openLibraryDb();
  await db.delete('settings', PREFIX + id);
}
