import { useEffect, useState } from 'react';
import { href } from '../../app/router';
import { exportPreset, onPresetsChanged } from '../../library/presetActions';
import {
  deletePersonalMotionPreset,
  listPersonalMotionPresets,
  renamePersonalMotionPreset,
  type PersonalMotionPreset,
} from '../../library/motionPresets';
import { ActionMenu } from '../../ui/ActionMenu';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { InlineRename } from '../../ui/InlineRename';
import cardStyles from './LibraryCard.module.css';
import styles from './LibraryScreen.module.css';
import { mappingLabels, mediumName, presetMapping, soundSummary } from './presetDetails';

export function MyPresetsSection() {
  const [presets, setPresets] = useState<PersonalMotionPreset[] | null>(null);
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [pending, setPending] = useState<PersonalMotionPreset | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      void listPersonalMotionPresets()
        .then((records) => {
          if (active) setPresets(records);
        })
        .catch(() => {
          if (active) setError('Could not open your presets.');
        });
    load();
    // Saves from the Preset Library section or an imported file show up here at once.
    const stop = onPresetsChanged(load);
    return () => {
      active = false;
      stop();
    };
  }, []);

  async function rename(id: string, name: string) {
    setRenamingId(null);
    setError('');
    try {
      const renamed = await renamePersonalMotionPreset(id, name);
      setPresets(
        (current) =>
          current
            ?.map((record) => (record.id === id ? renamed : record))
            .sort((a, b) => a.preset.name.localeCompare(b.preset.name)) ?? null,
      );
    } catch {
      setError('Could not rename this preset.');
    }
  }

  async function remove(record: PersonalMotionPreset) {
    setDeleting(true);
    setError('');
    try {
      await deletePersonalMotionPreset(record.id);
      setPresets((current) => current?.filter(({ id }) => id !== record.id) ?? null);
    } catch {
      setError('Could not delete this preset.');
    } finally {
      setDeleting(false);
      setPending(null);
    }
  }

  return (
    <section className={styles.section} aria-labelledby="my-presets-heading">
      <div className={styles.sectionHead}>
        <h2 id="my-presets-heading">My Presets</h2>
        {presets && <span className={styles.count}>{presets.length}</span>}
      </div>
      {error && <p role="alert">{error}</p>}
      {!presets && !error && <p className={styles.sectionEmpty}>Opening your presets…</p>}
      {presets?.length === 0 && (
        <p className={styles.sectionEmpty}>
          Use Save New Preset in Live Mode, save one from the Preset Library, or import a preset
          file to add a preset here.
        </p>
      )}
      {presets && presets.length > 0 && (
        <ul className={styles.grid} aria-labelledby="my-presets-heading">
          {presets.map((record) => {
            const { name, settings } = record.preset;
            const visualMapping = presetMapping(settings);
            const renaming = renamingId === record.id;
            const CardContent = renaming ? 'div' : 'a';
            return (
              <li key={record.id} className={cardStyles.card}>
                <CardContent
                  className={renaming ? undefined : styles.presetLink}
                  href={
                    renaming ? undefined : href(`/studio/preset/${encodeURIComponent(record.id)}`)
                  }
                >
                  <div
                    className={styles.presetThumbnail}
                    data-mapping={visualMapping}
                    aria-hidden="true"
                  />
                  <div className={cardStyles.body}>
                    {renaming ? (
                      <InlineRename
                        value={name}
                        label={`New name for ${name}`}
                        onCommit={(next) => void rename(record.id, next)}
                        onCancel={() => setRenamingId(null)}
                      />
                    ) : (
                      <h3 className={cardStyles.name} title={name}>
                        {name}
                      </h3>
                    )}
                    <p className={cardStyles.detail}>{mappingLabels[visualMapping]}</p>
                    {mediumName(settings) && (
                      <p className={cardStyles.detail}>{mediumName(settings)}</p>
                    )}
                    <p className={cardStyles.detail}>{soundSummary(settings)}</p>
                  </div>
                </CardContent>
                <div className={styles.presetCardActions}>
                  <ActionMenu
                    label={`More actions for ${name}`}
                    items={[
                      { label: 'Rename', onSelect: () => setRenamingId(record.id) },
                      { label: 'Export file', onSelect: () => exportPreset(record.preset) },
                      { label: 'Delete', tone: 'danger', onSelect: () => setPending(record) },
                    ]}
                  />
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
        onConfirm={() => {
          if (pending) void remove(pending);
        }}
      />
    </section>
  );
}
