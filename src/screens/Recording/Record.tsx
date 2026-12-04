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
  const [countdown, setCountdown] = useState<number | null>(null);
  const [remainingLength, setRemainingLength] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const framesRef = useRef<LiveRecordingFrame[]>([]);
  const detailsRef = useRef<LiveCaptureDetails | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const startTimerRef = useRef<number | null>(null);
  const lengthTimerRef = useRef<number | null>(null);
  const tickStartRef = useRef<number | null>(null);
  const partialMsRef = useRef<number>(0);
  const stopRef = useRef<(() => Promise<void>) | null>(null);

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

  const clearTimers = useCallback(() => {
    if (startTimerRef.current !== null) {
      window.clearInterval(startTimerRef.current);
      startTimerRef.current = null;
    }
    if (lengthTimerRef.current !== null) {
      window.clearInterval(lengthTimerRef.current);
      lengthTimerRef.current = null;
    }
    tickStartRef.current = null;
    partialMsRef.current = 0;
  }, []);

  const startRecordingNow = useCallback(() => {
    const video = capture.getVideoElement();
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setError('The live camera is not ready to record.');
      setStatus('idle');
      return;
    }

    const noiseFloor = capture.getNoiseFloor();
    if (!Number.isFinite(noiseFloor) || noiseFloor < 0) {
      setError('The current sensitivity value is invalid.');
      setStatus('idle');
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
      setStatus('idle');
      return;
    }
    capture.onRecordingStateChange(true);
    partialMsRef.current = 0;
    tickStartRef.current = lengthLimit > 0 ? Date.now() : null;
    setRemainingLength(lengthLimit > 0 ? lengthLimit : null);
    setStatus('recording');
  }, [capture, collectFrame, lengthLimit]);

  useEffect(
    () => () => {
      clearTimers();
      unsubscribeRef.current?.();
      capture.onRecordingStateChange(false);
    },
    [capture, clearTimers],
  );

  useEffect(() => {
    if (status !== 'starting') {
      if (startTimerRef.current !== null) {
        window.clearInterval(startTimerRef.current);
        startTimerRef.current = null;
      }
      setCountdown(null);
      return;
    }

    let current = startTimer;
    setCountdown(current);
    startTimerRef.current = window.setInterval(() => {
      if (current > 1) {
        current -= 1;
        setCountdown(current);
      } else {
        if (startTimerRef.current !== null) {
          window.clearInterval(startTimerRef.current);
          startTimerRef.current = null;
        }
        setCountdown(null);
        startRecordingNow();
      }
    }, 1000);

    return () => {
      if (startTimerRef.current !== null) {
        window.clearInterval(startTimerRef.current);
        startTimerRef.current = null;
      }
    };
  }, [status, startTimer, startRecordingNow]);

  useEffect(() => {
    if (status !== 'recording' || remainingLength === null) {
      if (lengthTimerRef.current !== null) {
        window.clearInterval(lengthTimerRef.current);
        lengthTimerRef.current = null;
      }
      return;
    }

    if (remainingLength <= 0) {
      void stopRef.current?.();
      return;
    }

    if (tickStartRef.current === null) {
      tickStartRef.current = Date.now();
    }

    lengthTimerRef.current = window.setInterval(() => {
      if (tickStartRef.current === null) return;
      const now = Date.now();
      const totalMs = partialMsRef.current + (now - tickStartRef.current);
      tickStartRef.current = now;
      if (totalMs >= 1000) {
        const wholeSeconds = Math.floor(totalMs / 1000);
        partialMsRef.current = totalMs - wholeSeconds * 1000;
        setRemainingLength((prev) => (prev === null ? null : Math.max(0, prev - wholeSeconds)));
      } else {
        partialMsRef.current = totalMs;
      }
    }, 100);

    return () => {
      if (lengthTimerRef.current !== null) {
        window.clearInterval(lengthTimerRef.current);
        lengthTimerRef.current = null;
      }
    };
  }, [status, remainingLength]);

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

    if (startTimer > 0) {
      setStatus('starting');
      return;
    }

    startRecordingNow();
  };

  const handleCancelStart = () => {
    if (startTimerRef.current !== null) {
      window.clearInterval(startTimerRef.current);
      startTimerRef.current = null;
    }
    setCountdown(null);
    setStatus('idle');
  };

  const handlePauseOrResume = () => {
    if (status === 'recording') {
      if (tickStartRef.current !== null) {
        partialMsRef.current += Date.now() - tickStartRef.current;
        tickStartRef.current = null;
      }
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      setStatus('paused');
      return;
    }
    if (status === 'paused') {
      try {
        unsubscribeRef.current = capture.subscribeFrames(collectFrame);
        tickStartRef.current = remainingLength !== null ? Date.now() : null;
        setStatus('recording');
      } catch (cause) {
        unsubscribeRef.current = null;
        capture.onRecordingStateChange(false);
        detailsRef.current = null;
        setRemainingLength(null);
        partialMsRef.current = 0;
        setStatus('idle');
        setError(cause instanceof Error ? cause.message : 'Could not resume recording.');
      }
    }
  };

  const handleStop = async () => {
    if (status !== 'recording' && status !== 'paused') return;
    if (lengthTimerRef.current !== null) {
      window.clearInterval(lengthTimerRef.current);
      lengthTimerRef.current = null;
    }
    tickStartRef.current = null;
    partialMsRef.current = 0;
    setRemainingLength(null);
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

  stopRef.current = handleStop;

  switch (status) {
    case 'idle':
      return (
      <>
        <button type="button" onClick={handleStart}>
          Start Recording
        </button>
        <div>
          <p>Start Timer (optional): &nbsp;</p>
          <select value={startTimer} onChange={(e) => setStartTimer(Number(e.target.value))}>
            <option value="-1">Start immediately</option>
            <option value="3">3 seconds</option>
            <option value="5">5 seconds</option>
            <option value="10">10 seconds</option>
          </select>
        </div>
        <div>
          <p>Recording Length Limit (optional): &nbsp;</p>
          <select value={lengthLimit} onChange={(e) => setLengthLimit(Number(e.target.value))}>
            <option value="-1">No limit</option>
            <option value="3">3 seconds</option>
            <option value="10">10 seconds</option>
            <option value="30">30 seconds</option>
            <option value="60">1 minute</option>
          </select>
        </div>

        {error ? <p role="alert">{error}</p> : null}
      </>
    );
    case 'starting':
      return (
        <>
          <p role="status">Starting recording…</p>
          <div>{countdown}</div>
          <button type="button" onClick={handleCancelStart}>
            Cancel
          </button>
          {error ? <p role="alert">{error}</p> : null}
        </>
      );
    case 'building':
      return <p role="status">Building signature…</p>;
    case 'recording':
    case 'paused':
      return (
        <>
          {lengthLimit > 0 && remainingLength !== null ? <div>{remainingLength}</div> : null}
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
}

export default Record;