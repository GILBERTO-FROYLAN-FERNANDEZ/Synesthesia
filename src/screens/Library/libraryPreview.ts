import { getMediaAsset, getSignature, signatureThumbnail } from '../../library';

function hasVisiblePixels(image: CanvasImageSource): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 18;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let lit = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 12) lit++;
  }
  return lit > pixels.length / 4 * 0.02;
}

async function imageIsVisible(url: string): Promise<boolean> {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return hasVisiblePixels(image);
  } catch {
    return false;
  }
}

async function videoStill(assetId: string): Promise<string | undefined> {
  const asset = await getMediaAsset(assetId);
  if (!asset) return;
  const url = URL.createObjectURL(asset.blob);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  let timeout = 0;
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Video preview unavailable'));
      timeout = window.setTimeout(() => reject(new Error('Video preview timed out')), 5000);
    });
    video.src = url;
    await loaded;
    if (!video.videoWidth || !video.videoHeight || !hasVisiblePixels(video)) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return;
  } finally {
    window.clearTimeout(timeout);
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function resolveLibraryPreview(thumbnail?: string, assetId?: string, signatureId?: string): Promise<string | undefined> {
  if (thumbnail && await imageIsVisible(thumbnail)) return thumbnail;
  if (assetId) {
    const still = await videoStill(assetId);
    if (still) return still;
  }
  if (signatureId) {
    const signature = await getSignature(signatureId);
    if (signature) return signatureThumbnail(signature) || undefined;
  }
  return undefined;
}
