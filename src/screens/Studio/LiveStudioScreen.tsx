import { mappingForVisual } from '../../materials/visual/movement';
import { valuesAfterMaterialSwitch } from '../../engine/propertyModel';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { navigate } from '../../app/router';
import {
  DEFAULT_RENDER_SETTINGS,
  defaultTimeline,
  type Composition,
} from '../../engine/composition';
import { createComposition } from '../../engine/compositionFactory';
import { baselineValues } from '../../materials/properties';
import {
  DEFAULT_SOUND_ID,
  SIGNATURE_VIEW_ID,
  getSoundMaterial,
  getVisualMaterial,
  listSoundMaterials,
  listVisualMaterials,
  visualIdForMapping,
} from '../../materials/registry';
import { createLiveSampler, trackLiveVideo } from '../../signature/live';
import { FALLBACK_QUALITY } from '../../studio/quality';
import { StudioRuntime, type PictureProblem, type SoundProblem } from '../../studio/runtime';
import { Button } from '../../ui/Button';
import { MaterialPicker } from '../../ui/MaterialPicker';
import { PropertyPanel } from '../../ui/PropertyPanel';
import { VisualMappingControl } from './VisualMappingControl';
import { visualMappingProperties } from '../../materials/visual/lines/properties';
import { Slider } from '../../ui/Slider';
import { floorFromSensitivity, formatSensitivity } from '../Prepare/sensitivity';
import styles from './Studio.module.css';
import gridStyles from './SoundGrid/SoundGrid.module.css';
import { SoundGridCamera } from './SoundGrid/SoundGridCamera';
import { SoundGridPanel } from './SoundGrid/SoundGridPanel';
import { useSoundGrid } from './SoundGrid/useSoundGrid';
import { MotionPresetsPanel } from './MotionPresetsPanel';
import { PresetMotionSource } from './PresetMotionSource';
import type { MotionPreset } from '../../library/motionPresets';
import type { KineticSignature } from '../../signature/types';

function initialComposition(): Composition {
  const composition = createComposition({
    id: 'live',
    now: new Date().toISOString(),
    name: 'Live Motion',
    signature: { id: 'live', contentHash: '', name: 'Webcam', preferredSpeed: 1 },
    seed: 0,
    visual: getVisualMaterial(SIGNATURE_VIEW_ID)!.meta,
    sound: getSoundMaterial(DEFAULT_SOUND_ID)!.meta,
    render: DEFAULT_RENDER_SETTINGS,
  });
  return { ...composition, mute: { ...composition.mute, sound: true } };
}

