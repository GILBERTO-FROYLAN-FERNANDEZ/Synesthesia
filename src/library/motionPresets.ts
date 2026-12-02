import type { MaterialSettings } from '../engine/composition';
import type { SoundGridSettings } from '../live/soundGrid';
import { openLibraryDb } from './db';
import { cleanName, newId } from './util';

export interface MotionPresetSettings {
  visual: MaterialSettings;
  soundGrid: SoundGridSettings;
  sensitivity: number;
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

// Each personal preset has its own record, so saves from separate tabs stay independent.
const PREFIX = 'motion-preset:';

export async function listPersonalMotionPresets(): Promise<PersonalMotionPreset[]> {
  const db = await openLibraryDb();
  const records = await db.getAll('settings', IDBKeyRange.bound(PREFIX, PREFIX + '\uffff'));
  return (records as PersonalMotionPreset[]).sort((a, b) =>
    a.preset.name.localeCompare(b.preset.name),
  );
}

export async function getPersonalMotionPreset(
  id: string,
): Promise<PersonalMotionPreset | undefined> {
  const db = await openLibraryDb();
  return (await db.get('settings', PREFIX + id)) as PersonalMotionPreset | undefined;
}

export async function savePersonalMotionPreset(
  name: string,
  settings: MotionPresetSettings,
): Promise<PersonalMotionPreset> {
  const record: PersonalMotionPreset = {
    id: newId(),
    preset: { format: 'sp-motion-preset', version: 1, name: cleanName(name, 'Untitled'), settings },
  };
  const db = await openLibraryDb();
  await db.add('settings', record, PREFIX + record.id);
  return record;
}

export async function renamePersonalMotionPreset(
  id: string,
  name: string,
): Promise<PersonalMotionPreset> {
  const db = await openLibraryDb();
  const key = PREFIX + id;
  const tx = db.transaction('settings', 'readwrite');
  const record = (await tx.store.get(key)) as PersonalMotionPreset | undefined;
  if (!record) throw new Error('Personal preset not found');
  const renamed = {
    ...record,
    preset: { ...record.preset, name: cleanName(name, record.preset.name) },
  };
  await Promise.all([tx.store.put(renamed, key), tx.done]);
  return renamed;
}

export async function deletePersonalMotionPreset(id: string): Promise<void> {
  const db = await openLibraryDb();
  await db.delete('settings', PREFIX + id);
}
