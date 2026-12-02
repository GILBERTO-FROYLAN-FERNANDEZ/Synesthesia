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
  listVisualMaterials,
  visualIdForMapping,
} from '../../materials/registry';
import { createLiveSampler, trackLiveVideo } from '../../signature/live';
import { FALLBACK_QUALITY } from '../../studio/quality';
import { StudioRuntime, type PictureProblem } from '../../studio/runtime';
import { Button } from '../../ui/Button';
import { visualMappingProperties } from '../../materials/visual/lines/properties';
import styles from './Studio.module.css';
import gridStyles from './SoundGrid/SoundGrid.module.css';
import { SoundGridCamera } from './SoundGrid/SoundGridCamera';
import { useMotionControls } from './MotionControls';
import { MotionSidebar } from './MotionSidebar';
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
  const motion = useMotionControls(preset?.settings);
  const { grid, noiseFloor } = motion;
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
  const hostRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const runtimeRef = useRef<StudioRuntime | null>(null);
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
      sound: false,
      events: {
        transport(state) {
          if (recording) setPlaying(state.playing);
        },
        motion: recording ? (frame) => gridEngine.update(frame) : undefined,
        timeline() {},
        picture: setPicture,
        sound() {},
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
  }, [recording, gridEngine, noiseFloor]);

  useEffect(() => {
    runtimeRef.current?.setComposition(runtimeComposition);
  }, [runtimeComposition]);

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
        <MotionSidebar
          label={recording ? 'Recorded motion controls' : 'Live controls'}
          motion={motion}
          visual={composition.visual}
          disabled={cameraError !== null}
          recorded={recording !== null}
          onMappingChange={(mapping) =>
            setComposition((current) => {
              const visual = current.visual;
              const id = visualIdForMapping(visual.materialId, mapping);
              const meta = getVisualMaterial(id)!.meta;
              return {
                ...current,
                visual:
                  id === visual.materialId
                    ? { ...visual, mapping }
                    : {
                        mapping,
                        materialId: id,
                        materialVersion: meta.version,
                        properties: valuesAfterMaterialSwitch(visual.properties, meta.properties),
                      },
              };
            })
          }
          onMaterialChange={(id) =>
            setComposition((current) => {
              const previous = current.visual;
              const next = listVisualMaterials(previous.mapping).find(
                ({ meta }) => meta.id === id,
              )?.meta;
              if (!next) return current;
              const keepsSize =
                previous.mapping === 'lines' ||
                previous.mapping === 'sampled-displacement' ||
                previous.mapping === 'ripples';
              return {
                ...current,
                visual: {
                  materialId: next.id,
                  materialVersion: next.version,
                  mapping: mappingForVisual(next.id, previous.mapping),
                  properties: keepsSize
                    ? {
                        ...valuesAfterMaterialSwitch(
                          previous.properties,
                          visualMappingProperties(next.properties, previous.mapping),
                        ),
                        size: previous.properties.size ?? 0.5,
                      }
                    : baselineValues(next.properties),
                },
              };
            })
          }
          onPropertyChange={(id, value) =>
            setComposition((current) => ({
              ...current,
              visual: {
                ...current.visual,
                properties: { ...current.visual.properties, [id]: value },
              },
            }))
          }
          onPresetApply={(visual) => setComposition((current) => ({ ...current, visual }))}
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
        </MotionSidebar>
      </div>
    </section>
  );
}
