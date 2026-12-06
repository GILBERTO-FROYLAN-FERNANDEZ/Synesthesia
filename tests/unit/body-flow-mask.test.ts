import { describe, expect, it } from 'vitest';
import { maskBodyFlow } from '../../src/signature/bodyFlowMask';

describe('body optical-flow masking', () => {
  it('silences motion when no person is detected', () => {
    const flow = new Float32Array([1, 2, 3, 4]);
    maskBodyFlow(flow, []);
    expect([...flow]).toEqual([0, 0, 0, 0]);
  });

  it('keeps motion inside any detected body and checks mask dimensions', () => {
    const flow = new Float32Array([1, 2, 3, 4, 5, 6]);
    maskBodyFlow(flow, [new Uint8Array([255, 0, 0]), new Uint8Array([0, 0, 255])]);
    expect([...flow]).toEqual([1, 2, 0, 0, 5, 6]);
    expect(() => maskBodyFlow(flow, [new Uint8Array(2)])).toThrow(/Mask size/);
  });
});
