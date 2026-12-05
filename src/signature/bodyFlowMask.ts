/** Keep optical flow only where the current pose segmentation finds a person. */
export function maskBodyFlow(flow: Float32Array, masks: readonly Uint8Array[], threshold = 128): void {
  const pixels = flow.length / 2;
  if (!Number.isInteger(pixels)) throw new Error('Optical flow must contain x/y pairs.');
  if (masks.length === 0) {
    flow.fill(0);
    return;
  }
  for (const mask of masks) {
    if (mask.length !== pixels) {
      throw new Error(`Mask size ${mask.length} does not match ${pixels} flow pixels.`);
    }
  }
  for (let pixel = 0; pixel < pixels; pixel++) {
    if (masks.some((mask) => mask[pixel] >= threshold)) continue;
    flow[pixel * 2] = 0;
    flow[pixel * 2 + 1] = 0;
  }
}
