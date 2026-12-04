/*
Issues to resolve:
- Should we automatically save every signature, or should we prompt the user to save it? Before or after viewing it?
- Still need to add another button to specify optional length of recording, and automatically stop recording after that length.
- Can we create a smaller popup window for the results of the recording screen so we don't have to redirect?
- Please move to decisions once we've decided.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { navigate } from '../../app/router';
import { saveSignature } from '../../library';
import { useLibraryStore } from '../../state/libraryStore';
import { buildLiveKineticSignature, type LiveCaptureDetails } from './liveSignature';
import type { LiveRecordingFrame, LiveRecordingInput } from './liveRecordingTypes';

type RecordingStatus = 'idle' | 'starting' | 'recording' | 'paused' | 'building';

export function Record({ capture }: { capture: LiveRecordingInput }) {
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [startTimer, setStartTimer] = useState<number>(-1);
  const [lengthLimit, setLengthLimit] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);
  const framesRef = useRef<LiveRecordingFrame[]>([]);
  const detailsRef = useRef<LiveCaptureDetails | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const collectFrame = useCallback((input: LiveRecordingFrame) => {
    framesRef.current.push({
      ...input,
      frame: {
        ...input.frame,
        field: input.frame.field.slice(),
        features: { ...input.frame.features },
        normalized: { ...input.frame.normalized },
      },
    });
  }, []);

  useEffect(
    () => () => {
      unsubscribeRef.current?.();
      capture.onRecordingStateChange(false);
    },
    [capture],
  );

  const handleStart = () => {
    setError(null);
    const video = capture.getVideoElement();
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setError('The live camera is not ready to record.');
      return;
    }

    const noiseFloor = capture.getNoiseFloor();
    if (!Number.isFinite(noiseFloor) || noiseFloor < 0) {
      setError('The current sensitivity value is invalid.');
      return;
    }
    const track = capture.getVideoTrack();
    detailsRef.current = {
      width: video.videoWidth,
      height: video.videoHeight,
      nativeFps: track?.getSettings().frameRate ?? null,
      noiseFloor,
    };
    framesRef.current = [];

    try {
      unsubscribeRef.current = capture.subscribeFrames(collectFrame);
    } catch (cause) {
      detailsRef.current = null;
      setError(cause instanceof Error ? cause.message : 'Could not start recording.');
      return;
    }
    capture.onRecordingStateChange(true);
    setStatus('recording');
  };

  const handlePauseOrResume = () => {
    if (status === 'recording') {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      setStatus('paused');
      return;
    }
    if (status === 'paused') {
      try {
        unsubscribeRef.current = capture.subscribeFrames(collectFrame);
        setStatus('recording');
      } catch (cause) {
        unsubscribeRef.current = null;
        capture.onRecordingStateChange(false);
        detailsRef.current = null;
        setStatus('idle');
        setError(cause instanceof Error ? cause.message : 'Could not resume recording.');
      }
    }
  };

  const handleStop = async () => {
    if (status !== 'recording' && status !== 'paused') return;
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    capture.onRecordingStateChange(false);
    setStatus('building');
    setError(null);

    try {
      if (!detailsRef.current) throw new Error('Recording details are unavailable.');
      const signature = await buildLiveKineticSignature(framesRef.current, detailsRef.current);
      const meta = await saveSignature(signature);
      console.log('KineticSignature', signature);
      void useLibraryStore.getState().refresh();
      navigate(`/signature/${encodeURIComponent(meta.id)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not build the kinetic signature.');
    } finally {
      framesRef.current = [];
      detailsRef.current = null;
      setStatus('idle');
    }
  };

  switch (status) {
    case 'idle':
      return (
      <>
        <button type="button" onClick={handleStart}>
          Start Recording
        </button>
        <div>
          <p>Start Timer (optional): &nbsp;</p>
          <select>
            <option value="-1">Start immediately</option>
            <option value="3">3 seconds</option>
            <option value="5">5 seconds</option>
            <option value="10">10 seconds</option>
          </select>
        </div>
        <div>
          <p>Recording Length Limit (optional): &nbsp;</p>
          <select>
            <option value="-1">No limit</option>
            <option value="10">10 seconds</option>
            <option value="30">30 seconds</option>
            <option value="60">1 minute</option>
          </select>
        </div>
        
        {error ? <p role="alert">{error}</p> : null}
      </>
    );
    case 'starting':
      return <p role="status">Starting recording…</p>;
    case 'building':
      return <p role="status">Building signature…</p>;
    case 'recording':
    case 'paused':
      return (
        <>
          <div>
            <button type="button" onClick={handlePauseOrResume}>
              {status === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button type="button" onClick={() => void handleStop()}>
              Stop
            </button>
          </div>
          {error ? <p role="alert">{error}</p> : null}
        </>
      );
    
    default:
      throw new Error(`Unexpected recording status: ${status}`);
  }
};

export default Record;
