import { useStudioStore } from '../../state/studioStore';
import type { MotionControlState } from './MotionControls';
import { MotionSidebar } from './MotionSidebar';

export function StudioPanel({ motion }: { motion: MotionControlState }) {
  const composition = useStudioStore((s) => s.composition);
  if (!composition) return null;

  const store = useStudioStore.getState;
  return (
    <MotionSidebar
      label="Composition controls"
      motion={motion}
      visual={composition.visual}
      recorded
      onMappingChange={(mapping) => store().setVisualMapping(mapping)}
      onMaterialChange={(id) => store().setMaterial('visual', id)}
      onPropertyChange={(id, value, phase) =>
        store().setProperty('visual', id, value, { key: `visual:${id}`, phase })
      }
      onPresetApply={(visual) => store().applyPresetVisual(visual)}
    />
  );
}
