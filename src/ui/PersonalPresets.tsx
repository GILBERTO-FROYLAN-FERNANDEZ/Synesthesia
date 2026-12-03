import { useEffect, useRef, useState } from 'react';
import {
  listPersonalMotionPresets,
  savePersonalMotionPreset,
  type MotionPresetSettings,
  type PersonalMotionPreset,
} from '../library/motionPresets';
import { builtInPresets } from '../library/presetFiles';
import { MAX_NAME_LENGTH } from '../library/util';
import { Button } from './Button';
import styles from './PersonalPresets.module.css';

export const PRESETS_CHANGED = 'synesthesia-presets-changed';

interface Props {
  settings: MotionPresetSettings;
  onApply: (settings: MotionPresetSettings) => Promise<string | void> | string | void;
  disabled?: boolean;
  initialSelectedId?: string;
}

export function PersonalPresets({
  settings,
  onApply,
  disabled = false,
  initialSelectedId = '',
}: Props) {
  const [presets, setPresets] = useState<PersonalMotionPreset[]>([]);
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void listPersonalMotionPresets()
        .then((items) => {
          if (active) setPresets(items);
        })
        .catch(() => {
          if (active) setMessage('Could not open your presets.');
        });
    };
    refresh();
    window.addEventListener(PRESETS_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(PRESETS_CHANGED, refresh);
    };
  }, []);

  const selected = [...presets, ...builtInPresets].find((item) => item.id === selectedId);

  async function save() {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const record = await savePersonalMotionPreset(name, settings);
      setSelectedId(record.id);
      setMessage(`Saved “${record.preset.name}”.`);
      dialog.current?.close();
      window.dispatchEvent(new Event(PRESETS_CHANGED));
    } catch {
      setMessage('Could not save this preset.');
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const note = await onApply(selected.preset.settings);
      setMessage(note || `Applied “${selected.preset.name}”.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not apply this preset.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.panel} aria-label="My Presets">
      <div className={styles.heading}>
        <span>Presets</span>
        <small>Reuse settings with another movement</small>
      </div>
      <div className={styles.actions}>
        <select
          aria-label="Saved preset"
          value={selectedId}
          disabled={disabled || busy}
          onChange={(event) => {
            setSelectedId(event.target.value);
            setMessage('');
          }}
        >
          <option value="">Choose a preset</option>
          <optgroup label="Built-in">
            {builtInPresets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.preset.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="My Presets">
            {presets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.preset.name}
              </option>
            ))}
          </optgroup>
        </select>
        <Button onClick={() => void apply()} disabled={!selected || disabled || busy}>
          Apply
        </Button>
      </div>
      <Button
        onClick={() => {
          setName('');
          setMessage('');
          dialog.current?.showModal();
        }}
        disabled={disabled || busy}
      >
        Save current settings
      </Button>
      {selected?.preset.settings.soundGrid && !selected.preset.settings.sound && (
        <small className={styles.note}>
          Katie grid preset: visual and sensitivity apply here. Its sound grid settings remain
          saved.
        </small>
      )}
      {message && (
        <p role="status" className={styles.message}>
          {message}
        </p>
      )}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="preset-dialog-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <h2 id="preset-dialog-title">Save preset</h2>
          <p>
            Save these effect settings for another performance or composition. No movement recording
            is included.
          </p>
          <label>
            Preset name
            <input
              autoFocus
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className={styles.dialogActions}>
            <Button onClick={() => dialog.current?.close()} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!name.trim() || busy}>
              Save preset
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
