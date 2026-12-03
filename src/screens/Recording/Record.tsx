import React, { useState } from "react";
import type { LiveRecordingInput } from './liveRecordingTypes';

type RecordingStatus = "idle" | "recording" | "paused";

export const Record: React.FC<{ capture: LiveRecordingInput }> = (recordingInput) => {
  const [status, setStatus] = useState<RecordingStatus>("idle");

  const handleStart = () => {
    setStatus("recording");
  };

  const handlePauseOrResume = () => {
    setStatus((prev) => (prev === "recording" ? "paused" : "recording"));
  };

  const handleStop = () => {
    console.log("Recording stopped");
    setStatus("idle");
  };

  if (status === "idle") {
    return (
      <button type="button" onClick={handleStart}>
        Start Recording
      </button>
    );
  }

  return (
    <div>
      <button type="button" onClick={handlePauseOrResume}>
        {status === "paused" ? "Resume" : "Pause"}
      </button>
      <button type="button" onClick={handleStop}>
        Stop
      </button>
    </div>
  );
};

export default Record