import { useRef, useState } from 'react';
import type { MaterialSettings } from '../../engine/composition';
import type { MotionPresetSettings } from '../../library/motionPresets';
import { getVisualMaterial } from '../../materials/registry';
import { Slider } from '../../ui/Slider';
import { floorFromSensitivity, formatSensitivity } from '../Prepare/sensitivity';
import { MotionPresetsPanel } from './MotionPresetsPanel';
import { SoundGridPanel } from './SoundGrid/SoundGridPanel';
import { useSoundGrid } from './SoundGrid/useSoundGrid';

export function useMotionControls(initial?: MotionPresetSettings) {
  const [sensitivity, setSensitivity] = useState(initial?.sensitivity ?? 0.5);
  const noiseFloor = useRef(floorFromSensitivity(sensitivity));
  const grid = useSoundGrid(initial?.soundGrid);

  function setMotionSensitivity(value: number) {
    noiseFloor.current = floorFromSensitivity(value);
    setSensitivity(value);
  }

  return { grid, sensitivity, noiseFloor, setMotionSensitivity };
}

export type MotionControlState = ReturnType<typeof useMotionControls>;

export function MotionControls({
  motion,
  recorded = false,
  disabled = false,
}: {
  motion: MotionControlState;
  recorded?: boolean;
  disabled?: boolean;
}) {
  return (
    <>
      <Slider
        label="Sensitivity"
        value={motion.sensitivity}
        baseline={0.5}
        format={formatSensitivity}
        showValue
        description={
          recorded
            ? 'Higher keeps more of the smaller movements in this recording.'
            : 'Higher picks up smaller, slower movements.'
        }
        disabled={disabled}
        onChange={motion.setMotionSensitivity}
      />
      <SoundGridPanel grid={motion.grid} disabled={disabled} recorded={recorded} />
    </>
  );
}

export function MotionPresetControls({
  motion,
  visual,
  onVisualChange,
}: {
  motion: MotionControlState;
  visual: MaterialSettings;
  onVisualChange: (visual: MaterialSettings) => void;
}) {
  return (
    <MotionPresetsPanel
      settings={{ visual, soundGrid: motion.grid.settings, sensitivity: motion.sensitivity }}
      onApply={(settings) => {
        if (!getVisualMaterial(settings.visual.materialId)) return false;
        onVisualChange(settings.visual);
        motion.grid.setSettings(settings.soundGrid);
        motion.setMotionSensitivity(settings.sensitivity);
        return true;
      }}
    />
  );
}
