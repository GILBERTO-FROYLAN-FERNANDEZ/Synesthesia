import { useEffect, type RefObject } from 'react';

/** Keep each temporary URL alive for exactly the effect that created it. */
export function useVideoBlob(videoRef: RefObject<HTMLVideoElement | null>, blob: Blob | undefined) {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !blob) return;
    const url = URL.createObjectURL(blob);
    video.src = url;
    return () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
  }, [videoRef, blob]);
}
