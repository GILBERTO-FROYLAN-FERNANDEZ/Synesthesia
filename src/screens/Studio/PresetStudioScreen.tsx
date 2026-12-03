import { useEffect, useState } from 'react';
import { href } from '../../app/router';
import { getPersonalMotionPreset, type MotionPreset } from '../../library/motionPresets';
import { getLibraryPreset, libraryIdFromRoute } from '../../library/presetLibrary';
import { getVisualMaterial } from '../../materials/registry';
import { LiveStudioScreen } from './LiveStudioScreen';

export function PresetStudioScreen({ presetId }: { presetId: string }) {
  const [preset, setPreset] = useState<MotionPreset>();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    // `library:<id>` opens a built-in Preset Library preset; anything else is personal.
    const libraryId = libraryIdFromRoute(presetId);
    const lookup = libraryId
      ? Promise.resolve(getLibraryPreset(libraryId))
      : getPersonalMotionPreset(presetId);
    void lookup
      .then((record) => {
        if (!active) return;
        if (!record) setError('This preset could not be found.');
        else if (!getVisualMaterial(record.preset.settings.visual.materialId))
          setError('The visual medium for this preset is unavailable.');
        else setPreset(record.preset);
      })
      .catch(() => {
        if (active) setError('Could not open this preset.');
      });
    return () => {
      active = false;
    };
  }, [presetId]);

  if (preset) return <LiveStudioScreen preset={preset} />;
  if (!error) return <p role="status">Opening preset…</p>;
  return (
    <section>
      <p role="alert">{error}</p>
      <a href={href('/')}>Back to Library</a>
    </section>
  );
}
