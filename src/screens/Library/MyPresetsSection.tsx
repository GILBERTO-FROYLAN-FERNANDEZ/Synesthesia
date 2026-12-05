import { useEffect, useState } from 'react';
import { navigate } from '../../app/router';
import {
  deletePersonalMotionPreset,
  listPersonalMotionPresets,
  renamePersonalMotionPreset,
  savePersonalMotionPreset,
  type PersonalMotionPreset,
} from '../../library/motionPresets';
import { getSoundMaterial, getVisualMaterial } from '../../materials/registry';
import { responseForMapping } from '../../ui/MotionResponsePicker';
import { PRESETS_CHANGED } from '../../ui/PersonalPresets';
import { ActionMenu } from '../../ui/ActionMenu';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { InlineRename } from '../../ui/InlineRename';
import { builtInPresets, exportPreset, readPresetFile } from '../../library/presetFiles';
import { FileButton } from '../../ui/FileButton';
import styles from './MyPresetsSection.module.css';
import { BuiltInPresetPreview } from './BuiltInPresetPreview';

export function MyPresetsSection({ query = '' }: { query?: string }) {
  const [filter, setFilter] = useState('All');
  const [message, setMessage] = useState('');
  async function importFile(file: File) {
    try {
      const preset = await readPresetFile(file);
      await savePersonalMotionPreset(preset.name, preset.settings);
      window.dispatchEvent(new Event(PRESETS_CHANGED));
      setFilter('My Presets');
      setError('');
      setMessage(`Imported “${preset.name}”.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import preset.');
    }
  }
  const [presets, setPresets] = useState<PersonalMotionPreset[] | null>(null);
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [pending, setPending] = useState<PersonalMotionPreset | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      void listPersonalMotionPresets()
        .then((items) => {
          if (active) setPresets(items);
        })
        .catch(() => {
          if (active) setError('Could not open presets.');
        });
    refresh();
    window.addEventListener(PRESETS_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(PRESETS_CHANGED, refresh);
    };
  }, []);

  async function rename(id: string, name: string) {
    setRenaming(null);
    try {
      await renamePersonalMotionPreset(id, name);
      window.dispatchEvent(new Event(PRESETS_CHANGED));
    } catch {
      setError('Could not rename this preset.');
    }
  }

  async function remove() {
    if (!pending) return;
    setDeleting(true);
    try {
      await deletePersonalMotionPreset(pending.id);
      window.dispatchEvent(new Event(PRESETS_CHANGED));
      setPending(null);
    } catch {
      setError('Could not delete this preset.');
    } finally {
      setDeleting(false);
    }
  }

  const records = [
    ...(filter !== 'Built-in' ? (presets ?? []) : []),
    ...(filter !== 'My Presets' ? builtInPresets : []),
  ].filter((r) =>
    (r.preset.name + ' ' + r.preset.settings.visual.materialId)
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );

  return (
    <section className={styles.section} aria-label="My Presets and built-in presets">
      <div className={styles.filters} aria-label="Preset type">
        {['All', 'Built-in', 'My Presets'].map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value}
          </button>
        ))}
        <FileButton
          accept=".json,application/json"
          onFiles={([file]) => {
            if (file) void importFile(file);
          }}
        >
          Import preset file
        </FileButton>
      </div>
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>Reusable settings</span>
          <h2 id="my-presets-title">Presets</h2>
        </div>
        <p>Choose a starting point, or reuse settings saved in Perform and Studio.</p>
      </div>
      <p className={styles.empty}>
        Built-in previews show each preset’s visual style. Use in Perform to explore its movement
        and sound response.
      </p>
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {!presets && !error && <p className={styles.empty}>Opening presets…</p>}
      {records.length === 0 && presets !== null && (
        <p className={styles.empty}>
          No presets found. Try another search, or save settings in Perform or Studio.
        </p>
      )}
      {records.length > 0 && (
        <ul className={styles.grid}>
          {records.map((record) => {
            const { name, settings } = record.preset;
            const visual =
              getVisualMaterial(settings.visual.materialId)?.meta.name ??
              settings.visual.materialId;
            const sound = settings.sound
              ? (getSoundMaterial(settings.sound.materialId)?.meta.name ??
                settings.sound.materialId)
              : 'Movement Notes';
            const builtin = record.id.startsWith('library:');
            return (
              <li className={styles.card} key={record.id}>
                <div
                  className={styles.art}
                  data-response={responseForMapping(settings.visual.mapping)}
                  aria-hidden={builtin ? undefined : 'true'}
                >
                  {builtin ? (
                    <BuiltInPresetPreview id={record.id.slice('library:'.length)} name={name} />
                  ) : (
                    <>
                      <i />
                      <i />
                      <i />
                    </>
                  )}
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardTitle}>
                    {renaming === record.id ? (
                      <InlineRename
                        value={name}
                        label={`New name for ${name}`}
                        onCommit={(value) => void rename(record.id, value)}
                        onCancel={() => setRenaming(null)}
                      />
                    ) : (
                      <h3>{name}</h3>
                    )}
                    <ActionMenu
                      label={`More actions for ${name}`}
                      items={[
                        { label: 'Export preset', onSelect: () => exportPreset(record.preset) },
                        ...(builtin
                          ? [
                              {
                                label: 'Save a copy to My Presets',
                                onSelect: () => {
                                  void savePersonalMotionPreset(name, settings)
                                    .then(() => {
                                      window.dispatchEvent(new Event(PRESETS_CHANGED));
                                      setMessage(`Saved a copy of “${name}”.`);
                                    })
                                    .catch(() => setError('Could not save a copy.'));
                                },
                              },
                            ]
                          : [
                              { label: 'Rename', onSelect: () => setRenaming(record.id) },
                              {
                                label: 'Delete',
                                tone: 'danger' as const,
                                onSelect: () => setPending(record),
                              },
                            ]),
                      ]}
                    />
                  </div>
                  <span className={styles.eyebrow}>{builtin ? 'Built-in' : 'My Preset'}</span>
                  <p>
                    {visual} · {responseForMapping(settings.visual.mapping)}
                    <br />
                    {sound}
                  </p>
                  <Button
                    onClick={() => navigate(`/perform?preset=${encodeURIComponent(record.id)}`)}
                  >
                    Use in Perform
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog
        open={pending !== null}
        title={`Delete “${pending?.preset.name ?? ''}”?`}
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onCancel={() => setPending(null)}
        onConfirm={() => void remove()}
      >
        This removes the reusable settings. Existing compositions stay as they are.
      </ConfirmDialog>
    </section>
  );
}
