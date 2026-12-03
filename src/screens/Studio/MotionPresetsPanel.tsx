import { useEffect, useRef, useState } from 'react';
import {
  listPersonalMotionPresets,
  savePersonalMotionPreset,
  type MotionPresetSettings,
  type PersonalMotionPreset,
} from '../../library/motionPresets';
import { announcePresetsChanged, onPresetsChanged } from '../../library/presetActions';
import {
  libraryIdFromRoute,
  libraryPresetRouteId,
  listLibraryPresets,
} from '../../library/presetLibrary';
import { MAX_NAME_LENGTH } from '../../library/util';
import { Button } from '../../ui/Button';
import dialogStyles from '../../ui/ConfirmDialog.module.css';
import styles from './Studio.module.css';

interface MotionPresetsPanelProps {
  settings: MotionPresetSettings;
  onApply: (settings: MotionPresetSettings) => boolean;
}

export function MotionPresetsPanel({ settings, onApply }: MotionPresetsPanelProps) {
  const [presets, setPresets] = useState<PersonalMotionPreset[]>([]);
  const [name, setName] = useState('');
  const [saveError, setSaveError] = useState('');
  const saveDialog = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const libraryPresets = listLibraryPresets();
  // Library presets are chosen as `library:<id>`, personal ones by their own id.
  const libraryId = libraryIdFromRoute(selectedId);
  const selected = libraryId
    ? libraryPresets.find(({ id }) => id === libraryId)
    : presets.find(({ id }) => id === selectedId);

  useEffect(() => {
    let active = true;
    const load = () =>
      void listPersonalMotionPresets()
        .then((records) => {
          if (active) setPresets(records);
        })
        .catch(() => {
          if (active) setMessage('Could not open your presets.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    load();
    const stop = onPresetsChanged(load);
    return () => {
      active = false;
      stop();
    };
  }, []);

  async function save() {
    setBusy(true);
    try {
      const record = await savePersonalMotionPreset(name, settings);
      setPresets((current) =>
        [...current, record].sort((a, b) => a.preset.name.localeCompare(b.preset.name)),
      );
      setSelectedId(record.id);
      announcePresetsChanged();
      saveDialog.current?.close();
      setMessage(`Saved “${record.preset.name}”.`);
    } catch {
      setSaveError('Could not save this preset.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.section} aria-labelledby="motion-presets-title">
      <h2 id="motion-presets-title" className={styles.sectionTitle}>
        My Presets
      </h2>
      {(presets.length > 0 || libraryPresets.length > 0) && (
        <div className={styles.presetFields}>
          <label htmlFor="saved-motion-preset">Saved preset</label>
          <select
            id="saved-motion-preset"
            value={selectedId}
            disabled={busy}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setMessage('');
            }}
          >
            <option value="">Choose a preset</option>
            {presets.length > 0 && (
              <optgroup label="My Presets">
                {presets.map(({ id, preset }) => (
                  <option key={id} value={id}>
                    {preset.name}
                  </option>
                ))}
              </optgroup>
            )}
            {libraryPresets.length > 0 && (
              <optgroup label="Preset Library">
                {libraryPresets.map(({ id, preset }) => (
                  <option key={id} value={libraryPresetRouteId(id)}>
                    {preset.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <Button
            disabled={!selected || busy}
            onClick={() => {
              if (!selected) return;
              setMessage(
                onApply(selected.preset.settings)
                  ? `Applied “${selected.preset.name}”.`
                  : 'The visual medium for this preset is unavailable.',
              );
            }}
          >
            Apply
          </Button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <Button
        disabled={loading}
        onClick={() => {
          setName('');
          setSaveError('');
          saveDialog.current?.showModal();
        }}
      >
        Save New Preset
      </Button>
      <dialog
        ref={saveDialog}
        className={dialogStyles.dialog}
        aria-labelledby="save-motion-preset-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="save-motion-preset-title" className={dialogStyles.title}>
          Save Preset
        </h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !busy) void save();
          }}
        >
          <div className={styles.presetFields}>
            <label htmlFor="motion-preset-name">Preset name</label>
            <input
              id="motion-preset-name"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              readOnly={busy}
              onChange={(event) => setName(event.target.value)}
            />
            {saveError && <p role="alert">{saveError}</p>}
          </div>
          <div className={dialogStyles.buttons}>
            <Button disabled={busy} onClick={() => saveDialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!name.trim() || busy}>
              Save
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
