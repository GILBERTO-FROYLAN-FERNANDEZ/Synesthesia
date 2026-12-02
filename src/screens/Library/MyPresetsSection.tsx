import { useEffect, useState } from 'react';
import { href } from '../../app/router';
import {
  deletePersonalMotionPreset,
  listPersonalMotionPresets,
  renamePersonalMotionPreset,
  type PersonalMotionPreset,
} from '../../library/motionPresets';
import { getVisualMaterial, SIGNATURE_VIEW_ID } from '../../materials/registry';
import type { VisualMapping } from '../../materials/types';
import { mappingForVisual } from '../../materials/visual/movement';
import { ActionMenu } from '../../ui/ActionMenu';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { InlineRename } from '../../ui/InlineRename';
import cardStyles from './LibraryCard.module.css';
import styles from './LibraryScreen.module.css';

const mappingLabels: Record<VisualMapping, string> = {
  signature: 'Signature',
  wake: 'Movement · Full · Generated',
  displacement: 'Movement · Full · Existing',
  lines: 'Movement · Sampled · Generated',
  'sampled-displacement': 'Movement · Sampled · Existing',
  ripples: 'Ripples',
};

export function MyPresetsSection() {
  const [presets, setPresets] = useState<PersonalMotionPreset[] | null>(null);
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [pending, setPending] = useState<PersonalMotionPreset | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    void listPersonalMotionPresets()
      .then((records) => {
        if (active) setPresets(records);
      })
      .catch(() => {
        if (active) setError('Could not open your presets.');
      });
    return () => {
      active = false;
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
          Use Save New Preset in Live Mode to add a preset here.
        </p>
      )}
      {presets && presets.length > 0 && (
        <ul className={styles.grid} aria-labelledby="my-presets-heading">
          {presets.map((record) => {
            const { name, settings } = record.preset;
            const { materialId, mapping } = settings.visual;
            const visualMapping =
              materialId === SIGNATURE_VIEW_ID
                ? 'signature'
                : mappingForVisual(materialId, mapping);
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
                    {visualMapping !== 'signature' && (
                      <p className={cardStyles.detail}>
                        {getVisualMaterial(materialId)?.meta.name}
                      </p>
                    )}
                  </div>
                </CardContent>
                <div className={styles.presetCardActions}>
                  <ActionMenu
                    label={`More actions for ${name}`}
                    items={[
                      { label: 'Rename', onSelect: () => setRenamingId(record.id) },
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