export function LiveStudioScreen({ preset }: { preset?: MotionPreset } = {}) {
  const [composition, setComposition] = useState(() => {
    const initial = initialComposition();
    return preset ? { ...initial, visual: preset.settings.visual } : initial;
  });
  const [sensitivity, setSensitivity] = useState(preset?.settings.sensitivity ?? 0.5);
  const noiseFloor = useRef(floorFromSensitivity(sensitivity));
  const [recording, setRecording] = useState<KineticSignature | null>(null);
  const [playing, setPlaying] = useState(false);
  const recordedTimeline = useMemo(
    () => (recording ? { ...defaultTimeline(recording.preferredSpeed), tailSec: 0 } : null),
    [recording],
  );
  const runtimeComposition = useMemo(
    () => (recordedTimeline ? { ...composition, timeline: recordedTimeline } : composition),
    [composition, recordedTimeline],
  );
  const getRuntimeComposition = useEffectEvent(() => runtimeComposition);
  const [status, setStatus] = useState('Opening the camera…');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [picture, setPicture] = useState<PictureProblem | null>(null);
  const [sound, setSound] = useState<SoundProblem | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const runtimeRef = useRef<StudioRuntime | null>(null);
  const grid = useSoundGrid(preset?.settings.soundGrid);
  const gridEngine = grid.engine;

  useEffect(() => {
    const host = hostRef.current;
    const video = videoRef.current;
    if (!host || (!recording && !video)) return;

    const source = createLiveSampler();
    const runtime = new StudioRuntime({
      host,
      ...(recording
        ? { signature: recording, playbackNoiseFloor: () => noiseFloor.current }
        : { liveSampler: source.sampler }),
      composition: getRuntimeComposition(),
      quality: FALLBACK_QUALITY,
      loop: recording !== null,
      sound: recording ? false : undefined,
      events: {
        transport(state) {
          if (recording) setPlaying(state.playing);
        },
        motion: recording ? (frame) => gridEngine.update(frame) : undefined,
        timeline() {},
        picture: setPicture,
        sound: setSound,
      },
    });
    runtimeRef.current = runtime;
    runtime.play();
    let cancelled = false;
    let stream: MediaStream | undefined;
    let stopTracking: (() => void) | undefined;

    function fail(message: string) {
      if (cancelled) return;
      stopTracking?.();
      stream?.getTracks().forEach((track) => track.stop());
      runtime.pause();
      setCameraError(message);
    }

    async function startCamera(preview: HTMLVideoElement) {
      if (cancelled) return;
      try {
        const camera = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (cancelled) {
          camera.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = camera;
        for (const track of camera.getVideoTracks()) {
          track.onended = () => fail('The camera disconnected.');
        }
        preview.srcObject = camera;
        await preview.play();
      } catch {
        fail('Could not open the camera. Check your browser permissions.');
        return;
      }
      if (cancelled) return;
      setStatus('Starting motion tracking…');
      try {
        let receivedMotion = false;
        stopTracking = trackLiveVideo(
          preview,
          () => noiseFloor.current,
          (frame, onset) => {
            source.update(frame, runtime.position, onset);
            gridEngine.update(frame);
            if (!receivedMotion) {
              receivedMotion = true;
              setStatus('Live');
            }
          },
          () => fail('Motion tracking stopped. Return to Prepare to try again.'),
        );
      } catch {
        fail('This browser could not start live motion tracking.');
      }
    }

    if (!recording && video) queueMicrotask(() => void startCamera(video));
    return () => {
      cancelled = true;
      stopTracking?.();
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
      runtimeRef.current = null;
      runtime.dispose();
    };
  }, [recording, gridEngine]);

  useEffect(() => {
    runtimeRef.current?.setComposition(runtimeComposition);
  }, [runtimeComposition]);

  function updateSensitivity(value: number) {
    noiseFloor.current = floorFromSensitivity(value);
    setSensitivity(value);
  }

  return (
    <section className={`${styles.studio} ${styles.liveStudio}`} aria-labelledby="live-title">
      <div className={`${styles.grid} ${styles.liveGrid}`}>
        <header className={styles.header}>
          <h1 id="live-title">{preset?.name ?? 'Live Motion'}</h1>
          <p role="status">{recording ? 'Recorded motion' : cameraError ? 'Offline' : status}</p>
          {recording && (
            <Button onClick={() => runtimeRef.current?.togglePlay()}>
              {playing ? 'Pause' : 'Play'}
            </Button>
          )}
          <Button onClick={() => navigate(preset ? '/' : '/prepare')}>
            {preset ? 'Back to Library' : 'Back to Prepare'}
          </Button>
        </header>
        <div className={styles.stage}>
          <div ref={hostRef} className={styles.canvasHost} />
          {!recording && (
            <video
              ref={videoRef}
              muted
              playsInline
              className={`${styles.liveCamera} ${grid.shown ? gridStyles.previewBehindGrid : ''}`}
              aria-label="Webcam preview"
            />
          )}
          {grid.shown ? (
            <SoundGridCamera
              engine={gridEngine}
              source={videoRef}
              showCamera={!recording && grid.showCamera}
            />
          ) : null}
          {cameraError || picture ? (
            <p className={styles.pictureProblem} role="alert">
              {cameraError ?? 'Could not show this visual. Try choosing another material.'}
            </p>
          ) : null}
        </div>
        <aside
          className={styles.panel}
          aria-label={recording ? 'Recorded motion controls' : 'Live controls'}
        >
          {preset && (
            <PresetMotionSource
              recording={recording}
              onChange={(next) => {
                if (next === recording) return;
                setCameraError(null);
                setPicture(null);
                setStatus('Opening the camera…');
                setRecording(next);
              }}
            />
          )}
          <Slider
            label="Sensitivity"
            value={sensitivity}
            baseline={0.5}
            format={formatSensitivity}
            showValue
            description={
              recording
                ? 'Higher keeps more of the smaller movements in this recording.'
                : 'Higher picks up smaller, slower movements.'
            }
            disabled={cameraError !== null}
            onChange={updateSensitivity}
          />
          {/* Live Motion's sound is the sound grid; the sound materials stay muted here. */}
          <SoundGridPanel
            grid={grid}
            disabled={cameraError !== null}
            recorded={recording !== null}
          />
          {sound && !composition.mute.sound ? <p role="status">Sound is unavailable.</p> : null}
          <section className={styles.section} aria-label="Visual mapping">
            <h2 className={styles.sectionTitle}>Mapping</h2>
            <VisualMappingControl
              value={
                composition.visual.materialId === 'signature'
                  ? 'signature'
                  : composition.visual.mapping
              }
              existingOnly={composition.visual.materialId === 'grass'}
              onChange={(mapping) =>
                setComposition((current) => ({
                  ...current,
                  visual: {
                    ...current.visual,
                    mapping,
                    ...(() => {
                      const id = visualIdForMapping(current.visual.materialId, mapping);
                      const meta = getVisualMaterial(id)!.meta;
                      return id !== current.visual.materialId
                        ? {
                            materialId: id,
                            materialVersion: meta.version,
                            properties: valuesAfterMaterialSwitch(
                              current.visual.properties,
                              meta.properties,
                            ),
                          }
                        : {};
                    })(),
                  },
                }))
              }
            />
            {composition.visual.materialId === 'signature' && (
              <PropertyPanel
                label="Signature properties"
                defs={getVisualMaterial(SIGNATURE_VIEW_ID)!.meta.properties}
                values={composition.visual.properties}
                onChange={(id, value) =>
                  setComposition((current) => ({
                    ...current,
                    visual: {
                      ...current.visual,
                      properties: { ...current.visual.properties, [id]: value },
                    },
                  }))
                }
              />
            )}
          </section>
          {(['visual', 'sound'] as const).map((kind) => {
            if (kind === 'visual' && composition.visual.materialId === 'signature') return null;
            const entries =
              kind === 'visual'
                ? listVisualMaterials(composition.visual.mapping)
                : listSoundMaterials();
            const field = composition[kind];
            const material = entries.find(({ meta }) => meta.id === field.materialId)?.meta;
            const label = kind === 'visual' ? 'Visual' : 'Sound';
            if (kind === 'sound') return null; // Sound comes from the sound grid.
            return (
              <div className={styles.section} key={kind}>
                <MaterialPicker
                  kind={label}
                  options={entries.map(({ meta }) => ({
                    ...meta,
                    disabled:
                      kind === 'visual' &&
                      composition.visual.mapping === 'ripples' &&
                      meta.id === 'honey',
                    disabledReason:
                      kind === 'visual' &&
                      composition.visual.mapping === 'ripples' &&
                      meta.id === 'honey'
                        ? 'Unavailable with Ripples'
                        : undefined,
                  }))}
                  value={field.materialId}
                  onChange={(id) => {
                    const next = entries.find(({ meta }) => meta.id === id)?.meta;
                    if (!next) return;
                    setComposition((current) => ({
                      ...current,
                      [kind]: {
                        ...current[kind],
                        materialId: next.id,
                        materialVersion: next.version,
                        ...(kind === 'visual'
                          ? { mapping: mappingForVisual(next.id, current.visual.mapping) }
                          : {}),
                        properties: {
                          ...(kind === 'visual' &&
                          (current.visual.mapping === 'lines' ||
                            current.visual.mapping === 'sampled-displacement' ||
                            current.visual.mapping === 'ripples')
                            ? valuesAfterMaterialSwitch(
                                current.visual.properties,
                                visualMappingProperties(next.properties, current.visual.mapping),
                              )
                            : baselineValues(next.properties)),
                          ...(kind === 'visual' &&
                          (current.visual.mapping === 'lines' ||
                            current.visual.mapping === 'sampled-displacement' ||
                            current.visual.mapping === 'ripples')
                            ? { size: current.visual.properties.size ?? 0.5 }
                            : {}),
                        },
                      },
                    }));
                  }}
                />
                {material ? (
                  <PropertyPanel
                    key={material.id}
                    defs={
                      kind === 'visual'
                        ? visualMappingProperties(material.properties, composition.visual.mapping)
                        : material.properties
                    }
                    values={field.properties}
                    label={`${material.name} ${kind} properties`}
                    onChange={(id, value) =>
                      setComposition((current) => ({
                        ...current,
                        [kind]: {
                          ...current[kind],
                          properties: { ...current[kind].properties, [id]: value },
                        },
                      }))
                    }
                  />
                ) : null}
              </div>
            );
          })}
          <MotionPresetsPanel
            settings={{ visual: composition.visual, soundGrid: grid.settings, sensitivity }}
            onApply={(settings) => {
              if (!getVisualMaterial(settings.visual.materialId)) return false;
              setComposition((current) => ({ ...current, visual: settings.visual }));
              grid.setSettings(settings.soundGrid);
              updateSensitivity(settings.sensitivity);
              return true;
            }}
          />
        </aside>
      </div>
    </section>
  );
}
