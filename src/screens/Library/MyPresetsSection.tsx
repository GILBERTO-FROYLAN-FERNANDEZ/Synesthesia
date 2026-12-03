import { useEffect, useState } from 'react';
import { navigate } from '../../app/router';
import { deletePersonalMotionPreset, listPersonalMotionPresets, renamePersonalMotionPreset, type PersonalMotionPreset } from '../../library/motionPresets';
import { getSoundMaterial, getVisualMaterial } from '../../materials/registry';
import { responseForMapping } from '../../ui/MotionResponsePicker';
import { PRESETS_CHANGED } from '../../ui/PersonalPresets';
import { ActionMenu } from '../../ui/ActionMenu';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { InlineRename } from '../../ui/InlineRename';
import styles from './MyPresetsSection.module.css';

export function MyPresetsSection() {
  const [presets, setPresets] = useState<PersonalMotionPreset[] | null>(null);
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [pending, setPending] = useState<PersonalMotionPreset | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => void listPersonalMotionPresets()
      .then((items) => { if (active) setPresets(items); })
      .catch(() => { if (active) setError('Could not open presets.'); });
    refresh();
    window.addEventListener(PRESETS_CHANGED, refresh);
    return () => { active = false; window.removeEventListener(PRESETS_CHANGED, refresh); };
  }, []);

  async function rename(id: string, name: string) {
    setRenaming(null);
    try {
      await renamePersonalMotionPreset(id, name);
      window.dispatchEvent(new Event(PRESETS_CHANGED));
    } catch { setError('Could not rename this preset.'); }
  }

  async function remove() {
    if (!pending) return;
    setDeleting(true);
    try {
      await deletePersonalMotionPreset(pending.id);
      window.dispatchEvent(new Event(PRESETS_CHANGED));
      setPending(null);
    } catch { setError('Could not delete this preset.'); }
    finally { setDeleting(false); }
  }

  return (
    <section className={styles.section} aria-labelledby="my-presets-title">
      <div className={styles.heading}><div><span className={styles.eyebrow}>Reusable settings</span><h2 id="my-presets-title">My Presets <small>{presets?.length ?? 0}</small></h2></div><p>Save an effect in Perform or Studio, then reuse it with another movement.</p></div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!presets && !error && <p className={styles.empty}>Opening presets…</p>}
      {presets?.length === 0 && <p className={styles.empty}>No presets yet. Adjust materials in Perform or Studio and select Save current settings.</p>}
      {presets && presets.length > 0 && <ul className={styles.grid}>
        {presets.map((record) => {
          const { name, settings } = record.preset;
          const visual = getVisualMaterial(settings.visual.materialId)?.meta.name ?? settings.visual.materialId;
          const sound = settings.sound ? getSoundMaterial(settings.sound.materialId)?.meta.name ?? settings.sound.materialId : 'Katie sound grid';
          return <li className={styles.card} key={record.id}>
            <div className={styles.art} data-response={responseForMapping(settings.visual.mapping)} aria-hidden="true"><i /><i /><i /></div>
            <div className={styles.cardBody}>
              <div className={styles.cardTitle}>{renaming === record.id ? <InlineRename value={name} label={`New name for ${name}`} onCommit={(value) => void rename(record.id, value)} onCancel={() => setRenaming(null)} /> : <h3>{name}</h3>}<ActionMenu label={`More actions for ${name}`} items={[{ label: 'Rename', onSelect: () => setRenaming(record.id) }, { label: 'Delete', tone: 'danger', onSelect: () => setPending(record) }]} /></div>
              <p>{visual} · {responseForMapping(settings.visual.mapping)}<br />{sound}</p>
              <Button onClick={() => navigate(`/perform?preset=${encodeURIComponent(record.id)}`)}>Use in Perform</Button>
            </div>
          </li>;
        })}
      </ul>}
      <ConfirmDialog open={pending !== null} title={`Delete “${pending?.preset.name ?? ''}”?`} confirmLabel="Delete" tone="danger" busy={deleting} onCancel={() => setPending(null)} onConfirm={() => void remove()}>This removes the reusable settings. Existing compositions stay as they are.</ConfirmDialog>
    </section>
  );
}
