import type { ReactNode } from 'react';
import type { MaterialSettings } from '../../engine/composition';
import {
  getVisualMaterial,
  listVisualMaterials,
  SIGNATURE_VIEW_ID,
} from '../../materials/registry';
import type { VisualMapping } from '../../materials/types';
import { visualMappingProperties } from '../../materials/visual/lines/properties';
import { MaterialPicker } from '../../ui/MaterialPicker';
import { PropertyPanel } from '../../ui/PropertyPanel';
import { MotionControls, MotionPresetControls, type MotionControlState } from './MotionControls';
import styles from './Studio.module.css';
import { VisualMappingControl } from './VisualMappingControl';

interface MotionSidebarProps {
  label: string;
  motion: MotionControlState;
  visual: MaterialSettings;
  recorded?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onMappingChange: (mapping: VisualMapping) => void;
  onMaterialChange: (id: string) => void;
  onPropertyChange: (id: string, value: number, phase: 'start' | 'change' | 'end') => void;
  onPresetApply: (visual: MaterialSettings) => void;
}

export function MotionSidebar({
  label,
  motion,
  visual,
  recorded,
  disabled,
  children,
  onMappingChange,
  onMaterialChange,
  onPropertyChange,
  onPresetApply,
}: MotionSidebarProps) {
  const signature = visual.materialId === SIGNATURE_VIEW_ID;
  const entries = signature ? [] : listVisualMaterials(visual.mapping);
  const material = entries.find(({ meta }) => meta.id === visual.materialId)?.meta;
  return (
    <aside className={styles.panel} aria-label={label}>
      {children}
      <MotionControls motion={motion} disabled={disabled} recorded={recorded} />
      <section className={styles.section} aria-label="Visual mapping">
        <h2 className={styles.sectionTitle}>Mapping</h2>
        <VisualMappingControl
          value={signature ? 'signature' : visual.mapping}
          existingOnly={visual.materialId === 'grass'}
          onChange={onMappingChange}
        />
        {signature && (
          <PropertyPanel
            label="Signature properties"
            defs={getVisualMaterial(SIGNATURE_VIEW_ID)!.meta.properties}
            values={visual.properties}
            onChange={onPropertyChange}
          />
        )}
      </section>
      {!signature && (
        <div className={styles.section}>
          <MaterialPicker
            kind="Visual"
            options={entries.map(({ meta }) => {
              const unavailable = visual.mapping === 'ripples' && meta.id === 'honey';
              return {
                ...meta,
                disabled: unavailable,
                disabledReason: unavailable ? 'Unavailable with Ripples' : undefined,
              };
            })}
            value={visual.materialId}
            onChange={onMaterialChange}
          />
          {material && (
            <PropertyPanel
              key={material.id}
              defs={visualMappingProperties(material.properties, visual.mapping)}
              values={visual.properties}
              label={`${material.name} visual properties`}
              onChange={onPropertyChange}
            />
          )}
        </div>
      )}
      <MotionPresetControls motion={motion} visual={visual} onVisualChange={onPresetApply} />
    </aside>
  );
}
