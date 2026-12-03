import { useState } from 'react';
import { href } from '../../app/router';
import { exportPreset, importPresetFile, saveCopyToMyPresets } from '../../library/presetActions';
import { listLibraryPresets, libraryPresetRouteId } from '../../library/presetLibrary';
import { FileFormatError } from '../../signature/serialize';
import { ActionMenu } from '../../ui/ActionMenu';
import { FileButton } from '../../ui/FileButton';
import cardStyles from './LibraryCard.module.css';
import styles from './LibraryScreen.module.css';
import { mappingLabels, mediumName, presetMapping, soundSummary } from './presetDetails';

const PRESET_ACCEPT = '.json,application/json';

/**
 * The Library's built-in Preset Library: starter presets that open in Live Motion, copy into
 * My Presets, or export as files. Also where preset files from other people come in.
 */
export function PresetLibrarySection() {
  const presets = listLibraryPresets();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      setMessage(await action());
    } catch (cause) {
      setError(cause instanceof FileFormatError ? cause.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function importFiles(files: File[]) {
    await run(async () => {
      const names: string[] = [];
      for (const file of files) names.push((await importPresetFile(file)).preset.name);
      return names.length === 1
        ? `Added “${names[0]}” to My Presets.`
        : `Added ${names.length} presets to My Presets.`;
    });
  }

  return (
    <section className={styles.section} aria-labelledby="preset-library-heading">
      <div className={styles.sectionHead}>
        <h2 id="preset-library-heading">Preset Library</h2>
        <span className={styles.count}>{presets.length}</span>
        <span className={styles.presetLibraryImport}>
          <FileButton accept={PRESET_ACCEPT} multiple onFiles={importFiles} disabled={busy}>
            Import preset file
          </FileButton>
        </span>
      </div>
      <p className={styles.sectionEmpty}>
        Starting points for Live Motion. Open one to perform with it, or save a copy to My Presets
        to make it your own.
      </p>
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <ul className={styles.grid} aria-labelledby="preset-library-heading">
        {presets.map(({ id, description, preset }) => (
          <li key={id} className={cardStyles.card} data-library-preset={id}>
            <a
              className={styles.presetLink}
              href={href(`/studio/preset/${encodeURIComponent(libraryPresetRouteId(id))}`)}
            >
              <div
                className={styles.presetThumbnail}
                data-mapping={presetMapping(preset.settings)}
                aria-hidden="true"
              />
              <div className={cardStyles.body}>
                <h3 className={cardStyles.name} title={preset.name}>
                  {preset.name}
                </h3>
                <p className={cardStyles.detail}>{description}</p>
                <p className={cardStyles.detail}>
                  {[mediumName(preset.settings), mappingLabels[presetMapping(preset.settings)]]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p className={cardStyles.detail}>{soundSummary(preset.settings)}</p>
              </div>
            </a>
            <div className={styles.presetCardActions}>
              <ActionMenu
                label={`More actions for ${preset.name}`}
                items={[
                  {
                    label: 'Save to My Presets',
                    onSelect: () =>
                      void run(async () => {
                        const record = await saveCopyToMyPresets(preset);
                        return `Saved “${record.preset.name}” to My Presets.`;
                      }),
                  },
                  { label: 'Export file', onSelect: () => exportPreset(preset) },
                ]}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
