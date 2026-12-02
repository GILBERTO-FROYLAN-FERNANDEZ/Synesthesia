import { useEffect, useState } from 'react';
import { getSignature, listSignatureMeta } from '../../library/signatures';
import type { SignatureMeta } from '../../library/types';
import type { KineticSignature } from '../../signature/types';
import styles from './Studio.module.css';

interface Props {
  recording: KineticSignature | null;
  onChange: (recording: KineticSignature | null) => void;
}

export function PresetMotionSource({ recording, onChange }: Props) {
  const [saved, setSaved] = useState<SignatureMeta[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void listSignatureMeta()
      .then((records) => {
        if (active) setSaved(records);
      })
      .catch(() => {
        if (active) setError('Could not list saved recordings.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function choose(id: string) {
    setBusy(true);
    setError('');
    try {
      const signature = await getSignature(id);
      if (!signature) throw new Error('Recording not found');
      onChange(signature);
    } catch {
      setError('Could not open that recorded motion.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.motionSource}>
      <div className={styles.presetFields}>
        <label htmlFor="preset-motion-source">Motion source</label>
        <select
          id="preset-motion-source"
          value={recording?.id ?? ''}
          disabled={busy}
          onChange={(event) => {
            const id = event.target.value;
            if (id) void choose(id);
            else {
              setError('');
              onChange(null);
            }
          }}
        >
          <option value="">Live camera</option>
          {saved.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
